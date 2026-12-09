# Repeatable backtest example

Runs a Kandle Script strategy on a CSV file with no browser and no network, then writes every trade to `trades.csv` and the settings and summary to `summary.json`.

```sh
pnpm install
pnpm backtest
```

The output goes to `examples/backtest/out/`. The files in `examples/backtest/expected/` are the output of the same command, committed so you can diff them. A test (`tests/backtestExample.test.ts`) fails if the engine stops producing them.

Use your own script or data:

```sh
pnpm backtest -- --script my.kscript --csv my.csv --out out --mintick 0.01
```

## What is in the run

- Strategy: `donchian.kscript`, a 20 bar channel breakout with a 10 bar exit channel, long and short. It is the "Donchian breakout strategy" example in the app, plus a guard so it does not trade during the channel warm-up. It is a demo of the engine, not a recommendation, and it loses a little money on this data.
- Data: `btcusdt-1d.csv`, 1,000 daily BTCUSDT candles from Binance public market data, 2023-01-01 to 2025-09-26. Times are UTC bar opens. The file is a fixed snapshot, so the result does not change over time.

## Assumptions

| | |
|---|---|
| Capital and size | 10,000 start, each entry sizes to 100% of equity at the fill price. No leverage and no margin calls. Quantities are not rounded to lot sizes. |
| Signal timing | The script runs once at the close of each bar. An order placed on a bar fills on a later bar. |
| Fills | Stop and market orders fill 2 ticks worse than their price (`slippage = 2`, tick 0.01). Limit orders fill at their price. A stop whose price is already passed at the open (a gap) fills at the open. |
| Fees | 0.05% of the order value, charged on every entry and every exit. |
| Inside a bar | Kandle has no tick data. It assumes price went from the open to the nearer of the high and the low, then to the other one, then to the close. When one bar touches both an entry and an exit level, the result depends on that assumption. |
| Funding, spreads, order book depth | Not modelled. |
| Position | One position at a time (`pyramiding = 0`). An entry in the opposite direction closes the open position and opens the new one. |

The full list is in the [How orders fill](../../README.md#strategies-and-backtesting) section of the main README.
