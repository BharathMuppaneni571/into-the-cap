// Scenes for the Getting Started topic. capire's former "Getting Started in a Nutshell" page
// now redirects to The Bookshop Sample; this topic follows capire's Getting Started page
// (get-started/) and plays the bookshop walkthrough steps that cds watch reacts to.
// Stage 1: the developer's terminal runs cds watch; as files arrive, the model is deployed to
// an in-memory SQLite database, filled from db/data, and served. Log lines are capire's.
// Stage 2: requests from the browser and a REST client through CatalogService
// (the submitOrder handler from the bookshop's "Custom Actions") to the Books table and back.
//
// This file also exports mountFlowStage(), the small driver the Get Started and CSN
// topic scenes share: scenario buttons, the shared Flow, the code panel and the player.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

export const TERMINAL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';
export const DOC = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h11l6 6v18H8z"/><path d="M19 4v6h6"/><path d="M12 16h9M12 20h9M12 24h6"/></svg>';
export const CLOUD = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 24h15a5 5 0 0 0 .6-10A8 8 0 0 0 9.3 12.5 5.8 5.8 0 0 0 9 24z"/></svg>';

// a table wider than its card scrolls sideways inside the card; the table name stays put
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

function keepLitInView(host) {
  const wrap = host.querySelector('.fl-scroll');
  if (!wrap || wrap.scrollWidth <= wrap.clientWidth + 2) return;
  const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td')];
  if (!lit.length) return;
  const b = wrap.getBoundingClientRect();
  const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
  const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
  if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
  else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
}

/**
 * mountFlowStage(stage, opts)
 *  flow:      selector of the flow host
 *  choices:   selector of the scenario button group (buttons carry data-sc)
 *  code:      selector of the code panel host; files: codePanel files
 *  actors:    (key) => actor array; the flow is rebuilt when the set changes
 *  actorKey:  (key) => name of the actor set (scenarios with the same name share a flow)
 *  steps:     (key) => array of flow states, each with cap, file and code
 *  keys:      all scenario keys (to reserve room); start: first key
 *  skins:     { actorId: { icon, cls } }, or (key) => that, restyles an end, for example a console
 *  scroll:    wrap wide tables in a sideways scroller
 *  onChoose:  (key, code) => void, called before the steps are rebuilt
 *  simple:    optional { key: [plain caption per step] }; a step's own `simple` also works.
 *             Both feed the player's Simple words switch.
 *  lab:       optional mountLab options (fields, defaults, presets, run, summary, intro) plus
 *             labKey: (values) => scenario key whose actors show the lab's steps (default: start),
 *             onLab:  (result, values, code) => void, for example to update the code panel,
 *             onReset: (code) => void, to restore the code panel.
 *             The lab's steps use the same shape as o.steps(key).
 */
export function mountFlowStage(stage, o) {
  const host = stage.querySelector(o.flow);
  const choices = o.choices ? stage.querySelector(o.choices) : null;
  const code = codePanel(stage.querySelector(o.code), o.files, { label: o.codeLabel || 'Code' });
  const actorKey = o.actorKey || (() => 'one');
  let k = o.start, flow = null, flowKey = null, steps = [];

  function build() {
    const ak = actorKey(k);
    if (flow && ak === flowKey) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    host.innerHTML = '';
    host.previousElementSibling?.classList.contains('fl-hint') && host.previousElementSibling.remove(); // the rebuilt flow adds its own tip
    flow = new Flow(host, { actors: o.actors(k), label: o.label, rowMin: o.rowMin ?? 820 });
    flowKey = ak;
    Object.entries((typeof o.skins === 'function' ? o.skins(k) : o.skins) || {}).forEach(([id, s]) => {
      const a = host.querySelector(`.fl-actor[data-actor="${id}"]`);
      if (!a) return;
      if (s.icon) a.querySelector('.fl-icon').innerHTML = s.icon;
      if (s.cls) a.classList.add(...s.cls.split(' '));
    });
    if (o.scroll) {
      wrapTables(host);
      const set = flow.set.bind(flow);
      flow.set = (st) => { set(st); keepLitInView(host); };
    }
    const same = (o.keys || [k]).filter((x) => actorKey(x) === ak);
    flow.reserve(same.flatMap((x) => (o.reserve ? o.reserve(x) : o.steps(x))));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || o.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  const withSimple = (key, list) => {
    const plain = o.simple?.[key];
    if (plain) list.forEach((st, i) => { if (!st.simple && plain[i]) st.simple = plain[i]; });
    return list;
  };
  const stepsFor = (key) => withSimple(key, o.steps(key));

  build();
  steps = stepsFor(k);
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: o.hold ?? 2600, name: o.name || 'Flow' });

  function choose(key, play = true) {
    k = key;
    o.onChoose?.(k, code);
    build();
    flow.state = null;
    steps = stepsFor(k);
    player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  // manual controls: the lab's steps play in the same flow
  let lab = null;
  if (o.lab) {
    const { labKey, onLab, onReset, ...opts } = o.lab;
    lab = mountLab(stage, {
      ...opts,
      onRun(r, v) {
        choices?.querySelectorAll('button[data-sc]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        k = labKey ? labKey(v) : o.start;
        build();
        onLab?.(r, v, code);
        const ak = actorKey(k);
        const same = (o.keys || [k]).filter((x) => actorKey(x) === ak);
        flow.reserve([...same.flatMap((x) => (o.reserve ? o.reserve(x) : o.steps(x))), ...r.steps]);
        flow.state = null;
        steps = r.steps;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() {
        onReset?.(code);
        const b = choices?.querySelector(`button[data-sc="${o.start}"]`);
        if (b) b.click(); else choose(o.start, false);
      },
    });
  }

  choices?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b || b.disabled) return;
    choices.querySelectorAll('button[data-sc]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    choose(b.dataset.sc);
  });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
  return { player, code, choose, lab, refresh: () => choose(k, false), get flow() { return flow; } };
}

/* =================== Stage 1: cds watch, step by step =================== */
// The steps capire's bookshop walkthrough feeds to cds watch (get-started/bookshop):
// the complete domain model, initial data in db/data, two use case-specific services.

const SCHEMA = `using { Currency, managed, sap } from '@sap/cds/common';
namespace sap.capire.bookshop;

entity Books : managed {
  key ID : Integer;
  title  : localized String;
  descr  : localized String;
  author : Association to Authors;
  genre  : Association to Genres;
  stock  : Integer;
  price  : Decimal;
  currency : Currency;
}

entity Authors : managed {
  key ID : Integer;
  name   : String;
  books  : Association to many Books on books.author = $self;
}

entity Genres : sap.common.CodeList {
  key ID : Integer;
  parent : Association to Genres;
}`;

const CSV = `-- db/data/sap.capire.bookshop-Books.csv
ID  , title             , author_ID , genre_ID , stock
201 , Wuthering Heights ,       101 ,       11 ,    12
207 , Jane Eyre         ,       107 ,       11 ,    11
251 , The Raven         ,       150 ,       16 ,   333
252 , Eleonora          ,       150 ,       15 ,   555
271 , Catweazle         ,       170 ,       13 ,    22

-- db/data/sap.capire.bookshop-Authors.csv
ID  , name
101 , Emily Brontë
107 , Charlotte Brontë
150 , Edgar Allan Poe
170 , Richard Carpenter

-- db/data/sap.capire.bookshop-Genres.csv
ID , name
11 , Drama
13 , Fantasy
15 , Romance
16 , Mystery`;

const SERVICES = `-- srv/admin-service.cds
using { sap.capire.bookshop as my } from '../db/schema';
service AdminService @(odata:'/admin') {
  entity Authors as projection on my.Authors;
  entity Books as projection on my.Books;
  entity Genres as projection on my.Genres;
}

-- srv/cat-service.cds
using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(odata:'/browse') {
  @readonly entity Books as projection on my.Books {
    *, // all fields with the following denormalizations:
    author.name as author,
    genre.name as genre,
  } excluding { createdBy, modifiedBy };
}`;

const TERM = `cds init cap/bookshop
code cap/bookshop
cds watch`;

const BOOKS_ROWS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, genre_ID: 11, stock: 12 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, genre_ID: 11, stock: 11 },
  { ID: 251, title: 'The Raven', author_ID: 150, genre_ID: 16, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, genre_ID: 15, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, genre_ID: 13, stock: 22 },
];
const GENRES = { 11: 'Drama', 13: 'Fantasy', 15: 'Romance', 16: 'Mystery' };
const BOOKS_T = 'sap_capire_bookshop_Books';

const WATCH_ACTORS = [
  { id: 'dev', kind: 'app', title: 'Your terminal', sub: 'cds watch', outCaption: 'A file arrives', inCaption: 'Prints', grow: 1.2, min: 220 },
  { id: 'cds', kind: 'service', title: 'cds watch', sub: 'the CAP server', grow: 2.2, stations: [
    { id: 'load', title: 'load', code: 'db/, srv/, app/', does: 'Reads and compiles the model files' },
    { id: 'deploy', title: 'deploy', code: 'SQLite in-memory', does: 'Creates the tables and fills them' },
    { id: 'serve', title: 'serve', code: 'OData endpoints', lane: 'out', does: 'Serves each service it finds' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "sqlite ':memory:'", grow: 1.7, min: 270, inCaption: 'Deploy in', outCaption: 'Deployed',
    table: { name: BOOKS_T, key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: [] } },
];
const W4 = BOOKS_ROWS.map(({ ID, title, author_ID, stock }) => ({ ID, title, author_ID, stock }));

function watchSteps(k) {
  const S = [];
  const none = { db: { rows: [], empty: 'No table yet' } };
  const empty = { db: { rows: [], empty: 'Table created, no rows yet' } };
  const full = (x = {}) => ({ db: { rows: W4, ...x } });
  const fileTok = (name, lines) => ({ title: 'file saved', meta: name, pill: name.split('/').pop(), lines });
  const connect = ['[cds] - connect to db > sqlite', "  { url: ':memory:' }"];

  if (k === 'schema') {
    S.push({ at: 'dev', token: fileTok('db/schema.cds', ['entity Books : managed {…}', 'entity Authors : managed {…}', 'entity Genres : …CodeList {…}']), tables: none, file: 'schema', code: ['namespace sap.capire.bookshop'],
      cap: 'You create <code>db/schema.cds</code> with the complete domain model: <code>Books</code>, <code>Authors</code> and <code>Genres</code>. <code>cds watch</code> is running and watches out for content to come.' });
    S.push({ at: 'load', token: { title: 'model', meta: 'loaded', pill: 'model', lines: ['sap.capire.bookshop.Books', 'sap.capire.bookshop.Authors', 'sap.capire.bookshop.Genres'] }, tables: none, file: 'schema', code: ['entity Books', 'entity Authors', 'entity Genres'],
      cap: 'As soon as you save the domain model, <code>cds watch</code> picks it up and compiles it.' });
    S.push({ at: 'deploy', token: { title: 'deploy', meta: 'to sqlite', pill: 'deploy', lines: connect }, tables: none, notes: { deploy: 'In-memory database' }, file: 'schema', code: ['entity Books'],
      cap: 'An in-memory SQLite database is deployed automatically. SQLite is for development only: a mock stand-in for the target database in production, SAP HANA.' });
    S.push({ at: 'db', token: { title: 'tables', meta: 'deployed', pill: 'CREATE TABLE', lines: [`CREATE TABLE ${BOOKS_T}`, '(ID, title, …, stock)', '…Authors, …Genres'] }, tables: empty, active: ['deploy'], file: 'schema', code: ['key ID : Integer', 'stock  : Integer'],
      cap: 'The schema is deployed: each entity becomes a table. There is no data yet.' });
    S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: [...connect, '/> successfully deployed', '   to in-memory database.'] }, ghosts: { db: { title: 'Deployed', lines: ['3 entities, 3 tables'] } }, tables: empty, dim: ['serve'], notes: { serve: 'No services yet' }, file: 'term', code: ['cds watch'],
      cap: 'The terminal prints capire\'s two lines. Nothing is served: "No service definitions found in loaded models. Waiting for some to arrive..."' });
    return S;
  }
  if (k === 'data') {
    const init = (t) => ` > init from db/data/sap.capire.bookshop-${t}.csv`;
    S.push({ at: 'dev', token: fileTok('db/data/…csv', ['sap.capire.bookshop-Authors.csv', 'sap.capire.bookshop-Books.csv', 'sap.capire.bookshop-Genres.csv']), tables: empty, file: 'csv', code: ['ID  , title'],
      cap: 'You place a few CSV files in <code>db/data</code>, one per entity, named after the entity: <code>sap.capire.bookshop-Books.csv</code>. <code>cds add data</code> can help you create them.' });
    S.push({ at: 'load', token: { title: 'model + data', meta: 'restart', pill: 'restart', lines: ['db/schema.cds', 'db/data/*.csv'] }, tables: empty, file: 'csv', code: ['ID  , title'],
      cap: '<code>cds watch</code> restarts the server and detects the <code>.csv</code> files.' });
    S.push({ at: 'deploy', token: { title: 'deploy', meta: 'with data', pill: 'deploy', lines: [init('Books').trim(), 'and the other files'] }, tables: empty, file: 'csv', code: ['ID  , title'],
      cap: 'The tables are deployed again, and filled from the CSV files.' });
    S.push({ at: 'db', token: { title: 'rows', meta: '5 books', pill: 'INSERT', lines: ['201 , Wuthering Heights , …', '207 , Jane Eyre , …', '251 , The Raven , …', '252 , Eleonora , …', '271 , Catweazle , …'] }, tables: full({ fresh: [201, 207, 251, 252, 271] }), active: ['deploy'], file: 'csv', code: ['201 , Wuthering', '207 , Jane', '251 , The Raven', '252 , Eleonora', '271 , Catweazle'],
      cap: 'The five rows of the Books file slide into the table. Authors and Genres are filled the same way.' });
    S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: [...connect, init('Authors'), init('Books'), init('Genres'), '/> successfully deployed …'], em: [3] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] } }, tables: full(), dim: ['serve'], notes: { serve: 'No services yet' }, file: 'term', code: ['cds watch'],
      cap: 'The terminal lists each file it filled into the database, as in capire\'s log.' });
    return S;
  }
  // services
  S.push({ at: 'dev', token: fileTok('srv/…-service.cds', ["service AdminService", "  @(odata:'/admin')", "service CatalogService", "  @(odata:'/browse')"]), tables: full(), file: 'srv', code: ["service AdminService @(odata:'/admin')", "service CatalogService @(odata:'/browse')"],
    cap: 'You add two use case-specific services to <code>./srv</code>: <code>AdminService</code>, for administrators to maintain master data, and <code>CatalogService</code>, for visitors to browse and order books.' });
  S.push({ at: 'load', token: { title: 'model', meta: 'with services', pill: 'model', lines: ['AdminService.Authors, .Books, .Genres', 'CatalogService.Books (read-only)'] }, tables: full(), file: 'srv', code: ['entity Authors as projection', '@readonly entity Books as projection on my.Books'],
    cap: 'The services are projections on the domain model. <code>CatalogService</code> serves denormalized read-only <code>Books</code>, without <code>createdBy</code> and <code>modifiedBy</code>.' });
  S.push({ at: 'deploy', token: { title: 'deploy', meta: 'unchanged', pill: 'deploy', lines: ['same tables', 'filled from db/data'] }, tables: full(), file: 'srv', code: ['using { sap.capire.bookshop as my }'],
    cap: 'The database is deployed and filled as before. Services don\'t add tables to it.' });
  S.push({ at: 'db', token: { title: 'tables', meta: 'ready', pill: 'ready', lines: [`${BOOKS_T}: 5 rows`] }, tables: full({ hi: [201, 207, 251, 252, 271] }), active: ['deploy'], file: 'srv', code: ['using { sap.capire.bookshop as my }'],
    cap: 'The Books table is ready, with the five rows from the CSV file.' });
  S.push({ at: 'serve', token: { title: 'serve', meta: 'OData', pill: 'serve', lines: ["AdminService at [ '/admin' ]", "CatalogService at [ '/browse' ]"] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] } }, tables: full(), file: 'srv', code: ["service AdminService @(odata:'/admin')", "service CatalogService @(odata:'/browse')"],
    cap: 'Now there is something to serve: generic service providers get constructed and mounted to HTTP endpoints. <code>@(odata:\'/browse\')</code> sets the OData path for <code>CatalogService</code>.' });
  S.push({ at: 'dev:back', token: { title: 'terminal', meta: 'cds watch', pill: 'log', lines: ["[cds] - serving AdminService {", "  at: [ '/admin' ], … }", "[cds] - serving CatalogService {", "  at: [ '/browse' ], … }", "[cds] - server listening on", "  { url: 'http://localhost:4004' }"], em: [2, 3] }, ghosts: { db: { title: 'Deployed', lines: ['tables filled'] }, serve: { title: 'Served', lines: ['/admin', '/browse'] } }, tables: full(), file: 'term', code: ['cds watch'],
    cap: 'The terminal confirms the endpoints. Open <code>http://localhost:4004</code> to see the generic <code>index.html</code> page that lists them.' });
  return S;
}

/* =================== Stage 2: requests through CatalogService =================== */

const IMPL = `import cds from '@sap/cds'
export class CatalogService extends cds.ApplicationService { init() {
  const { Books } = this.entities

  // Action handler for submitOrder
  this.on ('submitOrder', async req => {
    // Try to reduce the stock of the ordered book, the good case
    let { book:id, quantity=1 } = req.data
    let { affected } = await UPDATE.entity (Books,id)
      .with \`stock = stock - \${quantity}\`
      .where \`stock >= \${quantity}\`
    if (affected) return //> done, the update was successful

    // The update failed, let's check why, and respond accordingly...
    let exists = await SELECT.one\`stock\`.from(Books,id)
    if (!exists) req.error (404, \`Book #\${id} doesn't exist\`)
    else req.error (409, \`\${quantity} exceeds stock for book #\${id}\`, { id, quantity, ...exists })
  })

  return super.init()
}}`;

const ACTION = `extend service CatalogService with {
  @requires: 'authenticated-user'
  action submitOrder ( book: Books:ID, quantity : Integer );
}`;

const HTTP = `### CatalogService.submitOrder()
POST http://localhost:4004/browse/submitOrder
Content-Type: application/json
Authorization: Basic bob:

{
  "book": 201,
  "quantity": 3
}`;

const REQ_ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser or REST client', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 210 },
  { id: 'srv', kind: 'service', title: 'CatalogService', sub: 'srv/cat-service.js', grow: 2.4, stations: [
    { id: 'generic', title: 'on', code: 'generic provider', does: 'Turns OData reads into queries' },
    { id: 'order', title: 'on', code: "'submitOrder': UPDATE", does: 'Lowers the stock if enough is left' },
    { id: 'check', title: 'on', code: "'submitOrder': SELECT", lane: 'out', does: 'Finds out why the update failed' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: "sqlite ':memory:'", grow: 1.7, min: 270, inCaption: 'Query in', outCaption: 'Rows out',
    table: { name: BOOKS_T, key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS_ROWS.map(({ ID, title, stock }) => ({ ID, title, stock })) } },
];
const B3 = REQ_ACTORS[2].table.rows;

// one simulation for the scenarios and the lab: submitOrder as capire's handler does it, or a read
function runRequest({ request = 'order', user = 'bob', body = {}, rows = B3 }) {
  const T = (x = {}) => ({ db: { rows, ...x } });
  const anon = user !== 'bob';
  const S = [];
  if (request === 'read') {
    const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /browse/Books', lines: ['/browse/Books?', '$select=ID,title,genre', ...(anon ? ['(no Authorization)'] : [])] };
    const g = { user: { ...req, title: 'Sent' } };
    const out = rows.map((b) => `${b.ID} ${b.title}, ${GENRES[BOOKS_ROWS.find((x) => x.ID === b.ID).genre_ID]}`);
    S.push({ at: 'user', token: req, tables: T(), file: 'srv', code: ['@readonly entity Books as projection on my.Books'],
      cap: `The browser opens capire's URL <code>/browse/Books?$select=ID,title,genre</code>${anon ? ' without logging in. <code>CatalogService.Books</code> has no <code>@requires</code>, and in development unrestricted services aren\'t authenticated' : ''}.`,
      simple: `The browser asks for the books with their genres${anon ? ', without logging in. Reading books is open to everyone' : ''}.` });
    S.push({ at: 'generic', token: { title: 'req', meta: "'READ'", pill: 'READ', lines: [['event', "'READ'"], ['target', 'Books']] }, ghosts: g, dim: ['order', 'check'], notes: { generic: 'Serves READ for you', order: 'Not for READ', check: 'Not for READ' }, tables: T(), file: 'srv', code: ['genre.name as genre,'],
      cap: 'No custom code reads books: the generic provider parses the OData request and translates it into a query, where <code>genre</code> is the denormalized <code>genre.name</code>.', simple: 'CAP\'s built-in helper handles the read.' });
    S.push({ at: 'db', token: { title: 'query', meta: 'to db', pill: 'SELECT', lines: ['SELECT ID, title, genre.name', `FROM ${BOOKS_T}`] }, ghosts: g, active: ['generic'], tables: T({ hi: rows.map((b) => b.ID) }), file: 'srv', code: [],
      cap: 'The query runs on the primary database. All five rows match.', simple: 'The database finds all five books.' });
    S.push({ at: 'db:back', token: { title: 'results', meta: '5 rows', pill: '5 rows', lines: out }, ghosts: g, active: ['generic'], tables: T(), file: 'srv', code: [],
      cap: 'Five books come back, each with its genre.', simple: 'The five books come back.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: out }, ghosts: g, dim: ['order', 'check'], tables: T(), file: 'srv', code: [],
      cap: 'The browser gets the books as an OData response.', simple: 'The browser gets the books.' });
    return { steps: S, outcome: '200 OK: 5 books' };
  }
  const { book: id } = body;
  const has = 'quantity' in body;
  const q = has ? body.quantity : 1;
  const req = { title: 'HTTP request', meta: 'POST', pill: 'POST submitOrder', lines: ['/browse/submitOrder', anon ? '(no Authorization)' : 'Authorization: bob', `{ "book": ${id}${has ? `, "quantity": ${q}` : ''} }`], em: [2] };
  const g = { user: { ...req, title: 'Sent', em: [] } };
  S.push({ at: 'user', token: req, tables: T(), file: 'http', code: ['POST http://localhost:4004/browse/submitOrder', ...(anon ? [] : ['Authorization: Basic bob:']), '"book"'],
    cap: `The REST client sends <code>submitOrder</code>${anon ? ' without an <code>Authorization</code> header' : ' as the mock user <code>bob</code>'}: book ${id}${has ? `, quantity ${q}` : ', no quantity'}.${anon ? '' : ' The action requires an authenticated user, which bob is.'}`,
    simple: `${anon ? 'Someone who isn\'t logged in' : 'Bob'} orders ${q} ${q === 1 ? 'copy' : 'copies'} of book ${id}.` });
  if (anon) {
    S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'anonymous', lines: [['event', "'submitOrder'"], ['user', 'anonymous']] }, ghosts: g, dim: ['generic', 'order', 'check'], notes: { order: 'Not run' }, tables: T(), file: 'action', code: ["@requires: 'authenticated-user'"],
      cap: 'The action is annotated <code>@requires: \'authenticated-user\'</code>. The anonymous user is rejected due to missing authentication, before your handler runs.',
      simple: 'Only logged-in users may order, so the request is stopped before the order helper sees it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized'] }, ghosts: g, dim: ['generic', 'order', 'check'], tables: T(), file: 'action', code: ["@requires: 'authenticated-user'"],
      cap: 'The client gets <code>401</code>. The table is unchanged.', simple: 'The answer is "not logged in". Nothing changed.' });
    return { steps: S, outcome: '401 Unauthorized' };
  }
  S.push({ at: 'order', token: { title: 'req', meta: "'submitOrder'", pill: 'submitOrder', lines: [['event', "'submitOrder'"], ['data', `{book: ${id}${has ? `, quantity: ${q}` : ''}}`]], em: [1] }, ghosts: g, dim: ['generic'], notes: { generic: 'Not for actions', order: 'Your handler runs' }, tables: T(), file: 'impl', code: ["this.on ('submitOrder'", 'let { book:id, quantity=1 } = req.data'],
    cap: `Custom actions can't be handled by generic providers, so your <code>on</code> handler runs and reads <code>book</code> as <code>id</code>${has ? ', and <code>quantity</code>' : '. No quantity was sent, so <code>quantity=1</code> applies'}.`, simple: `Your order helper gets the book number${has ? ' and how many' : ' and counts one copy, as no number was sent'}.` });
  const found = rows.find((b) => b.ID === id);
  const sql = { title: 'UPDATE', meta: 'to db', pill: 'UPDATE', lines: [`UPDATE ${BOOKS_T}`, `SET stock = stock - ${q}`, `WHERE ID = ${id}`, `AND stock >= ${q}`], em: [3] };
  const ran = { ...g, db: { ...sql, title: 'Ran', em: [] } };
  const upd = ['let { affected } = await UPDATE.entity (Books,id)', '.with `stock = stock - ${quantity}`', '.where `stock >= ${quantity}`'];
  if (found && found.stock >= q) {
    const after = rows.map((b) => (b.ID === id ? { ...b, stock: b.stock - q } : b));
    S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: { db: { rows: after, cells: { [id]: ['stock'] }, old: { [id]: { stock: found.stock } } } }, file: 'impl', code: upd,
      cap: `The update only applies where the stock suffices. Book ${id} has ${found.stock}, at least ${q}, so its <code>stock</code> goes from ${found.stock} to ${found.stock - q}.`, simple: `There are ${found.stock} copies, enough for ${q}, so the count goes down to ${found.stock - q}.` });
    S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 1', lines: ['1'] }, ghosts: ran, active: ['order'], tables: { db: { rows: after } }, file: 'impl', code: ['if (affected) return'],
      cap: 'One row was affected, so the handler returns: "done, the update was successful".', simple: 'One row changed, so the helper is done.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'success', pill: 'success', lines: ['no error'] }, ghosts: ran, dim: ['check'], notes: { check: 'Not needed' }, tables: { db: { rows: after } }, file: 'impl', code: [],
      cap: 'The order went through. Send it again and the stock keeps going down, until it is depleted.', simple: 'The order went through.' });
    return { steps: S, outcome: `OK: book ${id} stock ${found.stock} → ${found.stock - q}` };
  }
  S.push({ at: 'db', token: sql, ghosts: g, active: ['order'], tables: T(found ? { hi: [id] } : {}), file: 'impl', code: upd,
    cap: found ? `Book ${id} has only ${found.stock}, less than ${q}. The <code>where</code> clause matches no row, so nothing changes.` : `There is no book ${id} in the table, so the <code>UPDATE</code> matches no row and nothing changes.`,
    simple: found ? `There are only ${found.stock} copies, not enough for ${q}, so nothing changes.` : `There is no book ${id}, so nothing changes.` });
  S.push({ at: 'db:back', token: { title: 'affected', meta: 'rows', pill: 'affected 0', lines: ['0'] }, ghosts: ran, active: ['order'], tables: T(), file: 'impl', code: ['if (affected) return'],
    cap: 'No row was affected, so the handler goes on to check why.', simple: 'No row changed, so the helper looks into why.' });
  S.push({ at: 'check', token: { title: 'SELECT.one', meta: 'stock', pill: 'exists?', lines: ['SELECT.one`stock`', `  .from(Books,${id})`, found ? `→ { stock: ${found.stock} }` : '→ undefined'], em: [2] }, ghosts: ran, active: ['order'], tables: T(found ? { hi: [id] } : {}), file: 'impl', code: ['let exists = await SELECT.one`stock`.from(Books,id)'],
    cap: found ? `It reads the book's <code>stock</code>: book ${id} exists, with ${found.stock}.` : `It reads the book's <code>stock</code>, but there is no book ${id}, so nothing comes back.`,
    simple: found ? `The book is there, with ${found.stock} copies.` : `There is no book ${id} at all.` });
  if (!found) {
    S.push({ at: 'user:back', token: { title: 'Error response', meta: '404', pill: '404', lines: [`Book #${id}`, "doesn't exist"] }, ghosts: ran, active: ['check'], tables: T(), file: 'impl', code: ['if (!exists) req.error (404'],
      cap: `<code>req.error (404, …)</code> sends status 404 with the message <code>Book #${id} doesn't exist</code>.`, simple: `The answer is error 404: there is no book ${id}.` });
    return { steps: S, outcome: `404: Book #${id} doesn't exist` };
  }
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '409', pill: '409', lines: [`${q} exceeds stock`, `for book #${id}`] }, ghosts: ran, active: ['check'], tables: T(), file: 'impl', code: ['else req.error (409'],
    cap: `<code>req.error (409, …)</code> sends status 409 with the message <code>${q} exceeds stock for book #${id}</code>. The table is unchanged.`,
    simple: `The answer is error 409: ${q} is more than there are of book ${id}.` });
  return { steps: S, outcome: `409: ${q} exceeds stock for book #${id}` };
}

function reqSteps(k) {
  if (k === 'read') return runRequest({ request: 'read' }).steps;
  return runRequest({ body: { book: 201, quantity: k === 'order' ? 3 : 20 } }).steps;
}

/* =================== Tap for details, simple words, the lab, the quiz =================== */

const GS = 'https://cap.cloud.sap/docs/get-started/';
const BS = 'https://cap.cloud.sap/docs/get-started/bookshop';
// add an info card to each actor, station and table by id
function withInfo(actors, info) {
  return actors.map((a) => ({
    ...a,
    ...(info[a.id] ? { info: info[a.id] } : {}),
    ...(a.stations ? { stations: a.stations.map((st) => (info[st.id] ? { ...st, info: info[st.id] } : st)) } : {}),
    ...(a.table ? { table: { ...a.table, ...(info[`${a.id}:table`] ? { info: info[`${a.id}:table`] } : {}) } } : {}),
  }));
}

const WATCH_INFO = {
  dev: { what: 'Your terminal, where <code>cds watch</code> keeps running while you add files to the project.',
    like: 'A cook who watches the counter: each time you put down a new ingredient, they start cooking again with it.',
    capire: 'We can run <code>cds watch</code> to start a server', href: `${GS}#cds-watch` },
  cds: { what: 'The CAP server started by <code>cds watch</code>. It restarts when files change, deploys the model to a database and serves the services it finds.',
    like: 'A shop that rebuilds its shelves and opens its doors again each time a new delivery arrives.', href: `${GS}#cds-watch` },
  load: { what: 'The project\'s model files are read and compiled into one model: the entities of <code>db/schema.cds</code>, and later the services in <code>srv/</code>.',
    like: 'Reading the recipe book before cooking.', capire: 'We capture the core concepts of our domain in domain models, which are essentially entity-relationship models, focused on the relevant data entities of your domain.', href: `${BS}#domain-models` },
  deploy: { what: 'The model is deployed to an in-memory database: each entity becomes a table, and CSV files in <code>db/data</code> fill them.',
    like: 'Building the shelves and putting the first books on them.', capire: 'Essentially it acts as a mock stand-in for the target databases we\'ll use in production, that is, SAP HANA.', href: `${BS}#databases` },
  serve: { what: 'Each service definition is served: generic providers are constructed and mounted to HTTP endpoints. Without service definitions there is nothing to serve.',
    like: 'Opening the shop counter once there is something to sell.', capire: 'Simple service definitions in CDS are all we need to serve full-fledged OData services.', href: `${BS}#served-out-of-the-box` },
  db: { what: 'An SQLite database that lives only in memory. It is deployed fresh at each restart, so it always matches your model.',
    like: 'A whiteboard: quick to write on, and wiped clean each time you start again.', capire: 'SQLite isn\'t meant for productive use, but rather for development only.', href: `${BS}#databases` },
  'db:table': { what: 'The table for the <code>Books</code> entity, four of its columns. Its name is the entity\'s full name with dots turned into underscores.',
    like: 'A shelf labelled with the book entity\'s full name.', capire: 'Do so by placing a few CSV files in <em>db/data</em> like this:',
    code: 'ID  , title             , author_ID , genre_ID , stock\n201 , Wuthering Heights ,       101 ,       11 ,    12', href: `${BS}#add-initial-data` },
};

const REQ_INFO = {
  user: { what: 'Whoever sends requests: the browser for a read, or a REST client for the <code>submitOrder</code> action, sent as the mock user <code>bob</code>.',
    like: 'A customer at the shop counter with an order slip.', href: `${BS}#custom-actions` },
  srv: { what: 'The service from <code>srv/cat-service.cds</code>, extended with the action <code>submitOrder</code>. Generic providers serve its entity; <code>srv/cat-service.js</code> adds the action handler.',
    like: 'A shop where most orders are handled by the standard staff, plus one special helper you hired.', href: `${BS}#custom-logic` },
  generic: { what: 'CAP\'s built-in provider. It reads the books for you, so there is no code of yours for a READ.',
    like: 'Staff who already know the standard jobs, so you only explain the unusual ones.', capire: 'While the generic providers serve most CRUD requests out of the box, you can add content to deal with the specific domain logic of your application', href: `${BS}#custom-logic` },
  order: { what: 'Your <code>on</code> handler for <code>submitOrder</code>, first part: one <code>UPDATE</code> lowers the stock only where enough is left. If a row was affected, it is done.',
    like: 'A helper who takes books off the shelf only if there are enough.',
    capire: 'While you <strong><em>can</em></strong> add custom handlers for standard CRUD events, you <strong><em>have to</em></strong> do so for custom actions defined in your service definitions, as they cannot be handled by generic providers.',
    code: "let { book:id, quantity=1 } = req.data\nlet { affected } = await UPDATE.entity (Books,id)\n  .with `stock = stock - ${quantity}`\n  .where `stock >= ${quantity}`\nif (affected) return //> done, the update was successful", href: `${BS}#custom-actions` },
  check: { what: 'The same handler, second part: when no row was affected, it reads the book to find out why, and answers 404 if the book doesn\'t exist, or 409 if the stock doesn\'t suffice.',
    like: 'When the shelf is empty, the helper checks the catalogue: unknown book, or just sold out?',
    code: "let exists = await SELECT.one`stock`.from(Books,id)\nif (!exists) req.error (404, `Book #${id} doesn't exist`)\nelse req.error (409, `${quantity} exceeds stock for book #${id}`, { id, quantity, ...exists })", href: `${BS}#custom-actions` },
  db: { what: 'The in-memory SQLite database that <code>cds watch</code> deployed, with the rows from the CSV files.',
    like: 'The storeroom behind the shop.', capire: 'SQLite isn\'t meant for productive use, but rather for development only.', href: `${BS}#databases` },
  'db:table': { what: 'The Books table, three of its columns. <code>submitOrder</code> changes the <code>stock</code> column.',
    like: 'A shelf of index cards, one per book, with a count of copies on each.', href: `${BS}#add-initial-data` },
};

const WATCH_SIMPLE = {
  schema: [
    'You save a file that describes books, authors and genres. cds watch notices.',
    'cds watch reads the new file.',
    'It makes a small database in the computer\'s memory, just for trying things out.',
    'Each kind of thing becomes an empty table.',
    'The terminal says it worked. Nothing is open to visitors yet, because there are no services.',
  ],
  data: [
    'You add files with the first rows of data, one file per table.',
    'cds watch starts again and finds the data files.',
    'It builds the tables again and fills each one from its file.',
    'The five books land in the Books table.',
    'The terminal lists each file it used.',
  ],
  srv: [
    'You add two services: one for admins and one for browsing books.',
    'cds watch reads them with the rest of the model.',
    'The database is built and filled as before. Services don\'t add tables.',
    'The Books table is ready with its five books.',
    'Now both services are open for requests.',
    'The terminal shows where each service can be reached.',
  ],
};
const REQ_SIMPLE = {
  read: [
    'The browser asks for the list of books with their genres.',
    'No code of yours is needed: CAP\'s built-in helper handles a read.',
    'The database finds all five books.',
    'The five books come back.',
    'The browser gets the books.',
  ],
  order: [
    'Bob orders 3 copies of book 201.',
    'Your order helper gets the book number and how many.',
    'There are 12 copies, enough for 3, so the count goes down to 9.',
    'One row changed, so the helper is done.',
    'The order went through.',
  ],
  fail: [
    'Bob orders 20 copies of book 201.',
    'Your order helper gets the book number and how many.',
    'There are only 12 copies, so nothing changes.',
    'No row changed, so the helper looks into why.',
    'The book is there, with 12 copies.',
    'Bob gets error 409. The table is unchanged.',
  ],
};

/* ----- lab: send your own request ----- */
function httpFor(v) {
  if (v.request === 'read') return '### CatalogService.read Books\nGET http://localhost:4004/browse/Books?$select=ID,title,genre';
  return `### CatalogService.submitOrder()\nPOST http://localhost:4004/browse/submitOrder\nContent-Type: application/json\n${v.user === 'bob' ? 'Authorization: Basic bob:\n' : ''}\n${String(v.body).trim()}`;
}

function simulateReq(v) {
  if (v.request === 'read') {
    if (String(v.body).trim()) throw new LabError('A GET request has no body here. Clear the body, or pick submitOrder.');
    return { ...runRequest({ request: 'read', user: v.user }), http: httpFor(v) };
  }
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('Send one JSON object, like { "book": 201, "quantity": 3 }.');
  const extra = Object.keys(body).filter((x) => !['book', 'quantity'].includes(x));
  if (extra.length) throw new LabError(`submitOrder only has the parameters book and quantity, not ${extra.join(', ')}.`);
  if (!Number.isInteger(body.book)) throw new LabError('Give book as a whole number, like 201.');
  if ('quantity' in body && (!Number.isInteger(body.quantity) || body.quantity < 1)) throw new LabError('Give quantity as a whole number of 1 or more, or leave it out. capire\'s handler doesn\'t check other values, so they aren\'t modelled here.');
  return { ...runRequest({ user: v.user, body }), http: httpFor(v) };
}

const REQ_DEFAULTS = { request: 'order', body: '{ "book": 201, "quantity": 3 }', user: 'bob' };
const REQ_PRESETS = [
  { label: 'Order 3 of book 201', values: {}, expect: 'OK: book 201 stock 12 → 9', note: '12 is at least 3, so the update affects one row.' },
  { label: 'Order 20 of book 201', values: { body: '{ "book": 201, "quantity": 20 }' }, expect: '409: 20 exceeds stock for book #201', note: 'No row is affected; the book exists, so the handler answers 409.' },
  { label: 'Order exactly 12', values: { body: '{ "book": 201, "quantity": 12 }' }, expect: 'OK: book 201 stock 12 → 0', note: 'The condition is <code>stock &gt;= quantity</code>, so ordering all 12 still works.' },
  { label: 'Order a book that isn\'t there', values: { body: '{ "book": 999, "quantity": 1 }' }, expect: '404: Book #999 doesn\'t exist', note: '<code>SELECT.one</code> finds no book, so the handler answers 404.' },
  { label: 'Leave quantity out', values: { body: '{ "book": 201 }' }, expect: 'OK: book 201 stock 12 → 11', note: '<code>quantity=1</code> is the default in the handler.' },
  { label: 'Order without logging in', values: { user: 'nobody' }, expect: '401 Unauthorized', note: '<code>@requires: \'authenticated-user\'</code> rejects the anonymous user before the handler runs.' },
  { label: 'Read without logging in', values: { request: 'read', body: '', user: 'nobody' }, expect: '200 OK: 5 books', note: '<code>CatalogService.Books</code> has no <code>@requires</code>, so reading works without logging in.' },
];

export function mountNutshell() {
  const watch = document.getElementById('ns-watch');
  if (watch) {
    mountFlowStage(watch, {
      flow: '#ns-watch-flow', choices: '#ns-watch-choices', code: '#ns-watch-code', codeLabel: 'Project files',
      files: [
        { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: SCHEMA },
        { id: 'csv', label: 'db/data', lang: 'sql', code: CSV },
        { id: 'srv', label: 'srv', lang: 'cds', code: SERVICES },
        { id: 'term', label: 'terminal', lang: 'text', code: TERM },
      ],
      actors: () => withInfo(WATCH_ACTORS, WATCH_INFO), steps: watchSteps, keys: ['schema', 'data', 'srv'], start: 'schema', simple: WATCH_SIMPLE,
      skins: { dev: { icon: TERMINAL } }, label: 'Files you add, travelling through cds watch into the in-memory database', name: 'cds watch',
    });
  }
  const req = document.getElementById('ns-req');
  if (req) {
    const actors = withInfo(REQ_ACTORS, REQ_INFO);
    mountFlowStage(req, {
      flow: '#ns-req-flow', choices: '#ns-req-choices', code: '#ns-req-code', codeLabel: 'Service, handler and request',
      files: [
        { id: 'impl', label: 'srv/cat-service.js', lang: 'js', code: IMPL, caption: 'capire shows the submitOrder handler; the class around it is written like capire\'s srv/admin-service.js.' },
        { id: 'http', label: 'test/requests.http', lang: 'http', code: HTTP },
        { id: 'srv', label: 'srv/cat-service.cds', lang: 'cds', code: SERVICES.split('\n\n-- srv/cat-service.cds\n')[1] },
        { id: 'action', label: 'action', lang: 'cds', code: ACTION },
      ],
      actors: () => actors, steps: reqSteps, keys: ['read', 'order', 'fail'], start: 'read', scroll: true, simple: REQ_SIMPLE,
      label: 'A request through CatalogService to the Books table and back', name: 'Request flow',
      lab: {
        summary: 'Change the request, the payload and the user',
        intro: 'Pick a request, edit its JSON body and choose who sends it, then run it. The flow and the request follow what you set.',
        fields: [
          { id: 'request', label: 'Request', type: 'select', options: [['order', 'POST submitOrder'], ['read', 'GET /browse/Books']] },
          { id: 'user', label: 'Sent by', type: 'select', options: [['bob', 'bob, logged in'], ['nobody', 'nobody, not logged in']] },
          { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 3, wide: true, hint: 'For submitOrder: book (201, 207, 251, 252, 271 exist) and, optionally, quantity.' },
        ],
        defaults: REQ_DEFAULTS, presets: REQ_PRESETS, run: simulateReq,
        challenges: [
          { id: 'ns-409', title: 'Ask for more than there is',
            task: 'Order book 252 so that the handler answers 409.',
            start: {}, check: (v, r) => (/^409: .* book #252$/.test(r.outcome) ? true : 'Not a 409 for book 252 yet.'),
            hint: 'Book 252 has 555 copies.',
            solution: { body: '{ "book": 252, "quantity": 556 }' },
            done: 'The <code>UPDATE</code> applies only <code>where stock &gt;= quantity</code>. With no row affected, the handler finds the book and calls <code>req.error (409, …)</code>.' },
          { id: 'ns-one-copy', title: 'One copy, without saying so',
            task: 'Order a single copy of book 271 without putting <code>quantity</code> in the body.',
            start: {}, outcome: 'OK: book 271 stock 22 → 21',
            check: (v) => (String(v.body).includes('quantity') ? 'Leave quantity out of the body.' : true),
            hint: 'Look at how the handler reads req.data.',
            solution: { body: '{ "book": 271 }' },
            done: '<code>let { book:id, quantity=1 } = req.data</code> gives <code>quantity</code> the default 1 when the request has none.' },
          { id: 'ns-401', title: 'Locked out',
            task: 'Send the same order so that it never reaches your handler.',
            start: {}, outcome: '401 Unauthorized',
            hint: 'submitOrder has @requires: \'authenticated-user\'.',
            solution: { user: 'nobody' },
            done: 'The anonymous user "has been rejected due to missing authentication": the action requires an authenticated user, so the handler doesn\'t run.' },
        ],
        onLab: (r, v, code) => { code.setCode('http', r.http); },
        onReset: (code) => { code.setCode('http', HTTP); },
      },
    });
  }
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You save <code>db/schema.cds</code> but no service definitions yet. What does <code>cds watch</code> do?', options: ['Deploys the tables, serves nothing', 'Serves the entities directly', 'Waits until a service exists'], answer: 0,
      why: 'capire\'s log after adding the schema shows <code>successfully deployed to in-memory database.</code>, and <code>cds watch</code> says "No service definitions found in loaded models."' },
    { q: 'Which database does <code>cds watch</code> deploy to by default?', options: ['A db.sqlite file', 'SQLite in memory', 'SAP HANA'], answer: 1,
      why: 'capire\'s log: <code>connect to db &gt; sqlite { url: \':memory:\' }</code>. SQLite acts as a mock stand-in for the target database, SAP HANA.' },
    { q: 'Which command adds a first, tiny service definition to a new project?', options: ['<code>cds add tiny-sample</code>', '<code>cds init --sample</code>', '<code>cds watch --sample</code>'], answer: 0,
      why: 'capire\'s Getting Started runs <code>cds add tiny-sample</code> in a secondary terminal, which adds <code>srv/cat-service.cds</code>.' },
    { q: 'Book 201 has 12 in stock. <code>submitOrder</code> asks for 20. What happens?', options: ['Stock goes to -8', 'No row changes, the client gets 409', 'Stock goes to 0'], answer: 1,
      why: 'The <code>UPDATE</code> only matches where <code>stock &gt;= quantity</code>, so no row is affected. The book exists, so the handler calls <code>req.error (409, …)</code>.' },
  ], { href: GS });
}
