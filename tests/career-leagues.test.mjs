import test from 'node:test';
import assert from 'node:assert/strict';
import {CAREER_LEAGUES} from '../data/career-leagues.js';
import {CAREER_TEAM, careerFixtures, careerPicks, createCareer, migrateCareerRoster, prepareCareerRound} from '../js/career.js';
import {positionFit} from '../js/engine.js';

test('all modern clubs have eleven compatible starters and valid league fixtures', () => {
  assert.deepEqual(CAREER_LEAGUES.map(league => league.teams.length), [18, 20, 20, 20, 20, 30, 18, 18, 18, 16]);
  for (const league of CAREER_LEAGUES) {
    const teams = new Set(league.teams.map(team => team.id));
    for (const team of league.teams) {
      const career = createCareer(17, team.id);
      assert.equal(team.cores.length, 2);
      assert.ok(team.cores.every(color => /^#[\da-f]{6}$/i.test(color)));
      assert.equal(career.opponentIds.length, teams.size - 1);
      assert.ok(career.opponentIds.every(id => id !== team.id && teams.has(id)));
      assert.equal(new Set(team.jogadores.map(player => player.id)).size, team.jogadores.length);
      assert.ok(team.jogadores.every(player => Number.isInteger(player.ovr) && player.ovr >= 40 && player.ovr <= 99));
      assert.ok(careerPicks(career).every(({player, slot}) => positionFit(player, slot) !== null));
      const fixtures = careerFixtures(career);
      assert.equal(fixtures.length, league.rounds?.length ?? 2 * (teams.size - 1));
      assert.ok(fixtures.every(round => round.length === teams.size / 2 && new Set(round.flat()).size === teams.size));
      assert.equal(new Set(fixtures.flat().map(fixture => fixture.join(':'))).size, fixtures.length * teams.size / 2);
    }
    const replay = prepareCareerRound(createCareer(17, league.teams[0].id));
    assert.equal(replay.tournament.userTeamId, CAREER_TEAM);
    assert.equal(replay.results.length, league.teams.length / 2);
    assert.match(replay.tournament.userMatches[0].stageLabel, /Rodada 1/);
    assert.ok(replay.tournament.userMatches[0].stageLabel.startsWith(league.name));
  }
});

test('original European ratings stay official and expansion ratings expose their source', () => {
  const league = id => CAREER_LEAGUES.find(item => item.id === id);
  const players = id => league(id).teams.flatMap(team => team.jogadores);
  assert.equal(players('laliga').find(player => player.nome === 'Kylian Mbappé').ovr, 91);
  assert.equal(players('premier').find(player => player.nome === 'Erling Haaland').ovr, 91);
  assert.equal(players('bundesliga').find(player => player.nome === 'Harry Kane').ovr, 90);
  assert.ok(['bundesliga', 'premier', 'laliga', 'seriea'].every(id => players(id).every(player => player.ratingKind === 'career-fc27')));
  assert.ok(players('brasileirao').some(player => player.ratingKind === 'career-fc27'));
  assert.ok(players('brasileirao').some(player => player.ratingKind === 'career-estimate'));
  for (const id of ['ligue1', 'eredivisie', 'portugal', 'uruguai']) {
    assert.ok(players(id).some(player => player.ratingKind === 'career-fc27'));
    assert.ok(players(id).some(player => player.ratingKind === 'career-estimate'));
  }
  const argentina = players('argentina');
  assert.equal(argentina.filter(player => player.ratingKind === 'career-fc27').length, 875);
  assert.equal(argentina.filter(player => player.ratingKind === 'career-estimate').length, 348);
  assert.equal(argentina.find(player => player.nome === 'Leandro Paredes').ovr, 81);
  assert.equal(argentina.find(player => player.nome === 'Exequiel Zeballos').ovr, 76);
  assert.equal(argentina.find(player => player.nome === 'Ángel Di María').ovr, 82);
});

test('Argentina catalog refresh uses official baselines and preserves saved development', () => {
  const career = createCareer(42, 'career26-argentina-5');
  const player = career.roster.find(player => player.nome === 'Leandro Paredes');
  const previous = {...player, ovr: 77, ratingKind: 'career-estimate'};
  const saved = {...career, roster: career.roster.map(p => p.id === player.id ? previous : p),
    development: {players: {[player.id]: {baseOvr: 75, potential: 85, xp: 82}}}};
  const migrated = migrateCareerRoster(saved);
  assert.deepEqual(migrated.roster.find(p => p.id === player.id), {...player, ovr: 83});
  assert.deepEqual(migrated.development.players[player.id], {baseOvr: 81, potential: 91, xp: 82});
  assert.equal(migrateCareerRoster(migrated), migrated);
});
