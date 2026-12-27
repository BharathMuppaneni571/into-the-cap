// Scene: Security guide as an actor flow. A user (one of the pre-defined mock users, or nobody)
// sends a request; the mocked authentication strategy resolves a cds.User; the @requires check
// on the service and the @restrict check on Orders decide; for instance-based privileges the
// where condition is attached to the query, so only matching rows are read.
// Model, mock users and behaviour follow capire (guides/security/authentication,
// guides/security/authorization, guides/security/cap-users, node.js/authentication).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const MODEL = `service CustomerService @(requires: 'authenticated-user') {
  entity Orders @(restrict: [
    { grant: ['READ','WRITE'], to: 'admin' },
    { grant: 'READ', where: (buyer = $user) }
  ]) {/*...*/}
}`;

const AUTH = `"cds": {
  "requires": {
    "auth": "mocked"
  }
}

// pre-defined mock users, shipped with @sap/cds
  "users": {
    "alice": { "tenant": "t1", "roles": [ "admin" ] },
    "bob":   { "tenant": "t1", "roles": [ "cds.ExtensionDeveloper" ] },
    ...
    "*":     true //> all other logins are allowed as well
  }`;

const ORDERS = [
  { ID: 1, item: 'Wuthering Heights', buyer: 'alice' },
  { ID: 2, item: 'The Raven', buyer: 'bob' },
  { ID: 3, item: 'Catweazle', buyer: 'carol' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 150 },
  { id: 'srv', kind: 'service', title: 'CustomerService', sub: 'cds watch, development', grow: 3.6, stations: [
    { id: 'auth', title: 'auth', code: 'mocked' },
    { id: 'requires', title: '@requires', code: 'service' },
    { id: 'restrict', title: '@restrict', code: 'Orders' },
    { id: 'generic', title: 'on', code: 'generic handler' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.4, min: 240, inCaption: 'SQL in', outCaption: 'Rows out',
    table: { name: 'Orders', key: 'ID', columns: ['ID', 'item', 'buyer'], rows: ORDERS } },
];

const USERS = {
  alice: { lines: [['id', "'alice'"], ['tenant', "'t1'"], 'roles:', '  admin', '  authenticated-', '  user'], login: 'alice:' },
  bob: { lines: [['id', "'bob'"], ['tenant', "'t1'"], 'roles:', '  cds.Extension…', '  authenticated-', '  user'], login: 'bob:' },
};

function steps(k) {
  const S = [];
  const T = (x = {}) => ({ db: { rows: ORDERS, ...x } });
  const who = k === 'alice' ? 'alice' : k === 'anon' ? null : 'bob';
  const method = k === 'patch' ? 'PATCH' : 'GET';
  const path = k === 'one' ? '/Orders(1)' : k === 'patch' ? '/Orders(2)' : '/Orders';
  const http = { title: 'HTTP request', meta: method, pill: `${method} ${path}`, lines: ['/odata/v4/', 'customer/', path.slice(1), ...(k === 'patch' ? ['{"item":"…"}'] : []), who ? `auth: ${USERS[who].login}` : 'no credentials'], em: [k === 'patch' ? 4 : 3] };
  const g = { user: { ...http, title: 'Sent', em: [] } };
  const user = who ? { title: 'req.user', meta: 'cds.User', pill: who, lines: USERS[who].lines } : { title: 'req.user', meta: 'cds.User.default', pill: 'anonymous', lines: ["'anonymous'", 'cds.User.', '  Anonymous', 'roles: any'] };

  S.push({ at: 'user', token: http, tables: T(), file: 'auth', code: [],
    cap: who ? `The browser sends <code>${method} ${path}</code> on behalf of mock user <code>${who}</code>. Mock users require basic authentication; pre-defined ones need no password.`
      : `Someone sends <code>GET ${path}</code> without any credentials.` });
  S.push({ at: 'auth', token: user, ghosts: g, notes: { auth: who ? 'Authenticated' : 'No credentials' }, tables: T(), file: 'auth', code: who ? ['"auth": "mocked"', `"${who}":`] : ['"auth": "mocked"'],
    cap: who ? `The mocked strategy, the default during development, finds <code>${who}</code> among the mock users and fills <code>cds.context.user</code>. On successful authentication the runtime adds the pseudo role <code>authenticated-user</code>.`
      : 'The request couldn\'t be authenticated, so the framework uses <code>cds.User.default</code> as fallback, which points to <code>cds.User.Anonymous</code>.' });
  if (!who) {
    S.push({ at: 'requires', token: { ...user, em: [3] }, ghosts: g, notes: { requires: 'Not authenticated' }, tables: T(), file: 'model', code: ["@(requires: 'authenticated-user')"],
      cap: 'The service requires the pseudo role <code>authenticated-user</code>. Anonymous users don\'t have it.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized', 'missing authentication'] }, ghosts: g,
      dim: ['restrict', 'generic'], notes: { requires: 'Rejected', restrict: 'Not reached', generic: 'Not reached' }, tables: T(), file: 'model', code: ["@(requires: 'authenticated-user')"],
      cap: 'The result is a <code>401</code> error response, indicating that the anonymous user has been rejected due to missing authentication. The database is never asked.' });
    return S;
  }
  S.push({ at: 'requires', token: { ...user, em: [4, 5] }, ghosts: g, notes: { requires: 'Passes' }, tables: T(), file: 'model', code: ["@(requires: 'authenticated-user')"],
    cap: `The service-level <code>@requires</code> check passes: <code>${who}</code> has <code>authenticated-user</code>. All authorization checks of the hierarchy need to be passed, so the entity check comes next.` });

  if (k === 'alice') {
    S.push({ at: 'restrict', token: { title: 'privileges', meta: 'READ Orders', pill: 'admin', lines: ['1: to admin', '  met, no where', '2: where buyer', '  met too, OR', '= no filter'], em: [0, 1, 4] }, ghosts: g,
      notes: { restrict: 'Privilege 1 met' }, tables: T(), file: 'model', code: ["{ grant: ['READ','WRITE'], to: 'admin' }"],
      cap: 'A request passes if at least one privilege is met. <code>alice</code> has role <code>admin</code>, so the first privilege is met, and it has no filter condition. Filter conditions of matched privileges are combined with OR, so she may read all orders.' });
    S.push({ at: 'generic', token: { title: 'req.query', meta: 'CQN', pill: 'SELECT', lines: ['SELECT', 'from Orders', 'no filter'] }, ghosts: g, notes: { generic: 'Serves READ' }, tables: T(), file: 'model', code: ['entity Orders'],
      cap: 'The generic handler serves the read. No authorization filter is attached to the query.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, item, buyer', 'FROM Orders'] }, ghosts: g, active: ['generic'], tables: T({ hi: [1, 2, 3] }), file: 'model', code: [],
      cap: 'All three rows match and light up.' });
    S.push({ at: 'db:back', token: { title: 'Rows', meta: '3 rows', pill: '3 rows', lines: ['1  alice', '2  bob', '3  carol'] }, ghosts: g, active: ['generic'], tables: T(), file: 'model', code: [],
      cap: 'The three orders come back.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: 3 orders'] }, ghosts: g, tables: T(), file: 'model', code: [],
      cap: '<code>alice</code> sees every order.' });
    return S;
  }

  if (k === 'patch') {
    S.push({ at: 'restrict', token: { title: 'privileges', meta: 'UPDATE Orders', pill: 'none met', lines: ['1: WRITE to', '  admin only', '2: READ only', 'none is met'], em: [3] }, ghosts: g,
      notes: { restrict: 'No privilege met' }, tables: T(), file: 'model', code: ["{ grant: ['READ','WRITE'], to: 'admin' }", "{ grant: 'READ', where: (buyer = $user) }"],
      cap: 'A privilege is met only if all its properties are fulfilled. <code>WRITE</code> is granted to <code>admin</code> only, and the second privilege grants <code>READ</code> only: even his own order is read-only for <code>bob</code>.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403 Forbidden'] }, ghosts: g,
      dim: ['generic'], notes: { restrict: 'Rejected', generic: 'Not reached' }, tables: T(), file: 'model', code: ["{ grant: 'READ', where: (buyer = $user) }"],
      cap: 'The request is rejected as forbidden. The generic handler never runs and the row stays unchanged.' });
    return S;
  }

  S.push({ at: 'restrict', token: { title: 'privileges', meta: 'READ Orders', pill: 'where', lines: ['1: to admin', '  not met', '2: READ, any', '  where', "  buyer='bob'"], em: [3, 4] }, ghosts: g,
    notes: { restrict: 'Privilege 2 met' }, tables: T(), file: 'model', code: ["{ grant: 'READ', where: (buyer = $user) }"],
    cap: '<code>bob</code> isn\'t <code>admin</code>, but the second privilege applies to any user for <code>READ</code>. Its <code>where</code> condition replaces <code>$user</code> with his ID: instance-based access control.' });
  S.push({ at: 'generic', token: { title: 'req.query', meta: 'CQN', pill: 'SELECT', lines: ['SELECT', k === 'one' ? 'from Orders[1]' : 'from Orders', 'where', "  buyer='bob'"], em: [2, 3] }, ghosts: g, notes: { generic: 'Filter attached' }, tables: T(), file: 'model', code: ['where: (buyer = $user)'],
    cap: 'At runtime the filter predicate is attached to the query. For <code>READ</code>, the condition acts as a result filter.' });
  if (k === 'one') {
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT … FROM Orders', 'WHERE ID = 1', "AND buyer = 'bob'"], em: [2] }, ghosts: g, active: ['generic'], tables: T({ struck: [] }), file: 'model', code: [],
      cap: 'Order 1 exists, but it\'s <code>alice</code>\'s. With the filter, no row matches.' });
    S.push({ at: 'db:back', token: { title: 'Rows', meta: '0 rows', pill: '0 rows', lines: ['no matching row'] }, ghosts: g, active: ['generic'], tables: T(), file: 'model', code: [],
      cap: 'Nothing comes back.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '404', pill: '404', lines: ['404 Not Found'] }, ghosts: g, tables: T(), file: 'model', code: [],
      cap: 'Requests targeting a single entity the user isn\'t authorized for return <code>404 - Not Found</code>, not <code>403 - Forbidden</code>. Avoid efficiently enumerable keys, so nobody learns which orders exist.' });
    return S;
  }
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT ID, item, buyer', 'FROM Orders', "WHERE buyer = 'bob'"], em: [2] }, ghosts: g, active: ['generic'], tables: T({ hi: [2] }), file: 'model', code: [],
    cap: 'Only the row with <code>buyer = \'bob\'</code> lights up. The other orders are excluded from the result.' });
  S.push({ at: 'db:back', token: { title: 'Rows', meta: '1 row', pill: '1 row', lines: ['2  The Raven  bob'] }, ghosts: g, active: ['generic'], tables: T(), file: 'model', code: [],
    cap: 'One order comes back.' });
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: 1 order'] }, ghosts: g, tables: T(), file: 'model', code: [],
    cap: 'Same request, same service, different user: <code>bob</code> sees only his own order. No custom code was involved.' });
  return S;
}

const CASES = ['alice', 'bob', 'one', 'patch', 'anon'];

export function mountSecurity(stage) {
  const host = stage.querySelector('#sc-flow');
  const choices = stage.querySelector('#sc-choices');
  const flow = new Flow(host, { actors: ACTORS, label: 'A request checked by authentication and authorization on its way to the Orders table' });
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', 'Table Orders, scrolls sideways');
    t.before(w);
    w.appendChild(t);
  });
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'bob';
  const code = codePanel(stage.querySelector('#sc-code'), [
    { id: 'model', label: 'srv/customer-service.cds', lang: 'cds', code: MODEL },
    { id: 'auth', label: 'package.json', lang: 'js', code: AUTH },
  ], { label: 'Model and authentication configuration' });
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Security checks' });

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
