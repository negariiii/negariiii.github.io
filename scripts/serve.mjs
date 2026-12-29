import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStudio } from '../server/studio-provider.mjs';

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.xml', 'application/rss+xml; charset=utf-8'],
  ['.pdf', 'application/pdf'],
  ['.zip', 'application/zip'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
]);

const publicPath = /^\/(?:[a-z0-9][a-z0-9_.-]*|(?:labs|vendor|assets|downloads)\/[a-z0-9][a-z0-9_.-]*)$/i;

export function createPreviewServer() {
  return createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/api/studio-generate') return await serveStudio(request,response);
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const path = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const type = types.get(extname(path).toLowerCase());
      if (!publicPath.test(path) || !type) {
        response.writeHead(404).end('Not found');
        return;
      }

      const file = await realpath(resolve(root, '.' + path));
      const fromRoot = relative(root, file);
      const resolvedUrl = '/' + fromRoot.split(sep).join('/');
      if (isAbsolute(fromRoot) || resolvedUrl !== path) {
        response.writeHead(404).end('Not found');
        return;
      }

      const data = await readFile(file);
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
      response.end(request.method === 'HEAD' ? undefined : data);
    } catch (error) {
      const status = error instanceof URIError ? 400 : 404;
      response.writeHead(status).end(status === 400 ? 'Invalid URL encoding' : 'Not found');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  const server = createPreviewServer();
  server.listen(port, '127.0.0.1', () => {
    console.log('Quality Playground: http://127.0.0.1:' + server.address().port);
  });
}
