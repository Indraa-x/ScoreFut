import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCareerSeason, careerTable, CAREER_TEAM, createCareer} from '../js/career.js';
import {advanceCareerCalendar, careerCalendarEvents, careerCalendarRange} from '../js/career-calendar.js';
import {renderCareer} from '../js/career-view.js';
import * as ui from '../js/ui.js';

for (const [id, places] of [['career26-brasileirao-20016', 5], ['career26-argentina-5', 8]]) {
  test(`Libertadores runs alongside the league and takes the top ${places} into next season`, () => {
    const career = createCareer(42, id);
    const tournament = career.champions.tournament;
    assert.equal(tournament.competition, 'libertadores');
    assert.equal(tournament.groups.length, 8);
    assert.equal(tournament.matches.length, 96);
    const fixtures = careerCalendarEvents(career).filter(event => event.competition === 'champions');
    assert.equal(fixtures.length, 6);
    assert.equal(fixtures.filter(event => event.homeId === CAREER_TEAM).length, 3);
    assert.equal(fixtures[0].date, '2026-04-08');

    const complete = advanceCareerCalendar(career, careerCalendarRange(career).end);
    const cup = complete.champions.tournament;
    assert.ok(cup.complete && cup.championId);
    assert.ok(cup.groups.every(group => group.standings.filter(row => row.qualified).length === 2));
    assert.deepEqual(cup.bracket.map(stage => stage.matches.length), [16, 8, 4, 1]);
    assert.ok(cup.bracket.at(-1).matches[0].neutral);
    assert.match(renderCareer(complete, 'standings', ui, null, undefined, undefined, undefined,
      {standingsCompetition:'champions', championsView:'knockout'}), /libertadores-trophy\.png/);

    const next = advanceCareerSeason(complete);
    const field = next.champions.tournament.teams.map(team => team.id);
    const national = careerTable(complete).slice(0, places).map(row => row.id);
    assert.equal(field.length, 32);
    assert.equal(new Set(field).size, 32);
    assert.ok(national.every(id => field.includes(id)));
    assert.equal(field.filter(team => team.startsWith('career26-brasileirao-') ||
      team === CAREER_TEAM && career.leagueId === 'brasileirao').length, 5);
    assert.equal(field.filter(team => team.startsWith('career26-argentina-') ||
      team === CAREER_TEAM && career.leagueId === 'argentina').length, 8);
  });
}
