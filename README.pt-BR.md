[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | **Português (Brasil)** | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: gráficos gratuitos e de código aberto no navegador, que seu agente de IA pode ler e nos quais pode desenhar" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>Abrir o app</b></a> ·
  <a href="#use-com-seu-agente-de-ia">Conectar seu agente</a> ·
  <a href="#scripts">Documentação de scripts</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">Releases</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> Tradução resumida. O [README em inglês](README.md) é a versão completa e de referência; as seções de referência detalhada não estão incluídas aqui.

**Kandle** é um app de gráficos gratuito e de código aberto para cripto, ações e forex que roda no navegador. Você não precisa de conta, e o Kandle não tem servidor próprio: os dados de mercado vão de cada provedor direto para o seu navegador, e seus gráficos, scripts e chaves de API ficam no armazenamento local. Ele também inclui um servidor MCP, para que Claude Code, Codex, Cursor ou Gemini CLI possam ler o gráfico, desenhar níveis, adicionar indicadores e executar scripts enquanto você acompanha.

<p align="center">
  <img src="docs/demo.gif" alt="Um agente lê BTC/USDT, marca uma resistência e uma zona de suporte, adiciona o RSI e executa um script de cruzamento de EMAs" width="900">
</p>

<p align="center"><sub>Um agente conectado por MCP marca uma resistência e uma zona de suporte, adiciona o RSI e executa um script de cruzamento de EMAs.</sub></p>

## O que há de diferente

- **Gratuito, sem cadastro, no seu navegador.** Não há conta nem servidor nosso. Gráficos, scripts e chaves ficam no armazenamento local.
- **Dados de corretoras ao vivo, sem chave.** Binance, Coinbase, Bybit, OKX e Kraken transmitem direto para o seu navegador.
- **Seu agente de IA pode desenhar no seu gráfico.** O `kandle-mcp` tem 28 ferramentas: ler candles e indicadores, desenhar níveis e retrações de Fibonacci, criar alertas, executar scripts, tirar capturas de tela. Você acompanha tudo acontecendo.
- **Scripts com funções `ta.*`.** Escreva indicadores e estratégias em Kandle Script (`ta.sma`, `ta.ema`, `ta.rsi`, `ta.crossover` e mais) no editor abaixo do gráfico.
- **Backtests que você repete sem navegador.** `pnpm backtest` executa uma estratégia sobre um arquivo CSV e grava `trades.csv` e `summary.json`. Veja [examples/backtest](examples/backtest).
- **Links de gráfico que você pode escrever à mão.** `?symbol=ETHUSDT&tf=4h&ind=RSI` abre um gráfico, então uma pessoa ou um assistente de chat pode montar um link sem o app. Veja [Write a link by hand](README.md#write-a-link-by-hand) no README em inglês.
- **Compare símbolos e guarde anotações.** Desenhe até 5 outros mercados sobre o gráfico em escala percentual e mantenha uma nota por símbolo abaixo da watchlist.

## Primeiros passos

Abra **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**. Não há nada para instalar, e os dados de cripto ao vivo de cinco corretoras funcionam sem chave. Digite qualquer letra para buscar um símbolo, pressione `/` para os indicadores e `Alt+S` para o editor de scripts.

Para rodar sua própria cópia, veja [Executar localmente](#executar-localmente).

## Use com seu agente de IA

O Kandle inclui um servidor MCP, o `kandle-mcp`. Seu agente o inicia, e a aba do Kandle no navegador se conecta a ele por um WebSocket em `127.0.0.1`. Você precisa do Node.js 22.12 ou mais recente.

Para o Claude Code:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

Os outros agentes estão abaixo. Depois, peça algo como "marque a última máxima e mínima de swing no BTC e desenhe uma retração de Fibonacci entre elas".

### Configuração

1. Adicione o servidor ao seu agente (o comando acima ou um dos trechos abaixo).
2. Peça ao agente o código de pareamento do Kandle. Ele chama `get_bridge_status` e mostra um código como `K7QD-9MXR-2HPA`.
3. No Kandle, clique em **Agent** na barra superior, cole o código e ative **Agent bridge**. O ponto no botão fica verde quando o agente está conectado.

O código fica salvo no navegador e em `~/.kandle/bridge-token`, então você só pareia uma vez. Isso funciona com o [app hospedado](https://kernel-hunter.github.io/kandle/) e com uma cópia que você mesmo executa. Com o app hospedado, o navegador pode perguntar se a página pode acessar dispositivos da sua rede local; permita, para que a página consiga falar com o `kandle-mcp` em `127.0.0.1`.

**Claude Desktop**

Baixe o [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) e abra-o para instalar o servidor.

**Codex**

Em `~/.codex/config.toml`:

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor e Gemini CLI**

Em `~/.cursor/mcp.json` (ou `.cursor/mcp.json` em um projeto) para o Cursor, e em `~/.gemini/settings.json` para o Gemini CLI:

```json
{
  "mcpServers": {
    "kandle": {
      "command": "npx",
      "args": ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
    }
  }
}
```

O Kandle está listado no [MCP Registry](https://registry.modelcontextprotocol.io/) como `io.github.Kernel-Hunter/kandle`, então clientes que navegam pelo registro podem encontrá-lo.

O `npx` executa o `kandle-mcp` a partir de uma release do GitHub. Quando uma nova versão do Kandle for lançada, altere a versão na URL; `get_bridge_status` avisa o seu agente quando o app é mais novo que o servidor.

Para executá-lo a partir de um clone, use `pnpm install && pnpm build` e aponte seu agente para `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`.

As 28 ferramentas estão listadas no [README em inglês](README.md#use-it-with-your-ai-agent).

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) é uma skill de agente com fluxos de análise de gráficos: suporte e resistência, tendência, confluência de indicadores e anotação de um gráfico com uma explicação. Copie-a para a pasta de skills do seu agente (no Claude Code, `~/.claude/skills/kandle/`).

### Modelo de segurança

A bridge fica desligada até você ativá-la, escuta apenas em `127.0.0.1` e exige o código de pareamento em toda conexão.

- A bridge escuta apenas em `127.0.0.1`. Nada fica acessível a partir de outras máquinas.
- O app se conecta ao servidor, e não o contrário, e só depois que você ativa **Agent bridge**. Ela vem desligada por padrão e você pode desligá-la a qualquer momento.
- Toda conexão precisa enviar o código de pareamento primeiro. O código tem cerca de 59 bits de aleatoriedade, é comparado em tempo constante, e o servidor deixa de aceitar códigos por um minuto depois de 5 erros.
- O servidor rejeita conexões WebSocket de páginas web que não sejam servidas de `localhost`, `127.0.0.1` ou `[::1]`, então um site que você visita não consegue se conectar nem que adivinhe a porta. O app hospedado em `https://kernel-hunter.github.io` também é permitido. Adicione outras origens, como a sua própria cópia hospedada, com `KANDLE_ALLOWED_ORIGINS`.
- O servidor rejeita requisições cujo cabeçalho `Host` não seja um endereço de loopback, o que bloqueia DNS rebinding.
- Programas executados com o seu usuário no mesmo computador podem ler `~/.kandle/bridge-token`. Esse é o mesmo nível de confiança do próprio agente.

Há mais detalhes em [Security model](README.md#security-model), no README em inglês.

Peça níveis e o agente os desenha no seu gráfico: aqui, a máxima de 120 barras e uma retração de Fibonacci a partir dela até a mínima de 120 barras.

<img src="docs/screenshot-agent.png" alt="Um agente marcou o BTC/USDT com a máxima e a mínima de 120 barras, uma retração de Fibonacci e uma nota" width="900">

## Recursos

- Candles de cripto ao vivo da Binance, Coinbase, Bybit, OKX e Kraken, a partir de dados de mercado públicos, sem chave. O histórico carrega por REST e as atualizações chegam por websockets.
- Ações, ETFs e forex dos EUA e globais pela Twelve Data, Alpaca ou Polygon, com sua própria chave de API gratuita. Veja [Fontes de dados](#fontes-de-dados).
- Seus próprios dados OHLCV de um arquivo CSV, mantidos no seu navegador. Veja [Importação de CSV](#importação-de-csv).
- Timeframes: 1m, 5m, 15m, 1H, 4H, 1D, 1W. Role para a esquerda para carregar histórico mais antigo.
- Tipos de gráfico: candles, candles vazados, barras (OHLC), linha, área e Heikin Ashi, com escala de preço normal, logarítmica ou percentual. Cada gráfico de um layout mantém a sua. O Heikin Ashi só muda a forma de desenhar as barras: indicadores, scripts, backtests, alertas e as ferramentas do agente continuam usando os preços reais, e a legenda mostra os valores do Heikin Ashi em uma linha própria.
- 36 indicadores, com quantos você quiser no gráfico: MA, EMA, SMA, WMA, HMA, Bollinger Bands, Donchian Channel, VWAP, Supertrend, Parabolic SAR, Ichimoku Cloud, Volume Profile, Volume, MACD, RSI, Stochastic RSI, KDJ, ATR, OBV, CCI, DMI/ADX, Williams %R, ROC, Momentum, TRIX, Awesome Oscillator e outros. Todos os parâmetros podem ser editados.
- Ichimoku Cloud com a nuvem desenhada à frente do último candle, e um perfil de volume das barras na tela que marca o ponto de controle e a área de valor. O perfil se atualiza ao rolar e dar zoom.
- Ferramentas de desenho: linha de tendência, raio, linha estendida, linha e raio horizontais, linha vertical, canal paralelo, retângulo, retração de Fibonacci, faixa de preço, notas de texto e rótulos de preço. Selecione um desenho para movê-lo ou excluí-lo. Um ímã opcional encaixa os pontos nos preços dos candles.
- Temas escuro e claro.
- Atalhos de teclado para a maioria das ações. Pressione `?` no app para ver todos.
- Exporte o gráfico como imagem PNG.
- Um aviso único pede uma estrela no GitHub depois de uso real (na sua terceira visita, ou após cerca de um minuto de uso ativo). Ele nunca aparece no primeiro carregamento, durante um desenho ou replay, nem sobre uma caixa de diálogo, fica visível por cerca de nove segundos e oferece Remind me later. Se você escolher isso, ou o ignorar, ele volta uma vez, depois de três visitas ou três dias, o que vier primeiro. Not now, Esc, o botão de estrela ou um segundo tempo esgotado o encerram de vez. Um discreto link Star on GitHub permanece na caixa de atalhos de teclado (pressione ?). O botão abre o repositório em uma nova aba, e a contagem de estrelas vem da API pública do GitHub. Sem rastreamento, sem scripts de terceiros.
- Faça backup de tudo o que você configurou (layout, indicadores, scripts, desenhos, alertas, notas, watchlist) em um arquivo JSON e restaure neste ou em outro navegador, na caixa **Data**. Chaves de API e arquivos CSV importados ficam de fora.
- Compartilhe um gráfico como link: símbolo, timeframe, tipo de gráfico, indicadores e desenhos, mais scripts e o layout com vários gráficos, se você quiser. O link carrega o próprio gráfico. Veja [Share a chart](README.md#share-a-chart). O mesmo popover oferece um iframe que mostra o gráfico em um blog ou página de documentação; veja [Embed a chart](README.md#embed-a-chart).
- Scripts: escreva seus próprios indicadores em Kandle Script, com um editor abaixo do gráfico e 16 scripts de exemplo. Os scripts podem ler outros timeframes e outros símbolos com `request.security`.
- Backtests de estratégias: escreva um script de estratégia, veja suas operações no gráfico e obtenha lucro líquido, drawdown, taxa de acerto, uma curva de capital e a lista de operações.
- Alertas em níveis de preço, linhas desenhadas e valores de indicadores, com notificações do navegador.
- Bar replay para avançar pelo histórico um candle por vez.
- 1, 2 ou 4 gráficos na tela, cada um com seu próprio símbolo, timeframe e indicadores.
- Uma watchlist ao lado dos gráficos, com preços ao vivo e variação em 24 horas para cripto, e a variação desde o fechamento anterior para ações e forex. Clique em um símbolo para abri-lo.
- Um servidor MCP para que agentes de IA leiam o gráfico, desenhem nele, criem alertas e tirem capturas de tela.

Ichimoku e perfil de volume. O perfil de volume cobre as barras na tela e se atualiza ao rolar e dar zoom.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT em 4H com a Ichimoku Cloud e um perfil de volume das barras visíveis" width="900">

## Fontes de dados

Clique em **Data** na barra superior para ver todas as fontes, adicionar chaves e testá-las. Na busca de símbolos, escolha a fonte acima dos resultados.

| Fonte | Mercados | Chave necessária | Atualizações |
| --- | --- | --- | --- |
| Binance | Cripto | Não | Ao vivo |
| Coinbase | Cripto | Não | Ao vivo |
| Bybit | Cripto | Não | Ao vivo |
| OKX | Cripto | Não | Ao vivo |
| Kraken | Cripto | Não | Ao vivo. O histórico é limitado às últimas 720 barras por timeframe. |
| Twelve Data | Ações, ETFs, forex, cripto | Chave gratuita | Ao vivo para os símbolos que o seu plano transmite; do contrário, atualizado a cada minuto |
| Alpaca | Ações e ETFs dos EUA | ID e segredo de chave gratuitos | Ao vivo pelo feed IEX (o volume cobre apenas negociações da IEX) |
| Polygon | Ações, ETFs, forex, cripto, índices | Chave gratuita | Fim do dia no plano gratuito, marcado como Delayed |
| CSV | Seus próprios dados | Não | Nunca. Veja [Importação de CSV](#importação-de-csv) |

Como as chaves são tratadas:

- As chaves ficam neste navegador. Elas são salvas no armazenamento local em `kandle:apikey:<source>` e nunca são enviadas a lugar nenhum além da API do próprio provedor. O Kandle não tem servidor.
- As chaves vão em cabeçalhos de requisição onde o provedor permite. O websocket da Twelve Data só aceita a chave na URL, que vai somente para a Twelve Data.
- **Remove key** na caixa Data a exclui do navegador.

Os dados de mercado vêm direto da API pública oficial de cada provedor, no seu navegador. O Kandle não os armazena nem os redistribui, e valem os termos de cada provedor.

## Scripts

O Kandle Script permite escrever seus próprios indicadores e fazer backtest de estratégias. Ele é compatível com a linguagem de script que a maioria dos usuários de gráficos já conhece, então muitos scripts de indicadores existentes rodam com poucas alterações ou nenhuma.

Clique em **Scripts** (ou pressione `Alt+S`) para abrir o editor abaixo do gráfico. Escreva um script ou escolha um em **Examples**, e pressione `Ctrl+Enter` (`Cmd+Enter` no Mac) para adicioná-lo ao gráfico. Os erros são sublinhados enquanto você digita, com linha, coluna e mensagem abaixo do editor. Escolha um script na lista no canto superior esquerdo do editor para alterá-lo depois.

```
//@version=5
indicator("EMA cross", overlay = true)
fastLen = input.int(9, "Fast", minval = 1)
slowLen = input.int(21, "Slow", minval = 1)

fast = ta.ema(close, fastLen)
slow = ta.ema(close, slowLen)

plot(fast, "Fast", color.orange, 2)
plot(slow, "Slow", color.blue, 2)
plotshape(ta.crossover(fast, slow), "Up", shape.triangleup, location.belowbar, color.green)
```

Scripts com `overlay = true` desenham no gráfico de preços; os demais ganham um painel próprio. Os inputs aparecem na caixa **Indicators**, onde você pode alterá-los sem mexer no código. Os scripts e os valores dos inputs são salvos com o seu layout.

### Estratégias e backtesting

Declare um script com `strategy()` em vez de `indicator()` e ele vira um backtest. As ordens feitas com `strategy.entry`, `strategy.exit` e `strategy.close` são executadas por um emulador de corretora sobre as barras carregadas no gráfico. A aba **Strategy** abaixo do gráfico tem duas visões:

- **Overview**: lucro líquido, operações fechadas, percentual de acerto, profit factor, drawdown máximo, operação média, índice de Sharpe e buy and hold, além da curva de capital.
- **List of trades**: todas as operações com direção, sinais de entrada e saída, horário, preço, quantidade e lucro.

```
//@version=5
strategy("EMA cross", overlay = true, initial_capital = 10000,
     default_qty_type = strategy.percent_of_equity, default_qty_value = 100,
     commission_type = strategy.commission.percent, commission_value = 0.05)
fast = ta.ema(close, input.int(12, "Fast"))
slow = ta.ema(close, input.int(26, "Slow"))

if ta.crossover(fast, slow)
    strategy.entry("Long", strategy.long)
    // Stop 3% below and target 6% above the signal bar's close.
    strategy.exit("Exit", "Long", stop = close * 0.97, limit = close * 1.06)
if ta.crossunder(fast, slow)
    strategy.close("Long")

plot(fast, "Fast", color.orange)
plot(slow, "Slow", color.blue)
```

Os valores na chamada `strategy()` são os padrões do script. Para testar outros sem editar o código, abra a caixa **Indicators**: uma estratégia tem um grupo **Backtest settings** abaixo dos seus inputs, com capital inicial, tamanho da ordem e seu tipo, comissão e seu tipo, slippage em ticks, pyramiding e execução de ordens a mercado no fechamento da barra. Uma alteração executa o backtest de novo, e as operações no gráfico e a aba **Strategy** acompanham. As configurações alteradas ficam destacadas e são salvas com o layout como os valores dos inputs, e **Reset** volta aos valores do script.

As regras de execução de ordens, os grupos de ordens, as regras de risco e a forma como os números são medidos estão no [README em inglês](README.md#strategies-and-backtesting).

### Outros símbolos e timeframes

`request.security(symbol, timeframe, expression, gaps, lookahead)` retorna o valor de `expression` calculado em outro timeframe, ou em outro símbolo da fonte de dados do gráfico.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

O símbolo e o timeframe precisam permanecer os mesmos durante toda a execução, porque o Kandle carrega os dados antes de o script rodar. Eles podem ser strings, inputs (`input.symbol`, `input.timeframe`, `input.string`), variáveis definidas uma única vez com um desses valores, ou textos montados a partir deles, como `"BINANCE:" + sym`. Qualquer coisa que possa mudar de barra para barra, como `close > open ? "ETHUSDT" : "SOLUSDT"`, gera o erro "request.security needs constant symbol and timeframe". Um script pode solicitar até 5 pares diferentes de símbolo e timeframe; um input conta como um par, seja qual for o seu conteúdo.

Sem lookahead por padrão. Com `lookahead = barmerge.lookahead_off`, uma barra do gráfico recebe o valor da última barra solicitada que já tinha fechado quando a barra do gráfico fechou. Em um gráfico de 1H, um valor diário muda na última barra horária de cada dia, e as barras anteriores mostram o dia anterior. O histórico nunca vê dados posteriores. Só a barra mais recente do gráfico, enquanto o dia atual ainda está se formando, mostra o valor desse dia conforme ele se desenvolve.

Os símbolos aceitos, os timeframes, os inputs e as demais opções de `request.security` estão em [Other symbols and timeframes](README.md#other-symbols-and-timeframes), e a lista do que é suportado está em [What is supported](README.md#what-is-supported), ambos no README em inglês.

## Importação de CSV

Carregue seus próprios dados OHLCV: clique em **Import CSV** na busca de símbolos ou no cartão CSV da caixa **Data** e escolha um arquivo, ou solte um arquivo sobre o gráfico. O Kandle o lê no seu navegador e mostra o que encontrou, você dá um nome ao conjunto de dados, e ele abre no gráfico. Nada é enviado.

Os conjuntos de dados são salvos no IndexedDB deste navegador (até 2 milhões de barras cada e cerca de 500 MB no total, então um ano de barras de 1 minuto, cerca de 525.000, cabe). Os dados nunca se atualizam, então alertas em um gráfico de CSV nunca disparam. Os formatos aceitos estão em [CSV import](README.md#csv-import), no README em inglês.

## Limitações

- Alertas: ficam salvos no seu navegador e são verificados com dados ao vivo enquanto uma aba do Kandle está aberta; não rodam quando a aba está fechada.
- A disponibilidade das corretoras depende da sua região; para a Binance, o app usa primeiro os hosts de dados de mercado públicos.
- Execução em estratégias: o Kandle não tem dados dentro de uma barra, então assume que o preço foi da abertura para o mais próximo entre a máxima e a mínima, depois para o outro, depois para o fechamento (máxima primeiro quando os dois estão igualmente distantes). Quando uma barra toca tanto o stop quanto o alvo de uma saída, é executado o nível mais próximo da abertura. Isso é uma suposição, e uma operação real em uma barra assim poderia ter seguido o outro caminho.
- Ainda não suportado: funções `request.*` além de `request.security` (como `request.security_lower_tf` e `request.financial`), objetos de desenho (`label`, `line`, `box`, `table`), tipos definidos pelo usuário e enums, `import`, `matrix` e `map`, e preenchimentos em gradiente. Usar um deles gera um erro claro de "not supported yet" que aponta para a linha.

## Executar localmente

Você precisa do Node.js 22.12 ou mais recente e do pnpm.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

Depois, abra a URL que o Vite imprime, normalmente http://localhost:5173.

Outros comandos:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## Como contribuir

Sentiu falta de algo? Conte em [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22), ou abra um [relatório de bug](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) ou uma [discussão](https://github.com/Kernel-Hunter/kandle/discussions). Relatórios de bug, novos indicadores, fontes de dados e funções de script são bem-vindos. O [CONTRIBUTING.md](CONTRIBUTING.md) explica a configuração, onde ficam as coisas e o que um pull request precisa ter.

Traduções são bem-vindas. Correções de falantes nativos são bem-vindas como pull requests; o README em inglês é a fonte.

## Licença

MIT. Veja [LICENSE](LICENSE).

Os gráficos são desenhados com o [KLineChart](https://github.com/klinecharts/KLineChart), licenciado sob Apache-2.0. O editor de scripts usa o [CodeMirror](https://codemirror.net), licenciado sob MIT. Os avisos de ambos estão em `public/third-party-notices.txt`.

Criado por [Karim Masmoudi](https://github.com/Kernel-Hunter). Se o Kandle é útil para você, uma estrela ajuda outras pessoas a encontrá-lo.

Traduções são bem-vindas. Correções de falantes nativos são bem-vindas como pull requests; o README em inglês é a fonte.
