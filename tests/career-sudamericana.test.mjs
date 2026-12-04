import test from 'node:test';
import assert from 'node:assert/strict';
import {CAREER_TEAM, createCareer, advanceCareerSeason, careerTable, careerClubStats, migrateCareerChampions} from '../js/career.js';
import {advanceCareerCalendar, careerCalendarRange, careerCalendarEvents, migrateCareerCalendar} from '../js/career-calendar.js';
import {renderCareer, renderCareerChampionsTie} from '../js/career-view.js';
import * as ui from '../js/ui.js';

for(const [id, playoff, start] of [
  ['career26-brasileirao-20013', true, 5], ['career26-argentina-16', false, 8],
]) {
  test(`Sudamericana plays the full bracket with the correct qualification behavior for ${id}`,()=>{
    const career=createCareer(42,id);
    assert.equal(career.champions.tournament.competition,'sudamericana');
    const end=advanceCareerCalendar(career,careerCalendarRange(career).end);
    const cup=end.champions.tournament;
    assert.ok(cup.complete && cup.championId);
    assert.deepEqual(cup.bracket.map(stage=>stage.matches.length),[16,16,8,4,1]);
    assert.equal(cup.userMatches.some(match=>match.stage==='playoff'),playoff);
    const table=renderCareer(end,'standings',ui,null,undefined,undefined,undefined,
      {standingsCompetition:'champions',championsView:'knockout'});
    assert.match(table,/Playoffs das oitavas/);
    assert.match(table,/sudamericana-trophy\.png/);
    assert.match(renderCareerChampionsTie(end,cup.bracket[0].ties[0].id,ui),/Jogo de ida e volta/);
    const national=careerTable(end);
    const results=[[
      ...national.filter(row=>row.id!==CAREER_TEAM).slice(0,start).map((row,index)=>({
        home:row.id,away:CAREER_TEAM,homeGoals:start-index+2,awayGoals:1,
      })),
      {home:CAREER_TEAM,away:national.filter(row=>row.id!==CAREER_TEAM).at(-1).id,homeGoals:1,awayGoals:0},
    ]];
    const saved={...end,results};
    const realExpected=careerTable(saved).slice(start,start+6).map(row=>row.id);
    const next=advanceCareerSeason(saved);
    assert.equal(next.champions.tournament.competition,'sudamericana');
    const field=next.champions.tournament.groups.flatMap(group=>group.teamIds);
    assert.equal(new Set(field).size,32);
    assert.ok(realExpected.every(id=>field.includes(id)));
  });
}

for (const [id, seed, year] of [
  ['career26-brasileirao-59849', 2, 2026],
  ['career26-argentina-9744', 3, 2026],
  ['career26-argentina-9744', 10, 2027],
]) {
  test(`Third in the Libertadores moves to the Sudamericana playoffs in ${year} for ${id}`, () => {
    const first = createCareer(seed, id);
    const career = year === 2026 ? first : advanceCareerSeason(advanceCareerCalendar(first, careerCalendarRange(first).end));
    const june = advanceCareerCalendar(career, `${year}-06-30`);
    const {libertadoresArchive, champions: {tournament}} = june;
    assert.equal(june.season, career.season);
    assert.equal(tournament.competition, 'sudamericana');
    assert.equal(tournament.progressRound, 6);
    assert.equal(libertadoresArchive.tournament.groups.find(group => group.teamIds.includes(CAREER_TEAM)).standings[2].teamId, CAREER_TEAM);
    assert.equal(tournament.groups.some(group => group.teamIds.includes(CAREER_TEAM)), false);
    const fixtures = careerCalendarEvents(june);
    const history = fixtures.filter(event => event.continentalId === 'libertadores');
    assert.equal(history.length, 6);
    assert.ok(history.every(event => event.result && event.date < `${year}-07-01`));
    assert.equal(new Set(fixtures.map(event => event.date)).size, fixtures.length);
    assert.equal(careerClubStats(june).played, june.round + 6);
    const playoffs = fixtures.filter(event => event.continentalId === 'sudamericana');
    assert.deepEqual(playoffs.map(event => [event.round, event.date]), [[7, `${year}-07-22`], [8, `${year}-07-29`]]);
    assert.equal(playoffs[0].opponentId, playoffs[1].opponentId);
    assert.ok(tournament.groups.some(group => group.standings[1].teamId === playoffs[0].opponentId));
    const oldSave = {...june, calendar:libertadoresArchive.calendar, champions:libertadoresArchive, libertadoresArchive:undefined};
    const migrated = migrateCareerCalendar(migrateCareerChampions(oldSave));
    assert.deepEqual(careerCalendarEvents(migrated).filter(event => event.continentalId), fixtures.filter(event => event.continentalId));
    const table = renderCareer(june,'standings',ui,null,undefined,undefined,undefined,
      {standingsCompetition:'libertadores-archive',championsView:'groups'});
    assert.match(table,/data-continental="libertadores"/);
    const july = advanceCareerCalendar(june, `${year}-07-29`);
    assert.equal(july.champions.tournament.userMatches.filter(match => match.stage === 'playoff').length, 2);
    assert.deepEqual(careerCalendarEvents(july).filter(event => event.continentalId === 'libertadores'), history);
    const end = advanceCareerCalendar(july, careerCalendarRange(july).end);
    assert.ok(end.champions.tournament.complete);
    assert.equal(advanceCareerSeason(end).libertadoresArchive, undefined);
  });
}

test('Fourth in the Libertadores does not qualify for the Sudamericana playoffs', () => {
  const first = createCareer(4, 'career26-argentina-9744');
  const june = advanceCareerCalendar(first, '2026-06-30');
  assert.equal(june.champions.tournament.competition, 'libertadores');
  const group = june.champions.tournament.groups.find(group => group.teamIds.includes(CAREER_TEAM));
  assert.equal(group.standings[3].teamId, CAREER_TEAM);
  assert.equal(june.libertadoresArchive, undefined);
});

for (const [id, seed, places, competition] of [
  ['career26-brasileirao-20013', 5, 5, 'sudamericana'],
  ['career26-argentina-16', 3, 8, 'sudamericana'],
  ['career26-brasileirao-20016', 1, 5, 'libertadores'],
  ['career26-argentina-5', 7, 8, 'libertadores'],
]) {
  test(`${competition} champion enters next season's Libertadores outside the domestic places for ${id}`, () => {
    const start = createCareer(seed, id);
    const finished = advanceCareerCalendar(start, careerCalendarRange(start).end);
    assert.equal(finished.champions.tournament.competition, competition);
    assert.equal(finished.champions.tournament.championId, CAREER_TEAM);

    let outside = finished;
    if (careerTable(finished).findIndex(row => row.id === CAREER_TEAM) < places) {
      const clubs = careerTable(finished).filter(row => row.id !== CAREER_TEAM).slice(0, places);
      outside = {...finished, results: [clubs.map(row => ({
        home:row.id, away:CAREER_TEAM, homeGoals:1, awayGoals:0,
      }))]};
      const regular = advanceCareerSeason(finished);
      assert.equal(regular.champions.tournament.groups.flatMap(group => group.teamIds)
        .filter(id => id === CAREER_TEAM).length, 1);
    }

    const domestic = careerTable(outside);
    assert.ok(domestic.findIndex(row => row.id === CAREER_TEAM) >= places);
    assert.match(renderCareer(outside, 'overview', ui), /vaga na fase de grupos da próxima Libertadores/);
    const next = advanceCareerSeason(outside);
    const cup = next.champions.tournament;
    const field = cup.groups.flatMap(group => group.teamIds);
    assert.equal(next.season, outside.season + 1);
    assert.equal(cup.competition, 'libertadores');
    assert.equal(cup.groups.length, 8);
    assert.ok(cup.groups.every(group => group.teamIds.length === 4));
    assert.equal(new Set(field).size, 32);
    assert.ok(domestic.slice(0, places).every(row => field.includes(row.id)));
    assert.equal(field.filter(id => id === CAREER_TEAM).length, 1);
    assert.equal(careerCalendarEvents(next).filter(event => event.continentalId === 'libertadores').length, 6);
  });
}
