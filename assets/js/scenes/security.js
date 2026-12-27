// Scene: Security guide as an actor flow. A user (one of the pre-defined mock users, your own
// mock user, or nobody) sends a request; the mocked authentication strategy resolves a cds.User;
// the @requires check on the service and the @restrict check on Orders decide; for instance-based
// privileges the where condition is attached to the query, so only matching rows are read, and
// UPDATE or DELETE on a row outside the filter is rejected.
// Every run, the five buttons included, comes from one simulation of capire's rules
// (guides/security/authentication, authorization, cap-users; node.js/authentication):
//  - a privilege is met if all its properties are fulfilled; a restriction passes if one is met;
//  - filters of met privileges are combined with OR; levels of the hierarchy with AND;
//  - where: READ result filter, UPDATE and DELETE reject condition (404 vs 403 for single rows);
//  - in non-production, unrestricted services aren't authenticated; restricted ones reject
//    anonymous users with 401.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const AUTHZ = 'https://cap.cloud.sap/docs/guides/security/authorization';
const ORDERS = [
  { ID: 1, item: 'Wuthering Heights', buyer: 'alice' },
  { ID: 2, item: 'The Raven', buyer: 'bob' },
  { ID: 3, item: 'Catweazle', buyer: 'carol' },
];

// pre-defined mock users shipped with @sap/cds (node.js/authentication#mock-users)
const USERS = {
  alice: { tenant: 't1', roles: ['admin'] },
  bob: { tenant: 't1', roles: ['cds.ExtensionDeveloper'] },
  carol: { tenant: 't1', roles: ['admin', 'cds.ExtensionDeveloper', 'cds.UIFlexDeveloper'] },
  fred: { tenant: 't2', roles: [] },
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 150,
    info: { what: 'Whoever sends the request. With mocked authentication, the browser logs in as one of the mock users, like <code>alice</code>, or sends no credentials at all.',
      like: 'A visitor at a library door, who may or may not show a library card.',
      capire: 'Mock users require basic authentication, hence sending the same request on behalf of mock user <code>alice</code> (no password) returns successfully (HTTP response <code>200</code>).',
      code: 'curl http://alice:@localhost:4004/odata/v4/admin/Books', href: 'https://cap.cloud.sap/docs/guides/security/authentication#mock-user-authentication' } },
  { id: 'srv', kind: 'service', title: 'CustomerService', sub: 'cds watch, development', grow: 3.6,
    info: { what: 'The service from the model. The checks below come from annotations in the model, not from code you write: CAP\'s generic service providers enforce them.',
      like: 'A library with its rules written on the wall. The staff follow the rules, so nobody invents them anew for each visitor.',
      capire: 'This guide explains how to restrict access to data by adding respective declarations to CDS models, that are then enforced by CAP\'s generic service providers.', href: AUTHZ },
    stations: [
      { id: 'auth', title: 'auth', code: 'mocked', does: 'Finds out who sent the request',
        info: { what: 'Finds out who is asking. The <code>mocked</code> strategy checks the login against the mock users and fills <code>req.user</code> with the user\'s ID, tenant and roles.',
          like: 'The desk that checks your library card and writes your name and member type on a slip.',
          capire: 'In essence, authentication verifies the user\'s identity and validates the presented claims, such as granted roles and tenant membership.',
          code: '"cds": { "requires": { "auth": "mocked" } }', href: 'https://cap.cloud.sap/docs/node.js/authentication#mocked' } },
      { id: 'requires', title: '@requires', code: 'service', does: 'Checks the role the service requires',
        info: { what: 'The check on the whole service: the user needs one of the listed (pseudo) roles. With <code>authenticated-user</code>, anyone who logged in passes.',
          like: 'A sign on the front door: "members only". It doesn\'t care which shelf you want.',
          capire: 'You can use the <code>@requires</code> annotation to control which (pseudo-)role a user requires to access a resource:',
          code: "service CustomerService @(requires: 'authenticated-user') {…}", href: `${AUTHZ}#requires` } },
      { id: 'restrict', title: '@restrict', code: 'Orders', does: 'Checks the privileges on Orders',
        info: { what: 'The check on the entity. It holds a list of privileges, each with <code>grant</code> (which events), <code>to</code> (which roles) and an optional <code>where</code> filter. The request passes if at least one privilege is met.',
          like: 'A list of rules at one shelf: "staff may read and change everything", "members may read their own loans".',
          capire: 'A request passes such a restriction if at least one of the privileges is met.',
          code: '{ grant:<events>, to:<roles>, where:<filter-condition> }', href: `${AUTHZ}#restrict-annotation` } },
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Runs the query, with any filter attached',
        info: { what: 'CAP\'s built-in handler that runs the query. When a met privilege has a <code>where</code>, the filter is attached to the query here, so the database only returns the allowed rows.',
          like: 'A librarian who fetches only the books on your own loan list, even if you asked for "all books".',
          capire: 'At runtime you\'ll find filter predicates attached to the appropriate CQN queries matching the instance-based condition.', href: `${AUTHZ}#instance-based-auth` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.4, min: 240, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The database with the orders. It answers whatever query it gets, so the filter has to be in the query already.', like: 'The stacks behind the desk.' },
    table: { name: 'Orders', key: 'ID', columns: ['ID', 'item', 'buyer'], rows: ORDERS,
      info: { what: 'Sample orders. <code>buyer</code> holds the ID of the user who placed the order, which a <code>where: (buyer = $user)</code> filter compares with the request\'s user.',
        like: 'Loan cards, each with the borrower\'s name on it.' } } },
];

/* ---------- input parsing ---------- */

const EVENTS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'WRITE', '*'];
const WHERES = { '': null, 'buyer = $user': (r, u) => r.buyer === u, "buyer = 'alice'": (r) => r.buyer === 'alice' };
const list = (s) => String(s ?? '').split(',').map((x) => x.trim().replace(/^'(.*)'$/, '$1')).filter(Boolean);
const q = (s) => `'${s}'`;
const verb = (ev) => ({ READ: 'read', CREATE: 'add', UPDATE: 'change', DELETE: 'delete' }[ev]);

function parsePriv(n, grant, to, where) {
  const g = list(grant);
  const t = list(to);
  if (!g.length) {
    if (t.length || where) throw new LabError(`Privilege ${n} has no grant. Give it events, like READ or WRITE, or clear its to and where to switch it off.`);
    return null;
  }
  const bad = g.filter((x) => !EVENTS.includes(x));
  if (bad.length) throw new LabError(`Privilege ${n}: ${bad.join(', ')} isn't an event here. Use READ, CREATE, UPDATE, DELETE, WRITE or *, in capitals. Orders has no actions in this example.`);
  if (t.some((x) => !/^[\w.-]+$/.test(x))) throw new LabError(`Privilege ${n}: write roles as plain names separated by commas, like admin, Vendor.`);
  if (!(where in WHERES)) throw new LabError('Pick one of the where conditions offered.');
  return { n, grant: g, to: t, where };
}

function grantsEvent(p, ev) {
  return p.grant.includes('*') || p.grant.includes(ev) || (p.grant.includes('WRITE') && ['CREATE', 'UPDATE', 'DELETE'].includes(ev));
}

/* ---------- the model and config as code ---------- */

function privCode(p) {
  const g = p.grant.length === 1 ? q(p.grant[0]) : `[${p.grant.map(q).join(',')}]`;
  const t = p.to.length ? `, to: ${p.to.length === 1 ? q(p.to[0]) : `[${p.to.map(q).join(',')}]`}` : '';
  const w = p.where ? `, where: (${p.where})` : '';
  return `{ grant: ${g}${t}${w} }`;
}
function modelFor(v, privs) {
  const head = v.requires ? `service CustomerService @(requires: '${v.requires}') {` : 'service CustomerService {';
  const ent = privs.length
    ? ['  entity Orders @(restrict: [', ...privs.map((p, i) => `    ${privCode(p)}${i < privs.length - 1 ? ',' : ''}`), '  ]) {/*...*/}']
    : ['  entity Orders {/*...*/}'];
  return [head, ...ent, '}'].join('\n');
}
function authFor(v) {
  const L = ['"cds": {', '  "requires": {', '    "auth": "mocked"', '  }', '}', '', '// pre-defined mock users, shipped with @sap/cds', '  "users": {',
    '    "alice": { "tenant": "t1", "roles": [ "admin" ] },', '    "bob":   { "tenant": "t1", "roles": [ "cds.ExtensionDeveloper" ] },',
    '    "carol": { "tenant": "t1", "roles": [ "admin", "cds.ExtensionDeveloper", "cds.UIFlexDeveloper" ] },', '    "fred":  { "tenant": "t2", "features": [ "isbn" ] },',
    '    ...', '    "*":     true //> all other logins are allowed as well', '  }'];
  if (v.user === 'dan') {
    L.push('', '// your own mock user, merged with the defaults', '"auth": { "kind": "mocked", "users": {', `  "dan": { "roles": [ ${list(v.roles).map((r) => `"${r}"`).join(', ')} ] }`, '}}');
  }
  return L.join('\n');
}

/* ---------- the simulation ---------- */

const short = (r) => `${r.ID}  ${r.buyer}`;
const rowsTxt = (n) => `${n} row${n === 1 ? '' : 's'}`;

function simulate(v) {
  const m = String(v.target).trim().match(/^\/?Orders(?:\((\d+)\))?$/);
  if (!m) throw new LabError('Use Orders, or Orders(1), Orders(2), Orders(3) for one order. This example only has the Orders entity.');
  const key = m[1] !== undefined ? Number(m[1]) : null;
  const method = v.method;
  const ev = { GET: 'READ', POST: 'CREATE', PATCH: 'UPDATE', DELETE: 'DELETE' }[method];
  if (!ev) throw new LabError('Pick GET, POST, PATCH or DELETE.');
  if ((ev === 'UPDATE' || ev === 'DELETE') && key === null) throw new LabError(`${method} needs one order: add the key, for example Orders(2).`);
  if (ev === 'CREATE' && key !== null) throw new LabError('POST creates a new order: send it to Orders, without a key.');
  const row = key === null ? null : ORDERS.find((r) => r.ID === key);
  if (key !== null && !row) throw new LabError(`There is no order ${key}. Pick 1, 2 or 3: this simulation doesn't model missing rows.`);
  if (!['', 'authenticated-user', 'admin', 'any', 'Vendor'].includes(v.requires)) throw new LabError('Pick one of the @requires values offered.');
  const privs = [parsePriv(1, v.p1grant, v.p1to, v.p1where), parsePriv(2, v.p2grant, v.p2to, v.p2where)].filter(Boolean);

  const who = v.user;
  if (!['alice', 'bob', 'carol', 'fred', 'dan', 'anonymous'].includes(who)) throw new LabError('Pick one of the users offered.');
  const anon = who === 'anonymous';
  const own = who === 'dan' ? list(v.roles) : anon ? [] : USERS[who].roles;
  if (who === 'dan' && own.some((x) => !/^[\w.-]+$/.test(x))) throw new LabError("Write dan's roles as plain names separated by commas, like Vendor, admin.");
  if (who === 'dan' && own.some((x) => ['authenticated-user', 'any', 'system-user', 'internal-user'].includes(x))) throw new LabError('Pseudo roles are added by the runtime, not assigned by user administrators. Give dan business roles, like Vendor or admin.');
  const roles = anon ? ['any'] : [...own, 'authenticated-user', 'any'];
  const has = (r) => roles.includes(r);
  const uid = anon ? 'anonymous' : who;
  const restricted = !!v.requires || privs.length > 0;
  const allowsAny = (!v.requires || v.requires === 'any') && privs.every((p) => !p.to.length || p.to.includes('any'));
  if (anon && restricted && allowsAny) throw new LabError("Every rule here lets 'any' user in. capire doesn't say whether mocked authentication then asks an anonymous user to log in, so this case isn't modelled. Add a role to @requires or to a privilege.");

  const model = modelFor(v, privs);
  const T = (x = {}, rows = ORDERS) => ({ db: { rows, ...x } });
  const path = key === null ? '/Orders' : `/Orders(${key})`;
  const http = { title: 'HTTP request', meta: method, pill: `${method} ${path}`,
    lines: ['/odata/v4/', 'customer/', path.slice(1), ...(ev === 'UPDATE' ? ['{"item":"Eleonora"}'] : ev === 'CREATE' ? ['{"item":"Eleonora",', ` "buyer":"${anon ? 'anonymous' : who}"}`] : []), anon ? 'no credentials' : `auth: ${who}:`] };
  http.em = [http.lines.length - 1];
  const g = { user: { ...http, title: 'Sent', em: [] } };
  const userTok = anon
    ? { title: 'req.user', meta: 'cds.User.default', pill: 'anonymous', lines: ["'anonymous'", 'cds.User.', '  Anonymous', 'roles: any'] }
    : { title: 'req.user', meta: 'cds.User', pill: who, lines: [['id', q(who)], ...(USERS[who] ? [['tenant', q(USERS[who].tenant)]] : []), 'roles:', ...(own.length ? own.map((r) => `  ${r.length > 15 ? `${r.slice(0, 14)}…` : r}`) : ['  (none assigned)']), 'authenticated-', 'user'] };
  const userCode = who === 'dan' ? '"dan":' : `"${who}":`;
  const S = [];
  const done = (outcome, summary) => ({ steps: S, outcome, summary, model, auth: authFor(v) });

  S.push({ at: 'user', token: http, tables: T(), file: 'auth', code: anon ? ['"auth": "mocked"'] : [userCode],
    cap: anon ? `Someone sends <code>${method} ${path}</code> without any credentials.` : `The browser sends <code>${method} ${path}</code> on behalf of mock user <code>${who}</code>. Mock users require basic authentication; ${USERS[who] ? 'pre-defined ones need no password.' : 'all other logins are allowed as well.'}`,
    simple: anon ? 'Someone who isn\'t logged in sends a request.' : `${who} logs in and asks to ${verb(ev)} ${key === null ? (ev === 'CREATE' ? 'a new order' : 'the orders') : `order ${key}`}.` });

  // authentication
  if (!restricted) {
    S.push({ at: 'auth', token: { title: 'no checks', meta: 'unrestricted', pill: 'open', lines: ['no @requires,', 'no @restrict'] }, ghosts: g, notes: { auth: 'Not needed here' }, tables: T(), file: 'model', code: ['service CustomerService'],
      cap: 'Nothing in the service is restricted. By default, CDS services have no access control, and in non-production profile, endpoints derived from unrestricted CDS services are not authenticated.',
      simple: 'No rules are written anywhere, so nobody checks who is asking.' });
  } else if (anon) {
    S.push({ at: 'auth', token: userTok, ghosts: g, notes: { auth: 'No credentials' }, tables: T(), file: 'auth', code: ['"auth": "mocked"'],
      cap: 'The service is restricted, so the mocked strategy expects basic authentication. There are no credentials, so the request couldn\'t be authenticated.',
      simple: 'The service has rules, so the desk asks for a login. There is none.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized', 'missing authentication'] }, ghosts: g,
      dim: ['requires', 'restrict', 'generic'], notes: { auth: 'Rejected', requires: 'Not reached', restrict: 'Not reached', generic: 'Not reached' }, tables: T(), file: 'auth', code: ['"auth": "mocked"'],
      cap: 'The result is a <code>401</code> error response, indicating that the anonymous user has been rejected due to missing authentication. The database is never asked.',
      simple: 'The answer is "please log in first" (401). The orders are never looked at.' });
    return done('401 Unauthorized', 'Rejected due to missing authentication.');
  } else {
    S.push({ at: 'auth', token: userTok, ghosts: g, notes: { auth: 'Authenticated' }, tables: T(), file: 'auth', code: ['"auth": "mocked"', userCode],
      cap: `The mocked strategy finds <code>${who}</code> and fills <code>cds.context.user</code>. On successful authentication, the runtime adds the pseudo role <code>authenticated-user</code>.`,
      simple: `The desk checks the login: it's ${who}, ${own.length ? `with the role${own.length > 1 ? 's' : ''} ${own.join(', ')}` : 'with no special roles'}.` });
  }

  // @requires
  if (!v.requires) {
    S.push({ at: 'requires', token: restricted ? { ...userTok, pill: 'none' } : { title: 'no checks', meta: 'unrestricted', pill: 'none', lines: ['nothing to check'] }, ghosts: g, notes: { requires: 'None on the service' }, tables: T(), file: 'model', code: ['service CustomerService'],
      cap: 'The service has no <code>@requires</code>, so there is nothing to check at this level.', simple: 'The front door has no sign, so everyone may come in.' });
  } else if (has(v.requires)) {
    S.push({ at: 'requires', token: userTok, ghosts: g, notes: { requires: 'Passes' }, tables: T(), file: 'model', code: [`@(requires: '${v.requires}')`],
      cap: `The service-level <code>@requires: '${v.requires}'</code> check passes: <code>${uid}</code> has <code>${v.requires}</code>. All authorization checks of the hierarchy need to be passed, so the entity check comes next.`,
      simple: `The front door says "${v.requires} only", and ${uid} is one, so in they go.` });
  } else {
    S.push({ at: 'requires', token: userTok, ghosts: g, notes: { requires: `Lacks ${v.requires}` }, tables: T(), file: 'model', code: [`@(requires: '${v.requires}')`],
      cap: `The service requires <code>${v.requires}</code>, and <code>${uid}</code> doesn't have it.`, simple: `The front door says "${v.requires} only", and ${uid} isn't one.` });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403 Forbidden'] }, ghosts: g, dim: ['restrict', 'generic'],
      notes: { requires: 'Rejected', restrict: 'Not reached', generic: 'Not reached' }, tables: T(), file: 'model', code: [`@(requires: '${v.requires}')`],
      cap: 'The request is rejected as forbidden. The entity check and the database are never reached.', simple: 'The answer is "not allowed" (403). The orders are never looked at.' });
    return done('403 Forbidden', `@requires: '${v.requires}' isn't met.`);
  }

  // @restrict
  let filters = null; // null: no filter; else the where texts of the met privileges, combined with OR
  if (!privs.length) {
    S.push({ at: 'restrict', token: { title: 'privileges', meta: `${ev} Orders`, pill: 'none', lines: ['no @restrict', 'on Orders'] }, ghosts: g, notes: { restrict: 'None on Orders' }, tables: T(), file: 'model', code: ['entity Orders'],
      cap: restricted ? 'Orders has no <code>@restrict</code>. Without authorization modeling, authenticated users have access to all entities.' : 'Orders has no <code>@restrict</code> either.',
      simple: 'The shelf has no extra rules.' });
  } else {
    const evals = privs.map((p) => {
      const evOk = grantsEvent(p, ev);
      const toOk = !p.to.length || p.to.some(has);
      return { p, evOk, met: evOk && toOk };
    });
    const lines = evals.flatMap(({ p, evOk, met }) => [`${p.n}: ${p.grant.join(',')}${p.to.length ? ` to ${p.to.join(',')}` : ''}`,
      met ? `  met${p.where ? ', + where' : ', no where'}` : `  not met: ${!evOk ? `no ${ev}` : 'role'}`]);
    const met = evals.filter((x) => x.met);
    const codeLines = privs.map(privCode);
    if (!met.length) {
      S.push({ at: 'restrict', token: { title: 'privileges', meta: `${ev} Orders`, pill: 'none met', lines, em: lines.map((_, i) => i).filter((i) => i % 2) }, ghosts: g, notes: { restrict: 'No privilege met' }, tables: T(), file: 'model', code: codeLines,
        cap: `A privilege is met only if all its properties are fulfilled for the current request. ${evals.map(({ p, evOk }) => `Privilege ${p.n} ${evOk ? `grants <code>${ev}</code>, but only to <code>${p.to.join('</code>, <code>')}</code>` : `doesn't grant <code>${ev}</code>`}`).join('; ')}. None is met.`,
        simple: `None of the shelf's rules lets ${uid} ${verb(ev)} orders.` });
      S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403 Forbidden'] }, ghosts: g, dim: ['generic'],
        notes: { restrict: 'Rejected', generic: 'Not reached' }, tables: T(), file: 'model', code: codeLines,
        cap: 'The request is rejected as forbidden. The generic handler never runs, and the table stays as it is.', simple: 'The answer is "not allowed" (403). Nothing in the table changes.' });
      return done('403 Forbidden', 'No privilege is met.');
    }
    const free = met.filter((x) => !x.p.where);
    filters = free.length ? null : met.map((x) => x.p.where);
    if (filters && ev === 'CREATE') throw new LabError(`For CREATE, the Node.js runtime supports only simple static where expressions that don't have any reference to the model. "${filters[0]}" refers to buyer, so this case isn't modelled. Grant CREATE in a privilege without where.`);
    S.push({ at: 'restrict', token: { title: 'privileges', meta: `${ev} Orders`, pill: filters ? 'where' : 'met', lines, em: lines.map((_, i) => i).filter((i) => /^ {2}met/.test(lines[i])) }, ghosts: g,
      notes: { restrict: `Privilege ${met.map((x) => x.p.n).join(' and ')} met` }, tables: T(), file: 'model', code: met.map((x) => privCode(x.p)),
      cap: filters
        ? `A request passes if at least one privilege is met: privilege ${met.map((x) => x.p.n).join(' and ')} ${met.length > 1 ? 'are' : 'is'}, with a <code>where</code> condition${filters.length > 1 ? ' each, combined with OR' : ''}.${filters.some((w) => w.includes('$user')) ? ` <code>$user</code> is replaced with <code>${q(uid)}</code>.` : ''} This is instance-based access control.`
        : `A request passes if at least one privilege is met. Privilege ${free[0].p.n} is met and has no filter condition. Filter conditions of matched privileges are combined with OR, so no filter applies.`,
      simple: filters ? `A rule lets ${uid} in, but only for orders where ${filters.join(' or ').replace(/\$user/g, uid)}.` : `A rule lets ${uid} ${ev === 'READ' ? 'see every order' : verb(ev)}, with no limits.` });
  }

  // generic handler and database
  const test = (r) => !filters || filters.some((w) => WHERES[w](r, uid));
  const whereSql = filters ? filters.map((w) => w.replace('$user', q(uid))).join(' OR ') : '';
  const qLines = (head) => [head, key !== null ? `from Orders[${key}]` : 'from Orders', ...(filters ? ['where', `  ${whereSql}`] : ['no filter'])];
  const whereCode = filters ? filters.map((w) => `where: (${w})`) : ['entity Orders'];

  if (ev === 'CREATE') {
    const rows = [...ORDERS, { ID: 4, item: 'Eleonora', buyer: uid }];
    S.push({ at: 'generic', token: { title: 'req.query', meta: 'CQN', pill: 'INSERT', lines: ['INSERT into Orders', "{ item: 'Eleonora',", `  buyer: '${uid}' }`] }, ghosts: g, notes: { generic: 'Serves CREATE' }, tables: T(), file: 'model', code: ['entity Orders'],
      cap: 'The generic handler serves the create.', simple: 'CAP\'s built-in handler adds the new order.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Orders', `[4, 'Eleonora', '${uid}']`] }, ghosts: g, active: ['generic'], tables: T({ fresh: [4] }, rows), file: 'model', code: [],
      cap: 'A new row is stored with the item and buyer from the request body.', simple: 'A fourth order appears in the table.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201', lines: ['201 Created'] }, ghosts: g, tables: T({}, rows), file: 'model', code: [],
      cap: 'The browser learns the order was created.', simple: 'The answer is "created" (201).' });
    return done('201 Created');
  }

  if (ev === 'READ') {
    const hits = (key !== null ? [row] : ORDERS).filter(test);
    S.push({ at: 'generic', token: { title: 'req.query', meta: 'CQN', pill: 'SELECT', lines: qLines('SELECT'), em: filters ? [2, 3] : [] }, ghosts: g, notes: { generic: filters ? 'Filter attached' : 'Serves READ' }, tables: T(), file: 'model', code: whereCode,
      cap: filters ? 'At runtime the filter predicate is attached to the query. For <code>READ</code>, the condition acts as a result filter.' : 'The generic handler serves the read. No authorization filter is attached to the query.',
      simple: filters ? 'The built-in handler adds the rule to the question, so the database can only answer with allowed orders.' : 'The built-in handler asks the database, with nothing added.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'SELECT', lines: ['SELECT … FROM Orders', ...(key !== null ? [`WHERE ID = ${key}`] : []), ...(filters ? [`${key !== null ? 'AND' : 'WHERE'} ${whereSql}`] : [])], em: filters ? [key !== null ? 2 : 1] : [] }, ghosts: g, active: ['generic'],
      tables: T({ hi: hits.map((r) => r.ID) }), file: 'model', code: [],
      cap: hits.length ? `${hits.length === ORDERS.length ? 'All three rows match and light up.' : `Only ${hits.length === 1 ? `row ${hits[0].ID} matches and lights up` : `${hits.length} rows match and light up`}.`}${filters && key === null && hits.length < ORDERS.length ? ' The other orders are excluded from the result.' : ''}`
        : `Order ${key} exists, but with the filter no row matches.`,
      simple: hits.length ? `The database finds ${hits.length === 1 ? 'one order' : `${hits.length} orders`}.` : 'The database finds nothing that matches.' });
    S.push({ at: 'db:back', token: { title: 'Rows', meta: rowsTxt(hits.length), pill: rowsTxt(hits.length), lines: hits.length ? hits.map(short) : ['no matching row'] }, ghosts: g, active: ['generic'], tables: T(), file: 'model', code: [],
      cap: hits.length ? 'The matching rows come back.' : 'Nothing comes back.', simple: hits.length ? 'The orders come back out.' : 'Nothing comes back.' });
    if (key !== null && !hits.length) {
      S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '404', pill: '404', lines: ['404 Not Found'] }, ghosts: g, tables: T(), file: 'model', code: [],
        cap: 'Requests targeting a single entity the user isn\'t authorized for return <code>404 - Not Found</code>, not <code>403 - Forbidden</code>. Make sure keys aren\'t efficiently enumerable, so nobody learns which orders exist.',
        simple: 'The answer is "not found" (404), so nobody learns that this order exists.' });
      return done('404 Not Found', 'The where filter excluded the row.');
    }
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [key !== null ? '1 order' : `value: ${hits.length} order${hits.length === 1 ? '' : 's'}`] }, ghosts: g, tables: T(), file: 'model', code: [],
      cap: `<code>${uid}</code> gets ${hits.length === ORDERS.length ? 'every order' : `${hits.length} order${hits.length === 1 ? '' : 's'}`}. No custom code was involved.`,
      simple: `${uid} gets ${hits.length === ORDERS.length ? 'all the orders' : hits.length === 1 ? 'one order' : `${hits.length} orders`}.` });
    return done(`200 OK, ${rowsTxt(hits.length)}`);
  }

  // UPDATE or DELETE on one row
  const ok = test(row);
  S.push({ at: 'generic', token: { title: 'req.query', meta: 'CQN', pill: ev, lines: qLines(ev), em: filters ? [2, 3] : [] }, ghosts: g, notes: { generic: filters ? 'Reject condition' : `Serves ${ev}` }, tables: T(), file: 'model', code: whereCode,
    cap: filters ? `For <code>${ev}</code>, the <code>where</code> condition acts as a reject condition. The runtime checks whether order ${key} meets it.` : `The generic handler serves the ${ev === 'UPDATE' ? 'update' : 'delete'}. No authorization filter applies.`,
    simple: filters ? `CAP checks whether order ${key} is one ${uid} may ${verb(ev)}.` : `The built-in handler goes on to ${verb(ev)} the order.` });
  if (filters) {
    S.push({ at: 'db', token: { title: 'SQL', meta: 'check', pill: 'COUNT', lines: ['SELECT COUNT … FROM Orders', `WHERE ID = ${key}`, `AND ${whereSql}`], em: [2] }, ghosts: g, active: ['generic'], tables: T({ hi: ok ? [key] : [] }), file: 'model', code: [],
      cap: `Conditions that reference business data are verified with a <code>COUNT</code> for <code>UPDATE</code>/<code>DELETE</code>. ${ok ? `Order ${key} matches.` : `Order ${key} doesn't match: its buyer is <code>${row.buyer}</code>.`}`,
      simple: ok ? `Order ${key} matches the rule, so it's allowed.` : `Order ${key} doesn't match the rule: it's ${row.buyer}'s.` });
    if (!ok) {
      S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403 Forbidden'] }, ghosts: g, tables: T(), file: 'model', code: whereCode,
        cap: 'To allow the UI to distinguish between not found and forbidden, the runtime rejects <code>UPDATE</code> and <code>DELETE</code> requests to single entities with forbidden. The row stays unchanged.',
        simple: 'The answer is "not allowed" (403). The order stays as it was.' });
      return done('403 Forbidden', 'The row fails the where condition.');
    }
  }
  if (ev === 'UPDATE') {
    const rows = ORDERS.map((r) => (r.ID === key ? { ...r, item: 'Eleonora' } : r));
    S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Orders', "SET item = 'Eleonora'", `WHERE ID = ${key}`] }, ghosts: g, active: ['generic'], tables: T({ cells: { [key]: ['item'] }, old: { [key]: { item: row.item } } }, rows), file: 'model', code: [],
      cap: `Row ${key} changes.`, simple: `Order ${key} gets its new item.` });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['the updated order'] }, ghosts: g, tables: T({}, rows), file: 'model', code: [],
      cap: 'The browser gets the updated order back.', simple: 'The answer is "done" (200).' });
    return done('200 OK');
  }
  const rest = ORDERS.filter((r) => r.ID !== key);
  S.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: 'DELETE', lines: ['DELETE FROM Orders', `WHERE ID = ${key}`] }, ghosts: g, active: ['generic'], tables: T({ struck: [key] }), file: 'model', code: [],
    cap: `Row ${key} is removed.`, simple: `Order ${key} is taken out of the table.` });
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '204', pill: '204', lines: ['204 No Content'] }, ghosts: g, tables: T({}, rest), file: 'model', code: [],
    cap: 'The browser learns the order was deleted.', simple: 'The answer is "done, nothing to send back" (204).' });
  return done('204 No Content');
}

/* ---------- presets and the five buttons ---------- */

const DEFAULTS = { user: 'bob', roles: 'Vendor', method: 'GET', target: 'Orders', requires: 'authenticated-user',
  p1grant: 'READ, WRITE', p1to: 'admin', p1where: '', p2grant: 'READ', p2to: '', p2where: 'buyer = $user' };

const PRESETS = [
  { label: 'bob reads all orders', values: {}, expect: '200 OK, 1 row', note: 'Privilege 2 is met for any user, and its <code>where</code> is attached to the query: bob only sees his own order.' },
  { label: 'alice, admin, reads all', values: { user: 'alice' }, expect: '200 OK, 3 rows', note: 'Privilege 1 is met and has no filter. Filters of met privileges are combined with OR, so no filter applies.' },
  { label: "bob reads alice's order", values: { target: 'Orders(1)' }, expect: '404 Not Found', note: 'Non-matching rows are excluded from the result, so a single-entity request returns 404, not 403.' },
  { label: 'bob changes his order', values: { method: 'PATCH', target: 'Orders(2)' }, expect: '403 Forbidden', note: '<code>WRITE</code> is granted to <code>admin</code> only, and privilege 2 grants <code>READ</code> only: no privilege is met.' },
  { label: '... with UPDATE granted', values: { method: 'PATCH', target: 'Orders(2)', p2grant: 'READ, UPDATE' }, expect: '200 OK', note: 'Now privilege 2 is met for <code>UPDATE</code>, and order 2 meets <code>buyer = $user</code>.' },
  { label: "... on alice's order", values: { method: 'PATCH', target: 'Orders(1)', p2grant: 'READ, UPDATE' }, expect: '403 Forbidden', note: 'For <code>UPDATE</code> the <code>where</code> is a reject condition: a single-entity update outside it is rejected with forbidden.' },
  { label: 'Not logged in', values: { user: 'anonymous' }, expect: '401 Unauthorized', note: 'The service is restricted, so the anonymous user is rejected due to missing authentication.' },
  { label: 'No rules at all', values: { user: 'anonymous', requires: '', p1grant: '', p1to: '', p2grant: '', p2where: '' }, expect: '200 OK, 3 rows', note: 'By default, CDS services have no access control; in development, unrestricted endpoints aren\'t even authenticated.' },
];
const BUTTONS = {
  alice: { user: 'alice' },
  bob: {},
  one: { target: 'Orders(1)' },
  patch: { method: 'PATCH', target: 'Orders(2)' },
  anon: { user: 'anonymous' },
};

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
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let steps = S.bob.steps;
  const code = codePanel(stage.querySelector('#sc-code'), [
    { id: 'model', label: 'srv/customer-service.cds', lang: 'cds', code: S.bob.model },
    { id: 'auth', label: 'package.json', lang: 'js', code: S.bob.auth },
  ], { label: 'Model and authentication configuration' });
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Security checks' });
  const load = (r) => {
    code.setCode('model', r.model);
    code.setCode('auth', r.auth);
    steps = r.steps;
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
    summary: 'Pick the user, the request and the grants',
    intro: 'Pick who sends the request, what it asks for, and the <code>@requires</code> and <code>@restrict</code> rules. Then see which checks pass, which filter is added and which rows come back.',
    fields: [
      { id: 'user', label: 'User', type: 'select', options: [['alice', 'alice: admin'], ['bob', 'bob: cds.ExtensionDeveloper'], ['carol', 'carol: admin and more'], ['fred', 'fred: no roles'], ['dan', 'dan: your own mock user'], ['anonymous', 'nobody, not logged in']] },
      { id: 'roles', label: "dan's roles", type: 'text', hint: 'Comma-separated. Only used when the user is dan.' },
      { id: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PATCH', 'DELETE'] },
      { id: 'target', label: 'Target', type: 'text', hint: 'Orders, or Orders(1) to Orders(3)' },
      { id: 'requires', label: 'Service <code>@requires</code>', type: 'select', options: [['', '(none)'], 'authenticated-user', 'admin', 'Vendor', 'any'] },
      { id: 'p1grant', label: 'Privilege 1: <code>grant</code>', type: 'text', hint: 'READ, CREATE, UPDATE, DELETE, WRITE or *. Empty: off.' },
      { id: 'p1to', label: 'Privilege 1: <code>to</code>', type: 'text', hint: 'Roles. Empty means any user.' },
      { id: 'p1where', label: 'Privilege 1: <code>where</code>', type: 'select', options: [['', '(none)'], 'buyer = $user', "buyer = 'alice'"] },
      { id: 'p2grant', label: 'Privilege 2: <code>grant</code>', type: 'text', hint: 'Empty: off.' },
      { id: 'p2to', label: 'Privilege 2: <code>to</code>', type: 'text', hint: 'Roles. Empty means any user.' },
      { id: 'p2where', label: 'Privilege 2: <code>where</code>', type: 'select', options: [['', '(none)'], 'buyer = $user', "buyer = 'alice'"] },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="bob"]').click(); },
    challenges: [
      { id: 'sec-own-update', title: 'Let bob change his own order',
        task: 'bob gets <code>403</code> for <code>PATCH Orders(2)</code>, his own order. Make it pass without giving him a role and without touching privilege 1, so that he still can\'t change anyone else\'s order.',
        start: { method: 'PATCH', target: 'Orders(2)' }, outcome: '200 OK',
        check: (v) => (v.user !== 'bob' ? 'Keep bob as the user.' : String(v.p1to).trim() !== 'admin' || list(v.p1grant).join() !== 'READ,WRITE' ? 'Leave privilege 1 as it was.'
          : simulate({ ...v, target: 'Orders(1)' }).outcome !== '403 Forbidden' ? 'Now bob could also change alice\'s order 1. Keep a where condition on the privilege that grants UPDATE.' : true),
        hint: 'Privilege 2 already filters on <code>buyer = $user</code>. Which event does it grant?',
        solution: { p2grant: 'READ, UPDATE' },
        done: 'A privilege is met if all its properties are fulfilled. Privilege 2 now grants <code>UPDATE</code> to any user, and its <code>where</code> acts as a reject condition for <code>UPDATE</code>: order 2 passes, alice\'s order 1 would get <code>403</code>.' },
      { id: 'sec-vendor-all', title: 'Vendors read every order',
        task: 'dan is your own mock user with the role <code>Vendor</code>. He sees no orders. Let Vendors read all orders, while bob still sees only his own.',
        start: { user: 'dan', roles: 'Vendor' }, outcome: '200 OK, 3 rows',
        check: (v) => (v.user !== 'dan' || !list(v.roles).includes('Vendor') ? 'Keep dan, with the role Vendor.' : (() => { try { return simulate({ ...v, user: 'bob' }).outcome === '200 OK, 1 row' ? true : 'Now bob sees more than his own order.'; } catch (e) { return 'With these rules, bob\'s request can\'t run.'; } })()),
        hint: 'A request passes if at least one privilege is met, and a met privilege without <code>where</code> means no filter.',
        solution: { p1to: 'admin, Vendor' },
        done: 'Privilege 1 now grants <code>READ</code> and <code>WRITE</code> to <code>admin</code> or <code>Vendor</code>. Filter conditions of matched privileges are combined with OR, so for dan no filter applies; bob only meets privilege 2 and keeps its filter.' },
      { id: 'sec-admins-only', title: 'Close the service to non-admins',
        task: 'Make bob\'s <code>GET Orders</code> fail at the service level, before the entity check is reached, while alice, an admin, still reads all three orders.',
        start: {}, outcome: '403 Forbidden',
        check: (v, r) => (v.user !== 'bob' ? 'Keep bob as the user.' : !/@requires/.test(r.summary || '') ? 'It failed, but not at the service level. Use the service check.' : simulate({ ...v, user: 'alice' }).outcome !== '200 OK, 3 rows' ? 'alice should still read all three orders.' : true),
        hint: 'The service-level check is <code>@requires</code>.',
        solution: { requires: 'admin' },
        done: 'All authorization checks of the hierarchy need to be passed (logical AND). bob lacks <code>admin</code>, so <code>@requires</code> rejects him and <code>@restrict</code> is never reached.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Orders has two privileges: <code>{ grant: [\'READ\',\'WRITE\'], to: \'admin\' }</code> and <code>{ grant: \'READ\', where: (buyer = $user) }</code>. alice is an admin. Which orders does she read?', options: ['Only her own', 'All of them', 'None'], answer: 1,
      why: 'A request passes if at least one privilege is met, and the filter conditions of matched privileges are combined with OR. Privilege 1 has no filter, so OR-ing it with the where leaves no filter at all.' },
    { q: 'bob may read only his own orders. He asks for <code>GET /Orders(1)</code>, which is alice\'s. What does he get?', options: ['403 Forbidden', '404 Not Found', 'The order'], answer: 1,
      why: 'Non-matching instances are excluded from the result, so a request targeting a single entity the user isn\'t authorized for returns <code>404 - Not Found</code>, not <code>403 - Forbidden</code>.' },
    { q: 'The service has <code>@requires: \'authenticated-user\'</code> and the entity has a <code>@restrict</code>. How are the two combined?', options: ['Either one is enough (OR)', 'Both must pass (AND)', 'The entity one replaces the service one'], answer: 1,
      why: 'Restrictions on different levels of the model hierarchy are combined with logical AND: all authorization checks of the hierarchy need to be passed.' },
    { q: 'A privilege is <code>{ grant: \'WRITE\', to: \'Vendor\' }</code>. A Vendor sends <code>DELETE</code>. Is the privilege met?', options: ['Yes, WRITE covers DELETE', 'No, DELETE must be listed'], answer: 0,
      why: '<code>WRITE</code> is a virtual event for all standard CDS events with write semantic: <code>CREATE</code>, <code>DELETE</code>, <code>UPDATE</code> and <code>UPSERT</code>.' },
  ], { href: AUTHZ });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
