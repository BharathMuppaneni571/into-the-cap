// Scene: the OData V2 adapter for CDS (@cap-js-community/odata-v2-adapter). A V2 client's request
// arrives at /odata/v2, the adapter converts it into a CDS OData V4 service call at /odata/v4,
// CatalogService reads the Books table, and the adapter converts the V4 response back into V2.
// Paths and options follow capire (plugins#odata-v2-proxy, guides/protocols/odata#v2-support)
// and the plugin's README, which capire links for details.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const SETUP = `npm add @cap-js-community/odata-v2-adapter

cds watch
# OData V2: http://localhost:4004/odata/v2/browse
# OData V4: http://localhost:4004/odata/v4/browse`;

const MODEL = `using { sap.capire.bookshop as my } from '../db/schema';

@path:'/browse'
service CatalogService {
  @readonly entity Books as projection on my.Books;
}`;

const REQ = `@host = http://localhost:4004

### a V2 client: list with inline count
GET {{host}}/odata/v2/browse/Books?$top=2&$inlinecount=allpages

### a V2 client: substringof filter
GET {{host}}/odata/v2/browse/Books?$filter=substringof('Raven',title)

### a V2 client: one book by key
GET {{host}}/odata/v2/browse/Books(201)

### a V4 client, as before
GET {{host}}/odata/v4/browse/Books?$top=2`;

const CONF = `{
  "cds": {
    "cov2ap": {
      "path": "odata/v2",
      "targetPath": "odata/v4",
      "returnCollectionNested": true,
      "caseInsensitive": false
    },
    "log": { "levels": { "cov2ap": "debug" } }
  }
}`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'V2 client', sub: 'existing UI, browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.3, min: 236 },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'localhost:4004', grow: 2.65, stations: [
    { id: 'v2', title: 'OData V2 adapter', code: '/odata/v2, V2 to V4' },
    { id: 'v4', title: 'CatalogService', code: '/odata/v4/browse' },
    { id: 'v4r', title: 'CatalogService', code: 'V4 response', lane: 'out' },
    { id: 'v2r', title: 'OData V2 adapter', code: 'V4 to V2', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.4, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: [
      { ID: 201, title: 'Wuthering Heights', stock: 12 },
      { ID: 207, title: 'Jane Eyre', stock: 11 },
      { ID: 251, title: 'The Raven', stock: 333 },
      { ID: 252, title: 'Eleonora', stock: 555 },
      { ID: 271, title: 'Catweazle', stock: 22 },
    ] } },
];

const SC = {
  list: {
    v2: ['GET /odata/v2/browse', '  /Books?$top=2', '  &$inlinecount=allpages'], em2: [2],
    v4: ['GET /odata/v4/browse', '  /Books?$top=2', '  &$count=true'], em4: [2],
    sql: ['SELECT ID, title, stock', '  from Books limit 2', '+ count of all rows'], hi: [201, 207],
    rows: [['201', 'Wuthering Heights'], ['207', 'Jane Eyre']],
    r4: ['{ "@odata.count": 5,', ' "value": [', '  { "ID": 201, … },', '  { "ID": 207, … } ] }'], em4r: [0, 1],
    r2: ['{ "d": {', ' "__count": "5",', ' "results": [', '  { "__metadata": {…},', '    "ID": 201, … },', '  { "ID": 207, … } ] } }'], em2r: [1, 2],
    req: ['$inlinecount=allpages'],
    cap2: 'The adapter converts the incoming OData V2 request into a CDS OData V4 service call. V2\'s <code>$inlinecount=allpages</code> becomes V4\'s <code>$count=true</code>, and <code>/odata/v2</code> becomes the target path <code>/odata/v4</code>.',
    capR: 'With <code>returnCollectionNested</code>, true by default, the adapter returns the collection nested into a <code>results</code> section, wrapped in V2\'s <code>d</code>, with the count as <code>__count</code>.',
  },
  filter: {
    v2: ['GET /odata/v2/browse/Books', "  ?$filter=substringof(", "    'Raven',title)"], em2: [1, 2],
    v4: ['GET /odata/v4/browse/Books', "  ?$filter=contains(", "    title,'Raven')"], em4: [1, 2],
    sql: ['SELECT … from Books', "  where title like", "  '%Raven%'"], hi: [251],
    rows: [['251', 'The Raven']],
    r4: ['{ "value": [', '  { "ID": 251,', '   "title": "The Raven",', '   … } ] }'], em4r: [0],
    r2: ['{ "d": {', ' "results": [', '  { "__metadata": {…},', '   "ID": 251,', '   "title": "The Raven",', '   … } ] } }'], em2r: [0, 1],
    req: ["substringof('Raven',title)"],
    cap2: 'V2\'s search function <code>substringof</code> has no V4 counterpart of the same name: the adapter calls the V4 service with <code>contains</code>. Its <code>caseInsensitive</code> option, false by default, would make such search functions case-insensitive.',
    capR: 'The V4 result is converted back: the matching book, nested into <code>results</code> inside <code>d</code>.',
  },
  key: {
    v2: ['GET /odata/v2/browse', '  /Books(201)'], em2: [1],
    v4: ['GET /odata/v4/browse', '  /Books(201)'], em4: [1],
    sql: ['SELECT … from Books', '  where ID = 201'], hi: [201],
    rows: [['201', 'Wuthering Heights']],
    r4: ['{ "@odata.context": …,', ' "ID": 201,', ' "title":', '  "Wuthering Heights",', ' "stock": 12 }'], em4r: [0],
    r2: ['{ "d": {', ' "__metadata": {…},', ' "ID": 201,', ' "title":', '  "Wuthering Heights",', ' "stock": 12 } }'], em2r: [0, 1],
    req: ['Books(201)'],
    cap2: 'A read by key looks the same in both versions; the adapter forwards it to the V4 service under <code>/odata/v4</code>.',
    capR: 'A single entity isn\'t a collection, so there is no <code>results</code> section: the V4 entity comes back inside V2\'s <code>d</code>, with V2\'s <code>__metadata</code> instead of V4\'s <code>@odata.context</code>.',
  },
};

const tok = (title, meta, pill, lines, em = []) => ({ title, meta, pill, lines, em });

function steps(k) {
  const S = [];
  const T = (x = {}) => ({ db: x });
  if (k === 'v4') {
    const g = { user: { title: 'Sent', lines: ['GET /odata/v4/…'] } };
    S.push({ at: 'user', token: tok('GET', 'OData V4', 'GET', ['GET /odata/v4/browse', '  /Books?$top=2']), tables: T(), file: 'req', code: ['/odata/v4/browse/Books?$top=2'],
      cap: 'A V4 client, such as an SAP Fiori elements V4 app, calls <code>/odata/v4/browse</code> as before. Adding the adapter doesn\'t change the V4 endpoint.' });
    S.push({ at: 'v4', route: 'direct', ghosts: g, dim: ['v2', 'v2r'], notes: { v2: 'Not involved' }, token: tok('READ', 'Books', 'READ', ["event 'READ'", 'Books, top 2']), tables: T(), file: 'model', code: ['service CatalogService'],
      cap: 'The request goes straight to <code>CatalogService</code>, served over OData V4.' });
    S.push({ at: 'db', ghosts: g, dim: ['v2', 'v2r'], token: tok('SQL', 'SELECT', 'SELECT', ['SELECT ID, title, stock', '  from Books limit 2']), tables: T({ hi: [201, 207] }), file: 'model', code: ['@readonly entity Books'],
      cap: 'The generic handlers read the first two books.' });
    S.push({ at: 'v4r', ghosts: g, dim: ['v2', 'v2r'], notes: { v2r: 'Not involved' }, token: tok('V4 JSON', '200 OK', 'V4 JSON', ['{ "value": [', '    { "ID": 201, … },', '    { "ID": 207, … } ] }'], [0]), tables: T({ hi: [201, 207] }), file: 'req', code: ['/odata/v4/browse/Books?$top=2'],
      cap: 'CatalogService writes an OData V4 response: the rows in a <code>value</code> array.' });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, dim: ['v2', 'v2r'], token: tok('V4 JSON', '200 OK', 'V4 JSON', ['value: 2 books']), tables: T(), file: 'req', code: ['/odata/v4/browse/Books?$top=2'],
      cap: 'Both protocols are served side by side: <code>/odata/v4</code> directly, <code>/odata/v2</code> through the adapter.' });
    return S;
  }
  const c = SC[k];
  const g = { user: { title: 'Sent', lines: [c.v2[0].replace('GET ', ''), '…'] } };
  S.push({ at: 'user', token: tok('GET', 'OData V2', 'GET', c.v2, c.em2), tables: T(), file: 'req', code: c.req,
    cap: 'An existing UI built for OData V2 sends its request to <code>/odata/v2/browse</code> on <code>localhost:4004</code>, where the adapter serves CatalogService as an OData V2 service.' });
  S.push({ at: 'v2', ghosts: g, token: tok('V4 call', 'converted', 'to V4', c.v4, c.em4), tables: T(), file: 'conf', code: ['"targetPath"', '"caseInsensitive"'],
    cap: c.cap2 });
  S.push({ at: 'v4', ghosts: { ...g, v2: { title: 'V2 in', lines: c.v2.slice(0, 2) } }, token: tok('READ', 'Books', 'READ', ["event 'READ'", 'Books', ...c.v4.slice(1)], [0]), tables: T(), file: 'model', code: ['service CatalogService'],
    cap: '<code>CatalogService</code> gets an ordinary OData V4 request; it doesn\'t know that a V2 client sent it.' });
  S.push({ at: 'db', ghosts: g, token: tok('SQL', 'SELECT', 'SELECT', c.sql), tables: T({ hi: c.hi }), file: 'model', code: ['@readonly entity Books'],
    cap: 'The generic handlers read from the <code>Books</code> table, as for any V4 request.' });
  S.push({ at: 'db:back', ghosts: g, token: tok('rows', `${c.rows.length} row${c.rows.length > 1 ? 's' : ''}`, `${c.rows.length} row${c.rows.length > 1 ? 's' : ''}`, c.rows), tables: T({ hi: c.hi }), file: 'model', code: ['@readonly entity Books'],
    cap: `${c.rows.length > 1 ? 'The rows come' : 'The row comes'} back from the database.` });
  S.push({ at: 'v4r', ghosts: g, token: tok('V4 JSON', '200 OK', 'V4 JSON', c.r4, c.em4r), tables: T({ hi: c.hi }), file: 'req', code: c.req,
    cap: 'CatalogService writes its OData V4 response.' });
  S.push({ at: 'v2r', ghosts: g, token: tok('V2 JSON', 'converted', 'to V2', c.r2, c.em2r), tables: T(), file: 'conf', code: k === 'list' ? ['"returnCollectionNested"'] : ['"path"'],
    cap: c.capR });
  S.push({ at: 'user:back', ghosts: g, token: tok('V2 JSON', '200 OK', 'V2 JSON', [c.r2[0] + ' … } }']), tables: T(), file: 'req', code: c.req,
    cap: 'The V2 client gets a response in the format it expects. capire\'s advice: OData V2 is deprecated; use it only to support existing UIs or controls that don\'t work with V4 yet, such as tree tables.' });
  return S;
}

const CASES = ['list', 'filter', 'key', 'v4'];

function unmuteUrls(panel) {
  panel.querySelectorAll('.tk-c').forEach((c) => {
    if (/^\/\/(localhost|[\w-]+\.)/.test(c.textContent)) c.replaceWith(document.createTextNode(c.textContent));
  });
}

export function mountOdataV2(stage) {
  const host = stage.querySelector('#v2-flow');
  const choices = stage.querySelector('#v2-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'An OData V2 request through the adapter to CatalogService and back' });
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'list';
  const code = codePanel(stage.querySelector('#v2-code'), [
    { id: 'req', label: 'requests.http', lang: 'http', code: REQ },
    { id: 'conf', label: 'package.json', lang: 'js', code: CONF, caption: 'cds.cov2ap options with their default values, from the plugin README, plus debug logging for the adapter.' },
    { id: 'model', label: 'cat-service.cds', lang: 'cds', code: MODEL },
    { id: 'setup', label: 'terminal', lang: 'text', code: SETUP },
  ], { label: 'Requests, configuration and model' });
  unmuteUrls(stage.querySelector('#v2-code'));
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'OData V2 request through the adapter' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
