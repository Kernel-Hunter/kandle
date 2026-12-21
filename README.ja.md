[English](README.md) | [简体中文](README.zh-CN.md) | **日本語** | [한국어](README.ko.md) | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: ブラウザで使える無料のオープンソースチャート。AIエージェントがチャートを読み、描き込めます" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>アプリを開く</b></a> ·
  <a href="#aiエージェントで使う">エージェントを接続する</a> ·
  <a href="#スクリプト">スクリプトのドキュメント</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">リリース</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> 抄訳版です。詳細なリファレンス部分は含んでいません。完全な正式版は[English README](README.md)です。

**Kandle** は、暗号資産・株式・為替向けの無料のオープンソースチャートアプリで、ブラウザ上で動作します。アカウントは不要で、Kandle 独自のサーバーもありません。マーケットデータは各プロバイダーから直接ブラウザに届き、チャート、スクリプト、API キーはローカルストレージに保存されます。MCP サーバーも付属しているため、Claude Code、Codex、Cursor、Gemini CLI から、チャートの読み取り、水平線などの描画、インジケーターの追加、スクリプトの実行を、画面を見ながら行えます。

<p align="center">
  <img src="docs/demo.gif" alt="エージェントが BTC/USDT を読み取り、レジスタンスとサポートゾーンを描き、RSI を追加して EMA クロスのスクリプトを実行する様子" width="900">
</p>

<p align="center"><sub>MCP で接続したエージェントが、レジスタンスとサポートゾーンを描き、RSI を追加して EMA クロスのスクリプトを実行します。</sub></p>

## 特長

- **無料、サインアップ不要、ブラウザで動作。** アカウントも専用サーバーもありません。チャート、スクリプト、キーはローカルストレージに保存されます。
- **キー不要のリアルタイム取引所データ。** Binance、Coinbase、Bybit、OKX、Kraken のデータがブラウザへ直接ストリーミングされます。
- **AI エージェントがチャートに描き込めます。** `kandle-mcp` には 28 個のツールがあり、ローソク足やインジケーターの読み取り、水平線やフィボナッチ・リトレースメントの描画、アラートの設定、スクリプトの実行、スクリーンショットの取得ができます。その様子をそのまま見ていられます。
- **`ta.*` 関数によるスクリプト。** チャート下のエディターで、Kandle Script(`ta.sma`、`ta.ema`、`ta.rsi`、`ta.crossover` など)を使ってインジケーターやストラテジーを書けます。
- **ブラウザなしで繰り返せるバックテスト。** `pnpm backtest` は CSV ファイルに対してストラテジーを実行し、`trades.csv` と `summary.json` を書き出します。[examples/backtest](examples/backtest) を参照してください。
- **手で書けるチャートリンク。** `?symbol=ETHUSDT&tf=4h&ind=RSI` でチャートが開くので、人でもチャットアシスタントでも、アプリなしでリンクを作れます。[リンクを手で書く](README.md#write-a-link-by-hand)を参照してください。
- **銘柄の比較とメモ。** 最大 5 つの他の市場を、パーセント表示でチャートに重ねて描画できます。ウォッチリストの下には銘柄ごとにメモを残せます。

## はじめに

**[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)** を開いてください。インストールは不要で、5 つの取引所の暗号資産ライブデータはキーなしで使えます。任意の文字を入力すると銘柄を検索でき、`/` でインジケーター、`Alt+S` でスクリプトエディターが開きます。

自分用のコピーを動かすには、[ローカルで実行する](#ローカルで実行する)を参照してください。

## AIエージェントで使う

Kandle には MCP サーバー `kandle-mcp` が付属しています。エージェントがこれを起動し、ブラウザ上の Kandle タブが `127.0.0.1` の WebSocket 経由で接続します。Node.js 22.12 以降が必要です。

Claude Code の場合:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

ほかのエージェントの設定は以下のとおりです。接続したら、「BTC の直近のスイングハイとスイングローに印を付けて、その間にフィボナッチ・リトレースメントを引いて」のように頼んでみてください。

### セットアップ

1. エージェントにサーバーを追加します(上のコマンド、または下のスニペットを使います)。
2. エージェントに Kandle のペアリングコードを尋ねます。エージェントが `get_bridge_status` を呼び、`K7QD-9MXR-2HPA` のようなコードを表示します。
3. Kandle の上部バーで **Agent** をクリックし、コードを貼り付けて **Agent bridge** をオンにします。エージェントが接続されると、ボタンの点が緑に変わります。

コードはブラウザと `~/.kandle/bridge-token` に保存されるため、ペアリングは一度だけで済みます。[ホスト版アプリ](https://kernel-hunter.github.io/kandle/)でも、自分で動かしているコピーでも使えます。ホスト版アプリでは、ローカルネットワーク上のデバイスへのアクセスを許可するかどうかをブラウザが尋ねることがあります。ページが `127.0.0.1` の `kandle-mcp` と通信できるよう、許可してください。

**Claude Desktop**

[kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) をダウンロードして開くと、サーバーがインストールされます。

**Codex**

`~/.codex/config.toml` に次を追加します。

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor と Gemini CLI**

Cursor は `~/.cursor/mcp.json`(プロジェクト内の `.cursor/mcp.json` でも可)、Gemini CLI は `~/.gemini/settings.json` に次を追加します。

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

Kandle は [MCP Registry](https://registry.modelcontextprotocol.io/) に `io.github.Kernel-Hunter/kandle` として登録されているため、レジストリを参照できるクライアントから見つけられます。

`npx` は GitHub のリリースから `kandle-mcp` を実行します。Kandle の新しいバージョンが出たら URL 内のバージョンを変更してください。アプリがサーバーより新しい場合は、`get_bridge_status` がエージェントに知らせます。

クローンから実行するには、`pnpm install && pnpm build` を実行し、エージェントが `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js` を指すように設定します。

28 個のツールすべての一覧は、[English README](README.md#use-it-with-your-ai-agent) に載っています。

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) は、チャート分析のワークフローをまとめたエージェントスキルです。サポートとレジスタンス、トレンド、インジケーターの重なり、説明付きのチャート注釈を扱います。エージェントのスキルフォルダにコピーしてください(Claude Code では `~/.claude/skills/kandle/`)。

### セキュリティモデル

ブリッジはオンにするまで無効で、`127.0.0.1` でのみ待ち受け、接続のたびにペアリングコードを必要とします。

- ブリッジは `127.0.0.1` でのみ待ち受けます。ほかのマシンからは到達できません。
- 接続はアプリからサーバーへ向かい、その逆はありません。また **Agent bridge** をオンにしたあとにだけ接続します。デフォルトではオフで、いつでもオフにできます。
- すべての接続は最初にペアリングコードを送る必要があります。コードには約 59 ビットのランダム性があり、定数時間で比較され、5 回間違えるとサーバーは 1 分間コードを受け付けなくなります。
- サーバーは、`localhost`、`127.0.0.1`、`[::1]` から配信されていないウェブページからの WebSocket 接続を拒否します。そのため、閲覧中のウェブサイトがポートを推測しても接続できません。`https://kernel-hunter.github.io` のホスト版アプリは許可されています。自分でホストしたコピーなど、ほかのオリジンは `KANDLE_ALLOWED_ORIGINS` で追加します。
- エージェントはツールで許可されたことしかできません。チャートデータの読み取り、銘柄・チャートタイプ・インジケーター・描画・アラート・リプレイ・レイアウト・ウォッチリストの変更、チャートのスクリーンショット取得、共有リンクの作成です。ほかのタブ、ファイル、ブラウザのストレージは読み取れません。

詳しくは [English README](README.md#security-model) を参照してください。

エージェントにレベルを頼むと、チャート上に描いてくれます。ここでは 120 本の高値と、そこから 120 本の安値までのフィボナッチ・リトレースメントです。

<img src="docs/screenshot-agent.png" alt="エージェントが BTC/USDT に 120 本の高値と安値、フィボナッチ・リトレースメント、メモを描き込んだ様子" width="900">

## 機能

- ライブの暗号資産ローソク足を、Binance、Coinbase、Bybit、OKX、Kraken の公開マーケットデータから、キーなしで取得できます。履歴は REST で読み込まれ、更新は WebSocket でストリーミングされます。
- 米国および世界の株式、ETF、為替を、Twelve Data、Alpaca、Polygon から、自分の無料 API キーで取得できます。[データソース](README.md#data-sources)を参照してください。
- CSV ファイルから、自分の OHLCV データを読み込めます。データはブラウザに保存されます。[CSV のインポート](#csv-のインポート)を参照してください。
- 選んだソースの銘柄検索。Crypto、Stock、ETF、Forex、Index、CSV のバッジが付きます。
- 時間足は 1m、5m、15m、1H、4H、1D、1W です。左へスクロールすると過去の履歴を読み込みます。
- チャートを上下にドラッグすると、価格スケールを変えずに動かせます。価格軸をダブルクリックすると自動レンジに戻ります。
- チャートタイプはローソク足、中空ローソク足、バー(OHLC)、ライン、エリア、平均足で、価格スケールは通常、対数、パーセントから選べます。レイアウト内の各チャートがそれぞれ設定を持ちます。平均足は描画方法を変えるだけです。インジケーター、スクリプト、バックテスト、アラート、エージェントのツールは実際の価格を使い続け、凡例には平均足の値が別の行で表示されます。
- 36 種類のインジケーターを、好きな数だけチャートに表示できます。MA、EMA、SMA、WMA、HMA、ボリンジャーバンド、ドンチャンチャネル、VWAP、スーパートレンド、パラボリック SAR、一目均衡表、ボリュームプロファイル、出来高、MACD、RSI、ストキャスティクス RSI、KDJ、ATR、OBV、CCI、DMI/ADX、Williams %R、ROC、モメンタム、TRIX、オーサムオシレーターなどがあります。すべてのパラメーターを編集できます。
- 一目均衡表は、雲が最新のローソク足より先まで描かれます。ボリュームプロファイルは画面上のバーを対象に、ポイント・オブ・コントロールとバリューエリアを示します。プロファイルはスクロールやズームに合わせて更新されます。
- 描画ツールは、トレンドライン、レイ、延長線、水平線と水平レイ、垂直線、平行チャネル、矩形、フィボナッチ・リトレースメント、プライスレンジ、テキストメモ、価格ラベルです。描画を選択すると、移動や削除ができます。マグネットをオンにすると、点がローソク足の価格に吸着します。
- 銘柄、時間足、チャートタイプ、価格スケール、テーマ、インジケーター、描画(銘柄ごとに保存)は、再読み込み後も復元されます。
- ダークテーマとライトテーマがあります。
- ほとんどの操作にキーボードショートカットがあります。アプリ内で `?` を押すと一覧が表示されます。
- チャートを PNG 画像として書き出せます。
- 実際に使ったあと(3 回目の訪問、または約 1 分の操作後)、GitHub のスターをお願いするプロンプトが一度だけ表示されます。初回の読み込み中、描画やリプレイの最中、ダイアログの上には表示されません。表示時間は約 9 秒で、Remind me later を選べます。それを選ぶか無視した場合は、3 回の訪問後または 3 日後のどちらか早い方に、もう一度だけ表示されます。Not now、Esc、スターボタン、2 回目のタイムアウトのいずれかで、以後は表示されません。控えめな Star on GitHub リンクは、キーボードショートカットのダイアログ(`?` を押す)に残ります。ボタンはリポジトリを新しいタブで開き、スター数は GitHub の公開 API から取得します。トラッキングも、サードパーティのスクリプトもありません。
- 設定したすべて(レイアウト、インジケーター、スクリプト、描画、アラート、メモ、ウォッチリスト)を JSON ファイルにバックアップし、このブラウザでも別のブラウザでも復元できます。操作は **Data** ダイアログから行います。API キーとインポートした CSV ファイルは含まれません。
- チャートをリンクとして共有できます。銘柄、時間足、チャートタイプ、インジケーター、描画に加え、選べばスクリプトとマルチチャートのレイアウトも含まれます。リンク自体がチャートを持っています。[チャートを共有する](README.md#share-a-chart)を参照してください。同じポップオーバーから、ブログやドキュメントのページにチャートを表示する iframe も取得できます。[チャートを埋め込む](README.md#embed-a-chart)を参照してください。
- スクリプト: Kandle Script で独自のインジケーターを書けます。チャート下のエディターと 16 個のサンプルスクリプトがあり、`request.security` で他の時間足や他の銘柄を読み取れます。
- ストラテジーのバックテスト: ストラテジースクリプトを書くと、取引がチャートに表示され、純利益、ドローダウン、勝率、資産曲線、取引一覧が得られます。
- 価格水準、描画した線、インジケーターの値に対するアラートがあり、ブラウザ通知で知らせます。
- バーリプレイで、履歴をローソク足 1 本ずつ進められます。
- 画面上に 1、2、4 つのチャートを表示でき、それぞれが独自の銘柄、時間足、インジケーターを持ちます。
- チャートの隣のウォッチリストには、暗号資産では現在値と 24 時間の変化、株式と為替では前日終値からの変化が表示されます。銘柄をクリックすると開きます。
- AI エージェントがチャートを読み、描き込み、アラートを設定し、スクリーンショットを取れる MCP サーバー。

BTC/USDT 4H に一目均衡表と、表示中のバーのボリュームプロファイルを重ねた例です。ボリュームプロファイルは画面上のバーを対象に、スクロールやズームに合わせて更新されます。

<img src="docs/screenshot-ichimoku.png" alt="一目均衡表と、表示中のバーのボリュームプロファイルを表示した BTC/USDT 4H" width="900">

## データソース

上部バーの **Data** をクリックすると、すべてのソースを確認し、キーを追加してテストできます。銘柄検索では、結果の上でソースを選びます。

| ソース | 市場 | キー | 更新 |
| --- | --- | --- | --- |
| Binance | 暗号資産 | 不要 | ライブ |
| Coinbase | 暗号資産 | 不要 | ライブ |
| Bybit | 暗号資産 | 不要 | ライブ |
| OKX | 暗号資産 | 不要 | ライブ |
| Kraken | 暗号資産 | 不要 | ライブ。履歴は時間足ごとに直近 720 本までです。 |
| Twelve Data | 株式、ETF、為替、暗号資産 | 無料キー | プランがストリーミング対応の銘柄はライブ、それ以外は 1 分ごとに更新 |
| Alpaca | 米国株式と ETF | 無料のキー ID とシークレット | IEX フィードからのライブ(出来高は IEX の約定のみ) |
| Polygon | 株式、ETF、為替、暗号資産、指数 | 無料キー | 無料プランでは日足終値のみで、Delayed と表示されます |
| CSV | 自分のデータ | 不要 | 更新なし。[CSV のインポート](#csv-のインポート)を参照 |

キーの扱い:

- キーはこのブラウザの中に保存されます。ローカルストレージの `kandle:apikey:<source>` に保存され、そのプロバイダー自身の API 以外には送信されません。Kandle にはサーバーがありません。
- プロバイダーが対応している場合、キーはリクエストヘッダーで渡されます。Twelve Data の WebSocket だけは URL にキーを含める方式のみに対応していて、そのキーは Twelve Data にだけ送られます。
- Data ダイアログの **Remove key** で、ブラウザからキーを削除できます。

マーケットデータは、各プロバイダーの公式の公開 API からブラウザへ直接届きます。Kandle はデータを保存も再配布もせず、各プロバイダーの利用規約が適用されます。

## スクリプト

Kandle Script では、独自のインジケーターを書いたり、ストラテジーをバックテストしたりできます。多くのチャート利用者になじみのあるスクリプト言語と互換性があるため、既存のインジケーターのスクリプトの多くが、ほとんど、あるいはまったく変更せずに動きます。

**Scripts**(または `Alt+S`)をクリックすると、チャート下にエディターが開きます。スクリプトを書くか **Examples** から選び、`Ctrl+Enter`(Mac では `Cmd+Enter`)を押すとチャートに追加されます。エラーは入力中に下線で示され、行、列、メッセージがエディターの下に表示されます。あとで切り替えるには、エディター左上のリストからスクリプトを選びます。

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

`overlay = true` のスクリプトは価格チャート上に描画され、それ以外は専用のペインを持ちます。入力は **Indicators** ダイアログに表示され、コードに触れずに変更できます。スクリプトと入力値はレイアウトとともに保存されます。

### ストラテジーとバックテスト

`indicator()` の代わりに `strategy()` でスクリプトを宣言すると、バックテストになります。`strategy.entry`、`strategy.exit`、`strategy.close` で出した注文は、チャートに読み込まれているバーを対象に、ブローカーエミュレーターが約定させます。約定ごとに、シグナル名付きの矢印が価格チャートに描かれ、エントリーからイグジットまで破線が引かれます(勝ちは緑、負けは赤)。チャート下の **Strategy** タブには 2 つのビューがあります。

- **Overview**: 純利益、決済済みトレード数、勝率、プロフィットファクター、最大ドローダウン、平均トレード、シャープレシオ、バイ・アンド・ホールド、バイ・アンド・ホールドと比較した資産曲線を表示します。
- **List of trades**: 全トレードを、売買の方向、エントリーとイグジットのシグナル、時刻と価格、数量、損益、累計損益、ランナップ、ドローダウンとともに一覧表示します。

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

`strategy()` 呼び出しの値は、スクリプトのデフォルトです。コードを編集せずに別の値を試すには **Indicators** ダイアログを開きます。ストラテジーでは入力の下に **Backtest settings** グループがあり、初期資金、注文サイズとその種類、手数料とその種類、スリッページ(ティック数)、ピラミッディング、成行注文をバーの終値で約定させるかどうかを設定できます。変更するとバックテストが再実行され、チャート上の取引と **Strategy** タブもそれに従います。変更した設定は強調表示され、入力値と同様にレイアウトとともに保存されます。**Reset** でスクリプト内の値に戻ります。

注文の約定ルール、注文グループ、リスクルール、数値の算出方法は、[English README](README.md#strategies-and-backtesting) を参照してください。

### 他の銘柄と時間足

`request.security(symbol, timeframe, expression, gaps, lookahead)` は、`expression` を別の時間足、またはチャートのデータソース上の別の銘柄で計算した値を返します。

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

銘柄と時間足は、Kandle がスクリプトの実行前にデータを読み込むため、実行全体を通して同じでなければなりません。文字列、入力(`input.symbol`、`input.timeframe`、`input.string`)、これらのいずれかに一度だけ設定した変数、またはそれらをつないだ文字列(`"BINANCE:" + sym` など)を使えます。`close > open ? "ETHUSDT" : "SOLUSDT"` のように、バーごとに変わりうるものを渡すと、"request.security needs constant symbol and timeframe" というエラーになります。1 つのスクリプトで、最大 5 組の異なる銘柄と時間足のペアを要求できます。入力は、中身が何であっても 1 組として数えられます。

デフォルトではルックアヘッドしません。`lookahead = barmerge.lookahead_off` では、チャートのバーは、そのバーが確定した時点で確定済みだった、要求側の最後のバーの値を受け取ります。1H チャートでは、日足の値はその日の最後の 1 時間足で切り替わり、それ以前のバーには前日の値が表示されます。履歴が後のデータを参照することはありません。

詳しくは [他の銘柄と時間足](README.md#other-symbols-and-timeframes) と [対応している機能](README.md#what-is-supported) を参照してください。

## CSV のインポート

自分の OHLCV データを読み込めます。銘柄検索の **Import CSV**、または **Data** ダイアログの CSV カードをクリックしてファイルを選ぶか、チャートにファイルをドロップします。Kandle はブラウザ内でファイルを読み込んで検出内容を表示し、データセットに名前を付けると、チャートで開きます。アップロードは行われません。

データセットはこのブラウザの IndexedDB に保存されます(1 件あたり最大 200 万本、合計で約 500 MB まで。1 分足 1 年分、約 525,000 本は収まります)。データは更新されないため、CSV チャートに対するアラートは作動しません。対応するファイル形式は [English README](README.md#csv-import) を参照してください。

## 制限事項

- **アラート:** アラートはブラウザに保存され、Kandle のタブが開いている間、ライブデータに対して判定されます。タブを閉じている間は動作しません。
- **取引所の利用可否:** 取引所を利用できるかどうかは地域によって異なります。Binance については、アプリは公開マーケットデータのホストを先に使います。
- **ストラテジーの約定:** Kandle にはバー内のデータがないため、価格はまず始値から高値と安値のうち近い方へ動き、次にもう一方へ、最後に終値へ動くと仮定します(両方が同じ距離のときは高値が先)。1 本のバーがイグジットのストップとターゲットの両方に触れた場合は、始値に近い方の水準で約定します。これは仮定であり、そのようなバーでの実際の取引は逆の結果になっていた可能性があります。
- **未対応の機能:** `request.security` 以外の `request.*` 関数(`request.security_lower_tf` や `request.financial` など)、描画オブジェクト(`label`、`line`、`box`、`table`)、ユーザー定義型と列挙型、`import`、`matrix` と `map`、グラデーション塗りつぶしは、まだ対応していません。これらを使うと、該当する行を指す "not supported yet" エラーが表示されます。

## ローカルで実行する

Node.js 22.12 以降と pnpm が必要です。

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

Vite が表示する URL(通常は http://localhost:5173)を開いてください。

そのほかのコマンド:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## コントリビューション

足りない機能があれば、[What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22) で教えてください。[バグ報告](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml)や[ディスカッション](https://github.com/Kernel-Hunter/kandle/discussions)も歓迎です。バグ報告、新しいインジケーター、データソース、スクリプト関数を歓迎します。セットアップ、コードの場所、プルリクエストに必要なことは [CONTRIBUTING.md](CONTRIBUTING.md) にまとめてあります。

翻訳も歓迎します。ネイティブスピーカーによる修正はプルリクエストで受け付けています。原本は English README です。

## ライセンス

MIT。[LICENSE](LICENSE) を参照してください。

チャートの描画には、Apache-2.0 ライセンスの [KLineChart](https://github.com/klinecharts/KLineChart) を使っています。スクリプトエディターには、MIT ライセンスの [CodeMirror](https://codemirror.net) を使っています。それぞれの著作権表示は `public/third-party-notices.txt` にあります。

作者は [Karim Masmoudi](https://github.com/Kernel-Hunter) です。Kandle が役に立ったら、スターを付けてもらえると、ほかの人が見つけやすくなります。

翻訳を歓迎します。ネイティブスピーカーによる修正はプルリクエストで受け付けています。原本は English README です。
