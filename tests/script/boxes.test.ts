import { describe, expect, it } from 'vitest';
import { autoTextPx, boxRect, boxTextOrigin, wrapLines } from '../../src/script/boxLayout';
import type { Box, Label, Line } from '../../src/script/outputs';
import { compileScript } from '../../src/script/engine';
import { CANDLES, compile, run } from './fixtures';

const HEAD = 'indicator("B", overlay = true)\n';
const boxesOf = (src: string, candles = CANDLES.slice(0, 20)): Box[] => run(HEAD + src, candles).outputs.boxes;

function compileError(body: string): string {
  const r = compileScript(HEAD + body);
  return r.ok ? '' : r.error.message;
}

describe('box.new', () => {
  it('draws a box between two corners with the defaults', () => {
    const [b] = boxesOf('if bar_index == 5\n    box.new(bar_index - 3, high, bar_index, low)');
    expect([b.left, b.top, b.right, b.bottom]).toEqual([2, CANDLES[5].high, 5, CANDLES[5].low]);
    expect(b.xloc).toBe('bar_index');
    expect(b.extend).toBe('none');
    expect(b.borderStyle).toBe('solid');
    expect(b.borderWidth).toBe(1);
    expect(b.borderColor).toBe('#2962ff');
    expect(b.bgcolor).toBe('rgba(41,98,255,0.15)');
    expect(b.text).toBe('');
    expect([b.textHalign, b.textValign, b.textWrap, b.textSize]).toEqual(['center', 'center', 'none', 'auto']);
    expect(b.deleted).toBe(false);
  });

  it('takes the bar_time location and keeps the times as given', () => {
    const [b] = boxesOf('if bar_index == 4\n    box.new(time[2], high, time, low, xloc = xloc.bar_time)');
    expect(b.xloc).toBe('bar_time');
    expect([b.left, b.right]).toEqual([CANDLES[2].timestamp, CANDLES[4].timestamp]);
  });

  it('reads colors, border, extend and text options by name', () => {
    const [b] = boxesOf(
      'if bar_index == 1\n    box.new(0, 2, 5, 1, border_color = color.red, border_width = 3, border_style = line.style_dashed, extend = extend.both, bgcolor = color.new(color.green, 80), text = "Zone", text_size = size.large, text_color = color.white, text_halign = text.align_left, text_valign = text.align_top, text_wrap = text.wrap_auto)',
    );
    expect(b.borderColor).toBe('rgb(255,82,82)');
    expect(b.borderWidth).toBe(3);
    expect(b.borderStyle).toBe('dashed');
    expect(b.extend).toBe('both');
    expect(b.bgcolor).toMatch(/^rgba\(76,175,80,0\.2/);
    expect([b.text, b.textSize, b.textColor, b.textHalign, b.textValign, b.textWrap]).toEqual(['Zone', 'large', 'rgb(255,255,255)', 'left', 'top', 'auto']);
  });

  it('works with positional arguments in the documented order', () => {
    const [b] = boxesOf('if bar_index == 1\n    box.new(0, 2, 5, 1, color.red, 2, line.style_dotted, extend.right, xloc.bar_index, color.blue, "t")');
    expect([b.borderColor, b.borderWidth, b.borderStyle, b.extend, b.bgcolor, b.text]).toEqual(['rgb(255,82,82)', 2, 'dotted', 'right', 'rgb(33,150,243)', 't']);
  });

  it('draws no border or no fill for an na color but keeps the box', () => {
    const [b] = boxesOf('if bar_index == 1\n    box.new(0, 2, 5, 1, border_color = na, bgcolor = na)');
    expect([b.borderColor, b.bgcolor]).toEqual([null, null]);
  });

  it('rounds bar index corners and keeps na corners as na', () => {
    const [a, b] = boxesOf('if bar_index == 1\n    box.new(0.6, 2, 2.4, 1)\nif bar_index == 2\n    box.new(na, 2, 3, 1)');
    expect([a.left, a.right]).toEqual([1, 2]);
    expect(b.left).toBeNaN();
  });

  it('limits the border width to 1 through 20', () => {
    const [a, b] = boxesOf('if bar_index == 1\n    box.new(0, 2, 5, 1, border_width = 0)\nif bar_index == 2\n    box.new(0, 2, 5, 1, border_width = 99)');
    expect([a.borderWidth, b.borderWidth]).toEqual([1, 20]);
  });

  it('cuts text at 500 characters', () => {
    const [b] = boxesOf('if bar_index == 1\n    box.new(0, 2, 5, 1, text = str.repeat("x", 900))'.replace('str.repeat("x", 900)', '"' + 'x'.repeat(900) + '"'));
    expect(b.text).toHaveLength(500);
  });

  it('reports unknown values', () => {
    const e = compile(HEAD + 'box.new(0, 2, 5, 1, extend = "up")').run(CANDLES.slice(0, 3)).error;
    expect(e?.message).toMatch(/box\.new: extend must be one of/);
    expect(e?.line).toBe(2);
    expect(compile(HEAD + 'box.new(0, 2, 5, 1, border_style = "wavy")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/border_style must be one of/);
    expect(compile(HEAD + 'box.new(0, 2, 5, 1, text_halign = text.align_top)').run(CANDLES.slice(0, 3)).error?.message).toMatch(/text_halign must be one of left, center, right/);
    expect(compile(HEAD + 'box.new(0, 2, 5, 1, text_valign = text.align_left)').run(CANDLES.slice(0, 3)).error?.message).toMatch(/text_valign must be one of top, center, bottom/);
    expect(compile(HEAD + 'box.new(0, 2, 5, 1, text_wrap = "x")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/text_wrap must be one of/);
    expect(compile(HEAD + 'box.new(0, 2, 5, 1, text_size = "huge2")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/text_size must be one of/);
  });

  it('needs the four corners', () => {
    expect(compileError('box.new(0, 2, 5)')).toBe("'box.new' needs the 'bottom' argument");
  });

  it('says plainly when the chart.point form is not supported yet', () => {
    expect(compileError('box.new(chart.point.now(), 1, 2, 3)')).toMatch(/not supported yet/);
  });
});

describe('max_boxes_count', () => {
  const many = (decl: string) => run(`${decl}\nbox.new(bar_index, close + 1, bar_index + 1, close)`, CANDLES.slice(0, 120)).outputs.boxes;

  it('keeps 50 boxes by default and drops the oldest', () => {
    const bs = many('indicator("B", overlay = true)');
    expect(bs).toHaveLength(50);
    expect(bs[0].left).toBe(70);
    expect(bs[49].left).toBe(119);
  });

  it('follows the script setting', () => {
    expect(many('indicator("B", overlay = true, max_boxes_count = 5)').map((b) => b.left)).toEqual([115, 116, 117, 118, 119]);
  });

  it('applies to strategies too', () => {
    expect(many('strategy("S", overlay = true, max_boxes_count = 7)')).toHaveLength(7);
  });

  it('caps the setting at 500', () => {
    const bars = Array.from({ length: 700 }, (_, i) => ({ ...CANDLES[i % 400], timestamp: i * 3_600_000 }));
    expect(run('indicator("B", overlay = true, max_boxes_count = 5000)\nbox.new(bar_index, close + 1, bar_index + 1, close)', bars).outputs.boxes).toHaveLength(500);
  });

  it('counts boxes, lines and labels separately', () => {
    const e = run('indicator("B", overlay = true, max_boxes_count = 2, max_lines_count = 3, max_labels_count = 4)\nbox.new(bar_index, 2, bar_index + 1, 1)\nline.new(bar_index, 1, bar_index + 1, 2)\nlabel.new(bar_index, 1, "x")', CANDLES.slice(0, 10));
    expect([e.outputs.boxes.length, e.outputs.lines.length, e.outputs.labels.length]).toEqual([2, 3, 4]);
  });

  it('marks dropped boxes as deleted', () => {
    const e = run('indicator("B", overlay = true, max_boxes_count = 1)\nvar first = box.new(0, 2, 1, 1)\nbox.new(bar_index, 2, bar_index + 1, 1)', CANDLES.slice(0, 4));
    expect(e.outputs.boxes).toHaveLength(1);
    expect(e.outputs.boxes[0].left).toBe(3);
  });
});

describe('changing and deleting boxes', () => {
  it('has the corner setters', () => {
    const [b] = boxesOf('var b = box.new(0, 3, 2, 1)\nbox.set_left(b, 1)\nbox.set_top(b, 9)\nbox.set_right(b, bar_index)\nbox.set_bottom(b, 0.5)');
    expect([b.left, b.top, b.right, b.bottom]).toEqual([1, 9, 19, 0.5]);
  });

  it('has set_lefttop and set_rightbottom', () => {
    const [b] = boxesOf('var b = box.new(0, 3, 2, 1)\nbox.set_lefttop(b, 4, 8)\nbox.set_rightbottom(b, 7, 6)');
    expect([b.left, b.top, b.right, b.bottom]).toEqual([4, 8, 7, 6]);
  });

  it('sets border, fill, extend and xloc', () => {
    const [b] = boxesOf(
      'var b = box.new(0, 3, 2, 1)\nbox.set_border_color(b, color.red)\nbox.set_border_width(b, 4)\nbox.set_border_style(b, line.style_dotted)\nbox.set_bgcolor(b, color.blue)\nbox.set_extend(b, extend.left)\nbox.set_xloc(b, 1000, 2000, xloc.bar_time)',
    );
    expect([b.borderColor, b.borderWidth, b.borderStyle, b.bgcolor, b.extend, b.xloc, b.left, b.right]).toEqual(['rgb(255,82,82)', 4, 'dotted', 'rgb(33,150,243)', 'left', 'bar_time', 1000, 2000]);
  });

  it('sets the text and its look', () => {
    const [b] = boxesOf(
      'var b = box.new(0, 3, 2, 1)\nbox.set_text(b, "hi")\nbox.set_text_color(b, color.yellow)\nbox.set_text_size(b, size.small)\nbox.set_text_halign(b, text.align_right)\nbox.set_text_valign(b, text.align_bottom)\nbox.set_text_wrap(b, text.wrap_auto)\nbox.set_text_font_family(b, font.family_monospace)',
    );
    expect([b.text, b.textSize, b.textHalign, b.textValign, b.textWrap]).toEqual(['hi', 'small', 'right', 'bottom', 'auto']);
    expect(b.textColor).toBe('rgb(255,235,59)');
  });

  it('works with method syntax', () => {
    const [b] = boxesOf('var b = box.new(0, 3, 2, 1)\nb.set_right(bar_index)\nb.set_bgcolor(color.red)\nb.set_text("x")\nb.set_extend(extend.right)');
    expect([b.right, b.bgcolor, b.text, b.extend]).toEqual([19, 'rgb(255,82,82)', 'x', 'right']);
  });

  it('keeps shared method names working for boxes, lines and labels side by side', () => {
    const e = run(
      HEAD + 'var b = box.new(0, 3, 2, 1)\nvar l = line.new(0, 1, 2, 3)\nvar t = label.new(0, 1, "x")\nb.set_extend(extend.left)\nl.set_extend(extend.right)\nb.set_xloc(1, 2, xloc.bar_time)\nl.set_xloc(1, 2, xloc.bar_time)\nt.set_xloc(1, xloc.bar_time)\nt.set_text("y")\nb.set_text("z")',
      CANDLES.slice(0, 3),
    );
    const [b] = e.outputs.boxes;
    const [l] = e.outputs.lines as Line[];
    const [t] = e.outputs.labels as Label[];
    expect([b.extend, b.xloc, b.text]).toEqual(['left', 'bar_time', 'z']);
    expect([l.extend, l.xloc]).toEqual(['right', 'bar_time']);
    expect([t.xloc, t.text]).toEqual(['bar_time', 'y']);
  });

  it('deletes a box and by method', () => {
    const e = run(HEAD + 'b = box.new(bar_index, 2, bar_index + 1, 1)\nif bar_index % 2 == 0\n    box.delete(b)\nif bar_index == 9\n    b.delete()', CANDLES.slice(0, 10));
    expect(e.outputs.boxes.map((b) => b.left)).toEqual([1, 3, 5, 7]);
  });

  it('ignores a second delete and keeps the deleted box out of the count', () => {
    const e = run(HEAD + 'var b = box.new(0, 2, 1, 1)\nbox.delete(b)\nbox.delete(b)', CANDLES.slice(0, 3));
    expect(e.outputs.boxes).toHaveLength(0);
  });

  it('copies a box into a new one', () => {
    const e = run(HEAD + 'var b = box.new(0, 3, 2, 1, text = "a")\nvar c = box.copy(b)\nbox.set_text(c, "b")', CANDLES.slice(0, 3));
    expect(e.outputs.boxes.map((b) => b.text)).toEqual(['a', 'b']);
  });

  it('copies a line and a box with method syntax and with the function form', () => {
    const e = run(HEAD + 'var l = line.new(0, 1, 2, 3)\nvar c = l.copy()\nvar b = box.new(0, 3, 2, 1)\nvar d = b.copy()\nvar e2 = box.copy(b)\nvar arr = array.new_int(0)\narr.push(1)\nvar arr2 = arr.copy()\nplot(arr2.size(), "n")', CANDLES.slice(0, 3));
    expect([e.outputs.lines.length, e.outputs.boxes.length]).toEqual([2, 3]);
    expect(e.outputs.plots[0].values[2]).toBe(1);
  });

  it('evaluates the receiver of a shared method name once', () => {
    const e = run(HEAD + 'make() =>\n    box.new(bar_index, 3, bar_index + 1, 1)\nif bar_index < 3\n    make().delete()', CANDLES.slice(0, 5));
    expect(e.outputs.boxes).toHaveLength(0);
  });

  it('does nothing for na boxes', () => {
    const b: Box[] = boxesOf('var b = box.new(na, 1, 1, 0)\nvar x = na\nbox.set_text(x, "n")\nbox.delete(x)\nbox.set_left(x, 1)');
    expect(b).toHaveLength(1);
  });

  it('rejects a value that is not a box', () => {
    expect(compile(HEAD + 'box.set_left(5, 1)').run(CANDLES.slice(0, 3)).error?.message).toBe('box.set_left: the first argument must be a box');
    expect(compile(HEAD + 'var t = label.new(0, 1, "x")\nbox.delete(t)').run(CANDLES.slice(0, 3)).error?.message).toBe('box.delete: the first argument must be a box');
  });

  it('reports unknown values in setters', () => {
    expect(compile(HEAD + 'var b = box.new(0, 3, 2, 1)\nbox.set_extend(b, "up")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/box\.set_extend: extend must be one of/);
    expect(compile(HEAD + 'var b = box.new(0, 3, 2, 1)\nbox.set_border_style(b, "wavy")').run(CANDLES.slice(0, 3)).error?.message).toMatch(/box\.set_border_style: border_style must be one of/);
  });
});

describe('box getters', () => {
  it('returns the four edges', () => {
    const e = run(HEAD + 'var b = box.new(1, 8, 4, 3)\nplot(box.get_left(b), "l")\nplot(box.get_top(b), "t")\nplot(box.get_right(b), "r")\nplot(box.get_bottom(b), "b")', CANDLES.slice(0, 2));
    expect(e.outputs.plots.map((p) => p.values[1])).toEqual([1, 8, 4, 3]);
  });

  it('works as methods and returns na for an na box', () => {
    const e = run(HEAD + 'var b = box.new(1, 8, 4, 3)\nvar x = na\nplot(b.get_top(), "t")\nplot(box.get_top(x), "n")', CANDLES.slice(0, 2));
    expect(e.outputs.plots[0].values[1]).toBe(8);
    expect(e.outputs.plots[1].values[1]).toBeNaN();
  });
});

describe('boxes and live updates', () => {
  const src = HEAD + 'var b = box.new(0, 3, 1, 1)\nbox.set_right(b, bar_index)\nif bar_index % 3 == 0\n    box.new(bar_index, close + 1, bar_index + 2, close)';
  const snapshot = (e: ReturnType<typeof compile>) => e.outputs.boxes.map((b) => `${b.left}|${b.top}|${b.right}|${b.bottom}`);

  it('does not duplicate boxes when the last bar updates', () => {
    const engine = compile(src);
    const bars = CANDLES.slice(0, 10);
    expect(engine.run(bars).error).toBeNull();
    const first = snapshot(engine);
    expect(engine.run(bars).error).toBeNull();
    expect(snapshot(engine)).toEqual(first);
    engine.run([...bars.slice(0, 9), { ...bars[9], close: bars[9].close + 1 }]);
    expect(engine.outputs.boxes).toHaveLength(first.length);
  });

  it('gives the same boxes after new bars as a fresh run', () => {
    const engine = compile(src);
    engine.run(CANDLES.slice(0, 10));
    engine.run(CANDLES.slice(0, 13));
    expect(snapshot(engine)).toEqual(snapshot(run(src, CANDLES.slice(0, 13))));
  });
});

describe('box restrictions and safety', () => {
  it('is not available inside request.security', () => {
    expect(compileError('x = request.security(syminfo.tickerid, "D", box.new(0, 2, 1, 1) ? 1 : 0)')).toMatch(/box\.new' cannot be used inside request\.security/);
  });

  it('is not available through a method inside request.security', () => {
    expect(compileError('var b = box.new(0, 2, 1, 1)\nx = request.security(syminfo.tickerid, "D", b.get_left())')).toMatch(/cannot be used inside request\.security/);
  });

  it('still reports other box functions as not supported yet', () => {
    expect(compileError('box.set_top_left_point(box.new(0, 2, 1, 1), 1)')).toBe("'box.set_top_left_point' is not supported yet");
  });

  it('keeps memory bounded when a loop creates a lot of boxes', () => {
    const e = run('indicator("B", overlay = true, max_boxes_count = 10)\nfor i = 0 to 20000\n    box.new(i, 2, i + 1, 1, text = "x")', CANDLES.slice(0, 3));
    expect(e.outputs.boxes).toHaveLength(10);
  });

  it('stops a runaway loop that draws boxes with the loop limit', () => {
    const r = compile('indicator("B", overlay = true)\nfor i = 0 to 10000000\n    box.new(i, 2, i + 1, 1)').run(CANDLES.slice(0, 3));
    expect(r.error).not.toBeNull();
  });

  it('treats huge and infinite coordinates as values, not as crashes', () => {
    const [b] = boxesOf('if bar_index == 1\n    box.new(1e308, 1e308, -1e308, -1e308)');
    expect(b.right).toBe(-1e308);
    expect(b.bottom).toBe(-1e308);
  });

  it('does not run text as code or markup', () => {
    const [b] = boxesOf('if bar_index == 1\n    box.new(0, 2, 5, 1, text = "<img src=x onerror=alert(1)>${1+1}")');
    expect(b.text).toBe('<img src=x onerror=alert(1)>${1+1}');
  });

  it('does not let a script reach into the box object', () => {
    expect(compileError('var b = box.new(0, 2, 1, 1)\nx = b.deleted')).toMatch(/not supported yet/);
  });
});

describe('box geometry', () => {
  const W = 800;
  it('orders the corners whichever way they were given', () => {
    expect(boxRect(300, 200, 100, 100, 'none', W)).toEqual({ x: 100, y: 100, w: 200, h: 100 });
  });

  it('extends to the right edge and to the left edge', () => {
    expect(boxRect(100, 50, 300, 150, 'right', W)).toEqual({ x: 100, y: 50, w: W - 100, h: 100 });
    expect(boxRect(100, 50, 300, 150, 'left', W)).toEqual({ x: 0, y: 50, w: 300, h: 100 });
    expect(boxRect(100, 50, 300, 150, 'both', W)).toEqual({ x: 0, y: 50, w: W, h: 100 });
  });

  it('keeps the box when it already reaches past the edge', () => {
    expect(boxRect(-50, 50, 900, 150, 'both', W)).toEqual({ x: -50, y: 50, w: 950, h: 100 });
  });

  it('draws nothing for a corner that is not a number', () => {
    expect(boxRect(NaN, 1, 2, 3, 'none', W)).toBeNull();
    expect(boxRect(1, 1, 2, Infinity, 'none', W)).toBeNull();
  });

  it('has an automatic text size that follows the box height within limits', () => {
    expect(autoTextPx(10)).toBe(8);
    expect(autoTextPx(40)).toBe(12);
    expect(autoTextPx(400)).toBe(16);
  });

  it('wraps text on words at the width, and only when asked to', () => {
    const measure = (s: string): number => s.length * 10;
    expect(wrapLines('aaa bbb ccc', 70, measure, true)).toEqual(['aaa bbb', 'ccc']);
    expect(wrapLines('aaa bbb ccc', 70, measure, false)).toEqual(['aaa bbb ccc']);
    expect(wrapLines('one\ntwo', 500, measure, true)).toEqual(['one', 'two']);
    expect(wrapLines('abcdefghij', 40, measure, true)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('stops laying out text at the line cap and stays cheap for a box narrower than a letter', () => {
    let calls = 0;
    const measure = (s: string): number => {
      calls++;
      return s.length * 10;
    };
    const word = 'x'.repeat(500);
    expect(wrapLines(word, -4, measure, true, 5)).toHaveLength(5);
    expect(wrapLines(word, 5, measure, true, 5)).toHaveLength(5);
    expect(wrapLines(word + ' ' + word, 40, measure, true, 3)).toEqual(['xxxx', 'xxxx', 'xxxx']);
    expect(calls).toBeLessThan(150);
  });

  it('finds the cut inside a long word with a handful of measurements', () => {
    let calls = 0;
    const measure = (s: string): number => {
      calls++;
      return s.length * 10;
    };
    expect(wrapLines('y'.repeat(500), 2000, measure, true)).toEqual(['y'.repeat(200), 'y'.repeat(200), 'y'.repeat(100)]);
    expect(calls).toBeLessThan(60);
  });

  it('places the text by its alignment inside the box', () => {
    const rect = { x: 100, y: 100, w: 200, h: 80 };
    expect(boxTextOrigin(rect, 'center', 'center', 20, 6)).toEqual({ x: 200, y: 130, align: 'center' });
    expect(boxTextOrigin(rect, 'left', 'top', 20, 6)).toEqual({ x: 106, y: 106, align: 'left' });
    expect(boxTextOrigin(rect, 'right', 'bottom', 20, 6)).toEqual({ x: 294, y: 154, align: 'right' });
  });
});
