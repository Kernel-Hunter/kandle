# CCXT markets

Kandle can chart spot and perpetual markets from a read-only CCXT HTTP API. Kandle itself has no server. This source does nothing until you run that HTTP backend yourself and point the chart at it.

Blofin, MEXC and Hyperliquid are built in. The `ccxt` source is Blofin unless a link sets `exchange`. Any other CCXT exchange id works the same way: `?source=ccxt&exchange=kucoin` opens KuCoin as source `ccxt:kucoin`. That is useful when an exchange's own REST API does not send browser CORS headers, so the page cannot call it directly. KuCoin's public market API is one of those. Your backend fetches it and the chart only talks to the backend.

No API key is stored in the browser. The chart only sends GET requests.

## API base

The base URL is chosen in this order:

1. The `ccxtApi` query parameter, when it is allowed (see below).
2. `VITE_CCXT_API_BASE` at build time. This is the only place an arbitrary `https://` backend URL is accepted.
3. `/api/ccxt`.

The default is an absolute path. A subpath build (`BASE_PATH=/kandle/`) still requests `/api/ccxt` on the same origin, so the page and the API can share an origin and avoid browser CORS.

`ccxtApi` on a page or a shared link may only be:

- A path on this origin, such as `/api/ccxt` or `/custom/api`. A value without a leading slash is treated as one (`api/ccxt` becomes `/api/ccxt`).
- An `http` or `https` URL whose host is `localhost`, `127.0.0.1` or `[::1]`, for example `http://127.0.0.1:8788/api/ccxt`.

Anything else in the query is ignored, including a protocol-relative `//host` and an external `https://` URL. A path that contains a tab, newline, carriage return or other control character is ignored, because URL parsers drop those characters and the request could leave this origin. A shared chart must not be able to send the browser at an untrusted server. Put a remote backend in `VITE_CCXT_API_BASE` when you build. A value with a user or password is ignored in both places.

## HTTP contract

`{base}` is the base URL above, with no trailing slash.

`GET {base}/exchanges`

```json
{"exchanges": ["blofin", "mexc", "hyperliquid", "kucoin"], "default": "blofin"}
```

The chart does not call this before loading a symbol. Built-in sources already name their exchange, and `ccxt:<id>` is taken from the link. The route is the discovery document for the same backend. An id is a lowercase CCXT id of at most 32 characters (`kucoin`, `gateio`, `binanceusdm`): letters, digits, `_` and `-`, starting and ending with a letter or digit.

`GET {base}/markets?exchange=blofin`

```json
{"exchange": "kucoin", "markets": [{"symbol": "BTC-USDT", "base": "BTC", "quote": "USDT", "type": "spot", "active": true}, {"symbol": "BTC-USDT", "base": "BTC", "quote": "USDT", "type": "swap", "active": true}]}
```

`type: "spot"` and `type: "swap"` are both listed. `active: false` is skipped. A missing `type` is kept and labelled as a perpetual, which is what a swap-only list already showed. Other types are skipped. Optional `pricePrecision` / `tickSize` and `volumePrecision` / `stepSize` set the price scale. Without them the chart uses 2 and 4 decimals.

If spot and swap already use different symbols (`ETH/USDT` and `ETH/USDT:USDT`), both are kept. If they share one symbol, the swap keeps it so an existing perpetual URL still matches, and the spot symbol becomes `BTC-USDT:spot`. Search shows `BTC/USDT spot` and `BTC/USDT perpetual`. That `:spot` suffix is only for the chart, share links and search. `/ohlcv` and `/ticker` send the backend symbol (`BTC-USDT`) and `type=spot` or `type=swap`.

`type` is `spot` or `swap`. A markets row with no `type` is requested as `swap`.

`GET {base}/ohlcv?exchange=blofin&symbol=BTC-USDT&type=swap&timeframe=5m&limit=500&since=<ms>&until=<ms>`

Spot candles for a shared symbol use the same backend symbol with `type=spot`:

`GET {base}/ohlcv?exchange=blofin&symbol=BTC-USDT&type=spot&timeframe=5m&limit=500`

```json
{"exchange": "blofin", "symbol": "BTC-USDT", "timeframe": "5m", "ohlcv": [[1735689600000, 46100, 46200, 46050, 46150, 12.5]]}
```

Rows are `[timestamp_ms, open, high, low, close, volume]`, sorted ascending. Duplicate timestamps keep the later row.

Timeframes sent to the API are `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`, `1w`. In Kandle the ids are `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1D`, `1W` (the buttons read 1H, 4H, 1D, 1W).

The latest page omits `since` and `until` and should be the most recent `limit` bars (at most 500). Scrolling left asks for the previous page:

- `until` is the open time of the oldest bar already on the chart. It is exclusive: bars at that time are dropped.
- `since` is `until - limit * bar_ms`, so a backend that returns bars forward from `since` still fills that page.

An empty list means there is no older history.

`GET {base}/ticker?exchange=blofin&symbol=BTC-USDT&type=swap`

The spot ticker for that shared symbol is `GET {base}/ticker?exchange=blofin&symbol=BTC-USDT&type=spot`.

```json
{"exchange": "blofin", "symbol": "BTC-USDT", "last": 46150.0, "bid": 46149.5, "ask": 46150.5, "timestamp": 1735689660000}
```

`last` and `timestamp` (milliseconds) are required.

The open chart polls `/ohlcv?limit=2` and `/ticker` every few seconds, folds `last` into the current bar, and stops that poll when the symbol or timeframe changes. HTTP 429 backs off. A JSON body with `error` or `message` is shown on the chart, including when the status is 200.

## Links

Readable links (no drawings):

```
?symbol=BTC-USDT&source=blofin&tf=5m
?symbol=BTC-USDT&source=ccxt&exchange=mexc&tf=30m
?symbol=BTC/USDT&source=hyperliquid&tf=1H
?symbol=BTC-USDT&source=ccxt&exchange=kucoin&tf=5m
```

`source=ccxt` with no `exchange`, or with `exchange=blofin`, opens Blofin. `exchange=mexc` and `exchange=hyperliquid` open those built-in sources. Any other safe id, such as `kucoin`, is stored as `ccxt:kucoin` in the chart and in share links. `exchange` is only applied when `source=ccxt`. A value with a space, a slash, or other punctuation is rejected. `BTC/USDT`, `BTC_USDT` and `BTCUSDT` become `BTC-USDT`.

`tf` accepts the id or the button label in any case: `30m`, `1h`, `1H`, `1d`, `1D`, `1w`, `1W`.

Agents use `kandle-mcp` the same way. `set_symbol` `exchange` is a built-in source id, or `ccxt:<id>` such as `ccxt:kucoin`. `set_timeframe` accepts `30m`. `draw`, `screenshot` and `get_share_link` (with `embed: true`) work on these sources the same way as on Binance. These sources need no key, including inside `?embed=1`. The chart still needs your CCXT HTTP backend.

## Embed a chart that already has levels

An embed is the page with `?embed=1` and the chart in the hash. Add `&theme=light` or `&theme=dark` to fix the colors. Add `&ccxtApi=/api/ccxt` or `&ccxtApi=http://127.0.0.1:8788/api/ccxt` when the API is not the default. An external `https://` value in that query is ignored.

```
https://example.com/kandle/?embed=1#s=<payload>
```

`<payload>` is `j` plus base64url of the UTF-8 JSON below, or `z` plus base64url of that JSON compressed with raw deflate. `j` needs no compression. Base64url uses `-` and `_` and no `=` padding.

The JSON is format version 1:

| Key | Meaning |
| --- | --- |
| `v` | `1` |
| `s` | Source id: `blofin`, `mexc`, `hyperliquid`, `ccxt`, or `ccxt:<exchange>` such as `ccxt:kucoin` |
| `y` | Symbol, such as `BTC-USDT` |
| `t` | Timeframe id: `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1D`, `1W` |
| `d` | Drawings. Each row is `[overlay, [time, price, ...], text]` |

Overlay names:

| Drawing | Overlay name | Points |
| --- | --- | --- |
| Horizontal line | `horizontalStraightLine` | One `[time_ms, price]`. The line spans the chart. The text is kept on the drawing. |
| Text label | `textNote` | One `[time_ms, price]`. The text is drawn on the chart. |

Use a timestamp near the latest bar for each label so the note sits on the candles in view. The same timestamp can anchor the horizontal line.

A setup with entry, stop, two targets, a trigger and an invalidation is twelve numbers and six labels: one horizontal line and one text note per level.

```json
{
  "v": 1,
  "s": "blofin",
  "y": "BTC-USDT",
  "t": "5m",
  "d": [
    ["horizontalStraightLine", [1735689600000, 46150], "Entry"],
    ["textNote", [1735689600000, 46150], "Entry"],
    ["horizontalStraightLine", [1735689600000, 45500], "SL"],
    ["textNote", [1735689600000, 45500], "SL"],
    ["horizontalStraightLine", [1735689600000, 47000], "TP1"],
    ["textNote", [1735689600000, 47000], "TP1"],
    ["horizontalStraightLine", [1735689600000, 47800], "TP2"],
    ["textNote", [1735689600000, 47800], "TP2"],
    ["horizontalStraightLine", [1735689600000, 46220], "Trigger"],
    ["textNote", [1735689600000, 46220], "Trigger"],
    ["horizontalStraightLine", [1735689600000, 45000], "Invalidation"],
    ["textNote", [1735689600000, 45000], "Invalidation"]
  ]
}
```

```python
import base64, json

def b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")

def embed_url(page: str, symbol: str, timeframe: str, levels: list[dict], source: str = "blofin", theme: str | None = None) -> str:
    """levels: {"label": "Entry", "price": 46150.0, "time": 1735689600000}."""
    drawings = []
    for level in levels:
        point = [level["time"], level["price"]]
        drawings.append(["horizontalStraightLine", point, level["label"]])
        drawings.append(["textNote", point, level["label"]])
    wire = {"v": 1, "s": source, "y": symbol, "t": timeframe, "d": drawings}
    payload = "j" + b64url(json.dumps(wire, separators=(",", ":")).encode())
    query = "embed=1" + (f"&theme={theme}" if theme else "")
    base = page.split("#", 1)[0].split("?", 1)[0]
    return f"{base}?{query}#s={payload}"
```

`timeframe` in that JSON is the id (`5m`, `1h`, `1D`), not the button label `1H`. `get_share_link` with `embed: true` returns the same kind of URL for the chart that is open, including drawings already on it.
