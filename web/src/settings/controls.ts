// The settings dialog's controls (dialog.ts, and the sections that add themselves to it, sections.ts): native inputs
// in DOM text, each named by its label alone, with no hint (the human's mockup B: labels only). A choice is a
// segmented control, native radios in a fieldset named by its legend; an on/off setting is a switch, a native
// checkbox. Each input covers its whole button, so the hit area is the button's (at least 44 px, settings.css). Text
// only ever goes in through textContent.
let ids = 0;
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** One radio group as a segmented control in a fieldset; returns the inputs in `values` order. Each option's name is `label`'s, in a span. */
export function radios<T extends string>(box: HTMLElement, title: string, name: string, values: readonly T[], label: (v: T) => string): HTMLInputElement[] {
  const set = el('fieldset', 'row');
  set.append(el('legend', undefined, title));
  const row = el('div', 'seg');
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
  box.append(set);
  return inputs;
}

/** One on/off switch: a checkbox named by `label`, shown as On and Off. */
export function checkbox(box: HTMLElement, label: string): HTMLInputElement {
  const l = el('label', 'row check');
  const name = el('span', 'label', label);
  name.id = `settings-label-${++ids}`;
  const i = el('input');
  i.type = 'checkbox';
  i.setAttribute('aria-labelledby', name.id);
  const sw = el('span', 'switch');
  const on = el('span', 'on', 'On'), off = el('span', 'off', 'Off');
  on.setAttribute('aria-hidden', 'true');
  off.setAttribute('aria-hidden', 'true');
  sw.append(i, on, off);
  l.append(name, sw);
  box.append(l);
  return i;
}
