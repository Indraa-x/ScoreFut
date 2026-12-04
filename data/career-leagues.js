import bundesliga from './career-2026/bundesliga.js';
import premier from './career-2026/premier.js';
import laliga from './career-2026/laliga.js';
import brasileirao from './career-2026/brasileirao.js';
import seriea from './career-2026/seriea.js';
import argentina from './career-2026/argentina.js';
import ligue1 from './career-2026/ligue1.js';
import eredivisie from './career-2026/eredivisie.js';
import portugal from './career-2026/portugal.js';
import uruguai from './career-2026/uruguai.js';
import {CAREER_CLUB_COLORS} from './career-2026/club-colors.js';

export const CAREER_LEAGUES = [bundesliga, premier, laliga, brasileirao, seriea, argentina, ligue1, eredivisie, portugal, uruguai].map(league => ({
  ...league,
  teams: league.teams.map(([code, nome, roster], index) => {
    const id = `career26-${league.id}-${code}`;
    return {
      id, clubId: id, nome, ano: 2026, leagueId: league.id, crestIndex: index + 1,
      cores: league.colors?.[code] ?? CAREER_CLUB_COLORS[league.id][code],
      jogadores: roster.map(([id, nome, ovr, positions, source, camisa, birthYear, portraitUrl]) => ({
        id, nome, ovr, tags: positions.split('/'), camisa,
        ...(birthYear && {birthYear}), ...(portraitUrl && {portraitUrl}),
        ratingKind: source === 'estimate' ? 'career-estimate' : 'career-fc27',
      })),
    };
  }),
}));

const leagues = new Map(CAREER_LEAGUES.map(league => [league.id, league]));
const teams = new Map(CAREER_LEAGUES.flatMap(league => league.teams.map(team => [team.id, team])));

export const careerLeague = id => leagues.get(id);
export const careerSeasonTeam = id => teams.get(id);
export const careerCalendarYearLeague = id => id === 'brasileirao' || Boolean(careerLeague(id)?.calendarYear);
export function careerSeasonLabel(leagueId, season) {
  const year = 2025 + season;
  return careerCalendarYearLeague(leagueId) ? String(year) : `${String(year).slice(-2)}/${String(year + 1).slice(-2)}`;
}
