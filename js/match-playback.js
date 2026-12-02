import {escapeHtml as escapeHtml} from './html.js';
import {matchTeams} from './engine.js';
import {matchIncidentsAt,playerSentOff} from './match-discipline.js';
import {goalOriginLabel} from './match-goal-origins.js';
import { currentMatch } from './match-session.js';
import { createMatchMotion, advanceMatchMinute, formatMatchClock, formatMatchEventMinute, matchAddedMinutes, matchPhase, scoreAt, normalizeMatchSpeed } from './match-motion.js';
import {goalsAt,renderMatchGoals} from './match-goals.js';
import {penaltyProgress,advancePenaltyReplay,matchHasEnded,renderPenaltyMarks} from './match-penalties.js';


export function initMatchPlayback({ app, state, onFinish, onSave }) {
  let frame = null, previousTime = null, observer = null, nodes = null, motion = null, motionKey = '', motionResult = null, width = 0, height = 0, savedAt = 0;
  const stop = () => { if (frame !== null) cancelAnimationFrame(frame); frame = null; previousTime = null; };
  const position = (element, point) => {
    element.style.transform = `translate3d(${(point.x * width / 100).toFixed(2)}px,${(point.y * height / 100).toFixed(2)}px,0) translate(-50%,-50%)`;
  };
  function paint() {
    const match = currentMatch(state);
    if (!nodes || !match || !motion) return;
    const scene = motion.at(state.matchMinute);
    nodes.players.forEach((element, index) => { element.classList.toggle('booked',match.result.events.some(e=>e.type==='yellow'&&e.team===motion.anchors[index].side&&e.player.id===motion.anchors[index].id&&e.minute<=state.matchMinute));element.classList.toggle('sent-off',playerSentOff(match.result,motion.anchors[index].side,motion.anchors[index].id,state.matchMinute)); if (scene.players[index]) position(element, scene.players[index]); });
    const substitutions = match.result.events.filter(event=>event.type==='substitution' && event.outgoing && event.minute<=state.matchMinute);
    for (const change of substitutions) {
      const index = nodes.players.findIndex(el=>el.classList.contains(change.team) && el.dataset.playerSlot===change.slotId);
      if (index<0) continue;
      const element = nodes.players[index], player = change.player;
      if (element.dataset.substitute!==player.id) {
        element.dataset.substitute=player.id;
        if(player.camisa)element.querySelector('b').textContent=player.camisa;
        element.title=player.nome;
      }
      element.classList.toggle('sent-off',playerSentOff(match.result,change.team,player.id,state.matchMinute));
      element.classList.toggle('booked',match.result.events.some(event=>event.type==='yellow' && event.team===change.team && event.player.id===player.id && event.minute<=state.matchMinute));
    }
    if (scene.owner !== nodes.activeOwner) {
      nodes.players[nodes.activeOwner]?.classList.toggle('on-ball', false);
      nodes.players[scene.owner]?.classList.toggle('on-ball', true);
      nodes.activeOwner = scene.owner;
    }
    position(nodes.ball, scene.ball);
    if(nodes.setPiece){
      const event=scene.setPiece,key=event?`${event.type}:${event.side}:${event.at}`:'';
      nodes.setPiece.hidden=!event||(!event.card&&['foul','corner'].includes(event.type));
      if(key!==nodes.setPieceKey){
        nodes.setPieceKey=key;
        nodes.ball.classList.toggle('set-piece-ball',!!event);
        if(event){
          const team=state.tournament.teams.find(t=>t.id===((event.cardTeam||event.side)==='home'?match.homeId:match.awayId));
          nodes.setPiece.style.setProperty('--restart-color',team?.id===state.tournament.userTeamId?'#13754b':'#3169b8');
          nodes.setPieceTitle.textContent=`${event.card==='red'?'Cartão vermelho':event.card==='yellow'?'Cartão amarelo':event.type==='penalty'?'Pênalti':event.type==='corner'?'Escanteio':'Falta'} · ${formatMatchEventMinute(match.result,event.at)}′`;
          nodes.setPieceTeam.textContent=team?.ano&&team.name.endsWith(` ${team.ano}`)?team.name.slice(0,-String(team.ano).length-1):team?.name||'';
        }
      }
    }
    const score = scoreAt(match.result, state.matchMinute);
    nodes.scores.forEach((element, index) => { const value = String(score[index]); if (element.textContent !== value) element.textContent = value; });
    if(nodes.goals){
      const count=matchIncidentsAt(match.result,state.matchMinute).length;
      if(count!==nodes.goalCount){
        const data=nodes.goals.dataset||{};
        nodes.goals.innerHTML=renderMatchGoals(match.result,state.matchMinute,{home:data.homeName,away:data.awayName});nodes.goalCount=count;
      }
    }
    if (nodes.aggregate) nodes.aggregate.textContent = `${Number(nodes.aggregate.dataset.home)+score[0]} – ${Number(nodes.aggregate.dataset.away)+score[1]}`;
    const clock = formatMatchClock(state.matchMinute,match.result);
    if (nodes.clock.textContent !== clock) nodes.clock.textContent = clock;
    if (nodes.addedTime) {
      const added = matchAddedMinutes(match.result, state.matchMinute), label = `+${added}`;
      nodes.addedTime.hidden = !added;
      if (nodes.addedTime.textContent !== label) {
        nodes.addedTime.textContent = label;
        nodes.addedTime.setAttribute('aria-label', `${added} minutos de acréscimo`);
      }
    }
    const progress=penaltyProgress(state,match);
    if(nodes.penalties){
      nodes.penalties.hidden=state.matchMinute<match.result.duration;
      if(nodes.penaltyCount!==progress.revealed){
        const data=nodes.penalties.dataset;
        nodes.penalties.innerHTML=renderPenaltyMarks(state,match,{home:data.homeName,away:data.awayName},escapeHtml);
        nodes.penaltyCount=progress.revealed;
        for(const row of nodes.penalties.querySelectorAll('.shootout-dots'))row.scrollLeft=row.scrollWidth;
      }
    }
    const phase = progress.playing?'':matchPhase(match.result,state.matchMinute);
    if (nodes.phase.textContent !== phase) nodes.phase.textContent = phase;
    const goal = match.result.events.filter(event => event.type === 'goal' && event.minute <= state.matchMinute).at(-1);
    const showGoal = goal && state.matchMinute - goal.minute < 1.4 * normalizeMatchSpeed(state.matchSpeed) && state.matchMinute < match.result.duration;
    nodes.goal.classList.toggle('visible', !!showGoal);
    if (showGoal) {
      const text = `${goalOriginLabel(goal.origin)?goalOriginLabel(goal.origin)+' · ':''}${formatMatchEventMinute(match.result,goal.minute)}′ · ${goal.player.nome}`;
      if (nodes.goalName.textContent !== text) nodes.goalName.textContent = text;
    }
  }
  function attach() {
    stop(); observer?.disconnect(); nodes = null;
    state.matchSpeed=normalizeMatchSpeed(state.matchSpeed);
    state.matchPlaying=false;
    if (state.screen !== 'match') return;
    const match = currentMatch(state), pitch = app.querySelector('[data-live-pitch]');
    if (!match || !pitch) return;
    state.matchPlaying=!document.hidden && !matchHasEnded(state,match);
    const [home, away] = matchTeams(state.tournament, match);
    const key = `${state.tournament.seed}:${match.id}:${home.id}:${away.id}`;
    if (key !== motionKey || motionResult !== match.result) { motion = createMatchMotion(home, away, match, {seed:state.tournament.seed}); motionKey = key; motionResult = match.result; }
    nodes = {
      players: [...pitch.querySelectorAll('[data-match-player]')], ball: pitch.querySelector('[data-match-ball]'),
      scores: [...app.querySelectorAll('.score-numbers>span')], clock: app.querySelector('.score-clock'),
      goal: app.querySelector('[data-goal-notice]'), goalName: app.querySelector('[data-goal-name]'),
      phase: app.querySelector('[data-match-phase]'),
      addedTime: app.querySelector('[data-match-added-time]'),
      aggregate: app.querySelector('[data-match-aggregate]'),
      goals: app.querySelector('[data-match-goals]'), goalCount:-1,
      penalties:app.querySelector('[data-penalty-marks]'),penaltyCount:-1,
      setPiece:pitch.querySelector('[data-set-piece-notice]'),setPieceTitle:pitch.querySelector('[data-set-piece-title]'),setPieceTeam:pitch.querySelector('[data-set-piece-team]'),setPieceKey:null,
      activeOwner: -1,
    };
    [...nodes.players, nodes.ball].forEach(element => { element.style.left = '0'; element.style.top = '0'; });
    const measure = () => { width = pitch.clientWidth; height = pitch.clientHeight; paint(); };
    observer = new ResizeObserver(measure); observer.observe(pitch); measure();
  }
  function tick(timestamp) {
    frame = null;
    if (!state.matchPlaying || state.screen !== 'match') return;
    const match = currentMatch(state);
    if (!match) return;
    if (previousTime !== null){
      const elapsed=Math.min(250,timestamp-previousTime);
      if(state.matchMinute<match.result.duration)state.matchMinute=advanceMatchMinute(state.matchMinute,elapsed,state.matchSpeed,match.result.duration);
      else advancePenaltyReplay(state,match,elapsed);
    }
    previousTime = timestamp; paint();
    if (matchHasEnded(state,match)) { stop(); state.matchPlaying = false; onFinish(); return; }
    if (timestamp - savedAt >= 5000) { savedAt = timestamp; onSave(); }
    frame = requestAnimationFrame(tick);
  }
  function start() { stop(); if (nodes && state.matchPlaying) frame = requestAnimationFrame(tick); }
  return { attach, start, stop, paint };
}
