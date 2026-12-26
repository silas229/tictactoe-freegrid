import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const types = {
  'index.html': 'text/html',
  'manifest.webmanifest': 'application/manifest+json',
  'sw.js': 'text/javascript',
  'icon.svg': 'image/svg+xml',
  'icon-192.png': 'image/png',
  'icon-512.png': 'image/png',
  'apple-touch-icon.png': 'image/png',
  'social-preview.png': 'image/png',
};

export async function serveBuild() {
  const prefix = '/free-grid/';
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = url.pathname.slice(prefix.length) || 'index.html';
    if (!url.pathname.startsWith(prefix) || !Object.hasOwn(types, file)) {
      response.writeHead(404).end();
      return;
    }
    readFile(resolve('dist', file)).then(data => {
      response.writeHead(200, { 'Content-Type': types[file], 'Cache-Control': 'no-cache' });
      response.end(data);
    }).catch(failure => {
      if (failure.code !== 'ENOENT') console.error('Static test server:', failure);
      response.writeHead(failure.code === 'ENOENT' ? 404 : 500).end();
    });
  });
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test server address.');
  return {
    url: `http://127.0.0.1:${address.port}${prefix}`,
    close: () => new Promise((done, reject) => {
      server.close(failure => failure ? reject(failure) : done());
    }),
  };
}
