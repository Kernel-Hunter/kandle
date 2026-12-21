[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | **한국어** | [Español](README.es.md) | [Português (Brasil)](README.pt-BR.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [العربية](README.ar.md)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kernel-hunter-kandle-ea7fb3ab/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kernel-hunter-kandle-ea7fb3ab)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img alt="Kandle: 브라우저에서 쓰는 무료 오픈 소스 차트. AI 에이전트가 차트를 읽고 그릴 수 있습니다" src="docs/readme/banner-light.png">
</picture>

<p align="center">
  <a href="https://kernel-hunter.github.io/kandle/"><b>앱 열기</b></a> ·
  <a href="#ai-에이전트와-함께-사용하기">에이전트 연결</a> ·
  <a href="#스크립트">스크립트 문서</a> ·
  <a href="https://github.com/Kernel-Hunter/kandle/releases">릴리스</a>
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Kernel-Hunter/kandle"><img alt="Kernel-Hunter/kandle MCP server" src="https://glama.ai/mcp/servers/Kernel-Hunter/kandle/badges/score.svg"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Kernel-Hunter/kandle?color=22ab94"></a>
  <a href="https://github.com/Kernel-Hunter/kandle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Kernel-Hunter/kandle?color=22ab94"></a>
</p>

> 요약 번역본입니다. 전체 내용과 기준 문서는 [English README](README.md)이며, 세부 참조 섹션은 이 문서에 포함하지 않았습니다.

**Kandle**은 브라우저에서 실행되는 무료 오픈 소스 차트 앱으로, 암호화폐, 주식, 외환을 지원합니다. 계정이 필요 없고 Kandle 자체 서버도 없습니다. 시세 데이터는 각 제공자에서 브라우저로 직접 전달되고, 차트, 스크립트, API 키는 로컬 스토리지에 저장됩니다. MCP 서버도 함께 제공하므로 Claude Code, Codex, Cursor, Gemini CLI가 차트를 읽고, 가격 수준을 그리고, 지표를 추가하고, 스크립트를 실행하는 모습을 직접 볼 수 있습니다.

<p align="center">
  <img src="docs/demo.gif" alt="에이전트가 BTC/USDT를 읽고 저항선과 지지 구간을 표시한 뒤 RSI를 추가하고 EMA 교차 스크립트를 실행하는 모습" width="900">
</p>

<p align="center"><sub>MCP로 연결된 에이전트가 저항선과 지지 구간을 표시하고, RSI를 추가하고, EMA 교차 스크립트를 실행합니다.</sub></p>

## 차별점

- **무료, 가입 불필요, 브라우저에서 실행.** 계정도, 자체 서버도 없습니다. 차트, 스크립트, 키는 로컬 스토리지에 저장됩니다.
- **키 없이 쓰는 실시간 거래소 데이터.** Binance, Coinbase, Bybit, OKX, Kraken의 데이터가 브라우저로 바로 스트리밍됩니다.
- **AI 에이전트가 차트에 직접 그릴 수 있습니다.** `kandle-mcp`는 28개의 도구를 제공합니다. 캔들과 지표 읽기, 가격 수준과 피보나치 되돌림 그리기, 알림 설정, 스크립트 실행, 스크린샷 촬영이 가능하며, 그 과정을 직접 볼 수 있습니다.
- **`ta.*` 함수를 쓰는 스크립트.** 차트 아래 편집기에서 Kandle Script로 지표와 전략을 작성합니다(`ta.sma`, `ta.ema`, `ta.rsi`, `ta.crossover` 등).
- **브라우저 없이 반복할 수 있는 백테스트.** `pnpm backtest`는 CSV 파일에 전략을 실행하고 `trades.csv`와 `summary.json`을 작성합니다. [examples/backtest](examples/backtest)를 참고하세요.
- **직접 작성할 수 있는 차트 링크.** `?symbol=ETHUSDT&tf=4h&ind=RSI`로 차트가 열리므로, 사람이나 채팅 어시스턴트가 앱 없이도 링크를 만들 수 있습니다. [링크를 직접 작성하기](README.md#write-a-link-by-hand)를 참고하세요.
- **심볼 비교와 메모.** 다른 시장을 최대 5개까지 퍼센트 스케일로 차트 위에 겹쳐 그리고, 관심 종목 목록 아래에 심볼별 메모를 남길 수 있습니다.

## 시작하기

**[kernel-hunter.github.io/kandle](https://kernel-hunter.github.io/kandle/)**을 여세요. 설치할 것이 없고, 5개 거래소의 실시간 암호화폐 데이터를 키 없이 사용할 수 있습니다. 아무 글자나 입력하면 심볼을 검색하고, `/`를 누르면 지표, `Alt+S`를 누르면 스크립트 편집기가 열립니다.

직접 복사본을 실행하려면 [로컬에서 실행하기](#로컬에서-실행하기)를 참고하세요.

## AI 에이전트와 함께 사용하기

Kandle은 MCP 서버 `kandle-mcp`를 제공합니다. 에이전트가 이 서버를 시작하면, 브라우저의 Kandle 탭이 `127.0.0.1`의 WebSocket으로 서버에 연결합니다. Node.js 22.12 이상이 필요합니다.

Claude Code의 경우:

```sh
claude mcp add kandle -- npx -y \
  --package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz \
  kandle-mcp
```

다른 에이전트는 아래에 있습니다. 설정 후에는 "BTC에서 마지막 스윙 고점과 저점을 표시하고 그 사이에 피보나치 되돌림을 그려 줘"처럼 요청하면 됩니다.

### 설정 방법

1. 에이전트에 서버를 추가합니다(위의 명령 또는 아래 스니펫 사용).
2. 에이전트에게 Kandle 페어링 코드를 요청합니다. 에이전트가 `get_bridge_status`를 호출해 `K7QD-9MXR-2HPA` 같은 코드를 보여 줍니다.
3. Kandle 상단 바에서 **Agent**를 클릭하고, 코드를 붙여 넣은 뒤 **Agent bridge**를 켭니다. 에이전트가 연결되면 버튼의 점이 초록색으로 바뀝니다.

코드는 브라우저와 `~/.kandle/bridge-token`에 저장되므로 페어링은 한 번만 하면 됩니다. [호스팅 앱](https://kernel-hunter.github.io/kandle/)과 직접 실행한 복사본 모두에서 동작합니다. 호스팅 앱에서는 브라우저가 페이지의 로컬 네트워크 기기 접근을 허용할지 물을 수 있습니다. 페이지가 `127.0.0.1`의 `kandle-mcp`와 통신할 수 있도록 허용하세요.

**Claude Desktop**

[kandle-mcp-0.20.0.mcpb](https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.mcpb)를 내려받아 열면 서버가 설치됩니다.

**Codex**

`~/.codex/config.toml`에 다음을 추가합니다.

```toml
[mcp_servers.kandle]
command = "npx"
args = ["-y", "--package=https://github.com/Kernel-Hunter/kandle/releases/download/v0.20.0/kandle-mcp-0.20.0.tgz", "kandle-mcp"]
```

**Cursor와 Gemini CLI**

Cursor는 `~/.cursor/mcp.json`(또는 프로젝트의 `.cursor/mcp.json`), Gemini CLI는 `~/.gemini/settings.json`에 다음을 추가합니다.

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

**기타 클라이언트, 업데이트, 클론에서 실행**

Kandle은 [MCP Registry](https://registry.modelcontextprotocol.io/)에 `io.github.Kernel-Hunter/kandle`로 등록되어 있어, 레지스트리를 탐색하는 클라이언트에서 찾을 수 있습니다.

`npx`는 GitHub 릴리스에서 `kandle-mcp`를 실행합니다. Kandle의 새 버전이 나오면 URL의 버전을 바꾸세요. 앱이 서버보다 새 버전이면 `get_bridge_status`가 에이전트에게 알려 줍니다.

클론에서 직접 실행하려면 `pnpm install && pnpm build`를 실행한 뒤, 에이전트가 `node /path/to/kandle/packages/mcp/bin/kandle-mcp.js`를 가리키도록 설정하세요.

28개 도구의 전체 목록은 [영문 README](README.md#use-it-with-your-ai-agent)에 있습니다.

[`skills/kandle/SKILL.md`](skills/kandle/SKILL.md)는 차트 분석 워크플로를 담은 에이전트 스킬입니다. 지지선과 저항선, 추세, 지표 합치, 설명을 곁들인 차트 주석 달기를 다룹니다. 에이전트의 스킬 폴더에 복사해 두세요(Claude Code는 `~/.claude/skills/kandle/`).

### 보안 모델

브리지는 직접 켜기 전까지 꺼져 있고, `127.0.0.1`에서만 수신하며, 모든 연결에 페어링 코드가 필요합니다.

- 브리지는 `127.0.0.1`에서만 수신합니다. 다른 기기에서는 접근할 수 없습니다.
- 앱이 서버에 연결하며 그 반대는 아닙니다. 연결은 **Agent bridge**를 켠 뒤에만 이루어집니다. 기본값은 꺼짐이고 언제든 끌 수 있습니다.
- 모든 연결은 먼저 페어링 코드를 보내야 합니다. 코드에는 약 59비트의 무작위성이 있고, 상수 시간으로 비교되며, 서버는 틀린 코드가 5번 들어오면 1분 동안 코드를 받지 않습니다.
- 서버는 `localhost`, `127.0.0.1`, `[::1]`에서 제공되지 않은 웹 페이지의 WebSocket 연결을 거부합니다. 따라서 방문한 웹사이트가 포트를 추측해도 연결할 수 없습니다. `https://kernel-hunter.github.io`의 호스팅 앱은 예외적으로 허용됩니다. 직접 호스팅한 복사본 같은 다른 출처는 `KANDLE_ALLOWED_ORIGINS`로 추가합니다.
- 서버는 `Host` 헤더가 루프백 주소가 아닌 요청을 거부하며, 이는 DNS 리바인딩을 막습니다.
- 에이전트는 도구가 허용하는 일만 할 수 있습니다. 차트 데이터 읽기, 심볼, 차트 유형, 지표, 그림, 알림, 리플레이, 레이아웃, 관심 종목 목록 변경, 차트 스크린샷 촬영, 공유 링크 생성이 가능합니다. 다른 탭, 사용자의 파일, 브라우저 스토리지는 읽을 수 없습니다.

더 자세한 내용은 [영문 README](README.md#security-model)에 있습니다.

에이전트가 요청에 따라 가격 수준을 차트에 그립니다. 여기서는 120봉 고점과, 그 고점에서 120봉 저점까지의 피보나치 되돌림입니다.

<img src="docs/screenshot-agent.png" alt="에이전트가 BTC/USDT 차트에 120봉 고점과 저점, 피보나치 되돌림, 메모를 표시한 모습" width="900">

## 기능

- **키 없이 쓰는 실시간 암호화폐.** Binance, Coinbase, Bybit, OKX, Kraken을 지원하며, 과거 데이터는 REST로, 업데이트는 websocket으로 받습니다.
- **주식, ETF, 외환.** 무료 API 키로 Twelve Data, Alpaca, Polygon을 쓰거나, 직접 가져온 [CSV 파일](#csv-가져오기)을 사용합니다.
- **36개 지표와 기본 그리기 도구.** 일목균형표(Ichimoku Cloud), 거래량 프로파일, 추세선, 채널, 피보나치 되돌림, 가격 범위, 메모가 있습니다.
- **직접 만드는 스크립트.** 차트 아래 편집기에서 Kandle Script로 지표를 작성하며, 예제 16개와 `request.security`를 지원합니다. [스크립트](#스크립트)를 참고하세요.
- **전략 백테스트.** 차트 위의 거래, 순이익, 드로다운, 승률, 자산 곡선, 모든 거래를 확인할 수 있습니다. [전략과 백테스트](#전략과-백테스트)를 참고하세요.
- **심볼 비교.** ETH와 SOL을 BTC 위에 겹치는 것처럼, 다른 시장을 최대 5개까지 퍼센트 스케일로 차트 위에 그립니다. [심볼 비교](README.md#compare-symbols)를 참고하세요.
- **알림, 바 리플레이, 최대 4개 차트.** [알림](README.md#alerts), [바 리플레이](README.md#bar-replay), [레이아웃](README.md#layouts)을 참고하세요.
- **공유 링크와 임베드.** 링크에 차트 자체가 담기고, iframe으로 어떤 페이지에든 실시간 차트를 넣을 수 있습니다. [차트 공유](README.md#share-a-chart)를 참고하세요.
- **에이전트 브리지.** 차트 읽기, 그리기, 심볼 비교, 알림 설정, 스크립트 실행, 스크린샷 촬영을 위한 28개의 MCP 도구입니다. [위 섹션](#ai-에이전트와-함께-사용하기)을 참고하세요.

전체 기능 목록에서 발췌했습니다.

- 키 없이 쓰는 Binance, Coinbase, Bybit, OKX, Kraken 공개 시세 데이터의 실시간 암호화폐 캔들. 과거 데이터는 REST로 불러오고 업데이트는 websocket으로 스트리밍됩니다.
- Twelve Data, Alpaca, Polygon의 미국 및 해외 주식, ETF, 외환(본인의 무료 API 키 사용). [데이터 소스](#데이터-소스)를 참고하세요.
- CSV 파일로 가져온 자체 OHLCV 데이터(브라우저에 보관). [CSV 가져오기](#csv-가져오기)를 참고하세요.
- 선택한 소스의 심볼 검색. Crypto, Stock, ETF, Forex, Index, CSV 배지가 표시됩니다.
- 타임프레임: 1m, 5m, 15m, 1H, 4H, 1D, 1W. 왼쪽으로 스크롤하면 더 오래된 과거 데이터를 불러옵니다.
- 차트를 위아래로 끌어 가격 스케일을 바꾸지 않고 이동할 수 있습니다. 가격 축을 더블 클릭하면 자동 범위로 돌아갑니다.
- 차트 유형: 캔들, 속이 빈 캔들, 바(OHLC), 선, 영역, 하이킨 아시. 가격 스케일은 일반, 로그, 퍼센트 중에서 고릅니다. 레이아웃의 각 차트는 자신의 설정을 따로 유지합니다. 하이킨 아시는 바를 그리는 방식만 바꿉니다. 지표, 스크립트, 백테스트, 알림, 에이전트 도구는 계속 실제 가격을 사용하며, 범례에는 하이킨 아시 값이 별도의 줄로 표시됩니다.
- 36개 지표를 차트에 원하는 만큼 올릴 수 있습니다. MA, EMA, SMA, WMA, HMA, Bollinger Bands, Donchian Channel, VWAP, Supertrend, Parabolic SAR, Ichimoku Cloud, Volume Profile, Volume, MACD, RSI, Stochastic RSI, KDJ, ATR, OBV, CCI, DMI/ADX, Williams %R, ROC, Momentum, TRIX, Awesome Oscillator 등이 있으며, 모든 파라미터를 수정할 수 있습니다.
- 마지막 캔들 앞쪽까지 구름을 그리는 Ichimoku Cloud와, 화면에 보이는 바의 거래량 프로파일(최대 거래량 가격과 가치 영역 표시). 프로파일은 스크롤하고 확대하거나 축소할 때마다 갱신됩니다.
- 그리기 도구: 추세선, 레이, 연장선, 수평선과 수평 레이, 수직선, 평행 채널, 사각형, 피보나치 되돌림, 가격 범위, 텍스트 메모, 가격 라벨. 그림을 선택해 이동하거나 삭제할 수 있습니다. 선택 사항인 마그넷은 점을 캔들 가격에 맞춰 줍니다.
- 심볼, 타임프레임, 차트 유형, 가격 스케일, 테마, 지표, 그림(심볼별로 저장)은 새로고침해도 그대로 돌아옵니다.
- 다크 테마와 라이트 테마.
- 대부분의 동작에 키보드 단축키가 있습니다. 앱에서 `?`를 누르면 전체를 볼 수 있습니다.
- 차트를 PNG 이미지로 내보내기.
- 실제로 사용한 뒤(세 번째 방문 또는 약 1분간 활발히 사용한 시점)에 GitHub 별을 요청하는 알림이 한 번 표시됩니다. 첫 로드 시, 그리기나 리플레이 중, 대화 상자 위에는 나타나지 않으며, 약 9초 동안 표시되고 나중에 알림 버튼을 제공합니다. 그 버튼을 누르거나 무시하면 세 번 더 방문하거나 3일이 지난 시점 중 빠른 때에 한 번 다시 나타납니다. 지금은 안 함, Esc, 별 버튼, 두 번째 시간 초과는 알림을 영구히 끝냅니다. 단축키 대화 상자(`?`)에는 눈에 띄지 않는 Star on GitHub 링크가 남아 있습니다. 버튼은 저장소를 새 탭에서 열고, 별 개수는 GitHub 공개 API에서 가져옵니다. 추적도, 서드파티 스크립트도 없습니다.
- 설정한 모든 것(레이아웃, 지표, 스크립트, 그림, 알림, 메모, 관심 종목 목록)을 **Data** 대화 상자에서 JSON 파일로 백업하고, 이 브라우저나 다른 브라우저에서 복원할 수 있습니다. API 키와 가져온 CSV 파일은 포함되지 않습니다.
- 차트를 링크로 공유: 심볼, 타임프레임, 차트 유형, 지표, 그림이 담기며, 선택하면 스크립트와 다중 차트 레이아웃도 포함됩니다. 링크에 차트 자체가 담깁니다. [차트 공유](README.md#share-a-chart)를 참고하세요. 같은 팝오버에서 블로그나 문서 페이지에 차트를 표시하는 iframe도 받을 수 있습니다. [차트 임베드](README.md#embed-a-chart)를 참고하세요.
- 스크립트: 차트 아래 편집기와 16개의 예제 스크립트로 Kandle Script 지표를 직접 작성합니다. 스크립트는 `request.security`로 다른 타임프레임과 다른 심볼을 읽을 수 있습니다.
- 전략 백테스트: 전략 스크립트를 작성하면 차트에서 거래를 보고, 순이익, 드로다운, 승률, 자산 곡선, 거래 목록을 얻습니다.
- 가격 수준, 그려 둔 선, 지표 값에 대한 알림과 브라우저 알림.
- 캔들을 하나씩 넘기며 과거를 따라가는 바 리플레이.
- 화면에 1개, 2개, 4개의 차트를 표시하며, 각 차트는 자신의 심볼, 타임프레임, 지표를 가집니다.
- 차트 옆의 관심 종목 목록에 실시간 가격과 24시간 등락률(암호화폐), 전일 종가 대비 등락률(주식, 외환)이 표시됩니다. 심볼을 클릭하면 열립니다.
- AI 에이전트가 차트를 읽고, 그리고, 알림을 설정하고, 스크린샷을 찍을 수 있게 하는 MCP 서버.
- 데스크톱, 태블릿, 휴대폰에서 동작합니다. 좁은 화면에서는 상단 바에 심볼, 타임프레임, 가격만 남기고 나머지 도구는 ... 메뉴로 옮겨집니다.

볼륨 프로파일은 화면에 보이는 바를 대상으로 하며, 스크롤하고 확대하거나 축소할 때마다 갱신됩니다.

<img src="docs/screenshot-ichimoku.png" alt="BTC/USDT 4H 차트의 일목균형표(Ichimoku Cloud)와 화면에 보이는 바의 거래량 프로파일" width="900">

## 데이터 소스

상단 바의 **Data**를 클릭하면 모든 소스를 확인하고, 키를 추가하고, 테스트할 수 있습니다. 심볼 검색에서는 결과 위에서 소스를 고릅니다.

| 소스 | 시장 | 키 필요 여부 | 업데이트 |
| --- | --- | --- | --- |
| Binance | 암호화폐 | 아니요 | 실시간 |
| Coinbase | 암호화폐 | 아니요 | 실시간 |
| Bybit | 암호화폐 | 아니요 | 실시간 |
| OKX | 암호화폐 | 아니요 | 실시간 |
| Kraken | 암호화폐 | 아니요 | 실시간. 과거 데이터는 타임프레임별 최근 720봉으로 제한됩니다. |
| Twelve Data | 주식, ETF, 외환, 암호화폐 | 무료 키 | 요금제에서 스트리밍하는 심볼은 실시간, 그 외는 1분마다 갱신 |
| Alpaca | 미국 주식, ETF | 무료 키 ID와 시크릿 | IEX 피드 기준 실시간(거래량은 IEX 거래만 포함) |
| Polygon | 주식, ETF, 외환, 암호화폐, 지수 | 무료 키 | 무료 요금제는 장 마감 기준이며 Delayed로 표시 |
| CSV | 직접 가져온 데이터 | 아니요 | 갱신 없음. [CSV 가져오기](#csv-가져오기)를 참고하세요 |

키 처리 방식:

- 키는 이 브라우저에만 남습니다. 로컬 스토리지의 `kandle:apikey:<source>`에 저장되며, 해당 제공자의 API 외에는 어디에도 전송되지 않습니다. Kandle에는 서버가 없습니다.
- 제공자가 허용하는 경우 키는 요청 헤더에 담깁니다. Twelve Data websocket은 URL에 담긴 키만 받으며, 이 URL은 Twelve Data로만 전송됩니다.
- **Data** 대화 상자의 **Remove key**는 브라우저에서 키를 삭제합니다.

시세 데이터는 각 제공자의 공식 공개 API에서 브라우저로 바로 전달됩니다. Kandle은 이를 저장하거나 재배포하지 않으며, 각 제공자의 약관이 적용됩니다.

## 스크립트

Kandle Script로 직접 지표를 작성하고 전략을 백테스트할 수 있습니다. 대부분의 차트 사용자에게 익숙한 스크립트 언어와 호환되므로, 기존 지표 스크립트 중 상당수가 수정 없이 또는 약간의 수정만으로 실행됩니다.

**Scripts**(또는 `Alt+S`)를 클릭하면 차트 아래에 편집기가 열립니다. 스크립트를 작성하거나 **Examples**에서 하나를 고른 뒤 `Ctrl+Enter`(Mac에서는 `Cmd+Enter`)를 누르면 차트에 추가됩니다. 오류는 입력하는 동안 밑줄로 표시되고, 편집기 아래에 줄, 열, 메시지가 나타납니다. 나중에 수정하려면 편집기 왼쪽 위의 목록에서 스크립트를 고르세요.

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

`overlay = true`인 스크립트는 가격 차트 위에 그려지고, 나머지는 별도의 패널을 가집니다. 입력값은 **Indicators** 대화 상자에 나타나며, 코드를 건드리지 않고 바꿀 수 있습니다. 스크립트와 입력값은 레이아웃과 함께 저장됩니다.

### 전략과 백테스트

`indicator()` 대신 `strategy()`로 스크립트를 선언하면 백테스트가 됩니다. `strategy.entry`, `strategy.exit`, `strategy.close`로 낸 주문은 차트에 불러온 바를 대상으로 브로커 에뮬레이터가 체결합니다. 각 체결은 가격 차트에 신호 이름이 붙은 화살표로 그려지고, 진입에서 청산까지 점선이 이어집니다(이익은 초록, 손실은 빨강). 차트 아래의 **Strategy** 탭에는 두 가지 보기가 있습니다.

- **Overview**: 순이익, 청산된 거래 수, 수익 거래 비율, 프로핏 팩터, 최대 드로다운, 평균 거래, 샤프 비율, 매수 후 보유 성과와 이를 비교한 자산 곡선, 그리고 총이익과 총손실, 평균 및 최대 수익과 손실, 지불한 수수료를 담은 표를 보여 줍니다.
- **List of trades**: 방향, 진입 및 청산 신호, 시간과 가격, 수량, 수익, 누적 수익, 런업, 드로다운을 포함한 모든 거래를 보여 주며, 거래를 클릭하면 차트가 그 위치로 이동합니다.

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

`strategy()` 호출의 값은 스크립트의 기본값입니다. 코드를 수정하지 않고 다른 값을 시험하려면 **Indicators** 대화 상자를 여세요. 전략에는 입력값 아래에 **Backtest settings** 그룹이 있어 초기 자본, 주문 크기와 그 유형, 수수료와 그 유형, 틱 단위 슬리피지, 피라미딩, 시장가 주문을 바 종가에 체결할지 여부를 설정할 수 있습니다. 값을 바꾸면 백테스트가 다시 실행되고, 차트의 거래와 **Strategy** 탭도 따라서 바뀝니다. 변경한 설정은 강조 표시되고 입력값처럼 레이아웃과 함께 저장되며, **Reset**을 누르면 스크립트에 적힌 값으로 돌아갑니다.

주문 체결 규칙, 주문 그룹, 리스크 규칙, 수치 산출 방식은 [영문 README](README.md#strategies-and-backtesting)에 있습니다.

### 다른 심볼과 타임프레임

`request.security(symbol, timeframe, expression, gaps, lookahead)`는 다른 타임프레임이나, 차트 데이터 소스의 다른 심볼에서 계산한 `expression`의 값을 반환합니다.

```
//@version=5
indicator("Daily EMA trend", overlay = true)
dailyEma = request.security(syminfo.tickerid, "D", ta.ema(close, 20))
ethClose = request.security("ETHUSDT", "60", close)
plot(dailyEma, "Daily EMA", color.orange, 2, plot.style_stepline)
```

심볼과 타임프레임은 Kandle이 스크립트 실행 전에 데이터를 불러오기 때문에 실행 내내 같아야 합니다. 문자열, 입력(`input.symbol`, `input.timeframe`, `input.string`), 이 중 하나로 한 번 설정한 변수, 또는 `"BINANCE:" + sym`처럼 이들을 이어 붙인 텍스트를 쓸 수 있습니다. `close > open ? "ETHUSDT" : "SOLUSDT"`처럼 바마다 바뀔 수 있는 값은 "request.security needs constant symbol and timeframe" 오류를 냅니다. 스크립트는 서로 다른 심볼과 타임프레임 쌍을 최대 5개까지 요청할 수 있으며, 입력은 담긴 값이 무엇이든 한 쌍으로 계산됩니다.

기본적으로 룩어헤드는 없습니다. `lookahead = barmerge.lookahead_off`에서 차트 바는 그 바가 닫힐 때 이미 닫혀 있던 마지막 요청 바의 값을 받습니다. 1H 차트에서 일봉 값은 매일 마지막 1시간 바에서 바뀌고, 그 앞의 바들은 전날 값을 보여 줍니다. 과거 구간은 이후 데이터를 보지 않습니다.

`request.security`의 나머지 규칙과 지원 범위는 [다른 심볼과 타임프레임](README.md#other-symbols-and-timeframes)과 [지원 범위](README.md#what-is-supported)를 참고하세요.

## CSV 가져오기

직접 가진 OHLCV 데이터를 불러옵니다. 심볼 검색의 **Import CSV** 또는 **Data** 대화 상자의 CSV 카드를 클릭해 파일을 고르거나, 차트에 파일을 끌어다 놓으세요. Kandle이 브라우저에서 파일을 읽어 찾은 내용을 보여 주고, 데이터셋에 이름을 붙이면 차트에 열립니다. 업로드되는 것은 없습니다.

데이터셋은 이 브라우저의 IndexedDB에 저장됩니다(데이터셋당 최대 200만 봉, 전체 약 500 MB이므로 1분봉 1년치, 약 525,000봉이 들어갑니다). 데이터는 갱신되지 않으므로 CSV 차트의 알림은 절대 울리지 않습니다. 허용되는 형식은 [CSV 가져오기](README.md#csv-import)를 참고하세요.

## 제한 사항

- **알림:** 알림은 브라우저에 저장되며 Kandle 탭이 열려 있는 동안 실시간 데이터와 대조됩니다. 탭을 닫으면 실행되지 않습니다.
- **거래소 이용 가능 여부:** 거래소 이용 가능 여부는 지역에 따라 다릅니다. Binance의 경우 앱은 공개 시세 데이터 호스트를 먼저 사용합니다.
- **전략 체결:** Kandle에는 바 내부 데이터가 없으므로, 가격이 시가에서 고가와 저가 중 더 가까운 쪽으로, 이어서 다른 쪽으로, 그다음 종가로 움직였다고 가정합니다(두 값이 같은 거리면 고가가 먼저). 한 바가 청산의 손절가와 목표가를 모두 건드리면 시가에 더 가까운 수준이 체결됩니다. 이는 가정이며, 그런 바에서의 실제 거래는 다르게 흘러갔을 수 있습니다.
- **아직 지원하지 않는 기능:** `request.security` 외의 `request.*` 함수(`request.security_lower_tf`, `request.financial` 등), 그리기 객체(`label`, `line`, `box`, `table`), 사용자 정의 타입과 enum, `import`, `matrix`, `map`, 그라데이션 채우기. 이를 사용하면 해당 줄을 가리키는 "not supported yet" 오류가 명확하게 표시됩니다.

## 로컬에서 실행하기

Node.js 22.12 이상과 pnpm이 필요합니다.

```sh
git clone https://github.com/Kernel-Hunter/kandle.git
cd kandle
pnpm install
pnpm dev
```

그런 다음 Vite가 출력하는 URL(보통 http://localhost:5173)을 여세요.

기타 명령:

```sh
pnpm test     # unit tests
pnpm build    # type check, production build in dist/, and build kandle-mcp
pnpm preview  # serve the production build
pnpm mcp      # build and run kandle-mcp (normally your agent runs it)
```

## 기여하기

필요한 기능이 없나요? [What should Kandle do next?](https://github.com/Kernel-Hunter/kandle/issues/22)에 알려 주시거나 [버그 리포트](https://github.com/Kernel-Hunter/kandle/issues/new?template=bug_report.yml) 또는 [토론](https://github.com/Kernel-Hunter/kandle/discussions)을 열어 주세요. 버그 리포트, 새 지표, 데이터 소스, 스크립트 함수를 환영합니다. [CONTRIBUTING.md](CONTRIBUTING.md)에 환경 설정, 코드 위치, 풀 리퀘스트에 필요한 사항이 정리되어 있습니다.

번역을 환영합니다. 원어민의 수정 제안은 풀 리퀘스트로 보내 주세요. 기준 문서는 영문 README입니다.

## 라이선스

MIT. [LICENSE](LICENSE)를 참고하세요.

차트는 Apache-2.0 라이선스의 [KLineChart](https://github.com/klinecharts/KLineChart)로 그립니다. 스크립트 편집기는 MIT 라이선스의 [CodeMirror](https://codemirror.net)를 사용합니다. 두 라이브러리의 고지문은 `public/third-party-notices.txt`에 있습니다.

제작: [Karim Masmoudi](https://github.com/Kernel-Hunter). Kandle이 도움이 되셨다면, 별을 눌러 주시면 다른 사람들이 찾는 데 도움이 됩니다.

번역을 환영합니다. 원어민의 수정 제안은 풀 리퀘스트로 보내 주세요. 기준 문서는 영문 README입니다.
