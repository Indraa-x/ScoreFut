import test from 'node:test';
import assert from 'node:assert/strict';
import {CAREER_TEAM, createCareer, advanceCareerSeason, careerTable} from '../js/career.js';
import {advanceCareerCalendar, careerCalendarRange} from '../js/career-calendar.js';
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
