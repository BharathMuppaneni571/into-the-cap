// Scene: the GraphQL adapter (@cap-js/graphql). A GraphQL query and the equivalent OData
// request arrive at the CAP server; the protocol adapter translates either into the same
// CQN, which the service runs on the database. Queries and CQN are capire's comparison
// (get-started/concepts#queries-at-runtime); @protocol rules are node.js/cds-serve; the
// plugin is plugins/#graphql-adapter. The note on actions is from the plugin's README,
// which capire links, and is labelled so on the page.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const GQ = 'https://cap.cloud.sap/docs/plugins/#graphql-adapter';
const CONCEPTS = 'https://cap.cloud.sap/docs/get-started/concepts#queries-at-runtime';
const SERVE = 'https://cap.cloud.sap/docs/node.js/cds-serve#cds-protocols';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_ID: 101, stock: 12 },
  { ID: 207, title: 'Jane Eyre', author_ID: 107, stock: 11 },
  { ID: 251, title: 'The Raven', author_ID: 150, stock: 333 },
  { ID: 252, title: 'Eleonora', author_ID: 150, stock: 555 },
  { ID: 271, title: 'Catweazle', author_ID: 170, stock: 22 },
];
const AUTHORS = { 101: 'Emily Brontë', 107: 'Charlotte Brontë', 150: 'Edgar Allen Poe', 170: 'Richard Carpenter' };
const ANNOS = {
  multi: "@protocol: ['odata', 'rest', 'graphql']",
  graphql: '@graphql',
  odata: '@odata',
};
const servesFor = (a) => ({ multi: ['odata', 'graphql'], graphql: ['graphql'], odata: ['odata'] }[a]);

const cdsFor = (o) => `using { sap.capire.bookshop as my } from '../db/schema';

${ANNOS[o.anno]}
service CatalogService {
  entity Books as projection on my.Books;
  action submitOrder ( book: Books:ID, quantity : Integer );
}
//> served at: ${servesFor(o.anno).map((p) => (p === 'odata' ? '/odata/v4/catalog' : '/graphql')).concat(o.anno === 'multi' ? ['/rest/catalog'] : []).join(', ')}`;

function reqFor(o) {
  const sel = [o.id && 'ID', o.title && 'title'].filter(Boolean);
  if (o.action) {
    return o.proto === 'graphql' ? 'POST /graphql\n(a request that calls\n the submitOrder action)' : 'POST submitOrder\n{ "book": 201, "quantity": 1 }';
  }
  if (o.proto === 'graphql') {
    const inner = [...sel, ...(o.author ? ['author {\n      name\n    }'] : [])].join(', ');
    return `POST query {\n  Books {\n    ${inner}\n  }\n}`;
  }
  const q = [];
  if (sel.length) q.push(`$select=${sel.join(',')}`);
  if (o.author) q.push('$expand=author($select=name)');
  if (o.filter) q.push('$filter=stock gt 100');
  return `GET Books${q.length ? `?${q.join('&')}` : ''}`;
}
function cqnFor(o) {
  const cols = [o.id && "'ID'", o.title && "'title'", o.author && "{ref:['author'],\n      expand:[ 'name' ] }"].filter(Boolean);
  return `{ SELECT: { from: {ref:['Books']},\n    columns: [ ${cols.join(', ')} ]${o.filter ? ",\n    where: [{ref:['stock']}, '>', {val:100}]" : ''}\n}}`;
}

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'GraphQL or OData', outCaption: 'Sends a query', inCaption: 'Gets the data', grow: 1.2, min: 220,
    info: { what: 'Any client of your service. A GraphQL client posts a query to <code>/graphql</code>; an OData client sends a URL to <code>/odata/v4/catalog</code>.', like: 'Two customers ordering the same dish in two languages.', href: CONCEPTS } },
  { id: 'srv', kind: 'service', title: 'CAP server', sub: 'CatalogService', grow: 2.3,
    info: { what: 'The CAP server serving <code>CatalogService</code> at the protocols its <code>@protocol</code> annotation lists.', like: 'A restaurant with a waiter for each language and one kitchen.',
      capire: 'The framework provides adapters for OData V4 and REST out of the box. In addition, GraphQL can be served by using our open source package <code>@cap-js/graphql</code>.', href: SERVE },
    stations: [
      { id: 'adapter', title: 'protocol adapter', code: '/graphql or /odata/v4', does: 'Turns the request into CQN',
        info: { what: 'The adapter for the protocol the request came in with. The GraphQL adapter generically generates a GraphQL schema for your model and translates GraphQL queries into CQN, as the OData adapter does for OData URLs.', like: 'The waiter who translates your order into the kitchen\'s language.',
          capire: 'An OData or GraphQL request is essentially a query which arrives at a service interface. Respective protocol adapters translate these into machine-readable runtime representations of CAP queries (→ see Core Query Notation, CQN), which are then forwarded to and processed by target services.', href: CONCEPTS } },
      { id: 'svc', title: 'on', code: 'generic handler', does: 'Runs the CQN on the database',
        info: { what: 'CatalogService\'s generic handler. It gets the same CQN whichever protocol the request came in with, and runs it on the database.', like: 'The kitchen: one recipe, whoever ordered.', href: 'https://cap.cloud.sap/docs/guides/services/served-ootb' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.6, min: 280, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The primary database.', like: 'The storeroom.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_ID', 'stock'], rows: BOOKS,
      info: { what: 'The bookshop\'s Books. <code>author</code> is an association to Authors via <code>author_ID</code>.', like: 'A shelf of index cards; each points to an author card.' } } },
];

function simulate(o) {
  const steps = [];
  const T = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  if (!o.action && !o.id && !o.title && !o.author) throw new LabError('Pick at least one field to read.');
  const isG = o.proto === 'graphql';
  if (isG && o.filter) throw new LabError('capire\'s comparison of query languages lists no filtering for GraphQL, and capire doesn\'t document the adapter\'s filter arguments, so the simulation doesn\'t model it. Try the filter with OData.');
  const req = reqFor(o);
  const path = isG ? '/graphql' : '/odata/v4/catalog';
  const reqLines = req.split('\n');
  steps.push({ at: 'user', token: { title: isG ? 'GraphQL' : 'OData', meta: path, pill: isG ? 'POST /graphql' : 'GET /Books', lines: reqLines }, tables: T(), file: 'req', code: [reqLines[0]],
    cap: isG ? `The client posts a GraphQL ${o.action ? 'request for an action' : 'query'} to <code>/graphql</code>.` : `The client sends an OData request to <code>/odata/v4/catalog</code>.`, simple: isG ? 'The client asks in GraphQL.' : 'The client asks in OData.' });
  const g = { user: { title: isG ? 'GraphQL' : 'OData', meta: 'sent' } };
  if (!servesFor(o.anno).includes(o.proto)) {
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not served', meta: path, pill: 'not served', lines: [`CatalogService isn't served`, `at ${path}`] }, ghosts: g, dim: ['adapter', 'svc'], notes: { adapter: 'Not run', svc: 'Not run' }, tables: T(), file: 'cds', code: [ANNOS[o.anno]],
      cap: `<code>${ANNOS[o.anno]}</code> serves <code>CatalogService</code> via ${servesFor(o.anno).map((p) => (p === 'odata' ? 'OData' : 'GraphQL')).join(' and ')} only, so there is nothing at <code>${path}</code> for it.`, simple: 'The service doesn\'t speak that language, so nobody answers.' });
    return { steps, outcome: `Not served via ${isG ? 'GraphQL' : 'OData'}`, tone: 'fail', req };
  }
  if (o.action && isG) {
    steps.push({ at: 'adapter', token: { title: 'mutation', meta: 'submitOrder', pill: 'action', lines: ['submitOrder'] }, ghosts: g, notes: { adapter: 'Actions not supported' }, tables: T(), file: 'req', code: ['submitOrder'],
      cap: 'The plugin\'s README, which capire links, lists this limitation: actions and functions are not yet supported.', simple: 'The GraphQL waiter can\'t take this kind of order yet.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'not supported', meta: 'actions', pill: 'error', lines: ['actions and functions', 'are not yet supported'] }, ghosts: g, dim: ['svc'], notes: { adapter: 'Actions not supported', svc: 'Not run' }, tables: T(), file: 'req', code: [],
      cap: 'The exact error response isn\'t documented, so the picture only says it isn\'t supported. Over OData, the same action works.', simple: 'Not possible over GraphQL yet.' });
    return { steps, outcome: 'Not supported: actions', tone: 'fail', req };
  }
  if (o.action) throw new LabError('This page is about reads. For submitOrder over OData, see the Actions and functions topic.');
  const cqn = cqnFor(o);
  steps.push({ at: 'adapter', token: { title: 'CQN', meta: isG ? 'from GraphQL' : 'from OData', pill: 'CQN', lines: cqn.split('\n') }, ghosts: g, notes: { adapter: isG ? 'GraphQL adapter' : 'OData adapter' }, tables: T(), file: 'cqn', code: ['SELECT'],
    cap: `The ${isG ? 'GraphQL' : 'OData'} adapter translates the request into a CQN query${o.author ? ', with <code>author</code> expanded to <code>name</code>' : ''}. capire: CQL can be regarded as a superset of the other query languages, which enables translating from and to all of them.`,
    simple: 'The request is translated into CAP\'s own query language.' });
  steps.push({ at: 'svc', token: { title: 'req', meta: 'READ Books', pill: 'req', lines: [['event', "'READ'"], ['target', 'Books'], ['query', 'SELECT from Books']] }, ghosts: g, notes: { svc: 'Serves READ' }, tables: T(), file: 'cds', code: ['entity Books'],
    cap: 'The service\'s generic handler gets the same query, whichever protocol it came from.', simple: 'The kitchen gets the same order either way.' });
  const hits = o.filter ? BOOKS.filter((b) => b.stock > 100) : BOOKS;
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: [`SELECT ${[o.id && 'ID', o.title && 'title'].filter(Boolean).join(', ') || '…'}`, 'FROM Books', ...(o.author ? ['+ author.name'] : []), ...(o.filter ? ['WHERE stock > 100'] : [])] }, ghosts: g, active: ['svc'], tables: T({ hi: hits.map((b) => b.ID) }), file: 'cqn', code: [],
    cap: `${hits.length === BOOKS.length ? 'All five books match' : `${hits.length} books match`} and light up.`, simple: 'The books light up.' });
  const line = (b) => [o.id && b.ID, o.title && b.title].filter(Boolean).join('  ') || '{ }';
  const res = hits.flatMap((b) => (o.author ? [line(b), `  author { name: '${AUTHORS[b.author_ID]}' }`] : [line(b)]));
  steps.push({ at: 'db:back', token: { title: 'rows', meta: `${hits.length} rows`, pill: `${hits.length} rows`, lines: res }, ghosts: g, active: ['svc'], tables: T(), file: 'cqn', code: [],
    cap: o.author ? 'The rows come back with each book\'s author nested inside it.' : 'The rows come back.', simple: 'The books come back.' });
  steps.push({ at: 'user:back', token: { title: isG ? 'GraphQL response' : 'OData response', meta: 'result', pill: 'ok', lines: res }, ghosts: g, tables: T(), file: 'req', code: [],
    cap: `The adapter writes the result as a ${isG ? 'GraphQL' : 'OData'} response: the same data, nested the same way.`, simple: 'The client gets the books, in its own language.' });
  return { steps, outcome: `Result: ${hits.length} books`, tone: 'ok', req };
}

const DEF = { proto: 'graphql', anno: 'multi', id: true, title: true, author: true, filter: false, action: false };
const PRESETS = [
  { label: 'capire\'s GraphQL query', values: {}, expect: 'Result: 5 books', note: 'Books with ID, title and the author\'s name.' },
  { label: 'Same as OData', values: { proto: 'odata' }, expect: 'Result: 5 books', note: '<code>$select</code> and <code>$expand</code> make the same CQN.' },
  { label: 'GraphQL, titles only', values: { id: false, author: false }, expect: 'Result: 5 books', note: 'Ask only for what you need.' },
  { label: 'OData with $filter', values: { proto: 'odata', filter: true }, expect: 'Result: 2 books', note: 'Filtering is a CQL and OData feature in capire\'s comparison.' },
  { label: 'GraphQL, service has only @odata', values: { anno: 'odata' }, expect: 'Not served via GraphQL', note: 'The default protocol is OData V4; GraphQL needs to be listed.' },
  { label: 'OData, service has only @graphql', values: { anno: 'graphql', proto: 'odata' }, expect: 'Not served via OData', note: '<code>@graphql</code> serves the service at GraphQL only.' },
  { label: 'Action over GraphQL', values: { action: true }, expect: 'Not supported: actions', note: 'From the plugin\'s README: actions and functions are not yet supported.' },
];
const SCV = { gql: DEF, odata: { ...DEF, proto: 'odata' }, notserved: { ...DEF, anno: 'odata' }, action: { ...DEF, action: true } };

export function mountGraphql(stage) {
  const choices = stage.querySelector('#gq-choices');
  const flow = new Flow(stage.querySelector('#gq-flow'), { actors: ACTORS, label: 'A GraphQL and an OData query through the CAP server' });
  const code = codePanel(stage.querySelector('#gq-code'), [
    { id: 'req', label: 'request', lang: 'http', code: reqFor(DEF) },
    { id: 'cqn', label: 'CQN', lang: 'js', code: cqnFor(DEF) },
    { id: 'cds', label: 'srv/cat-service.cds', lang: 'cds', code: cdsFor(DEF) },
  ], { label: 'Request, CQN and service' });
  const S = Object.fromEntries(Object.entries(SCV).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.gql;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'req', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'GraphQL flow' });
  const setCode = (o) => { code.setCode('req', reqFor(o)); code.setCode('cqn', o.action ? '// no CQN: the request stops at the adapter' : cqnFor(o)); code.setCode('cds', cdsFor(o)); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    setCode(SCV[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Build the query, switch protocol and annotation',
    intro: 'Pick the fields, nest the author, choose GraphQL or OData and the service\'s <code>@protocol</code>, then run it. The request, the CQN and the result follow.',
    fields: [
      { id: 'proto', label: 'Protocol', type: 'select', options: [['graphql', 'GraphQL, POST /graphql'], ['odata', 'OData, GET /odata/v4/catalog']] },
      { id: 'anno', label: 'Service annotation', type: 'select', options: Object.entries(ANNOS) },
      { id: 'id', label: 'Read <code>ID</code>', type: 'toggle' },
      { id: 'title', label: 'Read <code>title</code>', type: 'toggle' },
      { id: 'author', label: 'Nest <code>author { name }</code>', type: 'toggle' },
      { id: 'filter', label: 'Only <code>stock</code> over 100', type: 'toggle' },
      { id: 'action', label: 'Call action <code>submitOrder</code> instead', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'gq-odata', title: 'Same data, other protocol',
        task: 'Get the same result as capire\'s GraphQL query, books with ID, title and author name, but over OData.',
        start: {}, outcome: 'Result: 5 books',
        check: (v) => (v.proto === 'odata' && v.id && v.title && v.author ? true : 'Use OData, with ID, title and the author nested.'),
        hint: 'Only the protocol changes.', solution: { proto: 'odata' },
        done: 'Both requests become the same CQN: <code>$expand=author($select=name)</code> is OData\'s way to write <code>author { name }</code>.' },
      { id: 'gq-serve', title: 'Serve both',
        task: 'The service is annotated <code>@graphql</code>, and an OData client can\'t reach it. Make the OData request work without breaking GraphQL.',
        start: { anno: 'graphql', proto: 'odata' }, outcome: 'Result: 5 books',
        check: (v) => (servesFor(v.anno).includes('graphql') && v.proto === 'odata' ? true : 'Keep GraphQL served too, and send the OData request.'),
        hint: 'The shortcuts work for one protocol only; @protocol takes a list.', solution: { anno: 'multi', proto: 'odata' },
        done: '<code>@protocol: [\'odata\', \'rest\', \'graphql\']</code> serves CatalogService at <code>/odata/v4/catalog</code>, <code>/rest/catalog</code> and <code>/graphql</code>.' },
      { id: 'gq-lean', title: 'Only titles',
        task: 'Send a GraphQL query that returns just the titles, nothing else.',
        start: {}, outcome: 'Result: 5 books',
        check: (v) => (v.proto === 'graphql' && v.title && !v.id && !v.author ? true : 'Ask for title only.'),
        hint: 'Switch off the fields you don\'t need.', solution: { id: false, author: false },
        done: 'With GraphQL, as with CQL and OData projections, the client asks for exactly the fields it wants.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setCode(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="gql"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How do you serve a service via GraphQL?', options: ['Install @cap-js/graphql and annotate the service with @graphql', 'It is served by default', 'Write an express route'], answer: 0,
      why: 'capire: GraphQL can be served by using the open source package <code>@cap-js/graphql</code>; add the <code>@graphql</code> annotation to your service definitions.' },
    { q: 'At which path is GraphQL served by default?', options: ['/odata/v4/graphql', '/graphql', '/rest/graphql'], answer: 1,
      why: 'capire\'s cds.protocols table: GraphQL at <code>/graphql</code>.' },
    { q: 'A GraphQL query and an OData request ask for the same data. What reaches the service?', options: ['Two different things', 'The same CQN query'], answer: 1,
      why: 'Protocol adapters translate requests into CQN, which is then forwarded to and processed by target services.' },
    { q: 'Can you use <code>@graphql</code> and <code>@odata</code> shortcuts together?', options: ['Yes', 'No, use @protocol with a list'], answer: 1,
      why: 'The shortcuts <code>@rest</code>, <code>@odata</code>, <code>@graphql</code> are only supported for services served at only one protocol.' },
  ], { href: GQ });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#gq-flow'));
  }
  return { flow, player };
}
