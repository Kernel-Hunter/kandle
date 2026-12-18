import { describe, expect, it } from 'vitest';
import { compileScript } from '../../src/script/engine';
import { layoutTable } from '../../src/script/tableLayout';
import type { Table } from '../../src/script/outputs';
import { CANDLES, run } from './fixtures';

const HEAD = 'indicator("T", overlay = true)\n';
const tablesOf = (src: string, candles = CANDLES.slice(0, 20)): Table[] => run(HEAD + src, candles).outputs.tables;

function compileError(body: string): string {
  const r = compileScript(HEAD + body);
  return r.ok ? '' : r.error.message;
}

function runError(body: string): string {
  const r = compileScript(HEAD + body);
  if (!r.ok) return r.error.message;
  const res = r.engine.run(CANDLES.slice(0, 20));
  return res.error ? res.error.message : '';
}

describe('table.new', () => {
  it('makes a table with the defaults', () => {
    const [t] = tablesOf('var t = table.new(position.top_right, 3, 2)');
    expect([t.position, t.columns, t.rows]).toEqual(['top_right', 3, 2]);
    expect([t.bgcolor, t.frameColor, t.borderColor]).toEqual([null, null, null]);
    expect([t.frameWidth, t.borderWidth]).toEqual([0, 0]);
    expect(t.deleted).toBe(false);
  });

  it('reads colors and widths by name', () => {
    const [t] = tablesOf('var t = table.new(position.middle_center, 2, 2, bgcolor = color.orange, frame_color = color.red, frame_width = 2, border_color = color.gray, border_width = 1)');
    expect(t.bgcolor).toMatch(/^rgb/);
    expect(t.frameColor).toBe('rgb(255,82,82)');
    expect([t.frameWidth, t.borderWidth]).toEqual([2, 1]);
    expect(t.borderColor).toMatch(/^rgb/);
  });

  it('knows all nine positions', () => {
    const names = ['top', 'middle', 'bottom'].flatMap((v) => ['left', 'center', 'right'].map((h) => `${v}_${h}`));
    const src = names.map((n) => `table.new(position.${n}, 1, 1)`).join('\n');
    const tables = tablesOf(src);
    expect(tables.map((t) => t.position).sort()).toEqual([...names].sort());
  });

  it('keeps only the newest table at a position, so a table per bar stays at one', () => {
    const tables = tablesOf('t = table.new(position.top_left, 2, 2)\ntable.cell(t, 0, 0, str.tostring(bar_index))', CANDLES.slice(0, 300));
    expect(tables).toHaveLength(1);
    expect(tables[0].cellAt(0, 0)!.text).toBe('299');
  });

  it('never holds more than nine tables', () => {
    const src = 'for i = 0 to 40\n    p = i % 9 == 0 ? position.top_left : i % 9 == 1 ? position.top_center : i % 9 == 2 ? position.top_right : i % 9 == 3 ? position.middle_left : i % 9 == 4 ? position.middle_center : i % 9 == 5 ? position.middle_right : i % 9 == 6 ? position.bottom_left : i % 9 == 7 ? position.bottom_center : position.bottom_right\n    table.new(p, 1, 1)';
    expect(tablesOf(src).length).toBeLessThanOrEqual(9);
  });

  it('caps columns and rows at 40', () => {
    const [t] = tablesOf('table.new(position.top_left, 1000, 5000)');
    expect([t.columns, t.rows]).toEqual([40, 40]);
  });

  it('rejects a column or row count below one and a bad position', () => {
    expect(runError('table.new(position.top_left, 0, 2)')).toMatch(/columns/);
    expect(runError('table.new(position.top_left, 2, na)')).toMatch(/rows/);
    expect(runError('table.new("nowhere", 2, 2)')).toMatch(/position/);
  });
});

describe('table.cell', () => {
  it('sets the text and the defaults of a cell', () => {
    const [t] = tablesOf('var t = table.new(position.top_right, 2, 2)\ntable.cell(t, 1, 0, "Hi")');
    const c = t.cellAt(1, 0)!;
    expect(c.text).toBe('Hi');
    expect([c.halign, c.valign, c.textSize, c.width, c.height]).toEqual(['center', 'center', 'normal', 0, 0]);
    expect([c.textColor, c.bgcolor]).toEqual([null, null]);
  });

  it('takes every option by name', () => {
    const [t] = tablesOf('var t = table.new(position.top_right, 2, 2)\ntable.cell(t, 0, 1, "x", width = 20, height = 10, text_color = color.white, text_halign = text.align_left, text_valign = text.align_top, text_size = size.large, bgcolor = color.blue, tooltip = "tip")');
    const c = t.cellAt(0, 1)!;
    expect([c.width, c.height, c.textColor, c.halign, c.valign, c.textSize, c.bgcolor]).toEqual([20, 10, 'rgb(255,255,255)', 'left', 'top', 'large', 'rgb(33,150,243)']);
  });

  it('works as a method and with positional arguments', () => {
    const [t] = tablesOf('var t = table.new(position.top_right, 2, 2)\nt.cell(0, 0, "a", 0, 0, color.red)');
    expect(t.cellAt(0, 0)!.textColor).toBe('rgb(255,82,82)');
  });

  it('errors for a cell outside the table, naming the limit', () => {
    expect(runError('var t = table.new(position.top_right, 2, 2)\ntable.cell(t, 2, 0, "x")')).toMatch(/column 2.*2 columns/);
    expect(runError('var t = table.new(position.top_right, 2, 2)\ntable.cell(t, 0, -1, "x")')).toMatch(/row -1/);
  });

  it('cuts very long text', () => {
    const [t] = tablesOf('var t = table.new(position.top_right, 1, 1)\ns = ""\nfor i = 0 to 999\n    s := s + "ab"\ntable.cell(t, 0, 0, s)');
    expect(t.cellAt(0, 0)!.text.length).toBe(500);
  });

  it('calls on na do nothing', () => {
    expect(runError('var table t = na\ntable.cell(t, 0, 0, "x")\ntable.delete(t)')).toBe('');
  });

  it('thousands of cell calls per bar stay inside the grid', () => {
    const [t] = tablesOf('var t = table.new(position.top_left, 40, 40)\nfor i = 0 to 4999\n    table.cell(t, i % 40, i % 40, "x")', CANDLES.slice(0, 50));
    expect(t.cellCount()).toBeLessThanOrEqual(1600);
  });
});

describe('table setters', () => {
  const T = 'var t = table.new(position.top_left, 3, 3)\ntable.cell(t, 1, 1, "x")\n';
  it('changes the table', () => {
    const [t] = tablesOf(`${T}table.set_bgcolor(t, color.red)\ntable.set_border_color(t, color.green)\ntable.set_border_width(t, 2)\ntable.set_frame_color(t, color.blue)\ntable.set_frame_width(t, 3)`);
    expect([t.bgcolor, t.borderColor, t.borderWidth, t.frameColor, t.frameWidth]).toEqual(['rgb(255,82,82)', 'rgb(76,175,80)', 2, 'rgb(33,150,243)', 3]);
  });

  it('moves the table, replacing what is at the new position', () => {
    const tables = tablesOf('a = table.new(position.top_left, 1, 1)\nb = table.new(position.top_right, 1, 1)\ntable.set_position(a, position.top_right)');
    expect(tables.map((t) => t.position)).toEqual(['top_right']);
    expect(tables[0].cellAt(0, 0)).toBeDefined();
  });

  it('changes a cell', () => {
    const [t] = tablesOf(`${T}table.set_cell_text(t, 1, 1, "y")\ntable.set_cell_bgcolor(t, 1, 1, color.red)\ntable.set_cell_text_color(t, 1, 1, color.white)\ntable.set_cell_text_size(t, 1, 1, size.small)\ntable.set_cell_text_halign(t, 1, 1, text.align_right)\ntable.set_cell_text_valign(t, 1, 1, text.align_bottom)\ntable.set_cell_width(t, 1, 1, 30)\ntable.set_cell_height(t, 1, 1, 12)\ntable.set_cell_tooltip(t, 1, 1, "tip")`);
    const c = t.cellAt(1, 1)!;
    expect([c.text, c.bgcolor, c.textColor, c.textSize, c.halign, c.valign, c.width, c.height]).toEqual(['y', 'rgb(255,82,82)', 'rgb(255,255,255)', 'small', 'right', 'bottom', 30, 12]);
  });

  it('works as methods', () => {
    const [t] = tablesOf(`${T}t.set_bgcolor(color.red)\nt.set_cell_text(1, 1, "z")`);
    expect([t.bgcolor, t.cellAt(1, 1)!.text]).toEqual(['rgb(255,82,82)', 'z']);
  });

  it('rejects a text size that is an inherited object name', () => {
    expect(runError(`${T}table.set_cell_text_size(t, 1, 1, "constructor")`)).toMatch(/text_size/);
  });

  it('rejects an unknown text size', () => {
    expect(runError(`${T}table.set_cell_text_size(t, 1, 1, "huge2")`)).toMatch(/text_size/);
  });
});

describe('table.merge_cells, clear and delete', () => {
  it('merges a block into its top left cell', () => {
    const [t] = tablesOf('var t = table.new(position.top_left, 3, 2)\ntable.cell(t, 0, 0, "wide")\ntable.merge_cells(t, 0, 0, 2, 0)');
    expect(t.cellAt(0, 0)!.span).toEqual({ columns: 3, rows: 1 });
    expect(t.cellAt(1, 0)!.coveredBy).toEqual([0, 0]);
  });

  it('clears the cells in a range, or all of them', () => {
    const [t] = tablesOf('var t = table.new(position.top_left, 3, 3)\nfor c = 0 to 2\n    for r = 0 to 2\n        table.cell(t, c, r, "x")\ntable.clear(t, 0, 0, 1, 1)');
    expect(t.cellAt(0, 0)!.text).toBe('');
    expect(t.cellAt(1, 1)!.text).toBe('');
    expect(t.cellAt(2, 2)!.text).toBe('x');
    const [all] = tablesOf('var t = table.new(position.top_left, 2, 2)\ntable.cell(t, 1, 1, "x")\ntable.clear(t)');
    expect(all.cellAt(1, 1)!.text).toBe('');
  });

  it('clearing part of a merged block splits the block, so no cell stays hidden', () => {
    const [t] = tablesOf('var t = table.new(position.top_left, 3, 1)\ntable.cell(t, 0, 0, "wide")\ntable.merge_cells(t, 0, 0, 2, 0)\ntable.clear(t, 0, 0, 0, 0)');
    expect(t.cellAt(1, 0)!.coveredBy).toBeNull();
    expect(t.cellAt(2, 0)!.coveredBy).toBeNull();
    const [u] = tablesOf('var t = table.new(position.top_left, 3, 1)\ntable.cell(t, 0, 0, "wide")\ntable.merge_cells(t, 0, 0, 2, 0)\ntable.clear(t, 2, 0, 2, 0)');
    expect(u.cellAt(0, 0)!.span).toBeNull();
  });

  it('errors for a clear range outside the table', () => {
    expect(runError('var t = table.new(position.top_left, 2, 2)\ntable.clear(t, 5, 5, 9, 9)')).toMatch(/outside the table/);
  });

  it('deletes a table so it is not drawn', () => {
    const tables = tablesOf('var t = table.new(position.top_left, 2, 2)\nif bar_index == 5\n    table.delete(t)');
    expect(tables.filter((t) => !t.deleted)).toHaveLength(0);
  });
});

describe('compiler rules', () => {
  it('is not allowed inside request.security', () => {
    expect(compileError('x = request.security(syminfo.tickerid, "D", table.new(position.top_left, 1, 1))')).toMatch(/table\.new.*request\.security/);
  });

  it('recalculates cleanly: a second run does not add tables', () => {
    const engine = run(HEAD + 'table.new(position.top_left, 1, 1)');
    engine.run(CANDLES.slice(0, 20));
    expect(engine.outputs.tables).toHaveLength(1);
  });
});

describe('layoutTable', () => {
  const measure = (s: string): number => s.length * 7;
  const make = (src: string): Table => tablesOf(src)[0];

  it('sizes columns and rows to the widest text, with padding', () => {
    const t = make('var t = table.new(position.top_left, 2, 1)\ntable.cell(t, 0, 0, "ab")\ntable.cell(t, 1, 0, "abcd")');
    const l = layoutTable(t, 400, 300, measure);
    expect(l.colWidths[1]).toBeGreaterThan(l.colWidths[0]);
    expect(l.colWidths[1] - l.colWidths[0]).toBe(14);
    expect(l.w).toBe(l.colWidths[0] + l.colWidths[1]);
    expect(l.h).toBe(l.rowHeights[0]);
  });

  it('anchors each position to its corner or edge inside a margin, in pane pixels', () => {
    const src = (p: string): string => `var t = table.new(position.${p}, 1, 1)\ntable.cell(t, 0, 0, "abcd")`;
    const at = (p: string) => layoutTable(make(src(p)), 400, 300, measure);
    const tl = at('top_left');
    expect([tl.x, tl.y]).toEqual([8, 8]);
    const br = at('bottom_right');
    expect([br.x + br.w, br.y + br.h]).toEqual([392, 292]);
    const mc = at('middle_center');
    expect(mc.x + mc.w / 2).toBeCloseTo(200, 0);
    expect(mc.y + mc.h / 2).toBeCloseTo(150, 0);
    const tc = at('top_center');
    expect(tc.y).toBe(8);
    const ml = at('middle_left');
    expect(ml.x).toBe(8);
  });

  it('does not move when the pane size stays the same, whatever the chart does', () => {
    const t = make('var t = table.new(position.top_right, 1, 1)\ntable.cell(t, 0, 0, "abcd")');
    expect(layoutTable(t, 500, 300, measure)).toEqual(layoutTable(t, 500, 300, measure));
  });

  it('takes width and height as a percent of the pane', () => {
    const t = make('var t = table.new(position.top_left, 1, 1)\ntable.cell(t, 0, 0, "a", width = 50, height = 20)');
    const l = layoutTable(t, 400, 300, measure);
    expect([l.w, l.h]).toEqual([200, 60]);
  });

  it('shrinks to fit a narrow pane instead of running off it', () => {
    const t = make('var t = table.new(position.top_right, 3, 1)\ntable.cell(t, 0, 0, "aaaaaaaaaa")\ntable.cell(t, 1, 0, "bbbbbbbbbb")\ntable.cell(t, 2, 0, "cccccccccc")');
    const l = layoutTable(t, 160, 300, measure);
    expect(l.w).toBeLessThanOrEqual(160 - 16);
    expect(l.x).toBeGreaterThanOrEqual(8);
  });

  it('stretches a merged cell across its columns and grows the last one if the text needs it', () => {
    const t = make('var t = table.new(position.top_left, 2, 2)\ntable.cell(t, 0, 0, "a very long heading")\ntable.merge_cells(t, 0, 0, 1, 0)\ntable.cell(t, 0, 1, "x")\ntable.cell(t, 1, 1, "y")');
    const l = layoutTable(t, 600, 300, measure);
    const head = l.cells.find((c) => c.column === 0 && c.row === 0)!;
    expect(head.w).toBe(l.w);
    expect(head.w).toBeGreaterThanOrEqual(measure('a very long heading') + 12);
    expect(l.cells.find((c) => c.column === 1 && c.row === 0)).toBeUndefined();
  });

  it('gives every grid position a border rectangle, touched or not, and one for a merged block', () => {
    const t = make('var t = table.new(position.top_left, 3, 2)\ntable.cell(t, 0, 0, "head")\ntable.merge_cells(t, 0, 0, 1, 0)\ntable.cell(t, 2, 1, "z")');
    const l = layoutTable(t, 600, 300, measure);
    expect(l.grid).toHaveLength(5);
    expect(l.grid.find((g) => g.x === 0 && g.y === 0)!.w).toBe(l.colWidths[0] + l.colWidths[1]);
  });

  it('counts the lines of multi-line text for the row height', () => {
    const one = layoutTable(make('var t = table.new(position.top_left, 1, 1)\ntable.cell(t, 0, 0, "a")'), 400, 300, measure);
    const two = layoutTable(make('var t = table.new(position.top_left, 1, 1)\ntable.cell(t, 0, 0, "a\\nb")'), 400, 300, measure);
    expect(two.h).toBeGreaterThan(one.h);
  });
});
