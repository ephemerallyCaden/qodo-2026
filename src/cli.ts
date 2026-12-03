#!/usr/bin/env node
import { main } from './cli/main.js';
import { terminalAsk } from './cli/roots.js';

// A reader that stops early (`commet scan | head`) closes the pipe: the rest of the output has nowhere
// to go, so it is dropped and commet finishes its run (a scan still publishes). Any other stream error
// stays an error.
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code !== 'EPIPE') throw e;
  });
}

process.exitCode = await main(process.argv.slice(2), {
  stdout: (t) => process.stdout.write(t),
  stderr: (t) => process.stderr.write(t),
  cwd: process.cwd(),
  env: process.env,
  ask: terminalAsk(process.stdin, process.stdout),
  stdin: process.stdin,
});
