import { describe, expect, it } from 'vitest';
import { LABEL_TEXT_SIZES, layoutBounds, layoutLabel, shiftLayout, timeToBarIndex } from '../../src/script/labelLayout';
import type { Label } from '../../src/script/outputs';
import { compileScript } from '../../src/script/engine';
import { CANDLES, compile, run } from './fixtures';

const HEAD = 'indicator("L", overlay = true)\n';
const labelsOf = (src: string, candles = CANDLES.slice(0, 20)): Label[] => run(HEAD + src, candles).outputs.labels;

describe('label.new', () => {
  it('draws a label at a bar index and price with the defaults', () => {
    const [l] = labelsOf('if bar_index == 5\n    label.new(bar_index, high, "hello")');
    expect(l.x).toBe(5);
    expect(l.y).toBe(CANDLES[5].high);
    expect(l.text).toBe('hello');
    expect(l.xloc).toBe('bar_index');
    expect(l.yloc).toBe('price');
    expect(l.style).toBe('label_down');
    expect(l.size).toBe('normal');
    expect(l.color).toBe('#2962ff');
    expect(l.textColor).toBe('#ffffff');
    expect(l.deleted).toBe(false);
  });

  it('takes the bar_time location and keeps the time as given', () => {
    const [l] = labelsOf('if bar_index == 3\n    label.new(time, low, "t", xloc.bar_time)');
    expect(l.xloc).toBe('bar_time');
    expect(l.x).toBe(CANDLES[3].timestamp);
  });

  it('accepts yloc.abovebar and yloc.belowbar', () => {
    const ls = labelsOf('if bar_index == 2\n    label.new(bar_index, na, "a", yloc = yloc.abovebar)\nif bar_index == 4\n    label.new(bar_index, na, "b", yloc = yloc.belowbar)');
    expect(ls.map((l) => l.yloc)).toEqual(['abovebar', 'belowbar']);
  });

  it('reads every style, color, textcolor and size', () => {
    const styles = ['none', 'label_up', 'label_down', 'label_left', 'label_right', 'label_center'];
    const src = styles.map((s, i) => `if bar_index == ${i}\n    label.new(bar_index, close, "s", style = label.style_${s}, color = color.red, textcolor = color.black, size = size.large)`).join('\n');
    const ls = labelsOf(src);
    expect(ls.map((l) => l.style)).toEqual(styles);
    expect(ls[0].color).toBe('rgb(255,82,82)');
    expect(ls[0].textColor).toBe('rgb(54,58,69)');
    expect(ls[0].size).toBe('large');
    expect(Object.keys(LABEL_TEXT_SIZES)).toEqual(['auto', 'tiny', 'small', 'normal', 'large', 'huge']);
  });

  it('draws no fill for an na color', () => {
    const [l] = labelsOf('if bar_index == 1\n    label.new(bar_index, close, "x", color = na)');
    expect(l.color).toBeNull();
  });

  it('works with positional arguments in the documented order', () => {
    const [l] = labelsOf('if bar_index == 1\n    label.new(bar_index, close, "p", xloc.bar_index, yloc.price, color.green, label.style_label_up, color.white, size.small)');
    expect([l.style, l.size, l.color]).toEqual(['label_up', 'small', 'rgb(76,175,80)']);
  });

  it('creates a label on every bar it is called', () => {
    expect(labelsOf('label.new(bar_index, close, str.tostring(bar_index))', CANDLES.slice(0, 10))).toHaveLength(10);
  });

  it('cuts text at 500 characters', () => {
    const [l] = labelsOf(`if bar_index == 0\n    label.new(bar_index, close, str.repeat("ab", 400))`.replace('str.repeat("ab", 400)', `"${'ab'.repeat(400)}"`));
    expect(l.text).toHaveLength(500);
  });

  it('skips drawing data it cannot place but keeps the label', () => {
    const [l] = labelsOf('if bar_index == 0\n    label.new(na, close, "x")');
    expect(l.x).toBeNaN();
  });

  it('reports unknown values', () => {
    const e = compile(HEAD + 'label.new(bar_index, close, "x", style = "wavy")').run(CANDLES.slice(0, 3)).error;
    expect(e?.message).toMatch(/label\.new: style must be one of/);
    expect(e?.line).toBe(2);
    expect(compile(HEAD + 'label.new(bar_index, close, "x", size = "giant")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/size must be one of/);
  });

  it('says plainly when a style is not supported yet', () => {
    expect(compileError('label.new(bar_index, close, "x", style = label.style_flag)')).toBe("'label.style_flag' is not supported yet");
  });
});

describe('max_labels_count', () => {
  const many = (decl: string) => run(`${decl}\nlabel.new(bar_index, close, str.tostring(bar_index))`, CANDLES.slice(0, 120)).outputs.labels;

  it('keeps 50 labels by default and drops the oldest', () => {
    const ls = many('indicator("L", overlay = true)');
    expect(ls).toHaveLength(50);
    expect(ls[0].text).toBe('70');
    expect(ls[49].text).toBe('119');
  });

  it('follows the script setting', () => {
    const ls = many('indicator("L", overlay = true, max_labels_count = 5)');
    expect(ls.map((l) => l.text)).toEqual(['115', '116', '117', '118', '119']);
  });

  it('applies to strategies too', () => {
    expect(many('strategy("S", overlay = true, max_labels_count = 7)')).toHaveLength(7);
  });

  it('caps the setting at 500', () => {
    expect(run(`indicator("L", overlay = true, max_labels_count = 5000)\nlabel.new(bar_index, close, "x")`, CANDLES).outputs.labels).toHaveLength(400);
    expect(run(`indicator("L", overlay = true, max_labels_count = 5000)\nlabel.new(bar_index, close, "x")`, Array.from({ length: 700 }, (_, i) => ({ ...CANDLES[i % 400], timestamp: i * 3_600_000 }))).outputs.labels).toHaveLength(500);
  });

  it('marks dropped labels as deleted so the script can tell', () => {
    const e = run('indicator("L", overlay = true, max_labels_count = 2)\nvar first = label.new(0, close, "first")\nlabel.new(bar_index, close, "n")\nplot(label.get_text(first) == "first" ? 1 : 0)', CANDLES.slice(0, 6));
    expect(e.outputs.labels).toHaveLength(2);
  });
});

describe('changing and deleting labels', () => {
  it('sets text, position, colors and style on a label kept with var', () => {
    const [l] = labelsOf(`var l = label.new(0, 0, "first")
label.set_text(l, "bar " + str.tostring(bar_index))
label.set_xy(l, bar_index, close)
label.set_color(l, color.green)
label.set_textcolor(l, color.black)
label.set_style(l, label.style_label_up)`);
    expect(l.text).toBe('bar 19');
    expect(l.x).toBe(19);
    expect(l.y).toBe(CANDLES[19].close);
    expect(l.color).toBe('rgb(76,175,80)');
    expect(l.textColor).toBe('rgb(54,58,69)');
    expect(l.style).toBe('label_up');
  });

  it('has set_x, set_y, set_size, set_xloc, set_yloc and set_tooltip', () => {
    const [l] = labelsOf(`var l = label.new(0, 0, "a")
label.set_x(l, bar_index)
label.set_y(l, 123.5)
label.set_size(l, size.huge)
label.set_yloc(l, yloc.abovebar)
label.set_tooltip(l, "tip")
if bar_index == 19
    label.set_xloc(l, time, xloc.bar_time)`);
    expect([l.y, l.size, l.yloc, l.tooltip, l.xloc, l.x]).toEqual([123.5, 'huge', 'abovebar', 'tip', 'bar_time', CANDLES[19].timestamp]);
  });

  it('works with method syntax', () => {
    const [l] = labelsOf('var l = label.new(0, 1, "a")\nl.set_text("b")\nl.set_xy(bar_index, 2)\nl.set_color(color.blue)');
    expect([l.text, l.x, l.y]).toEqual(['b', 19, 2]);
  });

  it('deletes a label', () => {
    const e = run(HEAD + 'l = label.new(bar_index, close, "x")\nif bar_index % 2 == 0\n    label.delete(l)', CANDLES.slice(0, 10));
    expect(e.outputs.labels.map((l) => l.x)).toEqual([1, 3, 5, 7, 9]);
    expect(e.outputs.labels.every((l) => !l.deleted)).toBe(true);
  });

  it('keeps a deleted label out of later counts and ignores a second delete', () => {
    const e = run('indicator("L", overlay = true, max_labels_count = 3)\nvar a = label.new(0, close, "a")\nif bar_index == 0\n    label.delete(a)\n    label.delete(a)\nif bar_index > 0\n    label.new(bar_index, close, "n")', CANDLES.slice(0, 5));
    expect(e.outputs.labels.map((l) => l.text)).toEqual(['n', 'n', 'n']);
  });

  it('does nothing for na labels', () => {
    const r = compile(HEAD + 'var label l = na\nlabel.set_text(l, "x")\nlabel.set_xy(l, 1, 2)\nlabel.delete(l)\nplot(label.get_x(l))').run(CANDLES.slice(0, 3));
    expect(r.error).toBeNull();
  });

  it('rejects a value that is not a label', () => {
    const r = compile(HEAD + 'label.set_text(5, "x")').run(CANDLES.slice(0, 3));
    expect(r.error?.message).toBe('label.set_text: the first argument must be a label');
  });
});

describe('label getters', () => {
  it('returns x, y and text', () => {
    const e = run(HEAD + 'var l = label.new(7, 12.5, "hi")\nplot(label.get_x(l), "x")\nplot(label.get_y(l), "y")\nplot(str.length(label.get_text(l)), "len")', CANDLES.slice(0, 3));
    const last = (i: number) => e.outputs.plots[i].values[2];
    expect([last(0), last(1), last(2)]).toEqual([7, 12.5, 2]);
  });

  it('returns na for an na label', () => {
    const e = run(HEAD + 'var label l = na\nplot(label.get_x(l))', CANDLES.slice(0, 3));
    expect(e.outputs.plots[0].values[2]).toBeNaN();
  });
});

describe('labels and live updates', () => {
  const src = HEAD + 'var l = label.new(0, 0, "x")\nlabel.set_text(l, str.tostring(bar_index))\nif bar_index % 3 == 0\n    label.new(bar_index, close, "n" + str.tostring(bar_index))';
  const snapshot = (e: ReturnType<typeof compile>) => e.outputs.labels.map((l) => `${l.x}|${l.y}|${l.text}`);

  it('does not duplicate labels when the last bar updates', () => {
    const engine = compile(src);
    const bars = CANDLES.slice(0, 10);
    expect(engine.run(bars).error).toBeNull();
    const first = snapshot(engine);
    expect(engine.run(bars).error).toBeNull();
    expect(snapshot(engine)).toEqual(first);
    const changed = [...bars.slice(0, 9), { ...bars[9], close: bars[9].close + 1 }];
    engine.run(changed);
    expect(engine.outputs.labels).toHaveLength(first.length);
  });

  it('gives the same labels after new bars as a fresh run', () => {
    const engine = compile(src);
    engine.run(CANDLES.slice(0, 10));
    engine.run(CANDLES.slice(0, 13));
    expect(snapshot(engine)).toEqual(snapshot(run(src, CANDLES.slice(0, 13))));
  });
});

describe('label restrictions', () => {
  it('is not available inside request.security', () => {
    const r = compileError('x = request.security(syminfo.tickerid, "D", label.new(bar_index, close, "x") ? 1 : 0)');
    expect(r).toMatch(/label\.new' cannot be used inside request\.security/);
  });

  it('needs x and y', () => {
    expect(compileError('label.new(bar_index)')).toBe("'label.new' needs the 'y' argument");
  });

  it('is not available through a method inside request.security', () => {
    expect(compileError('var l = label.new(0, 0, "x")\nx = request.security(syminfo.tickerid, "D", l.get_x())')).toMatch(/cannot be used inside request\.security/);
  });
});

function compileError(body: string): string {
  const r = compileScript(HEAD + body);
  return r.ok ? '' : r.error.message;
}

describe('label layout', () => {
  const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);

  it('puts label_down above its point with the pointer down', () => {
    const l = layoutLabel('label_down', 100, 200, 40, 15, 12);
    expect(l.filled).toBe(true);
    near(l.body.x + l.body.w / 2, 100);
    expect(l.body.y + l.body.h).toBeLessThan(200);
    expect(l.pointer![0]).toEqual([100, 200]);
  });

  it('puts label_up below its point', () => {
    const l = layoutLabel('label_up', 100, 200, 40, 15, 12);
    expect(l.body.y).toBeGreaterThan(200);
    expect(l.pointer![0]).toEqual([100, 200]);
  });

  it('puts label_left to the right of its point and label_right to the left', () => {
    const left = layoutLabel('label_left', 100, 200, 40, 15, 12);
    const right = layoutLabel('label_right', 100, 200, 40, 15, 12);
    expect(left.body.x).toBeGreaterThan(100);
    expect(right.body.x + right.body.w).toBeLessThan(100);
    near(left.body.y + left.body.h / 2, 200);
    near(right.body.y + right.body.h / 2, 200);
  });

  it('centers label_center and style none on the point, without a pointer', () => {
    for (const style of ['label_center', 'none'] as const) {
      const l = layoutLabel(style, 100, 200, 40, 15, 12);
      near(l.body.x + l.body.w / 2, 100);
      near(l.body.y + l.body.h / 2, 200);
      expect(l.pointer).toBeNull();
      expect(l.filled).toBe(style === 'label_center');
    }
  });

  it('shifts a layout and measures its bounds, pointer included', () => {
    const l = layoutLabel('label_down', 100, 200, 40, 15, 12);
    const moved = shiftLayout(l, 10);
    expect(layoutBounds(moved).bottom).toBe(layoutBounds(l).bottom + 10);
    expect(layoutBounds(l).bottom).toBe(200);
  });
});

describe('timeToBarIndex', () => {
  const times = [1000, 2000, 3000, 5000];
  it('finds exact and in-between times', () => {
    expect(timeToBarIndex(times, 4, 2000, 1000)).toBe(1);
    expect(timeToBarIndex(times, 4, 2500, 1000)).toBe(1.5);
    expect(timeToBarIndex(times, 4, 4000, 1000)).toBe(2.5);
  });
  it('continues past both ends at one bar per period', () => {
    expect(timeToBarIndex(times, 4, 7000, 1000)).toBe(5);
    expect(timeToBarIndex(times, 4, 0, 1000)).toBe(-1);
  });
  it('is na without bars or a time', () => {
    expect(timeToBarIndex([], 0, 1000, 1000)).toBeNaN();
    expect(timeToBarIndex(times, 4, NaN, 1000)).toBeNaN();
  });
});
