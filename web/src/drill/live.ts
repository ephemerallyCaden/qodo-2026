// #206 in live mode: incident drills. The map stays live for the planet step; a find refetches the fog so its
// front clears the file.
import type { DirId } from '../../../src/core/snapshot/types.js';
import { ensureAgentConsent } from '../agent/consent.js';
import type { LiveFeature, LiveHost } from '../features.js';
import { DrillPanel } from './panel.js';

/** `closeOthers`: what sits where the drill panel does (#204's chain panel), closed before a drill starts. */
export function liveDrill(host: LiveHost, closeOthers: () => void): LiveFeature & { start(): Promise<void>; close(): void } {
  const drill = new DrillPanel({ drill: host.client.drill, head: () => host.head(), ensureConsent: () => ensureAgentConsent(),
    refreshFog: () => host.update('fog'), announce: (t) => host.announce(t), release: () => host.release(),
    focused: () => {
      const focus = host.focus();
      const p = focus === null ? undefined : host.view.model?.planets[focus];
      return p ? { home: p.dirId as DirId, name: p.path } : { home: null, name: 'the star' };
    } });
  return {
    start: () => { closeOthers(); return drill.start(); },
    close: () => drill.close(),
    panels: [drill.element],
    focusChanged: () => drill.focusChanged(), // the planet step answers with the body in focus
  };
}
