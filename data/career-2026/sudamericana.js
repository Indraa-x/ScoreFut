import {LIBERTADORES_DATES} from './libertadores.js';
const br = code => 'career26-brasileirao-' + code;
const ar = code => 'career26-argentina-' + code;
const sa = code => 'sudamericana-' + code;
export const SUDAMERICANA_DATES = [...LIBERTADORES_DATES.slice(0,6),'07-22','07-29',...LIBERTADORES_DATES.slice(6,-1),'11-21'];
export const FIRST_SUDAMERICANA_GROUPS = [
  [sa(8109),ar(7767),sa(18439),sa(5267)],
  [br(62194),sa(3372),sa(18995),sa(8416)],
  [br(20005),sa(5484),sa(9999),sa(6072)],
  [br(20008),ar(18),sa(4812),sa(22517)],
  [ar(15),sa(4811),sa(20889),br(60175)],
  [br(20013),sa(4422),sa(19002),ar(17702)],
  [sa(2675),br(60646),sa(4138),ar(10060)],
  [ar(16),br(20007),sa(6047),sa(6037)],
];
export const startsInSudamericana = id => FIRST_SUDAMERICANA_GROUPS.some(group => group.includes(id));
