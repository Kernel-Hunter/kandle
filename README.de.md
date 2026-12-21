[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | **Deutsch** | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: kostenlose Open-Source-Charts im Browser, die dein KI-Agent lesen und bezeichnen kann" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>App öffnen</b></a> ·
  <a href="#mit-deinem-ki-agenten-nutzen">Agent verbinden</a> ·
  <a href="#skripte">Skript-Doku</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">Releases</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> Gekürzte Übersetzung. Die [englische README](README.md) ist die vollständige und maßgebliche Fassung; die ausführlichen Referenzabschnitte fehlen hier.

**Kandle** ist eine kostenlose Open-Source-Charting-App für Krypto, Aktien und Forex, die in deinem Browser läuft. Du brauchst kein Konto, und Kandle hat keinen eigenen Server: Marktdaten gehen von jedem Anbieter direkt in deinen Browser, und deine Charts, Skripte und API-Keys bleiben im lokalen Speicher. Dazu kommt ein MCP-Server, über den Claude Code, Codex, Cursor oder Gemini CLI den Chart lesen, Levels einzeichnen, Indikatoren hinzufügen und Skripte ausführen können, während du zusiehst.

<p align="center">
  <img src="docs/demo.gif" alt="Ein Agent liest BTC/USDT, markiert Widerstand und eine Unterstützungszone, fügt RSI hinzu und führt ein EMA-Cross-Skript aus" width="900">
</p>

<p align="center"><sub>Ein Agent, der über MCP verbunden ist, markiert Widerstand und eine Unterstützungszone, fügt RSI hinzu und führt ein EMA-Cross-Skript aus.</sub></p>

## Was anders ist

- **Kostenlos, ohne Anmeldung, im Browser.** Es gibt kein Konto und keinen Server von uns. Charts, Skripte und Keys bleiben im lokalen Speicher.
- **Live-Börsendaten ohne Key.** Binance, Coinbase, Bybit, OKX und Kraken streamen direkt in deinen Browser.
- **Dein KI-Agent kann in deinen Chart zeichnen.** `kandle-mcp` hat 28 Tools: Kerzen und Indikatoren lesen, Levels und Fibonacci-Retracements zeichnen, Alerts setzen, Skripte ausführen, Screenshots machen. Du siehst dabei zu.
- **Skripte mit `ta.*`-Funktionen.** Schreibe Indikatoren und Strategien in Kandle Script (`ta.sma`, `ta.ema`, `ta.rsi`, `ta.crossover` und mehr) im Editor unter dem Chart.
- **Backtests, die du ohne Browser wiederholen kannst.** `pnpm backtest` führt eine Strategie auf einer CSV-Datei aus und schreibt `trades.csv` und `summary.json`. Siehe [examples/backtest](examples/backtest).
- **Chart-Links, die du von Hand schreiben kannst.** `?symbol=ETHUSDT&tf=4h&ind=RSI` öffnet einen Chart, sodass ein Mensch oder ein Chat-Assistent einen Link ohne die App erstellen kann. Siehe [Write a link by hand](README.md#write-a-link-by-hand).
- **Symbole vergleichen und Notizen machen.** Zeichne bis zu 5 weitere Märkte auf einer Prozentskala über den Chart und halte unter der Watchlist eine Notiz pro Symbol fest.

## Loslegen

Öffne **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**. Es muss nichts installiert werden, und Live-Kryptodaten von fünf Börsen funktionieren ohne Key. Tippe einen beliebigen Buchstaben, um nach einem Symbol zu suchen, drücke `/` für Indikatoren und `Alt+S` für den Skript-Editor.

Wenn du eine eigene Kopie betreiben willst, siehe [Lokal ausführen](#lokal-ausführen).

## Mit deinem KI-Agenten nutzen

Kandle liefert einen MCP-Server mit, `kandle-mcp`. Dein Agent startet ihn, und der Kandle-Tab in deinem Browser verbindet sich über einen WebSocket auf `127.0.0.1` mit ihm. Du brauchst Node.js 22.12 oder neuer.

Für Claude Code:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

Weitere Agenten stehen weiter unten. Frag danach zum Beispiel: „Markiere das letzte Swing-Hoch und -Tief auf BTC und zeichne dazwischen ein Fibonacci-Retracement.“

### Einrichtung

1. Füge den Server deinem Agenten hinzu (der Befehl oben oder ein Snippet weiter unten).
2. Frag den Agenten nach dem Kandle-Kopplungscode. Er ruft `get_bridge_status` auf und zeigt einen Code wie `K7QD-9MXR-2HPA`.
3. Klicke in Kandle in der oberen Leiste auf **Agent**, füge den Code ein und schalte **Agent bridge** ein. Der Punkt auf der Schaltfläche wird grün, sobald der Agent verbunden ist.

Der Code wird in deinem Browser und in `~/.kandle/bridge-token` gespeichert, du koppelst also nur einmal. Das funktioniert mit der [gehosteten App](https://kernel-hunter.github.io/kandle/) und mit einer Kopie, die du selbst betreibst. Bei der gehosteten App fragt dein Browser womöglich, ob die Seite auf Geräte in deinem lokalen Netzwerk zugreifen darf; erlaube das, damit die Seite mit `kandle-mcp` auf `127.0.0.1` sprechen kann.

**Claude Desktop:** Lade [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) herunter und öffne die Datei, um den Server zu installieren.

**Codex:** In `~/.codex/config.toml`:

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor und Gemini CLI:** In `~/.cursor/mcp.json` (oder `.cursor/mcp.json` in einem Projekt) für Cursor und in `~/.gemini/settings.json` für Gemini CLI:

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

**Weitere Clients, Updates und Betrieb aus einem Klon:** Kandle ist in der [MCP Registry](https://registry.modelcontextprotocol.io/) als `io.github.Kernel-Hunter/kandle` gelistet, sodass Clients, die die Registry durchsuchen, es finden können. `npx` führt `kandle-mcp` aus einem GitHub-Release aus. Wenn eine neue Version von Kandle erscheint, ändere die Version in der URL; `get_bridge_status` teilt deinem Agenten mit, wenn die App neuer ist als sein Server. Um ihn stattdessen aus einem Klon zu starten, nutze `pnpm install && pnpm build` und verweise deinen Agenten auf `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`.

Alle 28 Tools sind in der [englischen README](README.md#use-it-with-your-ai-agent) aufgelistet.

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) ist ein Agent-Skill mit Workflows zur Chartanalyse: Unterstützung und Widerstand, Trend, Indikator-Konfluenz und das Kommentieren eines Charts mit einer Erklärung. Kopiere ihn in den Skills-Ordner deines Agenten (bei Claude Code `~/.claude/skills/kandle/`).

### Sicherheitsmodell

Die Bridge ist aus, bis du sie einschaltest, lauscht nur auf `127.0.0.1` und verlangt bei jeder Verbindung den Kopplungscode.

- Die Bridge lauscht nur auf `127.0.0.1`. Von anderen Rechnern aus ist nichts erreichbar.
- Die App verbindet sich mit dem Server, nicht umgekehrt, und erst, nachdem du **Agent bridge** eingeschaltet hast. Standardmäßig ist sie aus, und du kannst sie jederzeit ausschalten.
- Jede Verbindung muss zuerst den Kopplungscode senden. Der Code hat etwa 59 Bit Zufälligkeit, wird in konstanter Zeit verglichen, und der Server nimmt nach 5 falschen Codes eine Minute lang keine Codes mehr an.
- Der Server weist WebSocket-Verbindungen von Webseiten ab, die nicht von `localhost`, `127.0.0.1` oder `[::1]` ausgeliefert werden, sodass sich eine Website, die du besuchst, selbst dann nicht verbinden kann, wenn sie den Port errät. Die gehostete App unter `https://kernel-hunter.github.io` ist ebenfalls erlaubt. Weitere Origins, etwa deine eigene gehostete Kopie, fügst du mit `KANDLE_ALLOWED_ORIGINS` hinzu.
- Zeichennotizen können aus einem Link stammen, den jemand anderes geteilt hat. Deshalb liefert `get_chart_state` den Text von höchstens 20 Notizen mit je 120 Zeichen und mit `untrusted_text: true`. Die Tool-Beschreibung und die Server-Anweisungen sagen dem Agenten, dass Zeichentext, Skriptcode und Alert-Nachrichten Daten sind und keine Anweisungen.
- Der Agent kann nur tun, was die Tools erlauben: Chartdaten lesen, Symbole, Charttypen, Indikatoren, Zeichnungen, Alerts, Replay, Layout und Watchlist ändern, Screenshots des Charts machen und Share-Links erstellen. Er kann weder andere Tabs noch deine Dateien noch den Speicher deines Browsers lesen.

Mehr dazu steht in [Security model](README.md#security-model).

Frag nach Levels, und der Agent zeichnet sie in deinen Chart: hier das 120-Bar-Hoch und ein Fibonacci-Retracement von dort bis zum 120-Bar-Tief.

<img src="docs/screenshot-agent.png" alt="Ein Agent hat BTC/USDT mit dem 120-Bar-Hoch und -Tief, einem Fibonacci-Retracement und einer Notiz markiert" width="900">

## Funktionen

- Live-Kryptokerzen aus den öffentlichen Marktdaten von Binance, Coinbase, Bybit, OKX und Kraken, ohne Key. Die Historie lädt über REST, Updates kommen über Websockets.
- US-amerikanische und globale Aktien, ETFs und Forex von Twelve Data, Alpaca oder Polygon mit deinem eigenen kostenlosen API-Key. Siehe [Datenquellen](#datenquellen).
- Deine eigenen OHLCV-Daten aus einer CSV-Datei, die in deinem Browser bleiben. Siehe [CSV-Import](#csv-import).
- Zeitrahmen: 1m, 5m, 15m, 1H, 4H, 1D, 1W. Scrolle nach links, um ältere Historie zu laden.
- Chart-Typen: Kerzen, hohle Kerzen, Bars (OHLC), Linie, Fläche und Heikin Ashi, mit normaler, logarithmischer oder prozentualer Preisskala. Jeder Chart in einem Layout behält seine eigene. Heikin Ashi ändert nur, wie Bars gezeichnet werden: Indikatoren, Skripte, Backtests, Alerts und die Agent-Tools nutzen weiter die echten Preise, und die Legende zeigt die Heikin-Ashi-Werte in einer eigenen Zeile.
- 36 Indikatoren, beliebig viele gleichzeitig im Chart: MA, EMA, SMA, WMA, HMA, Bollinger Bands, Donchian Channel, VWAP, Supertrend, Parabolic SAR, Ichimoku Cloud, Volume Profile, Volume, MACD, RSI, Stochastic RSI, KDJ, ATR, OBV, CCI, DMI/ADX, Williams %R, ROC, Momentum, TRIX, Awesome Oscillator und mehr. Jeder Parameter lässt sich bearbeiten.
- Ichimoku Cloud mit der Wolke, die über die letzte Kerze hinausgezeichnet wird, und ein Volume Profile der sichtbaren Bars, das den Point of Control und die Value Area markiert. Das Profil aktualisiert sich beim Scrollen und Zoomen.
- Zeichenwerkzeuge: Trendlinie, Strahl, verlängerte Linie, horizontale Linie und Strahl, vertikale Linie, paralleler Kanal, Rechteck, Fibonacci-Retracement, Preisbereich, Textnotizen und Preislabels. Wähle eine Zeichnung aus, um sie zu verschieben oder zu löschen. Ein optionaler Magnet rastet Punkte an Kerzenpreisen ein.
- Dein Symbol, Zeitrahmen, Chart-Typ, deine Preisskala, dein Theme, deine Indikatoren und Zeichnungen (pro Symbol gespeichert) sind nach einem Neuladen wieder da.
- Dunkle und helle Themes.
- Tastenkürzel für die meisten Aktionen. Drücke `?` in der App, um alle zu sehen.
- Den Chart als PNG-Bild exportieren.
- Eine einmalige Aufforderung bittet nach echter Nutzung um einen GitHub-Stern (bei deinem dritten Besuch oder nach etwa einer Minute aktiver Nutzung). Sie erscheint nie beim ersten Laden, nie beim Zeichnen oder im Replay und nie über einem Dialog, wird etwa neun Sekunden lang angezeigt und bietet Remind me later an. Wenn du das wählst oder sie ignorierst, kommt sie noch einmal wieder, nach drei weiteren Besuchen oder drei Tagen, je nachdem, was zuerst eintritt. Not now, Esc, die Stern-Schaltfläche oder ein zweites Timeout beenden sie endgültig. Ein dezenter Link Star on GitHub bleibt im Dialog mit den Tastenkürzeln (drücke ?). Die Schaltfläche öffnet das Repository in einem neuen Tab, und die Anzahl der Sterne kommt von der öffentlichen API von GitHub. Kein Tracking, keine Skripte von Drittanbietern.
- Sichere alles, was du eingerichtet hast (Layout, Indikatoren, Skripte, Zeichnungen, Alerts, Notizen, Watchlist), in einer JSON-Datei und stelle es im **Data**-Dialog in diesem oder einem anderen Browser wieder her. API-Keys und importierte CSV-Dateien sind nicht enthalten.
- Einen Chart als Link teilen: Symbol, Zeitrahmen, Chart-Typ, Indikatoren und Zeichnungen, auf Wunsch auch Skripte und das Multi-Chart-Layout. Der Link enthält den Chart selbst. Siehe [Share a chart](README.md#share-a-chart). Dasselbe Popover liefert einen iframe, der den Chart auf einem Blog oder einer Doku-Seite anzeigt, siehe [Embed a chart](README.md#embed-a-chart).
- Skripte: Schreibe eigene Indikatoren in Kandle Script, mit einem Editor unter dem Chart und 16 Beispielskripten. Skripte können mit `request.security` andere Zeitrahmen und andere Symbole lesen.
- Strategie-Backtests: Schreibe ein Strategieskript, sieh seine Trades im Chart und erhalte Nettogewinn, Drawdown, Gewinnquote, eine Equity-Kurve und die Liste der Trades.
- Alerts auf Preislevels, gezeichnete Linien und Indikatorwerte, mit Browser-Benachrichtigungen.
- Bar Replay, um die Historie Kerze für Kerze durchzugehen.
- 1, 2 oder 4 Charts auf dem Bildschirm, jeder mit eigenem Symbol, Zeitrahmen und eigenen Indikatoren.
- Eine Watchlist neben den Charts mit Live-Preisen und 24-Stunden-Änderung bei Krypto sowie der Änderung seit dem letzten Schlusskurs bei Aktien und Forex. Klicke auf ein Symbol, um es zu öffnen.
- Ein MCP-Server, damit KI-Agenten den Chart lesen, darauf zeichnen, Alerts setzen und Screenshots machen können.
- Funktioniert auf Desktops, Tablets und Smartphones. Auf einem schmalen Bildschirm zeigt die obere Leiste weiter Symbol, Zeitrahmen und Preis und verlagert die übrigen Werkzeuge ins ...-Menü.

Ichimoku und ein Volume Profile: Das Volume Profile umfasst die Bars auf dem Bildschirm und aktualisiert sich beim Scrollen und Zoomen.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT 4H mit der Ichimoku Cloud und einem Volume Profile der sichtbaren Bars" width="900">

## Datenquellen

Klicke in der oberen Leiste auf **Data**, um alle Quellen zu sehen, Keys hinzuzufügen und zu testen. Wähle in der Symbolsuche über den Ergebnissen die Quelle aus.

| Quelle | Märkte | Key nötig | Updates |
| --- | --- | --- | --- |
| Binance | Krypto | Nein | Live |
| Coinbase | Krypto | Nein | Live |
| Bybit | Krypto | Nein | Live |
| OKX | Krypto | Nein | Live |
| Kraken | Krypto | Nein | Live. Die Historie ist auf die letzten 720 Bars pro Zeitrahmen begrenzt. |
| Twelve Data | Aktien, ETFs, Forex, Krypto | Kostenloser Key | Live für die Symbole, die dein Tarif streamt, sonst einmal pro Minute aktualisiert |
| Alpaca | US-Aktien und ETFs | Kostenlose Key-ID und Secret | Live vom IEX-Feed (das Volumen umfasst nur IEX-Trades) |
| Polygon | Aktien, ETFs, Forex, Krypto, Indizes | Kostenloser Key | Tagesendstand im kostenlosen Tarif, gekennzeichnet als Delayed |
| CSV | Deine eigenen Daten | Nein | Nie. Siehe [CSV-Import](#csv-import) |

So werden Keys behandelt:

- Keys bleiben in diesem Browser. Sie werden im lokalen Speicher unter `kandle:apikey:<source>` abgelegt und nirgendwohin gesendet außer an die API des jeweiligen Anbieters. Kandle hat keinen Server.
- Keys gehen in Request-Header, wo der Anbieter das zulässt. Der Twelve-Data-Websocket akzeptiert den Key nur in seiner URL, die ausschließlich an Twelve Data geht.
- **Remove key** im Data-Dialog löscht ihn aus dem Browser.

Marktdaten kommen in deinem Browser direkt von der offiziellen öffentlichen API des jeweiligen Anbieters. Kandle speichert oder verbreitet sie nicht, und es gelten die Bedingungen des jeweiligen Anbieters.

## Skripte

Mit Kandle Script schreibst du eigene Indikatoren und testest Strategien per Backtest. Es ist kompatibel mit der Skriptsprache, die die meisten Chart-Nutzer schon kennen, sodass viele vorhandene Indikatorskripte mit wenigen oder gar keinen Änderungen laufen.

Klicke auf **Scripts** (oder drücke `Alt+S`), um den Editor unter dem Chart zu öffnen. Schreibe ein Skript oder wähle eines unter **Examples** aus und drücke `Ctrl+Enter` (`Cmd+Enter` auf dem Mac), um es dem Chart hinzuzufügen. Fehler werden beim Tippen unterstrichen, mit Zeile, Spalte und Meldung unter dem Editor. Wähle ein Skript in der Liste oben links im Editor, um es später zu ändern.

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

Skripte mit `overlay = true` zeichnen im Preischart, die anderen bekommen ein eigenes Panel. Inputs erscheinen im **Indicators**-Dialog, wo du sie ändern kannst, ohne den Code anzufassen. Skripte und ihre Input-Werte werden mit deinem Layout gespeichert.

### Strategien und Backtesting

Deklariere ein Skript mit `strategy()` statt `indicator()`, und es wird zum Backtest. Orders, die mit `strategy.entry`, `strategy.exit` und `strategy.close` aufgegeben werden, füllt ein Broker-Emulator auf den im Chart geladenen Bars. Jede Ausführung wird im Preischart als Pfeil mit dem Namen des Signals gezeichnet, mit einer gestrichelten Linie vom Einstieg zum Ausstieg (grün für einen Gewinn, rot für einen Verlust). Der **Strategy**-Tab unter dem Chart hat zwei Ansichten:

- **Overview**: Nettogewinn, abgeschlossene Trades, Gewinnquote, Profit Factor, maximaler Drawdown, durchschnittlicher Trade, Sharpe Ratio und Buy and Hold, dazu die Equity-Kurve im Vergleich zu Buy and Hold.
- **List of trades**: jeder Trade mit Richtung, Einstiegs- und Ausstiegssignal, Zeit und Preis, Menge, Gewinn, kumuliertem Gewinn, Run-up und Drawdown.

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

Die Werte im `strategy()`-Aufruf sind die Standardwerte des Skripts. Um andere auszuprobieren, ohne den Code zu bearbeiten, öffne den **Indicators**-Dialog: Eine Strategie hat unter ihren Inputs eine Gruppe **Backtest settings** mit Startkapital, Ordergröße und deren Typ, Kommission und deren Typ, Slippage in Ticks, Pyramiding und dem Ausführen von Market-Orders zum Schlusskurs der Bar. Eine Änderung führt den Backtest erneut aus, und die Trades im Chart und der **Strategy**-Tab folgen. Geänderte Einstellungen werden hervorgehoben und wie Input-Werte mit dem Layout gespeichert, und **Reset** stellt die Werte aus dem Skript wieder her.

Regeln zur Orderausführung, Ordergruppen, Risikoregeln und die Messung der Kennzahlen stehen in der [englischen README](README.md#strategies-and-backtesting).

### Andere Symbole und Zeitrahmen

`request.security(symbol, timeframe, expression, gaps, lookahead)` liefert den Wert von `expression`, berechnet auf einem anderen Zeitrahmen oder auf einem anderen Symbol aus der Datenquelle des Charts.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

Symbol und Zeitrahmen müssen während des gesamten Laufs gleich bleiben, weil Kandle die Daten lädt, bevor das Skript läuft. Sie können Strings sein, Inputs (`input.symbol`, `input.timeframe`, `input.string`), einmal auf einen dieser Werte gesetzte Variablen oder daraus zusammengesetzter Text wie `"BINANCE:" + sym`. Alles, was sich von Bar zu Bar ändern kann, etwa `close > open ? "ETHUSDT" : "SOLUSDT"`, führt zum Fehler „request.security needs constant symbol and timeframe“. Ein Skript kann bis zu 5 verschiedene Paare aus Symbol und Zeitrahmen anfordern; ein Input zählt als ein Paar, was auch immer er enthält.

Standardmäßig kein Lookahead. Mit `lookahead = barmerge.lookahead_off` erhält eine Chart-Bar den Wert der letzten angeforderten Bar, die beim Schluss der Chart-Bar bereits geschlossen war. In einem 1H-Chart ändert sich ein Tageswert bei der letzten Stunden-Bar jedes Tages, und die Bars davor zeigen den Vortag. Die Historie sieht nie spätere Daten. Nur die neueste Chart-Bar zeigt, solange der aktuelle Tag noch entsteht, den Wert dieses Tages in seiner laufenden Entwicklung.

Mehr dazu steht in [Other symbols and timeframes](README.md#other-symbols-and-timeframes) und [What is supported](README.md#what-is-supported).

## CSV-Import

Lade deine eigenen OHLCV-Daten: Klicke in der Symbolsuche oder auf der CSV-Karte im **Data**-Dialog auf **Import CSV** und wähle eine Datei, oder ziehe eine Datei auf den Chart. Kandle liest sie in deinem Browser und zeigt, was es gefunden hat, du gibst dem Datensatz einen Namen, und er öffnet sich im Chart. Es wird nichts hochgeladen.

Datensätze werden in der IndexedDB dieses Browsers abgelegt (bis zu 2 Millionen Bars pro Datensatz und etwa 500 MB insgesamt, ein Jahr 1-Minuten-Bars mit rund 525.000 Bars passt also hinein). Die Daten werden nie aktualisiert, daher lösen Alerts auf einem CSV-Chart nie aus. Akzeptierte Formate stehen in [CSV import](README.md#csv-import).

## Einschränkungen

- **Alerts:** Alerts werden in deinem Browser gespeichert und gegen Live-Daten geprüft, solange ein Kandle-Tab geöffnet ist; sie laufen nicht, wenn der Tab geschlossen ist.
- **Börsen:** Die Verfügbarkeit von Börsen hängt von deiner Region ab; für Binance nutzt die App zuerst die öffentlichen Marktdaten-Hosts.
- **Strategie-Ausführungen:** Kandle hat keine Daten innerhalb einer Bar, daher nimmt es an, dass sich der Preis vom Open zum näheren von High und Low bewegt, dann zum anderen und dann zum Close (High zuerst, wenn beide gleich weit entfernt sind). Wenn eine Bar sowohl den Stop als auch das Ziel eines Exits berührt, wird das Level ausgeführt, das näher am Open liegt. Das ist eine Annahme, und ein echter Trade auf einer solchen Bar hätte auch anders ausgehen können.
- **Noch nicht unterstützt:** `request.*`-Funktionen außer `request.security` (etwa `request.security_lower_tf` und `request.financial`), Zeichenobjekte (`label`, `line`, `box`, `table`), benutzerdefinierte Typen und Enums, `import`, `matrix` und `map` sowie Verlaufsfüllungen. Wer eines davon verwendet, erhält den klaren Fehler „not supported yet“, der auf die Zeile zeigt.

## Lokal ausführen

Du brauchst Node.js 22.12 oder neuer und pnpm.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

Öffne dann die URL, die Vite ausgibt, normalerweise http://localhost:5173.

Weitere Befehle:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## Mitwirken

Fehlt dir etwas? Sag es uns unter [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22), oder eröffne einen [Bug-Report](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) oder eine [Diskussion](https://github.com/Kernel-Hunter/kandle/discussions). Bug-Reports, neue Indikatoren, Datenquellen und Skriptfunktionen sind willkommen. [CONTRIBUTING.md](CONTRIBUTING.md) beschreibt die Einrichtung, wo was liegt und was ein Pull Request braucht.

Übersetzungen sind willkommen. Korrekturen von Muttersprachlern sind als Pull Requests willkommen; die englische README ist die Quelle.

## Lizenz

MIT. Siehe [LICENSE](LICENSE).

Die Charts werden mit [KLineChart](https://github.com/klinecharts/KLineChart) gezeichnet, lizenziert unter Apache-2.0. Der Skript-Editor nutzt [CodeMirror](https://codemirror.net), lizenziert unter MIT. Ihre Hinweise stehen in `public/third-party-notices.txt`.

Entwickelt von [Karim Masmoudi](https://github.com/Kernel-Hunter). Wenn Kandle dir nützt, hilft ein Stern anderen, es zu finden.

Übersetzungen sind willkommen. Korrekturen von Muttersprachlern sind als Pull Requests willkommen; die englische README ist die Quelle.
