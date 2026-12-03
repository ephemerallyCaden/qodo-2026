// The bottom left in live mode: the directory view (#209), which hands a file or folder to the map, and the
// connections panel (#212: in / file / out, and what changes together). Following a row focuses that file on
// the map and draws its constellation; the review panel's open diff and the panel's file take turns, the
// latest wins. The two share the corner, so opening either closes the other, however it was opened (Qodo e2bfd70b).
import type { LiveFeature, LiveHost } from '../features.js';
import { TreePanel, type TreeHost } from '../tree/panel.js';
import { byId } from '../ui/dom.js';
import type { ConnFile } from './model.js';
import { ConnectionsPanel } from './panel.js';

export interface LiveConnections extends LiveFeature {
  readonly tree: TreePanel;
  readonly connections: ConnectionsPanel;
  /** Opens the connections panel on `f`; `fromTree`: it stands in for the directory view, which closing it brings back. */
  open(f: ConnFile, fromTree: boolean): void;
  /** #211: the review panel's open diff changed (null: none); its file's constellation is drawn, else the panel's. */
  reviewing(id: string | null): void;
}

/** `pick`: a file opened in the directory view that something else takes (#204: a call chain's hop); true when it did. */
export function liveConnections(host: LiveHost, pick: NonNullable<TreeHost['pick']>): LiveConnections {
  let reviewFile: string | null = null;
  /** Opened from the directory view, which it then stands in for: closing it brings the tree back. */
  let connectionsFromTree = false;
  const tree = new TreePanel({ client: host.client, open: (place, said) => host.openPlace(place, said), announce: (t) => host.announce(t),
    release: () => host.release(),
    connections: (f) => open({ fileId: f.id, path: f.path, home: null }, true), // #212
    pick: (f) => pick(f) }); // #204: a hop's file
  const connections = new ConnectionsPanel({ client: host.client, cochange: () => host.view.coChange,
    homeName: (h) => (h === 'star' ? 'the star' : host.view.model?.planets.find((p) => p.dirId === h)?.path ?? 'a planet not drawn now'),
    homeLook: (h) => host.view.model?.planets.find((p) => p.dirId === h)?.look ?? null,
    focus: (f, place, said) => { host.openPlace(place, said); host.fileFocus(f.fileId); },
    announce: (t) => host.announce(t), release: () => host.release() });
  connections.onClose = () => {
    host.fileFocus(reviewFile);
    if (connectionsFromTree) { connectionsFromTree = false; tree.open(); }
  };
  tree.onOpen = () => {
    connectionsFromTree = false; // the tree is back: closing the connections later doesn't reopen it
    connections.close(false);
  };
  const open = (f: ConnFile, fromTree: boolean) => {
    connectionsFromTree = fromTree;
    tree.close(false);
    connections.open(f);
    host.fileFocus(f.fileId);
    host.announce(`connections of ${f.path}`);
  };
  return {
    tree,
    connections,
    open,
    reviewing: (id) => { reviewFile = id; host.fileFocus(id ?? connections.current?.fileId ?? null); },
    panels: [byId('tree'), byId('connections')],
    scale: (px, dpr) => tree.scale(px, dpr),
    fogApplied: (f) => tree.setFog(f), // the directory view follows every applied fog (#209)
    layout: (l) => { tree.setLayout(l); connections.setLayout(l); },
    snapshot: () => connections.refresh(true),
  };
}
