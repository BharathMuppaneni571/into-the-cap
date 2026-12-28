// Scene: product security. A request passes the platform router (TLS), authentication,
// authorization, the OData adapter (input to CQN, prepared statements) and custom code
// before it reaches the tenant's own database container. The lab lets you pick an attack
// and loosen a safeguard to see what gets through.
// Model: capire guides/security/data-protection (Product Security Overview), with
// node.js/authentication (strategies) and guides/services/served-ootb (implicit pagination).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const PS = 'https://cap.cloud.sap/docs/guides/security/data-protection';

const T1 = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];
const T2 = [
  { ID: 201, title: 'Wuthering Heights', stock: 4 },
  { ID: 207, title: 'Jane Eyre', stock: 11 },
];

const modelFor = (max) => `using { sap.capire.bookshop as my } from '../db/schema';
service CatalogService @(requires: 'authenticated-user') {
${max ? `  @cds.query.limit: { max: ${max} }\n` : ''}  entity Books as projection on my.Books;
}`;
const configFor = (auth) => `{
  "cds": {
    "requires": {
      "multitenancy": true,
      "auth": {
        "[production]": { "kind": "${auth}" }
      }
    }
  }
}`;
const implFor = (cache) => cache ? `module.exports = srv => {
  let books  // <- leaks data across tenants and concurrent requests
  srv.on('READ', 'Books', async function(req, next) {
    if (books) return books
    return books = await next()
  })
}` : `module.exports = srv => {
  // no non-static variables in the closure:
  // request data travels with cds.context
  srv.after('READ', 'Books', books => { /* ... */ })
}`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'user or attacker', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.05, min: 200,
    info: { what: 'Anyone on the internet. A regular user of a subscriber tenant, or someone trying to misuse the service.',
      like: 'Anyone who walks up to the building, with or without a key.' } },
  { id: 'srv', kind: 'service', title: 'CAP app on SAP BTP', sub: 'production profile', grow: 3.4,
    info: { what: 'Your CAP app, deployed, with the platform in front of it. Each station is one of the safeguards capire\'s Product Security Overview describes.',
      like: 'A building with a fence, a door guard, room keys, a front desk that reads every form, and staff.',
      capire: 'Where possible, CAP default configuration matches the secure by default principle.', href: `${PS}#secure-default` },
    stations: [
      { id: 'tls', title: 'router', code: 'HTTPS / TLS', does: 'Ends TLS and forwards inside',
        info: { what: 'The platform\'s API gateway or ingress router accepts HTTPS and forwards to your app via HTTP. Your app\'s own endpoint isn\'t visible to clients.',
          like: 'The fenced gate: nobody reaches the building except through it.',
          capire: 'For all deployed (CAP) applications and platform services, the platform\'s API gateway resp. ingress router provides TLS endpoints accepting incoming request and forwards to the backing services via HTTP.', href: `${PS}#encrypted-channels` } },
      { id: 'authn', title: 'authentication', code: 'cds.requires.auth', does: 'Authenticates every endpoint',
        info: { what: 'The configured strategy checks who is calling. In production that\'s <code>jwt</code> by default; mock users are a development-only feature.',
          like: 'The door guard checking badges.',
          capire: 'On configured authentication, <em>all CAP endpoints are authenticated by default</em>.', href: `${PS}#authenticate-requests` } },
      { id: 'authz', title: 'authorization', code: "@requires", does: 'Checks the user\'s roles',
        info: { what: 'The model\'s restrictions. Here the whole service needs an <code>authenticated-user</code>.',
          like: 'Room keys: being inside the building doesn\'t open every room.',
          capire: 'According to segregation of duties paradigm, user administrators need to control how different users may interact with the application.', href: `${PS}#secure-authorization` } },
      { id: 'adapter', title: 'OData adapter', code: 'URL to CQN', does: 'Turns input into a safe query',
        info: { what: 'The protocol adapter parses the URL into a CQN query. Values from the request become parameters of prepared statements, never part of the SQL text. READ results are truncated to a maximum page size.',
          like: 'A front desk that copies what you wrote into the right boxes of an official form, instead of letting you write on the form itself.',
          capire: 'CAP\'s intrinsic data querying engine is immune with regards to SQL injections that are introduced by query parameter values that are derived from malicious user input.', href: `${PS}#common-injection-attacks` } },
      { id: 'handler', title: 'your code', code: 'srv/cat-service.js', does: 'Must not break tenant isolation',
        info: { what: 'Your custom handlers. CAP keeps request data in <code>cds.context</code>; state kept in a closure is shared by all tenants and concurrent requests.',
          like: 'The staff: well trained, but one careless note on a shared desk can be read by the next visitor.',
          capire: 'As a best practice, you should not put any non-static variables in the closures of your service implementations.', href: `${PS}#isolated-transient-data` } },
    ] },
  { id: 'db', kind: 'db', title: 'Tenant container', sub: 'one per tenant', grow: 1.3, min: 250, inCaption: 'Statement in', outCaption: 'Rows out',
    info: { what: 'With multitenancy, CAP targets an isolated database container of the request\'s tenant, opened for that tenant\'s own technical database user.',
      like: 'Each company in the building has its own locked storeroom.',
      capire: 'CAP guarantees that code for business requests runs on a DB connection opened for the technical user of the tenant\'s container.', href: `${PS}#isolated-persistent-data` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: T1,
      info: { what: 'The Books table in the container of the tenant the request belongs to: t1 or t2.', like: 'The shelf inside one company\'s storeroom.' } } },
];

const ATTACK = {
  normal: { who: 'alice', tenant: 't1', login: 'Authorization: Bearer <JWT>', url: "/Books?$filter=title eq 'Catweazle'" },
  sqli: { who: 'alice', tenant: 't1', login: 'Authorization: Bearer <JWT>', url: "/Books?$filter=title eq 'x'' or 1=1 --'" },
  nologin: { who: null, login: '(no Authorization header)', url: '/Books' },
  mocklogin: { who: 'alice', tenant: 't1', mock: true, login: 'Authorization: Basic alice:', url: '/Books' },
  tenant: { who: 'erin', tenant: 't2', login: 'Authorization: Bearer <JWT>', url: '/Books', after: true },
  bigtop: { who: 'alice', tenant: 't1', login: 'Authorization: Bearer <JWT>', url: '/Books?$top=999999' },
};

function simulate(o) {
  const a = ATTACK[o.attack];
  const max = o.limitMax === '' || o.limitMax === undefined ? 0 : Number(o.limitMax);
  if (max && (!Number.isInteger(max) || max < 1 || max > 100000)) throw new LabError('Give the maximum page size as a whole number between 1 and 100000, or leave it empty for the default.');
  const files = { config: configFor(o.auth), model: modelFor(max), impl: implFor(o.cache) };
  const rowsOf = (t) => (t === 't2' ? T2 : T1);
  const T = (t = a.tenant || 't1', x = {}) => ({ db: { rows: rowsOf(t), ...x } });
  const steps = [];
  const req = { title: 'HTTP request', meta: 'GET', pill: 'GET /Books', lines: [`GET /browse${a.url.replace('?', '\u200b?')}`, a.login, ...(a.who && !a.mock ? [`(${a.who}, tenant ${a.tenant})`] : [])], em: o.attack === 'sqli' || o.attack === 'bigtop' ? [0] : [1] };
  const g = { user: { ...req, title: 'Sent' } };
  const prelude = a.after ? ' Earlier, alice from tenant t1 read Books.' : '';
  steps.push({ at: 'user', token: req, tables: T(), file: 'config', code: [],
    cap: { normal: 'alice from tenant t1 searches Books by title, with a valid token.', sqli: 'An attacker with a valid login puts SQL into a filter value: <code>x\' or 1=1 --</code>, hoping to read every row.', nologin: 'Someone calls the service without any login.', mocklogin: 'Someone tries the development mock user <code>alice</code> with basic authentication against the deployed app.', tenant: `erin from tenant t2 reads Books.${prelude}`, bigtop: 'A client asks for a huge page: <code>$top=999999</code>.' }[o.attack],
    simple: { normal: 'A customer looks for one book.', sqli: 'Someone tries to sneak a command into the search box.', nologin: 'Someone knocks without any key.', mocklogin: 'Someone tries a practice key from the test building.', tenant: 'A customer from a second company asks for books.', bigtop: 'Someone asks for everything at once.' }[o.attack] });
  steps.push({ at: 'tls', token: { title: 'HTTPS', meta: 'TLS', pill: 'TLS', lines: ['https:// → router', 'forwarded via HTTP', 'inside the platform'] }, ghosts: g, notes: { tls: 'TLS ended here' }, tables: T(), file: 'config', code: [],
    cap: 'The platform router accepts HTTPS and forwards to the app via HTTP. The app\'s HTTP endpoint is only accessible for the router.', simple: 'The request comes through the fenced gate over a sealed line.' });

  const through = (outcome, cap, simple, at = 'authn') => ({ outcome, cap, simple, at });
  // authentication
  let user = a.who;
  if (o.auth === 'dummy') {
    user = a.who || 'dummy';
    steps.push({ at: 'authn', token: { title: 'auth', meta: 'dummy', pill: 'dummy', lines: ['"kind": "dummy"', 'passes all checks'] }, ghosts: g, notes: { authn: 'Dummy: no real check' }, tables: T(), file: 'config', code: ['"kind": "dummy"'],
      cap: 'The production profile was changed to <code>dummy</code>, a strategy that creates a user that passes all authorization checks. It\'s meant for development only.', simple: 'The guard was told to wave everyone through.' });
  } else if (!a.who || (a.mock && o.auth !== 'mocked')) {
    steps.push({ at: 'authn', token: { title: 'auth', meta: o.auth, pill: '401', lines: [a.mock ? 'basic auth: not a JWT' : 'no credentials', `kind: ${o.auth}`] }, ghosts: g, notes: { authn: 'Rejects' }, tables: T(), file: 'config', code: [`"kind": "${o.auth}"`],
      cap: a.mock ? 'Mock users are a development feature, deactivated in the production profile by default. The <code>jwt</code> strategy only accepts a valid token, so the login fails.' : 'All CAP endpoints are authenticated by default, and there are no credentials to check.',
      simple: 'The guard turns the visitor away at the door.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401', 'Unauthorized'] }, ghosts: g, dim: ['authz', 'adapter', 'handler'], notes: { authz: 'Not run', adapter: 'Not run', handler: 'Not run' }, tables: T(), file: 'config', code: [],
      cap: 'The request ends with <code>401</code>. No data was touched.', simple: 'Blocked. Nothing inside was reached.' });
    return { steps, outcome: 'Blocked: 401', files, tone: 'ok' };
  } else if (a.mock) {
    steps.push({ at: 'authn', token: { title: 'auth', meta: 'mocked', pill: 'alice', lines: ['"kind": "mocked"', 'in production!', 'user alice, tenant t1'], em: [1] }, ghosts: g, notes: { authn: 'Accepts a mock user' }, tables: T(), file: 'config', code: ['"kind": "mocked"'],
      cap: 'Mock users were enabled for production by hand. capire warns: do not manually enable features for production that are disabled by the production profile. Anyone who knows the pre-defined name <code>alice</code> is now alice.', simple: 'The practice key opens the real door.' });
  } else {
    steps.push({ at: 'authn', token: { title: 'auth', meta: o.auth, pill: a.who, lines: ['valid token', `user ${a.who}, tenant ${a.tenant}`] }, ghosts: g, notes: { authn: `${a.who}, ${a.tenant}` }, tables: T(), file: 'config', code: [`"kind": "${o.auth}"`],
      cap: `The token is valid: user <code>${a.who}</code> of tenant <code>${a.tenant}</code>.`, simple: `The guard checks the badge: ${a.who}, from company ${a.tenant}.` });
  }
  steps.push({ at: 'authz', token: { title: 'check', meta: '@requires', pill: 'passes', lines: ["needs 'authenticated-user'", o.auth === 'dummy' ? 'dummy user passes' : `${user} has it`] }, ghosts: g, notes: { authz: 'Passes' }, tables: T(), file: 'model', code: ["@(requires: 'authenticated-user')"],
    cap: o.auth === 'dummy' ? 'The dummy user passes <code>@requires</code> as well.' : `<code>${user}</code> is authenticated, which is all this service requires.`, simple: 'The room key fits.' });

  // adapter
  let sql, params, adapterCap, adapterSimple;
  const lim = max || 1000;
  if (o.attack === 'normal') { sql = ['SELECT ID, title, stock', 'FROM Books', 'WHERE title = ?']; params = "['Catweazle']"; adapterCap = 'The OData adapter turns <code>$filter</code> into CQN. The value becomes a parameter of a prepared statement.'; adapterSimple = 'The desk copies the title into the right box of the form.'; }
  else if (o.attack === 'sqli') { sql = ['SELECT ID, title, stock', 'FROM Books', 'WHERE title = ?']; params = "[\"x' or 1=1 --\"]"; adapterCap = 'The whole text <code>x\' or 1=1 --</code> is one value. CQL statements are transformed into prepared statements, so the value is bound as a parameter and never becomes part of the SQL.'; adapterSimple = 'The desk copies the sneaky text into the title box, where it\'s just a strange title.'; }
  else if (o.attack === 'bigtop') { sql = ['SELECT ID, title, stock', 'FROM Books', `LIMIT ${lim}`]; params = '[]'; adapterCap = `READ results are truncated to the maximum page size, regardless of <code>$top</code>: ${max ? `<code>@cds.query.limit</code> max ${max}` : 'by default 1,000 records max'}.`; adapterSimple = `However many are asked for, at most ${lim} come per page.`; }
  else { sql = ['SELECT ID, title, stock', 'FROM Books']; params = '[]'; adapterCap = 'The OData adapter turns the URL into a CQN query.'; adapterSimple = 'The desk fills in the form.'; }
  steps.push({ at: 'adapter', token: { title: 'CQN, prepared', meta: 'parameters', pill: 'CQN', lines: [...sql, ...(params !== '[]' ? [params] : [])], em: o.attack === 'sqli' ? [3] : o.attack === 'bigtop' ? [2] : [] }, ghosts: g, notes: { adapter: o.attack === 'sqli' ? 'Value bound as parameter' : o.attack === 'bigtop' ? `Capped at ${lim}` : 'URL to CQN' }, tables: T(), file: 'model', code: max && o.attack === 'bigtop' ? ['@cds.query.limit'] : [],
    cap: adapterCap, simple: adapterSimple });

  // custom code: the closure cache
  const tnt = a.tenant || 't1';
  if (o.cache && a.after) {
    steps.push({ at: 'handler', token: { title: 'books', meta: 'closure variable', pill: 'cached', lines: ['if (books) return books', 'set by alice, tenant t1', ...T1.map((b) => `${b.ID}  ${b.title}`)], em: [1] }, ghosts: g, notes: { handler: 'Returns another tenant\'s data' }, tables: T('t2'), file: 'impl', code: ['if (books) return books'],
      cap: '<code>books</code> lives in the closure of the service implementation, so it\'s shared by all tenants and concurrent requests. It still holds what alice read in tenant t1, and erin gets it without the database being asked.',
      simple: 'A note left on the shared desk by the first company is handed to the second one.' });
    steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: 't1 data', lines: ['value: books of tenant t1!', ...T1.map((b) => `${b.ID}  ${b.title}  ${b.stock}`)], em: [0] }, ghosts: g, tables: T('t2'), file: 'impl', code: [],
      cap: 'erin of tenant t2 sees tenant t1\'s stock. capire: make sure custom code doesn\'t break tenant data isolation or leak data across concurrent requests.', simple: 'The second company saw the first company\'s shelf.' });
    return { steps, outcome: 'Leaked t1 data', files, tone: 'fail' };
  }
  steps.push({ at: 'handler', token: { title: 'req', meta: 'cds.context', pill: tnt, lines: [['tenant', `'${tnt}'`], ['user', `'${user}'`]] }, ghosts: g, notes: { handler: o.cache ? 'Cache empty: next()' : 'Keeps no state' }, tables: T(), file: 'impl', code: o.cache ? ['return books = await next()'] : [],
    cap: o.cache ? 'The closure variable is still empty, so the handler calls <code>next()</code>. It stores the result for whoever comes next, which is the problem.' : 'Your handler keeps no state of its own. Request data travels with <code>cds.context</code>, down the call stack.',
    simple: o.cache ? 'The staff member writes the answer on the shared desk for later.' : 'The staff member keeps nothing on a shared desk.' });
  const rows = rowsOf(tnt);
  const hit = o.attack === 'normal' ? rows.filter((b) => b.title === 'Catweazle') : o.attack === 'sqli' ? [] : rows;
  steps.push({ at: 'db', token: { title: 'statement', meta: `${tnt} container`, pill: 'SELECT', lines: [...sql, ...(params !== '[]' ? [params] : [])] }, ghosts: g, active: ['handler'], tables: T(tnt, { hi: hit.map((b) => b.ID) }), file: 'impl', code: [],
    cap: `The statement runs in tenant ${tnt}'s own container. ${o.attack === 'sqli' ? 'No title equals <code>x\' or 1=1 --</code>, so no row matches.' : `${hit.length} row${hit.length === 1 ? '' : 's'} match.`}`,
    simple: o.attack === 'sqli' ? 'No book has that strange title, so nothing is found.' : `The ${tnt} storeroom is opened, and only that one.` });
  const outcome = o.attack === 'sqli' ? 'Safe: 0 rows' : o.attack === 'bigtop' ? `Safe: capped at ${lim}` : o.attack === 'tenant' ? 'Safe: own tenant only' : (o.attack === 'nologin' || o.attack === 'mocklogin') ? 'Got through' : '200 OK';
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: outcome.startsWith('Got') ? 'got in' : '200 OK', lines: [`value: ${hit.length} book${hit.length === 1 ? '' : 's'}`, ...hit.map((b) => `${b.ID}  ${b.title}`)] }, ghosts: g, tables: T(tnt), file: 'impl', code: [],
    cap: outcome === 'Got through' ? 'The attacker gets the data. Every safeguard after authentication trusted a user that should never have existed in production.' : outcome.startsWith('Safe') ? `The client gets <code>200 OK</code>, but the attack achieved nothing: ${o.attack === 'sqli' ? 'the injected text was only a value' : o.attack === 'bigtop' ? 'the page size is capped' : 'erin only sees tenant t2\'s rows'}.` : 'The client gets the matching book.',
    simple: outcome === 'Got through' ? 'The intruder got in and read the shelf.' : outcome.startsWith('Safe') ? 'The answer comes back, and the trick didn\'t work.' : 'The customer gets the book.' });
  return { steps, outcome, files, tone: outcome === 'Got through' ? 'fail' : 'ok' };
}

const DEF = { attack: 'normal', auth: 'jwt', cache: false, limitMax: '' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  normal: run({}),
  sqli: run({ attack: 'sqli' }),
  nologin: run({ attack: 'nologin' }),
  mocklogin: run({ attack: 'mocklogin' }),
  tenant: run({ attack: 'tenant' }),
  leak: run({ attack: 'tenant', cache: true }),
};

export function mountProductSecurity(stage) {
  return mountScene(stage, 'ps', {
    actors: ACTORS,
    label: 'A request through the safeguards',
    files: [{ id: 'config', label: 'package.json', lang: 'js', code: configFor('jwt') }, { id: 'model', label: 'cat-service.cds', lang: 'cds', code: modelFor(0) }, { id: 'impl', label: 'cat-service.js', lang: 'js', code: implFor(false) }],
    codeLabel: 'Config, model and implementation',
    scenarios: SCEN,
    lab: {
      summary: 'Pick an attack, loosen a safeguard',
      intro: 'Choose what the client tries, then change a setting capire warns about and run it again. The flow shows which station stops it, or that nothing does.',
      fields: [
        { id: 'attack', label: 'The client tries', type: 'select', options: [['normal', 'A normal search'], ['sqli', 'SQL in a filter value'], ['nologin', 'No login at all'], ['mocklogin', 'Mock user alice in production'], ['tenant', 'erin (t2) reads after alice (t1)'], ['bigtop', '$top=999999']] },
        { id: 'auth', label: 'Production strategy', type: 'select', options: [['jwt', 'jwt (default)'], ['mocked', 'mocked, enabled by hand'], ['dummy', 'dummy, enabled by hand']] },
        { id: 'limitMax', label: '<code>@cds.query.limit</code> max', type: 'number', hint: 'Empty: the default of 1,000' },
        { id: 'cache', label: 'Keep <code>books</code> in a closure variable (capire\'s bad example)', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'SQL in a filter value', values: { attack: 'sqli' }, expect: 'Safe: 0 rows', note: 'Values are bound as parameters of prepared statements.' },
        { label: 'No login', values: { attack: 'nologin' }, expect: 'Blocked: 401', note: 'All endpoints are authenticated by default.' },
        { label: 'Mock user, jwt', values: { attack: 'mocklogin' }, expect: 'Blocked: 401', note: 'Mock users are off in the production profile.' },
        { label: 'Mock user, mocked by hand', values: { attack: 'mocklogin', auth: 'mocked' }, expect: 'Got through', note: 'Don\'t enable development features for production.' },
        { label: 'No login, dummy', values: { attack: 'nologin', auth: 'dummy' }, expect: 'Got through', note: '<code>dummy</code> passes all authorization checks.' },
        { label: 'Second tenant', values: { attack: 'tenant' }, expect: 'Safe: own tenant only', note: 'Each tenant\'s container is isolated.' },
        { label: 'Second tenant, closure cache', values: { attack: 'tenant', cache: true }, expect: 'Leaked t1 data', note: 'capire\'s bad example leaks data across tenants.' },
        { label: 'Huge page, limit 100', values: { attack: 'bigtop', limitMax: 100 }, expect: 'Safe: capped at 100', note: 'The maximum limit applies regardless of <code>$top</code>.' },
      ],
      challenges: [
        { id: 'ps-leak', title: 'Stop the leak',
          task: 'erin from tenant t2 sees tenant t1\'s books. Make her see only her own tenant\'s rows.',
          start: { attack: 'tenant', cache: true }, outcome: 'Safe: own tenant only',
          check: (v) => (v.attack === 'tenant' ? true : 'Keep erin reading after alice.'),
          hint: 'Where does the shared state live?', solution: { attack: 'tenant', cache: false },
          done: 'Don\'t put non-static variables in the closures of your service implementations: request data travels with <code>cds.context</code>.' },
        { id: 'ps-mock', title: 'Close the practice door',
          task: 'The mock user <code>alice</code> gets into the deployed app. Make that attempt end in <code>Blocked: 401</code>.',
          start: { attack: 'mocklogin', auth: 'mocked' }, outcome: 'Blocked: 401',
          check: (v) => (v.attack === 'mocklogin' ? true : 'Keep the mock user attempt.'),
          hint: 'What does the production profile use by default?', solution: { attack: 'mocklogin', auth: 'jwt' },
          done: 'Mock users are deactivated in the production profile by default; leave it that way.' },
        { id: 'ps-page', title: 'Cap the page size',
          task: 'A client asks for <code>$top=999999</code>. Make that request return at most 50 records per page.',
          start: { attack: 'bigtop' }, outcome: 'Safe: capped at 50',
          check: (v) => (v.attack === 'bigtop' ? true : 'Keep the huge page request.'),
          hint: 'Which annotation sets the maximum limit, regardless of <code>$top</code>?', solution: { attack: 'bigtop', limitMax: 50 },
          done: 'capire: the maximum limit defines the maximum number of items that can get retrieved, regardless of <code>$top</code>. Without it, READ results are truncated to 1,000 records max.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Why can\'t <code>x\' or 1=1 --</code> in a <code>$filter</code> value read every row?', options: ['The router filters it out', 'CQL becomes prepared statements with bound parameters', 'SQLite ignores comments'], answer: 1,
        why: 'CQL statements are transformed into prepared statements, so values derived from user input never become part of the SQL text.' },
      { q: 'When is injection still possible with CQL?', options: ['Never', 'When the query structure, like entity or columns, comes from user input'], answer: 1,
        why: 'capire: injections are still possible via CQL when the query structure is based on user input. Validate it, for example against a positive list.' },
      { q: 'What does the App Router\'s login mean for your CAP endpoints?', options: ['They can skip authentication', 'Authentication is still mandatory'], answer: 1,
        why: 'The Application Router endpoints don\'t hide CAP endpoints in the service backend. Hence, authentication is still mandatory for CAP microservices.' },
      { q: 'What do READ results get by default, without a limit annotation?', options: ['No limit', 'Truncated to 1,000 records max'], answer: 1,
        why: 'By default, the generic handlers for READ requests automatically truncate result sets to a size of 1,000 records max.' },
      { q: 'Are CAP services and entities authorized by default?', options: ['Yes, every entity needs a role', 'No, developers need to design and test access rules'], answer: 1,
        why: 'capire: by default, CAP services and entities aren\'t authorized. Application developers need to design and test access rules according to the business need.' },
    ],
    quizHref: PS,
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
