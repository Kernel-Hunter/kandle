/** The part of an element this needs, so a test can pass a stand-in. */
interface HasTabStops {
  querySelectorAll(selector: string): ArrayLike<{ getAttribute(name: string): string | null; setAttribute(name: string, value: string): void }>;
}

/**
 * klinecharts gives its focus target tabindex=1, which jumps it ahead of everything else on the
 * page. Move it to 0 so it sits in its natural place in the tab order.
 */
export function normaliseChartTabOrder(root: HasTabStops): void {
  for (const el of Array.from(root.querySelectorAll('[tabindex]'))) {
    if (Number(el.getAttribute('tabindex')) > 0) el.setAttribute('tabindex', '0');
  }
}
