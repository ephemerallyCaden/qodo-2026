// More sections for the settings dialog (accessibility-settings.md tier 2, and the pixel size): each is a module of
// its own that adds itself here when it's loaded, so one can be left out without touching the dialog or the others.
// The dialog puts each in its pane, after the pane's own controls, in `order`, and shows, saves and resets them as it
// does its own.

/** The dialog's panes, one a tab of its sidebar, in the sidebar's order: each id and the name its tab shows. */
export const PANES = [
  { id: 'reading', name: 'Reading' },
  { id: 'motion', name: 'Motion' },
  { id: 'controls', name: 'Controls' },
  { id: 'reader', name: 'Screen reader' },
  { id: 'keys', name: 'Keys' },
] as const;
export type PaneId = (typeof PANES)[number]['id'];

/** Says a change the browser wouldn't keep (it still applies to this page): its words, as "camera speed 2×". */
export type Report = (kept: boolean, what: string) => void;

export interface Section {
  /** The pane it goes in. */
  pane: PaneId;
  /** Where it goes among the added sections, lowest first. */
  order: number;
  /** Its controls (a row each), each change applied and saved at once, and reported. */
  build(report: Report): HTMLElement;
  /** Shows the settings in force. */
  sync(): void;
  /** Every setting back to its default; whether each was kept. */
  reset(): boolean[];
}

export const SECTIONS: Section[] = [];

export function addSection(s: Section): void {
  SECTIONS.push(s);
  SECTIONS.sort((a, b) => a.order - b.order);
}
