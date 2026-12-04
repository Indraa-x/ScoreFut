// Group draw and reference dates published by CONMEBOL for the 2026 edition.
const br = code => 'career26-brasileirao-' + code;
const ar = code => 'career26-argentina-' + code;
const sa = code => 'libertadores-' + code;

export const LIBERTADORES_PLACES = {brasileirao:5, argentina:8};
export const LIBERTADORES_DATES = ['04-08','04-15','04-29','05-06','05-20','05-27','08-12','08-19','09-09','09-16','10-14','10-21','11-28'];
export const FIRST_LIBERTADORES_GROUPS = [
  [br(20016),ar(8),sa(11995),sa(2690)],
  [sa(2684),sa(2685),sa(8186),sa(5489)],
  [br(20014),sa(2681),sa(17090),ar(9744)],
  [ar(5),br(59849),sa(885),sa(2686)],
  [sa(2683),br(20001),sa(5488),ar(7764)],
  [br(20002),sa(2671),sa(4815),sa(2673)],
  [sa(4816),ar(12),sa(19425),br(20385)],
  [sa(17086),sa(2670),ar(17),sa(10094)],
];
export const startsInLibertadores = id => FIRST_LIBERTADORES_GROUPS.some(group => group.includes(id));
