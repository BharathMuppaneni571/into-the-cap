// Scene: CAP Service Composition as an actor flow. A sample project imports @capire/bookshop
// (and @capire/common) with npm, refers to them with using from, may extend Books, and may
// require remote services (ReviewsService, OrdersService). cds watch loads what is reachable,
// deploys the initial data and serves or mocks the services; the console shows capire's log lines.
// Source: guides/integration/reuse-and-compose (Importing Reuse Packages, Reuse & Extend Models,
// Service Integration, Running with Mocked Remote Services, Binding Required Services).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const RC = 'https://cap.cloud.sap/docs/guides/integration/reuse-and-compose';
const BOOKS_ELEMENTS = ['ID', 'title', 'descr', 'author', 'genre', 'stock', 'price', 'currency'];

// log lines, verbatim from capire
const L = {
  db: "[cds] - connect to db > sqlite { database: ':memory:' }",
  common: [' > filling sap.common.Currencies from common/data/sap.common-Currencies.csv', ' > filling sap.common.Currencies_texts from common/data/sap.common-Currencies_texts.csv'],
  bookshop: [' > filling sap.capire.bookshop.Authors from bookshop/db/data/sap.capire.bookshop-Authors.csv', ' > filling sap.capire.bookshop.Books from bookshop/db/data/sap.capire.bookshop-Books.csv',
    ' > filling sap.capire.bookshop.Books_texts from bookshop/db/data/sap.capire.bookshop-Books_texts.csv', ' > filling sap.capire.bookshop.Genres from bookshop/db/data/sap.capire.bookshop-Genres.csv'],
  deployed: '/> successfully deployed to sqlite in-memory db',
  bindings: "[cds] - using bindings from: { registry: '~/.cds-services.json' }",
  admin: "[cds] - serving AdminService { at: '/admin', impl: 'bookshop/srv/admin-service.js' }",
  catalog: "[cds] - serving CatalogService { at: '/browse', impl: 'bookshop/srv/cat-service.js' }",
  orders: "[cds] - mocking OrdersService { at: '/orders', impl: 'orders/srv/orders-service.js' }",
  reviews: "[cds] - mocking ReviewsService { at: '/reviews', impl: 'reviews/srv/reviews-service.js' }",
};

function modelFor(v, ext) {
  const lines = [v.entry === 'all' ? "using from '@capire/bookshop';" : "using { CatalogService } from '@capire/bookshop/srv/cat-service';"];
  if (v.common) lines.push("using from '@capire/common';");
  if (ext.length) {
    lines.push('', "using { sap.capire.bookshop.Books } from '@capire/bookshop';", 'extend Books with {', ...ext.map((e) => `  ${e.name} : ${e.type};`), '}');
  }
  return lines.join('\n');
}
function pkgFor(v) {
  const deps = ['"@capire/bookshop": "^1.0.0"'];
  if (v.common) deps.push('"@capire/common": "^1.0.0"');
  const req = v.requires === 'none' ? '' : `,
  "cds": {
    "requires": {
      "ReviewsService": {
        "kind": "odata", "model": "@capire/reviews"
      },
      "OrdersService": {
        "kind": "odata", "model": "@capire/orders"
      },
    }
  }`;
  return `{
  "name": "sample", "version": "1.0.0",
  "dependencies": {
    ${deps.join(',\n    ')},
    ...
  }${req}
}`;
}

const ACTORS = [
  { id: 'dev', kind: 'user', title: 'Developer', sub: 'terminal', outCaption: 'Runs', inCaption: 'Server ready', grow: 0.8, min: 150,
    info: { what: 'You, in the sample project, after <code>npm add @capire/bookshop @capire/common</code>. Then you start the app with <code>cds watch</code>.',
      like: 'A cook who bought ready-made ingredients and now decides which go into the dish.',
      capire: 'CAP promotes reuse and composition by importing content from reuse packages. Reused content, shared and imported that way, can comprise models, code, initial data, and i18n bundles.', href: `${RC}#introduction-and-overview` } },
  { id: 'load', kind: 'service', title: 'cds.load', sub: 'your model + node_modules', grow: 1.3,
    info: { what: 'The model loader. It starts at your own <code>.cds</code> files and follows every <code>using</code> into the packages in <code>node_modules</code>.',
      like: 'Reading a recipe and fetching only the ingredients it names.',
      capire: 'The <code>cds</code> compiler finds the imported content in <code>node_modules</code> when processing imports with absolute targets as shown previously.', href: `${RC}#via-using-from-directives` },
    stations: [
      { id: 'using', title: 'using from', code: "'@capire/bookshop'", does: 'Loads what your model refers to',
        info: { what: 'Your <code>using from</code> directives decide which imported definitions are part of your app. <code>@capire/bookshop</code> alone means its <code>index.cds</code>, which pulls in everything.',
          like: 'Ticking items on a delivery list: only ticked items arrive.',
          capire: 'Everything that you are referring to from your own models is served. Everything outside of your models is ignored.',
          code: "using from '@capire/bookshop';\nusing { CatalogService } from '@capire/bookshop/srv/cat-service';", href: `${RC}#reuse-models` } },
      { id: 'extend', title: 'extend', code: 'Books', does: 'Adds your elements to imported ones',
        info: { what: 'You can use imported definitions like your own: add associations to them, build views on them, and extend them with elements or annotations.',
          like: 'Adding your own spice to a ready-made sauce.',
          capire: 'You can even extend imported definitions, for example, add elements to imported entities, or add/override annotations, without limitations.',
          code: 'extend Books with {\n  rating  : type of reviews.AverageRatings:rating; // average rating\n  numberOfReviews : Integer @title : \'{i18n>NumberOfReviews}\';\n}', href: `${RC}#extending-imported-definitions` } },
    ] },
  { id: 'srv', kind: 'service', title: 'cds watch', sub: 'server', grow: 1.3,
    info: { what: 'The server <code>cds watch</code> starts: it deploys the reachable entities with their initial data to an in-memory database, then serves the reachable services.', like: 'The kitchen that cooks what\'s on the recipe.' },
    stations: [
      { id: 'deploy', title: 'deploy', code: 'initial data', does: 'Fills tables from the packages\' CSV files',
        info: { what: 'Imported packages bring initial data. It is deployed for every entity your model reaches.',
          like: 'Unpacking the ingredients that came with the kit.',
          capire: 'By default, when importing reuse packages, all imported content becomes an integral part of your project, it literally becomes <strong>embedded</strong> in your project.', href: `${RC}#embedding-vs-integration` } },
      { id: 'serve', title: 'serve', code: 'reachable services', does: 'Serves, mocks or connects services',
        info: { what: 'Each reachable service is served, with its implementation from the package. Required remote services are mocked when run locally, unless a binding tells the app where the real one runs.',
          like: 'Opening the counters the recipe needs, with stand-ins for the ones run by other shops.',
          capire: '<code>OrdersService</code> and <code>ReviewsService</code> are mocked, that is, served in the same process, in the same way as the local services.', href: `${RC}#mocking-required-services` } },
    ] },
  { id: 'db', kind: 'db', title: 'Console', sub: 'cds watch output', grow: 2.1, min: 300, inCaption: 'Lines in', outCaption: '',
    info: { what: 'The log <code>cds watch</code> writes while it starts. capire reads it to show what was embedded and served.', like: 'The kitchen\'s order slip: what was actually cooked.' },
    table: { name: 'log', key: 'n', columns: ['output'], rows: [],
      info: { what: 'Each line printed, in order.', like: 'Lines on the order slip.' } } },
];

/* ---------- the simulation ---------- */

function parseExt(text) {
  const out = [];
  String(text ?? '').split('\n').map((x) => x.trim()).filter(Boolean).forEach((ln) => {
    const m = ln.match(/^([A-Za-z_]\w*)\s*:\s*([A-Za-z_][\w.]*(?:\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?)\s*;?$/);
    if (!m) throw new LabError(`Write one element per line, like "numberOfReviews : Integer;". Couldn't read: ${ln}`);
    if (BOOKS_ELEMENTS.includes(m[1]) || out.some((e) => e.name === m[1])) throw new LabError(`Books already has an element ${m[1]}. Adding it again isn't modelled here; pick a new name.`);
    out.push({ name: m[1], type: m[2].replace(/\s+/g, '') });
  });
  if (out.length > 4) throw new LabError('Add at most four elements, so they fit the picture.');
  return out;
}

function simulate(v) {
  if (!['all', 'catalog'].includes(v.entry) || !['none', 'mocked', 'bound'].includes(v.requires)) throw new LabError('Pick one of the options offered.');
  const ext = parseExt(v.ext);
  const code = { model: modelFor(v, ext), pkg: pkgFor(v) };
  const S = [];
  const lines = [];
  const T = (fresh = []) => ({ db: { rows: lines.map((output, i) => ({ n: i + 1, output })), fresh } });
  const add = (ls) => { const a = lines.length; lines.push(...ls); return ls.map((_, i) => a + i + 1); };
  const served = v.entry === 'all' ? ['AdminService', 'CatalogService'] : ['CatalogService'];
  const out = (outcome, summary) => ({ steps: S, outcome, summary, code, entry: v.entry });
  const g0 = { dev: { title: 'Ran', meta: 'terminal', lines: ['cds watch'] } };

  S.push({ at: 'dev', token: { title: 'cds watch', meta: 'sample/', pill: 'cds watch', lines: ['npm add @capire/bookshop' + (v.common ? ' @capire/common' : ''), 'cds watch'] }, tables: T(), file: 'pkg', code: ['"@capire/bookshop"'],
    cap: `The packages are installed into <code>node_modules</code> and added as dependencies${v.requires !== 'none' ? '; <code>cds.requires</code> also lists <code>ReviewsService</code> and <code>OrdersService</code>' : ''}. By default, all imported content becomes embedded in your project. You start the app with <code>cds watch</code>.`,
    simple: 'You bought ready-made parts and start your app.' });

  const loaded = v.entry === 'all' ? ['bookshop/index.cds', '  db/schema', '  srv/cat-service', '  srv/admin-service'] : ['bookshop/srv/cat-service', '  (and the db/schema it uses)'];
  S.push({ at: 'using', token: { title: 'Loaded', meta: 'reachable', pill: 'using', lines: [...loaded, ...(v.common ? ['common/index.cds'] : [])] }, ghosts: g0,
    notes: { using: v.entry === 'all' ? 'Everything via index.cds' : 'Only CatalogService' }, tables: T(), file: 'model', code: [v.entry === 'all' ? "using from '@capire/bookshop'" : 'using { CatalogService }', ...(v.common ? ["using from '@capire/common'"] : [])],
    cap: v.entry === 'all'
      ? 'Your model says <code>using from \'@capire/bookshop\'</code>. The package provides <code>index.cds</code> as its public entry point, which imports and therefore activates everything: the domain model and both services.'
      : 'Your model refers only to <code>CatalogService</code> from <code>@capire/bookshop/srv/cat-service</code>. AdminService is still in <code>node_modules</code>, but nothing refers to it, so it is ignored.',
    simple: v.entry === 'all' ? 'Your app says "use all of the bookshop", so everything is loaded.' : 'Your app only asks for the catalog, so only that part is loaded.' });

  if (ext.length) {
    S.push({ at: 'extend', token: { title: 'Books', meta: 'extended', pill: 'extend', lines: [BOOKS_ELEMENTS.join(', '), ...ext.map((e) => `+ ${e.name} : ${e.type}`)], em: ext.map((_, i) => i + 1) }, ghosts: g0,
      notes: { extend: `+${ext.length} element${ext.length > 1 ? 's' : ''}` }, tables: T(), file: 'model', code: ['extend Books with', ...ext.map((e) => `${e.name} :`)],
      cap: `<code>extend Books</code> adds ${ext.map((e) => `<code>${e.name}</code>`).join(', ')} to the imported entity, as if bookshop had defined ${ext.length > 1 ? 'them' : 'it'}. You can freely use all definitions from the imported models in the same way as you use definitions from your own models.`,
      simple: 'You add your own fields to the bookshop\'s Books.' });
  } else {
    S.push({ at: 'extend', token: { title: 'Books', meta: 'as imported', pill: 'model', lines: [BOOKS_ELEMENTS.join(', ')] }, ghosts: g0,
      dim: ['extend'], notes: { extend: 'Nothing extended' }, tables: T(), file: 'model', code: [],
      cap: 'Your model doesn\'t extend anything, so Books stays as imported. (Simplified: the element list shows the main bookshop elements.)',
      simple: 'You use the bookshop\'s Books as it is.' });
  }

  const f1 = add([L.db, ...(v.common ? L.common : []), ...L.bookshop, L.deployed]);
  S.push({ at: 'deploy', token: { title: 'Initial data', meta: 'from packages', pill: 'deploy', lines: [...(v.common ? ['common/data/*.csv'] : []), 'bookshop/db/data/*.csv'] }, ghosts: g0,
    notes: { deploy: `${f1.length - 2} tables filled` }, tables: T(f1), file: 'model', code: [],
    cap: `The reachable entities are deployed to the in-memory database, filled from the CSV files that came with the packages${v.common ? ': Currencies from <code>@capire/common</code>, Authors, Books and Genres from <code>@capire/bookshop</code>' : ''}.${ext.length ? ' The extended Books table has your new columns too.' : ''}`,
    simple: 'The ready-made sample data is loaded into the database.' });

  const sl = [...(v.requires === 'bound' ? [L.bindings] : []), ...(v.entry === 'all' ? [L.admin] : []), L.catalog, ...(v.requires === 'mocked' ? [L.orders, L.reviews] : [])];
  const f2 = add(sl);
  const serveCap = `${served.join(' and ')} ${served.length > 1 ? 'are' : 'is'} served from the package, with its implementation from <code>bookshop/srv</code>.`
    + (v.requires === 'mocked' ? ' The required <code>OrdersService</code> and <code>ReviewsService</code> are mocked, that is, served in the same process, in the same way as the local services. As all services share the same database, requests can even join or expand across Books and Reviews.'
      : v.requires === 'bound' ? ' The reviews and orders servers were started separately with <code>cds watch</code>. Each server wrote its provided services to <code>~/.cds-services.json</code>; this app fetches the entries for its required services from there and fills in their <code>credentials</code>, so they talk to each other out of the box.' : '');
  S.push({ at: 'serve', token: { title: 'Services', meta: v.requires === 'mocked' ? 'served and mocked' : 'served', pill: 'serve', lines: [...served.map((s) => `serving ${s}`), ...(v.requires === 'mocked' ? ['mocking OrdersService', 'mocking ReviewsService'] : v.requires === 'bound' ? ['ReviewsService: bound', 'OrdersService: bound'] : [])] }, ghosts: g0,
    notes: { serve: served.length > 1 ? 'Admin and Catalog' : 'Catalog only' }, tables: T(f2), file: v.requires === 'none' ? 'model' : 'pkg', code: v.requires === 'none' ? [] : ['"ReviewsService"', '"OrdersService"'],
    cap: serveCap,
    simple: v.requires === 'mocked' ? 'Your app serves the bookshop parts, and stands in for the reviews and orders apps.' : v.requires === 'bound' ? 'Your app serves the bookshop parts and finds the separately started reviews and orders apps.' : 'Your app now serves the bookshop parts it uses.' });
  S.push({ at: 'dev:back', token: { title: 'Server ready', meta: 'localhost:4004', pill: 'ready', lines: served.map((s) => `${s} ${s === 'AdminService' ? '/admin' : '/browse'}`) }, ghosts: { ...g0, serve: { title: 'Served', meta: `${served.length} service${served.length > 1 ? 's' : ''}`, lines: served } },
    tables: T(), file: 'model', code: [],
    cap: 'All imported content you referred to is now embedded and served from your app, at the same endpoints it was served in the bookshop.',
    simple: 'Your app is running, built from ready-made parts.' });
  const name = v.requires === 'mocked' ? `Done: serving ${served.join(', ')}, mocking 2` : `Done: serving ${served.join(', ')}`;
  return out(name);
}

/* ---------- presets and buttons ---------- */

const DEFAULTS = { entry: 'all', common: true, ext: '', requires: 'none' };
const EXT = 'numberOfReviews : Integer;';
const PRESETS = [
  { label: 'Everything via index.cds', values: {}, expect: 'Done: serving AdminService, CatalogService', note: 'index.cds imports and therefore activates everything.' },
  { label: 'Only CatalogService', values: { entry: 'catalog', common: false }, expect: 'Done: serving CatalogService', note: 'Only the CatalogService is served now.' },
  { label: 'Extend Books', values: { ext: EXT }, expect: 'Done: serving AdminService, CatalogService', note: 'Imported entities can be extended without limitations.' },
  { label: 'Required services, mocked', values: { requires: 'mocked' }, expect: 'Done: serving AdminService, CatalogService, mocking 2', note: 'OrdersService and ReviewsService are mocked in the same process.' },
  { label: 'Required services, bound', values: { requires: 'bound' }, expect: 'Done: serving AdminService, CatalogService', note: 'Bindings come from ~/.cds-services.json.' },
  { label: 'Catalog with Currencies', values: { entry: 'catalog' }, expect: 'Done: serving CatalogService', note: 'Using @capire/common adds its Currencies data.' },
];
const BUTTONS = { all: {}, catalog: { entry: 'catalog', common: false }, extend: { ext: EXT }, mocked: { requires: 'mocked' }, bound: { requires: 'bound' } };

function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Console log, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
}

export function mountReuseAndCompose(stage) {
  const host = stage.querySelector('#rc-flow');
  const choices = stage.querySelector('#rc-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds watch loading imported packages, extending, deploying their data and serving their services' });
  wrapTables(host);
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.all;
  const code = codePanel(stage.querySelector('#rc-code'), [
    { id: 'model', label: 'srv/mashup.cds', lang: 'cds', code: S.all.code.model },
    { id: 'pkg', label: 'package.json', lang: 'js', code: S.all.code.pkg },
  ], { label: 'Your model and package.json' });
  const usingCode = host.querySelector('.fl-station[data-station="using"] .fl-st-code');
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Composition flow' });
  const load = (r) => {
    code.setCode('model', r.code.model);
    code.setCode('pkg', r.code.pkg);
    if (usingCode) usingCode.textContent = r.entry === 'all' ? "'@capire/bookshop'" : '{ CatalogService }';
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
    summary: 'Choose what to reuse, extend Books, require remote services',
    intro: 'Pick the entry point, whether to use <code>@capire/common</code>, elements to add to Books, and how the required services are reached. The flow, the model and the log follow.',
    fields: [
      { id: 'entry', label: 'Entry point', type: 'select', options: [['all', "using from '@capire/bookshop'"], ['catalog', "using { CatalogService } from '.../srv/cat-service'"]] },
      { id: 'requires', label: 'ReviewsService, OrdersService', type: 'select', options: [['none', 'not required'], ['mocked', 'required, cds watch alone (mocked)'], ['bound', 'required, servers started separately']] },
      { id: 'common', label: "Also <code>using from '@capire/common'</code>", type: 'toggle' },
      { id: 'ext', label: '<code>extend Books with</code>', type: 'textarea', rows: 3, wide: true, hint: 'One element per line, like numberOfReviews : Integer; Empty: no extension.' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'rc-catalog', title: 'Serve only the catalog',
        task: 'Your app should not expose bookshop\'s AdminService. Serve only CatalogService, keeping its data.',
        start: {},
        outcome: 'Done: serving CatalogService',
        hint: 'Change the entry point you refer to.',
        solution: { entry: 'catalog' },
        done: 'capire: Active by reachability. Everything that you are referring to from your own models is served. Everything outside of your models is ignored.' },
      { id: 'rc-extend', title: 'Count the reviews',
        task: 'Add an element <code>numberOfReviews</code> of type <code>Integer</code> to the imported Books.',
        start: {},
        outcome: 'Done: serving AdminService, CatalogService',
        check: (v) => (/^\s*numberOfReviews\s*:\s*Integer\s*;?\s*$/m.test(v.ext) ? true : 'Add the line numberOfReviews : Integer;'),
        hint: 'Type the element into the extend field.',
        solution: { ext: EXT },
        done: 'capire\'s bookstore does exactly this in <code>srv/mashup.cds</code>, next to a <code>rating</code> element.' },
      { id: 'rc-mock', title: 'Develop without the reviews server',
        task: 'Require ReviewsService and OrdersService, but run everything with a single <code>cds watch</code>.',
        start: {},
        outcome: 'Done: serving AdminService, CatalogService, mocking 2',
        hint: 'What does cds watch do with required services when nothing tells it where they run?',
        solution: { requires: 'mocked' },
        done: 'capire: this allows development and testing functionality with minimum complexity and overhead in fast, closed-loop dev cycles.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="all"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'An imported package defines three services, and your model refers to one. How many are served?', options: ['All three', 'Only the one you refer to'], answer: 1,
      why: 'Active by reachability: everything that you are referring to from your own models is served; everything outside of your models is ignored.' },
    { q: 'What does <code>using from \'@capire/bookshop\'</code> load?', options: ['The package\'s index.cds', 'Nothing until you list entities', 'Only the database schema'], answer: 0,
      why: 'Reuse packages provide an <code>index.cds</code> in their roots as public entry points; bookshop\'s imports and therefore activates everything.' },
    { q: 'You require <code>ReviewsService</code> with kind odata and run only <code>cds watch</code>. What happens?', options: ['Startup fails', 'It is mocked in the same process', 'It is skipped'], answer: 1,
      why: 'If you start the app locally with <code>cds watch</code>, all required services are automatically mocked, that is, served in the same process.' },
    { q: 'Where do separately started local servers find each other\'s URLs?', options: ['In ~/.cds-services.json', 'In mta.yaml', 'In the CSV files'], answer: 0,
      why: 'For all provided services, entries are written to <code>~/.cds-services.json</code>; for all required services, entries are fetched from there and their credentials filled in.' },
    { q: 'Your package refers to a required <code>ReviewsService</code>. Which reuse is restricted for it?', options: ['Using its model like an embedded one, with cross-service navigation and expands', 'Calling it with cds.connect.to'], answer: 0,
      why: 'Models of integrated services only serve as imported APIs, so you\'re restricted with respect to how you can use them. Delegating calls in code, like bookstore\'s <code>Books/reviews</code> handler, makes some of it work programmatically.' },
  ], { href: RC });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
