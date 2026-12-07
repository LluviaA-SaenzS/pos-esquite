import { createServer } from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';
import { openDatabase } from './db/index.js';

const db = openDatabase(config.databasePath);
const server = createServer(createApp(db));

server.listen(config.port, '0.0.0.0', () => {
  process.stdout.write(`Backend escuchando en el puerto ${config.port}\n`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
