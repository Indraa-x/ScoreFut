/** New releases go first; published entries stay in the history. */
export const RELEASE_HISTORY=Object.freeze([
 {version:'0.29',date:'03/12/2026',title:'Sul-Americana na Carreira',changes:[
  {icon:'trophy',title:'Sul-Americana no calendário',detail:'Dispute os grupos, os playoffs de acesso às oitavas e o mata-mata até a final única.'},
  {icon:'chart',title:'Novas vagas continentais',detail:'O 6º ao 11º do Brasileirão e o 9º ao 14º da Liga Argentina entram na próxima Sul-Americana.'},
 ]},
 {version:'0.28',date:'03/12/2026',title:'Libertadores na Carreira',changes:[
  {icon:'trophy',title:'Da fase de grupos à final',detail:'Dispute a Libertadores no calendário da Carreira, com oito grupos, oitavas, quartas, semifinais e final em jogo único.'},
  {icon:'chart',title:'Vagas pela classificação',detail:'Os cinco primeiros do Brasileirão e os oito primeiros da Liga Argentina vão à edição seguinte.'},
 ]},
 {version:'0.27',date:'03/12/2026',title:'Liga Argentina na Carreira',changes:[
  {icon:'field',title:'30 clubes argentinos',detail:'Escolha seu clube com os escudos e elencos de 2026. Os jogadores também aparecem no Mercado.'},
  {icon:'shield',title:'Calendário e taça da temporada',detail:'Dispute as 32 rodadas de Apertura e Clausura na tabela anual. O campeão levanta a taça da Liga Argentina.'},
 ]},
 {version:'0.26',date:'02/12/2026',title:'Comando da partida na Carreira',changes:[
  {icon:'field',title:'Tática e substituições em jogo',detail:'Pause a partida para abrir uma tela com placar, opções táticas e reservas compatíveis. As decisões passam a valer nos minutos seguintes.'},
  {icon:'clock',title:'Próximo jogo e detalhes do calendário',detail:'Avance até o dia da próxima partida pela Visão geral. Selecione um jogo concluído no calendário para consultar os gols e cartões registrados.'},
  {icon:'players',title:'Forma do elenco e contrapropostas',detail:'Acompanhe a nota e a sequência de atuações no perfil. Envie uma contraproposta em Negociações e receba a resposta ao avançar na carreira.'},
 ]},
 {"version":"0.25","title":"Calendário com a identidade das competições","changes":[{"icon":"field","title":"Cores e logos em cada partida","detail":"As caixinhas do calendário usam as cores da Champions e das cinco ligas. O logo da competição aparece ao fundo com baixa opacidade, mantendo escudos e placares visíveis."},{"icon":"shield","title":"Alinhamento em telas menores","detail":"Artilheiro, mensagem e botão do fim de temporada centralizados. Cabeçalho da carreira ajustado para evitar rótulos apertados em janelas menores e celulares."},{"icon":"players","title":"Preços e moeda por campeonato","detail":"Valores de compra revistos para valorizar os principais jogadores. O Yamal tem preço-base de € 200 milhões nas ligas europeias e R$ 450 milhões em campanhas do Brasileirão, que usam preços próprios em reais também no orçamento, nas negociações e nos treinos."}],"date":"20/11/2026"},
 {"version":"0.24","title":"Calendário da Carreira","changes":[{"icon":"clock","title":"Avance dia por dia","detail":"Abra Calendário pelo menu da carreira, escolha uma data e acompanhe o avanço animado. Cada dia fica visível por 0,45 segundo, com pausa extra nas partidas e opção de interromper mantendo o progresso."},{"icon":"ball","title":"Datas variadas e resultados reais da campanha","detail":"Jogos distribuídos por diferentes dias, respeitando a ordem da liga e da Champions. Os placares aparecem ao concluir os jogos e seguem os mesmos resultados da classificação, artilharia e orçamento."}],"date":"20/11/2026"},
 {"version":"0.23","title":"Conquistas e história do clube","changes":[{"icon":"shield","title":"Comemoração no fim da temporada","detail":"Tela de campeão com troféu, confetes, nome e cores do clube. O ano do Brasileirão e a edição das ligas europeias avançam a cada temporada."},{"icon":"players","title":"Artilharia e números da carreira","detail":"O fim de temporada destaca o artilheiro do time na liga nacional, com foto e gols. Meu clube reúne jogos, gols e títulos conquistados ao longo da carreira."}],"date":"20/11/2026"},
 {"version":"0.22","title":"Evolução, treino e recuperação","changes":[{"icon":"players","title":"Desenvolvimento do elenco","detail":"Em Meu clube, acompanhe OVR, potencial e desempenho. Participar das partidas e marcar gols contribui para a evolução dos jogadores."},{"icon":"field","title":"Planos de treino","detail":"Escolha treinos de técnica, potencial e recuperação. Quedas de desempenho podem reduzir o OVR e ser trabalhadas com treinamento. As instalações foram removidas da carreira."}],"date":"20/11/2026"},
 {"version":"0.21","title":"Champions durante a temporada","changes":[{"icon":"ball","title":"Liga nacional e Champions na mesma campanha","detail":"Clubes classificados disputam a Champions intercalada com a liga nacional, no mesmo painel de simulação. O mata-mata inclui oitavas, quartas, semifinais e final."},{"icon":"field","title":"Tabelas e chaveamento reorganizados","detail":"A classificação permite alternar entre liga e Champions. Grupos, confrontos e placares ganharam uma apresentação adaptada ao celular, com destaque para classificação e rebaixamento nas ligas."}],"date":"20/11/2026"},
 {"version":"0.20","title":"Negociações de jogadores","changes":[{"icon":"players","title":"Coloque jogadores à venda","detail":"O botão de cifrão no elenco permite anunciar um jogador. Aguarde propostas de outros clubes e analise ou recuse as ofertas em Negociações."},{"icon":"shield","title":"Propostas com a identidade do comprador","detail":"Ofertas e notificações mostram o rosto do jogador, escudo, clube interessado e valor. Ao aceitar, o jogador passa para o clube comprador e o orçamento é atualizado."}],"date":"20/11/2026"},
 {"version":"0.19","title":"Mercado em euros","changes":[{"icon":"players","title":"Preços ligados ao jogador","detail":"A moeda principal passou a ser o euro. Os preços de compra e venda consideram o valor cadastrado e o OVR, acompanhando a evolução do jogador dentro do limite de preço do jogo."},{"icon":"field","title":"Mercado mais limpo","detail":"Cartões com fotos maiores, OVR ao lado do escudo e fundos nas cores dos clubes. Busca e filtros permitem encontrar reforços nas cinco ligas."}],"date":"20/11/2026"},
 {"version":"0.18","title":"Elencos e campanhas renovados","changes":[{"icon":"players","title":"Rostos e escalação interativa","detail":"Fotos nos elencos, no campinho, no mercado e na artilharia. Arraste a bolinha do jogador para trocar titulares e reservas."},{"icon":"shield","title":"Escolha de clubes e campanhas salvas","detail":"Seleção de liga e clube reorganizada, com busca e prévia do elenco. Até três campanhas podem ser salvas, com exclusão individual e opção de desfazer."}],"date":"20/11/2026"},
 {version:'0.17',date:'08/11/2026',title:'Estilos de jogo na Carreira',changes:[
  {icon:'field',title:'Quatro estilos de jogo',detail:'Escolha Equilibrado, Ofensivo, Defensivo ou Contra-ataque ao lado da formação. O estilo fica salvo na campanha e afeta o ritmo e a criação de chances das próximas partidas.'},
 ]},
 {version:'0.16',date:'08/11/2026',title:'Mercado da temporada atual',changes:[
  {icon:'players',title:'Reforços dos elencos atuais',detail:'O Mercado da Carreira reúne os elencos europeus 2026/27 e do Brasileirão 2026, com filtro por liga e posição.'},
  {icon:'subs',title:'Valores de mercado do Transfermarkt',detail:'As contratações usam os valores verificados, convertidos de euros para reais. Jogadores sem valor confirmado aparecem como indisponíveis para contratação.'},
 ]},
 {version:'0.15',date:'08/11/2026',title:'Cinco ligas na Carreira',changes:[
  {icon:'field',title:'Escolha a liga e o clube',detail:'Comece com um dos 98 clubes da Bundesliga, Premier League, LaLiga, Brasileirão ou Serie A italiana. Cada liga tem classificação e calendário de ida e volta.'},
  {icon:'players',title:'Elencos atuais e OVRs do EA FC 27',detail:'Use as versões do EA FC 27 nas ligas europeias. No Brasileirão 2026, as notas sem correspondência oficial aparecem como estimativas do ScoreFut.'},
  {icon:'shield',title:'Campanhas salvas por clube',detail:'Comece com outro clube e retome campanhas anteriores pelo seletor de campanhas salvas.'},
 ]},
 {version:'0.14',date:'07/11/2026',title:'Nova entrada para a Carreira',changes:[
  {icon:'field',title:'Treinadores no gramado',detail:'O modo Carreira ganhou uma entrada no estilo da página inicial, com os três treinadores juntos no campo.'},
  {icon:'play',title:'Comece ou retome sua campanha',detail:'O botão mostra a ação disponível conforme o progresso salvo neste navegador.'},
 ]},
 {version:'0.13',date:'07/11/2026',title:'Jogadores reais na Carreira',changes:[
  {icon:'players',title:'Elenco inicial e base com jogadores do catálogo',detail:'As novas carreiras começam com jogadores reais, e a academia traz reforços com as posições e os OVRs das versões cadastradas.'},
  {icon:'shield',title:'Carreiras antigas atualizadas',detail:'Ao abrir o save, os jogadores fictícios do elenco são substituídos por jogadores reais compatíveis. Contratações, orçamento, escalação e resultados são preservados.'},
 ]},
 {version:'0.12',date:'07/11/2026',title:'Escalação interativa na Carreira',changes:[
  {icon:'field',title:'Escale direto no campinho',detail:'Selecione um jogador na lista ou no campo e clique em uma posição destacada. A troca é salva automaticamente.'},
  {icon:'players',title:'Titulares e reservas em uma lista',detail:'Alterne entre os grupos para ver nomes, posições e OVRs. No campo, os marcadores mostram o escudo do seu clube e a nota de cada titular.'},
 ]},
 {version:'0.11',date:'07/11/2026',title:'Mercado histórico na Carreira',changes:[
  {icon:'players',title:'Reforços de todas as épocas',detail:'O mercado reúne todas as versões de jogadores dos clubes e seleções do ScoreFut. Cada cartão traz o escudo, a temporada e o OVR daquela versão.'},
  {icon:'field',title:'Encontre a versão certa',detail:'Busque por nome, clube, seleção ou ano. Filtre por posição, década e orçamento, e ordene por OVR, preço, época ou nome.'},
  {icon:'shield',title:'Contrate para o seu elenco',detail:'As versões ficam disponíveis ao longo da temporada. A contratação usa o orçamento do clube e o reforço entra na reserva.'},
 ]},
 {version:'0.10',date:'07/11/2026',title:'Carreira de Treinador',changes:[
  {icon:'clock',title:'Acompanhe as partidas na visão geral da carreira',detail:'O campinho da escalação mostra os lances ao lado do placar. Abaixo do campo, alterne entre Normal e Rápido.'},
  {icon:'ball',title:'Seu clube no Campeonato Brasileiro',detail:'Simule partidas de ida e volta, acompanhe a classificação e avance por várias temporadas.'},
  {icon:'field',title:'Escalação e mercado',detail:'Escolha a formação, monte seus titulares no campinho e contrate reforços dentro do orçamento.'},
  {icon:'shield',title:'Identidade e instalações',detail:'Escolha o nome e um dos oito escudos. Melhore o centro de treinamento, a academia de base e o estádio.'},
  {icon:'clock',title:'Progresso salvo no navegador',detail:'A carreira tem um espaço próprio de salvamento e pode ser retomada no mesmo navegador.'},
 ]},
 {version:'0.9',date:'05/11/2026',title:'Torneio local com amigos',changes:[
  {icon:'players',title:'Escolha entre 2 ou 4 participantes',detail:'Defina os nomes e a formação antes do sorteio. Cada pessoa monta seu time em sequência no mesmo aparelho.'},
  {icon:'bracket',title:'Ida e volta em todas as fases',detail:'Com 2 jogadores, a final tem 2 partidas. Com 4, são duas semifinais e uma final, totalizando 6 partidas.'},
  {icon:'ball',title:'Classificação pelo agregado',detail:'A chave revela os placares após cada jogo. Empate no agregado leva à prorrogação e, se necessário, aos pênaltis.'},
  {icon:'field',title:'Força no padrão das competições solo',detail:'O resumo usa o mesmo medidor geral, perfil por setor, média OVR e informações da formação.'},
  {icon:'shield',title:'Progresso salvo no aparelho',detail:'O torneio pode ser retomado no navegador em que foi criado. Os desafios antigos por código continuam aceitos.'},
 ]},
 {version:'0.8',date:'01/11/2026',title:'Desafios com amigos',changes:[
  {icon:'players',title:'Códigos de apenas 6 caracteres',detail:'Ficou mais fácil compartilhar: os novos códigos têm seis letras e números. Links e desafios antigos continuam funcionando.'},
  {icon:'players',title:'Convide por código ou link',detail:'Crie um desafio na página inicial, escolha a competição e a formação e envie o código para outra pessoa. Sem conta.'},
  {icon:'ball',title:'O mesmo primeiro sorteio',detail:'Os dois começam com o mesmo elenco sorteado e três skips. As escolhas de jogadores e os skips podem levar a caminhos diferentes.'},
  {icon:'shield',title:'Desafio salvo no navegador',detail:'O código acompanha seu draft e o resultado. Elencos e regras precisam estar na mesma versão para começar ou continuar as escolhas do desafio.'},
 ]},
 {version:'0.7',date:'01/11/2026',title:'Uma simulação mais equilibrada',changes:[
  {icon:'ball',title:'Favoritismo sem saltos',detail:'A vantagem cresce gradualmente com a força dos times, tanto para você quanto para o adversário. Diferenças grandes de OVR não inflam mais os placares como antes.'},
  {icon:'players',title:'A composição do time importa',detail:'Meio-campo, formação e entrosamento entre jogadores do mesmo clube ou época influenciam a partida. Atuar fora da posição principal traz um pequeno desconto na força efetiva, sem mudar o OVR da ficha.'},
  {icon:'shield',title:'Os acontecimentos mudam o jogo',detail:'Expulsões reduzem a força para o restante da partida. Substituições recuperam um pouco do ritmo, e quem está perdendo pressiona mais no fim.'},
  {icon:'clock',title:'Mando, desgaste e acréscimos',detail:'Jogar em casa dá uma pequena vantagem nos clubes. A Copa do Mundo continua neutra, os acréscimos entram na simulação e a prorrogação considera o desgaste.'},
  {icon:'field',title:'Suas campanhas continuam',detail:'O novo motor vale para campanhas novas. Campanhas salvas mantêm o modelo anterior, os resultados e o andamento. Nenhum OVR ou elenco foi alterado nesta atualização.'},
 ]},
 {version:'0.6',date:'31/10/2026',title:'O caminho até o campeão',changes:[
  {icon:'bracket',title:'Novo chaveamento do mata-mata',detail:'Cartões compactos com escudos e placares, eliminados riscados, caminho do vencedor em azul e campeão no centro. Janela de cada confronto com ida, volta e épocas dos times.'},
  {icon:'field',title:'A chave inteira no celular',detail:'Deslize pelos confrontos ou toque na fase para acompanhar o mata-mata da Champions e da Copa do Mundo até a final.'},
  {icon:'calendar',title:'Grupos mais legíveis',detail:'Seleção de grupos renovada, classificados destacados e tabela com escudos e pontos maiores. No celular, resumo sem rolagem lateral e botão para todas as estatísticas.'},
  {icon:'bracket',title:'Copa do Brasil no mesmo visual',detail:'Mata-mata conectado, campeão no centro e detalhes dos jogos com as épocas. A chave respeita o sorteio das quartas e classificações diretas.'},
 ]},
 {version:'0.5',date:'31/10/2026',title:'Mais leve e mais organizado',changes:[
  {icon:'clock',title:'Relógio contando os acréscimos',detail:'O tempo segue após 90 e 120 minutos, mantendo a indicação de acréscimos ao lado.'},
  {icon:'field',title:'Placar mais claro',detail:'Equipes identificadas como Casa e Fora e gols de pênalti marcados com (Pen). Avisos de falta e escanteio removidos do campinho.'},
  {icon:'players',title:'Elencos revisados',detail:'16 ajustes de OVR enviados pelo criador, aplicados às épocas indicadas.'},
  {icon:'shield',title:'Pequenos detalhes, melhor leitura',detail:'Novos ícones de conquistas, escudo MT refinado, botões com apito e animação e resumo do time mais compacto.'},
  {icon:'ball',title:'Carregamento mais leve',detail:'Imagens otimizadas, fontes locais e elencos da Copa carregados ao escolher o modo. Melhorias na organização e publicação do jogo.'},
 ]},
 {version:'0.4',date:'30/10/2026',title:'Cartões entram em jogo',changes:[
  {icon:'shield',title:'Amarelos e vermelhos',detail:'Cartões ligados às faltas. Expulsões são raras, aparecem no placar e retiram o jogador do campinho.'},
  {icon:'ball',title:'Pênaltis identificados',detail:'Faltas na área originam cobranças de pênalti. Os gols recebem a indicação (pen) junto ao minuto.'},
 ]},
 {version:'0.3',date:'30/10/2026',title:'Novas formas de marcar',changes:[
  {icon:'ball',title:'Bola parada vale gol',detail:'Gols de falta, gols olímpicos e cabeçadas após faltas ou escanteios, com a jogada no campo.'},
  {icon:'clock',title:'Ritmo contínuo',detail:'Bola e jogadores seguem em movimento durante as cobranças, na velocidade escolhida.'},
 ]},
 {version:'0.2',date:'30/10/2026',title:'Bola parada no campinho',changes:[
  {icon:'field',title:'Faltas e escanteios',detail:'Cobranças com barreira, cruzamentos e posicionamento dos jogadores, várias vezes por partida.'},
  {icon:'players',title:'Cada lance tem seu time',detail:'O aviso no campo identifica a cobrança, a equipe e o minuto.'},
 ]},
 {version:'0.1',date:'29/10/2026',title:'O início do beta',changes:[
  {icon:'field',title:'Três competições',detail:'Copa do Mundo, Copa do Brasil e Champions League, com elencos históricos e oito formações.'},
  {icon:'players',title:'Monte e acompanhe seu time',detail:'Draft com três skips, simulação de partidas e conquistas salvas no navegador.'},
  {icon:'ball',title:'Gols e campo organizados',detail:'Autores dos gols separados por equipe e campo estável durante a partida e o sorteio.'},
  {icon:'shield',title:'Escudos e página inicial',detail:'Escudos mais claros e fotos dos jogadores com enquadramento ajustado para PC e celular.'},
  {icon:'clock',title:'Pênaltis e prorrogação',detail:'Cobranças automáticas, uma por vez, e relógio até 120 minutos com acréscimos ao lado.'},
 ]},
].map(release=>Object.freeze({...release,changes:Object.freeze(release.changes.map(Object.freeze))})));

export const GAME_RELEASE=Object.freeze({
 stage:'Beta',version:RELEASE_HISTORY[0].version,
 feedbackUrl:'https://github.com/Indraa-x/ScoreFut/issues/new/choose',
 description:'Acompanhe a evolução do ScoreFut.',changes:RELEASE_HISTORY[0].changes,
});
