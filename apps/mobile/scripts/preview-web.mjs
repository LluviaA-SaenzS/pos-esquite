import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const outputDirectory = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const port = Number(process.env.PREVIEW_PORT ?? 4173);
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

if (!existsSync(resolve(outputDirectory, 'index.html'))) {
  throw new Error('No existe apps/mobile/dist/index.html. Ejecuta primero la exportación web.');
}

createServer((request, response) => {
  response.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  response.setHeader('Cache-Control', 'no-store');

  let requestedPath;
  try {
    requestedPath = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  const candidate = resolve(outputDirectory, `.${requestedPath}`);
  if (candidate !== outputDirectory && !candidate.startsWith(`${outputDirectory}${sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  let filePath = candidate;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = resolve(filePath, 'index.html');
  if (!existsSync(filePath) && !extname(requestedPath)) filePath = resolve(outputDirectory, 'index.html');
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404).end('Not found');
    return;
  }

  response.setHeader('Content-Type', contentTypes[extname(filePath)] ?? 'application/octet-stream');
  if (request.method === 'HEAD') response.writeHead(200).end();
  else createReadStream(filePath).pipe(response);
}).listen(port, '127.0.0.1', () => {
  process.stdout.write(`Vista web local: http://localhost:${port}\n`);
});
