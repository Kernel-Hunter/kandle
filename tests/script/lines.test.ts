import { describe, expect, it } from 'vitest';
import { lineEndpoints } from '../../src/script/lineLayout';
import type { Label, Line } from '../../src/script/outputs';
import { compileScript } from '../../src/script/engine';
import { CANDLES, compile, run } from './fixtures';

const HEAD = 'indicator("L", overlay = true)\n';
const linesOf = (src: string, candles = CANDLES.slice(0, 20)): Line[] => run(HEAD + src, candles).outputs.lines;

function compileError(body: string): string {
  const r = compileScript(HEAD + body);
  return r.ok ? '' : r.error.message;
}

describe('line.new', () => {
  it('draws a line between two bar index and price points with the defaults', () => {
    const [l] = linesOf('if bar_index == 5\n    line.new(bar_index - 3, low, bar_index, high)');
    expect([l.x1, l.y1, l.x2, l.y2]).toEqual([2, CANDLES[5].low, 5, CANDLES[5].high]);
    expect(l.xloc).toBe('bar_index');
    expect(l.extend).toBe('none');
    expect(l.style).toBe('solid');
    expect(l.width).toBe(1);
    expect(l.color).toBe('#2962ff');
    expect(l.deleted).toBe(false);
  });

  it('takes the bar_time location and keeps the times as given', () => {
    const [l] = linesOf('if bar_index == 4\n    line.new(time[2], low, time, high, xloc.bar_time)');
    expect(l.xloc).toBe('bar_time');
    expect([l.x1, l.x2]).toEqual([CANDLES[2].timestamp, CANDLES[4].timestamp]);
  });

  it('reads every extend, style, color and width', () => {
    const extend = ['none', 'left', 'right', 'both'];
    const styles = ['solid', 'dashed', 'dotted'];
    const src = extend.map((x, i) => `if bar_index == ${i}\n    line.new(0, 1, 5, 2, extend = extend.${x}, color = color.red, style = line.style_${styles[i % 3]}, width = 3)`).join('\n');
    const ls = linesOf(src);
    expect(ls.map((l) => l.extend)).toEqual(extend);
    expect(ls.map((l) => l.style)).toEqual(['solid', 'dashed', 'dotted', 'solid']);
    expect(ls[0].color).toBe('rgb(255,82,82)');
    expect(ls[0].width).toBe(3);
  });

  it('works with positional arguments in the documented order', () => {
    const [l] = linesOf('if bar_index == 1\n    line.new(0, 1, 1, 2, xloc.bar_index, extend.right, color.green, line.style_dotted, 2)');
    expect([l.extend, l.color, l.style, l.width]).toEqual(['right', 'rgb(76,175,80)', 'dotted', 2]);
  });

  it('draws no line for an na color but keeps the object', () => {
    const [l] = linesOf('if bar_index == 1\n    line.new(0, 1, 1, 2, color = na)');
    expect(l.color).toBeNull();
  });

  it('rounds bar index points and keeps na points as na', () => {
    const [a, b] = linesOf('if bar_index == 1\n    line.new(0.6, 1, 2.4, 2)\nif bar_index == 2\n    line.new(na, 1, 2, 2)');
    expect([a.x1, a.x2]).toEqual([1, 2]);
    expect(b.x1).toBeNaN();
  });

  it('limits the width to at least 1', () => {
    const [l] = linesOf('if bar_index == 1\n    line.new(0, 1, 1, 2, width = 0)');
    expect(l.width).toBe(1);
  });

  it('reports unknown values', () => {
    const e = compile(HEAD + 'line.new(0, 1, 1, 2, extend = "up")').run(CANDLES.slice(0, 3)).error;
    expect(e?.message).toMatch(/line\.new: extend must be one of/);
    expect(e?.line).toBe(2);
    expect(compile(HEAD + 'line.new(0, 1, 1, 2, style = "wavy")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/style must be one of/);
  });

  it('says plainly when an arrow style is not supported yet', () => {
    expect(compileError('line.new(0, 1, 1, 2, style = line.style_arrow_right)')).toBe("'line.style_arrow_right' is not supported yet");
  });

  it('needs the four points', () => {
    expect(compileError('line.new(0, 1, 2)')).toBe("'line.new' needs the 'y2' argument");
  });
});

describe('max_lines_count', () => {
  const many = (decl: string) => run(`${decl}\nline.new(bar_index, close, bar_index + 1, close)`, CANDLES.slice(0, 120)).outputs.lines;

  it('keeps 50 lines by default and drops the oldest', () => {
    const ls = many('indicator("L", overlay = true)');
    expect(ls).toHaveLength(50);
    expect(ls[0].x1).toBe(70);
    expect(ls[49].x1).toBe(119);
  });

  it('follows the script setting', () => {
    expect(many('indicator("L", overlay = true, max_lines_count = 5)').map((l) => l.x1)).toEqual([115, 116, 117, 118, 119]);
  });

  it('applies to strategies too', () => {
    expect(many('strategy("S", overlay = true, max_lines_count = 7)')).toHaveLength(7);
  });

  it('caps the setting at 500', () => {
    const bars = Array.from({ length: 700 }, (_, i) => ({ ...CANDLES[i % 400], timestamp: i * 3_600_000 }));
    expect(run('indicator("L", overlay = true, max_lines_count = 5000)\nline.new(bar_index, close, bar_index + 1, close)', bars).outputs.lines).toHaveLength(500);
  });

  it('counts lines and labels separately', () => {
    const e = run('indicator("L", overlay = true, max_lines_count = 2, max_labels_count = 3)\nline.new(bar_index, close, bar_index + 1, close)\nlabel.new(bar_index, close, "x")', CANDLES.slice(0, 10));
    expect([e.outputs.lines.length, e.outputs.labels.length]).toEqual([2, 3]);
  });

  it('marks dropped lines as deleted', () => {
    const e = run('indicator("L", overlay = true, max_lines_count = 1)\nvar first = line.new(0, 1, 1, 2)\nline.new(bar_index, close, bar_index + 1, close)', CANDLES.slice(0, 4));
    expect(e.outputs.lines).toHaveLength(1);
    expect(e.outputs.lines[0].x1).toBe(3);
  });
});

describe('changing and deleting lines', () => {
  it('moves the points of a line kept with var', () => {
    const [l] = linesOf(`var l = line.new(0, 0, 1, 1)
line.set_xy1(l, bar_index - 5, low)
line.set_xy2(l, bar_index, high)`);
    expect([l.x1, l.y1, l.x2, l.y2]).toEqual([14, CANDLES[19].low, 19, CANDLES[19].high]);
  });

  it('has set_x1, set_y1, set_x2 and set_y2', () => {
    const [l] = linesOf(`var l = line.new(0, 0, 1, 1)
line.set_x1(l, 3)
line.set_y1(l, 4.5)
line.set_x2(l, 8)
line.set_y2(l, 9.5)`);
    expect([l.x1, l.y1, l.x2, l.y2]).toEqual([3, 4.5, 8, 9.5]);
  });

  it('sets color, width, style and extend', () => {
    const [l] = linesOf(`var l = line.new(0, 0, 1, 1)
line.set_color(l, color.green)
line.set_width(l, 4)
line.set_style(l, line.style_dashed)
line.set_extend(l, extend.both)`);
    expect([l.color, l.width, l.style, l.extend]).toEqual(['rgb(76,175,80)', 4, 'dashed', 'both']);
  });

  it('sets the location with set_xloc', () => {
    const [l] = linesOf(`var l = line.new(0, 0, 1, 1)
if bar_index == 19
    line.set_xloc(l, time[5], time, xloc.bar_time)`);
    expect([l.xloc, l.x1, l.x2]).toEqual(['bar_time', CANDLES[14].timestamp, CANDLES[19].timestamp]);
  });

  it('works with method syntax', () => {
    const [l] = linesOf('var l = line.new(0, 1, 2, 3)\nl.set_xy2(bar_index, 7)\nl.set_x1(4)\nl.set_color(color.blue)\nl.set_style(line.style_dotted)\nl.set_width(2)\nl.set_extend(extend.left)');
    expect([l.x1, l.x2, l.y2, l.style, l.width, l.extend]).toEqual([4, 19, 7, 'dotted', 2, 'left']);
  });

  it('keeps set_color, set_style and delete working for labels and lines side by side', () => {
    const e = run(HEAD + `var l = line.new(0, 1, 2, 3)
var t = label.new(0, 1, "x")
l.set_color(color.red)
t.set_color(color.blue)
l.set_style(line.style_dashed)
t.set_style(label.style_label_up)
if bar_index == 5
    l.delete()
    t.delete()`, CANDLES.slice(0, 8));
    expect(e.outputs.lines).toHaveLength(0);
    expect(e.outputs.labels).toHaveLength(0);
    const e2 = run(HEAD + 'var l = line.new(0, 1, 2, 3)\nvar t = label.new(0, 1, "x")\nl.set_color(color.red)\nt.set_color(color.blue)\nl.set_style(line.style_dashed)\nt.set_style(label.style_label_up)', CANDLES.slice(0, 3));
    const [line] = e2.outputs.lines;
    const [label] = e2.outputs.labels as Label[];
    expect([line.color, line.style]).toEqual(['rgb(255,82,82)', 'dashed']);
    expect([label.color, label.style]).toEqual(['rgb(33,150,243)', 'label_up']);
  });

  it('deletes a line', () => {
    const e = run(HEAD + 'l = line.new(bar_index, close, bar_index + 1, close)\nif bar_index % 2 == 0\n    line.delete(l)', CANDLES.slice(0, 10));
    expect(e.outputs.lines.map((l) => l.x1)).toEqual([1, 3, 5, 7, 9]);
    expect(e.outputs.lines.every((l) => !l.deleted)).toBe(true);
  });

  it('ignores a second delete and keeps the deleted line out of the count', () => {
    const e = run('indicator("L", overlay = true, max_lines_count = 3)\nvar a = line.new(0, 1, 1, 2)\nif bar_index == 0\n    line.delete(a)\n    line.delete(a)\nif bar_index > 0\n    line.new(bar_index, 1, bar_index + 1, 2)', CANDLES.slice(0, 5));
    expect(e.outputs.lines.map((l) => l.x1)).toEqual([2, 3, 4]);
  });

  it('copies a line into a new one', () => {
    const e = run(HEAD + 'var a = line.new(0, 1, 2, 3, color = color.red, width = 2)\nif bar_index == 3\n    b = line.copy(a)\n    line.set_x1(b, 9)', CANDLES.slice(0, 6));
    expect(e.outputs.lines).toHaveLength(2);
    const [a, b] = e.outputs.lines;
    expect([a.x1, b.x1, b.color, b.width]).toEqual([0, 9, 'rgb(255,82,82)', 2]);
  });

  it('does nothing for na lines', () => {
    const r = compile(HEAD + 'var line l = na\nline.set_xy1(l, 1, 2)\nline.set_color(l, color.red)\nline.delete(l)\nplot(line.get_x1(l))').run(CANDLES.slice(0, 3));
    expect(r.error).toBeNull();
  });

  it('rejects a value that is not a line', () => {
    const r = compile(HEAD + 'line.set_x1(5, 1)').run(CANDLES.slice(0, 3));
    expect(r.error?.message).toBe('line.set_x1: the first argument must be a line');
  });

  it('rejects a label passed to a line function', () => {
    const r = compile(HEAD + 'var t = label.new(0, 1, "x")\nline.delete(t)').run(CANDLES.slice(0, 3));
    expect(r.error?.message).toBe('line.delete: the first argument must be a line');
  });

  it('reports unknown extend and style values in setters', () => {
    expect(compile(HEAD + 'var l = line.new(0, 1, 2, 3)\nline.set_extend(l, "up")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/line\.set_extend: extend must be one of/);
    expect(compile(HEAD + 'var l = line.new(0, 1, 2, 3)\nline.set_style(l, "wavy")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/line\.set_style: style must be one of/);
  });
});

describe('line getters', () => {
  it('returns the four coordinates', () => {
    const e = run(HEAD + 'var l = line.new(7, 12.5, 9, 14)\nplot(line.get_x1(l), "a")\nplot(line.get_y1(l), "b")\nplot(line.get_x2(l), "c")\nplot(line.get_y2(l), "d")', CANDLES.slice(0, 3));
    expect([0, 1, 2, 3].map((i) => e.outputs.plots[i].values[2])).toEqual([7, 12.5, 9, 14]);
  });

  it('works as methods', () => {
    const e = run(HEAD + 'var l = line.new(7, 12.5, 9, 14)\nplot(l.get_x2() - l.get_x1())', CANDLES.slice(0, 3));
    expect(e.outputs.plots[0].values[2]).toBe(2);
  });

  it('returns na for an na line', () => {
    const e = run(HEAD + 'var line l = na\nplot(line.get_y2(l))', CANDLES.slice(0, 3));
    expect(e.outputs.plots[0].values[2]).toBeNaN();
  });
});

describe('lines and live updates', () => {
  const src = HEAD + 'var l = line.new(0, 0, 1, 1)\nline.set_x2(l, bar_index)\nif bar_index % 3 == 0\n    line.new(bar_index, close, bar_index + 2, close)';
  const snapshot = (e: ReturnType<typeof compile>) => e.outputs.lines.map((l) => `${l.x1}|${l.y1}|${l.x2}|${l.y2}`);

  it('does not duplicate lines when the last bar updates', () => {
    const engine = compile(src);
    const bars = CANDLES.slice(0, 10);
    expect(engine.run(bars).error).toBeNull();
    const first = snapshot(engine);
    expect(engine.run(bars).error).toBeNull();
    expect(snapshot(engine)).toEqual(first);
    engine.run([...bars.slice(0, 9), { ...bars[9], close: bars[9].close + 1 }]);
    expect(engine.outputs.lines).toHaveLength(first.length);
  });

  it('gives the same lines after new bars as a fresh run', () => {
    const engine = compile(src);
    engine.run(CANDLES.slice(0, 10));
    engine.run(CANDLES.slice(0, 13));
    expect(snapshot(engine)).toEqual(snapshot(run(src, CANDLES.slice(0, 13))));
  });
});

describe('line restrictions', () => {
  it('is not available inside request.security', () => {
    expect(compileError('x = request.security(syminfo.tickerid, "D", line.new(0, 1, 2, 3) ? 1 : 0)')).toMatch(/line\.new' cannot be used inside request\.security/);
  });

  it('is not available through a method inside request.security', () => {
    expect(compileError('var l = line.new(0, 1, 2, 3)\nx = request.security(syminfo.tickerid, "D", l.get_x1())')).toMatch(/cannot be used inside request\.security/);
  });

  it('still reports other line functions as not supported yet', () => {
    expect(compileError('line.get_price(line.new(0, 1, 2, 3), 1)')).toBe("'line.get_price' is not supported yet");
  });
});

describe('line geometry', () => {
  const W = 800;
  const H = 400;
  it('keeps a segment as it is without extend', () => {
    expect(lineEndpoints(100, 100, 300, 200, 'none', W, H)).toEqual({ x1: 100, y1: 100, x2: 300, y2: 200 });
  });

  it('extends to the right past the right point along the same slope', () => {
    const s = lineEndpoints(100, 100, 300, 200, 'right', W, H)!;
    expect([s.x1, s.y1]).toEqual([100, 100]);
    expect(s.x2).toBeGreaterThanOrEqual(W);
    expect((s.y2 - 100) / (s.x2 - 100)).toBeCloseTo(0.5, 9);
  });

  it('extends to the left past the left point, whichever point comes first', () => {
    const s = lineEndpoints(300, 200, 100, 100, 'left', W, H)!;
    expect(s.x1).toBeLessThanOrEqual(0);
    expect([s.x2, s.y2]).toEqual([300, 200]);
    expect((200 - s.y1) / (300 - s.x1)).toBeCloseTo(0.5, 9);
  });

  it('extends both ways', () => {
    const s = lineEndpoints(100, 100, 300, 200, 'both', W, H)!;
    expect(s.x1).toBeLessThanOrEqual(0);
    expect(s.x2).toBeGreaterThanOrEqual(W);
  });

  it('runs a vertical line through the whole pane only when it extends both ways', () => {
    expect(lineEndpoints(100, 50, 100, 150, 'right', W, H)).toEqual({ x1: 100, y1: 50, x2: 100, y2: 150 });
    expect(lineEndpoints(100, 50, 100, 150, 'both', W, H)).toEqual({ x1: 100, y1: 0, x2: 100, y2: H });
  });

  it('draws nothing for a point that is not a number', () => {
    expect(lineEndpoints(NaN, 1, 2, 3, 'none', W, H)).toBeNull();
    expect(lineEndpoints(1, 1, 2, Infinity, 'none', W, H)).toBeNull();
  });
});
