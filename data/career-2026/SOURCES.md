# Carreira · temporadas 2026 e 2026/27

Os OVRs europeus usam as notas base de lançamento do EA FC 27, publicadas na [base da EA](https://www.ea.com/games/ea-sports-fc/ratings). Os vínculos com os clubes correspondem ao recorte da base da EA. Os participantes foram conferidos com as páginas da [Bundesliga](https://www.bundesliga.com/en/bundesliga/clubs), da [Premier League](https://www.premierleague.com/en/news/4673099/the-202627-premier-league-season-officially-starts), da [LaLiga](https://www.laliga.com/en-US/laliga-easports/clubs) e da [Lega Serie A](https://en.legaseriea.it/serie-a/standings). Os nomes e escudos dos clubes licenciados com outro nome no FC 27 correspondem aos clubes reais.

O Brasileirão segue a [edição 2026 da CBF](https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026). Os elencos iniciais são recortes de 28 jogadores reais por clube, cruzando as listas da CBF com [elencos e estatísticas da Série A na ESPN](https://www.espn.com.br/futebol/classificacao/_/liga/bra.1). Os atletas de [Bahia](https://www.ea.com/pt-br/games/ea-sports-fc/ratings/leagues-ratings/liga-do-brasil/2267) e [Botafogo](https://www.ea.com/games/ea-sports-fc/ratings?team=517) com correspondência identificada mantêm o OVR oficial. Para os demais, o ScoreFut usa estimativas. Na revisão de 14/11/2026, a nota de referência passou a considerar a frequência como titular, as entradas como reserva, gols e assistências no recorte de 2026. A revisão editorial também calibrou jogadores estabelecidos e destaques, com apoio da [artilharia da CBF](https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a) e do histórico recente disponível no jogo. Se a fonte informa apenas o setor em campo, o jogo permite as funções daquele setor.

A folha de escudos do Brasileirão reúne os PNGs transparentes já usados no ScoreFut, incluindo o Corinthians, e os escudos da ESPN para os demais clubes. Os escudos europeus e os ícones das ligas europeias vêm da ESPN, com o ícone da Serie A Enilive fornecido pela Lega Serie A. As origens estão em [crest-sources.json](crest-sources.json). A marca do Brasileirão reaproveita a imagem já usada no ScoreFut.

## França, Países Baixos, Portugal e Uruguai

A expansão reúne os 70 clubes da [Ligue 1](https://ligue1.com/en/articles/l1_article_5292-), da [Eredivisie](https://eredivisie.nl/competitie/clubs/), da [Liga Portugal](https://www.ligaportugal.pt/competicao/911/liga-portugal-betclic/20262027/calendario) e da [Primeira Divisão uruguaia](https://www.auf.org.uy/historico-temporadas/3/13/). A ESPN fornece as listas de atletas e os escudos por competição. Os elencos correspondem à consulta de 4 de dezembro de 2026.

| Liga | Clubes | Inscrições nos elencos consultados |
| --- | ---: | ---: |
| [Ligue 1](https://www.espn.com/soccer/standings/_/league/fra.1/season/2026) | 18 | 536 |
| [Eredivisie](https://www.espn.com/soccer/standings/_/league/ned.1/season/2026) | 18 | 550 |
| [Liga Portugal](https://www.espn.com/soccer/standings/_/league/por.1/season/2026) | 18 | 560 |
| [Campeonato Uruguaio](https://www.espn.com/soccer/standings/_/league/uru.1/season/2026) | 16 | 536 |

O ScoreFut usa a nota e a posição base do [EA FC 27](https://www.ea.com/games/ea-sports-fc/ratings) quando o nome e a data de nascimento coincidem. Os demais atletas recebem OVR estimado a partir da participação, das titularidades e dos gols e assistências registrados na ESPN. Os preços sem avaliação publicada usam o cálculo interno do mercado.

As quatro ligas seguem o calendário simulado de ida e volta da carreira. O Uruguai usa o ano civil e uma tabela única de 30 rodadas no jogo. As vagas das competições continentais continuam seguindo as ligas de origem já integradas ao sistema.

## Retratos dos jogadores

Os retratos do Brasileirão usam os arquivos publicados nos [plantéis e perfis do Transfermarkt](https://www.transfermarkt.com.br/campeonato-brasileiro-serie-a/startseite/wettbewerb/BRA1), consultados em 14/11/2026, com apoio do [recorte público dos dados](https://github.com/dcaribou/transfermarkt-datasets). O catálogo usa o ID do perfil, cruzado com a identidade do atleta e, para homônimos, com o número da camisa no elenco cadastrado. [Exemplo: perfil de Neymar](https://www.transfermarkt.com.br/neymar/profil/spieler/68290). As imagens são carregadas do CDN do Transfermarkt.

Nas ligas europeias e para os jogadores do Bahia identificados na base oficial, o jogo usa o retrato recortado do card do EA SPORTS FC 27, publicado pelo componente oficial [ut-item.js](https://ratings-images-prod.pulse.ea.com/FC27/components/js/ut-item.js). A origem correta é `FC27/components/players/p{eaId}.webp`; os campos antigos `avatarUrl` da página ainda apontam para o CDN FC25 e não são usados para esses jogadores. A conferência de 18/11/2026 validou 2.269 retratos europeus e 19 do Bahia. Os 17 europeus sem retrato disponível na EA usam a identificação padrão, sem foto de outra fonte. Os demais clubes do Brasileirão mantêm seus retratos atuais. A metodologia e as exceções estão em [ea-portrait-sources.json](ea-portrait-sources.json).

## Valores de mercado

Em 14/11/2026, os 2.847 jogadores do catálogo foram cruzados com as páginas de elenco dos 98 clubes no Transfermarkt. A revisão também consultou perfis individuais para buscar preços de atletas fora desses elencos. O catálogo usa o último valor confirmado para a identidade do jogador, com a avaliação anterior quando a consulta atual não pôde ser confirmada. Onde nenhuma avaliação pôde ser vinculada com segurança, a oferta continua sem preço.

Os valores em euros vêm da última avaliação disponível no recorte público de dados do Transfermarkt. Para jogadores com dados ausentes ou desatualizados nesse recorte, o catálogo também usa tabelas verificadas diretamente nas páginas de clubes e competições do Transfermarkt. A base registra o valor em euros, a fonte e a data da avaliação quando disponível. Os vínculos com os clubes seguem os elencos do ScoreFut. [Transfermarkt](https://www.transfermarkt.com.br/) · [Recorte público dos dados](https://github.com/dcaribou/transfermarkt-datasets)

Neymar está no Santos na edição 2026. Seu OVR é uma estimativa do ScoreFut. [Anúncio do Santos](https://www.santosfc.com.br/santos-fc-e-neymar-jr-renovam-contrato-ate-o-fim-de-2026/) · [Perfil no Transfermarkt](https://www.transfermarkt.com.br/neymar/profil/spieler/68290)

Os preços de compra em euros partem das avaliações do Transfermarkt e incluem um acréscimo progressivo com teto de € 550 milhões. O OVR também pesa no preço de compra, sobretudo para jogadores de alto nível com avaliação de mercado mais baixa. A venda usa a avaliação de mercado em euros. As transações são arredondadas ao milhar. Ofertas sem avaliação confirmada ficam indisponíveis. [Metodologia do Transfermarkt](https://www.transfermarkt.com.br/navigation/mwdefinition)

## Desenvolvimento individual

O desenvolvimento da Carreira é um modelo editorial do ScoreFut, independente dos potenciais oficiais da EA. OVRs iniciais não são alterados no catálogo: ganhos ficam no elenco da campanha. Participações e gols em partidas confirmadas da liga e da Champions rendem experiência; os treinos individuais têm custo em euros e limite de uma sessão por jogador entre partidas. O potencial inicial usa o OVR e a faixa etária e pode ser ampliado pelo treino até 99. A idade exibida considera o ano da temporada e o ano de nascimento encontrado no recorte de notas da EA ou, para correspondências únicas de nome, no conjunto público de dados do Transfermarkt. Jogadores sem correspondência aparecem sem idade cadastrada. Lesões usam a semente da campanha, duram de uma a três partidas e só são sorteadas quando existe substituição compatível; a recuperação individual reduz esse prazo.
