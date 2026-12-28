// Writes offline-files.json: every file the site needs to work without internet, and
// a version that changes whenever one of them changes. The service worker (sw.js)
// saves these files when the site is first opened, and again after each change.
//
//   node tools/build-offline.mjs

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const take = ['index.html', 'manifest.webmanifest', 'learn', 'topics', 'assets'];
const files = [];
const walk = (p) => {
  const st = statSync(p);
  if (st.isDirectory()) readdirSync(p).sort().forEach((n) => walk(join(p, n)));
  else if (/\.(html|css|js|json|png|svg|webmanifest)$/.test(p) && !/_wip-/.test(p)) files.push(relative(root, p).split('\\').join('/'));
};
take.forEach((t) => walk(join(root, t)));
const hash = createHash('sha256');
files.forEach((f) => { hash.update(f); hash.update(readFileSync(join(root, f))); });
// a folder's index page is opened by its folder address
const urls = ['./', ...files.map((f) => f.replace(/(^|\/)index\.html$/, '$1')).filter((f) => f !== '')];
const out = { version: hash.digest('hex').slice(0, 12), files: urls };
writeFileSync(join(root, 'offline-files.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`offline-files.json: ${urls.length} files, version ${out.version}`);
