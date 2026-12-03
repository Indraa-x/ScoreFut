import test from 'node:test';
import assert from 'node:assert/strict';
import {CAREER_STYLES, CAREER_TEAM, reviseCareerRound, advanceCareerSeason, careerFixtures, careerScorers, careerTable, careerTopScorers, changeCareerStyle, commitCareerRound, createCareer, prepareCareerRound} from '../js/career.js';
import {expectedGoals, positionFit} from '../js/engine.js';
import * as ui from '../js/ui.js';
import {renderCareer} from '../js/career-view.js';
import {initCareer} from '../js/career-controller.js';
import {scoreAt} from '../js/match-motion.js';
import {CAREER_LEAGUES, careerLeague} from '../data/career-leagues.js';

test('changing tactics in the Brasileirão does not change the other matches in the round', () => {
  const palmeiras = careerLeague('brasileirao').teams.find(team => team.nome === 'Palmeiras');
  const career = {...createCareer(42, palmeiras.id), round: 10};
  const otherMatches = team => prepareCareerRound(team).results.filter(match =>
    match.home !== CAREER_TEAM && match.away !== CAREER_TEAM);
  assert.deepEqual(otherMatches(career), otherMatches(changeCareerStyle(career, 'attacking')));
});

test('Brasileirão standings follow the committed scores through all 38 rounds', () => {
  const palmeiras = careerLeague('brasileirao').teams.find(team => team.nome === 'Palmeiras');
  let career = createCareer(42, palmeiras.id);
  const fixtures = careerFixtures(career);
  const played = [];
  for (const round of fixtures) {
    const replay = prepareCareerRound(career);
    const match = replay.tournament.userMatches[0];
    const fullTime = match.result.duration;
    assert.deepEqual(replay.results.map(game => [game.home, game.away]), round);
    assert.equal(commitCareerRound({...career, replay}).round, career.round);
    assert.deepEqual(scoreAt(match.result, fullTime), [
      match.result.events.filter(event => event.type === 'goal' && event.team === 'home').length,
      match.result.events.filter(event => event.type === 'goal' && event.team === 'away').length,
    ]);
    played.push(...replay.results);
    career = commitCareerRound({...career, replay: {...replay, minute: fullTime}});
    assert.deepEqual(career.results.at(-1), replay.results);
    assert.equal(commitCareerRound(career), career);

    const table = careerTable(career);
    assert.equal(table.length, 20);
    assert.deepEqual(table.map(row => row.points), table.map(row => row.points).sort((a, b) => b - a));
    for (const row of table) {
      const games = played.flatMap(game => game.home === row.id ? [[game.homeGoals, game.awayGoals]]
        : game.away === row.id ? [[game.awayGoals, game.homeGoals]] : []);
      const wins = games.filter(([scored, conceded]) => scored > conceded).length;
      const draws = games.filter(([scored, conceded]) => scored === conceded).length;
      assert.equal(row.played, career.round);
      assert.equal(row.wins, wins);
      assert.equal(row.points, wins * 3 + draws);
      assert.equal(row.goalsFor - row.goalsAgainst, games.reduce((saldo, [scored, conceded]) => saldo + scored - conceded, 0));
    }
  }
  assert.equal(played.length, 380);
  const html = renderCareer(career, 'standings', ui);
  assert.doesNotMatch(html, /Resultados da rodada|career-standings-results/);
  assert.match(html, /title="Empates">E/);
});

test('career marks the relegation places for each league and records the same clubs at season end', () => {
  for (const [id, first, last] of [
    ['bundesliga', 17, 18], ['premier', 18, 20], ['laliga', 18, 20], ['brasileirao', 17, 20], ['seriea', 18, 20],
  ]) {
    const career = createCareer(42, careerLeague(id).teams[0].id);
    const html = renderCareer(career, 'standings', ui);
    assert.match(html, /Zona de rebaixamento<\/strong><\/div>/);
    const markedPlaces = [...html.matchAll(/<tr class="(?:career-own-row )?career-relegation-row">\s*<td><span class="career-table-position">(\d+)/g)]
      .map(([, position]) => Number(position));
    assert.deepEqual(markedPlaces, Array.from({length: last - first + 1}, (_, index) => first + index));
    assert.equal(html.includes('Repescagem</strong></div>'), id === 'bundesliga');

    const final = {...career, round: careerFixtures(career).length};
    assert.match(renderCareer(final, 'standings', ui), /Rebaixados<\/strong>/);
    assert.deepEqual(advanceCareerSeason(final).seasons[0].relegated, careerTable(final).slice(first - 1).map(row => row.id));
  }
});

test('career styles persist, change match expectations and leave the balanced default intact', () => {
  const career = createCareer(42);
  const round = style => prepareCareerRound(JSON.parse(JSON.stringify(changeCareerStyle(career, style))));
  const baseline = round('balanced');
  assert.deepEqual(prepareCareerRound(career), baseline);
  assert.throws(() => changeCareerStyle(career, 'unknown'), /estilo de jogo válido/);
  const rates = replay => {
    const teams = replay.tournament.teams;
    const user = teams.find(team => team.id === CAREER_TEAM);
    const opponent = teams.find(team => team.id !== CAREER_TEAM);
    return [expectedGoals(user, opponent), expectedGoals(opponent, user)];
  };
  const neutral = rates(baseline);
  const attacking = rates(round('attacking'));
  const defensive = rates(round('defensive'));
  const counter = rates(round('counter'));
  assert.ok(attacking[0] > neutral[0] && attacking[1] > neutral[1]);
  assert.ok(defensive[0] < neutral[0] && defensive[1] < neutral[1]);
  assert.notDeepEqual(counter, defensive);
  assert.notDeepEqual(round('attacking').tournament.userMatches[0].result.xG, baseline.tournament.userMatches[0].result.xG);
  const saved = JSON.parse(JSON.stringify(changeCareerStyle({...career, replay: baseline}, 'counter')));
  assert.deepEqual(saved.replay, baseline);
  assert.match(renderCareer(saved, 'squad', ui), /<option value="counter" selected>Contra-ataque<\/option>/);
});

test('live decisions change the remaining match without changing the revealed goals or other fixtures', () => {
  const club = careerLeague('bundesliga').teams.find(team => team.nome === 'Bayern Munich');
  const career = createCareer(42, club.id);
  const replay = prepareCareerRound(career);
  const match = replay.tournament.userMatches[0];
  const side = match.homeId === CAREER_TEAM ? 0 : 1;
  const team = replay.tournament.teams[side];
  const outgoing = team.lineup.find(entry => entry.player.nome === 'Harry Kane');
  const incoming = team.reserves.find(entry => positionFit(entry.player, outgoing.slot) !== null);
  const tactical = {minute:35,side,style:'defensive',profile:CAREER_STYLES.defensive.profile};
  const substitution = {minute:65,side,slotId:outgoing.slot.id,playerId:incoming.player.id};
  const revised = reviseCareerRound(replay, [tactical, substitution]);
  const result = revised.tournament.userMatches[0].result;
  assert.deepEqual(scoreAt(result, 34), scoreAt(match.result, 34));
  assert.notDeepEqual(result.xG, match.result.xG);
  assert.ok(result.events.some(event => event.type === 'substitution' && event.minute === 65 && event.player.id === incoming.player.id && event.outgoing?.id === outgoing.player.id));
  assert.deepEqual(revised.results, replay.results);
  const finished = commitCareerRound({...career,replay:{...revised,minute:result.duration}});
  assert.equal(finished.round, 1);
  assert.equal(finished.development.players[incoming.player.id].appearances, 1);
});

test('a prepared career match resumes from storage and credits the round only at full time', () => {
  const career = createCareer(42);
  const replay = prepareCareerRound(career);
  const saved = JSON.parse(JSON.stringify({...career, replay: {...replay, minute: 36}}));
  const {result} = saved.replay.tournament.userMatches[0];
  assert.equal(saved.round, 0);
  assert.equal(saved.budget, career.budget);
  assert.deepEqual(saved.replay.tournament, replay.tournament);
  assert.equal(commitCareerRound(saved), saved);

  const final = commitCareerRound({...saved, replay: {...saved.replay, minute: result.duration}});
  assert.equal(final.round, 1);
  assert.equal(final.budget, career.budget + replay.income);
  assert.deepEqual(final.results, [replay.results]);
  assert.equal(commitCareerRound(final), final);
});

test('the league scoring chart counts every completed match and hides pending goals', () => {
  const initial = createCareer(42);
  assert.match(renderCareer(initial, 'standings', ui), /Os artilheiros aparecem após os primeiros gols/);
  const replay = prepareCareerRound(initial);
  const pending = {...initial, replay};
  assert.deepEqual(careerTopScorers(pending), {players: [], incomplete: false});

  const final = commitCareerRound({...pending, replay: {...replay, minute: replay.tournament.userMatches[0].result.duration}});
  const {players, incomplete} = careerTopScorers(final);
  const roundGoals = replay.results.reduce((sum, match) => sum + match.homeGoals + match.awayGoals, 0);
  assert.equal(players.reduce((sum, player) => sum + player.goals, 0), roundGoals);
  assert.equal(incomplete, false);
  assert.ok(players.some(player => ![CAREER_TEAM, replay.results[0].away].includes(player.clubId)));
  const html = renderCareer(final, 'standings', ui);
  assert.match(html, /Artilheiros do campeonato/);
  assert.match(html, /scope="col">Gols/);
  assert.doesNotMatch(html, /Ranking parcial/);
});

test('scoring rows show the credited club crest and the player position in every league after transfers', () => {
  for (const league of CAREER_LEAGUES) {
    const [home, away] = league.teams;
    const base = createCareer(42, home.id);
    const player = away.jogadores.find(player => player.tags[0] === 'CA');
    assert.ok(player);
    const career = {...base, round: 1, roster: [...base.roster, player],
      transferDeals: [{clubId: home.id, player}],
      results: [[{home: CAREER_TEAM, away: away.id, homeGoals: 0, awayGoals: 1,
        scorers: [{name: player.nome, playerId: player.id, team: 'away', goals: 1}]}]]};
    const html = renderCareer(career, 'standings', ui);
    const section = html.match(/<section class="career-standings-scorers"[\s\S]*?<\/section>/)[0];
    assert.ok(section.includes(`</span><span class="career-scoring-crest" role="img" aria-label="${away.nome}"`), league.id);
    assert.match(section, /career-scoring-crest[^>]+--career-crest-fit-scale:[0-9.]+/);
    assert.match(section, /<small class="career-scoring-position">CA<\/small>/);
    assert.doesNotMatch(section, /career-scoring-club/);
  }
});

test('older saves keep known goals and report missing scorers without merging namesakes across clubs', () => {
  const career = createCareer(42);
  const [away, other] = career.opponentIds;
  const legacyScorer = {name: 'Bruno Henrique', team: 'home', goals: 2};
  const scorer = {playerId: 'bruno-henrique', name: 'Bruno Henrique', team: 'home', goals: 1};
  const completed = {...career, round: 2, results: [
    [{home: CAREER_TEAM, away, homeGoals: 2, awayGoals: 1, scorers: [legacyScorer]}],
    [{home: CAREER_TEAM, away, homeGoals: 1, awayGoals: 0, scorers: [scorer]},
      {home: away, away: other, homeGoals: 1, awayGoals: 0, scorers: [scorer]}],
  ]};
  assert.deepEqual(careerTopScorers(completed), {incomplete: true, players: [
    {name: 'Bruno Henrique', goals: 3, clubId: CAREER_TEAM, playerId: 'bruno-henrique'},
    {name: 'Bruno Henrique', goals: 1, clubId: away, playerId: 'bruno-henrique'},
  ]});
  assert.match(renderCareer(completed, 'standings', ui), /Ranking parcial/);
});

test('career plays in the lineup panel with speed and finish controls grouped under the score', () => {
  const initial = createCareer(32);
  const previous = prepareCareerRound(initial);
  const career = commitCareerRound({...initial, replay: {...previous, minute: previous.tournament.userMatches[0].result.duration}});
  const replay = prepareCareerRound(career);
  const state = {mode: 'career', tournament: replay.tournament, userMatchIndex: 0, matchMinute: 0, matchSpeed: 4};
  const {result} = replay.tournament.userMatches[0];
  const before = renderCareer(career, 'overview', ui);
  assert.equal(before.match(/class="career-pitch-player"/g)?.length, 11);
  assert.match(before, /Escalação titular/);
  assert.doesNotMatch(before, /Último resultado/);
  assert.doesNotMatch(before, /data-live-pitch/);
  const kickoff = renderCareer({...career, replay}, 'overview', ui, state);
  assert.match(kickoff, /data-value="overview" aria-current="page">.*<span>Visão geral<\/span><\/button>/);
  assert.match(kickoff, /Mandante<\/small><\/div>\s*<div class="score-center">\s*<div class="score-numbers"[\s\S]*?class="match-clock-row"[\s\S]*?Visitante/);
  assert.match(kickoff, /class="score-clock">00:00<\/span>/);
  assert.match(kickoff, /class="career-card panel career-match"[\s\S]*?<div class="live-controls">[\s\S]*?aria-label="Velocidade da partida"[\s\S]*?data-action="career-match-finish"[^>]*>Simular até o fim<\/button><\/div>\s*<div class="career-match-management">/);
  assert.match(kickoff, /career-live-field[\s\S]*?data-live-pitch/);
  assert.doesNotMatch(kickoff, /Último resultado|career-pitch-player|data-action="career-match-return"/);
  assert.equal(kickoff.match(/data-match-player/g).length, 22);
  assert.match(kickoff, /data-action="career-match-speed" data-value="4"[^>]*aria-pressed="true"/);
  assert.match(kickoff, /data-action="career-match-speed" data-value="8"/);
  assert.match(kickoff, /aria-label="Velocidade da partida"[\s\S]*?data-action="career-match-finish" data-value="">Simular até o fim/);
  assert.deepEqual(scoreAt(result, 0), [0, 0]);
  assert.deepEqual(scoreAt(result, result.duration), [result.homeGoals, result.awayGoals]);
  const final = renderCareer({...career, replay}, 'overview', ui, {...state, matchMinute: result.duration});
  assert.match(final, /data-action="career-match-return"[^>]*>Avançar/);
  assert.doesNotMatch(final, /class="live-controls"|data-action="career-match-(speed|finish)"/);
});

test('simulating to the end uses the prepared result and credits only one round', () => {
  const career = createCareer(23);
  const replay = prepareCareerRound(career);
  let saved = {...career, replay: {...replay, minute: 15}};
  const controller = initCareer({
    app: {addEventListener() {}, querySelector: () => null},
    storage: {read: () => saved, write: (_key, next) => { saved = next; return true; }},
    ui, render() {}, toast: message => assert.fail(message),
  });
  assert.ok(controller.loadMatch());
  controller.attachMatch(true);
  controller.actions['career-match-finish']();
  assert.equal(saved.replay.minute, replay.tournament.userMatches[0].result.duration);
  assert.equal(saved.round, 1);
  assert.equal(saved.budget, career.budget + replay.income);
  assert.deepEqual(saved.results, [replay.results]);

  const final = saved;
  controller.actions['career-match-finish']();
  assert.equal(saved, final);
});

test('older replays recover scorer details and reconcile the saved result', () => {
  const career = createCareer(42);
  const away = career.opponentIds[0];
  const result = {duration: 94, homeGoals: 2, awayGoals: 1, events: [
    {type: 'goal', minute: 19, team: 'home', player: {id: 'a', nome: 'Pedro Leal'}},
    {type: 'goal', minute: 54, team: 'away', player: {id: 'b', nome: 'Jogador Visitante'}},
    {type: 'goal', minute: 92, team: 'home', player: {id: 'a', nome: 'Pedro Leal'}},
  ]};
  const scorers = careerScorers(result);
  const last = {home: CAREER_TEAM, away, homeGoals: 2, awayGoals: 1, scorers};
  assert.deepEqual(scorers.find(scorer => scorer.team === 'home').minutes, ['19′', '90+2′']);
  assert.deepEqual(scorers.find(scorer => scorer.team === 'away').minutes, ['54′']);

  const oldLast = {...last, scorers: scorers.map(({name, team, goals}) => ({name, team, goals}))};
  const replay = {season: career.season, round: 0, minute: 94, income: 400, results: [oldLast],
    tournament: {userMatches: [{homeId: CAREER_TEAM, awayId: away, result}]}};
  assert.deepEqual(commitCareerRound({...career, replay}).results[0][0].scorers, scorers);
  const stale = {...replay, results: [{...oldLast, homeGoals: 0, awayGoals: 0}]};
  const reconciled = commitCareerRound({...career, replay: stale});
  const {incidents, ...reconciledScore} = reconciled.results[0][0];
  assert.deepEqual(reconciledScore, last);
  assert.deepEqual(incidents.map(event=>event.minute), ['19′','54′','90+2′']);
  assert.equal(careerTable(reconciled).find(row => row.id === CAREER_TEAM).points, 3);
});
