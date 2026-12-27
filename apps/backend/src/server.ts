import { startServer } from './app.ts';

const server = startServer(3000);
server.once('listening', () => console.log('Fleet Manager API listening on http://127.0.0.1:3000'));
server.once('error', (error) => {
  console.error('Cannot start Fleet Manager API:', error.message);
  process.exitCode = 1;
});
