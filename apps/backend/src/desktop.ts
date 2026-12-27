import { dirname, join } from 'node:path';
import { startServer } from './app.ts';

const entry = process.argv[1];
if (!entry) throw new Error('Missing desktop entry point');

const server = startServer(0, join(dirname(entry), 'web'));
server.once('listening', () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing local port');
  process.stdout.write(`${address.port}\n`);
});

// Tauri owns the other end of this pipe. Stop even if the window closes unexpectedly.
process.stdin.once('end', () => {
  server.close();
  server.closeAllConnections();
});
process.stdin.resume();
