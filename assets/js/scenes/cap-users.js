// Scene: CAP-level users and roles. A request carries a login, the mocked authentication
// strategy turns it into a cds.User (id, roles, attr, tenant), and @requires / @restrict
// decide what that user may do with AdminService.Books.
// Model: capire guides/security/cap-users (ManageAuthors / ManageBooks example, pseudo roles,
// reflection) and node.js/authentication (cds.User, mocked users, dummy strategy, cds.User.default).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CU = 'https://cap.cloud.sap/docs/guides/security/cap-users';
const AUTH = 'https://cap.cloud.sap/docs/node.js/authentication';

const MODEL = `service AdminService @(requires: ['ManageAuthors', 'ManageBooks']) {
  entity Books @(restrict: [
    { grant: ['READ'], to: 'ManageAuthors' },
    { grant: ['READ', 'WRITE'], to: 'ManageBooks' } ])
  as projection on my.Books;
  entity Authors @(restrict: [
    { grant: ['READ', 'WRITE'], to: 'ManageAuthors' },
    { grant: ['READ'], to: 'ManageBooks' } ])
  as projection on my.Authors;
}`;

function configFor(kind = 'mocked', custom = null, ams = null) {
  if (kind === 'dummy') return `{
  "cds": {
    "requires": {
      "auth": "dummy"
    }
  }
}`;
  return `{
  "cds": {
    "requires": {
      "auth": {
        "kind": "mocked",
        "users": {
          "author-admin": { "roles": [ "ManageAuthors" ] },
          "book-admin": { "roles": [ "ManageBooks" ] }${custom ? `,\n          "dev": { "roles": [ ${custom.map((r) => `"${r}"`).join(', ')} ] }` : ''}${ams ? `,\n          "${ams}": { "policies": [ "${USERS[ams].policies[0]}" ] }` : ''}
        }
      }
    }
  }
}`;
}

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

// users: the two from package.json, plus pre-defined mock users merged in by @sap/cds
const USERS = {
  'book-admin': { roles: ['ManageBooks'], from: 'package.json' },
  'author-admin': { roles: ['ManageAuthors'], from: 'package.json' },
  alice: { roles: ['admin'], tenant: 't1', from: 'pre-defined' },
  yves: { roles: ['internal-user'], from: 'pre-defined' },
  // AMS local testing (capire cap-users#local-testing): policies assigned to mock users,
  // the @sap/ams plugin decorates user.is with the CAP roles of the policy (basePolicies.dcl)
  'content-manager': { roles: ['ManageAuthors', 'ManageBooks'], policies: ['cap.ContentManager'], from: 'ams' },
  'stock-manager': { roles: ['ManageBooks'], policies: ['cap.StockManager'], from: 'ams' },
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Client', sub: 'browser or HTTP file', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'Whoever calls the service. During development, the login is sent as basic authentication, for example <code>Authorization: Basic book-admin:</code>.',
      like: 'Someone walking up to a shop counter and showing a membership card.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'served by cds watch', grow: 3.2,
    info: { what: 'A CAP service whose model carries <code>@requires</code> and <code>@restrict</code>. CAP checks them before any handler touches the data.',
      like: 'A back office with a door guard, a badge printer and two locked cabinets.',
      capire: 'A successful authentication results in a CAP user representation reflecting the request user in a uniform way.', href: `${CU}#claims` },
    stations: [
      { id: 'auth', title: 'auth', code: 'kind: mocked', does: 'Checks the login against mock users',
        info: { what: 'The authentication strategy from <code>cds.requires.auth</code>. During development it\'s <code>mocked</code>: basic authentication with pre-defined mock users plus the ones you configure.',
          like: 'A guard at the door with a printed guest list.',
          capire: 'This authentication strategy uses basic authentication with pre-defined mock users during development.', code: '"auth": {\n  "kind": "mocked",\n  "users": { ... }\n}', href: `${AUTH}#mocked` } },
      { id: 'cuser', title: 'req.user', code: 'cds.User', does: 'Holds id, roles and tenant',
        info: { what: 'The CAP user built from the login. Handlers read it as <code>req.user</code>, and the tenant as <code>req.tenant</code>. Authorization never looks at the raw login again.',
          like: 'The visitor badge printed at the door: name, which rooms, which company.',
          capire: 'In CAP Node.js, the CAP user of a request is represented by a <code>cds.User</code> object. An instance of <code>cds.User</code> representing the current principal is available from the current request context in <code>req.user</code>.', code: 'srv.before(\'READ\', srv.entities.Books, req => {\n  const { user, tenant } = req\n  // [...]\n})', href: `${CU}#reflection` } },
      { id: 'requires', title: '@requires', code: 'AdminService', does: 'Lets in only two roles',
        info: { what: 'A restriction on the whole service: the user needs <code>ManageAuthors</code> or <code>ManageBooks</code>. Everyone else is stopped here.',
          like: 'A sign on the office door: staff of two teams only.',
          capire: 'You can use the <code>@requires</code> annotation to control which (pseudo-)role a user requires to access a resource.', code: "service AdminService @(requires: ['ManageAuthors', 'ManageBooks'])", href: 'https://cap.cloud.sap/docs/guides/security/authorization#requires' } },
      { id: 'restrict', title: '@restrict', code: 'Books', does: 'Checks the event against the roles',
        info: { what: 'Privileges on the entity: <code>ManageAuthors</code> may only read Books, <code>ManageBooks</code> may read and write them.',
          like: 'A cabinet that everyone in the office may look into, but only one team may change.',
          capire: 'CAP roles, which are defined on CDS resources such as services and entities, down to the events allowed on them, form the basis of static access control.', code: "entity Books @(restrict: [\n  { grant: ['READ'], to: 'ManageAuthors' },\n  { grant: ['READ', 'WRITE'], to: 'ManageBooks' } ])", href: `${CU}#roles` } },
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Reads or writes Books',
        info: { what: 'CAP\'s built-in handler. It only runs once every check above has passed.',
          like: 'The clerk who finally opens the cabinet.' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The database behind the service. A rejected request never reaches it.', like: 'The storeroom behind the office.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'The table behind <code>AdminService.Books</code>.', like: 'The cards inside the locked cabinet.' } } },
];

/* ----- one request, from login to rows: used by the scenarios and the lab ----- */
const URLS = { GET: '/Books', PATCH: '/Books(201)', POST: '/Books', DELETE: '/Books(271)' };
const EVENT = { GET: 'READ', PATCH: 'UPDATE', POST: 'CREATE', DELETE: 'DELETE' };

function parseRoles(text) {
  const list = String(text ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (list.some((r) => !/^[\w.-]+$/.test(r))) throw new LabError('Write role names separated by commas, like ManageBooks, admin. Letters, digits, dots, dashes and underscores only.');
  if (list.length > 4) throw new LabError('Give at most four roles here, so they fit on the card.');
  return list;
}

function simulate(o) {
  const kind = o.kind;
  const method = o.method;
  const event = EVENT[method];
  const url = `/odata/v4/admin${URLS[method]}`;
  const custom = o.user === 'dev' ? parseRoles(o.roles) : null;
  const anon = o.user === 'nobody';
  const known = USERS[o.user] || (custom ? { roles: custom, from: 'package.json' } : null);
  const files = { config: configFor(kind, custom, USERS[o.user]?.from === 'ams' ? o.user : null), model: MODEL };
  const tables = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const body = method === 'PATCH' ? ['{ "stock": 5 }'] : method === 'POST' ? ['{ "ID": 252, "title": "Eleonora",', '  "stock": 555 }'] : [];
  const login = anon ? '(no Authorization header)' : `Authorization: Basic ${o.user}:`;
  const req = { title: 'HTTP request', meta: method, pill: `${method} ${URLS[method]}`, lines: [`${method} ${url.replace('/odata/v4/admin', '/odata/v4/\u200badmin')}`, login, ...body], em: [1] };
  const g = { user: { ...req, title: 'Sent' } };
  const steps = [];
  steps.push({ at: 'user', token: req, tables: tables(), file: 'config', code: [],
    cap: anon ? `The client sends <code>${method} ${URLS[method]}</code> without any login.` : `The client sends <code>${method} ${URLS[method]}</code> and logs in as <code>${o.user}</code> with basic authentication.`,
    simple: anon ? 'Someone asks for books without showing any login.' : `Someone logs in as ${o.user} and asks to ${method === 'GET' ? 'read the books' : method === 'PATCH' ? 'change a book' : method === 'POST' ? 'add a book' : 'delete a book'}.` });

  // authentication
  let user;
  if (kind === 'dummy') {
    user = { id: o.user === 'nobody' ? '(no login needed)' : o.user, roles: ['passes all checks'], dummy: true };
    steps.push({ at: 'auth', token: { title: 'auth', meta: 'dummy', pill: 'dummy', lines: ['"auth": "dummy"', 'creates a user that', 'passes all checks'] }, ghosts: g, notes: { auth: 'Dummy: no real check' }, tables: tables(), file: 'config', code: ['"auth": "dummy"'],
      cap: 'Strategy <code>dummy</code>: it creates a user that passes all authorization checks. capire: it\'s meant for temporarily disabling the <code>@requires</code> and <code>@restrict</code> annotations at development time.',
      simple: 'The guard is on a break: everyone gets a pass that opens every door.' });
  } else if (anon) {
    user = { id: 'anonymous', roles: [], anon: true };
    steps.push({ at: 'auth', token: { title: 'auth', meta: 'mocked', pill: 'no login', lines: ['no Authorization header', '→ cds.User.default', '= cds.User.Anonymous'] }, ghosts: g, notes: { auth: 'No login: default user' }, tables: tables(), file: 'config', code: ['"kind": "mocked"'],
      cap: 'The request couldn\'t be authenticated because the authorization header is missing, so the framework uses <code>cds.User.default</code> as fallback, which points to <code>cds.User.Anonymous</code> by default.',
      simple: 'No login was shown, so CAP treats the visitor as anonymous.' });
  } else {
    user = { id: o.user, ...known };
    const line = known.from === 'pre-defined' ? '"kind": "mocked"' : `"${o.user}":`;
    const ams = known.from === 'ams';
    steps.push({ at: 'auth', token: { title: 'auth', meta: 'mocked', pill: o.user, lines: [`user ${o.user}`, known.from === 'pre-defined' ? 'a pre-defined mock user' : ams ? `policy ${known.policies[0]}` : 'from package.json', ...(ams ? [`@sap/ams adds: ${known.roles.join(', ')}`] : [])] }, ghosts: g, notes: { auth: `Finds ${o.user}` }, tables: tables(), file: 'config', code: [line],
      cap: known.from === 'pre-defined' ? `<code>${o.user}</code> isn't in <code>package.json</code>, but it\'s one of the pre-defined mock users shipped with <code>@sap/cds</code>, which are merged with your configuration.`
        : ams ? `Strategy <code>mocked</code> finds <code>${o.user}</code>, which has the AMS policy <code>${known.policies[0]}</code> assigned. Based on the user\'s assigned policies, the <code>@sap/ams</code> plugin determines the roles (${known.roles.map((r) => `<code>${r}</code>`).join(', ')}) to decorate the <code>user.is</code> function with additional roles.`
          : `Strategy <code>mocked</code> finds <code>${o.user}</code> in the configured mock users.`,
      simple: ams ? `The guard finds ${o.user} on the guest list, and the policy decides which teams the badge counts for.` : `The guard finds ${o.user} on the guest list.` });
  }

  // the CAP user
  const roleLine = user.dummy ? 'is(any role) → true' : user.roles.length ? `roles  ${user.roles.join(', ')}` : 'roles  (none)';
  const cardLines = [['id', `'${user.id}'`], roleLine, ['tenant', user.tenant ? `'${user.tenant}'` : 'undefined'], `is('authenticated-user')  ${user.anon ? 'false' : 'true'}`];
  steps.push({ at: 'cuser', token: { title: 'req.user', meta: 'cds.User', pill: 'req.user', lines: cardLines, em: [1] }, ghosts: g, notes: { cuser: user.anon ? 'Anonymous user' : `${user.id}` }, tables: tables(), file: 'config', code: [],
    cap: user.anon ? '<code>req.user</code> is an anonymous user: no roles, and not an <code>authenticated-user</code>. Pseudo roles are only added on successful authentication.'
      : user.dummy ? '<code>req.user</code> is a user whose <code>is()</code> answers yes to every role, so no check below can stop it.'
        : `<code>req.user</code> is a <code>cds.User</code> with <code>id</code> <code>'${user.id}'</code> and the roles ${user.roles.length ? user.roles.map((r) => `<code>${r}</code>`).join(', ') : 'none'}${user.tenant ? `, and <code>req.tenant</code> is <code>'${user.tenant}'</code>` : ''}. On successful authentication the runtime also adds the pseudo role <code>authenticated-user</code>.`,
    simple: user.anon ? 'The badge says: unknown visitor, no rooms.' : user.dummy ? 'The badge opens every door.' : `The badge says ${user.id}${user.roles.length ? `, allowed as ${user.roles.join(' and ')}` : ', with no team roles'}.` });

  const has = (r) => user.dummy || user.roles.includes(r);
  const reject = (at, status, why, simple, line, notes) => {
    steps.push({ at, token: { title: 'check', meta: at === 'requires' ? '@requires' : '@restrict', pill: status, lines: why.lines }, ghosts: g, notes, tables: tables(), file: 'model', code: [line],
      cap: why.cap, simple });
    const dim = ['requires', 'restrict', 'generic'].slice(['requires', 'restrict', 'generic'].indexOf(at) + 1);
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: status, pill: status, lines: status.startsWith('401') ? ['401', 'login required'] : ['403', 'Forbidden'] }, ghosts: g, dim, notes: { ...notes, ...Object.fromEntries(dim.map((d) => [d, 'Not run'])) }, tables: tables(), file: 'model', code: [],
      cap: `The request is rejected with <code>${status}</code> and the database is never asked.${status.startsWith('401') ? ' With user tracing on (<code>cds.log.levels.auth: "debug"</code>), the log shows <code>[basic] - 401 &gt; login required</code>.' : ''}`,
      simple: status.startsWith('401') ? 'The answer is: please log in first. The books are never touched.' : 'The answer is: not allowed. The books are never touched.' });
    return { steps, outcome: status, files, tone: 'fail' };
  };

  // @requires on the service
  const reqLine = "service AdminService @(requires: ['ManageAuthors', 'ManageBooks'])";
  if (!(has('ManageAuthors') || has('ManageBooks'))) {
    if (user.anon) return reject('requires', '401 Unauthorized', { lines: ['needs ManageAuthors', 'or ManageBooks', 'user: anonymous'], cap: 'The service needs <code>ManageAuthors</code> or <code>ManageBooks</code>. An anonymous user has neither and has never logged in.' }, 'The door needs a team role, and an unknown visitor has none.', reqLine, { requires: 'Fails: not logged in' });
    return reject('requires', '403 Forbidden', { lines: ['needs ManageAuthors', 'or ManageBooks', `user has: ${user.roles.join(', ') || 'none'}`], cap: `The service needs <code>ManageAuthors</code> or <code>ManageBooks</code>. <code>${user.id}</code> has ${user.roles.length ? user.roles.map((r) => `<code>${r}</code>`).join(', ') : 'no roles'}${user.roles.includes('admin') ? ', and <code>admin</code> isn\'t one of the two roles the service requires' : ''}${user.roles.includes('internal-user') ? ': a pseudo role for technical intra-application communication, not one of the two' : ''}.` }, `${user.id} has no role this door asks for.`, reqLine, { requires: 'Fails: role missing' });
  }
  steps.push({ at: 'requires', token: { title: 'check', meta: '@requires', pill: 'passes', lines: ['needs ManageAuthors', 'or ManageBooks', user.dummy ? 'dummy user passes' : `user has: ${user.roles.join(', ')}`], em: [2] }, ghosts: g, notes: { requires: 'Passes' }, tables: tables(), file: 'model', code: [reqLine],
    cap: user.dummy ? 'The dummy user passes <code>@requires</code> without having any real role.' : `<code>${user.id}</code> has ${user.roles.filter((r) => r === 'ManageAuthors' || r === 'ManageBooks').map((r) => `<code>${r}</code>`).join(' and ')}, one of the roles the service requires.`,
    simple: 'The door lets this badge into the office.' });

  // @restrict on Books
  const write = event !== 'READ';
  const okRestrict = write ? has('ManageBooks') : (has('ManageAuthors') || has('ManageBooks'));
  const rLine = write || !has('ManageBooks') && has('ManageAuthors') ? (write ? "{ grant: ['READ', 'WRITE'], to: 'ManageBooks' }" : "{ grant: ['READ'], to: 'ManageAuthors' }") : "{ grant: ['READ', 'WRITE'], to: 'ManageBooks' }";
  if (!okRestrict) {
    return reject('restrict', '403 Forbidden', { lines: [`event ${event} is WRITE`, 'WRITE: ManageBooks only', `user has: ${user.roles.join(', ')}`], cap: `<code>${event}</code> belongs to the virtual event <code>WRITE</code>, which Books grants to <code>ManageBooks</code> only. <code>${user.id}</code> may read Books, but not change them.` }, `${user.id} may look into the cabinet, but not change what\'s inside.`, "{ grant: ['READ'], to: 'ManageAuthors' }", { requires: 'Passed', restrict: `Fails: ${event} not granted` });
  }
  steps.push({ at: 'restrict', token: { title: 'check', meta: '@restrict', pill: 'passes', lines: [`event ${event}${write ? ' (WRITE)' : ''}`, user.dummy ? 'dummy user passes' : `granted to ${write ? 'ManageBooks' : has('ManageBooks') ? 'ManageBooks' : 'ManageAuthors'}`], em: [1] }, ghosts: g, notes: { requires: 'Passed', restrict: 'Passes' }, tables: tables(), file: 'model', code: [rLine],
    cap: user.dummy ? 'The dummy user passes <code>@restrict</code> too.' : `Books grants <code>${write ? 'WRITE' : 'READ'}</code> to <code>${write ? 'ManageBooks' : has('ManageBooks') ? 'ManageBooks' : 'ManageAuthors'}</code>${write ? `, and <code>${event}</code> is one of the write events` : ''}. All checks of the hierarchy passed: service and entity.`,
    simple: write ? 'This badge may change the cabinet, so the request goes on.' : 'This badge may look into the cabinet, so the request goes on.' });

  // the data
  let sql, dbT, rows = BOOKS, status, resLines;
  if (event === 'READ') { sql = ['SELECT ID, title, stock', 'FROM Books']; dbT = tables({ hi: BOOKS.map((b) => b.ID) }); status = '200 OK'; resLines = ['value: 3 books', ...BOOKS.map((b) => `${b.ID}  ${b.title}`)]; }
  else if (event === 'UPDATE') { rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: 5 } : b)); sql = ['UPDATE Books', 'SET stock = ?', 'WHERE ID = ?', '[5, 201]']; dbT = { db: { rows, cells: { 201: ['stock'] }, old: { 201: { stock: 12 } } } }; status = '200 OK'; resLines = ['{ ID: 201,', '  stock: 5, … }']; }
  else if (event === 'CREATE') { rows = [...BOOKS, { ID: 252, title: 'Eleonora', stock: 555 }]; sql = ['INSERT INTO Books', '(ID, title, stock)', "[252, 'Eleonora', 555]"]; dbT = { db: { rows, fresh: [252] } }; status = '201 Created'; resLines = ['{ ID: 252, … }']; }
  else { sql = ['DELETE FROM Books', 'WHERE ID = ?', '[271]']; dbT = { db: { rows: BOOKS, struck: [271] } }; rows = BOOKS.filter((b) => b.ID !== 271); status = '204 No Content'; resLines = ['(no body)']; }
  steps.push({ at: 'generic', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', `'${event}'`], ['user', `'${user.id}'`]] }, ghosts: g, notes: { requires: 'Passed', restrict: 'Passed', generic: `Serves ${event}` }, tables: tables(), file: 'model', code: [],
    cap: `Only now does the generic handler serve <code>${event}</code>.`, simple: 'The clerk opens the cabinet.' });
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: sql[0].split(' ')[0], lines: sql }, ghosts: g, active: ['generic'], tables: dbT, file: 'model', code: [],
    cap: 'The query runs on the database.', simple: event === 'READ' ? 'The books are found.' : 'The table changes.' });
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: status, pill: status, lines: resLines }, ghosts: { ...g, db: { title: 'SQL', meta: 'ran', lines: sql.slice(0, 2) } }, tables: { db: { rows } }, file: 'model', code: [],
    cap: `The client gets <code>${status}</code>.`, simple: `The answer comes back: ${status}.` });
  return { steps, outcome: status, files, tone: 'ok' };
}

const DEF = { user: 'book-admin', method: 'PATCH', kind: 'mocked', roles: 'ManageAuthors' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  books: run({}),
  authors: run({ user: 'author-admin' }),
  read: run({ user: 'author-admin', method: 'GET' }),
  alice: run({ user: 'alice', method: 'GET' }),
  anon: run({ user: 'nobody', method: 'GET' }),
};

export function mountCapUsers(stage) {
  return mountScene(stage, 'cu', {
    actors: ACTORS,
    label: 'From login to CAP user to rows',
    files: [{ id: 'config', label: 'package.json', lang: 'js', code: configFor() }, { id: 'model', label: 'srv/admin-service.cds', lang: 'cds', code: MODEL }],
    codeLabel: 'Configuration and model',
    scenarios: SCEN,
    lab: {
      summary: 'Pick a user, change their roles, switch the strategy',
      intro: 'Log in as one of the mock users, or as <code>dev</code> with roles you type, pick what to do with Books, and run it. The flow, the config and the model follow what you set.',
      fields: [
        { id: 'user', label: 'Log in as', type: 'select', options: [['book-admin', 'book-admin (ManageBooks)'], ['author-admin', 'author-admin (ManageAuthors)'], ['alice', 'alice (pre-defined, admin, t1)'], ['yves', 'yves (pre-defined, internal-user)'], ['content-manager', 'content-manager (AMS policy cap.ContentManager)'], ['stock-manager', 'stock-manager (AMS policy cap.StockManager)'], ['dev', 'dev (roles below)'], ['nobody', 'nobody, no login']] },
        { id: 'roles', label: 'Roles of <code>dev</code>', type: 'text', hint: 'Comma-separated, like ManageBooks' },
        { id: 'method', label: 'Request', type: 'select', options: [['GET', 'GET all Books'], ['PATCH', 'PATCH Books(201)'], ['POST', 'POST a new book'], ['DELETE', 'DELETE Books(271)']] },
        { id: 'kind', label: 'Authentication strategy', type: 'select', options: [['mocked', 'mocked'], ['dummy', 'dummy']] },
      ],
      defaults: DEF,
      presets: [
        { label: 'book-admin PATCHes', values: {}, expect: '200 OK', note: '<code>ManageBooks</code> is granted <code>READ</code> and <code>WRITE</code> on Books.' },
        { label: 'author-admin PATCHes', values: { user: 'author-admin' }, expect: '403 Forbidden', note: '<code>ManageAuthors</code> passes <code>@requires</code> but may only read Books.' },
        { label: 'author-admin reads', values: { user: 'author-admin', method: 'GET' }, expect: '200 OK', note: 'Reading Books is granted to <code>ManageAuthors</code>.' },
        { label: 'alice reads', values: { user: 'alice', method: 'GET' }, expect: '403 Forbidden', note: 'Her <code>admin</code> role isn\'t one the service requires.' },
        { label: 'yves deletes', values: { user: 'yves', method: 'DELETE' }, expect: '403 Forbidden', note: '<code>internal-user</code> is a pseudo role, not <code>ManageAuthors</code> or <code>ManageBooks</code>.' },
        { label: 'No login', values: { user: 'nobody', method: 'GET' }, expect: '401 Unauthorized', note: 'The fallback <code>cds.User.default</code> is anonymous.' },
        { label: 'stock-manager deletes', values: { user: 'stock-manager', method: 'DELETE' }, expect: '204 No Content', note: 'Policy <code>cap.StockManager</code> assigns <code>ManageBooks</code>, so <code>stock-manager</code> can edit Books.' },
        { label: 'dev with ManageBooks', values: { user: 'dev', roles: 'ManageBooks', method: 'DELETE' }, expect: '204 No Content', note: 'The role name is all that counts, not who the user is.' },
        { label: 'Dummy strategy, no login', values: { user: 'nobody', kind: 'dummy', method: 'DELETE' }, expect: '204 No Content', note: '<code>dummy</code> passes all authorization checks. Only for development.' },
      ],
      challenges: [
        { id: 'cu-write', title: 'Let dev add a book',
          task: 'Log in as <code>dev</code> and make <code>POST a new book</code> end in <code>201 Created</code>, using the <code>mocked</code> strategy.',
          start: { user: 'dev', roles: 'ManageAuthors', method: 'POST' }, outcome: '201 Created',
          check: (v) => (v.user === 'dev' && v.kind === 'mocked' && v.method === 'POST' ? true : 'Keep dev, POST and the mocked strategy: change the roles.'),
          hint: 'Which privilege on Books includes <code>WRITE</code>?', solution: { user: 'dev', roles: 'ManageBooks', method: 'POST' },
          done: 'CREATE is a write event, and Books grants <code>WRITE</code> to <code>ManageBooks</code> only.' },
        { id: 'cu-read-only', title: 'Read, but not write',
          task: 'Give <code>dev</code> roles so that <code>GET all Books</code> works but <code>PATCH Books(201)</code> is forbidden. Run the PATCH to prove it.',
          start: { user: 'dev', roles: 'admin', method: 'PATCH' }, outcome: '403 Forbidden',
          check: (v) => {
            if (v.user !== 'dev' || v.kind !== 'mocked' || v.method !== 'PATCH') return 'Keep dev, the mocked strategy and the PATCH.';
            const r = simulate({ ...v, method: 'GET' });
            return r.outcome === '200 OK' ? true : `With these roles even GET ends in ${r.outcome}.`;
          },
          hint: 'The PATCH has to pass <code>@requires</code> and fail at <code>@restrict</code>.', solution: { user: 'dev', roles: 'ManageAuthors', method: 'PATCH' },
          done: '<code>ManageAuthors</code> passes the service\'s <code>@requires</code>, and Books grants it <code>READ</code> only.' },
        { id: 'cu-ams', title: 'A policy instead of a role',
          task: 'Without typing any role, log in as a mock user that only has an AMS policy and make <code>PATCH Books(201)</code> end in <code>200 OK</code>.',
          start: { user: 'author-admin', method: 'PATCH' }, outcome: '200 OK',
          check: (v) => (USERS[v.user]?.from === 'ams' && v.kind === 'mocked' && v.method === 'PATCH' ? true : 'Pick one of the two users with an AMS policy, keep PATCH and the mocked strategy.'),
          hint: 'Both base policies in <code>basePolicies.dcl</code> assign <code>ManageBooks</code>.', solution: { user: 'stock-manager', method: 'PATCH' },
          done: 'capire: mock user <code>stock-manager</code> can edit <code>Books</code>, and <code>content-manager</code> has full access. The <code>@sap/ams</code> plugin injects the CAP roles of the assigned policy, and CAP authorizes as usual.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Which property of <code>req.user</code> corresponds to <code>$user</code> in <code>@restrict</code> annotations?', options: ['<code>user.id</code>', '<code>user.attr</code>', '<code>user.roles</code>'], answer: 0,
        why: 'capire: a user\'s unique ID corresponds to <code>$user</code> in <code>@restrict</code> annotations. Attributes correspond to <code>$user.&lt;x&gt;</code>.' },
      { q: 'A user has <code>ManageAuthors</code> only and sends <code>PATCH Books(201)</code>. Where does it stop?', options: ['At @requires', 'At @restrict', 'It gets through'], answer: 1,
        why: 'All authorization checks of the hierarchy must pass. The service lets <code>ManageAuthors</code> in, but Books grants it only <code>READ</code>.' },
      { q: 'Who adds pseudo roles like <code>authenticated-user</code> to a user?', options: ['A user administrator', 'The runtime, on successful authentication', 'The CDS compiler'], answer: 1,
        why: 'Pseudo roles aren\'t assigned by user administrators, but are added by the runtime automatically on successful authentication.' },
      { q: 'What does <code>cds.User.default</code> point to, unless you override it?', options: ['<code>cds.User.Privileged</code>', '<code>cds.User.Anonymous</code>', 'The first mock user'], answer: 1,
        why: 'If a request couldn\'t be authenticated, the framework uses <code>cds.User.default</code>, which by default points to <code>cds.User.Anonymous</code>.' },
      { q: 'What does <code>cds add xsuaa</code> generate for every role name in the CDS model?', options: ['One scope and one role template with the exact name of the CDS role', 'One role collection per user', 'Nothing: roles must be typed into xs-security.json by hand'], answer: 0,
        why: 'capire: for every role name in the CDS model, one scope and one role template are generated with the exact name of the CDS role.' },
    ],
    quizHref: `${CU}`,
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
