import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, stat } from 'node:fs/promises';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const previewOrigin = 'https://negariiii.github.io';
const pages = new Map();
const labModules = new Map();

async function* sourceFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const url = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) yield* sourceFiles(url);
    else if (entry.isFile()) yield url;
  }
}

for await (const file of sourceFiles(root)) {
  const path = fileURLToPath(file);
  const name = relative(fileURLToPath(root), path).replaceAll('\\', '/');
  if (/\.(?:m?js|cjs)$/.test(name)) {
    execFileSync(process.execPath, ['--check', path]);
    if (/^labs\/[a-z-]+\.js$/.test(name)) labModules.set(name, await readFile(file, 'utf8'));
  }
  if (!name.endsWith('.html')) continue;
  const source = await readFile(file, 'utf8');
  const ids = [...source.matchAll(/\s+id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, name + ': duplicate HTML id');
  assert.equal([...source.matchAll(/<h1(?:\s|>)/gi)].length, 1, name + ': one primary heading required');
  assert.match(source, /<html lang="[a-z-]+">/i, name + ': document language');
  assert.match(source, /<meta name="description" content="[^"]+"/i, name + ': search description');
  pages.set('/' + name, { source, ids: new Set(ids) });
}

const routedLabs = new Set();
async function verifyLink(target, sourcePath) {
  const url = new URL(target.replaceAll('&amp;', '&'), previewOrigin + sourcePath);
  assert.ok(['http:', 'https:', 'mailto:'].includes(url.protocol), sourcePath + ': unsupported link ' + target);
  if (url.origin !== previewOrigin) return;

  const pathname = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
  const file = new URL('.' + pathname, root);
  assert.ok((await stat(file)).isFile(), sourcePath + ': expected a file for ' + target);
  if (url.hash && pages.has(pathname)) {
    assert.ok(pages.get(pathname).ids.has(decodeURIComponent(url.hash.slice(1))), sourcePath + ': missing anchor ' + target);
  }
  if (pathname === '/lab.html' && url.searchParams.has('lab')) {
    const module = 'labs/' + url.searchParams.get('lab') + '.js';
    assert.ok(labModules.has(module), sourcePath + ': missing lab module ' + module);
    routedLabs.add(module);
  }
}

for (const [pathname, page] of pages) {
  for (const [, target] of page.source.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    await verifyLink(target, pathname);
  }
  for (const [, json] of page.source.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)) {
    JSON.parse(json);
  }
}

const feed = await readFile(new URL('feed.xml', root), 'utf8');
for (const [, itemLink, selfLink] of feed.matchAll(/<link>([^<]+)<\/link>|<atom:link href="([^"]+)"/g)) {
  await verifyLink(itemLink ?? selfLink, '/feed.xml');
}
assert.deepEqual(routedLabs, new Set(labModules.keys()), 'Every lab module must have a navigation link');
for (const source of labModules.values()) {
  for (const [, target] of source.matchAll(/\bhref="([^"]+)"/g)) {
    await verifyLink(target, '/lab.html');
  }
}
console.log('Validated JavaScript syntax, HTML metadata and IDs, local and RSS links, and lab routes.');
