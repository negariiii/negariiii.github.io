import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createPreviewServer } from './serve.mjs';

test('preview serves public resources and protects repository files', async (t) => {
  const server = createPreviewServer();
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;

  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await page.text(), /Quality Playground/);

  const feed = await fetch(origin + '/feed.xml', { method: 'HEAD' });
  assert.equal(feed.status, 200);
  assert.match(feed.headers.get('content-type'), /^application\/rss\+xml/);
  assert.equal(await feed.text(), '');

  for (const path of ['/.git/HEAD', '/package.json', '/README.md', '/scripts/serve.mjs', '/labs%5c..%5cREADME.md']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 404, path);
    await response.body?.cancel();
  }

  const invalid = await fetch(origin + '/%');
  assert.equal(invalid.status, 400);
  await invalid.body?.cancel();
  const post = await fetch(origin, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});
