import {playerInjured, progressCareerPlayers} from './career-development.js';
import {allSquads} from '../data/game-squads.js';
import {squadsForMode} from '../data/competitions.js';
import {CAREER_LEAGUES, careerLeague, careerSeasonTeam} from '../data/career-leagues.js';
import {FIRST_LIBERTADORES_GROUPS, LIBERTADORES_DATES, LIBERTADORES_PLACES} from '../data/career-2026/libertadores.js';
import {FIRST_SUDAMERICANA_GROUPS, SUDAMERICANA_DATES, startsInSudamericana} from '../data/career-2026/sudamericana.js';
import {SUDAMERICANA_CLUBS} from '../data/career-2026/sudamericana-clubs.js';
import {LIBERTADORES_CLUBS} from '../data/career-2026/libertadores-clubs.js';
import {FIRST_CHAMPIONS_FIELD, startsInChampions} from '../data/career-2026/champions-qualifiers.js';
import {MARKET_EUR_TO_BRL} from '../data/career-2026/market-values.js';
import {
  FORMATIONS, calculateTeam, createCareerChampionsTournament, hashSeed, mulberry32, playNextRound,
  positionFit, simulateMatch, simulateTournament, squadTeam, teamForNextMatch, upgradeCareerChampionsBracket,
} from './engine.js';
import {goalsAt} from './match-goals.js';
import {matchExpulsions} from './match-discipline.js';
import {formatMatchEventMinute} from './match-motion.js';
import {matchHasEnded} from './match-penalties.js';
import {careerPlayerValuation, careerMarketOffer, capCareerPrice} from './career-market.js';
import {movableSlots} from './draft.js';

export const CAREER_KEY = 'coach-career';
export const CAREER_CALENDAR_VERSION = 3;
export const CAREER_TEAM = 'career-user';
export const CHAMPIONS_PLACES = 4;
export const EUROPA_PLACES = 3;
const southAmerican = career => Object.hasOwn(LIBERTADORES_PLACES,career.leagueId);
export const careerContinental = career => career.champions?.tournament.competition ?? (southAmerican(career) ? 'libertadores' : 'champions');
export const continentalLabel = competition => ({libertadores:'Libertadores',sudamericana:'Sul-Americana',champions:'Champions League',europa:'Europa League'})[competition];
export const SUDAMERICANA_PLACES = 6;
export const careerContinentalDates = career => careerContinental(career)==='sudamericana' ? SUDAMERICANA_DATES : LIBERTADORES_DATES;
export const careerContinentalName = career => continentalLabel(careerContinental(career));
const hasLibertadoresTitleBerth = competition => competition === 'libertadores' || competition === 'sudamericana';
export const careerContinentalTitleBerth = career => {
  const tournament = career.champions?.tournament;
  if (!tournament?.complete || tournament.championId !== CAREER_TEAM) return null;
  return tournament.competition ?? 'champions';
};
export const careerContinentalPlaces = career => LIBERTADORES_PLACES[career.leagueId] ?? (careerHasChampions(career) ? CHAMPIONS_PLACES : 0);
const championsLeagues = ['bundesliga', 'premier', 'laliga', 'seriea'].map(careerLeague);
export const careerHasChampions = career => championsLeagues.some(league => league.id === career.leagueId);
export const CAREER_STYLES = {
  balanced: {name: 'Equilibrado', description: 'Equilíbrio entre atacar e defender.'},
  attacking: {
    name: 'Ofensivo', description: 'Acelera o jogo e cria mais chances, mas deixa espaços na defesa.',
    profile: {attack: 1.12, midfield: 1, defense: 0.94, tempo: 0.18},
  },
  defensive: {
    name: 'Defensivo', description: 'Protege a defesa e diminui o ritmo, com menos chegada ao ataque.',
    profile: {attack: 0.92, midfield: 1, defense: 1.12, tempo: -0.18},
  },
  counter: {
    name: 'Contra-ataque', description: 'Reforça a defesa e sai rápido quando recupera a bola, cedendo espaço no meio.',
    profile: {attack: 1.04, midfield: 0.88, defense: 1.07, tempo: -0.04},
  },
};
export const careerStyle = career => Object.hasOwn(CAREER_STYLES, career.playStyle) ? career.playStyle : 'balanced';

export function changeCareerStyle(career, style) {
  if (!Object.hasOwn(CAREER_STYLES, style)) throw Error('Escolha um estilo de jogo válido.');
  return {...career, playStyle: style};
}

export const CAREER_CRESTS = ['bola', 'leao', 'aguia', 'montanha', 'estrela', 'listras', 'raio', 'torre'];
export const MAX_CAREER_ROSTER = 32;
export const careerRosterLimit = career => Math.max(MAX_CAREER_ROSTER, (careerSeasonTeam(career.clubId)?.jogadores.length ?? 0) + 3);
const CAREER_VERSION = 2;
const STARTING_BUDGET = 1_383;
const brazilianSquads = squadsForMode(allSquads, 'copa-do-brasil');
const clubs = new Map();
for (const squad of brazilianSquads) {
  const previous = clubs.get(squad.clubId);
  if (!previous || Number(squad.ano) > Number(previous.ano)) clubs.set(squad.clubId, squad);
}
const opponents = new Map(brazilianSquads.map(squad => [squad.id, squad]));
const opponentTeams = new Map();
const careerPlayerPool = brazilianSquads.flatMap(squad => squad.jogadores);
// The order matches the starter IDs used by saves before the catalog roster.
const startingRoster = [
  ['cruzeiro-1997', 'dida'],
  ['vasco-1997', 'carlos-germano'],
  ['gremio-2001', 'anderson-lima'],
  ['sao-paulo-2006', 'miranda'],
  ['gremio-2001', 'anderson-polga'],
  ['atletico-mineiro-2021', 'guilherme-arana'],
  ['internacional-2008', 'marcao-marcos-alberto-skavinski'],
  ['flamengo-2025', 'danilo-luiz-da-silva'],
  ['flamengo-2022', 'joao-gomes'],
  ['vasco-1997', 'juninho-pernambucano'],
  ['gremio-2017', 'ramiro'],
  ['fluminense-2023', 'andre-trindade-da-costa-neto'],
  ['sao-paulo-2008', 'dagoberto'],
  ['flamengo-2025', 'luiz-araujo'],
  ['flamengo-2009', 'adriano'],
  ['fluminense-2012', 'rafael-sobis'],
].map(([squadId, id]) => opponents.get(squadId).jogadores.find(player => player.id === id));
const isLegacyPlayer = player => /^career-(?:starter|youth)-/.test(player.id);
const ratingGap = (player, target) => Math.abs(player.ovr - target);

function shuffled(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function careerFixtures(career) {
  const league = careerLeague(career.leagueId);
  if (league?.rounds) {
    const id = code => `career26-${league.id}-${code}`;
    return league.rounds.map(([, games]) => games.map(pair => pair.map(code => id(code) === career.clubId ? CAREER_TEAM : id(code))));
  }
  return leagueFixtures(CAREER_TEAM, career.opponentIds, career.seed + career.season);
}

function leagueFixtures(firstTeam, opponents, seed) {
  const teams = [firstTeam, ...shuffled(opponents, mulberry32(seed))];
  const firstLeg = [];
  for (let round = 0; round < teams.length - 1; round++) {
    const fixtures = [];
    for (let i = 0; i < teams.length / 2; i++) {
      const left = teams[i], right = teams[teams.length - i - 1];
      fixtures.push(round % 2 ? [right, left] : [left, right]);
    }
    firstLeg.push(fixtures);
    teams.splice(1, 0, teams.pop());
  }
  return [...firstLeg, ...firstLeg.map(round => round.map(([home, away]) => [away, home]))];
}

export function nextCareerMatch(career) {
  return careerFixtures(career)[career.round]?.find(fixture => fixture.includes(CAREER_TEAM)) ?? null;
}

export function careerClub(career, id) {
  if (id === CAREER_TEAM) return {...(careerSeasonTeam(career.clubId) ?? {nome: career.name, crest: career.crest}), jogadores: career.roster};
  const club = careerSeasonTeam(id) ?? LIBERTADORES_CLUBS.get(id) ?? SUDAMERICANA_CLUBS.get(id) ?? opponents.get(id);
  if (!club || !careerSeasonTeam(id)) return club;
  const deals = new Map((career.transferDeals ?? []).map(deal => [deal.player.id, deal]));
  const owned = new Set(career.roster.map(player => player.id));
  const jogadores = club.jogadores.filter(player => !deals.has(player.id));
  for (const deal of deals.values()) if (deal.clubId === id && !owned.has(deal.player.id)) jogadores.push(deal.player);
  return {...club, jogadores};
}

export const careerCompetitionName = career => careerLeague(career.leagueId)?.name ?? 'Campeonato Brasileiro';

// Use an augmenting path so flexible players can move aside for a teammate
// who only fits one role. The final assignment always uses distinct players.
function bestLineup(roster, formation) {
  const assigned = {};
  const slots = FORMATIONS[formation].slots;
  function place(candidate, visited) {
    const options = slots.filter(slot => positionFit(candidate, slot) !== null)
      .sort((a, b) => positionFit(candidate, a) - positionFit(candidate, b));
    for (const slot of options) {
      if (visited.has(slot.id)) continue;
      visited.add(slot.id);
      if (!assigned[slot.id] || place(assigned[slot.id], visited)) {
        assigned[slot.id] = candidate;
        return true;
      }
    }
    return false;
  }
  const ordered = [...roster].sort((a, b) => b.ovr - a.ovr);
  for (const candidate of ordered) {
    place(candidate, new Set());
    if (Object.keys(assigned).length === slots.length) break;
  }
  if (Object.keys(assigned).length !== slots.length) return null;
  return Object.fromEntries(Object.entries(assigned).map(([slot, candidate]) => [slot, candidate.id]));
}

function startingLineup(roster) {
  for (const formation of Object.keys(FORMATIONS)) {
    const lineup = bestLineup(roster, formation);
    if (lineup) return {formation, lineup};
  }
  throw Error('O elenco não tem onze jogadores compatíveis.');
}

export function createCareer(seed, clubId) {
  if (clubId) {
    const club = careerSeasonTeam(clubId);
    if (!club) throw Error('Escolha um clube válido.');
    const league = careerLeague(club.leagueId);
    const roster = [...club.jogadores];
    return migrateCareerChampions({
      version: CAREER_VERSION, seed, clubId, leagueId: league.id, name: club.nome,
      season: 1, round: 0, currency: 'EUR', budget: STARTING_BUDGET, calendar: {season:1,version:CAREER_CALENDAR_VERSION,...(LIBERTADORES_PLACES[league.id]&&{competition:startsInSudamericana(clubId)?'sudamericana':'libertadores'})},
      roster, opponentIds: league.teams.filter(team => team.id !== clubId).map(team => team.id),
      ...startingLineup(roster), results: [], seasons: [],
    });
  }
  const roster = [...startingRoster];
  const opponentIds = [...clubs.values()].slice(0, 15).map(squad => squad.id);
  if (opponentIds.length % 2 === 0) opponentIds.pop();
  return {
    version: CAREER_VERSION, seed, name: 'Meu time', crest: CAREER_CRESTS[0],
    season: 1, round: 0, currency: 'EUR', budget: STARTING_BUDGET, calendar: {season:1,version:CAREER_CALENDAR_VERSION},
    roster, opponentIds, formation: '4-3-3', lineup: bestLineup(roster, '4-3-3'), results: [], seasons: [],
  };
}

export function migrateCareerCurrency(career) {
  if (career.currency === 'EUR') return career;
  const fromReais = amount => Math.round(amount / MARKET_EUR_TO_BRL);
  const convertResults = round => round.map(match => match.income === undefined
    ? match : {...match, income: fromReais(match.income)});
  const {replay} = career;
  return {
    ...career,
    currency: 'EUR',
    budget: fromReais(career.budget),
    results: career.results.map(convertResults),
    seasons: career.seasons.map(season => ({...season, prize: fromReais(season.prize)})),
    replay: replay ? {...replay, income: fromReais(replay.income), results: convertResults(replay.results)} : replay,
  };
}

function updateCatalogRatings(career) {
  let development = career.development;
  const updatePlayer = player => {
    if (player.ratingKind !== 'career-estimate') return player;
    const offer = careerPlayerValuation(player);
    const state = development?.players?.[player.id];
    if (offer?.league.id === 'brasileirao' && offer.player.ratingKind === 'career-estimate' && !state) {
      return offer.player.ovr === player.ovr ? player : {...player, ovr: offer.player.ovr};
    }
    if (offer?.league.id !== 'argentina' || offer.player.ratingKind !== 'career-fc27') return player;
    const baseOvr = offer.player.ovr;
    const delta = baseOvr - (state?.baseOvr ?? player.ovr);
    const ovr = Math.max(40, Math.min(99, player.ovr + delta));
    if (state) {
      const updated = {...state, baseOvr, potential: Math.max(ovr, Math.min(99, state.potential + delta))};
      development = {...development, players: {...development.players, [player.id]: updated}};
    }
    return {...player, ovr, ratingKind: 'career-fc27'};
  };
  const roster = career.roster.map(updatePlayer);
  const transferDeals = career.transferDeals?.map(deal => {
    if (deal.player.ratingKind !== 'career-estimate' || careerPlayerValuation(deal.player)?.league.id !== 'argentina') return deal;
    const player = updatePlayer(deal.player);
    return player === deal.player ? deal : {...deal, player};
  });
  const rosterChanged = roster.some((player, index) => player !== career.roster[index]);
  const dealsChanged = transferDeals?.some((deal, index) => deal !== career.transferDeals[index]);
  return rosterChanged || dealsChanged
    ? {...career, roster, ...(dealsChanged && {transferDeals}), ...(development !== career.development && {development})}
    : career;
}

export function migrateCareerRoster(career) {
  if ((career.transferOffers ?? []).some(offer => offer.price > capCareerPrice(offer.price)))
    career = {...career, transferOffers: career.transferOffers.map(offer => ({...offer, price: capCareerPrice(offer.price)}))};
  if (Object.hasOwn(career, 'facilities')) {
    career = {...career};
    delete career.facilities;
  }
  if (career.version >= CAREER_VERSION) return updateCatalogRatings(career);
  const used = new Set(career.roster.filter(player => !isLegacyPlayer(player)).map(player => player.id));
  const lineup = {...career.lineup};
  const slots = new Map(FORMATIONS[career.formation].slots.map(slot => [lineup[slot.id], slot]));
  const roster = career.roster.map(player => {
    if (!isLegacyPlayer(player)) return player;
    const slot = slots.get(player.id);
    const role = slot ?? player.tags[0];
    const available = candidate => candidate && !used.has(candidate.id) && positionFit(candidate, role) !== null;
    const preferred = startingRoster[Number(player.id.match(/^career-starter-(\d+)$/)?.[1])];
    const missingRoles = candidate => player.tags.filter(tag => positionFit(candidate, tag) === null).length;
    const replacement = available(preferred) ? preferred : careerPlayerPool.filter(available).sort((a, b) =>
      missingRoles(a) - missingRoles(b) || ratingGap(a, player.ovr) - ratingGap(b, player.ovr)
    )[0];
    used.add(replacement.id);
    if (slot) lineup[slot.id] = replacement.id;
    return replacement;
  });
  return updateCatalogRatings({...career, version: CAREER_VERSION, roster, lineup});
}

export function careerPicks(career) {
  return FORMATIONS[career.formation].slots.map(slot => ({
    slot, player: career.roster.find(p => p.id === career.lineup[slot.id]),
  }));
}

export function changeCareerFormation(career, formation) {
  if (!Object.hasOwn(FORMATIONS, formation)) throw Error('Escolha uma formação válida.');
  const lineup = bestLineup(career.roster, formation);
  if (!lineup) throw Error('O elenco não tem jogadores compatíveis com todas as vagas dessa formação.');
  return {...career, formation, lineup};
}

export function careerDestinations(career, playerId) {
  if (playerInjured(career, playerId)) return [];
  const candidate = career.roster.find(player => player.id === playerId);
  if (!candidate) return [];
  const picks = careerPicks(career);
  if (picks.some(pick => pick.player.id === playerId)) return movableSlots({picks}, career.formation, playerId);
  return picks.map(({slot}) => slot).filter(slot => positionFit(candidate, slot) !== null);
}

export function changeCareerStarter(career, slotId, playerId) {
  if (!careerDestinations(career, playerId).some(slot => slot.id === slotId)) throw Error('Escolha uma posição compatível destacada no campo.');
  const lineup = {...career.lineup};
  const origin = Object.keys(lineup).find(id => lineup[id] === playerId);
  if (origin) lineup[origin] = lineup[slotId];
  lineup[slotId] = playerId;
  return {...career, lineup};
}

export function signCareerPlayer(career, id) {
  const offer = careerMarketOffer(career, id);
  if (!offer) throw Error('Jogador não encontrado no mercado.');
  if (career.roster.some(player => player.id === offer.player.id)) throw Error('Esse jogador já está no elenco.');
  if (career.roster.length >= careerRosterLimit(career)) throw Error('O elenco está cheio. Conclua uma venda em Negociações para abrir vaga.');
  if (offer.price === null) throw Error('Jogador sem valor de mercado confirmado.');
  if (career.budget < offer.price) throw Error('Saldo insuficiente para a contratação.');
  const player = careerPlayerValuation(offer.player)?.id === offer.id
    ? offer.player : {...offer.player, marketOfferId: offer.id};
  return {...career, budget: career.budget - offer.price, roster: [...career.roster, player]};
}

export function careerReserveReplacements(career, slotId) {
  const slot = FORMATIONS[career.formation].slots.find(candidate => candidate.id === slotId);
  if (!slot) return [];
  const starters = new Set(Object.values(career.lineup));
  return career.roster.filter(player => !starters.has(player.id) && positionFit(player, slot) !== null)
    .sort((a, b) => positionFit(a, slot) - positionFit(b, slot) || b.ovr - a.ovr);
}

export function careerSale(career, id) {
  const player = career.roster.find(candidate => candidate.id === id);
  if (!player) throw Error('Jogador não encontrado no elenco.');
  const valuation = careerPlayerValuation(player);
  if (valuation?.price == null) throw Error('Jogador sem valor de mercado confirmado no Transfermarkt.');
  const price = valuation.price;

  const roster = career.roster.filter(candidate => candidate.id !== id);
  const slot = FORMATIONS[career.formation].slots.find(slot => career.lineup[slot.id] === id);
  let lineup = career.lineup;
  if (slot) {
    const [replacement] = careerReserveReplacements(career, slot.id);
    lineup = replacement ? {...lineup, [slot.id]: replacement.id} : bestLineup(roster, career.formation);
    if (!lineup) throw Error('A venda deixaria o time sem onze titulares compatíveis com a formação atual.');
  }
  return {player, valuation, price, roster, lineup, changesLineup: Boolean(slot)};
}

export function sellCareerPlayer(career, id) {
  const {price, roster, lineup} = careerSale(career, id);
  return {...career, budget: career.budget + price, roster, lineup};
}

const transferClock = career => career.season * 10000 + career.round +
  (career.champions?.tournament?.matches ?? []).filter(match => match.result && [match.homeId, match.awayId].includes(CAREER_TEAM)).length;

export function listCareerPlayer(career, id) {
  if ((career.transferListings ?? []).some(entry => entry.playerId === id)) throw Error('Jogador já está à venda.');
  const {price} = careerSale(career, id);
  return {...career, transferListings: [...(career.transferListings ?? []),
    {playerId: id, price, due: transferClock(career) + 1 + hashSeed(id) % 3, wave: 0}]};
}

export function cancelCareerListing(career, id) {
  return {...career, transferListings: (career.transferListings ?? []).filter(entry => entry.playerId !== id),
    transferOffers: (career.transferOffers ?? []).filter(offer => offer.playerId !== id)};
}

export function proposeCareerCounteroffer(career, id, percentage, replyDay) {
  if (![5,10,15,20,25].includes(percentage)) throw Error('Escolha um valor para a contraproposta.');
  const offer = (career.transferOffers ?? []).find(item => item.id === id);
  if (!offer || offer.negotiation) throw Error('Proposta indisponível para negociação.');
  const price = capCareerPrice(offer.price * (1 + percentage / 100));
  if (price <= offer.price) throw Error('Esta proposta já atingiu o limite de preço.');
  return {...career,transferOffers:career.transferOffers.map(item => item === offer
    ? {...item,negotiation:{status:'pending',price,replyDay,replyMatch:transferClock(career)+1}} : item)};
}

export function updateCareerTransferOffers(career) {
  const now = transferClock(career);
  let changed = false;
  const offers = (career.transferOffers ?? []).map(offer => {
    const request = offer.negotiation;
    if (request?.status !== 'pending' || now < request.replyMatch && (career.calendar?.day ?? '') < request.replyDay) return offer;
    const premium = (request.price / offer.price - 1) * 100;
    const limit = 8 + hashSeed(offer.id + ':negotiation') % 17;
    const accepted = premium <= limit + .05;
    changed = true;
    return {...offer,price:accepted ? request.price : offer.price,negotiation:{...request,status:accepted?'accepted':'declined'}};
  });
  const listings = (career.transferListings ?? []).filter(entry => career.roster.some(player => player.id === entry.playerId)).map(entry => {
    const price = careerPlayerValuation(career.roster.find(player => player.id === entry.playerId))?.price;
    if (price !== null && price !== undefined && price !== entry.price) {entry = {...entry, price}; changed = true;}
    if (now < entry.due || offers.some(offer => offer.playerId === entry.playerId)) return entry;
    const player = career.roster.find(player => player.id === entry.playerId);
    const candidates = CAREER_LEAGUES.flatMap(league => league.teams)
      .filter(club => club.id !== career.clubId && !careerClub(career, club.id).jogadores.some(candidate => candidate.id === player.id)
        && Math.max(...club.jogadores.map(candidate => candidate.ovr)) >= Math.min(91, player.ovr) - 7)
      .sort((a, b) => hashSeed(`${career.seed}:${entry.playerId}:${entry.wave}:${a.id}`) - hashSeed(`${career.seed}:${entry.playerId}:${entry.wave}:${b.id}`));
    for (const club of candidates.slice(0, 2)) {
      const id = `${career.season}:${entry.playerId}:${entry.wave}:${club.id}`;
      const factor = .9 + (hashSeed(id) % 26) / 100;
      offers.push({id, playerId: player.id, clubId: club.id, price: capCareerPrice(entry.price * factor), season: career.season});
    }
    changed = true;
    return {...entry, wave: entry.wave + 1, due: now + 3};
  });
  return changed || listings.length !== (career.transferListings ?? []).length
    ? {...career, transferListings: listings, transferOffers: offers} : career;
}

export function rejectCareerOffer(career, id) {
  if (!(career.transferOffers ?? []).some(offer => offer.id === id)) throw Error('Proposta não encontrada.');
  return {...career, transferOffers: career.transferOffers.filter(offer => offer.id !== id),
    transferListings: (career.transferListings ?? []).map(entry => ({...entry, due: Math.max(entry.due, transferClock(career) + 2)}))};
}

export function acceptCareerOffer(career, id) {
  if (career.replay?.round === career.round && career.replay?.season === career.season || career.champions?.replay)
    throw Error('Conclua a partida em andamento antes de negociar.');
  const pendingOffer = (career.transferOffers ?? []).find(candidate => candidate.id === id);
  const offer = pendingOffer && pendingOffer.negotiation?.status !== 'pending' ? {...pendingOffer, price: capCareerPrice(pendingOffer.price)} : null;
  if (!offer || !(career.transferListings ?? []).some(entry => entry.playerId === offer.playerId)) throw Error('Proposta indisponível.');
  const {player, roster, lineup} = careerSale(career, offer.playerId);
  const next = cancelCareerListing(career, player.id);
  return {...next, roster, lineup, budget: career.budget + offer.price,
    transferDeals: [...(career.transferDeals ?? []), {...offer, player}]};
}

export function releaseCareerPlayer(career, id) {
  if (Object.values(career.lineup).includes(id)) throw Error('Passe o jogador para a reserva antes de liberar.');
  if (!career.roster.some(p => p.id === id)) throw Error('Jogador não encontrado.');
  return {...career, roster: career.roster.filter(p => p.id !== id)};
}

export function renameCareerClub(career, name, crest) {
  if (career.clubId) throw Error('Esta campanha usa a identidade oficial do clube.');
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 32 || !CAREER_CRESTS.includes(crest)) throw Error('Escolha um escudo e informe um nome de até 32 caracteres.');
  return {...career, name: clean, crest};
}

export function careerTable(career) {
  return leagueTable(career, [CAREER_TEAM, ...career.opponentIds], career.results);
}

function leagueTable(career, teamIds, results) {
  const rows = new Map(teamIds.map(id => [id, {
    id, played: 0, points: 0, wins: 0, goalsFor: 0, goalsAgainst: 0,
  }]));
  for (const round of results) for (const match of round) {
    const home = rows.get(match.home), away = rows.get(match.away);
    for (const [row, scored, conceded] of [[home, match.homeGoals, match.awayGoals], [away, match.awayGoals, match.homeGoals]]) {
      row.played++;
      row.goalsFor += scored;
      row.goalsAgainst += conceded;
      row.points += scored > conceded ? 3 : scored === conceded ? 1 : 0;
      row.wins += Number(scored > conceded);
    }
  }
  return [...rows.values()].sort((a, b) =>
    b.points - a.points || b.wins - a.wins ||
    (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst) ||
    b.goalsFor - a.goalsFor || careerClub(career, a.id).nome.localeCompare(careerClub(career, b.id).nome, 'pt-BR')
  );
}

export function careerTopScorers(career) {
  const goals = [];
  const identities = new Map();
  let incomplete = false;
  for (const round of career.results) for (const match of round) {
    for (const side of ['home', 'away']) {
      const clubId = match[side];
      const scorers = (match.scorers ?? []).filter(scorer => scorer.team === side);
      if (scorers.reduce((total, scorer) => total + scorer.goals, 0) < match[`${side}Goals`]) incomplete = true;
      for (const scorer of scorers) {
        const legacyKey = JSON.stringify([clubId, scorer.name]);
        goals.push({...scorer, clubId, legacyKey});
        if (!scorer.playerId) continue;
        if (!identities.has(legacyKey)) identities.set(legacyKey, new Set());
        identities.get(legacyKey).add(scorer.playerId);
      }
    }
  }

  const players = new Map();
  for (const {playerId, name, goals: count, clubId, legacyKey} of goals) {
    const knownIds = identities.get(legacyKey);
    const id = playerId || (knownIds?.size === 1 ? knownIds.values().next().value : null);
    const key = JSON.stringify([clubId, id, id ? null : name]);
    if (!players.has(key)) players.set(key, {name, goals: 0, clubId, playerId: id});
    const player = players.get(key);
    player.goals += count;
  }
  return {
    players: [...players.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'pt-BR')),
    incomplete,
  };
}

// Season awards count domestic matches only; Champions has its own statistics.
export function careerSeasonScorers(career) {
  const results = career.results.map(round => round
    .filter(match => match.home === CAREER_TEAM || match.away === CAREER_TEAM)
    .map(match => {
      const side = match.home === CAREER_TEAM ? 'home' : 'away';
      return {home: CAREER_TEAM, away: null, homeGoals: match[`${side}Goals`], awayGoals: 0,
        scorers: (match.scorers ?? []).filter(scorer => scorer.team === side)
          .map(scorer => ({...scorer, team: 'home'}))};
    }));
  const ranking = careerTopScorers({...career, results});
  return {...ranking, players: ranking.players.filter(player => player.clubId === CAREER_TEAM)};
}

export function careerClubStats(career) {
  const continental = [...(career.champions?.tournament.matches ?? []),
    ...(career.libertadoresArchive?.tournament.matches ?? [])].filter(match => match.result)
    .map(({homeId, awayId, result}) => ({home: homeId, away: awayId, ...result}));
  const matches = [...career.results.flat(), ...continental]
    .filter(match => match.home === CAREER_TEAM || match.away === CAREER_TEAM);
  const goals = matches.reduce((sum, match) => sum + (match.home === CAREER_TEAM ? match.homeGoals : match.awayGoals), 0);
  const titles = [];
  for (const season of career.seasons) {
    if (season.position === 1) titles.push({season: season.number, competition: 'league'});
    if (season.championsWinner === CAREER_TEAM) titles.push({season: season.number, competition: season.continentalCompetition ?? (southAmerican(career)?'libertadores':'champions')});
  }
  if (!career.seasons.some(season => season.number === career.season)) {
    if (career.round >= careerFixtures(career).length && careerTable(career)[0]?.id === CAREER_TEAM)
      titles.push({season: career.season, competition: 'league'});
    if (career.champions?.tournament?.complete && career.champions.tournament.championId === CAREER_TEAM)
      titles.push({season: career.season, competition: careerContinental(career)});
  }
  return {played: matches.length, goals, titles};
}

function matchTeam(career, id) {
  if (id !== CAREER_TEAM) {
    const cacheKey = `${id}:${career.roster.map(player => player.id).join(',')}:${(career.transferDeals ?? []).map(deal => deal.id).join(',')}`;
    if (!opponentTeams.has(cacheKey)) {
      const club = (careerSeasonTeam(id) || LIBERTADORES_CLUBS.has(id) || SUDAMERICANA_CLUBS.has(id)) ? careerClub(career, id) : null;
      if (club) {
        const {formation, lineup: assignments} = startingLineup(club.jogadores);
        const lineup = FORMATIONS[formation].slots.map(slot => ({
          slot, player: club.jogadores.find(player => player.id === assignments[slot.id]), clubId: id, ano: club.ano,
        }));
        const starters = new Set(Object.values(assignments));
        const reserves = club.jogadores.filter(player => !starters.has(player.id)).map(player => ({player, clubId: id, ano: club.ano}));
        opponentTeams.set(cacheKey, {id, name: club.nome, clubId: id, lineup, reserves, strength: calculateTeam(lineup), formation});
      } else opponentTeams.set(cacheKey, squadTeam(opponents.get(id)));
    }
    return opponentTeams.get(cacheKey);
  }
  const entryFor = player => ({player, clubId: CAREER_TEAM, ano: career.season});
  if (careerPicks(career).some(pick => playerInjured(career, pick.player.id))) throw Error('Recupere ou substitua os jogadores lesionados antes de jogar.');
  const lineup = careerPicks(career).map(pick => {
    if (!pick.player || positionFit(pick.player, pick.slot) === null) throw Error('Complete a escalação antes de jogar.');
    return {...pick, ...entryFor(pick.player)};
  });
  const starters = new Set(Object.values(career.lineup));
  const reserves = career.roster.filter(player => !starters.has(player.id)).map(entryFor);
  const style = CAREER_STYLES[careerStyle(career)].profile;
  // Explicit null clears old Champions bonuses and survives JSON save/restore.
  return {id, name: career.name, crest: career.crest, isUser: true, lineup, reserves, strength: calculateTeam(lineup), formation: career.formation, tacticalProfile: style ?? null};
}

export function careerScorers(match) {
  const scorers = new Map();
  for (const goal of goalsAt(match, match.duration)) {
    const key = `${goal.team}:${goal.player.id}`;
    if (!scorers.has(key)) scorers.set(key, {playerId: goal.player.id, name: goal.player.nome, team: goal.team, goals: 0, minutes: []});
    const scorer = scorers.get(key);
    scorer.goals++;
    scorer.minutes.push(formatMatchEventMinute(match, goal.minute) + '′');
  }
  return [...scorers.values()];
}

function simulateCareerLeagueMatch(home, away, seed, matchChanges) {
  return simulateMatch(home, away, mulberry32(seed), {neutral: false, stoppageTimeAllowed: true, matchChanges});
}

// Career budgets and receipts are in thousands of euros.
const matchBaseIncome = {league: 2_500, group: 7_500, playoff: 12_000, round16: 12_000, quarter: 12_000, semi: 12_000, final: 85_000};

function careerMatchIncome(isHome, result, stage = 'league') {
  const base = matchBaseIncome[stage];
  if (stage === 'final') return result.winnerId === CAREER_TEAM ? base : 40_000;
  return base + (isHome ? 42 : 16)
    + (result.winnerId === CAREER_TEAM ? 26 : result.homeGoals === result.awayGoals ? 13 : 0);
}

function previousLeagueMatch(results, id) {
  return results?.find(match => [match.home, match.away].includes(id));
}

export function prepareCareerRound(career, matchChanges = []) {
  const fixtures = careerFixtures(career)[career.round];
  if (!fixtures) throw Error('A temporada já terminou.');
  const seed = career.seed + career.season * 1009 + career.round * 71;
  const id = `${career.season}:${career.round}`;
  let replay;
  let income = 0;
  const lastRound = career.results.at(-1) ?? career.leagueCarryover;
  const oldReplay = career.replay?.round === career.round - 1 && career.replay.season === career.season
    ? career.replay.tournament.userMatches[0] : null;
  const round = fixtures.map(([home, away], index) => {
    const teams = [home, away].map(id => teamForNextMatch(matchTeam(career, id),
      id === CAREER_TEAM && oldReplay ? oldReplay : previousLeagueMatch(lastRound, id)));
    const userMatch = home === CAREER_TEAM || away === CAREER_TEAM;
    // A change to one team's lineup or tactics must not reroll the other fixtures.
    const match = simulateCareerLeagueMatch(...teams, seed + index * 0x9e3779b9, userMatch ? matchChanges : []);
    const scorers = userMatch ? careerScorers(match)
      : match.scorers.map(({playerId, name, team, goals}) => ({playerId, name, team, goals}));
    const expulsions = matchExpulsions(match);
    const result = {home, away, homeGoals: match.homeGoals, awayGoals: match.awayGoals, scorers, ...(expulsions && {expulsions})};
    if (userMatch) {
      income = careerMatchIncome(home === CAREER_TEAM, match);
      result.income = income;
      result.incidents = careerMatchIncidents(match);
      replay = {
        seed, mode: 'career', teams, userTeamId: CAREER_TEAM,
        userMatches: [{
          id, homeId: home, awayId: away, round: career.round + 1, stage: 'league',
          stageLabel: `${careerCompetitionName(career)} · Rodada ${career.round + 1}`, result: match,
        }],
      };
    }
    return result;
  });
  return {id, round: career.round, season: career.season, tournament: replay, results: round, income, minute: 0, ...(matchChanges.length && {matchChanges})};
}

export function reviseCareerRound(replay, matchChanges) {
  const original = replay.tournament.userMatches[0];
  const index = replay.results.findIndex(row => row.home === original.homeId && row.away === original.awayId);
  const result = simulateCareerLeagueMatch(...replay.tournament.teams, replay.tournament.seed + index * 0x9e3779b9, matchChanges);
  return {...replay, matchChanges, income:careerMatchIncome(original.homeId === CAREER_TEAM, result),
    tournament:{...replay.tournament,userMatches:[{...original,result}]}};
}

export function commitCareerRound(career) {
  const replay = career.replay;
  if (!replay || career.round !== replay.round || career.season !== replay.season ||
      replay.minute < replay.tournament.userMatches[0].result.duration) return career;
  const match = replay.tournament.userMatches[0];
  const expulsions = matchExpulsions(match.result);
  const results = replay.results.map(result => {
    if (result.home !== match.homeId || result.away !== match.awayId) return result;
    const {expulsions: oldExpulsions, ...fixture} = result;
    return {...fixture, homeGoals: match.result.homeGoals, awayGoals: match.result.awayGoals, ...(replay.matchChanges?.length && {income: replay.income}),
      scorers: careerScorers(match.result), incidents: careerMatchIncidents(match.result), ...(expulsions && {expulsions})};
  });
  return developAfterMatch({
    ...career, round: career.round + 1, results: [...career.results, results],
    budget: career.budget + replay.income,
  }, match, replay.tournament.teams?.find(team => team.id === CAREER_TEAM));
}

function simulatedLeagueQualifiers(career, league, count = CHAMPIONS_PLACES) {
  const ids = league.teams.map(team => team.id);
  const seed = hashSeed(`${career.seed}:${career.season}:${league.id}`);
  const fixtures = league.rounds
    ? league.rounds.map(([,pairs])=>pairs.map(pair=>pair.map(code=>`career26-${league.id}-${code}`)))
    : leagueFixtures(ids[0], ids.slice(1), seed);
  const results = [];
  for (const [round, games] of fixtures.entries()) {
    const lastRound = results.at(-1);
    results.push(games.map(([home, away], index) => {
      const teams = [home, away].map(id => teamForNextMatch(matchTeam(career, id), previousLeagueMatch(lastRound, id)));
      const match = simulateCareerLeagueMatch(...teams, seed + round * 71 + index * 0x9e3779b9);
      return {home, away, homeGoals: match.homeGoals, awayGoals: match.awayGoals, expulsions: matchExpulsions(match)};
    }));
  }
  return leagueTable(career, ids, results).slice(0, count).map(row => row.id);
}

function careerMatchIncidents(result) {
  return (result.events ?? []).filter(event => ['goal','yellow','red'].includes(event.type))
    .map(({type,team,minute,player})=>({type,team,minute:formatMatchEventMinute(result,minute)+'′',name:player.nome}));
}

function compactChampionsTournament(tournament, replayMatch) {
  // The current replay keeps its event log. Completed games need only their scores and scorers.
  const matches = tournament.matches.map(stored => {
    const match = stored.id === replayMatch?.id ? replayMatch : stored;
    if (!match.result) return match;
    const {suspensions, ...fixture} = match;
    const {homeGoals, awayGoals, winnerId, penalties, scorers} = match.result;
    const expulsions = matchExpulsions(match.result);
    const incidents = match.result.incidents ?? (match.result.events && careerMatchIncidents(match.result));
    return {...fixture, result: {homeGoals, awayGoals, winnerId, ...(penalties && {penalties}), scorers, ...(incidents && {incidents}), ...(expulsions && {expulsions})}};
  });
  const byId = new Map(matches.map(match => [match.id, match]));
  return {...tournament, matches, userMatches: tournament.userMatches.map(match => byId.get(match.id)),
    bracket: tournament.bracket.map(stage => ({...stage, matches: stage.matches.map(match => byId.get(match.id))}))};
}

function createChampionsEdition(career, field, seed) {
  const rng = mulberry32(seed);
  const qualifiers = field.map(ids => shuffled(ids.map(id => id === career.clubId ? CAREER_TEAM : id), rng));
  const groups = qualifiers[0].map((_, index) => shuffled(qualifiers.map(ids => ids[index]), rng));
  return createContinentalEdition(career, groups, seed, 'champions');
}

function createContinentalEdition(career, groups, seed, competition = careerContinental(career), playoffEntrants = [], playoffTeam) {
  groups = groups.map(group=>group.map(id=>id === career.clubId ? CAREER_TEAM : id));
  const teams = [...groups.flat(),...playoffEntrants.map(row=>row.teamId)].map(id => {
    const team = id === playoffTeam?.id ? playoffTeam : matchTeam(career, id);
    return {...team, monograma: team.name.replaceAll(' ', '').slice(0, 3).toUpperCase()};
  });
  const tournament = createCareerChampionsTournament(teams, groups, CAREER_TEAM, seed, competition, playoffEntrants);
  return {tournament: teams.some(team => team.id === CAREER_TEAM) ? tournament
    : compactChampionsTournament(simulateTournament(tournament)), replay: null};
}

export function migrateCareerChampions(career) {
  if (career.champions) {
    const {tournament, replay} = career.champions;
    const last = career.seasons.at(-1);
    if (!tournament.competition && tournament.complete && last && qualifiesForEuropa(last.position) &&
        last.championsWinner !== CAREER_TEAM && !tournament.teams.some(team => team.id === CAREER_TEAM)) {
      return {...career, champions:createCareerEuropa(career, null)};
    }
    const transferred = enterSudamericanaPlayoffs(career);
    if (transferred !== career) return transferred;
    if(tournament.competition==='libertadores' && !tournament.teams.some(team=>team.id===CAREER_TEAM)){
      if(career.season===1 && startsInSudamericana(career.clubId))
        return {...career,champions:createSudamericanaEdition(career,FIRST_SUDAMERICANA_GROUPS,career.champions,tournament.seed)};
      const position=career.seasons.at(-1)?.position;
      const limit=LIBERTADORES_PLACES[career.leagueId];
      if(career.season>1 && position>limit && position<=limit+SUDAMERICANA_PLACES)
        return {...career,champions:nextSouthAmericanCup(career,null,position)};
    }
    if (replay && replay.match.stage !== 'group') return career;
    const upgraded = upgradeCareerChampionsBracket(tournament);
    if (upgraded === tournament) return career;
    // Results simulated past an unfinished group replay have never been shown.
    const pendingGroups = replay?.pending.complete ? {...replay.pending, complete: false, championId: null,
      progressRound: replay.match.round, matches: replay.pending.matches.filter(match => match.stage === 'group')} : replay?.pending;
    const pending = upgradeCareerChampionsBracket(pendingGroups);
    return {...career, champions: {tournament: upgraded, replay: replay ? {...replay, pending} : null}};
  }
  if(southAmerican(career)){
    const seed=hashSeed(`${career.seed}:${career.season}:libertadores`);
    if(career.season===1){
      const lib=createContinentalEdition(career,FIRST_LIBERTADORES_GROUPS,seed,'libertadores');
      return {...career,champions:startsInSudamericana(career.clubId)
        ? createSudamericanaEdition(career,FIRST_SUDAMERICANA_GROUPS,lib,seed) : lib};
    }
    const last=career.seasons.at(-1);
    if(last)return {...career,champions:nextSouthAmericanCup(career,null,last.position)};
    return career;
  }
  if (careerHasChampions(career) && !career.champions && qualifiesForEuropa(career.seasons.at(-1)?.position))
    return {...career, champions:createCareerEuropa(career, null)};
  if (career.season !== 1 || !startsInChampions(career.clubId)) return career;
  const seed = hashSeed(`${career.seed}:2026-27:champions`);
  return {...career, champions: createChampionsEdition(career, FIRST_CHAMPIONS_FIELD, seed)};
}

const qualifiesForEuropa = position => position > CHAMPIONS_PLACES && position <= CHAMPIONS_PLACES + EUROPA_PLACES;

function createCareerEuropa(career, domesticTable) {
  const seed = hashSeed(`${career.seed}:${career.season}:europa`);
  const rank = career.seasons.at(-1).position;
  const field = championsLeagues.flatMap(league => {
    const own = league.id === career.leagueId;
    if (own && domesticTable) return domesticTable.slice(CHAMPIONS_PLACES, CHAMPIONS_PLACES + EUROPA_PLACES).map(row => row.id);
    const ids = simulatedLeagueQualifiers(career, league, CHAMPIONS_PLACES + EUROPA_PLACES + Number(own))
      .filter(id => id !== career.clubId);
    if (own) ids.splice(rank - 1, 0, CAREER_TEAM);
    return ids.slice(CHAMPIONS_PLACES, CHAMPIONS_PLACES + EUROPA_PLACES);
  });
  return createContinentalEdition(career, [shuffled(field, mulberry32(seed))], seed, 'europa');
}

function nextCareerChampions(career, domesticTable, titleBerth) {
  const field = championsLeagues.map(league => league.id === career.leagueId
    ? domesticTable.slice(0, CHAMPIONS_PLACES).map(row => row.id) : simulatedLeagueQualifiers(career, league));
  if (titleBerth && !field.some(ids => ids.includes(CAREER_TEAM))) {
    const visitors = field.filter((_, index) => championsLeagues[index].id !== career.leagueId);
    const strength = ids => matchTeam(career, ids.at(-1)).strength.overall;
    visitors.sort((a, b) => strength(a) - strength(b))[0][CHAMPIONS_PLACES - 1] = CAREER_TEAM;
  }
  return createChampionsEdition(career, field, hashSeed(`${career.seed}:${career.season}:champions`));
}

function nextCareerLibertadores(career, domesticTable, previousPosition, additionalChampion) {
  const seed=hashSeed(`${career.seed}:${career.season}:libertadores`);
  const rng=mulberry32(seed);
  const qualifiers=leagueId=>{
    const count=LIBERTADORES_PLACES[leagueId];
    const ownLeague = leagueId === career.leagueId;
    const ids = ownLeague && domesticTable
      ? domesticTable.map(row => row.id === CAREER_TEAM ? career.clubId : row.id)
      : simulatedLeagueQualifiers(career, careerLeague(leagueId), count + 1).filter(id => id !== career.clubId);
    if (ownLeague && !domesticTable && previousPosition <= count) ids.unshift(career.clubId);
    const qualified = ids.slice(0, count);
    if (ownLeague && additionalChampion && !qualified.includes(career.clubId)) qualified.push(career.clubId);
    return qualified;
  };
  const argentina=shuffled(qualifiers('argentina'),rng);
  const brazil=shuffled(qualifiers('brasileirao'),rng);
  const groups = argentina.slice(0, 8).map((id,index) => index < brazil.length ? [id,brazil[index]] : [id]);
  if (argentina.length > groups.length) groups.at(-1).push(argentina.at(-1));
  const visitors = shuffled([...LIBERTADORES_CLUBS.keys()], rng);
  for(const group of groups)while(group.length<4)group.push(visitors.shift());
  return createContinentalEdition(career,groups,seed,'libertadores');
}

function createSudamericanaEdition(career, groups, libertadores, seed) {
  const playoffEntrants=libertadores.tournament.groups.map(group=>group.standings[2]);
  const playoffTeam = playoffEntrants.some(row => row.teamId === CAREER_TEAM)
    ? libertadores.tournament.teams.find(team => team.id === CAREER_TEAM) : undefined;
  return createContinentalEdition(career,groups,seed,'sudamericana',playoffEntrants,playoffTeam);
}

function nextSouthAmericanCup(career, table, position) {
  const last = career.seasons.at(-1);
  const titleBerth = last?.championsWinner === CAREER_TEAM && hasLibertadoresTitleBerth(last.continentalCompetition);
  const lib=nextCareerLibertadores(career,table,position,titleBerth);
  const limit=LIBERTADORES_PLACES[career.leagueId];
  if(titleBerth || position<=limit || position>limit+SUDAMERICANA_PLACES)return lib;
  return makeCareerSudamericana(career,table,lib);
}

function makeCareerSudamericana(career, table, lib) {
  const rng=mulberry32(hashSeed(`${career.seed}:${career.season}:sudamericana`));
  const inLib=new Set(lib.tournament.teams.map(team=>team.id));
  const qualifiers=leagueId=>{
    const start=LIBERTADORES_PLACES[leagueId];
    if(leagueId===career.leagueId&&table)
      return table.slice(start,start+SUDAMERICANA_PLACES).map(row=>row.id===CAREER_TEAM?career.clubId:row.id);
    const selected=simulatedLeagueQualifiers(career,careerLeague(leagueId),start+SUDAMERICANA_PLACES+1)
      .filter(id=>!inLib.has(id)&&id!==career.clubId);
    if(leagueId===career.leagueId && !inLib.has(CAREER_TEAM))selected.unshift(career.clubId);
    return selected.slice(0,SUDAMERICANA_PLACES);
  };
  const groups=Array.from({length:8},()=>[]);
  for(const leagueId of ['brasileirao','argentina']){
    const slots=shuffled(groups,rng);
    shuffled(qualifiers(leagueId),rng).forEach((id,index)=>slots[index].push(id));
  }
  const visitors=shuffled([...SUDAMERICANA_CLUBS.keys(),...[...LIBERTADORES_CLUBS.keys()].filter(id=>!inLib.has(id))],rng);
  for(const group of groups)while(group.length<4)group.push(visitors.shift());
  return createSudamericanaEdition(career,groups,lib,rng.getState());
}

function enterSudamericanaPlayoffs(career) {
  const libertadores = career.champions;
  const {tournament, replay} = libertadores;
  if (replay || tournament.competition !== 'libertadores' || !tournament.complete ||
      !tournament.groups.some(group => group.standings[2]?.teamId === CAREER_TEAM)) return career;

  const edition = career.season === 1
    ? createSudamericanaEdition(career, FIRST_SUDAMERICANA_GROUPS, libertadores,
        hashSeed(`${career.seed}:${career.season}:sudamericana`))
    : makeCareerSudamericana(career, null, libertadores);
  let sudamericana = edition.tournament;
  while (sudamericana.progressRound < sudamericana.groupRounds) sudamericana = playNextRound(sudamericana);

  return {...career,
    libertadoresArchive: {...libertadores, calendar: career.calendar},
    champions: {tournament: compactChampionsTournament(sudamericana), replay: null},
  };
}

export function careerContinentalMatchdays(career) {
  if (careerContinental(career) === 'europa') return [4,6,8,10,12,14,17,20,24,25,28,29,32];
  if(!southAmerican(career))return CAREER_CHAMPIONS_MATCHDAYS;
  const rounds=careerLeague(career.leagueId).rounds;
  const year=2025+career.season;
  const jan24=new Date(Date.UTC(year,0,24));
  const first=jan24.getTime()+(6-jan24.getUTCDay()+7)%7*86400000;
  return careerContinentalDates(career).map(date=>{
    const cutoff=Date.parse(year+'-'+date+'T00:00:00Z')-3*86400000;
    return rounds?rounds.filter(([day])=>Date.parse(year+'-'+day+'T00:00:00Z')<=cutoff).length
      : Math.min(career.opponentIds.length*2,Math.floor((cutoff-first)/(7*86400000))+1);
  });
}

export function careerChampionsFixture(career) {
  const tournament = career.champions?.tournament;
  return tournament?.matches.find(match => !match.result && match.round === tournament.progressRound + 1
    && [match.homeId, match.awayId].includes(CAREER_TEAM));
}

export const CAREER_CHAMPIONS_MATCHDAYS = [4, 8, 12, 14, 16, 19, 21, 24, 26, 30];

export function careerNextCompetition(career) {
  const league = nextCareerMatch(career);
  if (league && career.replay?.round === career.round && career.replay.season === career.season) return 'league';
  const champions = careerChampionsFixture(career);
  if (champions && (career.champions.replay?.id === champions.id ||
    !league || career.round >= careerContinentalMatchdays(career)[champions.round - 1])) return 'champions';
  return league ? 'league' : null;
}

export function prepareCareerChampionsMatch(career, matchChanges = []) {
  const fixture = careerChampionsFixture(career);
  if (!fixture) throw Error(`Não há partida da ${careerContinentalName(career)} disponível.`);
  const {tournament} = career.champions;
  const teams = tournament.teams.map(team => {
    if (team.id === CAREER_TEAM) return {...team, ...matchTeam(career, team.id)};
    return {...team, ...matchTeam(career, team.id)};
  });
  let next = playNextRound({...tournament, teams}, match => match.id === fixture.id ? matchChanges : []);
  const match = next.userMatches.at(-1);
  if(next.competition==='sudamericana' && next.progressRound===6 &&
      next.groups.some(group=>group.standings[0].teamId===CAREER_TEAM)){
    next=playNextRound(playNextRound(next));
  }
  const pending = compactChampionsTournament(next.campaign.eliminated && !next.complete ? simulateTournament(next) : next);
  return {id: fixture.id, season: career.season, match, pending, minute: 0, penaltyReplay: null, ...(matchChanges.length && {matchChanges})};
}

export function commitCareerChampionsMatch(career) {
  const champions = career.champions;
  const replay = champions?.replay;
  if (!replay || replay.season !== career.season || replay.id !== careerChampionsFixture(career)?.id
    || !matchHasEnded({tournament: replay.pending, matchMinute: replay.minute, penaltyReplay: replay.penaltyReplay}, replay.match)) return career;
  const income = careerMatchIncome(!replay.match.neutral && replay.match.homeId === CAREER_TEAM, replay.match.result, replay.match.stage);
  const {pending, match} = replay;
  const recorded = pending.matches.find(fixture => fixture.id === match.id)?.result;
  const needsDetails = recorded && (!recorded.incidents || matchExpulsions(match.result) && !recorded.expulsions);
  const tournament = needsDetails ? compactChampionsTournament(pending, match) : pending;
  const next = developAfterMatch({...career, budget: career.budget + income, champions: {tournament, replay: null}},
    match, pending.teams?.find(team => team.id === CAREER_TEAM));
  return enterSudamericanaPlayoffs(next);
}

const relegationStarts = {bundesliga: 17, premier: 18, laliga: 18, brasileirao: 17, seriea: 18, argentina: 30};

export function careerRelegation(career) {
  const league = careerLeague(career.leagueId);
  const firstRelegation = league?.relegationStart ?? relegationStarts[career.leagueId] ?? relegationStarts.brasileirao;
  const playoffPosition = league?.playoffPosition ?? (career.leagueId === 'bundesliga' ? firstRelegation - 1 : null);
  return {firstRelegation, playoffPosition};
}

export function advanceCareerSeason(career) {
  if (career.round < careerFixtures(career).length) throw Error('Termine a temporada antes de avançar.');
  const champions = career.champions?.tournament;
  if (champions && !champions.complete) throw Error(`Conclua a ${careerContinentalName(career)} antes de iniciar a próxima temporada.`);
  const table = careerTable(career);
  const position = table.findIndex(row => row.id === CAREER_TEAM) + 1;
  const prize = 407 + (table.length - position) * 33;
  const {firstRelegation} = careerRelegation(career);
  const relegated = table.slice(firstRelegation - 1).map(row => row.id);
  const season = {number: career.season, position, points: table[position - 1].points, prize, relegated};
  if (champions?.championId) {
    season.championsWinner = champions.championId;
    if(champions.competition)season.continentalCompetition=champions.competition;
  }
  const next = {...career, season: career.season + 1, calendar:{season:career.season+1,version:CAREER_CALENDAR_VERSION}, round: 0, results: [], replay: null, budget: career.budget + prize, seasons: [...career.seasons, season]};
  delete next.libertadoresArchive;
  const carryover = career.results.at(-1)?.filter(match => match.expulsions)
    .map(({home, away, expulsions}) => ({home, away, expulsions}));
  if (carryover?.length) next.leagueCarryover = carryover;
  else delete next.leagueCarryover;
  if (careerHasChampions(career)) {
    const winner = careerContinentalTitleBerth(career);
    const titleBerth = winner === 'champions' || winner === 'europa';
    next.champions = !titleBerth && qualifiesForEuropa(position)
      ? createCareerEuropa(next, table) : nextCareerChampions(career, table, titleBerth);
    if (next.champions.tournament.competition === 'europa') next.calendar.competition = 'europa';
  }
  if (southAmerican(career)) {
    next.champions = nextSouthAmericanCup(next, table, position);
    next.calendar.competition = careerContinental(next);
  }
  return next;
}

function developAfterMatch(career, match, team) {
  if (!team?.lineup || !match.result.events) return career;
  const healthy = career.roster.filter(p => !playerInjured(career, p.id));
  const substitutes = (match.result.events ?? []).filter(event => event.type === 'substitution' && event.outgoing)
    .map(event => ({player:event.player,slot:team.lineup.find(entry=>entry.slot.id===event.slotId)?.slot}));
  const next = progressCareerPlayers(career, match, {...team,lineup:[...team.lineup,...substitutes]}, id => Boolean(bestLineup(healthy.filter(p => p.id !== id), career.formation)));
  if (Object.values(next.lineup).some(id => playerInjured(next,id))) {
    const lineup = bestLineup(next.roster.filter(p=>!playerInjured(next,p.id)),next.formation);
    if (lineup) next.lineup=lineup;
  }
  return next;
}
