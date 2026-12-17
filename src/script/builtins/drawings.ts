/**
 * Drawing objects a script creates while it runs. For now: label.new and the label.* functions,
 * and line.new and the line.* functions.
 *
 * A label or line is an object the script keeps a reference to. Creating, changing and deleting it
 * cannot be rolled back, so these functions are marked `mutates`: a live update of the last
 * bar runs the script again from the first bar, like arrays do.
 */
import { LABEL_TEXT_SIZES } from '../labelLayout';
import type { Runtime } from '../runtime';
import { Color, Label, Line, isNa, type LabelStyle, type LabelXloc, type LabelYloc, type LineDrawStyle, type LineExtend } from '../values';
import { BuiltinError, CONSTANTS, fn, num } from './registry';

/** The longest label text; the original language cuts at 500 characters too. */
export const MAX_LABEL_TEXT = 500;

const DEFAULT_LABEL_COLOR = '#2962ff';
const DEFAULT_LABEL_TEXT_COLOR = '#ffffff';

export const LABEL_STYLES: readonly LabelStyle[] = ['none', 'label_up', 'label_down', 'label_left', 'label_right', 'label_center'];
const XLOCS: readonly LabelXloc[] = ['bar_index', 'bar_time'];
const YLOCS: readonly LabelYloc[] = ['price', 'abovebar', 'belowbar'];

for (const s of LABEL_STYLES) CONSTANTS.set(`label.style_${s}`, s);
for (const x of XLOCS) CONSTANTS.set(`xloc.${x}`, x);
for (const y of YLOCS) CONSTANTS.set(`yloc.${y}`, y);
// Accepted so scripts that pass textalign still compile; labels draw their text centered.
for (const a of ['left', 'center', 'right', 'top', 'bottom']) CONSTANTS.set(`text.align_${a}`, a);

/** An argument the script left out, so the default applies. */
const given = (v: unknown): boolean => v !== undefined;

function choice<T extends string>(v: unknown, options: readonly T[], fallback: T, what: string, name: string): T {
  if (!given(v)) return fallback;
  if (typeof v === 'string' && (options as readonly string[]).includes(v)) return v as T;
  throw new BuiltinError(`${name}: ${what} must be one of ${options.join(', ')}`);
}

function colorOf(v: unknown, fallback: string): string | null {
  if (!given(v)) return fallback;
  return v instanceof Color ? v.css() : null;
}

function textOf(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.length > MAX_LABEL_TEXT ? v.slice(0, MAX_LABEL_TEXT) : v;
}

function sizeOf(v: unknown, name: string): string {
  if (!given(v)) return 'normal';
  if (typeof v === 'string' && v in LABEL_TEXT_SIZES) return v;
  throw new BuiltinError(`${name}: size must be one of ${Object.keys(LABEL_TEXT_SIZES).map((s) => `size.${s}`).join(', ')}`);
}

function xOf(v: unknown, xloc: LabelXloc): number {
  const n = num(v);
  return n !== n ? NaN : xloc === 'bar_index' ? Math.round(n) : n;
}

/** The label a call refers to, or null for na (calls on na do nothing, and getters return na). */
function target(id: unknown, name: string): Label | null {
  if (isNa(id)) return null;
  if (id instanceof Label) return id;
  throw new BuiltinError(`${name}: the first argument must be a label`);
}

fn(
  'label.new',
  ['x', 'y', 'text', 'xloc', 'yloc', 'color', 'style', 'textcolor', 'size', 'textalign', 'tooltip', 'text_font_family', 'force_overlay', 'text_formatting'],
  2,
  ([x, y, text, xloc, yloc, color, style, textcolor, size, , tooltip], _state, rt: Runtime) => {
    const where = choice(xloc, XLOCS, 'bar_index', 'xloc', 'label.new');
    const label = new Label(
      xOf(x, where),
      num(y),
      where,
      choice(yloc, YLOCS, 'price', 'yloc', 'label.new'),
      textOf(text),
      colorOf(color, DEFAULT_LABEL_COLOR),
      colorOf(textcolor, DEFAULT_LABEL_TEXT_COLOR),
      choice(style, LABEL_STYLES, 'label_down', 'style', 'label.new'),
      sizeOf(size, 'label.new'),
      typeof tooltip === 'string' ? tooltip : '',
    );
    rt.labels.push(label);
    // Past max_labels_count the oldest label goes.
    while (rt.labels.length > rt.maxLabels) rt.labels.shift()!.deleted = true;
    return label;
  },
  { mutates: true },
);

fn(
  'label.delete',
  ['id'],
  1,
  ([id], _s, rt) => {
    const label = target(id, 'label.delete');
    if (label && !label.deleted) {
      label.deleted = true;
      const at = rt.labels.indexOf(label);
      if (at >= 0) rt.labels.splice(at, 1);
    }
    return NaN;
  },
  { mutates: true },
);

/** Defines a label.set_* function: `apply` changes the label from the arguments after the id. */
function setter(name: string, params: string[], apply: (label: Label, args: unknown[]) => void): void {
  fn(
    `label.${name}`,
    ['id', ...params],
    params.length + 1,
    ([id, ...args]) => {
      const label = target(id, `label.${name}`);
      if (label) apply(label, args);
      return NaN;
    },
    { mutates: true },
  );
}

setter('set_x', ['x'], (l, [x]) => {
  l.x = xOf(x, l.xloc);
});
setter('set_y', ['y'], (l, [y]) => {
  l.y = num(y);
});
setter('set_xy', ['x', 'y'], (l, [x, y]) => {
  l.x = xOf(x, l.xloc);
  l.y = num(y);
});
setter('set_xloc', ['x', 'xloc'], (l, [x, xloc]) => {
  l.xloc = choice(xloc, XLOCS, l.xloc, 'xloc', 'label.set_xloc');
  l.x = xOf(x, l.xloc);
});
setter('set_yloc', ['yloc'], (l, [yloc]) => {
  l.yloc = choice(yloc, YLOCS, l.yloc, 'yloc', 'label.set_yloc');
});
setter('set_text', ['text'], (l, [text]) => {
  l.text = textOf(text);
});
setter('set_color', ['color'], (l, [color]) => {
  l.color = color instanceof Color ? color.css() : null;
});
setter('set_textcolor', ['textcolor'], (l, [color]) => {
  l.textColor = color instanceof Color ? color.css() : null;
});
setter('set_style', ['style'], (l, [style]) => {
  l.style = choice(style, LABEL_STYLES, l.style, 'style', 'label.set_style');
});
setter('set_size', ['size'], (l, [size]) => {
  l.size = sizeOf(size, 'label.set_size');
});
setter('set_tooltip', ['tooltip'], (l, [tooltip]) => {
  l.tooltip = typeof tooltip === 'string' ? tooltip : '';
});

fn('label.get_x', ['id'], 1, ([id]) => target(id, 'label.get_x')?.x ?? NaN);
fn('label.get_y', ['id'], 1, ([id]) => target(id, 'label.get_y')?.y ?? NaN);
fn('label.get_text', ['id'], 1, ([id]) => target(id, 'label.get_text')?.text ?? null);

// ------------------------------------------------------------------ lines

const EXTENDS: readonly LineExtend[] = ['none', 'left', 'right', 'both'];
const LINE_STYLES: readonly LineDrawStyle[] = ['solid', 'dashed', 'dotted'];

for (const e of EXTENDS) CONSTANTS.set(`extend.${e}`, e);
for (const s of LINE_STYLES) CONSTANTS.set(`line.style_${s}`, s);

const DEFAULT_LINE_COLOR = '#2962ff';

function widthOf(v: unknown): number {
  const n = num(v);
  return n === n ? Math.max(1, Math.min(20, Math.round(n))) : 1;
}

/** The line a call refers to, or null for na (calls on na do nothing, and getters return na). */
function lineTarget(id: unknown, name: string): Line | null {
  if (isNa(id)) return null;
  if (id instanceof Line) return id;
  throw new BuiltinError(`${name}: the first argument must be a line`);
}

/** Adds a line to the script's list; past max_lines_count the oldest goes. */
function keepLine(line: Line, rt: Runtime): Line {
  rt.lines.push(line);
  while (rt.lines.length > rt.maxLines) rt.lines.shift()!.deleted = true;
  return line;
}

fn(
  'line.new',
  ['x1', 'y1', 'x2', 'y2', 'xloc', 'extend', 'color', 'style', 'width', 'force_overlay'],
  4,
  ([x1, y1, x2, y2, xloc, extend, color, style, width], _state, rt: Runtime) => {
    const where = choice(xloc, XLOCS, 'bar_index', 'xloc', 'line.new');
    return keepLine(
      new Line(
        xOf(x1, where),
        num(y1),
        xOf(x2, where),
        num(y2),
        where,
        choice(extend, EXTENDS, 'none', 'extend', 'line.new'),
        colorOf(color, DEFAULT_LINE_COLOR),
        choice(style, LINE_STYLES, 'solid', 'style', 'line.new'),
        widthOf(given(width) ? width : 1),
      ),
      rt,
    );
  },
  { mutates: true },
);

fn(
  'line.copy',
  ['id'],
  1,
  ([id], _s, rt) => {
    const line = lineTarget(id, 'line.copy');
    return line ? keepLine(line.copy(), rt) : NaN;
  },
  { mutates: true },
);

fn(
  'line.delete',
  ['id'],
  1,
  ([id], _s, rt) => {
    const line = lineTarget(id, 'line.delete');
    if (line && !line.deleted) {
      line.deleted = true;
      const at = rt.lines.indexOf(line);
      if (at >= 0) rt.lines.splice(at, 1);
    }
    return NaN;
  },
  { mutates: true },
);

/** Defines a line.set_* function: `apply` changes the line from the arguments after the id. */
function lineSetter(name: string, params: string[], apply: (line: Line, args: unknown[]) => void): void {
  fn(
    `line.${name}`,
    ['id', ...params],
    params.length + 1,
    ([id, ...args]) => {
      const line = lineTarget(id, `line.${name}`);
      if (line) apply(line, args);
      return NaN;
    },
    { mutates: true },
  );
}

lineSetter('set_x1', ['x'], (l, [x]) => {
  l.x1 = xOf(x, l.xloc);
});
lineSetter('set_y1', ['y'], (l, [y]) => {
  l.y1 = num(y);
});
lineSetter('set_x2', ['x'], (l, [x]) => {
  l.x2 = xOf(x, l.xloc);
});
lineSetter('set_y2', ['y'], (l, [y]) => {
  l.y2 = num(y);
});
lineSetter('set_xy1', ['x', 'y'], (l, [x, y]) => {
  l.x1 = xOf(x, l.xloc);
  l.y1 = num(y);
});
lineSetter('set_xy2', ['x', 'y'], (l, [x, y]) => {
  l.x2 = xOf(x, l.xloc);
  l.y2 = num(y);
});
lineSetter('set_xloc', ['x1', 'x2', 'xloc'], (l, [x1, x2, xloc]) => {
  l.xloc = choice(xloc, XLOCS, l.xloc, 'xloc', 'line.set_xloc');
  l.x1 = xOf(x1, l.xloc);
  l.x2 = xOf(x2, l.xloc);
});
lineSetter('set_color', ['color'], (l, [color]) => {
  l.color = color instanceof Color ? color.css() : null;
});
lineSetter('set_width', ['width'], (l, [width]) => {
  l.width = widthOf(width);
});
lineSetter('set_style', ['style'], (l, [style]) => {
  l.style = choice(style, LINE_STYLES, l.style, 'style', 'line.set_style');
});
lineSetter('set_extend', ['extend'], (l, [extend]) => {
  l.extend = choice(extend, EXTENDS, l.extend, 'extend', 'line.set_extend');
});

fn('line.get_x1', ['id'], 1, ([id]) => lineTarget(id, 'line.get_x1')?.x1 ?? NaN);
fn('line.get_y1', ['id'], 1, ([id]) => lineTarget(id, 'line.get_y1')?.y1 ?? NaN);
fn('line.get_x2', ['id'], 1, ([id]) => lineTarget(id, 'line.get_x2')?.x2 ?? NaN);
fn('line.get_y2', ['id'], 1, ([id]) => lineTarget(id, 'line.get_y2')?.y2 ?? NaN);
