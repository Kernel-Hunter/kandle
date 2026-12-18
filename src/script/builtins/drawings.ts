/**
 * Drawing objects a script creates while it runs. For now: label.new and the label.* functions,
 * line.new and the line.* functions, and box.new and the box.* functions.
 *
 * A label, line or box is an object the script keeps a reference to. Creating, changing and deleting it
 * cannot be rolled back, so these functions are marked `mutates`: a live update of the last
 * bar runs the script again from the first bar, like arrays do.
 */
import { BOX_TEXT_SIZES } from '../boxLayout';
import { LABEL_TEXT_SIZES } from '../labelLayout';
import type { Runtime } from '../runtime';
import { Box, Color, Label, Line, isNa, type BoxHalign, type BoxTextWrap, type BoxValign, type LabelStyle, type LabelXloc, type LabelYloc, type LineDrawStyle, type LineExtend } from '../values';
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
export const given = (v: unknown): boolean => v !== undefined;

export function choice<T extends string>(v: unknown, options: readonly T[], fallback: T, what: string, name: string): T {
  if (!given(v)) return fallback;
  if (typeof v === 'string' && (options as readonly string[]).includes(v)) return v as T;
  throw new BuiltinError(`${name}: ${what} must be one of ${options.join(', ')}`);
}

function colorOf(v: unknown, fallback: string): string | null {
  if (!given(v)) return fallback;
  return v instanceof Color ? v.css() : null;
}

export function textOf(v: unknown): string {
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

// ------------------------------------------------------------------ boxes

const HALIGNS: readonly BoxHalign[] = ['left', 'center', 'right'];
const VALIGNS: readonly BoxValign[] = ['top', 'center', 'bottom'];
const WRAPS: readonly BoxTextWrap[] = ['none', 'auto'];

for (const w of WRAPS) CONSTANTS.set(`text.wrap_${w}`, w);
// Accepted so scripts that pass a font still compile; boxes and labels draw in the chart's font.
for (const f of ['default', 'monospace']) CONSTANTS.set(`font.family_${f}`, f);

const DEFAULT_BOX_BORDER = '#2962ff';
const DEFAULT_BOX_FILL = 'rgba(41,98,255,0.15)';
/** Text color for a box whose script gave none: the border color, or a neutral gray without one. */
const FALLBACK_BOX_TEXT = '#787b86';

/** The box a call refers to, or null for na (calls on na do nothing, and getters return na). */
function boxTarget(id: unknown, name: string): Box | null {
  if (isNa(id)) return null;
  if (id instanceof Box) return id;
  throw new BuiltinError(`${name}: the first argument must be a box`);
}

/** Adds a box to the script's list; past max_boxes_count the oldest goes. */
function keepBox(box: Box, rt: Runtime): Box {
  rt.boxes.push(box);
  while (rt.boxes.length > rt.maxBoxes) rt.boxes.shift()!.deleted = true;
  return box;
}

function boxSizeOf(v: unknown, name: string, what: string): string {
  if (!given(v)) return 'auto';
  if (typeof v === 'string' && v in BOX_TEXT_SIZES) return v;
  throw new BuiltinError(`${name}: ${what} must be one of ${Object.keys(BOX_TEXT_SIZES).map((s) => `size.${s}`).join(', ')}`);
}

fn(
  'box.new',
  ['left', 'top', 'right', 'bottom', 'border_color', 'border_width', 'border_style', 'extend', 'xloc', 'bgcolor', 'text', 'text_size', 'text_color', 'text_halign', 'text_valign', 'text_wrap', 'text_font_family', 'force_overlay', 'text_formatting'],
  4,
  ([left, top, right, bottom, borderColor, borderWidth, borderStyle, extend, xloc, bgcolor, text, textSize, textColor, halign, valign, wrap], _state, rt: Runtime) => {
    const where = choice(xloc, XLOCS, 'bar_index', 'xloc', 'box.new');
    const border = colorOf(borderColor, DEFAULT_BOX_BORDER);
    return keepBox(
      new Box(
        xOf(left, where),
        num(top),
        xOf(right, where),
        num(bottom),
        where,
        choice(extend, EXTENDS, 'none', 'extend', 'box.new'),
        border,
        widthOf(given(borderWidth) ? borderWidth : 1),
        choice(borderStyle, LINE_STYLES, 'solid', 'border_style', 'box.new'),
        colorOf(bgcolor, DEFAULT_BOX_FILL),
        textOf(text),
        boxSizeOf(textSize, 'box.new', 'text_size'),
        colorOf(textColor, border ?? FALLBACK_BOX_TEXT),
        choice(halign, HALIGNS, 'center', 'text_halign', 'box.new'),
        choice(valign, VALIGNS, 'center', 'text_valign', 'box.new'),
        choice(wrap, WRAPS, 'none', 'text_wrap', 'box.new'),
      ),
      rt,
    );
  },
  { mutates: true },
);

fn(
  'box.copy',
  ['id'],
  1,
  ([id], _s, rt) => {
    const box = boxTarget(id, 'box.copy');
    return box ? keepBox(box.copy(), rt) : NaN;
  },
  { mutates: true },
);

fn(
  'box.delete',
  ['id'],
  1,
  ([id], _s, rt) => {
    const box = boxTarget(id, 'box.delete');
    if (box && !box.deleted) {
      box.deleted = true;
      const at = rt.boxes.indexOf(box);
      if (at >= 0) rt.boxes.splice(at, 1);
    }
    return NaN;
  },
  { mutates: true },
);

/** Defines a box.set_* function: `apply` changes the box from the arguments after the id. */
function boxSetter(name: string, params: string[], apply: (box: Box, args: unknown[]) => void): void {
  fn(
    `box.${name}`,
    ['id', ...params],
    params.length + 1,
    ([id, ...args]) => {
      const box = boxTarget(id, `box.${name}`);
      if (box) apply(box, args);
      return NaN;
    },
    { mutates: true },
  );
}

boxSetter('set_left', ['left'], (b, [x]) => {
  b.left = xOf(x, b.xloc);
});
boxSetter('set_top', ['top'], (b, [y]) => {
  b.top = num(y);
});
boxSetter('set_right', ['right'], (b, [x]) => {
  b.right = xOf(x, b.xloc);
});
boxSetter('set_bottom', ['bottom'], (b, [y]) => {
  b.bottom = num(y);
});
boxSetter('set_lefttop', ['left', 'top'], (b, [x, y]) => {
  b.left = xOf(x, b.xloc);
  b.top = num(y);
});
boxSetter('set_rightbottom', ['right', 'bottom'], (b, [x, y]) => {
  b.right = xOf(x, b.xloc);
  b.bottom = num(y);
});
boxSetter('set_xloc', ['left', 'right', 'xloc'], (b, [left, right, xloc]) => {
  b.xloc = choice(xloc, XLOCS, b.xloc, 'xloc', 'box.set_xloc');
  b.left = xOf(left, b.xloc);
  b.right = xOf(right, b.xloc);
});
boxSetter('set_border_color', ['color'], (b, [color]) => {
  b.borderColor = color instanceof Color ? color.css() : null;
});
boxSetter('set_border_width', ['width'], (b, [width]) => {
  b.borderWidth = widthOf(width);
});
boxSetter('set_border_style', ['style'], (b, [style]) => {
  b.borderStyle = choice(style, LINE_STYLES, b.borderStyle, 'border_style', 'box.set_border_style');
});
boxSetter('set_extend', ['extend'], (b, [extend]) => {
  b.extend = choice(extend, EXTENDS, b.extend, 'extend', 'box.set_extend');
});
boxSetter('set_bgcolor', ['color'], (b, [color]) => {
  b.bgcolor = color instanceof Color ? color.css() : null;
});
boxSetter('set_text', ['text'], (b, [text]) => {
  b.text = textOf(text);
});
boxSetter('set_text_color', ['text_color'], (b, [color]) => {
  b.textColor = color instanceof Color ? color.css() : null;
});
boxSetter('set_text_size', ['text_size'], (b, [size]) => {
  b.textSize = boxSizeOf(size, 'box.set_text_size', 'text_size');
});
boxSetter('set_text_halign', ['text_halign'], (b, [a]) => {
  b.textHalign = choice(a, HALIGNS, b.textHalign, 'text_halign', 'box.set_text_halign');
});
boxSetter('set_text_valign', ['text_valign'], (b, [a]) => {
  b.textValign = choice(a, VALIGNS, b.textValign, 'text_valign', 'box.set_text_valign');
});
boxSetter('set_text_wrap', ['text_wrap'], (b, [w]) => {
  b.textWrap = choice(w, WRAPS, b.textWrap, 'text_wrap', 'box.set_text_wrap');
});
// Accepted so scripts that set a font still compile; the chart's font is always used.
boxSetter('set_text_font_family', ['text_font_family'], () => {});

fn('box.get_left', ['id'], 1, ([id]) => boxTarget(id, 'box.get_left')?.left ?? NaN);
fn('box.get_top', ['id'], 1, ([id]) => boxTarget(id, 'box.get_top')?.top ?? NaN);
fn('box.get_right', ['id'], 1, ([id]) => boxTarget(id, 'box.get_right')?.right ?? NaN);
fn('box.get_bottom', ['id'], 1, ([id]) => boxTarget(id, 'box.get_bottom')?.bottom ?? NaN);
