// Compares capire's source (github.com/cap-js/docs) with the snapshot this site was
// last checked against, and reports new, removed and changed pages and headings.
//
//   node tools/capire-watch.mjs <capire-docs-folder>            report differences
//   node tools/capire-watch.mjs <capire-docs-folder> --update   save a new snapshot
//
// Java pages are left out: the site covers Node.js and JavaScript only.
// In GitHub Actions it also writes changed=true|false to $GITHUB_OUTPUT.

import { readFileSync, writeFileSync, readdirSync, statSync, appendFileSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = join(here, 'capire-snapshot.json');
const [root, flag] = process.argv.slice(2);
if (!root || !existsSync(root)) { console.error('Usage: node tools/capire-watch.mjs <capire-docs-folder> [--update]'); process.exit(2); }

const SKIP_DIRS = new Set(['.git', '.github', '.vitepress', 'node_modules', 'public', 'java', '@external']);
const isJava = (p) => /(^|\/)java(\/|$)/.test(p) || /(^|[-_/])java[-_.]/i.test(p.split('/').pop());

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (name.endsWith('.md') && !/^(README|CONTRIBUTING|CODE_OF_CONDUCT|LICENSE)/i.test(name)) out.push(full);
  }
  return out;
}

// H1 to H3 headings outside code blocks, without {#id .class} attributes
function headings(text) {
  const out = [];
  let fence = null;
  for (const line of text.split('\n')) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1];
      else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence) continue;
    const m = line.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (m) out.push(`${m[1]} ${m[2].replace(/\s*\{[^}]*\}\s*$/, '').trim()}`);
  }
  return out;
}

function scan() {
  const pages = {};
  for (const file of walk(root)) {
    const rel = relative(root, file).split('\\').join('/');
    if (isJava(rel)) continue;
    pages[rel] = headings(readFileSync(file, 'utf8'));
  }
  let commit = '';
  try { commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch { /* not a git clone */ }
  return { commit, checked: new Date().toISOString().slice(0, 10), pages };
}

const now = scan();
if (flag === '--update') {
  writeFileSync(SNAPSHOT, JSON.stringify(now, null, 1) + '\n');
  console.log(`Saved snapshot of ${Object.keys(now.pages).length} capire pages at ${now.commit || 'unknown commit'}.`);
  process.exit(0);
}

const before = JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
const url = (p) => `https://cap.cloud.sap/docs/${p.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')}`;
const added = [], removed = [], changed = [];
for (const [p, hs] of Object.entries(now.pages)) {
  const old = before.pages[p];
  if (!old) { added.push(p); continue; }
  const plus = hs.filter((h) => !old.includes(h)), minus = old.filter((h) => !hs.includes(h));
  if (plus.length || minus.length) changed.push({ p, plus, minus });
}
for (const p of Object.keys(before.pages)) if (!now.pages[p]) removed.push(p);

const any = added.length || removed.length || changed.length;
let md = '';
if (any) {
  md += `capire changed since the site was last checked (snapshot ${before.commit || '?'} from ${before.checked}, now ${now.commit || '?'}). Java pages are left out.\n\n`;
  if (added.length) md += `### New pages (${added.length})\n\n${added.map((p) => `- [${p}](${url(p)})`).join('\n')}\n\n`;
  if (removed.length) md += `### Removed or moved pages (${removed.length})\n\n${removed.map((p) => `- ${p}`).join('\n')}\n\n`;
  if (changed.length) {
    md += `### Pages with new or changed headings (${changed.length})\n\n`;
    for (const c of changed) {
      md += `- [${c.p}](${url(c.p)})\n`;
      c.plus.forEach((h) => { md += `  - added: \`${h}\`\n`; });
      c.minus.forEach((h) => { md += `  - gone: \`${h}\`\n`; });
    }
    md += '\n';
  }
  md += `Each item may need a change on the site. When the site matches capire again, save a new snapshot:\n\n\`\`\`\nnode tools/capire-watch.mjs <path-to-capire-docs> --update\n\`\`\`\n`;
} else {
  md = `No changes in capire's non-Java pages since ${before.checked} (${before.commit || '?'}).\n`;
}
writeFileSync(join(here, '..', 'capire-watch-report.md'), md);
console.log(md);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${any ? 'true' : 'false'}\n`);
