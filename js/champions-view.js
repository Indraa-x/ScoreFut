import {competitionName,competitionLogo} from '../data/competitions.js';
import {WORLD_CUP_PENDING_PAIRS} from './world-cup.js';
import {hashSeed} from './engine.js';
import {assetUrl} from './asset-url.js';
const STAGES=[['round16','Oitavas de final',8],['quarter','Quartas de final',4],['semi','Semifinal',2],['final','Final',1]];
const shortName=team=>team?.ano && team.name.endsWith(` ${team.ano}`)?team.name.slice(0,-String(team.ano).length-1):team?.name || 'A definir';
const TREE_ABBREVIATIONS=Object.freeze({'real-madrid':'RMA','manchester-united':'MUN','manchester-city':'MCI','borussia-dortmund':'BVB',psg:'PSG',porto:'POR',benfica:'BEN',valencia:'VAL',monaco:'ASM',marseille:'MAR',flamengo:'FLA',palmeiras:'PAL','sao-paulo':'SAO',corinthians:'COR',santos:'SAN',gremio:'GRE',internacional:'INT',vasco:'VAS',fluminense:'FLU',botafogo:'BOT',cruzeiro:'CRU','atletico-mineiro':'CAM','athletico-paranaense':'CAP',bahia:'BAH',fortaleza:'FOR'});
const signed=value=>value>0?`+${value}`:String(value);
const teamFor=(t,id)=>t.teams.find(team=>team.id===id);

/** This view deliberately reads the committed tournament, never pendingRound. */
export function championsGroup(t,id) {
  const groups=t.groups || [];
  const group=groups.find(group=>group.id===id) || groups.find(group=>group.teamIds.includes(t.userTeamId)) || groups[0];
  if(!group)return null;
  const fixtures=t.matches.filter(match=>match.groupId===group.id && match.stage==='group');
  const complete=fixtures.length>0 && fixtures.every(match=>match.result);
  return {...group,complete,rounds:new Set(fixtures.map(match=>match.round)).size,
    standings:group.standings.map(row=>({...row,form:fixtures.filter(match=>match.result && [match.homeId,match.awayId].includes(row.teamId))
      .sort((a,b)=>a.round-b.round).slice(-5).map(match=>{
        const home=match.homeId===row.teamId,goals=home?match.result.homeGoals:match.result.awayGoals,against=home?match.result.awayGoals:match.result.homeGoals;
        return {outcome:goals>against?'V':goals===against?'E':'D',goals,against,opponent:shortName(teamFor(t,home?match.awayId:match.homeId))};
      })}))};
}

const knockoutStages=t=>t.cupStages ? STAGES.filter(([id]) => t.cupStages.includes(id)) : STAGES;

export function championsBracket(t, stages = knockoutStages(t)) {
  const nodes=[];
  for(const [stage,label,size] of stages) {
    const stored=t.bracket.find(item=>item.stage===stage);
    const ties=stored?.ties || stored?.matches?.map(match=>({id:match.id,teamIds:[match.homeId,match.awayId],matchIds:[match.id],winnerId:match.result?.winnerId})) || [];
    const previous=nodes.at(-1);
    const round=Array.from({length:size},(_,index)=>{
      const tie=ties[index],games=(tie?.matchIds || []).map(id=>t.matches.find(match=>match.id===id)).filter(Boolean);
      let entries;
      if(tie)entries=tie.teamIds.map(id=>({id}));
      else if(t.mode==='copa-do-brasil' && stage==='quarter')entries=[{label:'Sorteio das quartas'},{label:'Sorteio das quartas'}];
      else if(previous)entries=[index*2,index*2+1].map(i=>previous[i]?.winnerId?{id:previous[i].winnerId}:{label:`Vencedor ${previous[i]?.code || 'a definir'}`});
      else if(t.mode==='world-cup')entries=WORLD_CUP_PENDING_PAIRS[index].map(label=>({label}));
      else {
        if (t.competition === 'europa') entries = [{label:'A definir'},{label:'A definir'}];
        else if (t.careerGroupSeeds) {
          const first = index % 2 * 2;
          const rank = Math.floor(index / 2) + 1;
          const a = {label: `${rank}º Grupo ${t.groups[first].id}`};
          const b = {label: `${5 - rank}º Grupo ${t.groups[first + 1].id}`};
          entries = rank <= 2 ? [b, a] : [a, b];
        } else {
          const midpoint=size/2,pair=index%midpoint*2,half=index>=midpoint,a=t.groups?.[pair]?.id || String.fromCharCode(65+pair),b=t.groups?.[pair+1]?.id || String.fromCharCode(66+pair);
          entries=[{label:`2º Grupo ${half?a:b}`},{label:`1º Grupo ${half?b:a}`}];
        }
      }
      const played=games.filter(game=>game.result),last=games.at(-1),penalties=last?.result?.penalties;
      return {id:tie?.id || `${stage}-pending-${index+1}`,stage,label,index,code:`${stage==='round16'?'O':stage==='quarter'?'Q':stage==='semi'?'S':'F'}${index+1}`,
        entries,games,known:!!tie,bye:!!tie?.bye,winnerId:tie?.winnerId || null,
        scores:entries.map(entry=>played.length?played.reduce((total,game)=>total+(entry.id===game.homeId?game.result.homeGoals:game.result.awayGoals),0):null),
        penalties:penalties && (last.homeId===entries[0]?.id?penalties:[...penalties].reverse())};
    });
    nodes.push(round);
  }
  // Brazil redraws the quarterfinals: place each first-round tie under its real
  // quarterfinal instead of implying that consecutive first-round winners meet.
  if(t.mode==='copa-do-brasil'){
    const opening=nodes.find(round=>round[0].stage==='round16'),quarter=nodes.find(round=>round[0].stage==='quarter');
    if(opening && quarter?.every(node=>node.known)){
      const byWinner=new Map(opening.filter(node=>node.winnerId).map(node=>[node.winnerId,node]));
      const arranged=quarter.flatMap(node=>node.entries.map(entry=>byWinner.get(entry.id)));
      if(arranged.length===opening.length && arranged.every(Boolean) && new Set(arranged).size===opening.length)nodes[nodes.indexOf(opening)]=arranged;
    }
  }
  return nodes;
}

function groupTable(t,group,{esc,badge},compact=false) {
  const columns=compact?'<th scope="col"><abbr title="Jogos">J</abbr></th><th scope="col"><abbr title="Saldo de gols">SG</abbr></th><th scope="col"><abbr title="Pontos">PTS</abbr></th>':'<th scope="col"><abbr title="Jogos">J</abbr></th><th scope="col"><abbr title="Vitórias">V</abbr></th><th scope="col"><abbr title="Empates">E</abbr></th><th scope="col"><abbr title="Derrotas">D</abbr></th><th scope="col"><abbr title="Gols marcados e sofridos">Gols</abbr></th><th scope="col"><abbr title="Saldo de gols">SG</abbr></th><th scope="col"><abbr title="Pontos">PTS</abbr></th><th scope="col">Forma</th>';
  return `<table class="champions-table${compact?' compact':''}"${compact?'':' id="champions-group-table"'}><caption class="sr-only">Classificação do ${esc(group.name)}${group.complete?' · final':''}</caption><thead><tr><th scope="col">#</th><th scope="col">Time</th>${columns}</tr></thead><tbody>${group.standings.map((row,index)=>{
    const team=teamFor(t,row.teamId),user=row.teamId===t.userTeamId;
    const form=row.form.length?row.form.map((game,i)=>`<span class="champions-form ${game.outcome==='V'?'win':game.outcome==='E'?'draw':'loss'}${i===row.form.length-1?' latest':''}" title="${esc(`${game.outcome==='V'?'Vitória':game.outcome==='E'?'Empate':'Derrota'}: ${game.goals}–${game.against} contra ${game.opponent}`)}">${game.outcome}</span>`).join(''):'<span class="champions-form-empty" aria-label="Ainda sem jogos">—</span>';
    return `<tr class="${user?'is-user ':''}${(row.qualified||!group.complete&&index<(t.careerGroupSeeds?4:2))?'qualification-zone':''}" data-team-id="${esc(row.teamId)}"><td class="position">${compact?`<span class="champions-rank">${index+1}</span>`:`<span class="group-rank"${row.qualified?' title="Classificado"':''}>${index+1}</span>`}</td><th scope="row"><span class="champions-team-name">${badge(team)}<span><b>${esc(shortName(team))}</b><small>${user?'Seu time':compact&&team?.ano?'Temporada '+esc(team.ano):esc(team?.ano || '')}</small></span></span></th><td>${row.played}</td>${compact?'':`<td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td class="goals-total">${row.goalsFor}–${row.goalsAgainst}</td>`}<td>${signed(row.goalDifference)}</td><td class="points">${row.points}</td>${compact?'':`<td><span class="champions-form-list" aria-label="Últimos resultados">${form}</span></td>`}</tr>`;
  }).join('')}</tbody></table>`;
}

function renderTie(t,node,{esc,badge,actionPrefix='champions-'}) {
  const entryName=entry=>entry.id?shortName(teamFor(t,entry.id)):entry.label;
  const hasUser=node.entries.some(entry=>entry.id===t.userTeamId);
  const description=node.entries.map(entry=>{
    const team=entry.id?teamFor(t,entry.id):null;
    return `${entryName(entry)}${team?.ano?` · ${team.ano}`:''}`;
  }).join(' contra ');
  const note=node.bye?'Classificação direta, sem confronto':node.penalties?`Pênaltis ${node.penalties.join('–')}`:(t.mode==='world-cup'||node.stage==='final')?'Jogo único':node.known&&node.games.some(game=>game.result)?'Placar agregado':node.known?'Ida e volta':'A definir';
  const accessible=`${node.label}: ${description}${node.scores[0]!==null?`, placar ${node.scores.join(' a ')}`:', a definir'}. ${note}${node.winnerId?`. ${node.stage==='final'?'Campeão':'Classificado'}: ${shortName(teamFor(t,node.winnerId))}`:''}`;
  return `<button class="champions-tie${hasUser?' user-tie':''}${node.winnerId?' resolved':''}${!node.known?' pending':''}${node.stage==='final'?' final-tie':''}${node.bye?' tie-bye':''}" ${node.known?`data-action="${actionPrefix}tie" data-value="${esc(node.id)}"`:'disabled'} title="${esc(accessible)}" aria-label="${esc(accessible)}"><span class="champions-tie-teams">${node.entries.map((entry,index)=>{
    const team=entry.id?teamFor(t,entry.id):null,abbr=TREE_ABBREVIATIONS[team?.clubId] || team?.monograma || '?';
    return `<span class="champions-tie-team${node.winnerId===entry.id?' winner':node.winnerId?' eliminated':''}">${team?badge(team):'<span class="champions-unknown" aria-hidden="true">?</span>'}<span class="tree-team-label"><b class="tree-abbr">${esc(abbr)}</b></span><strong>${node.scores[index]??'—'}</strong></span>`;
  }).join('')}${node.bye?'<span class="champions-bye-label">Avança</span>':'<span class="champions-score-dash" aria-hidden="true">–</span>'}</span></button>`;
}

export function renderChampionsSidebar(t,helpers) {
  if(!['champions','world-cup'].includes(t.mode))return '';
  const {esc,icon}=helpers,group=championsGroup(t);
  if(!group||group.complete)return '';
  return `<section class="champions-sidebar panel champions-sidebar-group" aria-label="Seu grupo na ${esc(competitionName(t.competition ?? t.mode))}"><div class="calendar-heading"><div>${icon('trophy')}<h2>Seu grupo</h2></div><span>${esc(group.name)}</span></div>${groupTable(t,group,helpers,true)}</section>`;
}


function renderGroups(s,helpers) {
  const t=s.tournament,{esc,icon,actionPrefix='champions-'}=helpers,group=championsGroup(t,s.championsGroupId),userGroup=t.groups.find(group=>group.teamIds.includes(t.userTeamId));
  if(!group)return '<p class="champions-note">Esta edição não tem fase de grupos.</p>';
  const own=group.standings.find(row=>row.teamId===t.userTeamId),round=Math.min(t.progressRound,group.rounds),detailed=!!s.championsTableDetailed;
  return `<div class="champions-group-picker" role="group" aria-label="Escolher grupo">${t.groups.map(item=>`<button data-action="${actionPrefix}group" data-value="${esc(item.id)}" aria-pressed="${item.id===group.id}" aria-label="${esc(item.name)}${item.id===userGroup?.id?' · Seu grupo':''}"><span>Grupo</span><b>${esc(item.id)}</b>${item.id===userGroup?.id?'<i title="Seu grupo"></i>':''}</button>`).join('')}</div><section class="champions-group-panel panel" data-detailed="${detailed}"><div class="champions-group-heading"><div><span class="eyebrow accent">FASE DE GRUPOS</span><h2>${esc(group.name)}${own?'<span>Seu grupo</span>':''}</h2></div><div class="group-progress"><span class="group-status${group.complete?' is-complete':''}">${icon(group.complete?'check':'calendar')}${group.complete?'Classificação final':`Rodada ${round} de ${group.rounds}`}</span><small>${own?`${group.standings.indexOf(own)+1}º lugar · ${own.points} pontos`:t.careerGroupSeeds?'A posição define as oitavas':'Os dois primeiros avançam'}</small></div></div><p class="champions-table-hint">Deslize para ver todas as estatísticas</p><div class="champions-table-scroll" tabindex="0" role="region" aria-label="Tabela completa do ${esc(group.name)}">${groupTable(t,group,helpers)}</div><button class="champions-table-toggle" data-action="${actionPrefix}table-detail" aria-expanded="${detailed}" aria-controls="champions-group-table">${icon('chart')}<span>${detailed?'Mostrar resumo':'Ver tabela completa'}</span>${icon('arrow')}</button><div class="champions-group-legend"><span><i></i>${group.complete?(t.cupStages?.[0]==='quarter'?'Classificados para as quartas':'Classificados para as oitavas'):t.careerGroupSeeds?'Os quatro avançam às oitavas':'Zona de classificação'}</span><span class="form-legend"><b class="champions-form win">V</b> Vitória <b class="champions-form draw">E</b> Empate <b class="champions-form loss">D</b> Derrota</span></div></section><p class="champions-note">${t.mode==='world-cup'?'Os dois primeiros de cada grupo avançam. Desempate por pontos, saldo de gols, gols marcados, confronto direto e disciplina; um empate completo usa sorteio reproduzível.':'Classificação atualizada ao fim de cada rodada. Desempate por pontos, saldo de gols e gols marcados.'}</p>`;
}

export function renderKnockoutBracket(s,helpers) {
  const t=s.tournament,{esc,badge,actionPrefix='champions-'}=helpers,rounds=championsBracket(t),stages=knockoutStages(t);
  const currentStage=t.campaign?.eliminated?t.campaign.stage:t.bracket.at(-1)?.stage || t.campaign?.stage;
  const requested=stages.findIndex(([id])=>id===s.championsRound),active=requested>=0?requested:Math.max(0,stages.findIndex(([id])=>id===currentStage));
  const champion=t.championId?teamFor(t,t.championId):null;
  const redrawPending=t.mode==='copa-do-brasil' && t.bracket.some(stage=>stage.stage==='round16') && !t.bracket.some(stage=>stage.stage==='quarter');
  const paths=[],pathTeamId=t.championId || t.userTeamId,center=rounds.length-1,columns=rounds.length*2-1;
  for(const side of ['left','right']) {
    const xs=Array.from({length:rounds.length},(_,i)=>side==='left'?100+i*200:columns*200-100-i*200);
    const ys=rounds.map((round,i)=>i===center?[280]:Array.from({length:round.length/2},(_,j)=>(j+.5)*560/(round.length/2)));
    for(let col=0;col<center;col++)for(let i=0;i<ys[col].length;i++){
      if(redrawPending && rounds[col][0].stage==='round16')continue;
      const node=rounds[col][i+(side==='right'?rounds[col].length/2:0)];
      const x=xs[col],nextX=xs[col+1],y=ys[col][i],nextY=ys[col+1][Math.floor(i/2)];
      const bend=(x+nextX)/2,dx=Math.sign(nextX-x),dy=Math.sign(nextY-y),r=10;
      const line=dy?`M${x} ${y} H${bend-dx*r} Q${bend} ${y} ${bend} ${y+dy*r} V${nextY-dy*r} Q${bend} ${nextY} ${bend+dx*r} ${nextY} H${nextX}`:`M${x} ${y} H${nextX}`;
      paths.push(`<path class="${node.winnerId===pathTeamId?'winning-path':'neutral-path'}" d="${line}"/>`);
    }
  }
  const column=(round,index,side)=>{
    const nodes=side==='left'?round.slice(0,round.length/2):round.slice(round.length/2);
    return `<div class="champions-tree-column stage-${round[0].stage} ${side}" style="grid-column:${side==='left'?index+1:columns-index}" data-round="${round[0].stage}" role="group" aria-label="${esc(round[0].label)} · ${side==='left'?'lado esquerdo':'lado direito'}">${nodes.map(node=>renderTie(t,node,helpers)).join('')}</div>`;
  };
  const trophy=assetUrl(t.competition==='europa'?'assets/competitions/europa-league-trophy.png':t.competition==='sudamericana'?'assets/competitions/sudamericana-trophy.png':t.competition==='libertadores'?'assets/competitions/libertadores-trophy.png':t.mode==='world-cup'?'assets/competitions/world-cup-trophy.png':t.mode==='copa-do-brasil'?'assets/competitions/brazil-cup-trophy.png':'assets/competitions/champions-trophy.png');
  const beforeFinal=rounds.slice(0,-1);
  return `<section class="champions-knockout-panel panel knockout-board" aria-label="Chave do mata-mata"><h2 class="sr-only">O mata-mata · ${t.mode==='world-cup'?'Jogo único':'Ida e volta · Final única'}</h2>${redrawPending?'<p class="champions-bracket-pending">Confrontos a definir: as quartas serão sorteadas após as oitavas.</p>':!t.bracket.length?'<p class="champions-bracket-pending">Os confrontos serão definidos ao fim da fase de grupos.</p>':''}<div class="champions-mobile-bracket"><div class="champions-round-picker" role="group" aria-label="Escolher fase do mata-mata">${stages.map(([id,label],index)=>`<button data-action="${actionPrefix}round" data-value="${id}" aria-pressed="${index===active}">${esc(label.replace(' de final',''))}</button>`).join('')}</div><p class="knockout-scroll-hint">Deslize para acompanhar a chave completa</p></div><div class="champions-desktop-bracket knockout-scroll" tabindex="0" role="region" aria-label="Todos os confrontos até o campeão. Use as setas para percorrer a chave."><div class="champions-tree" style="--tree-columns:${columns};--tree-min-width:${Math.max(320,columns*100+20)}px"><svg class="champions-tree-lines" viewBox="0 0 ${columns*200} 560" preserveAspectRatio="none" fill="none" aria-hidden="true">${paths.join('')}</svg>${beforeFinal.map((round,index)=>column(round,index,'left')).join('')}<div class="champions-tree-center" style="grid-column:${center+1}" data-round="final" role="group" aria-label="Final"><div class="champions-tree-trophy${champion?' champions-mobile-winner':''}"><div class="knockout-champion-cup"><img src="${esc(trophy)}" alt="" width="80" height="100">${champion?badge(champion):''}</div>${champion?`<strong>${esc(shortName(champion))}</strong><span>CAMPEÃO</span>`:`<strong>${esc(competitionName(t.competition ?? t.mode))}</strong><span>À ESPERA DO CAMPEÃO</span>`}</div>${renderTie(t,rounds.at(-1)[0],helpers)}<span class="champions-final-tag">FINAL</span></div>${beforeFinal.map((round,index)=>({round,index})).reverse().map(({round,index})=>column(round,index,'right')).join('')}</div></div><p class="sr-only">${t.mode==='world-cup'?'Clique em um confronto para ver a partida.':'Placares agregados. Clique em um confronto para ver ida e volta.'} Os nomes riscados indicam equipes eliminadas.</p></section>`;
}

const phaseIcon=phase=>`<svg class="competition-phase-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${phase==='groups'?'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M8 12h.01M8 17h.01M12 12h4M12 17h4"/>':'<rect x="2.5" y="3.5" width="5" height="5" rx="1.2"/><rect x="2.5" y="15.5" width="5" height="5" rx="1.2"/><rect x="16.5" y="9.5" width="5" height="5" rx="1.2"/><path d="M7.5 6H11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7.5M12 12h4.5"/>'}</svg>`;

/** Vertical mobile bracket, derived from the same committed ties as the desktop tree. */
export function renderVerticalChampionsBracket(t, helpers) {
  const {esc, badge} = helpers, rounds = championsBracket(t);
  const before = rounds.slice(0, -1), center = before.length;
  const rowCount = center * 2 + 1, height = rowCount * 124;
  const rows = before.map((round, i) => ({nodes: round.slice(0, round.length / 2), row: i}))
    .concat([{nodes: rounds.at(-1), row: center}],
      before.map((round, i) => ({nodes: round.slice(round.length / 2), row: center * 2 - i})));
  const paths = [];
  for (const lower of [false, true]) for (let i = 0; i < center; i++) {
    const source = rows.find(row => row.row === (lower ? center * 2 - i : i));
    const target = rows.find(row => row.row === (lower ? center * 2 - i - 1 : i + 1));
    for (const [j, node] of source.nodes.entries()) {
      const x = (j + .5) * 1000 / source.nodes.length;
      const nx = (Math.floor(j / 2) + .5) * 1000 / target.nodes.length;
      const y = source.row * 124 + (lower ? 12 : 96), ny = target.row * 124 + (lower ? 96 : 12);
      paths.push(`<path class="${node.winnerId && node.winnerId === (t.championId || t.userTeamId) ? 'is-winning' : ''}" d="M${x} ${y} V${(y + ny) / 2} H${nx} V${ny}"/>`);
    }
  }
  const champion = t.championId ? teamFor(t, t.championId) : null;
  return `<div class="career-vertical-bracket" style="height:${height}px" aria-label="Chave completa da Champions League">
    <svg class="career-vertical-lines" viewBox="0 0 1000 ${height}" preserveAspectRatio="none" aria-hidden="true">${paths.join('')}</svg>
    ${rows.map(({nodes, row}) => nodes.map((node, index) => `<div class="career-vertical-node${node.stage === 'final' ? ' is-final' : ''}" style="left:${(index + .5) * 100 / nodes.length}%;top:${row * 124 + 12}px">
      ${renderTie(t, node, helpers)}${node.stage === 'final' ? '<span class="career-vertical-final">Final</span>' : ''}</div>`).join('')).join('')}
    ${champion ? `<div class="career-vertical-winner" style="top:${center * 124 + 6}px"><div><img src="${assetUrl(t.competition==='europa'?'assets/competitions/europa-league-trophy.png':t.competition==='sudamericana'?'assets/competitions/sudamericana-trophy.png':t.competition==='libertadores'?'assets/competitions/libertadores-trophy.png':'assets/competitions/champions-trophy.png')}" alt="" width="48" height="64">${badge(champion)}</div><strong>${esc(shortName(champion))}</strong><small>Campeão</small></div>` : ''}
  </div>`;
}

export function renderSudamericanaPlayoffs(t, helpers) {
  if(!t.bracket.some(stage=>stage.stage==='playoff'))return '';
  const [nodes]=championsBracket(t,[['playoff','Playoffs',8]]);
  return `<section class="career-ucl-group-card career-sula-playoffs">
    <div class="career-ucl-group-title"><h3>Playoffs das oitavas</h3></div>
    <div>${nodes.map(node=>renderTie(t,node,helpers)).join('')}</div>
  </section>`;
}

export function renderChampionsStages(s,helpers) {
  const {esc,actionPrefix='champions-'}=helpers,t=s.tournament,view=s.championsView || (t.bracket.length?'knockout':'groups');
  return `<nav class="champions-phase-picker" aria-label="Fases da ${esc(competitionName(t.competition ?? t.mode))}"><button data-action="${actionPrefix}view" data-value="groups" aria-pressed="${view==='groups'}">${phaseIcon('groups')}<span>Classificação</span></button><button data-action="${actionPrefix}view" data-value="knockout" aria-pressed="${view==='knockout'}">${phaseIcon('knockout')}<span>Mata-mata</span></button></nav><div id="champions-content">${view==='knockout'?renderKnockoutBracket(s,helpers):renderGroups(s,helpers)}</div>`;
}

export function renderChampionsCompetition(s,helpers) {
  const {icon,btn,esc}=helpers,t=s.tournament;
  return `<div class="champions-competition"><div class="screen-title champions-page-title"><div><img src="${competitionLogo(t.mode)}" class="competition-logo" width="48" height="48" alt=""><div><span class="eyebrow accent">${esc(competitionName(t.competition ?? t.mode).toUpperCase())}</span><h1>A competição</h1><p>Seu grupo. Cada confronto. O caminho até a final.</p></div></div>${btn(icon('back')+' Voltar ao jogo','back-match')}</div>${renderChampionsStages(s,helpers)}</div>`;
}

export function renderChampionsTieDetails(t,id,{esc,badge}) {
  const stages=id.startsWith('playoff-')?[['playoff','Playoffs',8]]:undefined;
  const node=championsBracket(t,stages).flat().find(node=>node.id===id && node.known);
  if(!node)return '';
  const era=team=>team.id===t.userTeamId?'Elenco montado':String(team.ano || 'Elenco histórico');
  const legName=game=>node.games.length===1?'':game.leg===2?'Volta · ':'Ida · ';
  return `<div class="champions-tie-dialog"><h2 id="modal-title">${node.bye?'Classificação direta':node.games.length>1?'Jogo de ida e volta':'Jogo único'}</h2><div class="tie-fixtures">${node.bye?`<section class="tie-fixture tie-fixture-bye"><small class="tie-fixture-era">${esc(era(teamFor(t,node.entries[0].id)))}</small>${badge(teamFor(t,node.entries[0].id))}<b>${esc(shortName(teamFor(t,node.entries[0].id)))}</b><p>Avança para a próxima fase sem confronto.</p></section>`:''}${node.games.map(game=>{
    const home=teamFor(t,game.homeId),away=teamFor(t,game.awayId),result=game.result;
    return `<section class="tie-fixture" aria-label="${esc(`${legName(game)}${shortName(home)} contra ${shortName(away)}`)}"><div class="tie-fixture-line"><span class="tie-fixture-team tie-fixture-home"><small class="tie-fixture-era">${esc(era(home))}</small><b>${esc(shortName(home))}</b>${badge(home)}</span><strong class="tie-fixture-score${result?'':' is-pending'}">${result?`${result.homeGoals} – ${result.awayGoals}`:'A disputar'}</strong><span class="tie-fixture-team tie-fixture-away"><small class="tie-fixture-era">${esc(era(away))}</small>${badge(away)}<b>${esc(shortName(away))}</b></span></div>${result?.penalties?`<p class="tie-fixture-decider">Pênaltis <b>${result.penalties.join(' – ')}</b></p>`:''}</section>`;
  }).join('')}</div><p class="tie-detail-accessible">${node.label}. ${node.winnerId?`${node.stage==='final'?'Campeão':'Classificado'}: ${esc(shortName(teamFor(t,node.winnerId)))}`:'Confronto em aberto'}${node.penalties?`. Pênaltis ${node.penalties.join(' – ')}`:''}</p><button class="tie-detail-close" data-action="close-modal">Fechar</button></div>`;
}
