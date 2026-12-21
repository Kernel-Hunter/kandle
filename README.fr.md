[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | **Français** | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle : des graphiques gratuits et open source dans votre navigateur, que votre agent IA peut lire et sur lesquels il peut dessiner" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>Ouvrir l'application</b></a> ·
  <a href="#utiliser-kandle-avec-votre-agent-ia">Connecter votre agent</a> ·
  <a href="#scripts">Documentation des scripts</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">Versions</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> Traduction condensée. Le [README en anglais](README.md) est la version complète et de référence ; les sections de référence détaillées n'y sont pas reprises.

**Kandle** est une application de graphiques gratuite et open source pour les cryptomonnaies, les actions et le forex, qui fonctionne dans votre navigateur. Aucun compte n'est nécessaire et Kandle n'a pas de serveur propre : les données de marché vont de chaque fournisseur directement à votre navigateur, et vos graphiques, scripts et clés API restent dans le stockage local. Il embarque aussi un serveur MCP, afin que Claude Code, Codex, Cursor ou Gemini CLI puissent lire le graphique, tracer des niveaux, ajouter des indicateurs et exécuter des scripts sous vos yeux.

<p align="center">
  <img src="docs/demo.gif" alt="Un agent lit BTC/USDT, marque une résistance et une zone de support, ajoute le RSI et exécute un script de croisement d'EMA" width="900">
</p>

<p align="center"><sub>Un agent connecté via MCP marque une résistance et une zone de support, ajoute le RSI et exécute un script de croisement d'EMA.</sub></p>

## Ce qui est différent

- **Gratuit, sans inscription, dans votre navigateur.** Il n'y a ni compte ni serveur de notre côté. Les graphiques, scripts et clés restent dans le stockage local.
- **Données d'exchange en direct, sans clé.** Binance, Coinbase, Bybit, OKX et Kraken arrivent en flux directement dans votre navigateur.
- **Votre agent IA peut dessiner sur votre graphique.** `kandle-mcp` propose 28 outils : lire les bougies et les indicateurs, tracer des niveaux et des retracements de Fibonacci, définir des alertes, exécuter des scripts, faire des captures d'écran. Vous le voyez faire.
- **Des scripts avec des fonctions `ta.*`.** Écrivez des indicateurs et des stratégies en Kandle Script (`ta.sma`, `ta.ema`, `ta.rsi`, `ta.crossover` et d'autres) dans l'éditeur sous le graphique.
- **Des backtests reproductibles sans navigateur.** `pnpm backtest` exécute une stratégie sur un fichier CSV et écrit `trades.csv` et `summary.json`. Voir [examples/backtest](examples/backtest).
- **Des liens de graphique à écrire à la main.** `?symbol=ETHUSDT&tf=4h&ind=RSI` ouvre un graphique, si bien qu'une personne ou un assistant de discussion peut fabriquer un lien sans l'application. Voir [Écrire un lien à la main](README.md#write-a-link-by-hand).
- **Comparer des symboles et prendre des notes.** Superposez jusqu'à 5 autres marchés au graphique sur une échelle en pourcentage, et gardez une note par symbole sous la liste de suivi.

## Démarrer

Ouvrez **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**. Il n'y a rien à installer, et les données crypto en direct de cinq exchanges fonctionnent sans clé. Tapez une lettre pour chercher un symbole, appuyez sur `/` pour les indicateurs et sur `Alt+S` pour l'éditeur de scripts.

Pour exécuter votre propre copie, voir [Exécuter en local](#exécuter-en-local).

## Utiliser Kandle avec votre agent IA

Kandle embarque un serveur MCP, `kandle-mcp`. Votre agent le lance, et l'onglet Kandle de votre navigateur s'y connecte par un WebSocket sur `127.0.0.1`. Node.js 22.12 ou plus récent est requis.

Pour Claude Code :

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

Les autres agents sont plus bas. Demandez ensuite quelque chose comme « marque le dernier plus haut et le dernier plus bas sur BTC et trace un retracement de Fibonacci entre les deux ».

### Configuration

1. Ajoutez le serveur à votre agent (la commande ci-dessus, ou un extrait plus bas).
2. Demandez à l'agent le code d'appairage de Kandle. Il appelle `get_bridge_status` et affiche un code du type `K7QD-9MXR-2HPA`.
3. Dans Kandle, cliquez sur **Agent** dans la barre du haut, collez le code et activez **Agent bridge**. Le point sur le bouton devient vert quand l'agent est connecté.

Le code est enregistré dans votre navigateur et dans `~/.kandle/bridge-token`, donc l'appairage ne se fait qu'une fois. Cela fonctionne avec l'[application hébergée](https://kernel-hunter.github.io/kandle/) comme avec une copie que vous exécutez vous-même. Avec l'application hébergée, votre navigateur peut demander si la page peut accéder aux appareils de votre réseau local ; autorisez-le pour que la page puisse parler à `kandle-mcp` sur `127.0.0.1`.

**Claude Desktop**

Téléchargez [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) et ouvrez-le pour installer le serveur.

**Codex**

Dans `~/.codex/config.toml` :

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor et Gemini CLI**

Dans `~/.cursor/mcp.json` (ou `.cursor/mcp.json` dans un projet) pour Cursor, et `~/.gemini/settings.json` pour Gemini CLI :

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

Kandle est référencé dans le [MCP Registry](https://registry.modelcontextprotocol.io/) sous le nom `io.github.Kernel-Hunter/kandle`, ce qui permet aux clients qui parcourent le registre de le trouver.

`npx` exécute `kandle-mcp` depuis une version publiée sur GitHub. Quand une nouvelle version de Kandle sort, changez la version dans l'URL ; `get_bridge_status` indique à votre agent quand l'application est plus récente que son serveur.

Pour l'exécuter depuis un clone, utilisez `pnpm install && pnpm build` et pointez votre agent vers `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`.

Les 28 outils sont listés dans le [README en anglais](README.md#use-it-with-your-ai-agent).

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) est une skill d'agent avec des workflows d'analyse de graphique : supports et résistances, tendance, confluence d'indicateurs, et annotation d'un graphique avec une explication. Copiez-la dans le dossier de skills de votre agent (pour Claude Code, `~/.claude/skills/kandle/`).

### Modèle de sécurité

Le bridge est désactivé tant que vous ne l'activez pas, n'écoute que sur `127.0.0.1` et exige le code d'appairage à chaque connexion.

- Le bridge n'écoute que sur `127.0.0.1`. Rien n'est accessible depuis d'autres machines.
- L'application se connecte au serveur, et non l'inverse, et seulement après que vous avez activé **Agent bridge**. Il est désactivé par défaut et vous pouvez le désactiver à tout moment.
- Chaque connexion doit d'abord envoyer le code d'appairage. Le code contient environ 59 bits d'aléa, il est comparé en temps constant, et le serveur cesse d'accepter des codes pendant une minute après 5 erreurs.
- Le serveur rejette les connexions WebSocket venant de pages web qui ne sont pas servies depuis `localhost`, `127.0.0.1` ou `[::1]`, de sorte qu'un site que vous visitez ne peut pas se connecter, même s'il devine le port. L'application hébergée sur `https://kernel-hunter.github.io` est également autorisée. Ajoutez d'autres origines, comme votre propre copie hébergée, avec `KANDLE_ALLOWED_ORIGINS`.
- L'agent ne peut faire que ce que les outils permettent : lire les données du graphique, changer les symboles, les types de graphique, les indicateurs, les dessins, les alertes, le replay, la disposition et la liste de suivi, faire des captures d'écran du graphique et créer des liens de partage. Il ne peut pas lire les autres onglets, vos fichiers ni le stockage de votre navigateur.

Le reste est décrit dans le [README en anglais](README.md#security-model).

Un agent a marqué le graphique : ici le plus haut sur 120 bougies et un retracement de Fibonacci qui descend de ce point jusqu'au plus bas sur 120 bougies.

<img src="docs/screenshot-agent.png" alt="Un agent a annoté BTC/USDT avec le plus haut et le plus bas sur 120 bougies, un retracement de Fibonacci et une note" width="900">

## Fonctionnalités

- Bougies crypto en direct depuis les données de marché publiques de Binance, Coinbase, Bybit, OKX et Kraken, sans clé. L'historique se charge par REST et les mises à jour arrivent en flux par websockets.
- Actions, ETF et forex américains et mondiaux depuis Twelve Data, Alpaca ou Polygon avec votre propre clé API gratuite. Voir [Sources de données](#sources-de-données).
- Vos propres données OHLCV depuis un fichier CSV, conservées dans votre navigateur. Voir [Import CSV](#import-csv).
- Recherche de symboles pour la source choisie, avec des badges Crypto, Stock, ETF, Forex, Index et CSV.
- Unités de temps : 1m, 5m, 15m, 1H, 4H, 1D, 1W. Faites défiler vers la gauche pour charger un historique plus ancien.
- Faites glisser le graphique vers le haut ou le bas pour le déplacer sans changer l'échelle des prix. Double-cliquez sur l'axe des prix pour revenir à la plage automatique.
- Types de graphique : bougies, bougies creuses, barres (OHLC), ligne, aire et Heikin Ashi, avec une échelle de prix normale, logarithmique ou en pourcentage. Chaque graphique d'une disposition garde la sienne. Heikin Ashi ne change que le dessin des barres : les indicateurs, scripts, backtests, alertes et outils de l'agent continuent d'utiliser les vrais prix, et la légende affiche les valeurs Heikin Ashi sur une ligne à part.
- 36 indicateurs, autant que vous voulez sur le graphique : MA, EMA, SMA, WMA, HMA, Bollinger Bands, Donchian Channel, VWAP, Supertrend, Parabolic SAR, Ichimoku Cloud, Volume Profile, Volume, MACD, RSI, Stochastic RSI, KDJ, ATR, OBV, CCI, DMI/ADX, Williams %R, ROC, Momentum, TRIX, Awesome Oscillator et d'autres. Chaque paramètre est modifiable.
- Ichimoku Cloud avec le nuage tracé au-delà de la dernière bougie, et un profil de volume des barres à l'écran qui marque le point de contrôle et la zone de valeur. Le profil se met à jour quand vous faites défiler et zoomez.
- Outils de dessin : ligne de tendance, rayon, ligne étendue, ligne et rayon horizontaux, ligne verticale, canal parallèle, rectangle, retracement de Fibonacci, plage de prix, notes texte et étiquettes de prix. Sélectionnez un dessin pour le déplacer ou le supprimer. Un aimant optionnel accroche les points aux prix des bougies.
- Votre symbole, unité de temps, type de graphique, échelle de prix, thème, indicateurs et dessins (enregistrés par symbole) reviennent au rechargement.
- Thèmes sombre et clair.
- Raccourcis clavier pour la plupart des actions. Appuyez sur `?` dans l'application pour tous les voir.
- Export du graphique en image PNG.
- Une invite unique demande une étoile GitHub après un usage réel (votre troisième visite, ou environ une minute d'utilisation active). Elle n'apparaît jamais au premier chargement, pendant un dessin ou un replay, ni au-dessus d'une boîte de dialogue, s'affiche pendant environ neuf secondes et propose Remind me later. Si vous choisissez cette option, ou si vous l'ignorez, elle revient une fois, après trois visites supplémentaires ou trois jours, selon ce qui arrive en premier. Not now, Esc, le bouton étoile ou un second délai dépassé y mettent fin définitivement. Un discret lien Star on GitHub reste dans la boîte de dialogue des raccourcis clavier (appuyez sur ?). Le bouton ouvre le dépôt dans un nouvel onglet, et le nombre d'étoiles vient de l'API publique de GitHub. Pas de suivi, pas de scripts tiers.
- Sauvegardez tout ce que vous avez configuré (disposition, indicateurs, scripts, dessins, alertes, notes, liste de suivi) dans un fichier JSON et restaurez-le dans ce navigateur ou un autre, depuis la boîte de dialogue **Data**. Les clés API et les fichiers CSV importés sont exclus.
- Partagez un graphique par lien : symbole, unité de temps, type de graphique, indicateurs et dessins, plus les scripts et la disposition multigraphique si vous le choisissez. Le lien contient le graphique lui-même. Voir [Partager un graphique](README.md#share-a-chart). Le même popover fournit un iframe qui affiche le graphique sur un blog ou une page de documentation, voir [Intégrer un graphique](README.md#embed-a-chart).
- Scripts : écrivez vos propres indicateurs en Kandle Script, avec un éditeur sous le graphique et 16 scripts d'exemple. Les scripts peuvent lire d'autres unités de temps et d'autres symboles avec `request.security`.
- Backtests de stratégies : écrivez un script de stratégie, voyez ses trades sur le graphique, et obtenez le bénéfice net, le drawdown, le taux de réussite, une courbe de capital et la liste des trades.
- Alertes sur des niveaux de prix, des lignes dessinées et des valeurs d'indicateurs, avec notifications du navigateur.
- Replay de barres pour parcourir l'historique une bougie à la fois.
- 1, 2 ou 4 graphiques à l'écran, chacun avec son propre symbole, unité de temps et indicateurs.
- Une liste de suivi à côté des graphiques avec les prix en direct et la variation sur 24 heures pour les cryptos, et la variation depuis la clôture précédente pour les actions et le forex. Cliquez sur un symbole pour l'ouvrir.
- Un serveur MCP pour que les agents IA lisent le graphique, dessinent dessus, définissent des alertes et fassent des captures d'écran.

L'Ichimoku Cloud et un profil de volume : le profil de volume couvre les barres à l'écran et se met à jour quand vous faites défiler et zoomez.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT en 4H avec l'Ichimoku Cloud et un profil de volume des barres visibles" width="900">

## Sources de données

| Source | Marchés | Clé requise | Mises à jour |
| --- | --- | --- | --- |
| Binance | Crypto | Non | En direct |
| Coinbase | Crypto | Non | En direct |
| Bybit | Crypto | Non | En direct |
| OKX | Crypto | Non | En direct |
| Kraken | Crypto | Non | En direct. L'historique est limité aux 720 dernières barres par unité de temps. |
| Twelve Data | Actions, ETF, forex, crypto | Clé gratuite | En direct pour les symboles que votre offre diffuse, sinon actualisé une fois par minute |
| Alpaca | Actions et ETF américains | ID et secret de clé gratuits | En direct depuis le flux IEX (le volume ne couvre que les trades IEX) |
| Polygon | Actions, ETF, forex, crypto, indices | Clé gratuite | Fin de journée avec l'offre gratuite, marqué Delayed |
| CSV | Vos propres données | Non | Jamais. Voir [Import CSV](#import-csv) |

Gestion des clés :

- Les clés restent dans ce navigateur. Elles sont enregistrées dans le stockage local sous `kandle:apikey:<source>` et ne sont jamais envoyées ailleurs qu'à l'API du fournisseur concerné. Kandle n'a pas de serveur.
- Les clés passent dans les en-têtes de requête quand le fournisseur le permet. Le websocket de Twelve Data n'accepte la clé que dans son URL, qui ne va qu'à Twelve Data.
- **Remove key** dans la boîte de dialogue Data la supprime du navigateur.

Les données de marché viennent directement de l'API publique officielle de chaque fournisseur, dans votre navigateur. Kandle ne les stocke ni ne les redistribue, et les conditions de chaque fournisseur s'appliquent.

## Scripts

Kandle Script vous permet d'écrire vos propres indicateurs et de tester des stratégies. Il est compatible avec le langage de script que la plupart des utilisateurs de graphiques connaissent déjà, si bien que de nombreux scripts d'indicateurs existants fonctionnent avec peu de changements, voire aucun.

Cliquez sur **Scripts** (ou appuyez sur `Alt+S`) pour ouvrir l'éditeur sous le graphique. Écrivez un script, ou choisissez-en un dans **Examples**, et appuyez sur `Ctrl+Enter` (`Cmd+Enter` sur Mac) pour l'ajouter au graphique. Les erreurs sont soulignées pendant la frappe, avec la ligne, la colonne et le message sous l'éditeur. Choisissez un script dans la liste en haut à gauche de l'éditeur pour le modifier plus tard.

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

Les scripts avec `overlay = true` se dessinent sur le graphique des prix ; les autres ont leur propre panneau. Les entrées apparaissent dans la boîte de dialogue **Indicators**, où vous pouvez les modifier sans toucher au code. Les scripts et leurs valeurs d'entrée sont enregistrés avec votre disposition.

### Stratégies et backtests

Déclarez un script avec `strategy()` au lieu de `indicator()` et il devient un backtest. Les ordres passés avec `strategy.entry`, `strategy.exit` et `strategy.close` sont exécutés par un émulateur de courtier sur les barres chargées dans le graphique. Chaque exécution est dessinée sur le graphique des prix sous forme de flèche avec le nom de son signal, avec une ligne en pointillés de l'entrée à la sortie (verte pour un gain, rouge pour une perte). L'onglet **Strategy** sous le graphique propose deux vues :

- **Overview** : bénéfice net, trades clôturés, pourcentage de trades gagnants, profit factor, drawdown maximal, trade moyen, ratio de Sharpe et buy and hold, la courbe de capital face au buy and hold, et un tableau avec les gains et pertes bruts, les gains et pertes moyens et les plus importants, et les commissions payées.
- **List of trades** : chaque trade avec sa direction, son signal d'entrée et de sortie, l'heure et le prix, la quantité, le profit, le profit cumulé, le run-up et le drawdown.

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

Les valeurs de l'appel `strategy()` sont les valeurs par défaut du script. Pour en essayer d'autres sans modifier le code, ouvrez la boîte de dialogue **Indicators** : une stratégie a un groupe **Backtest settings** sous ses entrées, avec le capital initial, la taille d'ordre et son type, la commission et son type, le slippage en ticks, le pyramiding, et l'exécution des ordres au marché à la clôture de la barre. Un changement relance le backtest, et les trades sur le graphique et l'onglet **Strategy** suivent. Les réglages modifiés sont mis en évidence et enregistrés avec la disposition comme les valeurs d'entrée, et **Reset** revient aux valeurs du script.

Les règles d'exécution des ordres, les groupes d'ordres, les règles de risque et la façon dont les chiffres sont mesurés sont décrits dans le [README en anglais](README.md#strategies-and-backtesting).

### Autres symboles et unités de temps

`request.security(symbol, timeframe, expression, gaps, lookahead)` renvoie la valeur de `expression` calculée sur une autre unité de temps, ou sur un autre symbole de la source de données du graphique.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

Le symbole et l'unité de temps doivent rester les mêmes pendant toute l'exécution, car Kandle charge les données avant l'exécution du script. Ils peuvent être des chaînes, des entrées (`input.symbol`, `input.timeframe`, `input.string`), des variables définies une seule fois sur l'une de ces valeurs, ou du texte assemblé à partir d'elles, comme `"BINANCE:" + sym`. Tout ce qui peut changer d'une barre à l'autre, comme `close > open ? "ETHUSDT" : "SOLUSDT"`, produit l'erreur "request.security needs constant symbol and timeframe". Un script peut demander jusqu'à 5 paires symbole et unité de temps différentes ; une entrée compte pour une paire, quelle que soit sa valeur.

Pas de lookahead par défaut. Avec `lookahead = barmerge.lookahead_off`, une barre du graphique reçoit la valeur de la dernière barre demandée qui était clôturée à la clôture de la barre du graphique. Sur un graphique 1H, une valeur journalière change à la dernière barre horaire de chaque jour, et les barres qui la précèdent montrent la veille. L'historique ne voit jamais de données futures. Seule la barre la plus récente du graphique, tant que le jour en cours se forme, affiche la valeur de ce jour au fur et à mesure.

La syntaxe complète, les fonctions intégrées et ce qui n'est pas encore pris en charge sont décrits dans [Autres symboles et unités de temps](README.md#other-symbols-and-timeframes) et [Ce qui est pris en charge](README.md#what-is-supported) du README en anglais.

## Import CSV

Chargez vos propres données OHLCV : cliquez sur **Import CSV** dans la recherche de symboles ou dans la carte CSV de la boîte de dialogue **Data** et choisissez un fichier, ou déposez un fichier sur le graphique. Kandle le lit dans votre navigateur et affiche ce qu'il a trouvé, vous donnez un nom au jeu de données, et il s'ouvre sur le graphique. Rien n'est envoyé. Les jeux de données sont enregistrés dans l'IndexedDB de ce navigateur (jusqu'à 2 millions de barres chacun et environ 500 Mo au total, donc une année de barres d'une minute, environ 525 000, tient). Les données ne sont jamais mises à jour, donc les alertes sur un graphique CSV ne se déclenchent jamais. Les formats de fichier acceptés sont décrits dans [Import CSV](README.md#csv-import) du README en anglais.

## Limitations

- **Alertes.** Les alertes sont enregistrées dans votre navigateur et vérifiées sur les données en direct tant qu'un onglet Kandle est ouvert ; elles ne s'exécutent pas quand l'onglet est fermé.
- **Disponibilité des exchanges.** Elle dépend de votre région ; pour Binance, l'application utilise d'abord les hôtes de données de marché publiques.
- **Exécutions des stratégies.** Kandle n'a pas de données à l'intérieur d'une barre, il suppose donc que le prix va de l'ouverture au plus proche du plus haut et du plus bas, puis à l'autre, puis à la clôture (le plus haut en premier quand les deux sont à égale distance). Quand une même barre touche à la fois le stop et l'objectif d'une sortie, c'est le niveau le plus proche de l'ouverture qui est exécuté. C'est une hypothèse, et un trade réel sur une telle barre aurait pu aller dans l'autre sens.
- **Pas encore pris en charge.** Les fonctions `request.*` autres que `request.security` (comme `request.security_lower_tf` et `request.financial`), les objets de dessin (`label`, `line`, `box`, `table`), les types définis par l'utilisateur et les enums, `import`, `matrix` et `map`, et les remplissages en dégradé. L'utilisation de l'un d'eux produit une erreur claire « not supported yet » qui désigne la ligne.

## Exécuter en local

Node.js 22.12 ou plus récent et pnpm sont requis.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

Autres commandes :

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## Contribuer

Il vous manque quelque chose ? Dites-le-nous dans [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22), ou ouvrez un [rapport de bug](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) ou une [discussion](https://github.com/Kernel-Hunter/kandle/discussions). Les rapports de bugs, nouveaux indicateurs, sources de données et fonctions de script sont les bienvenus. [CONTRIBUTING.md](CONTRIBUTING.md) décrit l'installation, l'organisation du code et ce qu'une pull request doit contenir.

Les traductions sont les bienvenues. Les corrections de locuteurs natifs sont bienvenues sous forme de pull requests ; le README en anglais fait foi.

## Licence

MIT. Voir [LICENSE](LICENSE).

Les graphiques sont dessinés avec [KLineChart](https://github.com/klinecharts/KLineChart), sous licence Apache-2.0. L'éditeur de scripts utilise [CodeMirror](https://codemirror.net), sous licence MIT. Leurs notices se trouvent dans `public/third-party-notices.txt`.

Créé par [Karim Masmoudi](https://github.com/Kernel-Hunter). Si Kandle vous est utile, une étoile aide d'autres personnes à le trouver.

Les traductions sont les bienvenues. Les corrections de locuteurs natifs sont bienvenues sous forme de pull requests ; le README en anglais fait foi.
