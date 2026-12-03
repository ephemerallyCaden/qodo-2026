// `GET /api/events`: the live-update stream (#95). The server owns the streams, the state watcher that
// feeds them and `announce`; this only registers the route, so the gates cover it like any other.
import { API } from '../../core/contract/api.js';
import { route, type Feature } from './route.js';

export const events: Feature<object> = {
  routes: (_o, server) => [route({ method: 'GET', path: API.events, handle: async (req, res) => server.events(req, res) })],
};
