// Repeatable headless backtest. Runs the Kandle Script engine on a CSV file and writes the
// trades and a summary to disk. No browser, no network, no API key.
//
//   pnpm backtest                                  # Donchian breakout on the bundled BTCUSDT daily file
//   pnpm backtest -- --script my.pine --csv my.csv --out out
//
// The engine is the same code the app runs, loaded straight from src/script.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const { values: args } = parseArgs({
  options: {
    script: { type: 'string', default: resolve(here, 'donchian.kscript') },
    csv: { type: 'string', default: resolve(here, 'btcusdt-1d.csv') },
    out: { type: 'string', default: resolve(here, 'out') },
    mintick: { type: 'string', default: '0.01' },
  },
});

// Vite is used only to load the TypeScript sources; it serves nothing.
const server = await createServer({ root, logLevel: 'silent', server: { middlewareMode: true }, appType: 'custom', configFile: false });
try {
  const { parseCsv } = await server.ssrLoadModule('/src/data/csv.ts');
  const { compileScript } = await server.ssrLoadModule('/src/script/engine.ts');
  const { backtestSummary } = await server.ssrLoadModule('/src/script/backtestJson.ts');

  const data = parseCsv(readFileSync(args.csv, 'utf8'));
  const compiled = compileScript(readFileSync(args.script, 'utf8'));
  if (!compiled.ok) throw new Error(compiled.error.format());
  const engine = compiled.engine;
  const spacing = Math.round(data.spacing / 1000);
  engine.setSymbol({ ticker: 'CSV', period: spacing >= 86400 ? 'D' : String(spacing / 60), periodSeconds: spacing, mintick: Number(args.mintick) });
  const candles = data.candles.map(({ time, ...bar }) => ({ timestamp: time, ...bar }));
  const res = engine.run(candles);
  if (res.error) throw new Error(res.error.format());
  if (!engine.strategy) throw new Error('The script is not a strategy().');

  const json = backtestSummary(engine.strategy, 500);
  const first = data.candles[0].time;
  const last = data.candles[data.candles.length - 1].time;
  const report = {
    data: { file: args.csv, bars: data.candles.length, from: new Date(first).toISOString(), to: new Date(last).toISOString(), mintick: Number(args.mintick) },
    ...json,
  };

  mkdirSync(args.out, { recursive: true });
  writeFileSync(resolve(args.out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
  const cols = ['n', 'direction', 'qty', 'entryTime', 'entryPrice', 'entrySignal', 'exitTime', 'exitPrice', 'exitSignal', 'pnl', 'pnlPercent'];
  const rows = [...json.trades, ...json.openTrades].map((t) => cols.map((c) => t[c] ?? '').join(','));
  writeFileSync(resolve(args.out, 'trades.csv'), [cols.join(','), ...rows].join('\n') + '\n');

  const s = json.summary;
  console.log(`${data.candles.length} bars, ${report.data.from.slice(0, 10)} to ${report.data.to.slice(0, 10)}`);
  console.log(`settings: ${JSON.stringify(json.settings)}`);
  console.log(`${json.totalTrades} closed trades, net profit ${s.netProfit}, max drawdown ${s.maxDrawdown}, profit factor ${s.profitFactor}`);
  console.log(`wrote ${resolve(args.out, 'trades.csv')} and ${resolve(args.out, 'summary.json')}`);
} finally {
  await server.close();
}
