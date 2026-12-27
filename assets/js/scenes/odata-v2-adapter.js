// Scene: the OData V2 adapter for CDS (@cap-js-community/odata-v2-adapter). A V2 client's request
// arrives at /odata/v2, the adapter converts it into a CDS OData V4 service call at /odata/v4,
// CatalogService reads the Books table, and the adapter converts the V4 response back into V2.
// Paths and options follow capire (plugins#odata-v2-proxy, guides/protocols/odata#v2-support)
// and the plugin's README, which capire links for details.
// Every run, the four buttons included, comes from one simulation built from those parts.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const PLUG = 'https://cap.cloud.sap/docs/plugins/#odata-v2-proxy';
const V2DOC = 'https://cap.cloud.sap/docs/guides/protocols/odata#v2-support';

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

const confFor = (nested = true, ci = false) => `{
  "cds": {
    "cov2ap": {
      "path": "odata/v2",
      "targetPath": "odata/v4",
      "returnCollectionNested": ${nested},
      "caseInsensitive": ${ci}
    },
    "log": { "levels": { "cov2ap": "debug" } }
  }
}`;

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 252, title: 'Eleonora', stock: 555 },
  { ID: 271, title: 'Catweazle', stock: 22 },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'V2 client', sub: 'existing UI, browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.3, min: 236,
    info: { what: 'An existing UI that only speaks OData V2, the older version of the protocol. It can\'t talk to a V4 service directly.',
      like: 'A visitor who only speaks an older dialect, at a desk where the staff speak the new one.',
      capire: 'While CAP defaults to OData V4, the latest protocol version, older projects may need to fall back to OData V2, for example, to keep using existing V2-based UIs.', href: V2DOC } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'localhost:4004', grow: 2.65,
    info: { what: 'One CAP server that serves CatalogService over OData V4, and, with the adapter added, over OData V2 as well.',
      like: 'A shop with one counter and an interpreter standing in front of it.',
      capire: 'OData V2 is deprecated. Use OData V2 only if you need to support existing UIs or if you need to use specific controls that don\'t work with V4 yet, such as tree tables (sap.ui.table.TreeTable).', href: V2DOC },
    stations: [
      { id: 'v2', title: 'OData V2 adapter', code: '/odata/v2, V2 to V4', does: 'Converts the V2 request to V4',
        info: { what: 'The adapter, an express middleware from the plugin. It takes a V2 request on <code>/odata/v2</code> and turns it into the matching V4 call on <code>/odata/v4</code>.',
          like: 'The interpreter translating the visitor\'s question for the counter.',
          capire: 'For Node.js, this is provided through the @cap-js-community/odata-v2-adapter plugin, which converts incoming OData V2 requests to CDS OData V4 service calls and responses back.',
          code: 'npm add @cap-js-community/odata-v2-adapter', href: PLUG } },
      { id: 'v4', title: 'CatalogService', code: '/odata/v4/browse', does: 'Serves the request over OData V4',
        info: { what: 'Your service, served over OData V4 as usual. It gets an ordinary V4 request and never learns that a V2 client sent it.',
          like: 'The counter staff, who answer in their own language as always.' } },
      { id: 'v4r', title: 'CatalogService', code: 'V4 response', lane: 'out', does: 'Writes the OData V4 response',
        info: { what: 'The service writes its answer in V4 format: a list comes in a <code>value</code> array, a count as <code>@odata.count</code>.', like: 'The answer, written in the new dialect.' } },
      { id: 'v2r', title: 'OData V2 adapter', code: 'V4 to V2', lane: 'out', does: 'Converts the response back to V2',
        info: { what: 'On the way back, the adapter turns the V4 answer into V2 format: a list inside <code>d</code>, nested in <code>results</code> by default, a count as <code>__count</code>.',
          like: 'The interpreter translating the answer back for the visitor.',
          capire: 'The CDS OData V2 Adapter is a protocol adapter that allows you to expose your services as OData V2 services.', href: PLUG } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.4, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database. Whether a request came in as V2 or V4 makes no difference here.', like: 'The storeroom: it doesn\'t care which language the order was placed in.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'Five sample books, read by CatalogService.Books.', like: 'Five boxes on a shelf.' } } },
];

/* ---------- the simulation ---------- */

const tok = (title, meta, pill, lines, em = []) => ({ title, meta, pill, lines, em });
const books = (n) => `${n} book${n === 1 ? '' : 's'}`;

function simulate(v) {
  const v2 = v.endpoint === 'v2';
  if (!['v2', 'v4'].includes(v.endpoint)) throw new LabError('Pick the V2 or the V4 endpoint.');
  const m = String(v.path).trim().replace(/^\//, '').match(/^Books(?:\((\d+)\))?$/);
  if (!m) throw new LabError('Use Books, or Books(201) for one book. CatalogService here only exposes Books.');
  const key = m[1] !== undefined ? Number(m[1]) : null;
  const top = v.top === '' ? null : v.top;
  if (top !== null && (!Number.isInteger(top) || top < 0 || top > 100)) throw new LabError('Make $top a whole number from 0 to 100, or leave it empty.');
  const count = v.inlinecount === 'allpages';
  const term = String(v.search ?? '');
  if (term && !/^[\w ]{1,30}$/.test(term)) throw new LabError('Search for plain letters, digits or spaces, like Raven.');
  if (key !== null && (top !== null || count || term)) throw new LabError('A read by key returns one book. Clear $top, the count and the search for Books(201), or read Books.');
  if (!v2 && count) throw new LabError('$inlinecount is OData V2. A V4 client asks with $count=true; this lab composes that only through the adapter. Pick the V2 endpoint, or no count.');
  if (!v2 && v.ci) throw new LabError('caseInsensitive is an option of the V2 adapter. It has no effect on the V4 endpoint: switch it off or pick V2.');
  if (v2 && !v.nested && count) throw new LabError('The plugin README only says that collections are nested in a results section by default. Where __count goes without it isn\'t documented, so this case isn\'t modelled.');
  const row = key === null ? null : BOOKS.find((b) => b.ID === key);
  if (key !== null && !row) throw new LabError(`There is no book ${key}. Pick 201, 207, 251, 252 or 271: missing keys aren't modelled here.`);

  let matched = BOOKS;
  if (term) {
    const ci = BOOKS.filter((b) => b.title.toLowerCase().includes(term.toLowerCase()));
    const exact = BOOKS.filter((b) => b.title.includes(term));
    if (v2 && v.ci) matched = ci;
    else {
      if (ci.length !== exact.length) throw new LabError(`Without caseInsensitive, whether "${term}" matches titles written in other case depends on the database, which isn't modelled. Match the case, like Raven, or switch caseInsensitive on.`);
      matched = exact;
    }
  }
  const rows = key !== null ? [row] : top !== null ? matched.slice(0, top) : matched;
  const total = matched.length;

  const ep = v2 ? '/odata/v2/browse' : '/odata/v4/browse';
  const q2 = [], q4 = [];
  if (term) {
    q2.push(`$filter=substringof('${term}',title)`);
    q4.push(v.ci ? `$filter=contains(tolower(title),\n    tolower('${term}'))` : `$filter=contains(title,'${term}')`);
  }
  if (top !== null) { q2.push(`$top=${top}`); q4.push(`$top=${top}`); }
  if (count) { q2.push('$inlinecount=allpages'); q4.push('$count=true'); }
  const split = (base, qs) => [`GET ${base}`, `  /${key !== null ? `Books(${key})` : 'Books'}${qs.length ? '?' : ''}`, ...qs.flatMap((x, i) => `  ${i ? '&' : ''}${x}`.split('\n'))];
  const inLines = split(ep, v2 ? q2 : q4);
  const v4Lines = split('/odata/v4/browse', q4);
  const sqlLines = ['SELECT ID, title, stock', key !== null ? `  from Books where ID = ${key}` : '  from Books', ...(term ? [`  where title like '%${term}%'${v.ci ? ' (any case)' : ''}`] : []), ...(top !== null ? [`  limit ${top}`] : []), ...(count ? ['+ count of all matches'] : [])];
  const T = (x = {}) => ({ db: x });
  const hi = rows.map((r) => r.ID);
  const rowLines = rows.length ? rows.map((r) => [String(r.ID), r.title]) : ['no matching rows'];
  const r4 = key !== null
    ? ['{ "@odata.context": …,', ` "ID": ${row.ID},`, ` "title": "${row.title}",`, ` "stock": ${row.stock} }`]
    : [...(count ? [`{ "@odata.count": ${total},`, ' "value": ['] : ['{ "value": [']), ...rows.map((r, i) => `  { "ID": ${r.ID}, … }${i < rows.length - 1 ? ',' : ''}`), ' ] }'];
  const r2 = key !== null
    ? ['{ "d": {', ' "__metadata": {…},', ` "ID": ${row.ID},`, ` "title": "${row.title}",`, ` "stock": ${row.stock} } }`]
    : v.nested
      ? ['{ "d": {', ...(count ? [` "__count": "${total}",`] : []), ' "results": [', ...rows.map((r, i) => `  { "__metadata": {…}, "ID": ${r.ID}, … }${i < rows.length - 1 ? ',' : ''}`), ' ] } }']
      : ['{ "d": [', ...rows.map((r, i) => `  { "__metadata": {…}, "ID": ${r.ID}, … }${i < rows.length - 1 ? ',' : ''}`), ' ] }'];
  const req = [v2 ? `${ep}/` : '/odata/v4/browse/'];
  const S = [];
  const outcome = `200 OK: ${books(rows.length)}${count ? `, count ${total}` : ''}${v2 ? '' : ' (V4)'}`;
  const out = () => ({ steps: S, outcome, conf: confFor(!!v.nested, !!v.ci) });

  if (!v2) {
    const g = { user: { title: 'Sent', lines: ['GET /odata/v4/…'] } };
    S.push({ at: 'user', token: tok('GET', 'OData V4', 'GET', inLines), tables: T(), file: 'req', code: req,
      cap: 'A V4 client, such as an SAP Fiori elements V4 app, calls <code>/odata/v4/browse</code> as before. Adding the adapter doesn\'t change the V4 endpoint.',
      simple: 'A newer app asks the shop directly, in the new language.' });
    S.push({ at: 'v4', route: 'direct', ghosts: g, dim: ['v2', 'v2r'], notes: { v2: 'Not involved' }, token: tok('READ', 'Books', 'READ', ["event 'READ'", 'Books', ...v4Lines.slice(2)]), tables: T(), file: 'model', code: ['service CatalogService'],
      cap: 'The request goes straight to <code>CatalogService</code>, served over OData V4.', simple: 'No interpreter is needed, so the question goes straight to the service.' });
    S.push({ at: 'db', ghosts: g, dim: ['v2', 'v2r'], token: tok('SQL', 'SELECT', 'SELECT', sqlLines), tables: T({ hi }), file: 'model', code: ['@readonly entity Books'],
      cap: `The generic handlers read ${rows.length ? `${books(rows.length)}` : 'nothing that matches'}.`, simple: `The database finds ${rows.length ? books(rows.length) : 'no books'}.` });
    S.push({ at: 'v4r', ghosts: g, dim: ['v2', 'v2r'], notes: { v2r: 'Not involved' }, token: tok('V4 JSON', '200 OK', 'V4 JSON', r4, [0]), tables: T({ hi }), file: 'req', code: req,
      cap: 'CatalogService writes an OData V4 response: the rows in a <code>value</code> array.', simple: 'The service writes its answer in the new language.' });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, dim: ['v2', 'v2r'], token: tok('V4 JSON', '200 OK', 'V4 JSON', [`value: ${books(rows.length)}`]), tables: T(), file: 'req', code: req,
      cap: 'Both protocols are served side by side: <code>/odata/v4</code> directly, <code>/odata/v2</code> through the adapter.', simple: 'The newer app reads the answer as it is.' });
    return out();
  }

  const g = { user: { title: 'Sent', lines: [`${ep}/…`] } };
  const conv = [];
  if (count) conv.push('V2\'s <code>$inlinecount=allpages</code> becomes V4\'s <code>$count=true</code>');
  if (term) conv.push(v.ci ? 'with <code>caseInsensitive</code> on, <code>substringof</code> becomes a case-insensitive <code>contains</code>' : 'V2\'s search function <code>substringof</code> has no V4 counterpart of the same name, so the adapter calls the V4 service with <code>contains</code>');
  S.push({ at: 'user', token: tok('GET', 'OData V2', 'GET', inLines, inLines.map((_, i) => i).slice(1)), tables: T(), file: 'req', code: req,
    cap: 'An existing UI built for OData V2 sends its request to <code>/odata/v2/browse</code> on <code>localhost:4004</code>, where the adapter serves CatalogService as an OData V2 service.',
    simple: 'An older app asks for books, in the old language (V2).' });
  S.push({ at: 'v2', ghosts: g, token: tok('V4 call', 'converted', 'to V4', v4Lines, v4Lines.map((_, i) => i).slice(1)), tables: T(), file: 'conf', code: ['"targetPath"', ...(term ? ['"caseInsensitive"'] : [])],
    cap: `The adapter converts the incoming OData V2 request into a CDS OData V4 service call, and <code>/odata/v2</code> becomes the target path <code>/odata/v4</code>.${conv.length ? ` ${conv.join('; ')}.` : ' A read by key looks the same in both versions.'}`,
    simple: `The interpreter turns the question into the new language (V4)${term ? `, including the search for "${term}"` : ''}.` });
  S.push({ at: 'v4', ghosts: { ...g, v2: { title: 'V2 in', lines: inLines.slice(0, 2) } }, token: tok('READ', 'Books', 'READ', ["event 'READ'", 'Books', ...v4Lines.slice(2)], [0]), tables: T(), file: 'model', code: ['service CatalogService'],
    cap: '<code>CatalogService</code> gets an ordinary OData V4 request; it doesn\'t know that a V2 client sent it.', simple: 'The service gets a normal question and has no idea it was translated.' });
  S.push({ at: 'db', ghosts: g, token: tok('SQL', 'SELECT', 'SELECT', sqlLines), tables: T({ hi }), file: 'model', code: ['@readonly entity Books'],
    cap: `The generic handlers read from the <code>Books</code> table, as for any V4 request.${term ? ` ${total ? `${books(total)} match${total === 1 ? 'es' : ''}` : 'No title matches'}.` : ''}`,
    simple: `The database finds ${rows.length ? books(rows.length) : 'no books'}.` });
  S.push({ at: 'db:back', ghosts: g, token: tok('rows', books(rows.length), books(rows.length), rowLines), tables: T({ hi }), file: 'model', code: ['@readonly entity Books'],
    cap: rows.length ? `${rows.length > 1 ? 'The rows come' : 'The row comes'} back from the database.` : 'No rows come back.', simple: 'The books come back out.' });
  S.push({ at: 'v4r', ghosts: g, token: tok('V4 JSON', '200 OK', 'V4 JSON', r4, count ? [0, 1] : [0]), tables: T({ hi }), file: 'req', code: req,
    cap: 'CatalogService writes its OData V4 response.', simple: 'The service answers in the new language.' });
  S.push({ at: 'v2r', ghosts: g, token: tok('V2 JSON', 'converted', 'to V2', r2, [0, 1]), tables: T(), file: 'conf', code: key !== null ? ['"path"'] : ['"returnCollectionNested"'],
    cap: key !== null ? 'A single entity isn\'t a collection, so there is no <code>results</code> section: the V4 entity comes back inside V2\'s <code>d</code>, with V2\'s <code>__metadata</code> instead of V4\'s <code>@odata.context</code>.'
      : v.nested ? `With <code>returnCollectionNested</code>, true by default, the adapter returns the collection nested into a <code>results</code> section, wrapped in V2's <code>d</code>${count ? ', with the count as <code>__count</code>' : ''}.`
        : 'With <code>returnCollectionNested</code> switched off, the collection isn\'t nested into a <code>results</code> section.',
    simple: 'The interpreter turns the answer back into the old language.' });
  S.push({ at: 'user:back', ghosts: g, token: tok('V2 JSON', '200 OK', 'V2 JSON', [`${r2[0]} … }`, books(rows.length), ...(count ? [`__count ${total}`] : [])]), tables: T(), file: 'req', code: req,
    cap: 'The V2 client gets a response in the format it expects. capire\'s advice: OData V2 is deprecated; use it only to support existing UIs or controls that don\'t work with V4 yet, such as tree tables.',
    simple: 'The older app gets an answer it understands.' });
  return out();
}

/* ---------- presets and the four buttons ---------- */

const DEFAULTS = { endpoint: 'v2', path: 'Books', top: 2, inlinecount: 'allpages', search: '', nested: true, ci: false };
const PRESETS = [
  { label: '$top with count', values: {}, expect: '200 OK: 2 books, count 5', note: '<code>$inlinecount=allpages</code> becomes <code>$count=true</code>; the count is of all books, not just the two returned.' },
  { label: "substringof 'Raven'", values: { top: '', inlinecount: '', search: 'Raven' }, expect: '200 OK: 1 book', note: 'The adapter calls the V4 service with <code>contains</code>.' },
  { label: "'raven', case-insensitive", values: { top: '', inlinecount: '', search: 'raven', ci: true }, expect: '200 OK: 1 book', note: '<code>caseInsensitive</code> transforms search functions such as <code>substringof</code> to their case-insensitive variant.' },
  { label: "'a' with count, top 2", values: { search: 'a' }, expect: '200 OK: 2 books, count 4', note: 'Four titles contain an a; <code>$top</code> returns two, and the count still says four.' },
  { label: 'One book by key', values: { path: 'Books(201)', top: '', inlinecount: '' }, expect: '200 OK: 1 book', note: 'A single entity isn\'t a collection: no <code>results</code> section, just <code>d</code>.' },
  { label: 'Not nested', values: { inlinecount: '', nested: false }, expect: '200 OK: 2 books', note: 'With <code>returnCollectionNested</code> off, the collection isn\'t nested into <code>results</code>.' },
  { label: 'V4 client', values: { endpoint: 'v4', inlinecount: '' }, expect: '200 OK: 2 books (V4)', note: 'The V4 endpoint is served directly; the adapter isn\'t involved.' },
];
const BUTTONS = { list: {}, filter: { top: '', inlinecount: '', search: 'Raven' }, key: { path: 'Books(201)', top: '', inlinecount: '' }, v4: { endpoint: 'v4', inlinecount: '' } };

function unmuteUrls(panel) {
  panel.querySelectorAll('.tk-c').forEach((c) => {
    if (/^\/\/(localhost|[\w-]+\.)/.test(c.textContent)) c.replaceWith(document.createTextNode(c.textContent));
  });
}

export function mountOdataV2(stage) {
  const host = stage.querySelector('#v2-flow');
  const choices = stage.querySelector('#v2-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'An OData V2 request through the adapter to CatalogService and back' });
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.list;
  const panel = stage.querySelector('#v2-code');
  const code = codePanel(panel, [
    { id: 'req', label: 'requests.http', lang: 'http', code: REQ },
    { id: 'conf', label: 'package.json', lang: 'js', code: confFor(), caption: 'cds.cov2ap options with their default values, from the plugin README, plus debug logging for the adapter.' },
    { id: 'model', label: 'cat-service.cds', lang: 'cds', code: MODEL },
    { id: 'setup', label: 'terminal', lang: 'text', code: SETUP },
  ], { label: 'Requests, configuration and model' });
  unmuteUrls(panel);
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'OData V2 request through the adapter' });
  const load = (r) => {
    code.setCode('conf', r.conf);
    unmuteUrls(panel);
    run = r;
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Build the URL and set the adapter options',
    intro: 'Put the request together from its parts and set two of the adapter\'s options. Watch how the adapter translates the request and the response.',
    fields: [
      { id: 'endpoint', label: 'Endpoint', type: 'select', options: [['v2', '/odata/v2/browse (adapter)'], ['v4', '/odata/v4/browse (direct)']] },
      { id: 'path', label: 'Path', type: 'text', hint: 'Books, or Books(201) for one book' },
      { id: 'top', label: '<code>$top</code>', type: 'number', hint: 'Empty: all' },
      { id: 'inlinecount', label: 'V2 <code>$inlinecount</code>', type: 'select', options: [['', '(none)'], 'allpages'] },
      { id: 'search', label: "<code>substringof('…',title)</code>", type: 'text', hint: 'Search term; empty: no filter' },
      { id: 'nested', label: '<code>returnCollectionNested</code>', type: 'toggle' },
      { id: 'ci', label: '<code>caseInsensitive</code>', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="list"]').click(); },
    challenges: [
      { id: 'v2-ci', title: "Find 'raven' in any case",
        task: "The old UI searches with <code>substringof('raven',title)</code> in lower case, and the lab can't tell whether that matches <em>The Raven</em>. Make the adapter find the book, keeping the lower-case search term.",
        start: { top: '', inlinecount: '', search: 'raven' }, outcome: '200 OK: 1 book',
        check: (v) => (String(v.search).trim() === 'raven' && v.endpoint === 'v2' ? true : 'Keep the V2 endpoint and the search term raven.'),
        hint: 'One of the adapter\'s options transforms search functions.',
        solution: { ci: true },
        done: 'From the plugin README: <code>caseInsensitive</code> transforms search functions, such as <code>substringof</code>, <code>startswith</code> and <code>endswith</code>, to a case-insensitive variant. It is <code>false</code> by default.' },
      { id: 'v2-count', title: 'Two books, and the total',
        task: 'The V2 list shows 2 books. Also get the total number of books in the same response, still returning only 2.',
        start: { inlinecount: '' }, outcome: '200 OK: 2 books, count 5',
        check: (v) => (Number(v.top) === 2 ? true : 'Keep $top at 2.'),
        hint: 'OData V2 asks for a count with <code>$inlinecount</code>.',
        solution: { inlinecount: 'allpages' },
        done: 'The adapter converts the incoming OData V2 request into a CDS OData V4 service call; in this example, V2\'s <code>$inlinecount=allpages</code> becomes V4\'s <code>$count=true</code>, and the count covers all books, not just the two returned.' },
      { id: 'v2-v4', title: 'Same book, V4 client',
        task: 'Read book 201 the way a new SAP Fiori elements V4 app would, without going through the adapter.',
        start: { path: 'Books(201)', top: '', inlinecount: '' }, outcome: '200 OK: 1 book (V4)',
        hint: 'Which endpoint do V4 clients use?',
        solution: { endpoint: 'v4' },
        done: 'Access OData V4 services at <code>http://localhost:4004/odata/v4/${path}</code>, as before; OData V2 services are at <code>/odata/v2/${path}</code>. Both are served side by side.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does the adapter send to your CatalogService when a V2 request arrives?', options: ['The V2 request unchanged', 'A CDS OData V4 service call', 'SQL'], answer: 1,
      why: 'The plugin converts incoming OData V2 requests to CDS OData V4 service calls, and the responses back.' },
    { q: 'After adding the adapter, does <code>/odata/v4/browse</code> still work for V4 clients?', options: ['Yes, both are served', 'No, it is replaced by V2'], answer: 0,
      why: 'The adapter serves V2 on <code>/odata/v2</code> and targets <code>/odata/v4</code>, where the service stays available to V4 clients.' },
    { q: 'When should a new project use OData V2?', options: ['By default', 'Only for existing UIs or controls that need it'], answer: 1,
      why: 'OData V2 is deprecated. Use it only if you need to support existing UIs or controls that don\'t work with V4 yet, such as tree tables.' },
    { q: 'A V2 list response with the default options: where are the books?', options: ['In d.results', 'In value', 'In d.value'], answer: 0,
      why: 'With <code>returnCollectionNested</code>, true by default, a collection is returned nested into a <code>results</code> section, inside V2\'s <code>d</code>.' },
  ], { href: PLUG });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
