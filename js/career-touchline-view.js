import {CAREER_STYLES} from './career.js';
import {escapeHtml as esc} from './html.js';
import {formatMatchClock, scoreAt} from './match-motion.js';

const tactics = {
  balanced: {icon: 'field', effect: 'Ataque e defesa em equilíbrio'},
  attacking: {icon: 'arrow', effect: 'Mais criação, menos proteção'},
  defensive: {icon: 'shield', effect: 'Mais proteção, menos criação'},
  counter: {icon: 'bolt', effect: 'Defesa firme e saídas rápidas'},
};

function control(action, value, label, classes = '', pressed) {
  return `<button type="button" class="${classes}" data-action="${action}" data-value="${esc(value)}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
}

function tacticPicker(active, selected, ui) {
  return `<div class="career-touchline-tactics" role="group" aria-label="Estilo de jogo">
    ${Object.entries(CAREER_STYLES).map(([id, style]) => {
      const {icon, effect} = tactics[id];
      return control('career-touchline-style', id,
        `<span class="career-touchline-tactic-icon">${ui.icon(icon)}</span><strong>${style.name}</strong><small>${effect}</small>${id === active ? '<span class="career-touchline-applied">Aplicada</span>' : ''}`,
        'career-touchline-tactic', selected === id);
    }).join('')}
  </div>`;
}

export function renderTouchline(context, panel, ui, team) {
  const {match, playedMinute, activeStyle} = context;
  const [home, away] = [team(match.homeId), team(match.awayId)];
  const [homeScore, awayScore] = scoreAt(match.result, playedMinute);
  const canConfirm = panel.style !== activeStyle;
  return `<section class="career-touchline" aria-labelledby="modal-title">
    <header class="career-touchline-header">
      <div class="career-touchline-heading"><span><i aria-hidden="true"></i> Jogo pausado</span><h2 id="modal-title">Tática</h2></div>
      <div class="career-touchline-score" aria-label="${esc(home.name)} ${homeScore} a ${awayScore} ${esc(away.name)}">
        ${home.badge}<strong>${homeScore} <span>–</span> ${awayScore}</strong>${away.badge}
        <small>${formatMatchClock(playedMinute, match.result)}</small>
      </div>
    </header>
    <div class="career-touchline-body">${tacticPicker(activeStyle, panel.style, ui)}</div>
    <div class="career-touchline-footer">
      ${panel.message ? `<p role="status">${esc(panel.message)}</p>` : ''}
      <div class="career-touchline-actions">
        ${control('close-modal', '', 'Voltar ao jogo', 'btn btn-outline')}
        <button type="button" class="btn btn-primary" data-action="career-touchline-apply"${canConfirm ? '' : ' disabled'}>Aplicar tática</button>
      </div>
    </div>
  </section>`;
}
