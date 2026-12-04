<p align="center"><a href="https://indraa-x.github.io/ScoreFut/#career"><img src="docs/assets/manager-cover.svg" width="100%" alt="ScoreFut. Modo Manager com seis ligas e quatro copas continentais. Abrir carreira."></a></p>

<p align="center"><strong><a href="https://indraa-x.github.io/ScoreFut/#career">Iniciar carreira ↗</a>　 ·　 <a href="https://indraa-x.github.io/ScoreFut/">Jogar o simulador ↗</a></strong></p>

# ScoreFut

Escolha quem veste a 9, negocie a saída de um titular e acompanhe rodada a rodada a briga por uma vaga continental. O **ScoreFut** tem dois jeitos de jogar no navegador. No **Manager**, você comanda o mesmo clube por várias temporadas. No **simulador**, monta um onze com jogadores de diferentes épocas e disputa uma copa.

**Celular e computador · Até três carreiras salvas no navegador · Sem cadastro**

## Uma temporada no comando

| No calendário | No vestiário | No mercado |
| --- | --- | --- |
| Avance dia a dia. Escudos e placares mostram quem vem pela frente e como terminou cada jogo. | Arraste os jogadores no campo, ajuste a formação e escolha entre quatro estilos de jogo. | Coloque um jogador à venda, compare propostas de clubes e decida qual aceitar. |
| **Na classificação** acompanhe pontos, artilheiros e vagas nas copas. | **Em Meu clube** treine jovens, recupere lesionados e acompanhe a evolução do overall. | **Nas negociações** o valor do jogador acompanha a evolução ou a queda do overall. |

## O caminho até a taça

<p align="center">
  <img src="assets/competitions/champions-trophy.png" height="84" alt="Champions League">&nbsp;
  <img src="assets/competitions/europa-league-trophy.png" height="84" alt="Europa League">&nbsp;
  <img src="assets/competitions/libertadores-trophy.png" height="84" alt="Libertadores">&nbsp;
  <img src="assets/competitions/sudamericana-trophy.png" height="84" alt="Sul-Americana">
</p>

As copas entram no calendário durante a temporada. Sua posição final na liga define qual competição você disputa na edição seguinte.

| Ligas da carreira | Temporada inicial | Vagas continentais no ScoreFut |
| --- | --- | --- |
| **Bundesliga · Premier League · LaLiga · Serie A** | 26/27 | **1º–4º** Champions League · **5º–7º** Europa League |
| **Brasileirão** | 2026 | **1º–5º** Libertadores · **6º–11º** Sul-Americana |
| **Campeonato Argentino** | 2026 | **1º–8º** Libertadores · **9º–14º** Sul-Americana |

O título também vale vaga. Ganhar a **Champions** ou a **Europa League** garante a próxima Champions. Ganhar a **Libertadores** ou a **Sul-Americana** garante a próxima Libertadores. O terceiro colocado de cada grupo da Libertadores ainda disputa os playoffs da Sul-Americana naquela temporada.

<details>
<summary><strong>Ver a festa dos campeões das seis ligas</strong></summary>

Cada conquista leva as cores do clube, a taça da liga e o artilheiro da campanha.

![Seis telas de campeão do modo Manager, com troféu, clube, temporada e retrato do artilheiro](docs/assets/campeoes-da-carreira.jpg)

</details>

## Craques de outras gerações

**43 clubes · 32 seleções · 370 elencos históricos · 8 formações**

Sorteie uma equipe e uma época, escolha um jogador e forme seus onze. São **três skips** compartilhados entre os sorteios de equipe e época.

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <img src="assets/competitions/world-cup-trophy.png" height="90" alt="Troféu da Copa do Mundo">
      <h3>Copa do Mundo</h3>
      <p><strong>32 seleções</strong><br>Até cinco épocas por seleção</p>
      <p>Oito grupos e mata-mata a partir das oitavas. Jogos únicos até a final.</p>
    </td>
    <td width="33%" align="center" valign="top">
      <img src="assets/competitions/brazil-cup-trophy.png" height="90" alt="Troféu da Copa do Brasil">
      <h3>Copa do Brasil</h3>
      <p><strong>15 clubes brasileiros</strong><br>75 elencos históricos</p>
      <p>Ida e volta das oitavas à semifinal. A taça se decide em final única.</p>
    </td>
    <td width="33%" align="center" valign="top">
      <img src="assets/competitions/champions-trophy.png" height="90" alt="Troféu da Champions League">
      <h3>Champions League</h3>
      <p><strong>28 clubes europeus</strong><br>140 elencos históricos</p>
      <p>Grupos, oitavas e mata-mata de ida e volta. Final em jogo único.</p>
    </td>
  </tr>
</table>

### A resenha também entra em campo

Reúna **dois ou quatro jogadores no mesmo aparelho**, monte os times em sequência e dispute o **Desafio com amigos**. A chave tem ida e volta, com agregado, prorrogação e pênaltis para decidir quem avança. [Veja as regras](docs/CHALLENGES.md).

## O jogo em movimento

- **Campo animado** com os dois times, bola, gols e incidentes.
- **Ritmo normal ou rápido**, com opção de simular até o fim.
- **Pênaltis cobrança por cobrança** nas decisões.
- **Suspensão por vermelho** cumprida no próximo jogo da competição.
- **Conquistas e estatísticas** salvas no navegador, com resultado para baixar em PNG nos modos de copa.

A escalação, os OVRs e o estilo de jogo influenciam a simulação. Os resultados e o progresso da campanha são registrados no navegador utilizado.

## Rode localmente

Você precisa de uma versão atual do **Node.js**.

```bash
git clone https://github.com/Indraa-x/ScoreFut.git
cd ScoreFut
npm run dev
```

Abra **[http://127.0.0.1:4173](http://127.0.0.1:4173)**. O servidor usa os módulos do próprio Node.js e pode ser iniciado diretamente após clonar o projeto. Encerre com `Ctrl+C`.

<details>
<summary><strong>Desenvolvimento e estrutura</strong></summary>

<br>

O ScoreFut usa **HTML, CSS e JavaScript com módulos nativos**.

| Comando | Função |
| --- | --- |
| `npm run dev` | Servidor local |
| `npm run check` | Validação de sintaxe e dados |
| `npm test` | Testes das regras, elencos e simulação |
| `npm run prepare:site` | Preparação dos arquivos estáticos em `dist/` |

O GitHub Actions executa os testes, valida o projeto, prepara `dist/` e publica no GitHub Pages.

```text
assets/     Escudos, retratos, troféus e áudio
data/       Ligas, jogadores, épocas e referências
js/         Carreira, mercado, draft e simulação
css/        Interface, temas e animações
tests/      Verificação das regras e dos dados
scripts/    Servidor, validações e preparação do site
docs/       Documentação do projeto
```

</details>

<details>
<summary><strong>Elencos, notas e créditos</strong></summary>

<br>

Os OVRs combinam registros FIFA/FC, estimativas identificadas e ajustes do criador. Os valores de mercado e os preços de compra usados pelo jogo têm referências e regras próprias. Consulte as fontes para acompanhar a origem dos dados.

- [Elencos atuais e referências da carreira](data/career-2026/SOURCES.md)
- [Critérios e fontes dos OVRs](data/RATING-SOURCES.md)
- [As cinco épocas de cada clube](data/FIVE-ERAS.md)
- [Seleções e épocas da Copa do Mundo](data/WORLD-CUP-SOURCES.md)
- [Créditos e licenças dos materiais de terceiros](CREDITS.md)

</details>

## Faça parte do próximo capítulo

Encontrou algo para melhorar? Abra um **[relato de bug](https://github.com/Indraa-x/ScoreFut/issues/new?template=bug.yml)** ou mande uma **[sugestão](https://github.com/Indraa-x/ScoreFut/issues/new?template=feature.yml)**. Para contribuir com código e elencos, consulte o [guia de contribuição](CONTRIBUTING.md).

[Atualizações](CHANGELOG.md) &nbsp; · &nbsp; [Documentação técnica](docs/TECHNICAL.md) &nbsp; · &nbsp; [Licença MIT](LICENSE)

---

<p align="center">
  <img src="assets/scorefut-mark.svg" width="36" alt=""><br>
  <strong>ScoreFut · Criado por <a href="https://github.com/Indraa-x">Indraa</a></strong><br>
  <sub>Projeto independente, sem vínculo com clubes, ligas ou jogadores.<br>Código sob MIT · © 2026 Indraa · Materiais de terceiros conforme os créditos.</sub>
</p>
