/**
 * Drawing objects a script creates while it runs. For now: label.new and the label.* functions.
 *
 * A label is an object the script keeps a reference to. Creating, changing and deleting it
 * cannot be rolled back, so these functions are marked `mutates`: a live update of the last
 * bar runs the script again from the first bar, like arrays do.
 */
import { LABEL_TEXT_SIZES } from '../labelLayout';
import type { Runtime } from '../runtime';
import { Color, Label, isNa, type LabelStyle, type LabelXloc, type LabelYloc } from '../values';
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
