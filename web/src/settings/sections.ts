// More sections for the settings dialog (accessibility-settings.md tier 2): each is a module of its own that adds
// itself here when it's loaded, so one can be left out without touching the dialog or the others. The dialog puts
// them after its own, in `order`, and shows, saves and resets them as it does its own controls.

/** Says a change the browser wouldn't keep (it still applies to this page): its words, as "camera speed 2×". */
export type Report = (kept: boolean, what: string) => void;

export interface Section {
  /** Where it goes among the added sections, lowest first. */
  order: number;
  /** Its controls (a fieldset), each change applied and saved at once, and reported. */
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
