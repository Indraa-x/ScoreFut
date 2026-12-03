import {advanceCareerCalendar, migrateCareerCalendar, calendarAddDays, careerCalendarMonth, careerCalendarEvents, careerCalendarToday, careerCalendarPending, calendarValidDay} from './career-calendar.js';
import {MAX_MATCH_SUBSTITUTIONS, matchTeams, positionFit} from './engine.js';
import {playerInjured, trainCareerPlayer} from './career-development.js';
import {developmentView, DEVELOPMENT_FILTERS} from './career-development-view.js';
import {
  listCareerPlayer, cancelCareerListing, updateCareerTransferOffers, acceptCareerOffer, rejectCareerOffer,
  CAREER_KEY, CAREER_TEAM, CAREER_STYLES, careerStyle, reviseCareerRound, proposeCareerCounteroffer, advanceCareerSeason, careerDestinations, changeCareerFormation, changeCareerStarter, changeCareerStyle, createCareer,
  careerReserveReplacements, careerSale, commitCareerRound, migrateCareerChampions, migrateCareerCurrency, migrateCareerRoster, prepareCareerRound, renameCareerClub,
  careerChampionsFixture, careerNextCompetition, commitCareerChampionsMatch, prepareCareerChampionsMatch, signCareerPlayer,
} from './career.js';
import {CAREER_LEAGUES, careerLeague, careerSeasonTeam} from '../data/career-leagues.js';
import {CAREER_TABS, renderCareer, renderCareerChampionsTie, renderCareerIntro, renderCareerMarketResults, renderCareerSale, renderCareerTouchline, renderCareerOfferNotice, renderCareerCounteroffer, renderCareerInjuryNotice, renderCareerDevelopment} from './career-view.js';
import {renderCareerSetup, renderCareerClubChoices, CAREER_SAVE_LIMIT} from './career-setup-view.js';
import {initMatchPlayback} from './match-playback.js';
import {MATCH_SPEEDS, normalizeMatchSpeed} from './match-motion.js';
import {currentMatch} from './match-session.js';
import {beginPenaltyReplay, matchHasEnded} from './match-penalties.js';

const marketDefaults = {search: '', position: '', leagueId: '', order: 'overall', affordable: false, page: 1};
const activeCareerKey = 'coach-career-active';
const careerSlot = clubId => clubId ? `${CAREER_KEY}:${clubId}` : CAREER_KEY;

export function initCareer({app, modal, navigate, render, storage, toast, ui,
  calendarWait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),
  calendarReducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}) {
  let tab = 'intro';
  let initial;
  let filters = {...marketDefaults};
  let championsView = {};
  const calendar = {month:null,selected:null,busy:false,message:''};
  let calendarPreview=null,calendarRun=0,calendarSlot=null,calendarSavedSignature=null;
  const squad = {selectedId: null};
  const development = {selectedId: null, plan: 'technique', search: '', filter: 'all'};
  let squadPress = null;
  let squadDrag = null;
  let ignoreSquadClick = false;
  const selection = {leagueId: null, clubId: null, search: '', pendingDelete: null, animate: false};
  let removedCampaign = null;
  let limitWarningShown = false;
  let saveLimitChecked = false;
  const activeSlot = () => careerSlot(careerSeasonTeam(storage.read(activeCareerKey))?.id);
  const savedCareer = () => storage.read(activeSlot());
  function read() {
    const saved = savedCareer();
    if (!saved) return initial ??= createCareer(crypto.getRandomValues(new Uint32Array(1))[0]);
    const career = migrateCareerCalendar(migrateCareerChampions(migrateCareerCurrency(migrateCareerRoster(saved))));
    if (career !== saved) storage.write(activeSlot(), career);
    return career;
  }
  const live = {screen: null, mode: 'career', userMatchIndex: 0, tournament: null, matchMinute: 0, matchSpeed: 4};
  const playback = initMatchPlayback({
    app, state: live,
    onSave: () => saveReplay(),
    onFinish: finishMatch,
  });
  function finishMatch() {
    saveReplay(true);
    render();
  }
  function save(next) {
    if(!savedCareer()&&savedCampaigns().length>=CAREER_SAVE_LIMIT)throw Error('Limite de 3 campanhas. Exclua uma antes de iniciar outra.');
    const previous = savedCareer();
    const previousOffers = new Map((previous?.transferOffers ?? []).map(offer => [offer.id, offer.negotiation?.status]));
    next = updateCareerTransferOffers(next);
    if (!storage.write(activeSlot(), next)) throw Error('O navegador não conseguiu salvar a carreira.');
    const received = (next.transferOffers ?? []).filter(offer => !previousOffers.has(offer.id) ||
      previousOffers.get(offer.id) === 'pending' && offer.negotiation?.status !== 'pending');
    const injury = next.roster.find(player => playerInjured(next, player.id) && !playerInjured(previous ?? {}, player.id));
    if (injury || received.length) queueMicrotask(() => toast(injury ? 'Jogador lesionado' : 'Novidade nas negociações', {
      html: injury ? renderCareerInjuryNotice(injury,ui,received.length) : renderCareerOfferNotice(next, received, ui), duration: 10000,
    }));
  }
  function loadMatch(career = read(), competition = careerNextCompetition(career)) {
    const champions = competition === 'champions';
    const replay = champions ? career.champions?.replay : career.replay;
    if (!replay) return false;
    setTab('overview');
    live.tournament = champions ? {
      ...career.champions.tournament, teams: replay.pending.teams, userMatches: [replay.match],
    } : replay.tournament;
    live.matchMinute = replay.minute;
    live.matchSpeed = normalizeMatchSpeed(career.matchSpeed);
    live.penaltyReplay = replay.penaltyReplay ? {...replay.penaltyReplay} : null;
    live.touchline = null;
    if (champions) beginPenaltyReplay(live, replay.match);
    return true;
  }
  let touchlinePanel = null;
  modal?.addEventListener?.('close', () => {
    if (!touchlinePanel) return;
    const launcher = touchlinePanel.launcher;
    touchlinePanel = null;
    if (tab !== 'overview' || live.screen !== 'match') return;
    render();
    app.querySelector(`[data-action="career-live-open"][data-value="${launcher}"]`)?.focus();
  });
  function touchlineContext() {
    const match = currentMatch(live);
    if (tab !== 'overview' || live.screen !== 'match' || !match || matchHasEnded(live, match)) return null;
    const career = read();
    const champions = live.tournament.mode === 'champions';
    const replay = champions ? career.champions?.replay : career.replay;
    const playedMinute = live.matchMinute;
    const minute = (Math.floor(playedMinute / 5) + 1) * 5;
    if (!replay || minute > 90 || minute >= match.result.duration) return null;
    const changes = replay.matchChanges ?? [];
    const side = match.homeId === CAREER_TEAM ? 0 : 1;
    const team = matchTeams(live.tournament, match)[side];
    const sideName = side ? 'away' : 'home';
    const playedEvents = match.result.events.filter(event => event.team === sideName && event.minute <= playedMinute);
    const redCards = new Set(playedEvents.filter(event => event.type === 'red').map(event => event.player.id));
    const substitutions = playedEvents.filter(event => event.type === 'substitution' && event.outgoing);
    const swaps = changes.filter(change => change.playerId);
    const startingIds = new Set(team.lineup.map(entry => entry.player.id));
    const previousPlayers = new Set(swaps.map(change => change.playerId));
    const reserves = (team.reserves ?? []).filter(({player}) =>
      !startingIds.has(player.id) && !team.banned?.includes(player.id) && !previousPlayers.has(player.id) && !playerInjured(career, player.id));
    const pendingSlots = new Set(swaps.filter(change => change.minute > playedMinute).map(change => change.slotId));
    const field = team.lineup.map(entry => ({
      ...entry,
      player: substitutions.findLast(change => change.slotId === entry.slot.id)?.player ?? entry.player,
      scheduled: pendingSlots.has(entry.slot.id),
      replacements: reserves.filter(reserve => positionFit(reserve.player, entry.slot) !== null)
        .sort((a,b) => positionFit(a.player,entry.slot) - positionFit(b.player,entry.slot) || b.player.ovr - a.player.ovr),
    })).filter(({player}) => !redCards.has(player.id));
    const slots = field.filter(({scheduled,replacements}) => !scheduled && replacements.length);
    const activeStyle = changes.findLast(change => change.style)?.style ?? careerStyle(career);
    return {career, match, replay, playedMinute, minute, activeStyle, changes, champions, side, field, slots, swaps};
  }
  function drawTouchline(action, value) {
    const context = touchlineContext();
    if (!context || !touchlinePanel) return;
    const content = modal.querySelector('#modal-content');
    const previousScroll = content.querySelector('.career-touchline-players')?.scrollTop ?? 0;
    const dialogScroll = modal.scrollTop;
    content.innerHTML = renderCareerTouchline(context, touchlinePanel, ui);
    revealCachedPortraits(content);
    const reserves = content.querySelector('.career-touchline-players');
    if (reserves && action !== 'career-touchline-pane' && action !== 'career-touchline-out') reserves.scrollTop = previousScroll;
    if (action !== 'career-touchline-pane') modal.scrollTop = dialogScroll;
    const focused = [...content.querySelectorAll('[data-action]')]
      .find(button => button.dataset.action === action && button.dataset.value === value);
    (focused ?? content.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
  }
  function openTouchline(pane) {
    if (!modal || modal.open || !['tactics','sub'].includes(pane)) return;
    const context = touchlineContext();
    if (!context) { toast('O tempo para mudanças terminou.'); return; }
    pauseMatch();
    touchlinePanel = {pane, launcher:pane, style:context.activeStyle, slotId:null, playerId:null, message:''};
    drawTouchline();
    modal.showModal();
    modal.querySelector('.career-touchline-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
  }
  function chooseTouchline(action, value) {
    if (!touchlinePanel || !modal?.open) return;
    const context = touchlineContext();
    if (!context) return;
    const panel = touchlinePanel;
    if (action === 'career-touchline-pane' && ['tactics','sub'].includes(value)) panel.pane = value;
    else if (action === 'career-touchline-style' && Object.hasOwn(CAREER_STYLES,value)) panel.style = value;
    else if (action === 'career-touchline-out' && context.slots.some(({slot})=>slot.id===value)) {
      panel.slotId = value;
      panel.playerId = null;
    } else if (action === 'career-touchline-in' && context.slots.find(({slot})=>slot.id===panel.slotId)
      ?.replacements.some(({player})=>player.id===value)) panel.playerId = value;
    else return;
    panel.message = '';
    drawTouchline(action,value);
  }
  function applyTouchline() {
    if (!touchlinePanel || !modal?.open) return;
    const context = touchlineContext();
    if (!context) return;
    const {career,match,replay,minute,changes,champions,side,slots,swaps,activeStyle} = context;
    let change, label;
    if (touchlinePanel.pane === 'tactics') {
      const style = touchlinePanel.style;
      if (!Object.hasOwn(CAREER_STYLES,style) || style === activeStyle) return;
      change = {minute,side,style,profile:CAREER_STYLES[style].profile ?? null};
      label = CAREER_STYLES[style].name;
    } else {
      const {slotId,playerId} = touchlinePanel;
      const outgoing = slots.find(({slot})=>slot.id===slotId);
      const incoming = outgoing?.replacements.find(({player})=>player.id===playerId);
      if (swaps.length >= MAX_MATCH_SUBSTITUTIONS || !outgoing || !incoming) return;
      change = {minute,side,slotId,playerId};
      label = incoming.player.nome + ' no lugar de ' + outgoing.player.nome;
    }
    try {
      const allChanges = [...changes,change];
      const updated = champions ? prepareCareerChampionsMatch(career,allChanges) : reviseCareerRound(replay,allChanges);
      const after = champions ? updated.match : updated.tournament.userMatches[0];
      // Keep the event log already shown to the player while regenerating the remainder.
      after.result.events = [...match.result.events.filter(event=>event.minute<=live.matchMinute),
        ...after.result.events.filter(event=>event.minute>live.matchMinute)];
      updated.minute = live.matchMinute;
      const next = champions ? {...career,champions:{...career.champions,replay:updated}} : {...career,replay:updated};
      save(next);
      loadMatch(next, champions ? 'champions' : 'league');
      live.touchline = label + ' · ' + minute + '′';
      Object.assign(touchlinePanel,{slotId:null,playerId:null,message:label+' · '+minute+'′'});
      drawTouchline('close-modal','');
    } catch (error) {
      touchlinePanel.message = error.message;
      drawTouchline('close-modal','');
    }
  }
  function saveChampionsReplay(career, match) {
    const {champions} = career;
    const replay = champions?.replay;
    if (replay?.id !== match.id || replay.pending.seed !== live.tournament.seed) return;
    const minute = Math.max(live.matchMinute, replay.minute);
    const penaltyReplay = live.penaltyReplay;
    if (career.matchSpeed === live.matchSpeed && replay.minute === minute &&
        replay.penaltyReplay?.revealed === penaltyReplay?.revealed && !matchHasEnded(live, match)) return;
    save(commitCareerChampionsMatch({
      ...career, matchSpeed: live.matchSpeed,
      champions: {...champions, replay: {...replay, minute, penaltyReplay}},
    }));
  }
  function saveReplay(showError = false) {
    const match = currentMatch(live);
    const career = read();
    if (!match) return true;
    try {
      if (live.tournament.mode === 'champions') {
        saveChampionsReplay(career, match);
        return true;
      }
      if (career.replay?.id !== match.id) return true;
      const minute = Math.max(live.matchMinute, career.replay.minute);
      const update = {...career, matchSpeed: live.matchSpeed, replay: {...career.replay, minute}};
      const next = commitCareerRound(update);
      if (next !== update || career.matchSpeed !== live.matchSpeed || career.replay.minute !== minute) save(next);
      return true;
    } catch (error) {
      if (showError) toast(error.message);
      return false;
    }
  }
  function pauseMatch() {
    if (live.screen !== 'match') return;
    playback.stop();
    live.matchPlaying = false;
    saveReplay();
  }
  function leaveMatch() {
    stopCalendarAdvance();
    pauseMatch();
    if (touchlinePanel) {
      touchlinePanel = null;
      modal?.close();
    }
    live.screen = null;
    live.tournament = null;
    live.penaltyReplay = null;
  }
  function attachMatch(active) {
    active = active && tab === 'overview' && Boolean(live.tournament);
    live.screen = active ? 'match' : null;
    if (touchlinePanel) return;
    playback.attach();
    if (active && live.matchPlaying) playback.start();
  }
  function startMatch(value) {
    try {
      let career = read();
      if (tab !== 'overview' || careerNextCompetition(career) !== 'league' || `${career.season}:${career.round}` !== value) return;
      if (career.replay?.id !== value) {
        career = {...career, replay: prepareCareerRound(career)};
        save(career);
      }
      loadMatch(career, 'league');
      render();
    } catch (error) {
      toast(error.message);
    }
  }
  function startChampionsMatch(value) {
    if (tab !== 'overview') return;
    try {
      let career = read();
      const fixture = careerChampionsFixture(career);
      if (careerNextCompetition(career) !== 'champions' || !fixture || `${career.season}:${fixture.id}` !== value) return;
      if (career.champions.replay?.id !== fixture.id) {
        career = {...career, champions: {...career.champions, replay: prepareCareerChampionsMatch(career)}};
        save(career);
      }
      loadMatch(career, 'champions');
      render();
    } catch (error) {
      toast(error.message);
    }
  }
  function updateChampionsView(key, value) {
    if (tab !== 'standings' || live.tournament) return;
    championsView = {...championsView, [key]: value, championsDetailsOpen: true};
    render();
  }
  function openChampionsTie(id) {
    if (tab !== 'standings' || !modal || modal.open) return;
    const career = read();
    if (!career.champions) return;
    const html = renderCareerChampionsTie(career, id, ui);
    if (!html) return;
    modal.querySelector('#modal-content').innerHTML = html;
    modal.showModal();
  }
  function change(update, message) {
    try {
      const previous = read();
      const next = update(previous);
      if (next === previous) return;
      save(next);
      if (message) toast(message);
    } catch (error) {
      toast(error.message);
    }
    render();
  }
  function setTab(value) {
    stopCalendarAdvance();
    clearSquadDrag();
    tab = value === 'champions' ? 'overview' : value === 'setup' || Object.hasOwn(CAREER_TABS, value) ? value : 'intro';
    squad.selectedId = null;
  }
  function refreshSquad(update = render) {
    const scroll = app.querySelector('.career-roster-list')?.scrollTop ?? 0;
    update();
    const list = app.querySelector('.career-roster-list');
    if (list) list.scrollTop = scroll;
  }
  function openSale(id) {
    if (tab !== 'squad' || !modal || modal.open) return;
    try {
      save(listCareerPlayer(read(), id));
      setTab('transfers');
      render();
      toast('Jogador à venda. As propostas chegam após as próximas partidas.');
    } catch (error) {
      toast(error.message);
    }
  }
  function confirmSale(id) {
    if (tab !== 'transfers' || !modal?.open || modal.querySelector('[data-action="career-transfer-confirm"]')?.dataset.value !== id) return;
    try {
      save(acceptCareerOffer(read(), id));
      squad.selectedId = null;
      modal.close();
      refreshSquad();
      app.querySelector('.career-transfers h2')?.focus({preventScroll: true});
      toast('Jogador vendido. O valor entrou no orçamento.');
    } catch (error) {
      modal.close();
      toast(error.message);
    }
  }
  function openCounteroffer(id) {
    if (tab !== 'transfers' || !modal || modal.open) return;
    const career = read(), offer = career.transferOffers?.find(item=>item.id===id);
    if (!offer || offer.negotiation) return;
    modal.querySelector('#modal-content').innerHTML = renderCareerCounteroffer(career,offer,ui);
    modal.showModal();
  }
  function sendCounteroffer(value) {
    if (tab !== 'transfers' || !modal?.open) return;
    const [id,percentage] = value.split('|');
    try {
      const career = read();
      save(proposeCareerCounteroffer(career,id,Number(percentage),calendarAddDays(careerCalendarToday(career),2)));
      modal.close();
      render();
      toast('Contraproposta enviada.');
    } catch (error) { toast(error.message); }
  }
  function openTransferOffer(id) {
    if (tab !== 'transfers' || !modal || modal.open) return;
    try {
      const career = read(), offer = career.transferOffers?.find(offer => offer.id === id);
      if (!offer || offer.negotiation?.status === 'pending') throw Error('Proposta indisponível.');
      const sale = careerSale(career, offer.playerId);
      modal.querySelector('#modal-content').innerHTML = renderCareerSale({...sale, career, price: offer.price,
        proposalId: id, buyer: careerSeasonTeam(offer.clubId).nome}, ui);
      modal.showModal();
    } catch (error) { toast(error.message); }
  }
  function cancelPick() {
    squad.selectedId = null;
    refreshSquad();
  }
  function selectSquadPlayer(id, fromRoster) {
    if (squad.selectedId === id) {
      cancelPick();
      return;
    }
    if (fromRoster && !careerDestinations(read(), id).length) {
      toast('Este jogador não tem outra posição compatível nesta formação.');
      return;
    }
    squad.selectedId = id;
    refreshSquad();
    if (fromRoster) {
      const field = app.querySelector('.career-edit-pitch');
      if (matchMedia('(max-width: 760px)').matches) field?.scrollIntoView({block: 'nearest'});
      field?.querySelector('.career-squad-slot.is-target')?.focus({preventScroll: true});
    }
  }
  function pickSlot(slotId) {
    const career = read();
    const occupant = career.lineup[slotId];
    if (!occupant) return;
    const id = squad.selectedId;
    if (!id || id === occupant) {
      selectSquadPlayer(occupant);
      return;
    }
    squad.selectedId = null;
    refreshSquad(() => change(current => changeCareerStarter(current, slotId, id), 'Escalação atualizada.'));
  }
  function clearSquadDrag() {
    const pointerId = squadPress?.pointerId;
    squadPress = null;
    if (pointerId != null && app.hasPointerCapture(pointerId)) app.releasePointerCapture(pointerId);
    if (!squadDrag) return;
    const {layout, source, targets, disabledSlots, bench, preview} = squadDrag;
    squadDrag = null;
    preview.remove();
    layout.classList.remove('is-dragging-player');
    source.classList.remove('is-drag-origin');
    bench.classList.remove('is-drop-hover');
    for (const target of targets) target.classList.remove('is-drop-ready', 'is-drop-hover');
    for (const slot of disabledSlots) slot.disabled = true;
  }
  function pressSquadPlayer(event) {
    if (!event.isPrimary || event.button !== 0 || squadPress) return;
    ignoreSquadClick = false;
    if (event.pointerType === 'touch' || app.dataset.screen !== 'career' || tab !== 'squad') return;
    const source = event.target.closest('[data-career-drag-player]');
    if (!source || source.disabled) return;
    squadPress = {source, pointerId: event.pointerId, x: event.clientX, y: event.clientY};
  }
  function startSquadDrag(event) {
    const {source} = squadPress;
    const layout = source.closest('.career-squad-layout');
    const avatar = source.querySelector('.career-roster-avatar, .career-squad-token');
    if (!layout || !avatar || !app.contains(source)) return;
    const career = read();
    const id = source.dataset.careerDragPlayer;
    const origin = source.dataset.action === 'career-pick-slot' ? source.dataset.value : null;
    const destinations = new Set(careerDestinations(career, id).map(slot => slot.id));
    const replacements = new Set(careerReserveReplacements(career, origin).map(player => player.id));
    const bench = layout.querySelector('.career-roster');
    const targets = [...layout.querySelectorAll('[data-career-drag-player]')].filter(player =>
      player.dataset.action === 'career-pick-slot' ? destinations.has(player.dataset.value)
        : replacements.has(player.dataset.careerDragPlayer));
    const disabledSlots = targets.filter(target => target.disabled);
    for (const slot of disabledSlots) slot.disabled = false;
    const size = Math.max(68, Math.ceil(avatar.getBoundingClientRect().width * 1.3));
    const preview = avatar.cloneNode(true);
    preview.classList.add('career-drag-avatar');
    preview.setAttribute('aria-hidden', 'true');
    preview.style.width = preview.style.height = `${size}px`;
    document.body.append(preview);
    squadDrag = {layout, source, id, origin, bench, targets, disabledSlots, replacements, preview};
    source.classList.add('is-drag-origin');
    layout.classList.add('is-dragging-player');
    for (const target of targets) target.classList.add('is-drop-ready');
    ignoreSquadClick = true;
    app.setPointerCapture(event.pointerId);
  }
  function squadDropTarget(element) {
    if (!squadDrag?.layout.contains(element)) return null;
    const slot = element.closest('.career-squad-slot');
    if (slot && squadDrag.targets.includes(slot)) return {element: slot, slotId: slot.dataset.value};
    const {bench, origin, replacements} = squadDrag;
    if (!origin || !replacements.size || !bench.contains(element)) return null;
    const reserve = element.closest('.career-roster-row')?.querySelector('[data-career-drag-player]');
    if (reserve && !replacements.has(reserve.dataset.careerDragPlayer)) return null;
    return {element: reserve ?? bench, slotId: origin, toBench: true, replacementId: reserve?.dataset.careerDragPlayer};
  }
  function moveSquadPlayer(event) {
    if (squadPress?.pointerId !== event.pointerId) return;
    if (event.buttons === 0) {
      clearSquadDrag();
      return;
    }
    const {clientX, clientY} = event;
    if (!squadDrag && Math.hypot(clientX - squadPress.x, clientY - squadPress.y) >= 5) startSquadDrag(event);
    if (!squadDrag) return;
    squadDrag.preview.style.left = `${clientX}px`;
    squadDrag.preview.style.top = `${clientY}px`;
    const target = squadDropTarget(document.elementFromPoint(clientX, clientY));
    for (const item of [...squadDrag.targets, squadDrag.bench]) {
      item.classList.toggle('is-drop-hover', item === target?.element);
    }
  }
  function dropSquadPlayer(event) {
    if (squadPress?.pointerId !== event.pointerId) return;
    const drag = squadDrag;
    const target = drag && squadDropTarget(document.elementFromPoint(event.clientX, event.clientY));
    clearSquadDrag();
    if (!target) return;
    const {id, origin} = drag;
    squad.selectedId = null;
    refreshSquad(() => change(career => {
      if (!target.toBench) return changeCareerStarter(career, target.slotId, id);
      if (career.lineup[origin] !== id) return career;
      const reserves = careerReserveReplacements(career, origin);
      const replacement = target.replacementId ? reserves.find(player => player.id === target.replacementId) : reserves[0];
      if (!replacement) throw Error('Escolha um reserva compatível para a troca.');
      return changeCareerStarter(career, origin, replacement.id);
    }, 'Escalação atualizada.'));
  }
  function updateDevelopment({resetList = false, reveal = false} = {}) {
    const panel = app.querySelector('.career-development');
    if (!panel) { render(); return; }
    const oldPlayer = panel.querySelector('[data-development-player]')?.dataset.developmentPlayer;
    const listScroll = resetList ? 0 : panel.querySelector('[data-development-list]')?.scrollTop ?? 0;
    const field = panel.querySelector('#career-development-search');
    const editing = field === document.activeElement;
    const active = panel.contains(document.activeElement) ? document.activeElement.closest('[data-action]')?.dataset : null;
    const activeAction = active ? {action: active.action, value: active.value} : null;
    const caret = editing ? [field.selectionStart, field.selectionEnd] : null;
    const career = read();
    development.animate = oldPlayer !== developmentView(career, development).selected?.player.id;
    panel.outerHTML = renderCareerDevelopment(career, ui, development);
    development.animate = false;
    const next = app.querySelector('.career-development');
    const list = next.querySelector('[data-development-list]');
    if (list) list.scrollTop = listScroll;
    revealCachedPortraits(next);
    if (editing) {
      const input = next.querySelector('#career-development-search');
      input.focus({preventScroll: true});
      input.setSelectionRange(...caret);
    }
    if (!editing && !reveal && activeAction) {
      [...next.querySelectorAll('[data-action]')].find(button => button.dataset.action === activeAction.action && button.dataset.value === activeAction.value)?.focus({preventScroll: true});
    }
    if (reveal) {
      const focus = next.querySelector('.career-dev-focus');
      focus.querySelector('h3')?.focus({preventScroll: true});
      if (next.clientWidth < 680) focus.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  }
  function updateMarketResults() {
    const results = app.querySelector('[data-career-market-results]');
    if (results) results.innerHTML = renderCareerMarketResults(read(), ui, filters);
  }
  function updateMarketFilters(form) {
    const fields = new FormData(form);
    filters = {
      search: fields.get('search'), position: fields.get('position'), leagueId: fields.get('leagueId'),
      order: fields.get('order'), affordable: fields.has('affordable'), page: 1,
    };
    updateMarketResults();
  }
  function campaignEntries() {
    return [null, ...CAREER_LEAGUES.flatMap(league=>league.teams.map(team=>team.id))]
      .map(id=>({id,slot:careerSlot(id),saved:storage.read(careerSlot(id))})).filter(entry=>entry.saved);
  }
  const calendarAvailable = () => tab!=='intro'&&tab!=='setup'&&!calendar.busy;
  function renderCalendarAction(action,value) {
    const scroll=app.querySelector('.career-sidebar')?.scrollTop??0;
    render();
    const sidebar=app.querySelector('.career-sidebar');if(sidebar)sidebar.scrollTop=scroll;
    const cursor=calendar.busy?app.querySelector('.career-calendar-day.is-advancing'):null;
    const viewport=cursor?.ownerDocument?.defaultView?.innerHeight;
    if(cursor&&viewport){
      const bounds=cursor.getBoundingClientRect();
      if(bounds.top<8||bounds.bottom>viewport-8)cursor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    if(action)app.querySelector('[data-action="'+action+'"][data-value="'+value+'"]')?.focus?.({preventScroll:true});
  }
  function selectCalendarDay(day) {
    if(!calendarAvailable()||!calendarValidDay(day))return;
    const range=careerCalendarMonth(read()).range;
    if(day<range.start||day>range.end)return;
    Object.assign(calendar,{selected:day,month:day.slice(0,7),message:''});
    renderCalendarAction('career-calendar-day',day);
  }
  async function advanceCalendar(day,{playMatches=true,returnToOverview=false}={}) {
    if(!calendarAvailable())return;
    const before=read(),slot=activeSlot();
    if(careerCalendarPending(before)){toast('Conclua a partida em andamento antes de avançar.');return;}
    const today=careerCalendarToday(before),range=careerCalendarMonth(before).range;
    if(!calendarValidDay(day)||day<range.start||day>range.end){toast('Escolha uma data desta temporada.');return;}
    if(day<=today)return;
    const run=++calendarRun,total=Math.round((Date.parse(day)-Date.parse(today))/86400000);
    calendarSlot=slot;calendarSavedSignature=JSON.stringify(before);calendarPreview=before;
    Object.assign(calendar,{busy:true,message:'',cursor:today,target:day,selected:today,month:today.slice(0,7),progress:0});
    renderCalendarAction();
    const initialCount=careerCalendarEvents(before).filter(event=>event.result).length;
    try {
      const reduced=calendarReducedMotion(),delay=450;
      const steps=reduced?[day]:Array.from({length:total},(_,index)=>calendarAddDays(today,index+1));
      let count=initialCount;
      for(let index=0;index<steps.length;index++){
        await calendarWait(reduced?0:delay);
        if(run!==calendarRun)return;
        if(activeSlot()!==slot||JSON.stringify(read())!==calendarSavedSignature)throw Error('A campanha mudou. O avanço foi interrompido.');
        const next=advanceCareerCalendar(calendarPreview,steps[index],{playMatches});
        const nextCount=careerCalendarEvents(next).filter(event=>event.result).length;
        // Commit each match before revealing its result; free days need only a final save.
        const replyDue=(next.transferOffers ?? []).some(offer=>offer.negotiation?.status==='pending' && offer.negotiation.replyDay<=steps[index]);
        if(nextCount>count||replyDue||index===steps.length-1){
          save(next);calendarSavedSignature=JSON.stringify(read());
        }
        calendarPreview=replyDue?read():next;
        Object.assign(calendar,{cursor:steps[index],selected:steps[index],month:steps[index].slice(0,7),progress:Math.round((index+1)/steps.length*100)});
        renderCalendarAction();
        if(!reduced&&nextCount>count)await calendarWait(900);
        count=nextCount;
      }
      if(run!==calendarRun)return;
      playback.stop();live.matchPlaying=false;live.screen=null;live.tournament=null;live.penaltyReplay=null;
      const finishedCount=careerCalendarEvents(calendarPreview).filter(event=>event.result).length-initialCount;
      calendar.message=finishedCount?finishedCount+' '+(finishedCount===1?'partida concluída.':'partidas concluídas.'):'Data atualizada.';
    } catch(error){toast(error.message);}
    finally{if(run===calendarRun){calendar.busy=false;calendarPreview=null;calendar.cursor=null;if(returnToOverview)tab='overview';renderCalendarAction('career-calendar-day',calendar.selected);}}
  }
  function stopCalendarAdvance() {
    if(!calendar.busy)return;
    if(calendarPreview&&activeSlot()===calendarSlot&&JSON.stringify(read())===calendarSavedSignature){
      try{if(JSON.stringify(calendarPreview)!==calendarSavedSignature)save(calendarPreview);}catch(error){toast(error.message);}
    }
    calendarRun++;calendarPreview=null;Object.assign(calendar,{busy:false,cursor:null,message:'Avanço interrompido.'});
  }
  function savedCampaigns() { return campaignEntries().map(entry=>entry.saved); }
  function enforceSaveLimit(force=false) {
    if(saveLimitChecked&&!force)return true;
    const entries=campaignEntries(),keep=entries.slice(0,CAREER_SAVE_LIMIT),overflow=entries.slice(CAREER_SAVE_LIMIT);
    const oldActive=storage.read(activeCareerKey),oldSlot=activeSlot();
    const reroute=keep.length&&!keep.some(entry=>entry.slot===oldSlot);
    const removed=[];
    try {
      if(reroute&&!storage.write(activeCareerKey,keep[0].id))throw Error('Não foi possível atualizar as campanhas salvas.');
      for(const entry of overflow){
        if(!storage.write(entry.slot,null))throw Error('Não foi possível remover as campanhas excedentes.');
        removed.push(entry);
      }
      if(reroute)initial=undefined;
      limitWarningShown=false;
      saveLimitChecked=true;
      return true;
    } catch(error) {
      saveLimitChecked=false;
      for(const entry of removed)storage.write(entry.slot,entry.saved);
      if(reroute)storage.write(activeCareerKey,oldActive);
      if(!limitWarningShown){limitWarningShown=true;toast(error.message);}
      return false;
    }
  }
  function renderSetup(resetList=false) {
    const leagueScroll=app.querySelector('.career-setup-leagues')?.scrollLeft??0;
    const listScroll=app.querySelector('.career-club-grid')?.scrollTop??0;
    render();
    const leagues=app.querySelector('.career-setup-leagues'),grid=app.querySelector('.career-club-grid');
    if(leagues)leagues.scrollLeft=leagueScroll;
    if(grid)grid.scrollTop=resetList?0:listScroll;
  }
  function focusSetupAction(action,id) {
    app.querySelector('[data-action="'+action+'"][data-value="'+id+'"]')?.focus?.({preventScroll:true});
  }
  function requestDeleteCampaign(id) {
    if(tab!=='setup'||id&&!careerSeasonTeam(id)||!storage.read(careerSlot(id)))return;
    selection.pendingDelete=id;
    renderSetup();
    focusSetupAction('career-delete-cancel',id);
  }
  function deleteCampaign(id) {
    if(tab!=='setup'||selection.pendingDelete!==id||id&&!careerSeasonTeam(id))return;
    const slot=careerSlot(id),isActive=activeSlot()===slot;
    if(isActive)leaveMatch();
    const saved=storage.read(slot);
    if(!saved)return;
    const activeBefore=storage.read(activeCareerKey);
    const fallback=savedCampaigns().find(save=>careerSlot(save.clubId)!==slot);
    try{
      if(isActive&&!storage.write(activeCareerKey,fallback?.clubId??null))throw Error('Não foi possível excluir a campanha.');
      if(!storage.write(slot,null)){
        if(isActive)storage.write(activeCareerKey,activeBefore);
        throw Error('Não foi possível excluir a campanha.');
      }
      removedCampaign={slot,saved,isActive,activeBefore,activeAfter:fallback?.clubId??null};
      if(isActive||!id)initial=undefined;
      selection.pendingDelete=null;
      renderSetup();
      app.querySelector('[data-action="career-delete-undo"]')?.focus?.({preventScroll:true});
    }catch(error){toast(error.message);}
  }
  function undoDeleteCampaign() {
    if(tab!=='setup'||!removedCampaign)return;
    const {slot,saved,isActive,activeBefore,activeAfter}=removedCampaign;
    if(storage.read(slot)){toast('Já existe uma campanha deste clube.');return;}
    if(savedCampaigns().length>=CAREER_SAVE_LIMIT){toast('Limite de 3 campanhas. Exclua uma antes de restaurar esta.');return;}
    if(!storage.write(slot,saved)){toast('Não foi possível restaurar a campanha.');return;}
    // Restore routing only when it still points to the fallback chosen at deletion.
    if(isActive&&storage.read(activeCareerKey)===activeAfter&&!storage.write(activeCareerKey,activeBefore)){
      storage.write(slot,null);toast('Não foi possível restaurar a campanha.');return;
    }
    removedCampaign=null;
    renderSetup();
    focusSetupAction('career-load',saved.clubId??'');
  }
  function open() {
    enforceSaveLimit(tab==='setup');
    if (tab === 'intro') {
      const saved = savedCareer();
      return renderCareerIntro(saved ? migrateCareerCurrency(saved) : initial, ui);
    }
    if (tab === 'setup') {
      return renderCareerSetup(selection.leagueId, selection.clubId, savedCampaigns(), ui, {...selection, deletedName:removedCampaign?.saved.name});
    }
    const career = calendar.busy&&calendarPreview&&activeSlot()===calendarSlot?calendarPreview:read();
    if(career===initial&&savedCampaigns().length>=CAREER_SAVE_LIMIT){
      setTab('setup');
      return renderCareerSetup(selection.leagueId,selection.clubId,savedCampaigns(),ui,selection);
    }
    if (career === initial) storage.write(activeSlot(), career);
    const previousTab = app.querySelector('.career-content')?.dataset.careerTab;
    return renderCareer(career, tab, ui, live.tournament ? live : null, filters, squad, previousTab, championsView, development, calendar);
  }
  async function startCampaign(button) {
    if (tab !== 'intro' || button?.disabled) return;
    if (button && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.classList.add('is-career-launching');
      const animations = button.getAnimations?.({subtree: true}) ?? [];
      await Promise.all(animations.filter(animation =>
        ['career-tactic-press', 'career-tactic-replay'].includes(animation.animationName)
      ).map(animation => animation.finished.catch(() => {})));
    }
    if (tab !== 'intro' || (button && !app.contains(button))) return;
    setTab(savedCareer() || initial ? 'overview' : 'setup');
    navigate('career');
  }
  function openCampaign(clubId, create = false) {
    if (tab !== 'setup' || (clubId && !careerSeasonTeam(clubId))) return;
    try {
      if(!enforceSaveLimit(true))return;
      const slot = careerSlot(clubId);
      if (!storage.read(slot)) {
        if (!create || !clubId) return;
        if(savedCampaigns().length>=CAREER_SAVE_LIMIT)throw Error('Limite de 3 campanhas. Exclua uma antes de iniciar outra.');
        const campaign = createCareer(crypto.getRandomValues(new Uint32Array(1))[0], clubId);
        if (!storage.write(slot, campaign)) throw Error('O navegador não conseguiu salvar a carreira.');
      }
      if (!storage.write(activeCareerKey, clubId || null)) throw Error('O navegador não conseguiu abrir a carreira.');
      championsView = {};
      Object.assign(calendar,{month:null,selected:null,busy:false,message:''});
      Object.assign(development, {selectedId: null, plan: 'technique', search: '', filter: 'all'});
      setTab('overview');
      navigate('career');
    } catch (error) {
      toast(error.message);
    }
  }
  app.addEventListener('pointerdown', pressSquadPlayer);
  app.addEventListener('pointermove', moveSquadPlayer);
  app.addEventListener('pointerup', dropSquadPlayer);
  app.addEventListener('pointerleave', () => {
    if (!squadDrag) clearSquadDrag();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    app.addEventListener(type, event => {
      if (squadPress?.pointerId === event.pointerId) clearSquadDrag();
    });
  }
  app.addEventListener('click', event => {
    if (!ignoreSquadClick || event.detail === 0) return;
    ignoreSquadClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  function revealCachedPortraits(container) {
    container.querySelectorAll('img[data-career-portrait]').forEach(img => {
      if (img.complete && img.naturalWidth) img.classList.add('is-loaded');
    });
  }
  function revealPortrait({target}) {
    if (target.hasAttribute?.('data-career-portrait')) target.classList.add('is-loaded');
  }
  app.addEventListener('load', revealPortrait, true);
  modal?.addEventListener?.('load', revealPortrait, true);
  app.addEventListener('change', event => {
    if (app.dataset.screen !== 'career') return;
    const field = event.target;
    if (field.form?.id === 'career-market-filters' && field.name !== 'search') updateMarketFilters(field.form);
    if (field.id === 'career-formation') {
      squad.selectedId = null;
      refreshSquad(() => change(career => changeCareerFormation(career, field.value)));
    }
    if (field.id === 'career-play-style') {
      refreshSquad(() => change(career => changeCareerStyle(career, field.value)));
      app.querySelector('#career-play-style')?.focus({preventScroll: true});
    }
  });
  app.addEventListener('keydown', event => {
    if (event.key === 'Escape' && squadDrag) {
      event.preventDefault();
      clearSquadDrag();
      return;
    }
    if (event.key === 'Escape' && app.dataset.screen === 'career' && tab === 'squad' && squad.selectedId) {
      event.preventDefault();
      cancelPick();
    }
  });
  app.addEventListener('input', event => {
    if(tab==='setup'&&event.target.id==='career-setup-search'){
      selection.search=event.target.value;
      const grid=app.querySelector('.career-club-grid');
      if(!grid){render();return;}
      const choices=renderCareerClubChoices(careerLeague(selection.leagueId),careerSeasonTeam(selection.clubId),ui,selection.search);
      grid.innerHTML=choices.html;
      grid.scrollTop=0;
      const count=app.querySelector('[data-club-search-count]');
      if(count)count.textContent=choices.count+' '+(choices.count===1?'clube':'clubes');
    }
    if (event.target.id === 'career-market-search') updateMarketFilters(event.target.form);
    if (tab === 'club' && event.target.id === 'career-development-search') {
      development.search = event.target.value;
      updateDevelopment({resetList: true});
    }
  });
  app.addEventListener('reset', event => {
    if (event.target.id !== 'career-market-filters') return;
    event.preventDefault();
    filters = {...marketDefaults};
    render();
  });
  app.addEventListener('submit', event => {
    if (event.target.id === 'career-market-filters') {
      event.preventDefault();
      return;
    }
    if (event.target.id !== 'career-club-form') return;
    event.preventDefault();
    const fields = new FormData(event.target);
    change(career => renameCareerClub(career, fields.get('name'), fields.get('crest')), 'Clube atualizado.');
  });

  return {
    setTab, open, loadMatch, pauseMatch, leaveMatch, attachMatch, get tab() { return tab; },
    actions: {
      career: () => { setTab('intro'); navigate('career'); },
      'career-start': (_value, button) => startCampaign(button),
      'career-new': () => { leaveMatch(); selection.pendingDelete=null; setTab('setup'); navigate('career'); },
      'career-delete-request': requestDeleteCampaign,
      'career-delete-confirm': deleteCampaign,
      'career-delete-cancel': id => {if(tab!=='setup')return;selection.pendingDelete=null;renderSetup();focusSetupAction('career-delete-request',id);},
      'career-delete-undo': undoDeleteCampaign,
      'career-setup-clear': () => {if(tab!=='setup')return;selection.search='';renderSetup(true);app.querySelector('#career-setup-search')?.focus?.({preventScroll:true});},
      'career-select-league': id => {
        if (tab !== 'setup' || !careerLeague(id)) return;
        selection.leagueId = id;
        selection.clubId = null;
        selection.search = '';
        renderSetup(true);
        focusSetupAction('career-select-league',id);
      },
      'career-select-club': id => {
        if (tab !== 'setup' || careerSeasonTeam(id)?.leagueId !== selection.leagueId) return;
        selection.clubId = id;
        selection.animate = true;
        renderSetup();
        selection.animate = false;
        focusSetupAction('career-select-club',id);
        const preview=app.querySelector('.career-club-preview');
        if(preview&&matchMedia('(max-width: 760px)').matches)preview.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      },
      'career-create': () => openCampaign(selection.clubId, true),
      'career-load': id => openCampaign(id),
      'career-calendar-day':selectCalendarDay,
      'career-calendar-month':month=>{
        if(!calendarAvailable())return;
        const model=careerCalendarMonth(read(),{month});
        if(model.month!==month)return;
        Object.assign(calendar,{month,message:''});renderCalendarAction();
      },
      'career-calendar-today':()=>{if(!calendarAvailable())return;selectCalendarDay(careerCalendarToday(read()));},
      'career-calendar-next':()=>{if(!calendarAvailable())return;const next=careerCalendarMonth(read()).next;if(next)selectCalendarDay(next.date);},
      'career-calendar-advance':day=>advanceCalendar(day),
      'career-advance-to-fixture':()=>{
        if(tab!=='overview'||!calendarAvailable())return;
        const {next,today,pending}=careerCalendarMonth(read());
        if(!next||next.date<=today||pending)return;
        tab='calendar';
        return advanceCalendar(next.date,{playMatches:false,returnToOverview:true});
      },
      'career-calendar-stop':()=>{stopCalendarAdvance();renderCalendarAction();},
      'career-tab': value => { setTab(value); navigate('career'); },
      'career-select-player': id => selectSquadPlayer(id, true),
      'career-pick-slot': pickSlot,
      'career-play': startMatch,
      'career-champions-play': startChampionsMatch,
      'career-champions-view': value => updateChampionsView('championsView', value),
      'career-standings-competition': value => updateChampionsView('standingsCompetition', value === 'champions' ? 'champions' : 'league'),
      'career-champions-group': value => updateChampionsView('championsGroupId', value),
      'career-champions-round': value => updateChampionsView('championsRound', value),
      'career-champions-table-detail': () => updateChampionsView('championsTableDetailed', !championsView.championsTableDetailed),
      'career-champions-tie': openChampionsTie,
      'career-live-open': openTouchline,
      'career-touchline-pane': value => chooseTouchline('career-touchline-pane',value),
      'career-touchline-style': value => chooseTouchline('career-touchline-style',value),
      'career-touchline-out': value => chooseTouchline('career-touchline-out',value),
      'career-touchline-in': value => chooseTouchline('career-touchline-in',value),
      'career-touchline-apply': applyTouchline,
      'career-match-speed': value => {
        const speed = Number(value);
        if (live.screen !== 'match' || !MATCH_SPEEDS.includes(speed)) return;
        live.matchSpeed = speed;
        saveReplay(true);
        render();
      },
      'career-match-finish': () => {
        const match = currentMatch(live);
        if (live.screen !== 'match' || !match || matchHasEnded(live, match)) return;
        playback.stop();
        live.matchPlaying = false;
        live.matchMinute = match.result.duration;
        live.penaltyReplay = null;
        finishMatch();
        app.querySelector('[data-action="career-match-return"]')?.focus({preventScroll: true});
      },
      'career-match-return': () => {
        const match = currentMatch(live);
        if (live.screen !== 'match' || !match || !matchHasEnded(live, match) || !saveReplay(true)) return;
        leaveMatch();
        render();
      },
      'career-next-season': value => change(career => {
        if (career.season !== Number(value)) return career;
        const next = advanceCareerSeason(career);
        Object.assign(calendar,{month:null,selected:null,message:''});
        championsView = {};
        return next;
      }, 'Nova temporada iniciada.'),
      'career-market-page': value => {
        filters.page = Number(value);
        updateMarketResults();
        app.querySelector('#career-market-count')?.focus();
      },
      'career-sign': value => {
        change(career => signCareerPlayer(career, value), 'Jogador contratado. Confira a reserva em Elenco.');
        const card = document.getElementById(`career-offer-${value}`);
        (card || app.querySelector('#career-market-count'))?.focus({preventScroll: true});
      },
      'career-development-player': id => {
        if (tab !== 'club' || !read().roster.some(player => player.id === id)) return;
        development.selectedId = id;
        development.plan = 'technique';
        updateDevelopment({reveal: true});
      },
      'career-injury-open': id => {
        Object.assign(development,{selectedId:id,filter:'injured',search:'',plan:'recovery'});
        setTab('club');
        navigate('career');
      },
      'career-development-filter': value => {
        if (tab !== 'club' || !Object.hasOwn(DEVELOPMENT_FILTERS, value)) return;
        development.filter = value;
        updateDevelopment({resetList: true});
      },
      'career-development-plan': value => {
        if (tab !== 'club' || !['technique', 'potential', 'recovery', 'form', 'intense'].includes(value)) return;
        development.plan = value;
        updateDevelopment();
      },
      'career-development-reset': () => {
        Object.assign(development, {search: '', filter: 'all'});
        updateDevelopment({resetList: true});
      },
      'career-train': value => {
        const [plan,id] = value.split(':');
        const scroll = app.querySelector('[data-development-list]')?.scrollTop ?? 0;
        development.selectedId = id;
        development.animate = true;
        change(career => trainCareerPlayer(career,id,plan), 'Sessão concluída.');
        development.animate = false;
        const list = app.querySelector('[data-development-list]');
        if (list) list.scrollTop = scroll;
        app.querySelector('.career-dev-feedback')?.focus({preventScroll: true});
      },
      'career-sell': openSale,
      'career-transfer-open': openTransferOffer,
      'career-transfer-negotiate': openCounteroffer,
      'career-transfer-counter': sendCounteroffer,
      'career-transfer-confirm': confirmSale,
      'career-transfer-cancel': value => change(career => cancelCareerListing(career, value), 'Jogador retirado da lista de venda.'),
      'career-transfer-reject': value => change(career => rejectCareerOffer(career, value), 'Proposta recusada. Outros clubes podem fazer ofertas.'),
    },
  };
}
