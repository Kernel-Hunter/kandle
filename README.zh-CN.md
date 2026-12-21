[English](README.md) | **简体中文** | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle：免费、开源的浏览器图表工具，你的 AI 助手可以直接读取和画线" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>打开应用</b></a> ·
  <a href="#连接-ai-助手">连接 AI 助手</a> ·
  <a href="#脚本">脚本说明</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">版本发布</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> 精简翻译。完整且以其为准的版本是[英文 README](README.md)，深入的参考章节未收录。

**Kandle 是一款免费、开源的图表应用，支持加密货币、股票和外汇，在浏览器中运行。** 无需注册账号，Kandle 也没有自己的服务器：行情数据从各数据提供商直接发送到你的浏览器，图表、脚本和 API key 都保存在本地存储中。它还自带 MCP 服务器，Claude Code、Codex、Cursor 或 Gemini CLI 可以读取图表、画出价位、添加指标、运行脚本，你可以在旁边实时看到每一步。

<p align="center">
  <img src="docs/demo.gif" alt="AI 助手读取 BTC/USDT，标出阻力位和支撑区，添加 RSI 并运行 EMA 交叉脚本" width="900">
</p>

<p align="center"><sub>通过 MCP 连接的 AI 助手标出阻力位和支撑区，添加 RSI，并运行 EMA 交叉脚本。</sub></p>

## 有什么不同

- **免费，无需注册，在浏览器中运行。** 没有账号，也没有我们的服务器。图表、脚本和密钥都保存在本地存储中。
- **无需密钥的实时交易所数据。** Binance、Coinbase、Bybit、OKX 和 Kraken 的数据直接发送到你的浏览器。
- **AI 助手可以直接在你的图表上画线。** `kandle-mcp` 提供 28 个工具：读取 K 线和指标、画水平线和斐波那契回撤、设置提醒、运行脚本、截图，你可以实时看到每一步。
- **带 `ta.*` 函数的脚本。** 在图表下方的编辑器中用 Kandle Script 编写指标和策略（`ta.sma`、`ta.ema`、`ta.rsi`、`ta.crossover` 等）。
- **不需要浏览器的可重复回测。** `pnpm backtest` 在 CSV 文件上运行策略，并写出 `trades.csv` 和 `summary.json`。见 [examples/backtest](examples/backtest)。
- **可以手写的图表链接。** `?symbol=ETHUSDT&tf=4h&ind=RSI` 就能打开图表，人或聊天助手不用打开应用也能生成链接。见[英文 README 中的说明](README.md#write-a-link-by-hand)。
- **对比品种和每个品种的笔记。** 在图表上以百分比刻度叠加最多 5 个其他市场，并在自选列表下为每个品种记笔记。

## 快速开始

打开 **[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**。无需安装，来自五家交易所的实时加密货币数据不需要密钥。输入任意字母即可搜索品种，按 `/` 打开指标，按 `Alt+S` 打开脚本编辑器。

想运行自己的副本，见[本地运行](#本地运行)。

## 连接 AI 助手

Kandle 自带 MCP 服务器 `kandle-mcp`。由你的 AI 助手启动它，浏览器中的 Kandle 标签页通过 `127.0.0.1` 上的 WebSocket 连接到它。需要 Node.js 22.12 或更高版本。

Claude Code：

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

其他助手见下文。然后可以直接说：“在 BTC 上标出最近的波段高点和低点，并在两者之间画斐波那契回撤。”

### 设置

1. 把服务器添加到你的助手（上面的命令，或下面的配置片段）。
2. 向助手要 Kandle 的配对码。它会调用 `get_bridge_status`，并显示类似 `K7QD-9MXR-2HPA` 的代码。
3. 在 Kandle 中点击顶部栏的 **Agent**，粘贴配对码，再打开 **Agent bridge**。助手连接成功后，按钮上的圆点会变绿。

配对码保存在浏览器和 `~/.kandle/bridge-token` 中，所以只需配对一次。在线版和你自己运行的副本都可以使用。使用在线版时，浏览器可能会询问该页面是否可以访问本地网络设备，请允许，这样页面才能连接到 `127.0.0.1` 上的 `kandle-mcp`。

**Claude Desktop：** 下载 [kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb) 并打开即可安装服务器。

**Codex：** 在 `~/.codex/config.toml` 中添加：

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor 和 Gemini CLI：** Cursor 使用 `~/.cursor/mcp.json`（或项目中的 `.cursor/mcp.json`），Gemini CLI 使用 `~/.gemini/settings.json`：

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

Kandle 已收录在 [MCP Registry](https://registry.modelcontextprotocol.io/)，名称为 `io.github.Kernel-Hunter/kandle`，因此可以浏览注册表的客户端能找到它。

`npx` 会从 GitHub 发布版运行 `kandle-mcp`。Kandle 发布新版本后，修改 URL 中的版本号即可；当应用比它的服务器新时，`get_bridge_status` 会告诉你的助手。想从克隆的仓库运行，使用 `pnpm install && pnpm build`，并让助手指向 `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`。

全部 28 个工具见[英文 README](README.md#use-it-with-your-ai-agent)。

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md) 是一个带图表分析流程的助手技能：支撑阻力、趋势、指标共振，以及给图表加注释并说明原因。把它复制到助手的技能目录即可（Claude Code 是 `~/.claude/skills/kandle/`）。

### 安全模型

桥接服务默认关闭，只监听 `127.0.0.1`，每个连接都需要配对码。

- 桥接服务只监听 `127.0.0.1`，其他机器无法访问。
- 由应用连接服务器，而不是反过来，而且只有在你打开 **Agent bridge** 之后才会连接。它默认关闭，你可以随时关掉。
- 每个连接都必须先发送配对码。配对码约有 59 位随机性，以恒定时间比较，输错 5 次后服务器会在一分钟内不再接受配对码。
- 服务器会拒绝不是来自 `localhost`、`127.0.0.1` 或 `[::1]` 的网页发起的 WebSocket 连接，所以即使你访问的网站猜到了端口也无法连接。`https://kernel-hunter.github.io` 上的在线版同样被允许。其他来源（例如你自己部署的副本）可以用 `KANDLE_ALLOWED_ORIGINS` 添加。
- 助手只能做工具允许的事：读取图表数据，修改品种、图表类型、指标、画线、提醒、回放、布局和自选列表，给图表截图，生成分享链接。它无法读取其他标签页、你的文件或浏览器存储。

更多细节见[英文 README](README.md#security-model)。

AI 助手根据要求在图表上画出价位：这里是 120 根 K 线的最高点，以及从它到 120 根 K 线最低点的斐波那契回撤。

<img src="docs/screenshot-agent.png" alt="AI 助手在 BTC/USDT 上标出了 120 根 K 线的最高点和最低点、斐波那契回撤和一条注释" width="900">

## 功能

- 来自 Binance、Coinbase、Bybit、OKX 和 Kraken 公开行情接口的实时加密货币 K 线，无需密钥。历史数据通过 REST 加载，更新通过 websocket 推送。
- 使用你自己的免费 API key，通过 Twelve Data、Alpaca 或 Polygon 查看美股及全球股票、ETF 和外汇。见[英文 README 的数据源部分](README.md#data-sources)。
- 从 CSV 文件导入你自己的 OHLCV 数据，保存在你的浏览器中。见[导入 CSV](#导入-csv)。
- 周期：1m、5m、15m、1H、4H、1D、1W。向左滚动可加载更早的历史数据。
- 图表类型：蜡烛图、空心蜡烛图、美国线（OHLC）、折线图、面积图和平均 K 线（Heikin Ashi），价格坐标可选普通、对数或百分比。布局中的每个图表各自保留设置。平均 K 线只改变画法，指标、脚本、回测、提醒和 AI 工具仍使用真实价格，图例会在单独一行显示平均 K 线的数值。
- 36 个内置指标，数量不限，所有参数都可以修改：MA、EMA、SMA、WMA、HMA、布林带、唐奇安通道、VWAP、Supertrend、抛物线 SAR、一目均衡表、成交量分布、成交量、MACD、RSI、随机 RSI、KDJ、ATR、OBV、CCI、DMI/ADX、威廉指标 %R、ROC、动量、TRIX、动量震荡指标（Awesome Oscillator）等。
- 一目均衡表（Ichimoku）的云带会画到最新一根 K 线之后；成交量分布（Volume Profile）统计当前屏幕上的 K 线，标出成交量最大的价位（POC）和价值区域，滚动或缩放时自动更新。
- 画线工具：趋势线、射线、延长线、水平线和水平射线、垂直线、平行通道、矩形、斐波那契回撤、价格区间、文字标注和价格标签。选中画线后可以移动或删除。可选的磁吸功能会把点吸附到 K 线价格上。
- 深色和浅色主题。
- 大多数操作都有键盘快捷键，在应用中按 `?` 可以查看全部。
- 图表可导出为 PNG 图片。
- 一次性的 GitHub 星标提示：在你真正使用之后（第三次访问，或累计活跃使用约一分钟）才出现。首次加载、画线或回放期间、有对话框时都不会出现，约显示九秒，并提供“稍后提醒”。选择它或不予理会，提示会在之后三次访问或三天（以先到者为准）后再出现一次。点“暂不”、按 Esc、点星标按钮或第二次超时后不再出现。键盘快捷键对话框（按 ?）里始终保留一个不显眼的“Star on GitHub”链接。按钮会在新标签页打开仓库，星标数来自 GitHub 的公开 API。没有跟踪，也不加载第三方脚本。
- 备份：在 **Data** 对话框中把你的设置（布局、指标、脚本、画线、提醒、笔记和自选列表）导出为 JSON 文件，并在这个或另一个浏览器中恢复。API 密钥和导入的 CSV 文件不包含在内。
- 分享图表：生成一个链接，包含品种、周期、图表类型、指标和画线，也可以选择包含脚本和多图布局。链接本身就携带图表。见[英文 README 的分享部分](README.md#share-a-chart)。同一个弹窗还能生成 iframe，用来在博客或文档页面中显示图表，见[嵌入图表](README.md#embed-a-chart)。
- 脚本：用 Kandle Script 编写自己的指标，编辑器在图表下方，带 16 个示例脚本。脚本可以用 `request.security` 读取其他周期和其他品种。
- 策略回测：编写策略脚本，在图表上查看成交，并得到净利润、回撤、胜率、资金曲线和交易列表。
- 价格、画线和指标数值提醒，通过浏览器通知发出。
- K 线回放：逐根查看历史行情。
- 1、2 或 4 个图表同屏，每个图表有自己的品种、周期和指标。
- 图表旁的自选列表：加密货币显示实时价格和 24 小时涨跌幅，股票和外汇显示相对前一日收盘价的涨跌幅。点击品种即可打开。
- MCP 服务器，让 AI 助手读取图表、在图上画线、设置提醒和截图。

BTC/USDT 4 小时图上的一目均衡表和可见区间成交量分布。

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT 4 小时图上的一目均衡表和可见区间成交量分布" width="900">

## 数据源

点击顶部栏的 **Data** 可以查看所有数据源、添加密钥并测试。在品种搜索中，在结果上方选择数据源。

| 数据源 | 市场 | 是否需要密钥 | 更新方式 |
| --- | --- | --- | --- |
| Binance | 加密货币 | 否 | 实时 |
| Coinbase | 加密货币 | 否 | 实时 |
| Bybit | 加密货币 | 否 | 实时 |
| OKX | 加密货币 | 否 | 实时 |
| Kraken | 加密货币 | 否 | 实时。每个周期的历史数据仅限最近 720 根 K 线。 |
| Twelve Data | 股票、ETF、外汇、加密货币 | 免费密钥 | 你的套餐支持推送的品种为实时，其余每分钟刷新一次 |
| Alpaca | 美股和 ETF | 免费 key ID 和 secret | 来自 IEX 数据源的实时数据（成交量只包含 IEX 的成交） |
| Polygon | 股票、ETF、外汇、加密货币、指数 | 免费密钥 | 免费套餐只有日终数据，标注为 Delayed |
| CSV | 你自己的数据 | 否 | 不更新。见[导入 CSV](#导入-csv) |

密钥的处理方式：

- 密钥只保存在这个浏览器里，以 `kandle:apikey:<source>` 为名存放在本地存储中，除了发给对应数据提供商自己的 API 外，不会发送到任何地方。Kandle 没有服务器。
- 在提供商允许的情况下，密钥放在请求头中。Twelve Data 的 websocket 只接受把密钥放在 URL 里，这个 URL 只会发给 Twelve Data。
- 在 Data 对话框中点击 **Remove key** 即可从浏览器中删除密钥。

行情数据在你的浏览器中直接来自各数据提供商的官方公开 API。Kandle 不存储也不转发这些数据，并适用各提供商自己的条款。

## 脚本

Kandle Script 可以编写自己的指标和回测策略。它兼容大多数图表用户熟悉的脚本语言，很多现有的指标脚本几乎不用修改就能运行。

点击 **Scripts**（或按 `Alt+S`）打开图表下方的编辑器。可以自己写脚本，也可以从 **Examples** 里选一个，按 `Ctrl+Enter`（Mac 上是 `Cmd+Enter`）添加到图表。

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

带有 `overlay = true` 的脚本画在价格图上，其他脚本有自己的窗格。输入项显示在 **Indicators** 对话框中，不用改代码就能修改。脚本及其输入值会随你的布局一起保存。

### 策略和回测

用 `strategy()` 代替 `indicator()` 声明脚本，它就变成回测。通过 `strategy.entry`、`strategy.exit` 和 `strategy.close` 下的订单，由撮合模拟器在图表已加载的 K 线上成交。图表下方的 **Strategy** 标签页有两个视图：

- **Overview**：净利润、已平仓交易数、盈利比例、盈亏比、最大回撤、平均每笔交易、夏普比率和买入持有，以及资金曲线与买入持有的对比，还有总盈利和总亏损、平均和最大盈亏、已付手续费的表格。
- **List of trades**：每笔交易的方向、入场和出场信号、时间和价格、数量、盈亏、累计盈亏、最大浮盈和回撤。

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

`strategy()` 调用里的值是脚本的默认值。想不改代码就尝试其他值，打开 **Indicators** 对话框：策略的输入项下面有一个 **Backtest settings** 分组，包含初始资金、下单数量及其类型、手续费及其类型、以跳动点数计的滑点、加仓次数，以及市价单按收盘价成交。修改后会重新运行回测，图表上的成交和 **Strategy** 标签页随之更新。修改过的设置会高亮显示，并像输入值一样随布局保存，**Reset** 会恢复为脚本里的值。

订单成交规则、订单组、风控规则和各项指标的计算方式见[英文 README](README.md#strategies-and-backtesting)。

### 其他品种和周期

`request.security(symbol, timeframe, expression, gaps, lookahead)` 返回在另一个周期，或在图表数据源的另一个品种上计算出的 `expression` 的值。

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

品种和周期在整个运行过程中必须保持不变，因为 Kandle 会在脚本运行前加载数据。它们可以是字符串、输入项（`input.symbol`、`input.timeframe`、`input.string`）、只赋值一次的变量，或由它们拼接成的文本，例如 `"BINANCE:" + sym`。任何会随 K 线变化的值，例如 `close > open ? "ETHUSDT" : "SOLUSDT"`，都会报错 “request.security needs constant symbol and timeframe”。一个脚本最多可以请求 5 组不同的品种和周期，一个输入项无论取什么值都只算一组。

默认不使用未来数据。使用 `lookahead = barmerge.lookahead_off` 时，图表上的每根 K 线得到的是它收盘时已经收盘的最后一根被请求 K 线的值。在 1H 图上，日线的值在每天的最后一根小时 K 线上才会变化，之前的 K 线显示前一天的值。历史上不会看到后面的数据。只有最新的一根 K 线会显示当天正在形成的值。

详见[英文 README](README.md#other-symbols-and-timeframes)，支持的语法和函数列表见[这里](README.md#what-is-supported)。

## 导入 CSV

在品种搜索或 **Data** 对话框的 CSV 卡片中点击 **Import CSV** 并选择文件，或者把文件拖到图表上，即可导入你自己的 OHLCV 数据。Kandle 在浏览器中读取文件并显示识别结果，你为数据集命名后，它就会在图表上打开。不会上传任何内容。

数据集保存在这个浏览器的 IndexedDB 中（每个最多 200 万根 K 线，总共约 500 MB，所以一年的 1 分钟 K 线，约 52.5 万根，可以放下）。早期版本保存在本地存储中的数据集会在首次使用时自动迁移。如果浏览器没有 IndexedDB，则退回到本地存储，上限为每个 2.5 MB、总共 4 MB。数据不会更新，所以 CSV 图表上的提醒永远不会触发。支持的文件格式见[英文 README](README.md#csv-import)。

## 限制

- 提醒：提醒保存在你的浏览器中，只有在 Kandle 标签页打开时才会用实时数据检查；标签页关闭后不会运行。
- 交易所是否可用取决于你所在的地区；对于 Binance，应用会先使用公开行情主机。
- 策略成交：Kandle 没有 K 线内部的数据，因此假设价格从开盘价先走向离开盘价较近的高点或低点，再走向另一个，最后到收盘价（两者距离相同时先高点）。当一根 K 线同时触及某个出场的止损和止盈时，离开盘价较近的价位成交。这是一个假设，这样的 K 线上真实的交易可能走向相反。
- 暂不支持：`request.security` 以外的 `request.*` 函数（例如 `request.security_lower_tf` 和 `request.financial`）、绘图对象（`label`、`line`、`box`、`table`）、用户定义类型和枚举、`import`、`matrix` 和 `map`，以及渐变填充。使用其中任何一项都会得到指向对应行的明确“暂不支持”错误。

### 导入你的交易

在 **Data** 对话框的 CSV 卡片中点击 **Import trades** 选择文件，即可把你自己的成交以箭头的形式显示在当前主图的品种上（买入为 K 线下方的蓝色上箭头，卖出为上方的粉色下箭头，和策略回测使用的箭头相同）。文件需要有表头，必须包含 `time` 和 `side`（`buy`、`sell`、`long`、`short`，也可以是 `b`、`s`，不分大小写），可选 `price`、`qty` 和 `label` 列，顺序不限。时间格式与上面的 CSV 导入相同，不带时区的时间按 UTC 处理。箭头按时间对应到 K 线，所以在任何周期上都能对齐：1m 图上每笔交易一个箭头，1H 图上同一小时内的交易每个方向合并为一个箭头。`price` 是箭头指向的位置，缺省时买入指向 K 线最低价、卖出指向最高价；标签显示 `label`，没有则显示 `qty`。每个品种最多 20,000 笔，数据只保存在浏览器本地，刷新后仍在，再次打开 **Import trades** 即可替换或移除。和导入的 CSV 文件一样，它们不包含在 JSON 备份中。详见 [English README](README.md#importing-your-trades)。

```csv
time,side,price,qty,label
2024-03-05 14:31:12,buy,64210.5,0.25,breakout
2024-03-05 15:02:40,sell,64388.0,0.25,take profit
```

## 本地运行

需要 Node.js 22.12 或更高版本，以及 pnpm。

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

其他命令：

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## 参与贡献

缺少什么功能？欢迎在 [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22) 中告诉我们，或者提交 [bug 报告](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml)或发起[讨论](https://github.com/Kernel-Hunter/kandle/discussions)。欢迎提交 bug 报告、新指标、数据源和脚本函数。[CONTRIBUTING.md](CONTRIBUTING.md) 说明了环境搭建、各部分代码的位置，以及 pull request 的要求。

欢迎提交翻译。欢迎母语使用者通过 pull request 提出更正；英文 README 是翻译的依据。

## 许可证

MIT，见 [LICENSE](LICENSE)。

图表使用 [KLineChart](https://github.com/klinecharts/KLineChart) 绘制，许可证为 Apache-2.0。脚本编辑器使用 [CodeMirror](https://codemirror.net)，许可证为 MIT。它们的声明见 `public/third-party-notices.txt`。

作者是 [Karim Masmoudi](https://github.com/Kernel-Hunter)。如果 Kandle 对你有用，点一个星标能帮助更多人发现它。

欢迎提交翻译。欢迎母语使用者通过 pull request 提出更正；英文 README 是翻译的依据。
