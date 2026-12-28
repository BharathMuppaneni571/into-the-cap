// Scene: feature toggles. A request carries a user and tenant; the features toggled for them
// pick a model variant from the ModelProviderService (base model plus fts/isbn, fts/reviews),
// and CatalogService serves Books with or without the feature's field and UI columns.
// Model: capire guides/extensibility/feature-toggles (samples bookstore, fts/isbn, fts/reviews,
// toggling in development, feature vector providers, cds.context.features).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const FT = 'https://cap.cloud.sap/docs/guides/extensibility/feature-toggles';
const ALL = ['isbn', 'reviews'];

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', rating: 4.5, isbn: null },
  { ID: 251, title: 'The Raven', rating: 4.2, isbn: null },
  { ID: 271, title: 'Catweazle', rating: 3.9, isbn: null },
];

const FTS = `// fts/isbn/schema.cds
using { CatalogService, sap.capire.bookshop.Books }
from '../../app/browse/fiori-service';
// Add new field \`isbn\` to Books
extend Books with {
  isbn : String @title:'ISBN';
}
// Display that new field in list on Fiori UI
annotate CatalogService.Books with @(
  UI.LineItem: [... up to {Value:author}, {Value:isbn}, ...]
);

// fts/reviews/schema.cds
using { CatalogService } from '../../app/browse/fiori-service';
// Display existing field \`rating\` in list on Fiori UI
annotate CatalogService.Books with @(
  UI.LineItem: [... up to {Value:author}, {Value:rating}, ...]
);`;

const fmt = (f) => (f === '*' ? '"*"' : Array.isArray(f) ? `[${f.map((x) => `"${x}"`).join(', ')}]` : '[]');
function configFor(o = {}) {
  const u = o.users || { carol: { tenant: 't1' }, erin: { tenant: 't2' }, fred: { tenant: 't2', features: [] } };
  const t = o.tenants || { t1: ['isbn'], t2: '*' };
  const ul = Object.entries(u).map(([n, x]) => `        "${n}": { "tenant": "${x.tenant}"${x.features !== undefined ? `, "features":${fmt(x.features)}` : ''} }`).join(',\n');
  return `{"cds":{
  "requires": {
    "toggles": true,
    "auth": {
      "users": {
${ul}
      },
      "tenants": {
        "t1": { "features": ${fmt(t.t1)} },
        "t2": { "features": ${fmt(t.t2)} }
      }
    }
  }
}}`;
}
const SERVER = `const cds = require ('@sap/cds')
cds.middlewares.add((req,res,next) => {
  req.features = req.headers.features || 'isbn'
  next()
}, { before: 'ctx_model' })`;
const IMPL = `const { features } = cds.context
if ('isbn' in features) {
  // specific coding when feature 'isbn' is enabled...
}
if ('reviews' in features) {
  // specific coding when feature 'reviews' is enabled...
}
// common coding...`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'Browse Books app', outCaption: 'Opens the list', inCaption: 'Sees the columns', grow: 1.1, min: 200,
    info: { what: 'A user of the bookstore\'s SAP Fiori app, logged in as one of the mock users carol, erin or fred.',
      like: 'A customer of a shop that has a few extra counters, opened only for some customers.' } },
  { id: 'srv', kind: 'service', title: 'bookstore app', sub: 'toggles: true', grow: 3,
    info: { what: 'The bookstore sample with <code>cds.requires.toggles: true</code> and two features in <code>fts/</code>. Each request gets the model variant for its features.',
      like: 'One shop that rearranges its shelves for each customer, depending on their membership.',
      capire: 'CAP feature-toggled aspects allow SaaS providers to create pre-built features as CDS models, extending the base models with new fields, entities, as well as annotations for SAP Fiori UIs.', href: `${FT}#introduction-and-overview` },
    stations: [
      { id: 'auth', title: 'auth', code: 'user, tenant, features', does: 'Finds which features are on',
        info: { what: 'Mocked authentication finds the user and tenant. In development, features come from the user\'s <code>features</code>, or from the tenant\'s. A custom middleware can set <code>req.features</code> per request instead.',
          like: 'The door checks your membership card and which extras your company booked.',
          capire: 'In principle, features can be toggled per request, per user, or per tenant; most commonly they\'ll be toggled per tenant.', href: `${FT}#toggling-features` } },
      { id: 'mps', title: 'ModelProviderService', code: 'getCsn(tenant, toggles)', does: 'Picks the model for those features',
        info: { what: 'Returns the effective CSN for a tenant and a feature toggles vector: the base model plus the toggled features.',
          like: 'The shelf plan that fits this membership.',
          capire: 'The <code>ModelProviderService</code> is used by the runtime to get feature-enhanced models.', href: `${FT}#run-cds-watch` } },
      { id: 'cat', title: 'CatalogService', code: 'READ Books', does: 'Serves Books in that model',
        info: { what: 'Serves the request with the feature-enhanced model: the <code>isbn</code> element and the UI columns only exist when their feature is on.',
          like: 'The clerk fetching the books, showing only the shelves that are open for you.' } },
    ] },
  { id: 'db', kind: 'db', title: 'Tenant database', sub: 'all features deployed', grow: 1.4, min: 260, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The tenant\'s database. All features are deployed to each tenant database, so <code>isbn</code> exists as a column for everyone.',
      like: 'The storeroom has every shelf; the shop decides which ones you see.',
      capire: 'Note that all features will be deployed to each tenant database in order to allow toggling per user/request.', href: `${FT}#feature-ftsisbn` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'rating', 'isbn'], rows: BOOKS,
      info: { what: 'Books with the <code>isbn</code> column added by <code>fts/isbn</code>; <code>rating</code> exists in the base model.', like: 'The full shelf.' } } },
];

function parseFeatures(text, what) {
  const t = String(text ?? '').trim();
  if (t === '*') return '*';
  const list = t ? t.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const bad = list.filter((f) => !ALL.includes(f));
  if (bad.length) throw new LabError(`${what}: this sample has the features isbn and reviews (folders in fts/), not ${bad.join(', ')}. Use * for all, or leave it empty for none.`);
  return list;
}
const expand = (f) => (f === '*' ? ALL : f);

function simulate(o) {
  const t1 = parseFeatures(o.t1, 'Tenant t1'), t2 = parseFeatures(o.t2, 'Tenant t2');
  const fredF = parseFeatures(o.fred, 'fred');
  const users = { carol: { tenant: 't1' }, erin: { tenant: 't2' }, fred: { tenant: 't2', features: fredF } };
  const files = { config: configFor({ users, tenants: { t1, t2 } }), fts: FTS, server: o.mw ? SERVER : '// no custom middleware: features come from\n// the mocked users and tenants in package.json', impl: IMPL };
  const u = users[o.user];
  let src, raw;
  if (o.mw) {
    const h = String(o.header ?? '').trim();
    raw = h ? parseFeatures(h, 'The features header') : ['isbn'];
    src = h ? `the <code>features</code> header (<code>${h}</code>)` : 'the middleware\'s fallback <code>\'isbn\'</code>';
  } else if (u.features !== undefined) { raw = u.features; src = `${o.user}'s own <code>features</code>`; }
  else { raw = u.tenant === 't1' ? t1 : t2; src = `tenant <code>${u.tenant}</code>`; }
  const feats = expand(raw);
  const isbn = feats.includes('isbn'), reviews = feats.includes('reviews');
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const steps = [];
  const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /Books', lines: ['GET /browse/Books', `Authorization: Basic ${o.user}:`, ...(o.mw && String(o.header ?? '').trim() ? [`features: ${String(o.header).trim()}`] : [])], em: [1] };
  const g = { user: { ...req, title: 'Sent' } };
  steps.push({ at: 'user', token: req, tables: T(), file: 'config', code: [`"${o.user}":`],
    cap: `${o.user} opens <em>Browse Books</em>, logged in to tenant <code>${u.tenant}</code>.`, simple: `${o.user} opens the list of books.` });
  const fl = feats.length ? feats.join(', ') : 'none';
  steps.push({ at: 'auth', token: { title: 'features', meta: o.mw ? 'req.features' : 'mocked auth', pill: fl, lines: [`user ${o.user}, tenant ${u.tenant}`, `from: ${o.mw ? 'middleware' : u.features !== undefined ? 'user' : 'tenant'}`, `features: ${raw === '*' ? '* (all)' : fl}`], em: [2] }, ghosts: g, notes: { auth: `Features: ${fl}` }, tables: T(), file: o.mw ? 'server' : 'config', code: o.mw ? ["req.features = req.headers.features || 'isbn'"] : u.features !== undefined ? [`"${o.user}":`] : [`"${u.tenant}": { "features"`],
    cap: `The features come from ${src}: ${feats.length ? feats.map((f) => `<code>${f}</code>`).join(' and ') : 'none'}.${o.user === 'fred' && !o.mw && raw.length === 0 ? ' No features for fred, even though fred is in the same tenant as erin.' : ''}`,
    simple: feats.length ? `${o.user} gets the extras: ${fl}.` : `${o.user} gets no extras.` });
  steps.push({ at: 'mps', token: { title: 'getCsn', meta: 'ModelProviderService', pill: 'CSN', lines: [`tenant: '${u.tenant}'`, `toggles: [${feats.map((f) => `'${f}'`).join(', ')}]`, `Books: ID, title, rating${isbn ? ', isbn' : ''}`], em: [2] }, ghosts: g, notes: { mps: isbn || reviews ? 'Base model + features' : 'Base model only' }, tables: T(), file: 'fts', code: isbn ? ['isbn : String'] : reviews ? ['{Value:rating}'] : [],
    cap: `The runtime gets the effective model for tenant <code>${u.tenant}</code> and this toggles vector. ${isbn ? '<code>fts/isbn</code> adds the element <code>isbn</code> and its list column. ' : ''}${reviews ? '<code>fts/reviews</code> adds the existing field <code>rating</code> to the list. ' : ''}${!isbn && !reviews ? 'No feature applies, so it\'s the base model.' : ''}`,
    simple: isbn || reviews ? 'The shop pulls out the shelf plan with the extras.' : 'The shop uses the plain shelf plan.' });
  const cols = ['title', ...(reviews ? ['rating'] : []), ...(isbn ? ['isbn'] : [])];
  steps.push({ at: 'cat', token: { title: 'req', meta: 'CatalogService', pill: 'READ', lines: [['event', "'READ'"], ['features', fl]] }, ghosts: g, notes: { cat: 'Serves READ' }, tables: T(), file: 'impl', code: isbn ? ["if ('isbn' in features)"] : reviews ? ["if ('reviews' in features)"] : ['// common coding...'],
    cap: `In custom code, <code>cds.context.features</code> tells which features are enabled for this request${isbn || reviews ? `; here ${feats.map((f) => `<code>'${f}' in features</code>`).join(' and ')} is true` : ''}.`,
    simple: 'The clerk knows which extras this customer has.' });
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: [`SELECT ID, title, rating${isbn ? ', isbn' : ''}`, 'FROM Books'] }, ghosts: g, active: ['cat'], tables: T({ hi: BOOKS.map((b) => b.ID) }), file: 'impl', code: [],
    cap: `The query runs on the tenant database. The <code>isbn</code> column exists there for every user${isbn ? ' and is read' : ', but this model has no <code>isbn</code> element, so it isn\'t read'}.`, simple: 'The books are fetched.' });
  steps.push({ at: 'user:back', token: { title: 'Browse Books', meta: 'list columns', pill: cols.join(', '), lines: [`columns: ${cols.join(' | ')}`, ...BOOKS.map((b) => `${b.title}${reviews ? `  ${b.rating}` : ''}${isbn ? '  (isbn)' : ''}`)], em: [0] }, ghosts: g, tables: T(), file: 'fts', code: [],
    cap: `${o.user} sees ${isbn && reviews ? 'the <code>Ratings</code> and <code>ISBN</code> columns' : isbn ? 'the <code>ISBN</code> column' : reviews ? 'the <code>Ratings</code> column' : 'no extra columns'} in the list.`, simple: isbn || reviews ? `${o.user} sees the extra columns.` : `${o.user} sees the plain list.` });
  const outcome = feats.length ? `Features: ${fl}` : 'No features';
  return { steps, outcome, files, tone: 'ok' };
}

const DEF = { user: 'carol', t1: 'isbn', t2: '*', fred: '', mw: false, header: '' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  carol: run({}),
  erin: run({ user: 'erin' }),
  fred: run({ user: 'fred' }),
  header: run({ user: 'fred', mw: true, header: 'isbn,reviews' }),
};

export function mountFeatureToggles(stage) {
  return mountScene(stage, 'ft', {
    actors: ACTORS,
    label: 'A request picks its feature-toggled model',
    files: [{ id: 'config', label: 'package.json', lang: 'js', code: configFor() }, { id: 'fts', label: 'fts/', lang: 'cds', code: FTS }, { id: 'impl', label: 'cat-service.js', lang: 'js', code: IMPL }, { id: 'server', label: 'server.js', lang: 'js', code: '// no custom middleware: features come from\n// the mocked users and tenants in package.json' }],
    codeLabel: 'Toggles, features and code',
    scenarios: SCEN,
    lab: {
      summary: 'Toggle features per tenant, per user or per request',
      intro: 'Change which features each tenant and fred get, or add a feature vector provider middleware that reads a request header. Then log in and open the list.',
      fields: [
        { id: 'user', label: 'Log in as', type: 'select', options: [['carol', 'carol, tenant t1'], ['erin', 'erin, tenant t2'], ['fred', 'fred, tenant t2']] },
        { id: 't1', label: 'Tenant t1 features', type: 'text', hint: 'isbn, reviews, * or empty' },
        { id: 't2', label: 'Tenant t2 features', type: 'text' },
        { id: 'fred', label: 'fred\'s own features', type: 'text', hint: 'Empty means [] here: none' },
        { id: 'header', label: 'Request header <code>features</code>', type: 'text', hint: 'Only read by the middleware' },
        { id: 'mw', label: 'Add the feature vector provider middleware in <code>server.js</code>', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'carol', values: {}, expect: 'Features: isbn', note: 'Tenant t1 has <code>isbn</code>.' },
        { label: 'erin', values: { user: 'erin' }, expect: 'Features: isbn, reviews', note: 'Tenant t2 has <code>"*"</code>: all features.' },
        { label: 'fred', values: { user: 'fred' }, expect: 'No features', note: 'fred\'s own <code>features: []</code> wins over tenant t2.' },
        { label: 'Middleware, no header', values: { user: 'erin', mw: true }, expect: 'Features: isbn', note: 'The middleware falls back to <code>\'isbn\'</code>.' },
        { label: 'Middleware with header', values: { user: 'fred', mw: true, header: 'isbn,reviews' }, expect: 'Features: isbn, reviews', note: 'A comma-separated string of feature names.' },
        { label: 't1 gets reviews', values: { t1: 'reviews' }, expect: 'Features: reviews', note: 'Only the rating column, no isbn element.' },
      ],
      challenges: [
        { id: 'ft-fred', title: 'Give fred the ISBN column',
          task: 'Without a middleware, make fred see the <code>ISBN</code> column, and nothing else extra.',
          start: { user: 'fred' }, outcome: 'Features: isbn',
          check: (v) => (v.user === 'fred' && !v.mw ? true : 'Keep fred, without the middleware.'),
          hint: 'A user\'s own <code>features</code> decide over the tenant\'s, as <code>fred: { features: [] }</code> shows.', solution: { user: 'fred', fred: 'isbn' },
          done: 'Toggling per user: fred\'s own <code>features</code> decide, whatever tenant t2 has. In capire\'s sample, fred gets no features, even though in the same tenant as erin.' },
        { id: 'ft-t1', title: 'All features for t1',
          task: 'Make carol see both the <code>Ratings</code> and <code>ISBN</code> columns, without the middleware.',
          start: {}, outcome: 'Features: isbn, reviews',
          check: (v) => (v.user === 'carol' && !v.mw ? true : 'Keep carol, without the middleware.'),
          hint: 'carol has no <code>features</code> entry, so tenant t1 decides.', solution: { t1: '*' },
          done: 'Toggling per tenant is the most common way: <code>"*"</code> stands for all features.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Where do you put the CDS files of a feature named <code>isbn</code>?', options: ['srv/isbn.cds', 'fts/isbn/', 'db/features/isbn.cds'], answer: 1,
        why: 'Add a subfolder per feature to folder <code>fts</code>. The folder name is the name you later use in feature toggles.' },
      { q: 'Is the <code>isbn</code> column created only for tenants that have the feature?', options: ['Yes', 'No, all features are deployed to each tenant database'], answer: 1,
        why: 'All features are deployed to each tenant database in order to allow toggling per user or request.' },
      { q: 'How do you check a feature in a Node.js handler?', options: ['<code>cds.env.features</code>', '<code>\'isbn\' in cds.context.features</code>', '<code>req.user.is(\'isbn\')</code>'], answer: 1,
        why: 'Within your service implementations, inspect <code>cds.context.features</code>.' },
      { q: 'Is there an out-of-the-box feature toggles provider for production?', options: ['Yes, in @sap/cds-mtxs', 'No, bring your own'], answer: 1,
        why: 'As user and tenant management is outside of CAP\'s scope, there\'s no out-of-the-box feature toggles provider for production yet.' },
    ],
    quizHref: FT,
  });
}

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */
function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const flow = new Flow(stage.querySelector(`#${p}-flow`), { actors: cfg.actors, label: cfg.label });
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());
  cfg.afterFlow?.(flow);

  const shownCode = Object.fromEntries(cfg.files.map((f) => [f.id, f.code]));
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.files) Object.entries(st.files).forEach(([id, c]) => { if (shownCode[id] !== c) { code.setCode(id, c); shownCode[id] = c; } });
    code.show(st.file || cfg.files[0].id, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2800, name: cfg.label });
  const pick = (k) => {
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sc === k)));
    steps = S[k];
    flow.state = null;
    player.setSteps(caps());
  };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    pick(b.dataset.sc);
    if (!reducedMotion()) player.play();
  });
  if (cfg.lab) {
    mountLab(stage, {
      ...cfg.lab,
      onRun(r) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        if (r.files) r.steps.forEach((st) => { st.files = r.files; });
        steps = r.steps;
        flow.reserve([...Object.values(S).flat(), ...r.steps]);
        flow.state = null;
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { cfg.files.forEach((f) => { code.setCode(f.id, f.code); shownCode[f.id] = f.code; }); choices.querySelector(`[data-sc="${first}"]`).click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector(`#${p}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
