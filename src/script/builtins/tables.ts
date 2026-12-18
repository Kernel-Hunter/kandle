/**
 * Tables a script draws: table.new, table.cell, the table.set_* functions, table.merge_cells,
 * table.clear and table.delete. A table is anchored to a corner or edge of the pane and drawn in
 * screen space. Like the drawing objects it is kept by reference and cannot be rolled back, so
 * these functions are marked `mutates`.
 *
 * Limits: one table per position (a newer one replaces the older, so at most 9 exist), and at most
 * MAX_TABLE_COLUMNS by MAX_TABLE_ROWS cells in each.
 */
import { BOX_TEXT_SIZES } from '../boxLayout';
import type { Runtime } from '../runtime';
import { Color, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS, Table, TableCell, isNa, type BoxHalign, type BoxValign, type TablePosition } from '../values';
import { choice, given, textOf } from './drawings';
import { BuiltinError, CONSTANTS, fn, num } from './registry';

const POSITIONS: readonly TablePosition[] = ['top_left', 'top_center', 'top_right', 'middle_left', 'middle_center', 'middle_right', 'bottom_left', 'bottom_center', 'bottom_right'];
const HALIGNS: readonly BoxHalign[] = ['left', 'center', 'right'];
const VALIGNS: readonly BoxValign[] = ['top', 'center', 'bottom'];

for (const p of POSITIONS) CONSTANTS.set(`position.${p}`, p);

/** The table a call refers to, or null for na (calls on na do nothing). */
function tableTarget(id: unknown, name: string): Table | null {
  if (isNa(id)) return null;
  if (id instanceof Table) return id;
  throw new BuiltinError(`${name}: the first argument must be a table`);
}

function sizeOf(v: unknown, name: string, fallback: string): string {
  if (!given(v)) return fallback;
  if (typeof v === 'string' && Object.hasOwn(BOX_TEXT_SIZES, v)) return v;
  throw new BuiltinError(`${name}: text_size must be one of ${Object.keys(BOX_TEXT_SIZES).map((s) => `size.${s}`).join(', ')}`);
}

/** A color argument: na or left out means none. */
function optColor(v: unknown): string | null {
  return v instanceof Color ? v.css() : null;
}

/** A frame or border width in pixels: 0 draws none. */
function thickness(v: unknown): number {
  const n = num(v);
  return n === n ? Math.max(0, Math.min(20, Math.round(n))) : 0;
}

function countOf(v: unknown, what: string, max: number): number {
  const n = num(v);
  if (!(n >= 1)) throw new BuiltinError(`table.new: ${what} must be a whole number of 1 or more`);
  return Math.min(max, Math.floor(n));
}

function indexOf(v: unknown, what: string, name: string): number {
  const n = num(v);
  if (n !== n) throw new BuiltinError(`${name}: ${what} must be a number`);
  return Math.floor(n);
}

/** A cell the script names; throws when it is outside the table. */
function cellOf(t: Table, column: unknown, row: unknown, name: string): TableCell {
  const c = indexOf(column, 'column', name);
  const r = indexOf(row, 'row', name);
  const cell = t.cellAt(c, r);
  if (cell) return cell;
  const limit = t.columns === MAX_TABLE_COLUMNS || t.rows === MAX_TABLE_ROWS ? ` (a table keeps at most ${MAX_TABLE_COLUMNS} columns and ${MAX_TABLE_ROWS} rows)` : '';
  if (c < 0 || c >= t.columns) throw new BuiltinError(`${name}: column ${c} is outside the table, which has ${t.columns} columns${limit}`);
  throw new BuiltinError(`${name}: row ${r} is outside the table, which has ${t.rows} rows${limit}`);
}

/** Puts a table at its position; the table that was there goes. */
function place(t: Table, rt: Runtime): void {
  for (let i = rt.tables.length - 1; i >= 0; i--) {
    const other = rt.tables[i];
    if (other !== t && other.position === t.position) {
      other.deleted = true;
      rt.tables.splice(i, 1);
    }
  }
  if (!rt.tables.includes(t)) rt.tables.push(t);
}

fn(
  'table.new',
  ['position', 'columns', 'rows', 'bgcolor', 'frame_color', 'frame_width', 'border_color', 'border_width', 'force_overlay'],
  3,
  ([position, columns, rows, bgcolor, frameColor, frameWidth, borderColor, borderWidth], _state, rt: Runtime) => {
    const t = new Table(
      choice(position, POSITIONS, 'top_right', 'position', 'table.new'),
      countOf(columns, 'columns', MAX_TABLE_COLUMNS),
      countOf(rows, 'rows', MAX_TABLE_ROWS),
      optColor(bgcolor),
      optColor(frameColor),
      thickness(frameWidth),
      optColor(borderColor),
      thickness(borderWidth),
    );
    place(t, rt);
    return t;
  },
  { mutates: true },
);

fn(
  'table.cell',
  ['table_id', 'column', 'row', 'text', 'width', 'height', 'text_color', 'text_halign', 'text_valign', 'text_size', 'bgcolor', 'tooltip', 'text_font_family', 'text_formatting'],
  3,
  ([id, column, row, text, width, height, textColor, halign, valign, size, bgcolor]) => {
    const t = tableTarget(id, 'table.cell');
    if (!t) return NaN;
    const cell = cellOf(t, column, row, 'table.cell');
    if (given(text)) cell.text = textOf(text);
    if (given(width)) cell.width = percentOf(width);
    if (given(height)) cell.height = percentOf(height);
    if (given(textColor)) cell.textColor = textColor instanceof Color ? textColor.css() : null;
    if (given(halign)) cell.halign = choice(halign, HALIGNS, 'center', 'text_halign', 'table.cell');
    if (given(valign)) cell.valign = choice(valign, VALIGNS, 'center', 'text_valign', 'table.cell');
    if (given(size)) cell.textSize = sizeOf(size, 'table.cell', 'normal');
    if (given(bgcolor)) cell.bgcolor = bgcolor instanceof Color ? bgcolor.css() : null;
    return NaN;
  },
  { mutates: true },
);

/** A cell width or height: a percent of the pane from 0 to 100, where 0 follows the text. */
function percentOf(v: unknown): number {
  const n = num(v);
  return n === n ? Math.max(0, Math.min(100, n)) : 0;
}

fn(
  'table.delete',
  ['table_id'],
  1,
  ([id], _s, rt) => {
    const t = tableTarget(id, 'table.delete');
    if (t && !t.deleted) {
      t.deleted = true;
      const at = rt.tables.indexOf(t);
      if (at >= 0) rt.tables.splice(at, 1);
    }
    return NaN;
  },
  { mutates: true },
);

fn(
  'table.clear',
  ['table_id', 'start_column', 'start_row', 'end_column', 'end_row'],
  1,
  ([id, c0, r0, c1, r1]) => {
    const t = tableTarget(id, 'table.clear');
    if (!t) return NaN;
    const at = (v: unknown, fallback: number, count: number, what: string): number => {
      if (!given(v)) return fallback;
      const i = indexOf(v, what, 'table.clear');
      if (i < 0 || i >= count) throw new BuiltinError(`table.clear: ${what} ${i} is outside the table, which has ${count} ${what}s`);
      return i;
    };
    const x0 = at(c0, 0, t.columns, 'column');
    const y0 = at(r0, 0, t.rows, 'row');
    t.clear(x0, y0, at(c1, t.columns - 1, t.columns, 'column'), at(r1, t.rows - 1, t.rows, 'row'));
    return NaN;
  },
  { mutates: true },
);

fn(
  'table.merge_cells',
  ['table_id', 'start_column', 'start_row', 'end_column', 'end_row'],
  5,
  ([id, c0, r0, c1, r1]) => {
    const t = tableTarget(id, 'table.merge_cells');
    if (!t) return NaN;
    cellOf(t, c0, r0, 'table.merge_cells');
    cellOf(t, c1, r1, 'table.merge_cells');
    const x0 = Math.floor(num(c0));
    const y0 = Math.floor(num(r0));
    const x1 = Math.floor(num(c1));
    const y1 = Math.floor(num(r1));
    t.merge(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
    return NaN;
  },
  { mutates: true },
);

/** Defines a table.set_* function that changes the table itself. */
function tableSetter(name: string, param: string, apply: (t: Table, v: unknown) => void): void {
  fn(
    `table.${name}`,
    ['table_id', param],
    2,
    ([id, v]) => {
      const t = tableTarget(id, `table.${name}`);
      if (t) apply(t, v);
      return NaN;
    },
    { mutates: true },
  );
}

/** Defines a table.set_cell_* function: `apply` changes the cell from the value after the column and row. */
function cellSetter(name: string, param: string, apply: (cell: TableCell, v: unknown) => void): void {
  fn(
    `table.${name}`,
    ['table_id', 'column', 'row', param],
    4,
    ([id, column, row, v]) => {
      const t = tableTarget(id, `table.${name}`);
      if (t) apply(cellOf(t, column, row, `table.${name}`), v);
      return NaN;
    },
    { mutates: true },
  );
}

fn(
  'table.set_position',
  ['table_id', 'position'],
  2,
  ([id, position], _s, rt: Runtime) => {
    const t = tableTarget(id, 'table.set_position');
    if (!t) return NaN;
    t.position = choice(position, POSITIONS, t.position, 'position', 'table.set_position');
    if (!t.deleted) place(t, rt);
    return NaN;
  },
  { mutates: true },
);
tableSetter('set_bgcolor', 'bgcolor', (t, v) => {
  t.bgcolor = v instanceof Color ? v.css() : null;
});
tableSetter('set_border_color', 'border_color', (t, v) => {
  t.borderColor = v instanceof Color ? v.css() : null;
});
tableSetter('set_border_width', 'border_width', (t, v) => {
  t.borderWidth = thickness(v);
});
tableSetter('set_frame_color', 'frame_color', (t, v) => {
  t.frameColor = v instanceof Color ? v.css() : null;
});
tableSetter('set_frame_width', 'frame_width', (t, v) => {
  t.frameWidth = thickness(v);
});

cellSetter('set_cell_text', 'text', (c, v) => {
  c.text = textOf(v);
});
cellSetter('set_cell_bgcolor', 'bgcolor', (c, v) => {
  c.bgcolor = v instanceof Color ? v.css() : null;
});
cellSetter('set_cell_text_color', 'text_color', (c, v) => {
  c.textColor = v instanceof Color ? v.css() : null;
});
cellSetter('set_cell_text_size', 'text_size', (c, v) => {
  c.textSize = sizeOf(v, 'table.set_cell_text_size', c.textSize);
});
cellSetter('set_cell_text_halign', 'text_halign', (c, v) => {
  c.halign = choice(v, HALIGNS, c.halign, 'text_halign', 'table.set_cell_text_halign');
});
cellSetter('set_cell_text_valign', 'text_valign', (c, v) => {
  c.valign = choice(v, VALIGNS, c.valign, 'text_valign', 'table.set_cell_text_valign');
});
cellSetter('set_cell_width', 'width', (c, v) => {
  c.width = percentOf(v);
});
cellSetter('set_cell_height', 'height', (c, v) => {
  c.height = percentOf(v);
});
// Accepted so scripts that set a tooltip or a font still compile; neither is shown.
cellSetter('set_cell_tooltip', 'tooltip', () => {});
cellSetter('set_cell_text_font_family', 'text_font_family', () => {});
