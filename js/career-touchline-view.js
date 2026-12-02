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

function playerPicker({options, action, selected, portrait, label, hint}) {
  return `<section class="career-touchline-player-column">
    <h3>${label}</h3>
    ${options.length ? `<div class="career-touchline-players" role="group" aria-label="${label}">
      ${options.map(({player, key, position}) => control(action, key,
        `${portrait(player)}<span><strong>${esc(player.nome)}</strong><small>${esc(position)}</small></span><b>${esc(player.ovr)}</b>`,
        'career-touchline-player', key === selected)).join('')}
    </div>` : `<p class="career-touchline-empty">${hint}</p>`}
  </section>`;
}

export function renderTouchline(context, panel, ui, {team, portrait}) {
  const {match, playedMinute, minute, activeStyle, slots, swaps} = context;
  const substitution = panel.pane === 'sub';
  const replacementOptions = slots.find(({slot}) => slot.id === panel.slotId)?.replacements ?? [];
  const outgoing = slots.find(({slot}) => slot.id === panel.slotId);
  const incoming = replacementOptions.find(({player}) => player.id === panel.playerId);
  const [home, away] = [team(match.homeId), team(match.awayId)];
  const [homeScore, awayScore] = scoreAt(match.result, playedMinute);
  const canConfirm = substitution ? Boolean(outgoing && incoming) : panel.style !== activeStyle;
  const summary = panel.message || (substitution && outgoing && incoming
    ? `${incoming.player.nome} entra no lugar de ${outgoing.player.nome}.`
    : `Mudanças a partir dos ${minute}′.`);
  return `<section class="career-touchline" aria-labelledby="modal-title">
    <header class="career-touchline-header">
      <div class="career-touchline-heading"><span><i aria-hidden="true"></i> Jogo pausado</span><h2 id="modal-title">Comando da partida</h2></div>
      <div class="career-touchline-score" aria-label="${esc(home.name)} ${homeScore} a ${awayScore} ${esc(away.name)}">
        ${home.badge}<strong>${homeScore} <span>–</span> ${awayScore}</strong>${away.badge}
        <small>${formatMatchClock(playedMinute, match.result)}</small>
      </div>
    </header>
    <div class="career-touchline-tabs" role="group" aria-label="Comandos da partida">
      ${control('career-touchline-pane','tactics',ui.icon('field')+' Tática','',!substitution)}
      ${control('career-touchline-pane','sub',ui.icon('subs')+' Substituições','',substitution)}
    </div>
    <div class="career-touchline-body">
      ${substitution ? `<div class="career-touchline-subs-head"><h3>Escolha a troca</h3><span>${swaps.length} de 5 usadas</span></div>
        ${swaps.length >= 5 ? '<p class="career-touchline-empty">Você usou todas as substituições.</p>' : `<div class="career-touchline-subs">
          ${playerPicker({options: slots.map(({player,slot})=>({player,key:slot.id,position:slot.label})), action:'career-touchline-out', selected:panel.slotId, portrait, label:'Sai', hint:'Nenhum jogador pode sair neste momento.'})}
          ${playerPicker({options: replacementOptions.map(({player})=>({player,key:player.id,position:player.tags[0]})), action:'career-touchline-in', selected:panel.playerId, portrait, label:'Entra', hint:outgoing ? 'Nenhum reserva compatível.' : 'Escolha quem sai para ver os reservas compatíveis.'})}
        </div>`}` : tacticPicker(activeStyle, panel.style, ui)}
    </div>
    <div class="career-touchline-footer">
      <p role="status">${esc(summary)}</p>
      <div class="career-touchline-actions">
        ${control('close-modal', '', 'Voltar ao jogo', 'btn btn-outline')}
        <button type="button" class="btn btn-primary" data-action="career-touchline-apply"${canConfirm ? '' : ' disabled'}>${substitution ? 'Confirmar troca' : 'Aplicar tática'}</button>
      </div>
    </div>
  </section>`;
}
