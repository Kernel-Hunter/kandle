/** Where a script table sits in a pane and how big each cell is. Pure geometry, so it can be tested without a canvas. */
import { BOX_TEXT_SIZES } from './boxLayout';
import type { Table, TableCell } from './values';

/** Gap between a table and the pane edge it is anchored to. */
export const TABLE_MARGIN = 8;

export interface LaidOutCell {
  column: number;
  row: number;
  cell: TableCell;
  /** Position inside the table and size, covering the whole merged block for a merged cell. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Text size in pixels, the line height and the padding around the text. */
  px: number;
  lineHeight: number;
  padX: number;
  padY: number;
}

export interface TableLayout {
  /** The table's top left corner and size in pane pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  colWidths: number[];
  rowHeights: number[];
  cells: LaidOutCell[];
  /** One rectangle per grid position that is not covered by a merged block (a merged block is one), for borders. */
  grid: Array<{ x: number; y: number; w: number; h: number }>;
}

/** The pixel size for a text size name; size.auto draws as size.normal. */
export function cellTextPx(size: string): number {
  const px = BOX_TEXT_SIZES[size] ?? 12;
  return px === 0 ? 12 : px;
}

/**
 * Sizes every column and row from the cells' text (or their width and height, which are a percent of
 * the pane), then anchors the table to its position. A table wider or taller than the pane minus the
 * margins is scaled down to fit. `measure` gives the width of a string in pixels for a text size.
 */
export function layoutTable(table: Table, paneW: number, paneH: number, measure: (text: string, px: number) => number): TableLayout {
  const colWidths = new Array<number>(table.columns).fill(0);
  const rowHeights = new Array<number>(table.rows).fill(0);
  const items: LaidOutCell[] = [];
  const spanned: LaidOutCell[] = [];

  for (const { column, row, cell } of table.cells()) {
    if (cell.coveredBy) continue;
    const px = cellTextPx(cell.textSize);
    const lineHeight = Math.round(px * 1.3);
    const padX = Math.max(4, Math.round(px * 0.5));
    const padY = Math.max(2, Math.round(px * 0.3));
    const lines = cell.text === '' ? [] : cell.text.split('\n');
    const textW = lines.reduce((m, l) => Math.max(m, measure(l, px)), 0);
    const autoW = lines.length ? Math.ceil(textW) + 2 * padX : 0;
    const autoH = lines.length ? lines.length * lineHeight + 2 * padY : 0;
    const w = cell.width > 0 ? Math.round((cell.width / 100) * paneW) : autoW;
    const h = cell.height > 0 ? Math.round((cell.height / 100) * paneH) : autoH;
    const item: LaidOutCell = { column, row, cell, x: 0, y: 0, w: 0, h: 0, px, lineHeight, padX, padY };
    items.push(item);
    const cols = cell.span?.columns ?? 1;
    const rows = cell.span?.rows ?? 1;
    if (cols === 1) colWidths[column] = Math.max(colWidths[column], w);
    if (rows === 1) rowHeights[row] = Math.max(rowHeights[row], h);
    if (cols > 1 || rows > 1) spanned.push(Object.assign(item, { w, h }));
  }
  // A merged cell that needs more than its columns and rows give grows the last of them.
  for (const item of spanned) {
    const cols = item.cell.span!.columns;
    const rows = item.cell.span!.rows;
    const have = colWidths.slice(item.column, item.column + cols).reduce((a, b) => a + b, 0);
    if (item.w > have) colWidths[item.column + cols - 1] += item.w - have;
    const tall = rowHeights.slice(item.row, item.row + rows).reduce((a, b) => a + b, 0);
    if (item.h > tall) rowHeights[item.row + rows - 1] += item.h - tall;
  }

  const fit = (sizes: number[], room: number): void => {
    const total = sizes.reduce((a, b) => a + b, 0);
    if (total > room && total > 0) {
      const k = Math.max(0, room) / total;
      for (let i = 0; i < sizes.length; i++) sizes[i] = Math.floor(sizes[i] * k);
    }
  };
  fit(colWidths, paneW - 2 * TABLE_MARGIN);
  fit(rowHeights, paneH - 2 * TABLE_MARGIN);

  const w = colWidths.reduce((a, b) => a + b, 0);
  const h = rowHeights.reduce((a, b) => a + b, 0);
  const [v, hz] = table.position.split('_') as ['top' | 'middle' | 'bottom', 'left' | 'center' | 'right'];
  const x = hz === 'left' ? TABLE_MARGIN : hz === 'right' ? paneW - TABLE_MARGIN - w : Math.round((paneW - w) / 2);
  const y = v === 'top' ? TABLE_MARGIN : v === 'bottom' ? paneH - TABLE_MARGIN - h : Math.round((paneH - h) / 2);

  const starts = (sizes: number[]): number[] => {
    const out: number[] = [];
    let at = 0;
    for (const s of sizes) {
      out.push(at);
      at += s;
    }
    out.push(at);
    return out;
  };
  const xs = starts(colWidths);
  const ys = starts(rowHeights);
  for (const item of items) {
    const cols = item.cell.span?.columns ?? 1;
    const rows = item.cell.span?.rows ?? 1;
    item.x = xs[item.column];
    item.y = ys[item.row];
    item.w = xs[item.column + cols] - xs[item.column];
    item.h = ys[item.row + rows] - ys[item.row];
  }
  const grid: TableLayout['grid'] = [];
  for (let r = 0; r < table.rows; r++) {
    for (let c = 0; c < table.columns; c++) {
      const cell = table.peek(c, r);
      if (cell?.coveredBy) continue;
      const cols = cell?.span?.columns ?? 1;
      const rows = cell?.span?.rows ?? 1;
      grid.push({ x: xs[c], y: ys[r], w: xs[c + cols] - xs[c], h: ys[r + rows] - ys[r] });
    }
  }
  return { x, y, w, h, colWidths, rowHeights, cells: items, grid };
}
