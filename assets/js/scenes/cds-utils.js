// Scene: your code calls a helper from cds.utils. File helpers resolve relative names
// against cds.root and read or change a small project folder; uuid, ms4 and the safe
// decodeURI variants just compute a value. Behaviour follows capire (node.js/cds-utils):
// read() parses .json files, write() stringifies objects, rmdir() throws if the directory
// doesn't exist while rimraf() does nothing, decodeURI returns the input if it can't decode.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/node.js/cds-utils';

const FOLDER = [
  { path: 'package.json', what: 'file, JSON' },
  { path: 'db/', what: 'folder' },
  { path: 'db/schema.cds', what: 'file, CDL' },
  { path: 'db/data/', what: 'folder' },
  { path: 'db/data/Books.csv', what: 'file, CSV' },
  { path: 'srv/', what: 'folder' },
  { path: 'srv/cat-service.cds', what: 'file, CDL' },
];

const INFO = {
  app: { what: 'Your JavaScript: a build script, a plugin or a handler. It takes the helpers it needs from <code>cds.utils</code>.',
    like: 'Opening a toolbox and taking out just the tools for the job.',
    capire: 'Module <code>cds.utils</code> provides a set of utility functions.', code: "const { uuid, read, fs, path, decodeURI } = cds.utils\nlet id = uuid() // generates a new UUID\nlet pkg = await read ('package.json')", href: `${CAP}#module-cds-utils` },
  srv: { what: 'A module of small helpers: UUIDs, time spans, safe URI decoding, and file helpers that work relative to your project root.',
    like: 'A toolbox: each tool does one small job well.',
    capire: 'In addition, <code>cds.utils</code> provides shortcuts to common Node.js functions and libraries.', href: `${CAP}#shortcuts-to-node-js-modules` },
  helper: { what: 'The helper you called. Some just compute a value, like <code>uuid()</code> or <code>ms4()</code>. File helpers prepare the work, for example <code>write()</code> turns an object into JSON text.',
    like: 'The tool in your hand.',
    capire: 'If provided data is an object, it is automatically <code>JSON.stringify</code>ed.', href: `${CAP}#async-write-data-to-file` },
  root: { what: 'File helpers take relative names, like <code>package.json</code>, and resolve them against <code>cds.root</code>, your project root. So they work the same wherever you started the process.',
    like: 'Every address is read as "from the front door of this house".',
    capire: 'Relative filenames are resolved in relation to <code>cds.root</code>.', href: 'https://cap.cloud.sap/docs/node.js/cds-facade#cds-root' },
  db: { what: 'A small bookshop project on disk. File helpers read it, add to it or delete from it.', like: 'The house the addresses lead to.' },
  table: { what: 'The files and folders under <code>cds.root</code>. Names ending in <code>/</code> are folders.', like: 'A list of every room and drawer in the house.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'a script or handler', outCaption: 'Calls a helper', inCaption: 'Gets the result', grow: 1, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds.utils', sub: 'common utility functions', grow: 2.2, info: INFO.srv, stations: [
    { id: 'helper', title: 'helper', code: 'uuid, ms4, read, write, …', does: 'Runs the utility function', info: INFO.helper },
    { id: 'root', title: 'resolve', code: 'against cds.root', does: 'Turns relative names into full ones', info: INFO.root },
  ] },
  { id: 'db', kind: 'db', title: 'Project folder', sub: 'cds.root', grow: 1.7, min: 250, inCaption: 'File system', outCaption: 'Result', info: INFO.db,
    table: { name: 'files', key: 'path', columns: ['path', 'what'], rows: FOLDER, info: INFO.table } },
];

const HELPERS = ['read', 'write', 'copy', 'exists', 'isdir', 'isfile', 'mkdirp', 'rmdir', 'rimraf', 'rm', 'ms4', 'uuid', 'decodeURI', 'decodeURIComponent'];
const FS = ['read', 'write', 'copy', 'exists', 'isdir', 'isfile', 'mkdirp', 'rmdir', 'rimraf', 'rm'];

const q = (s) => `'${s}'`;
function norm(p, what = 'The path') {
  const s = String(p ?? '').trim().replace(/^['"]|['"]$/g, '').replace(/\\/g, '/').replace(/\/+$/, '');
  if (!s) throw new LabError(`${what} is empty. Give a relative name, like db/data.`);
  if (s.startsWith('/') || /^[A-Za-z]:/.test(s)) throw new LabError('Use a relative name: this lab only models names resolved against cds.root.');
  if (s.split('/').some((x) => x === '..' || x === '.' || x === '')) throw new LabError('Leave out . and .. segments: this lab only models plain relative names.');
  if (!/^[\w./-]+$/.test(s)) throw new LabError('Use letters, digits, dots, dashes and slashes in names here.');
  return s;
}
const isFolder = (p) => FOLDER.some((r) => r.path === `${p}/`);
const isFile = (p) => FOLDER.some((r) => r.path === p);
const under = (p) => FOLDER.filter((r) => r.path === `${p}/` || r.path.startsWith(`${p}/`)).map((r) => r.path);

function callCode(v, a, b) {
  switch (v.helper) {
    case 'write': return `await write (${b}) .to (${q(a)})`;
    case 'copy': return `await copy (${q(a)}) .to (${q(b)})`;
    case 'ms4': return b ? `ms4(${/^\d+$/.test(a) ? a : q(a)},${q(b)})` : `ms4(${/^\d+$/.test(a) ? a : q(a)})`;
    case 'uuid': return 'uuid()';
    case 'decodeURI': case 'decodeURIComponent': return `${v.helper}(${JSON.stringify(a)})`;
    case 'exists': case 'isdir': case 'isfile': return `${v.helper} (${q(a)})`;
    default: return `await ${v.helper} (${q(a)})`;
  }
}

function simulate(v) {
  const h = v.helper;
  if (!HELPERS.includes(h)) throw new LabError(`Pick one of ${HELPERS.join(', ')}.`);
  const raw = String(v.arg ?? '').trim(), raw2 = String(v.arg2 ?? '').trim();
  const fs = FS.includes(h);
  let a = raw, b = raw2;
  if (fs) a = norm(raw);
  if (h === 'copy') b = norm(raw2, 'The destination');
  if (h === 'write') {
    if (!b) throw new LabError('Give the data to write, like {foo:\'bar\'} or a string in quotes.');
    if (!/^\{.*\}$|^'.*'$|^".*"$/.test(b)) throw new LabError('Give an object like {foo:\'bar\'} or a quoted string: other data isn\'t modelled here.');
  }
  if (!fs && h !== 'ms4' && h !== 'uuid' && h !== 'decodeURI' && h !== 'decodeURIComponent') throw new LabError('Not modelled.');
  if (!['write', 'copy', 'ms4'].includes(h) && raw2) throw new LabError(`${h}() takes one argument here. Clear the second field.`);
  const code = callCode(v, a, b);
  const tok = { title: `${h}()`, meta: 'cds.utils', pill: `${h}()`, lines: [code] };
  const g = { app: { ...tok, title: 'Sent' } };
  const steps = [];
  const T = (x = {}) => ({ db: { rows: FOLDER, ...x } });
  steps.push({ at: 'app', token: tok, tables: T(), code: [code], cap: `Your code calls <code>${code}</code>.`, simple: 'Your code takes one tool out of the toolbox.' });

  // pure helpers: no files involved
  if (!fs) {
    let out, cap, simple;
    if (h === 'uuid') {
      const id = (globalThis.crypto?.randomUUID?.() || '6f9619ff-8b86-d011-b42d-00c04fc964ff');
      out = 'a new UUID'; cap = `<code>uuid()</code> generates a new UUID, this time <code>${id}</code>.`; simple = 'It makes a fresh, unique ID.';
      tok.result = id;
    } else if (h === 'ms4') {
      const UNITS = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 };
      let n, u;
      const m = a.match(/^(\d+) ?([smhdw]?)$/);
      if (!m) throw new LabError('Give a whole number, optionally with its unit, like 5 or 5s. capire documents the units s, m, h, d and w.');
      n = Number(m[1]); u = m[2];
      if (b && u) throw new LabError('Pass the unit either in the time span or as the second argument, not both.');
      if (b) { if (!(b in UNITS)) throw new LabError('The unit can be s, m, h, d, or w.'); u = b; }
      if (!u) throw new LabError('Add a unit, s, m, h, d or w, in the time span or as the second argument. A time span without unit isn\'t described on capire\'s page.');
      out = String(n * UNITS[u]);
      cap = `<code>ms4</code> converts a time span with a unit to milliseconds: ${n}${u} is <code>${out}</code>.`; simple = `It works out how many milliseconds ${n}${u} is.`;
    } else {
      const fn = h === 'decodeURI' ? decodeURI : decodeURIComponent;
      let res, failed = false;
      try { res = fn(a); } catch { res = a; failed = true; }
      out = JSON.stringify(res);
      cap = failed ? `<code>${a}</code> can't be decoded. The plain <code>${h}</code> would throw a <code>URIError</code>; this safe variant returns the input string instead.` : `<code>${h}</code> decodes the input to <code>${out}</code>.`;
      simple = failed ? 'The text can\'t be decoded, so you simply get it back unchanged, with no error.' : 'It turns the escaped characters back into normal ones.';
    }
    steps.push({ at: 'helper', token: { ...tok, title: `${h}()`, lines: [code, `//> ${tok.result || out}`], em: [1] }, ghosts: g, notes: { helper: 'Computes a value' }, tables: T(), code: [code], cap, simple });
    steps.push({ at: 'root', token: { ...tok, lines: [`//> ${tok.result || out}`] }, ghosts: g, notes: { root: 'No file, skipped' }, tables: T(), code: [], cap: 'No file is involved, so nothing is resolved and the project folder isn\'t touched.', simple: 'No files are needed.' });
    steps.push({ at: 'app:back', route: 'direct', token: { title: 'result', meta: h, pill: 'result', lines: [`//> ${tok.result || out}`] }, ghosts: g, tables: T(), code: [code], cap: `Your code gets <code>${tok.result || out}</code>.`, simple: 'Your code has the answer.' });
    return { steps, outcome: `${h} = ${out}`, code };
  }

  // file helpers
  const abs = (p) => `<cds.root>/${p}`;
  const H = (x) => x.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let prep, note, rows = FOLDER, tables, out, cap, simple, back;
  const exists = isFile(a) || isFolder(a);
  switch (h) {
    case 'read': {
      if (isFolder(a)) throw new LabError('read() reads a file. For a folder, use isdir() and fs.readdirSync() as in capire\'s example.');
      if (!isFile(a)) throw new LabError(`There is no ${a} in this project, and capire doesn't describe reading a missing file. Try package.json or db/schema.cds.`);
      const json = a.endsWith('.json');
      prep = 'utf8, JSON.parse for .json'; note = 'Reads utf8';
      tables = T({ hi: [a] });
      out = json ? 'a parsed JSON object' : 'the file content as a string';
      cap = json ? 'The file is read with <code>utf8</code> encoding, and as it is a <code>.json</code> file, the content is automatically <code>JSON.parse</code>d.' : 'The file is read with <code>utf8</code> encoding and returned as text.';
      simple = json ? 'CAP reads the file and, because it is JSON, turns it into an object.' : 'CAP reads the file as text.';
      break;
    }
    case 'write': {
      const obj = b.startsWith('{');
      if (isFolder(a)) throw new LabError(`${a} is a folder. Write to a file name, like some/file.json.`);
      prep = obj ? 'JSON.stringify' : 'string as is'; note = obj ? 'Stringifies the object' : 'Takes the string';
      rows = isFile(a) ? FOLDER : [...FOLDER, { path: a, what: obj ? 'file, JSON' : 'file' }];
      tables = { db: { rows, ...(isFile(a) ? { hi: [a] } : { fresh: [a] }) } };
      out = `wrote ${a}`;
      cap = `${obj ? 'The data is an object, so it is automatically <code>JSON.stringify</code>ed. ' : ''}The content is written to <code>${a}</code>${isFile(a) ? ', replacing what was there' : ''}.`;
      simple = isFile(a) ? 'The file gets new content.' : 'A new file appears in the project.';
      break;
    }
    case 'copy': {
      if (!exists) throw new LabError(`There is no ${a} to copy here. Try db/data.`);
      const src = under(a).length ? under(a) : [a];
      const map = (p) => (p === a ? b : p === `${a}/` ? `${b}/` : `${b}/${p.slice(a.length + 1)}`);
      const added = src.map(map).filter((p) => !FOLDER.some((r) => r.path === p));
      rows = [...FOLDER, ...added.map((p) => ({ path: p, what: FOLDER.find((r) => map(r.path) === p)?.what || 'file' }))];
      prep = 'fs.promises.cp()'; note = 'Uses fs.promises.cp()';
      tables = { db: { rows, fresh: added, hi: src } };
      out = `copied ${a} to ${b}`;
      cap = `Both can be files or folders. The implementation essentially uses <code>fs.promises.cp()</code>: <code>${a}</code> is copied to <code>${b}</code>.`;
      simple = 'Everything in the source is copied to the new place.';
      break;
    }
    case 'exists': {
      prep = 'fs.existsSync'; note = 'fs.existsSync';
      tables = T(exists ? { hi: [isFolder(a) ? `${a}/` : a] } : {});
      out = String(exists);
      cap = `Basically the implementation looks like <code>fs.existsSync (path.resolve (cds.root,file))</code>. <code>${a}</code> ${exists ? 'exists' : 'isn\'t there'}, so it returns <code>${out}</code>.`;
      simple = exists ? 'It is there.' : 'It isn\'t there.';
      break;
    }
    case 'isdir': case 'isfile': {
      const ok = h === 'isdir' ? isFolder(a) : isFile(a);
      prep = 'checks the kind'; note = h === 'isdir' ? 'Is it a directory?' : 'Is it a file?';
      tables = T(ok ? { hi: [h === 'isdir' ? `${a}/` : a] } : {});
      out = ok ? abs(a) : 'undefined';
      cap = ok ? `It refers to an existing ${h === 'isdir' ? 'directory' : 'file'}, so the fully resolved absolute filename is returned.` : `It doesn't refer to an existing ${h === 'isdir' ? 'directory' : 'file'}, so <code>undefined</code> is returned.`;
      simple = ok ? 'Yes, and you get its full name back.' : 'No, so you get nothing back.';
      break;
    }
    case 'mkdirp': {
      prep = 'mkdir recursive'; note = 'mkdir {recursive:true}';
      const parts = a.split('/');
      const added = parts.map((_, i) => `${parts.slice(0, i + 1).join('/')}/`).filter((p) => !FOLDER.some((r) => r.path === p));
      rows = [...FOLDER, ...added.map((p) => ({ path: p, what: 'folder' }))];
      tables = { db: { rows, fresh: added } };
      out = abs(a);
      cap = `The implementation essentially uses <code>fs.promises.mkdir(...,{recursive:true})</code>${added.length ? `, so ${added.length} folder${added.length === 1 ? ' is' : 's are'} created` : ': the folder already exists'}.`;
      simple = added.length ? 'The missing folders are made, one inside the other.' : 'The folder is already there.';
      break;
    }
    case 'rmdir': case 'rimraf': {
      if (isFile(a)) throw new LabError(`${a} is a file. ${h}() deletes a directory; use rm() for files.`);
      const gone = under(a);
      prep = h === 'rmdir' ? 'rm recursive' : 'rm recursive, force'; note = h === 'rmdir' ? 'Throws if missing' : 'Fine if missing';
      if (!gone.length && h === 'rmdir') {
        steps.push({ at: 'helper', token: { ...tok, lines: [code, prep] }, ghosts: g, notes: { helper: note }, tables: T(), code: [code], cap: '<code>rmdir</code> deletes the directory at the given path, throwing an error if it doesn\'t exist.', simple: 'This tool insists the folder is there.' });
        steps.push({ at: 'root', token: { ...tok, lines: [abs(a)] }, ghosts: g, notes: { root: 'Resolved' }, tables: T(), code: [], cap: `<code>${a}</code> resolves to <code>${H(abs(a))}</code>.`, simple: 'CAP works out the full name.' });
        steps.push({ at: 'db', token: { title: 'Not found', meta: a, pill: 'missing', lines: [`no ${a}/ here`] }, ghosts: g, active: ['root'], tables: T(), code: [], cap: `There is no directory <code>${a}</code>.`, simple: 'The folder isn\'t there.' });
        steps.push({ at: 'app:back', route: 'direct', token: { title: 'Error', meta: 'thrown', pill: 'error', lines: [`${a} doesn't exist`] }, ghosts: g, tables: T(), code: [code], cap: 'The error is thrown to your code. <code>rimraf</code> would do nothing instead.', simple: 'Your code gets an error.' });
        return { steps, outcome: 'Error: the directory doesn\'t exist', code };
      }
      tables = T({ struck: gone });
      rows = FOLDER.filter((r) => !gone.includes(r.path));
      out = gone.length ? `deleted ${a}` : 'nothing to delete';
      cap = gone.length ? `The directory and everything in it is deleted: ${gone.length} entr${gone.length === 1 ? 'y' : 'ies'}.` : '<code>rimraf</code> deletes the directory if it exists, doing nothing if not.';
      simple = gone.length ? 'The folder and everything inside it is gone.' : 'There was nothing to delete, and that is fine.';
      break;
    }
    case 'rm': {
      if (isFolder(a)) throw new LabError(`${a} is a folder. rm() deletes a file; use rmdir() or rimraf() for folders.`);
      if (!isFile(a)) throw new LabError(`There is no ${a}, and capire doesn't describe rm() on a missing file. Try db/data/Books.csv.`);
      prep = 'fs.promises.rm()'; note = 'Deletes the file';
      tables = T({ struck: [a] });
      rows = FOLDER.filter((r) => r.path !== a);
      out = `deleted ${a}`;
      cap = `The implementation essentially uses <code>fs.promises.rm()</code>: <code>${a}</code> is deleted.`;
      simple = 'The file is deleted.';
      break;
    }
    default: break;
  }
  steps.push({ at: 'helper', token: { ...tok, lines: [code, prep] }, ghosts: g, notes: { helper: note }, tables: T(), code: [code],
    cap: { read: '<code>read</code> reads content of the given file.', write: '<code>write</code> writes content to a given file, here with the fluent API.', copy: '<code>copy</code> copies <code>src</code> to <code>dst</code>, here with the fluent API.', exists: '<code>exists</code> checks if a given file or folder exists.', isdir: '<code>isdir</code> checks if the given filename refers to an existing directory.', isfile: '<code>isfile</code> checks if the given filename points to an existing file.', mkdirp: '<code>mkdirp</code> creates a directory at the given path.', rmdir: '<code>rmdir</code> deletes the directory at the given path, throwing an error if it doesn\'t exist.', rimraf: '<code>rimraf</code> deletes the directory at the given path, if exists, doing nothing, if not.', rm: '<code>rm</code> deletes the file at the given path.' }[h],
    simple: 'The tool gets ready.' });
  const both = h === 'copy' ? [abs(a), abs(b)] : [abs(a)];
  steps.push({ at: 'root', token: { ...tok, lines: both }, ghosts: g, notes: { root: 'Resolved' }, tables: T(), code: [], cap: `Relative filenames are resolved in relation to <code>cds.root</code>: ${both.map((x) => `<code>${H(x)}</code>`).join(' and ')}.`, simple: 'CAP works out the full name, starting from the project folder.' });
  steps.push({ at: 'db', token: { title: h, meta: 'file system', pill: h, lines: [out] }, ghosts: g, active: ['root'], tables, code: [], cap, simple });
  back = { db: { rows } };
  steps.push({ at: 'db:back', token: { title: 'result', meta: h, pill: 'result', lines: [`//> ${out}`] }, ghosts: g, active: ['root'], tables: back, code: [], cap: ['exists', 'isdir', 'isfile'].includes(h) ? 'The check returns synchronously.' : 'The async helper resolves its promise.', simple: 'The answer comes back.' });
  steps.push({ at: 'app:back', token: { title: 'result', meta: h, pill: 'result', lines: [`//> ${out}`] }, ghosts: g, tables: back, code: [code], cap: `Your code gets <code>${out.replace(/</g, '&lt;')}</code>.`, simple: 'Your code has the result.' });
  return { steps, outcome: `${h} = ${out}`, code };
}

const BASE = { helper: 'read', arg: 'package.json', arg2: '' };
const SCENARIOS = {
  read: { ...BASE },
  write: { helper: 'write', arg: 'some/file.json', arg2: "{foo:'bar'}" },
  copy: { helper: 'copy', arg: 'db/data', arg2: 'dist/db/data' },
  exists: { helper: 'exists', arg: 'server.js', arg2: '' },
  ms4: { helper: 'ms4', arg: '5s', arg2: '' },
  decode: { helper: 'decodeURI', arg: '%E0%A4%A', arg2: '' },
};

const IMPL = `const cds = require('@sap/cds')
const { read, write, copy, exists, ms4, decodeURI } = cds.utils

let pkg = await read ('package.json')
await write ({foo:'bar'}) .to ('some','file.json')
await copy('db/data').to('dist','db','data')
if (exists('server.js')) // ...
ms4('5s') //> 5000
let uri = decodeURI("%E0%A4%A")`;

export function mountCdsUtils(stage) {
  const choices = stage.querySelector('#cu-choices');
  const flow = new Flow(stage.querySelector('#cu-flow'), { actors: ACTORS, label: 'Your code calling cds.utils' });
  const code = codePanel(stage.querySelector('#cu-code'), [{ id: 'impl', label: 'your code', lang: 'js', code: IMPL }], { label: 'Your code' });
  const S = Object.fromEntries(Object.entries(SCENARIOS).map(([k, v]) => [k, simulate(v)]));
  const LINE = { read: "let pkg = await read ('package.json')", write: 'await write (', copy: "await copy('db/data')", exists: "if (exists('server.js'))", ms4: "ms4('5s')", decode: 'let uri = decodeURI' };
  Object.entries(S).forEach(([k, r]) => r.steps.forEach((s) => { if (s.code?.length) s.code = [LINE[k]]; }));
  let steps = S.read.steps;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('impl', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Utility flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    code.setCode('impl', IMPL);
    steps = S[b.dataset.sc].steps;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Try any helper on the project folder',
    intro: 'Pick a helper and give its arguments. File names are relative to <code>cds.root</code>. Each run starts from the same project folder.',
    fields: [
      { id: 'helper', label: 'Helper', type: 'select', options: HELPERS },
      { id: 'arg', label: 'First argument', type: 'text', hint: 'A file or folder name, a time span like 5s, or a URI' },
      { id: 'arg2', label: 'Second argument', type: 'text', hint: "write: data like {foo:'bar'}; copy: destination; ms4: unit" },
    ],
    defaults: BASE,
    presets: [
      { label: "read('package.json')", values: {}, expect: 'read = a parsed JSON object', note: 'A <code>.json</code> file is automatically parsed.' },
      { label: "read('db/schema.cds')", values: { arg: 'db/schema.cds' }, expect: 'read = the file content as a string' },
      { label: "exists('server.js')", values: { helper: 'exists', arg: 'server.js' }, expect: 'exists = false' },
      { label: "isdir('db')", values: { helper: 'isdir', arg: 'db' }, expect: 'isdir = <cds.root>/db', note: 'The fully resolved absolute filename.' },
      { label: "isfile('db')", values: { helper: 'isfile', arg: 'db' }, expect: 'isfile = undefined' },
      { label: "ms4(5,'s')", values: { helper: 'ms4', arg: '5', arg2: 's' }, expect: 'ms4 = 5000' },
      { label: "ms4('2h')", values: { helper: 'ms4', arg: '2h' }, expect: 'ms4 = 7200000' },
      { label: 'decodeURI, bad input', values: { helper: 'decodeURI', arg: '%E0%A4%A' }, expect: 'decodeURI = "%E0%A4%A"', note: 'The input comes back instead of a <code>URIError</code>.' },
      { label: "rmdir('dist')", values: { helper: 'rmdir', arg: 'dist' }, expect: 'Error: the directory doesn\'t exist' },
      { label: "rimraf('dist')", values: { helper: 'rimraf', arg: 'dist' }, expect: 'rimraf = nothing to delete' },
      { label: "copy('db/data')", values: { helper: 'copy', arg: 'db/data', arg2: 'dist/db/data' }, expect: 'copy = copied db/data to dist/db/data' },
    ],
    challenges: [
      { id: 'cu-no-error', title: 'Delete dist without an error',
        task: '<code>rmdir(\'dist\')</code> throws, because there is no <code>dist</code> folder. Call a helper on <code>dist</code> that finishes without an error.',
        start: { helper: 'rmdir', arg: 'dist' }, outcome: 'rimraf = nothing to delete',
        check: (v) => (norm(v.arg) === 'dist' ? true : 'Keep the argument dist.'),
        hint: 'One delete helper does nothing when the directory isn\'t there.', solution: { helper: 'rimraf', arg: 'dist' },
        done: '<code>rimraf</code> deletes the directory if it exists, doing nothing if not.' },
      { id: 'cu-week', title: 'One week in milliseconds',
        task: 'Use <code>ms4</code> to get the milliseconds in one week.',
        start: { helper: 'ms4', arg: '1d' }, outcome: 'ms4 = 604800000',
        hint: 'The unit can be s, m, h, d, or w.', solution: { helper: 'ms4', arg: '1w' },
        done: '<code>ms4(\'1w\')</code>, or <code>ms4(1,\'w\')</code>, is 604800000.' },
      { id: 'cu-mkdir', title: 'Make three folders at once',
        task: 'Create a folder path so that exactly three new folders appear in the project.',
        start: { helper: 'mkdirp', arg: 'dist' },
        check: (v, r) => { const n = (r.steps.find((s) => s.at === 'db')?.tables?.db?.fresh || []).length; return v.helper === 'mkdirp' && n === 3 ? true : `${n} new folders, not 3.`; },
        hint: '<code>mkdirp</code> uses <code>{recursive:true}</code>: it creates every missing folder on the way.', solution: { helper: 'mkdirp', arg: 'dist/db/data' },
        done: 'With <code>{recursive:true}</code>, <code>dist</code>, <code>dist/db</code> and <code>dist/db/data</code> are created in one call.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('impl', `const cds = require('@sap/cds')\nconst { ${r.code.match(/^(?:await )?(\w+)/)[1]} } = cds.utils\n\n${r.code}`);
      steps = r.steps;
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="read"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: '<code>await read(\'package.json\')</code> returns…', options: ['a string', 'a parsed object'], answer: 1,
      why: 'If the file is a <code>.json</code> file, the read content is automatically <code>JSON.parse</code>d.' },
    { q: 'Relative names given to file helpers are resolved against…', options: ['the folder of the calling file', 'cds.root'], answer: 1,
      why: 'Relative filenames are resolved in relation to <code>cds.root</code>, the project root, which defaults to <code>process.cwd()</code>.' },
    { q: 'The <code>dist</code> folder doesn\'t exist. Which call throws?', options: ["rmdir('dist')", "rimraf('dist')"], answer: 0,
      why: '<code>rmdir</code> throws an error if the directory doesn\'t exist; <code>rimraf</code> does nothing if not.' },
    { q: '<code>cds.utils.decodeURI("%E0%A4%A")</code> gives…', options: ['a URIError', 'the input string'], answer: 1,
      why: 'These are safe variants which, for non-decodable input, return the input string instead of throwing <code>URIErrors</code>.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cu-flow'));
  }
  return { flow, player };
}
