[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | **Español** | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: gráficos gratuitos y de código abierto en tu navegador, que tu agente de IA puede leer y sobre los que puede dibujar" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>Abrir la app</b></a> ·
  <a href="#úsalo-con-tu-agente-de-ia">Conecta tu agente</a> ·
  <a href="#scripts">Documentación de scripts</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">Versiones</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> Traducción resumida. El [README en inglés](README.md) es la versión completa y la de referencia; las secciones de referencia detallada no están incluidas aquí.

**Kandle** es una app de gráficos gratuita y de código abierto para cripto, acciones y forex que se ejecuta en tu navegador. No necesitas una cuenta y Kandle no tiene servidor propio: los datos de mercado van de cada proveedor directamente a tu navegador, y tus gráficos, scripts y API keys se quedan en el almacenamiento local. También incluye un servidor MCP, para que Claude Code, Codex, Cursor o Gemini CLI puedan leer el gráfico, dibujar niveles, añadir indicadores y ejecutar scripts mientras tú lo ves.

<p align="center">
  <img src="docs/demo.gif" alt="Un agente lee BTC/USDT, marca una resistencia y una zona de soporte, añade RSI y ejecuta un script de cruce de EMA" width="900">
</p>

<p align="center"><sub>Un agente conectado por MCP marca una resistencia y una zona de soporte, añade RSI y ejecuta un script de cruce de EMA.</sub></p>

## Qué la distingue

- **Gratis, sin registro, en tu navegador.** No hay cuenta ni servidor nuestro. Los gráficos, scripts y claves se quedan en el almacenamiento local.
- **Datos de exchanges en vivo sin clave.** Binance, Coinbase, Bybit, OKX y Kraken llegan en directo a tu navegador.
- **Tu agente de IA puede dibujar sobre tu gráfico.** `kandle-mcp` tiene 28 herramientas: leer velas e indicadores, dibujar niveles y retrocesos de Fibonacci, crear alertas, ejecutar scripts y hacer capturas de pantalla. Tú lo ves ocurrir.
- **Scripts con funciones `ta.*`.** Escribe indicadores y estrategias en Kandle Script (`ta.sma`, `ta.ema`, `ta.rsi`, `ta.crossover` y más) en el editor bajo el gráfico.
- **Backtests que puedes repetir sin navegador.** `pnpm backtest` ejecuta una estrategia sobre un archivo CSV y escribe `trades.csv` y `summary.json`. Consulta [examples/backtest](examples/backtest).
- **Enlaces de gráfico que puedes escribir a mano.** `?symbol=ETHUSDT&tf=4h&ind=RSI` abre un gráfico, así que una persona o un asistente de chat puede crear un enlace sin la app. Consulta [Escribir un enlace a mano](README.md#write-a-link-by-hand).
- **Compara símbolos y guarda notas.** Dibuja hasta 5 mercados más sobre el gráfico en escala porcentual y guarda una nota por símbolo bajo la lista de seguimiento.

## Primeros pasos

Abre **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**. No hay nada que instalar, y los datos cripto en vivo de cinco exchanges funcionan sin clave. Escribe cualquier letra para buscar un símbolo, pulsa `/` para los indicadores y `Alt+S` para el editor de scripts.

Para ejecutar tu propia copia, consulta [Ejecutarlo en local](#ejecutarlo-en-local).

## Úsalo con tu agente de IA

Kandle incluye un servidor MCP, `kandle-mcp`. Tu agente lo inicia y la pestaña de Kandle en tu navegador se conecta a él mediante un WebSocket en `127.0.0.1`. Necesitas Node.js 22.12 o posterior.

Para Claude Code:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

Los demás agentes están más abajo. Después pide algo como “marca el último máximo y mínimo de swing en BTC y dibuja un retroceso de Fibonacci entre ellos”.

### Configuración

1. Añade el servidor a tu agente (el comando anterior o uno de los fragmentos de abajo).
2. Pide al agente el código de emparejamiento de Kandle. Llama a `get_bridge_status` y muestra un código como `K7QD-9MXR-2HPA`.
3. En Kandle, haz clic en **Agent** en la barra superior, pega el código y activa **Agent bridge**. El punto del botón se pone verde cuando el agente está conectado.

El código se guarda en tu navegador y en `~/.kandle/bridge-token`, así que solo tienes que emparejar una vez. Funciona con la [app alojada](https://kernel-hunter.github.io/kandle/) y con una copia que ejecutes tú mismo. Con la app alojada, tu navegador puede preguntar si la página puede acceder a dispositivos de tu red local; permítelo para que la página pueda comunicarse con `kandle-mcp` en `127.0.0.1`.

**Claude Desktop.** Descarga [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) y ábrelo para instalar el servidor.

**Codex.** En `~/.codex/config.toml`:

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor y Gemini CLI.** En `~/.cursor/mcp.json` (o `.cursor/mcp.json` en un proyecto) para Cursor, y en `~/.gemini/settings.json` para Gemini CLI:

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

Kandle figura en el [MCP Registry](https://registry.modelcontextprotocol.io/) como `io.github.Kernel-Hunter/kandle`, así que los clientes que exploran el registro pueden encontrarlo.

`npx` ejecuta `kandle-mcp` desde una versión publicada en GitHub. Cuando salga una nueva versión de Kandle, cambia la versión en la URL; `get_bridge_status` avisa a tu agente cuando la app es más reciente que su servidor.

Para ejecutarlo desde un clon, usa `pnpm install && pnpm build` y apunta tu agente a `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`.

Las 28 herramientas se enumeran en el [README en inglés](README.md#use-it-with-your-ai-agent).

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) es una skill para agentes con flujos de análisis de gráficos: soporte y resistencia, tendencia, confluencia de indicadores y anotación de un gráfico con una explicación. Cópiala en la carpeta de skills de tu agente (para Claude Code, `~/.claude/skills/kandle/`).

### Modelo de seguridad

El bridge está desactivado hasta que lo activas, solo escucha en `127.0.0.1` y exige el código de emparejamiento en cada conexión.

- El bridge solo escucha en `127.0.0.1`. No se puede acceder a él desde otras máquinas.
- La app se conecta al servidor, y no al revés, y solo después de que actives **Agent bridge**. Viene desactivado por defecto y puedes desactivarlo en cualquier momento.
- Toda conexión debe enviar primero el código de emparejamiento. El código tiene unos 59 bits de aleatoriedad, se compara en tiempo constante y el servidor deja de aceptar códigos durante un minuto tras 5 intentos fallidos.
- El servidor rechaza las conexiones WebSocket de páginas web que no se sirvan desde `localhost`, `127.0.0.1` o `[::1]`, de modo que un sitio web que visites no puede conectarse aunque adivine el puerto. La app alojada en `https://kernel-hunter.github.io` también está permitida. Añade otros orígenes, como tu propia copia alojada, con `KANDLE_ALLOWED_ORIGINS`.
- El servidor rechaza las solicitudes cuya cabecera `Host` no sea una dirección de loopback, lo que bloquea el DNS rebinding.
- El agente solo puede hacer lo que permiten las herramientas: leer datos del gráfico, cambiar símbolos, tipos de gráfico, indicadores, dibujos, alertas, replay, disposición y la lista de seguimiento, hacer capturas del gráfico y crear enlaces para compartir. No puede leer otras pestañas, tus archivos ni el almacenamiento de tu navegador.

Hay más detalles en [Security model](README.md#security-model), en el README en inglés.

Pídele a un agente que marque el gráfico: dibuja los niveles sobre tu gráfico, aquí el máximo de 120 barras y un retroceso de Fibonacci desde él hasta el mínimo de 120 barras.

<img src="docs/screenshot-agent.png" alt="Un agente marcó BTC/USDT con el máximo y el mínimo de 120 barras, un retroceso de Fibonacci y una nota" width="900">

## Funciones

- Velas cripto en vivo desde los datos públicos de mercado de Binance, Coinbase, Bybit, OKX y Kraken, sin clave. El historial se carga por REST y las actualizaciones llegan por websockets.
- Acciones, ETF y forex de EE. UU. y globales desde Twelve Data, Alpaca o Polygon con tu propia API key gratuita. Consulta [Fuentes de datos](#fuentes-de-datos).
- Tus propios datos OHLCV desde un archivo CSV, guardados en tu navegador. Consulta [Importar CSV](#importar-csv).
- Búsqueda de símbolos para la fuente elegida, con insignias Crypto, Stock, ETF, Forex, Index y CSV.
- Temporalidades: 1m, 5m, 15m, 1H, 4H, 1D, 1W. Desplázate a la izquierda para cargar historial más antiguo.
- Arrastra el gráfico hacia arriba o hacia abajo para moverlo sin cambiar la escala de precios. Haz doble clic en el eje de precios para volver al rango automático.
- Tipos de gráfico: velas, velas huecas, barras (OHLC), línea, área y Heikin Ashi, con escala de precios normal, logarítmica o porcentual. Cada gráfico de una disposición conserva la suya. Heikin Ashi solo cambia cómo se dibujan las barras: los indicadores, scripts, backtests, alertas y herramientas del agente siguen usando los precios reales, y la leyenda muestra los valores de Heikin Ashi en una línea aparte.
- 36 indicadores, con tantos en el gráfico como quieras: MA, EMA, SMA, WMA, HMA, Bandas de Bollinger, Canal de Donchian, VWAP, Supertrend, Parabolic SAR, Nube Ichimoku, Perfil de volumen, Volumen, MACD, RSI, RSI estocástico, KDJ, ATR, OBV, CCI, DMI/ADX, Williams %R, ROC, Momentum, TRIX, Awesome Oscillator y más. Todos los parámetros se pueden editar.
- Nube Ichimoku con la nube dibujada por delante de la última vela, y un perfil de volumen de las barras en pantalla que marca el punto de control y el área de valor. El perfil se actualiza al desplazarte y hacer zoom.
- Herramientas de dibujo: línea de tendencia, rayo, línea extendida, línea y rayo horizontales, línea vertical, canal paralelo, rectángulo, retroceso de Fibonacci, rango de precio, notas de texto y etiquetas de precio. Selecciona un dibujo para moverlo o borrarlo. Un imán opcional ajusta los puntos a los precios de las velas.
- Tu símbolo, temporalidad, tipo de gráfico, escala de precios, tema, indicadores y dibujos (guardados por símbolo) vuelven al recargar.
- Temas oscuro y claro.
- Atajos de teclado para la mayoría de las acciones. Pulsa `?` en la app para verlos todos.
- Exporta el gráfico como imagen PNG.
- Un aviso único pide una estrella en GitHub tras un uso real (tu tercera visita, o aproximadamente un minuto de uso activo). Nunca aparece en la primera carga, mientras dibujas o usas el replay, ni sobre un cuadro de diálogo, se muestra unos nueve segundos y ofrece Remind me later. Si eliges esa opción, o lo ignoras, vuelve a aparecer una vez, tras tres visitas más o tres días, lo que ocurra primero. Not now, Esc, el botón de estrella o un segundo tiempo de espera lo cierran para siempre. Un discreto enlace Star on GitHub permanece en el cuadro de atajos de teclado (pulsa ?). El botón abre el repositorio en una pestaña nueva, y el número de estrellas viene de la API pública de GitHub. Sin seguimiento, sin scripts de terceros.
- Haz una copia de seguridad de todo lo que has configurado (disposición, indicadores, scripts, dibujos, alertas, notas, lista de seguimiento) en un archivo JSON y restáurala en este u otro navegador, desde el cuadro **Data**. Las API keys y los archivos CSV importados quedan fuera.
- Comparte un gráfico como enlace: símbolo, temporalidad, tipo de gráfico, indicadores y dibujos, además de los scripts y la disposición de varios gráficos si lo eliges. El enlace lleva el propio gráfico. Consulta [Share a chart](README.md#share-a-chart). El mismo panel ofrece un iframe que muestra el gráfico en un blog o una página de documentación, consulta [Embed a chart](README.md#embed-a-chart).
- Scripts: escribe tus propios indicadores en Kandle Script, con un editor bajo el gráfico y 16 scripts de ejemplo. Los scripts pueden leer otras temporalidades y otros símbolos con `request.security`.
- Backtests de estrategias: escribe un script de estrategia, mira sus operaciones en el gráfico y obtén beneficio neto, drawdown, porcentaje de aciertos, una curva de capital y la lista de operaciones.
- Alertas sobre niveles de precio, líneas dibujadas y valores de indicadores, con notificaciones del navegador.
- Bar replay para recorrer el historial vela a vela.
- 1, 2 o 4 gráficos en pantalla, cada uno con su propio símbolo, temporalidad e indicadores.
- Una lista de seguimiento junto a los gráficos con precios en vivo y variación de 24 horas para cripto, y la variación desde el cierre anterior para acciones y forex. Haz clic en un símbolo para abrirlo.
- Un servidor MCP para que los agentes de IA puedan leer el gráfico, dibujar sobre él, crear alertas y hacer capturas de pantalla.
- Funciona en ordenadores, tabletas y teléfonos. En una pantalla estrecha, la barra superior mantiene a la vista el símbolo, la temporalidad y el precio, y mueve las demás herramientas al menú ...

Ichimoku y un perfil de volumen: el perfil de volumen cubre las barras en pantalla y se actualiza al desplazarte y hacer zoom.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT 4H con la nube Ichimoku y un perfil de volumen de las barras visibles" width="900">

## Fuentes de datos

Haz clic en **Data** en la barra superior para ver todas las fuentes, añadir claves y probarlas. En la búsqueda de símbolos, elige la fuente encima de los resultados.

| Fuente | Mercados | Clave necesaria | Actualizaciones |
| --- | --- | --- | --- |
| Binance | Cripto | No | En vivo |
| Coinbase | Cripto | No | En vivo |
| Bybit | Cripto | No | En vivo |
| OKX | Cripto | No | En vivo |
| Kraken | Cripto | No | En vivo. El historial se limita a las últimas 720 barras por temporalidad. |
| Twelve Data | Acciones, ETF, forex, cripto | Clave gratuita | En vivo para los símbolos que emite tu plan; si no, se actualiza una vez por minuto |
| Alpaca | Acciones y ETF de EE. UU. | ID de clave y secreto gratuitos | En vivo desde el feed IEX (el volumen solo cubre las operaciones de IEX) |
| Polygon | Acciones, ETF, forex, cripto, índices | Clave gratuita | Fin de día en el plan gratuito, marcado como Delayed |
| CSV | Tus propios datos | No | Nunca. Consulta [Importar CSV](#importar-csv) |

Cómo se gestionan las claves:

- Las claves se quedan en este navegador. Se guardan en el almacenamiento local bajo `kandle:apikey:<source>` y nunca se envían a ningún sitio salvo a la API del propio proveedor. Kandle no tiene servidor.
- Las claves van en cabeceras de solicitud cuando el proveedor lo permite. El websocket de Twelve Data solo acepta la clave en su URL, que va únicamente a Twelve Data.
- **Remove key** en el cuadro Data la elimina del navegador.

Los datos de mercado llegan directamente desde la API pública oficial de cada proveedor, en tu navegador. Kandle no los almacena ni los redistribuye, y se aplican las condiciones de cada proveedor.

## Scripts

Kandle Script te permite escribir tus propios indicadores y probar estrategias con backtests. Es compatible con el lenguaje de scripting que la mayoría de los usuarios de gráficos ya conocen, así que muchos scripts de indicadores existentes funcionan con pocos cambios o ninguno.

Haz clic en **Scripts** (o pulsa `Alt+S`) para abrir el editor bajo el gráfico. Escribe un script, o elige uno de **Examples**, y pulsa `Ctrl+Enter` (`Cmd+Enter` en Mac) para añadirlo al gráfico. Los errores se subrayan mientras escribes, con la línea, la columna y el mensaje bajo el editor. Elige un script de la lista en la parte superior izquierda del editor para cambiarlo más tarde.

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

Los scripts con `overlay = true` se dibujan sobre el gráfico de precios; los demás obtienen su propio panel. Los inputs aparecen en el cuadro **Indicators**, donde puedes cambiarlos sin tocar el código. Los scripts y los valores de sus inputs se guardan con tu disposición.

### Estrategias y backtesting

Declara un script con `strategy()` en lugar de `indicator()` y se convierte en un backtest. Las órdenes colocadas con `strategy.entry`, `strategy.exit` y `strategy.close` las ejecuta un emulador de bróker sobre las barras cargadas en el gráfico. La pestaña **Strategy** bajo el gráfico tiene dos vistas:

- **Overview**: beneficio neto, operaciones cerradas, porcentaje de aciertos, factor de beneficio, drawdown máximo, operación media, ratio de Sharpe y buy and hold, y la curva de capital.
- **List of trades**: cada operación con su dirección, señales de entrada y salida, hora y precio, cantidad, beneficio, beneficio acumulado, run-up y drawdown.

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

Los valores de la llamada a `strategy()` son los valores por defecto del script. Para probar otros sin editar el código, abre el cuadro **Indicators**: una estrategia tiene un grupo **Backtest settings** bajo sus inputs con capital inicial, tamaño de orden y su tipo, comisión y su tipo, deslizamiento en ticks, pyramiding y ejecución de órdenes de mercado al cierre de la barra. Un cambio vuelve a ejecutar el backtest, y las operaciones del gráfico y la pestaña **Strategy** se actualizan. Los ajustes modificados se resaltan y se guardan con la disposición como los valores de los inputs, y **Reset** vuelve a los valores del script.

Las reglas de ejecución de órdenes, los grupos de órdenes, las reglas de riesgo y cómo se miden las cifras están en el [README en inglés](README.md#strategies-and-backtesting).

### Otros símbolos y temporalidades

`request.security(symbol, timeframe, expression, gaps, lookahead)` devuelve el valor de `expression` calculado en otra temporalidad, o en otro símbolo de la fuente de datos del gráfico.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

El símbolo y la temporalidad deben ser los mismos durante toda la ejecución, porque Kandle carga los datos antes de ejecutar el script. Pueden ser cadenas, inputs (`input.symbol`, `input.timeframe`, `input.string`), variables asignadas una sola vez a uno de ellos, o texto formado a partir de ellos como `"BINANCE:" + sym`. Cualquier cosa que pueda cambiar de una barra a otra, como `close > open ? "ETHUSDT" : "SOLUSDT"`, produce el error "request.security needs constant symbol and timeframe". Un script puede solicitar hasta 5 pares distintos de símbolo y temporalidad; un input cuenta como un solo par sea cual sea su contenido.

Sin lookahead por defecto. Con `lookahead = barmerge.lookahead_off`, una barra del gráfico recibe el valor de la última barra solicitada que ya había cerrado cuando cerró la barra del gráfico. En un gráfico de 1H, un valor diario cambia en la última barra horaria de cada día, y las barras anteriores muestran el día previo. El historial nunca ve datos posteriores. Solo la barra más reciente del gráfico, mientras el día actual aún se está formando, muestra el valor de ese día a medida que evoluciona.

Hay más en [Other symbols and timeframes](README.md#other-symbols-and-timeframes) y [What is supported](README.md#what-is-supported), en el README en inglés.

## Importar CSV

Carga tus propios datos OHLCV: haz clic en **Import CSV** en la búsqueda de símbolos o en la tarjeta CSV del cuadro **Data** y elige un archivo, o suelta un archivo sobre el gráfico. Kandle lo lee en tu navegador y muestra lo que encontró, tú le das un nombre al conjunto de datos y se abre en el gráfico. No se sube nada.

Los conjuntos de datos se guardan en el IndexedDB de este navegador (hasta 2 millones de barras cada uno y unos 500 MB en total, así que cabe un año de barras de 1 minuto, unas 525 000). Los datos nunca se actualizan, así que las alertas sobre un gráfico CSV nunca se disparan. Los formatos aceptados están en [CSV import](README.md#csv-import), en el README en inglés.

## Limitaciones

- Alertas: se guardan en tu navegador y se comprueban con datos en vivo mientras hay una pestaña de Kandle abierta; no se ejecutan cuando la pestaña está cerrada.
- La disponibilidad de los exchanges depende de tu región; para Binance, la app usa primero los hosts de datos de mercado públicos.
- Ejecución de estrategias: Kandle no tiene datos dentro de una barra, así que supone que el precio fue de la apertura al más cercano entre el máximo y el mínimo, luego al otro y después al cierre (primero el máximo cuando ambos están igual de lejos). Es una suposición, y una operación real en una barra así podría haber ido en sentido contrario.
- Aún no se admiten: las funciones `request.*` distintas de `request.security` (como `request.security_lower_tf` y `request.financial`), los objetos de dibujo (`label`, `line`, `box`, `table`), los tipos y enums definidos por el usuario, `import`, `matrix` y `map`, y los rellenos con degradado. Usar alguno de ellos produce un error claro "not supported yet" que señala la línea.

## Ejecutarlo en local

Necesitas Node.js 22.12 o posterior y pnpm.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

Después abre la URL que imprime Vite, normalmente http://localhost:5173.

Otros comandos:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## Contribuir

¿Echas algo en falta? Cuéntanoslo en [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22), o abre un [informe de error](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) o una [discusión](https://github.com/Kernel-Hunter/kandle/discussions). Se agradecen los informes de errores, los nuevos indicadores, las fuentes de datos y las funciones de script. [CONTRIBUTING.md](CONTRIBUTING.md) explica la configuración, dónde está cada cosa y qué necesita un pull request.

Las traducciones son bienvenidas. Las correcciones de hablantes nativos son bienvenidas como pull requests; el README en inglés es la fuente.

## Licencia

MIT. Consulta [LICENSE](LICENSE).

Los gráficos se dibujan con [KLineChart](https://github.com/klinecharts/KLineChart), con licencia Apache-2.0. El editor de scripts usa [CodeMirror](https://codemirror.net), con licencia MIT. Sus avisos están en `public/third-party-notices.txt`.

Creado por [Karim Masmoudi](https://github.com/Kernel-Hunter). Si Kandle te resulta útil, una estrella ayuda a que otras personas lo encuentren.

Las traducciones son bienvenidas. Las correcciones de hablantes nativos son bienvenidas como pull requests; el README en inglés es la fuente.
