// The settings dialog's controls (dialog.ts, and the sections that add themselves to it, sections.ts): native inputs
// in DOM text, each named by its label, with a hint that names it in full for assistive tech too. Text only ever goes
// in through textContent.
let ids = 0;
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** A hint under a control, which names it in full for assistive tech too (aria-describedby). */
export function hint(text: string): HTMLParagraphElement {
  const p = el('p', 'hint', text);
  p.id = `settings-hint-${++ids}`;
  return p;
}

/** One radio group as a fieldset; returns the inputs in `values` order. Each option's name is `label`'s, in a span. */
export function radios<T extends string>(box: HTMLElement, title: string, name: string, values: readonly T[], label: (v: T) => string, about?: string): HTMLInputElement[] {
  const set = el('fieldset');
  set.append(el('legend', undefined, title));
  const row = el('div', 'choices');
  const inputs = values.map((v) => {
    const l = el('label');
    const i = el('input');
    i.type = 'radio';
    i.name = name;
    i.value = String(v);
    l.append(i, el('span', 'name', label(v)));
    row.append(l);
    return i;
  });
  set.append(row);
  if (about) {
    const h = hint(about);
    set.setAttribute('aria-describedby', h.id);
    set.append(h);
  }
  box.append(set);
  return inputs;
}

/** One checkbox with its hint. */
export function checkbox(box: HTMLElement, label: string, about: string): HTMLInputElement {
  const l = el('label', 'check');
  const i = el('input');
  i.type = 'checkbox';
  const h = hint(about);
  i.setAttribute('aria-describedby', h.id);
  l.append(i, el('span', undefined, label));
  box.append(l, h);
  return i;
}
