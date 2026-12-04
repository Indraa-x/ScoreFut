import test from 'node:test';
import assert from 'node:assert/strict';
import {careerLeague, careerSeasonTeam} from '../data/career-leagues.js';
import {
  CAREER_TEAM, advanceCareerSeason, careerChampionsFixture, careerFixtures, careerNextCompetition, careerTable, changeCareerStyle,
  commitCareerChampionsMatch, commitCareerRound, createCareer, migrateCareerChampions, nextCareerMatch,
  prepareCareerChampionsMatch, prepareCareerRound,
} from '../js/career.js';
import {advanceCareerCalendar, careerCalendarEvents, careerCalendarRange} from '../js/career-calendar.js';
import {initCareer} from '../js/career-controller.js';
import {playNextRound} from '../js/engine.js';
import {renderCareer} from '../js/career-view.js';
import {renderCareerSetup} from '../js/career-setup-view.js';

import * as ui from '../js/ui.js';

function finishLeague(career) {
  for (const _ of careerFixtures(career)) {
    const replay = prepareCareerRound(career);
    career = commitCareerRound({...career, replay: {...replay, minute: replay.tournament.userMatches[0].result.duration}});
  }
  return career;
}

function finishChampions(career) {
  while (careerChampionsFixture(career)) {
    const replay = prepareCareerChampionsMatch(career);
    career = commitCareerChampionsMatch({...career, champions: {...career.champions,
      replay: {...replay, minute: replay.match.result.duration}}});
  }
  return career;
}

const bayern = careerLeague('bundesliga').teams.find(team => team.nome === 'Bayern Munich');
const seasonOne = finishChampions(finishLeague(createCareer(42, bayern.id)));
const seasonTwo = advanceCareerSeason(seasonOne);

test('career standings switch competitions at the top and show one consistent group table', () => {
  const career = createCareer(42, bayern.id);
  const national = renderCareer(career, 'standings', ui);
  assert.match(national, /career-competition-switch/);
  assert.match(national, /career-standings-competition/);
  assert.doesNotMatch(national, /career-ucl-table|<details[^>]*career-champions/);
  for (const group of career.champions.tournament.groups) {
    const html = renderCareer(career, 'standings', ui, null, undefined, undefined, undefined,
      {standingsCompetition: 'champions', championsView: 'groups', championsGroupId: group.id});
    assert.match(html, /career-ucl-table/);
    assert.equal((html.match(/<table /g) ?? []).length, career.champions.tournament.groups.length);
    assert.equal((html.match(/data-selected="true"/g) ?? []).length, 1);
    assert.match(html, /Pts<\/th><th scope="col">J/);
    assert.doesNotMatch(html, /Zona de rebaixamento|Forma<\/th>|Gols<\/th>/);
    for (const id of group.teamIds) assert.ok(html.includes(career.champions.tournament.teams.find(team => team.id === id).name));
  }
  const brazil = createCareer(42, careerLeague('brasileirao').teams[0].id);
  assert.match(renderCareer(brazil, 'standings', ui), /data-competition="libertadores"/);
});

test('the 2026/27 European top four start with domestic and Champions fixtures', () => {
  const expected = {
    bundesliga: ['Bayern Munich', 'Borussia Dortmund', 'RB Leipzig', 'VfB Stuttgart'],
    premier: ['Arsenal', 'Manchester City', 'Manchester United', 'Aston Villa'],
    laliga: ['Barcelona', 'Real Madrid', 'Villarreal', 'Atlético Madrid'],
    seriea: ['Internazionale', 'Napoli', 'AS Roma', 'Como'],
  };
  const field = Object.values(expected).flat().sort();
  for (const [leagueId, qualifiers] of Object.entries(expected)) {
    const league = careerLeague(leagueId);
    const setup = renderCareerSetup(leagueId, null, [], ui);
    assert.equal((setup.match(/career-club-champions/g) ?? []).length, qualifiers.length);
    for (const club of league.teams) {
      const career = createCareer(42, club.id);
      assert.ok(nextCareerMatch(career));
      assert.equal(Boolean(careerChampionsFixture(career)), qualifiers.includes(club.nome), club.nome);
      if (career.champions) {
        assert.deepEqual(career.champions.tournament.teams.map(team => team.name).sort(), field);
        assert.equal(career.champions.tournament.progressRound, 0);
      }
    }
  }
});

test('opening a previously saved first season adds Champions without resetting domestic progress', () => {
  const {champions, ...newSave} = createCareer(42, bayern.id);
  const replay = prepareCareerRound(newSave);
  const played = commitCareerRound({...newSave, replay: {...replay, minute: replay.tournament.userMatches[0].result.duration}});
  const continued = migrateCareerChampions(played);
  assert.deepEqual(continued, {...played, champions});
  assert.equal(migrateCareerChampions(continued), continued);
  const laterSave = {...played, season: 2};
  assert.equal(migrateCareerChampions(laterSave), laterSave);
});

test('the next Champions takes the actual domestic top four and four from each other European league', () => {
  const {tournament} = seasonTwo.champions;
  const leagueId = id => id === CAREER_TEAM ? seasonOne.leagueId : careerSeasonTeam(id).leagueId;
  assert.deepEqual(tournament, advanceCareerSeason(seasonOne).champions.tournament);
  assert.equal(tournament.teams.length, 16);
  assert.equal(new Set(tournament.teams.map(team => team.id)).size, 16);
  assert.deepEqual(new Set(tournament.teams.filter(team => leagueId(team.id) === 'bundesliga').map(team => team.id)),
    new Set(careerTable(seasonOne).slice(0, 4).map(row => row.id)));
  assert.equal(tournament.groups.length, 4);
  for (const group of tournament.groups) {
    assert.deepEqual(new Set(group.teamIds.map(leagueId)), new Set(['bundesliga', 'premier', 'laliga', 'seriea']));
    for (const id of group.teamIds) {
      const fixtures = tournament.matches.filter(match => [match.homeId, match.awayId].includes(id));
      assert.equal(fixtures.length, 3);
      assert.ok(fixtures.some(match => match.homeId === id) && fixtures.some(match => match.awayId === id));
    }
  }
  assert.match(renderCareer(seasonOne, 'overview', ui), /garantiu vaga na próxima Champions League/);
  assert.equal(renderCareer(seasonOne, 'standings', ui).match(/career-champions-zone/g).length, 4);
});

test('Champions excludes Brazil and runs in the background when the European club misses the cut', () => {
  const brazil = createCareer(42, careerLeague('brasileirao').teams[0].id);
  assert.equal(brazil.champions.tournament.competition, 'libertadores');
  assert.match(renderCareer(brazil, 'standings', ui), /data-competition="libertadores"/);
  assert.doesNotMatch(renderCareer(brazil, 'standings', ui), /data-competition="champions"/);

  const career = {...seasonOne, results: seasonOne.results.map(round => round.map(game =>
    game.home === CAREER_TEAM ? {...game, homeGoals: 0, awayGoals: 3}
      : game.away === CAREER_TEAM ? {...game, homeGoals: 3, awayGoals: 0} : game))};
  assert.ok(careerTable(career).findIndex(row => row.id === CAREER_TEAM) >= 4);
  const next = advanceCareerSeason(career);
  assert.ok(next.champions.tournament.complete);
  assert.ok(next.champions.tournament.championId);
  assert.equal(careerChampionsFixture(next), undefined);
  assert.equal(next.champions.tournament.bracket.at(-1).matches.length, 1);
  assert.match(renderCareer(next, 'standings', ui, null, undefined, undefined, undefined, {standingsCompetition: 'champions'}), /classificou para esta edi/);
});

test('Champions results stay private until full time and advance independently of the league', () => {
  const initial = seasonTwo;
  const replay = prepareCareerChampionsMatch(initial);
  const changed = prepareCareerChampionsMatch(changeCareerStyle(initial, 'attacking'));
  const otherGames = tournament => tournament.matches.filter(game => ![game.homeId, game.awayId].includes(CAREER_TEAM));
  assert.deepEqual(otherGames(replay.pending), otherGames(changed.pending));
  let saved = {...initial, champions: {...initial.champions, replay: {...replay, minute: 15}}};
  const restore = () => initCareer({
    app: {addEventListener() {}, querySelector: () => null},
    storage: {
      read: key => key === 'coach-career-active' ? saved.clubId : key === 'coach-career:'+saved.clubId ? JSON.parse(JSON.stringify(saved)) : null,
      write: (key, next) => {assert.equal(key, 'coach-career:'+saved.clubId); saved = next; return true;},
    },
    ui, render() {}, toast: message => assert.fail(message),
  });
  assert.equal(commitCareerChampionsMatch(saved), saved);
  assert.doesNotMatch(renderCareer(saved, 'standings', ui), /data-action="career-champions-tie"/);
  const controller = restore();
  controller.setTab('overview');
  assert.match(controller.open(), /Continuar partida/);
  controller.actions['career-champions-play'](`${saved.season}:${replay.id}`);
  assert.match(controller.open(), /data-live-pitch/);
  controller.attachMatch(true);
  controller.actions['career-match-finish']();
  assert.equal(saved.champions.tournament.progressRound, 1);
  assert.equal(saved.champions.replay, null);
  assert.equal(saved.round, 0);
  assert.deepEqual(saved.results, initial.results);
  assert.ok(saved.budget > initial.budget);
  assert.match(controller.open(), /data-action="career-match-return"/);
  const written = saved;
  controller.actions['career-match-finish']();
  assert.equal(saved, written);
});

test('the same overview alternates between domestic and European fixtures', () => {
  let career = createCareer(42, bayern.id);
  assert.equal(careerNextCompetition(career), 'league');
  for (let round = 0; round < 4; round++) {
    const replay = prepareCareerRound(career);
    career = commitCareerRound({...career, replay: {...replay, minute: replay.tournament.userMatches[0].result.duration}});
  }
  assert.equal(careerNextCompetition(career), 'champions');
  const html = renderCareer(career, 'overview', ui);
  assert.match(html, /Próxima partida[\s\S]*Champions League[\s\S]*data-action="career-champions-play"/);
  assert.doesNotMatch(html, /data-value="champions"|data-action="career-play"/);
  const replay = prepareCareerChampionsMatch(career);
  career = commitCareerChampionsMatch({...career, champions: {...career.champions, replay: {...replay, minute: replay.match.result.duration}}});
  assert.equal(career.round, 4);
  assert.equal(careerNextCompetition(career), 'league');
  assert.match(renderCareer(career, 'overview', ui), /Rodada 5 de 34[\s\S]*data-action="career-play"/);
});

test('older career saves get round of 16 ties before the knockout starts', () => {
  const original = createCareer(42, bayern.id);
  const {tournament} = original.champions;
  let legacy = {...tournament, careerGroupSeeds: false, cupStages: tournament.cupStages.slice(1)};
  for (let round = 0; round < 3; round++) legacy = playNextRound(legacy);
  const saved = {...original, champions: {tournament: legacy, replay: null}};
  const upgraded = migrateCareerChampions(saved).champions.tournament;
  assert.deepEqual(upgraded.matches.filter(match => match.stage === 'group'), legacy.matches.filter(match => match.stage === 'group'));
  assert.equal(upgraded.bracket[0].stage, 'round16');
  assert.equal(upgraded.bracket[0].ties.length, 8);
  assert.equal(new Set(upgraded.bracket[0].ties.flatMap(tie => tie.teamIds)).size, 16);
  const knockoutStarted = {...saved, champions: {...saved.champions, tournament: playNextRound(legacy)}};
  assert.equal(migrateCareerChampions(knockoutStarted), knockoutStarted);
});

test('the Career knockout begins at the round of 16 and waits for the deciding shootout', () => {
  let career = seasonTwo;
  assert.throws(() => advanceCareerSeason({...career, round: careerFixtures(career).length}), /Conclua a Champions League/);
  const played = [];
  while (careerChampionsFixture(career)) {
    const replay = prepareCareerChampionsMatch(career);
    played.push(replay.match);
    career = {...career, champions: {...career.champions, replay: {...replay, minute: replay.match.result.duration}}};
    if (replay.match.stage === 'round16' && replay.match.leg === 2) {
      const {result} = replay.match;
      const match = {...replay.match, result: {...result, penalties: [1, 0], events: [
        {type: 'penalty', shootout: true, team: 'home', converted: true, minute: result.duration},
      ]}};
      const key = `${replay.pending.seed}:${replay.id}`;
      const unfinished = {...career.champions.replay, match, penaltyReplay: {key, revealed: 0}};
      const duringShootout = {...career, champions: {...career.champions, replay: unfinished}};
      assert.equal(commitCareerChampionsMatch(duringShootout), duringShootout);
    }
    career = commitCareerChampionsMatch(career);
  }
  assert.deepEqual(played.slice(0, 5).map(match => match.stage), ['group', 'group', 'group', 'round16', 'round16']);

  const tournament = career.champions.tournament;
  assert.ok(tournament.complete);
  assert.deepEqual(tournament.bracket.map(stage => stage.ties.length), [8, 4, 2, 1]);
  assert.equal(tournament.bracket.at(-1).matches.length, 1);
  assert.ok(tournament.bracket.at(-1).matches[0].neutral);
  const html = renderCareer(career, 'standings', ui, null, undefined, undefined, undefined, {championsView: 'knockout'});
  assert.match(html, /career-champions-tie/);
  assert.match(html, /Oitavas de final/);
  assert.match(html, /career-vertical-bracket/);
  assert.equal((html.match(/class="career-vertical-node/g) ?? []).length, 15);
  assert.match(html, /career-vertical-winner/);
});

test('the Champions titleholder returns outside the domestic top four', () => {
  const career = {...seasonOne,
    results: seasonOne.results.map(round => round.map(game =>
      game.home === CAREER_TEAM ? {...game, homeGoals:0, awayGoals:3}
        : game.away === CAREER_TEAM ? {...game, homeGoals:3, awayGoals:0} : game)),
    champions: {...seasonOne.champions, tournament: {...seasonOne.champions.tournament, championId:CAREER_TEAM}},
  };
  const table = careerTable(career);
  assert.ok(table.findIndex(row => row.id === CAREER_TEAM) >= 4);
  assert.match(renderCareer(career, 'overview', ui), /fase de grupos da próxima Champions League/);
  const next = advanceCareerSeason(career);
  const ids = next.champions.tournament.groups.flatMap(group => group.teamIds);
  assert.equal(new Set(ids).size, 16);
  assert.ok(table.slice(0, 4).every(row => ids.includes(row.id)));
  assert.ok(ids.includes(CAREER_TEAM));
  assert.ok(careerChampionsFixture(next));
});

test('Europa League takes fifth through seventh across the four European leagues and skips playoffs', () => {
  for (const leagueId of ['bundesliga', 'premier', 'laliga', 'seriea']) {
    const start = createCareer(42, careerLeague(leagueId).teams[0].id);
    const {opponentIds} = start;
    for (const position of [4, 5, 6, 7, 8]) {
      const results = [[
        ...opponentIds.slice(0, position - 1).map(id => ({home:id,away:CAREER_TEAM,homeGoals:2,awayGoals:0})),
        {home:CAREER_TEAM,away:opponentIds.at(-1),homeGoals:1,awayGoals:0},
      ]];
      const finished = {...start, round:careerFixtures(start).length, champions:undefined, results};
      assert.equal(careerTable(finished).findIndex(row => row.id === CAREER_TEAM) + 1, position);
      const next = advanceCareerSeason(finished);
      const tournament = next.champions.tournament;
      if (position < 5 || position > 7) {
        assert.equal(tournament.competition, undefined);
        continue;
      }
      assert.equal(tournament.competition, 'europa');
      assert.equal(new Set(tournament.groups[0].teamIds).size, 12);
      assert.ok(careerTable(finished).slice(4,7).every(row => tournament.groups[0].teamIds.includes(row.id)));
      assert.match(renderCareer(finished, 'overview', ui), /vaga na próxima Europa League/);
      for (const id of tournament.groups[0].teamIds) {
        const games = tournament.matches.filter(game => [game.homeId,game.awayId].includes(id));
        assert.equal(new Set(games.map(game => game.round)).size, 8);
        assert.equal(new Set(games.map(game => game.homeId === id ? game.awayId : game.homeId)).size, 8);
        assert.equal(games.filter(game => game.homeId === id).length, 4);
      }
      if (leagueId === 'laliga' && position === 5) {
        const calendar = careerCalendarEvents(next);
        assert.equal(calendar.filter(event => event.continentalId === 'europa').length, 8);
        assert.equal(new Set(calendar.map(event => event.date)).size, calendar.length);
        const end = advanceCareerCalendar(next, careerCalendarRange(next).end);
        assert.ok(careerCalendarEvents(end).filter(event => event.continentalId === 'europa').every(event => event.result));
        assert.ok(end.champions.tournament.complete);
        assert.deepEqual(end.champions.tournament.bracket.map(stage => stage.stage), ['quarter','semi','final']);
        const html = renderCareer(end,'standings',ui,null,undefined,undefined,undefined,
          {standingsCompetition:'champions',championsView:'knockout'});
        assert.match(html, /europa-league-trophy\.png/);
        const winner = {...end, results, champions:{...end.champions,
          tournament:{...end.champions.tournament, championId:CAREER_TEAM}}};
        const domestic = careerTable(winner);
        assert.equal(domestic.findIndex(row => row.id === CAREER_TEAM) + 1, 5);
        assert.match(renderCareer(winner,'overview',ui), /Europa League garantiu vaga na fase de grupos da próxima Champions League/);
        const promoted = advanceCareerSeason(winner);
        assert.equal(promoted.champions.tournament.competition, undefined);
        const clubs = promoted.champions.tournament.groups.flatMap(group => group.teamIds);
        assert.equal(new Set(clubs).size, 16);
        assert.ok(domestic.slice(0,4).every(row => clubs.includes(row.id)));
        assert.ok(careerChampionsFixture(promoted));
      }
    }
  }
});
