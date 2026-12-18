/**
 * Runtime values. Numbers are plain JS numbers with NaN standing in for `na`. Bools are
 * JS booleans, strings are JS strings, colors are `Color` instances, and `na` for colors,
 * strings and handles is `null`.
 */

export class Color {
  private cssCache: string | null = null;

  /** r, g, b in 0..255, a in 0..1 (1 = opaque). */
  constructor(
    readonly r: number,
    readonly g: number,
    readonly b: number,
    readonly a: number,
  ) {}

  css(): string {
    if (this.cssCache === null) {
      this.cssCache = this.a >= 1 ? `rgb(${this.r},${this.g},${this.b})` : `rgba(${this.r},${this.g},${this.b},${+this.a.toFixed(3)})`;
    }
    return this.cssCache;
  }

  /** Transparency on the 0..100 scale scripts use (0 = opaque). */
  get transparency(): number {
    return Math.round((1 - this.a) * 100);
  }

  withTransparency(transp: number): Color {
    const t = Math.min(100, Math.max(0, transp));
    return new Color(this.r, this.g, this.b, 1 - t / 100);
  }

  hex(): string {
    const h = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    const base = `#${h(this.r)}${h(this.g)}${h(this.b)}`;
    return this.a >= 1 ? base : `${base}${h(this.a * 255)}`;
  }

  equals(other: Color): boolean {
    return this.r === other.r && this.g === other.g && this.b === other.b && Math.abs(this.a - other.a) < 1e-9;
  }

  static fromHex(hex: string): Color | null {
    const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    const a = m[2] === undefined ? 1 : parseInt(m[2], 16) / 255;
    return new Color((n >> 16) & 255, (n >> 8) & 255, n & 255, a);
  }
}

/** Arrays created with array.new_* and friends. Reference semantics, like the original. */
export class ScriptArray {
  constructor(public items: unknown[]) {}
}

/** Several values returned at once, from `[a, b]` in a function or a built-in like ta.macd. */
export class Tuple {
  constructor(readonly items: unknown[]) {}
}

/** What plot() and hline() return, so fill() can refer to them. */
export class PlotHandle {
  constructor(
    readonly kind: 'plot' | 'hline',
    readonly index: number,
  ) {}
}

export type LabelStyle = 'none' | 'label_up' | 'label_down' | 'label_left' | 'label_right' | 'label_center';
export type LabelXloc = 'bar_index' | 'bar_time';
export type LabelYloc = 'price' | 'abovebar' | 'belowbar';

/**
 * What label.new() returns: a text label the chart draws at a bar and a price. Scripts
 * hold it by reference, so label.set_*() changes the one the chart draws.
 */
export class Label {
  /** True once label.delete() ran or max_labels_count dropped it; it is no longer drawn. */
  deleted = false;

  constructor(
    /** A bar index for xloc.bar_index, a time in milliseconds for xloc.bar_time; NaN draws nothing. */
    public x: number,
    /** A price; ignored for yloc.abovebar and yloc.belowbar. NaN draws nothing. */
    public y: number,
    public xloc: LabelXloc,
    public yloc: LabelYloc,
    public text: string,
    /** Fill color as CSS, or null for no fill. */
    public color: string | null,
    public textColor: string | null,
    public style: LabelStyle,
    /** Text size name: auto, tiny, small, normal, large or huge. */
    public size: string,
    public tooltip: string,
  ) {}
}

export type LineExtend = 'none' | 'left' | 'right' | 'both';
export type LineDrawStyle = 'solid' | 'dashed' | 'dotted';

/**
 * What line.new() returns: a straight line between two points, each a bar and a price.
 * Scripts hold it by reference, so line.set_*() changes the one the chart draws.
 */
export class Line {
  /** True once line.delete() ran or max_lines_count dropped it; it is no longer drawn. */
  deleted = false;

  constructor(
    /** Bar indexes for xloc.bar_index, times in milliseconds for xloc.bar_time; NaN draws nothing. */
    public x1: number,
    public y1: number,
    public x2: number,
    public y2: number,
    public xloc: LabelXloc,
    public extend: LineExtend,
    /** Line color as CSS, or null to draw nothing. */
    public color: string | null,
    public style: LineDrawStyle,
    public width: number,
  ) {}

  copy(): Line {
    return new Line(this.x1, this.y1, this.x2, this.y2, this.xloc, this.extend, this.color, this.style, this.width);
  }
}

export type TablePosition = 'top_left' | 'top_center' | 'top_right' | 'middle_left' | 'middle_center' | 'middle_right' | 'bottom_left' | 'bottom_center' | 'bottom_right';

/** The most columns and rows a table keeps, so a script cannot ask for a grid it could never show. */
export const MAX_TABLE_COLUMNS = 40;
export const MAX_TABLE_ROWS = 40;

/** One cell of a table. Colors are CSS, or null for the theme's own (text) or none (background). */
export class TableCell {
  text = '';
  /** Width and height as a percent of the pane; 0 sizes the cell to its text. */
  width = 0;
  height = 0;
  textColor: string | null = null;
  bgcolor: string | null = null;
  halign: BoxHalign = 'center';
  valign: BoxValign = 'center';
  textSize = 'normal';
  /** Set on the top left cell of a merged block: how many columns and rows it covers. */
  span: { columns: number; rows: number } | null = null;
  /** Set on every other cell of a merged block: the column and row of the cell that covers it. */
  coveredBy: [number, number] | null = null;
}

/**
 * What table.new() returns: a grid drawn at a corner or edge of the pane, in screen space,
 * so it stays put when the chart is panned or zoomed. Cells exist once the script touches them.
 */
export class Table {
  /** True once table.delete() ran or a newer table took the position; it is no longer drawn. */
  deleted = false;
  private readonly grid = new Map<number, TableCell>();

  constructor(
    public position: TablePosition,
    public readonly columns: number,
    public readonly rows: number,
    public bgcolor: string | null,
    public frameColor: string | null,
    public frameWidth: number,
    public borderColor: string | null,
    public borderWidth: number,
  ) {}

  /** The cell at a column and row, made on first use; undefined outside the table. */
  cellAt(column: number, row: number): TableCell | undefined {
    if (!Number.isInteger(column) || !Number.isInteger(row) || column < 0 || row < 0 || column >= this.columns || row >= this.rows) return undefined;
    const key = row * MAX_TABLE_COLUMNS + column;
    let cell = this.grid.get(key);
    if (!cell) {
      cell = new TableCell();
      this.grid.set(key, cell);
    }
    return cell;
  }

  /** How many cells the script has touched. */
  cellCount(): number {
    return this.grid.size;
  }

  /** The touched cells with their column and row, in no set order. */
  *cells(): IterableIterator<{ column: number; row: number; cell: TableCell }> {
    for (const [key, cell] of this.grid) yield { column: key % MAX_TABLE_COLUMNS, row: Math.floor(key / MAX_TABLE_COLUMNS), cell };
  }

  /** The cell at a column and row if the script has touched it. */
  peek(column: number, row: number): TableCell | undefined {
    return this.grid.get(row * MAX_TABLE_COLUMNS + column);
  }

  /** Splits every merged block that touches the area from (c0, r0) to (c1, r1) back into single cells. */
  private unmerge(c0: number, r0: number, c1: number, r1: number): void {
    for (const { column, row, cell } of [...this.cells()]) {
      if (!cell.span) continue;
      if (column > c1 || column + cell.span.columns - 1 < c0 || row > r1 || row + cell.span.rows - 1 < r0) continue;
      for (let r = row; r < row + cell.span.rows; r++) for (let c = column; c < column + cell.span.columns; c++) if (c !== column || r !== row) this.cellAt(c, r)!.coveredBy = null;
      cell.span = null;
    }
  }

  /** Drops the cells from (c0, r0) to (c1, r1); merged blocks that touch the range are split first. */
  clear(c0: number, r0: number, c1: number, r1: number): void {
    this.unmerge(c0, r0, c1, r1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.grid.delete(r * MAX_TABLE_COLUMNS + c);
  }

  /** Joins the block from (c0, r0) to (c1, r1) into its top left cell. Blocks it overlaps are split first. */
  merge(c0: number, r0: number, c1: number, r1: number): void {
    this.unmerge(c0, r0, c1, r1);
    if (c0 === c1 && r0 === r1) return;
    this.cellAt(c0, r0)!.span = { columns: c1 - c0 + 1, rows: r1 - r0 + 1 };
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (c !== c0 || r !== r0) this.cellAt(c, r)!.coveredBy = [c0, r0];
  }
}

export type BoxHalign = 'left' | 'center' | 'right';
export type BoxValign = 'top' | 'center' | 'bottom';
export type BoxTextWrap = 'none' | 'auto';

/**
 * What box.new() returns: a rectangle between two corners, each a bar and a price.
 * Scripts hold it by reference, so box.set_*() changes the one the chart draws.
 */
export class Box {
  /** True once box.delete() ran or max_boxes_count dropped it; it is no longer drawn. */
  deleted = false;

  constructor(
    /** Bar indexes for xloc.bar_index, times in milliseconds for xloc.bar_time; NaN draws nothing. */
    public left: number,
    public top: number,
    public right: number,
    public bottom: number,
    public xloc: LabelXloc,
    public extend: LineExtend,
    /** Border color as CSS, or null for no border. */
    public borderColor: string | null,
    public borderWidth: number,
    public borderStyle: LineDrawStyle,
    /** Fill color as CSS, or null for no fill. */
    public bgcolor: string | null,
    public text: string,
    /** A size name from size.*, where auto follows the height of the box. */
    public textSize: string,
    /** Text color as CSS, or null to draw no text. */
    public textColor: string | null,
    public textHalign: BoxHalign,
    public textValign: BoxValign,
    public textWrap: BoxTextWrap,
  ) {}

  copy(): Box {
    return new Box(this.left, this.top, this.right, this.bottom, this.xloc, this.extend, this.borderColor, this.borderWidth, this.borderStyle, this.bgcolor, this.text, this.textSize, this.textColor, this.textHalign, this.textValign, this.textWrap);
  }
}

export function isNa(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));
}

/** Truthiness for conditions: na and 0 are false. */
export function truthy(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  return v !== null && v !== undefined && v !== '';
}

export function toNumber(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return NaN;
}

export function typeName(v: unknown): string {
  if (v === null || v === undefined) return 'na';
  if (typeof v === 'number') return Number.isNaN(v) ? 'na' : Number.isInteger(v) ? 'int' : 'float';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'string') return 'string';
  if (v instanceof Color) return 'color';
  if (v instanceof ScriptArray) return 'array';
  if (v instanceof Tuple) return 'tuple';
  if (v instanceof PlotHandle) return v.kind;
  if (v instanceof Label) return 'label';
  if (v instanceof Line) return 'line';
  if (v instanceof Box) return 'box';
  if (v instanceof Table) return 'table';
  return 'value';
}

/** Formats a number the way str.tostring does by default: up to 10 significant decimals, no trailing zeros. */
export function formatNumber(v: number, format?: string): string {
  if (Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? 'Infinity' : '-Infinity';
  if (format) {
    if (format === 'percent') return `${formatNumber(v * 1)}%`;
    if (format === 'integer') return String(Math.round(v));
    const m = /^#*(?:,##0|0)?(?:\.(0+|#+))?$/.exec(format);
    if (m) {
      const decimals = m[1]?.length ?? 0;
      const fixed = v.toFixed(decimals);
      return m[1]?.startsWith('#') ? String(Number(fixed)) : fixed;
    }
  }
  if (Number.isInteger(v)) return String(v);
  return String(Number(v.toFixed(10)));
}

export function valueToString(v: unknown, format?: string): string {
  if (typeof v === 'number') return formatNumber(v, format);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'string') return v;
  if (v === null || v === undefined) return 'NaN';
  if (v instanceof Color) return v.hex();
  if (v instanceof ScriptArray) return `[${v.items.map((x) => valueToString(x)).join(', ')}]`;
  return typeName(v);
}

export function valuesEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Color && b instanceof Color) return a.equals(b);
  return a === b;
}
