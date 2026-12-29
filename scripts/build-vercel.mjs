import { cp, mkdir, readdir } from 'node:fs/promises';

const root = new URL('../',import.meta.url);
const dist = new URL('dist/',root);
const publicFolders = new Set(['assets','downloads','labs','vendor']);
await mkdir(dist,{recursive:true});
for (const item of await readdir(root,{withFileTypes:true})) {
  if (item.isDirectory() && publicFolders.has(item.name)) {
    await cp(new URL(item.name + '/',root),new URL(item.name + '/',dist),{recursive:true});
  } else if (item.isFile() && /\.(?:html|css|js|xml|pdf|ico)$/.test(item.name)) {
    await cp(new URL(item.name,root),new URL(item.name,dist));
  }
}
console.log('Prepared Vercel static assets in dist/. The API function is deployed separately.');
