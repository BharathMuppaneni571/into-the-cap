// Scene: multitenancy with @sap/cds-mtxs, as capire's local test drive shows it.
// Two actor flows share one picture of the tenant databases (one SQLite file per tenant):
//  - your terminal runs cds subscribe / upgrade / unsubscribe against the MTX sidecar,
//    whose SaasProvisioningService and DeploymentService create, refresh or drop a tenant database;
//  - alice (tenant t1) and erin (tenant t2) send requests to the bookshop app, and each request
//    is served from its own tenant's database.
// Commands, users, logs and behaviour follow capire, guides/multitenancy and guides/multitenancy/mtxs.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const TERMINAL = `cds watch mtx/sidecar          # first terminal
cds watch --with-mtx           # second terminal

cds subscribe t1 --to http://localhost:4005
cds subscribe t2 --to http://localhost:4005
cds unsubscribe t2 --from http://localhost:4005
cds upgrade t1 --at http://localhost:4005 -u yves:`;

const BEHIND = `POST http://localhost:4005/-/cds/saas-provisioning/subscribe HTTP/1.1
Content-Type: application/json
Authorization: Basic yves:
{ "tenant": "t2" }

POST http://localhost:4005/-/cds/deployment/upgrade HTTP/1.1
Content-Type: application/json
Authorization: Basic yves:
{ "tenant": "t1" }`;

const LOG = `[cds] - POST /-/cds/deployment/subscribe
[mtx] - (re-)deploying SQLite database for tenant: t2
> init from db/init.js
> init from db/data/sap.capire.bookshop-Authors.csv
> init from db/data/sap.capire.bookshop-Books.csv
> init from db/data/sap.capire.bookshop-Books_texts.csv
> init from db/data/sap.capire.bookshop-Genres.csv
/> successfully deployed to ./../../db-t2.sqlite

[mtx] - successfully subscribed tenant t2`;

const AUTH = `[bookshop] cds env requires.auth
{
 kind: 'basic-auth',
 strategy: 'mock',
 users: {
   alice: { tenant: 't1', roles: [ 'admin' ] },
   bob:   { tenant: 't1', roles: [ 'cds.ExtensionDeveloper' ] },
   erin:  { tenant: 't2', roles: [ 'admin', 'cds.ExtensionDeveloper' ] },
   yves:  { roles: [ 'internal-user' ] }
 }
}

[odata|t1] - POST /adminBooks { '$count': 'true', '$select': '... }
[odata|t2] - POST /adminBooks { '$count': 'true', '$select': '... }`;

const TERMINAL_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';

const COLS = ['ID', 'title'];
const CSV = [
  { ID: 201, title: 'Wuthering Heights' },
  { ID: 207, title: 'Jane Eyre' },
  { ID: 251, title: 'The Raven' },
];
const EDITED = 'Wuthering Heights (only in t1)';
const ADDED = { ID: 300, title: 'A new book' };

const DB = {
  id: 'db', kind: 'db', title: 'Tenant databases', sub: 'SQLite, one per tenant', grow: 1.7, min: 270,
  inCaption: 'Into one tenant', outCaption: 'Result out',
  table: { name: 'db-t1.sqlite  Books', key: 'ID', columns: COLS, rows: [] },
};

const ACTORS = {
  cli: [
    { id: 'src', kind: 'app', title: 'Your terminal', sub: 'third terminal', outCaption: 'Runs a command', inCaption: 'Log output', grow: 1.15, min: 210 },
    { id: 'mtx', kind: 'service', title: 'MTX sidecar', sub: 'mtx/sidecar, localhost:4005', grow: 2.2, stations: [
      { id: 'saas', title: 'SaasProvisioning\u200bService', code: '/-/cds/saas-provisioning' },
      { id: 'deploy', title: 'DeploymentService', code: '/-/cds/deployment' },
    ] },
    DB,
  ],
  req: (who) => [
    { id: 'src', kind: 'user', title: who === 'alice' ? 'alice' : 'erin', sub: `Manage Books, tenant ${who === 'alice' ? 't1' : 't2'}`, outCaption: 'Sends a request', inCaption: 'Sees the result', grow: 1.15, min: 210 },
    { id: 'app', kind: 'service', title: 'bookshop app', sub: 'cds watch --with-mtx, :4004', grow: 2.2, stations: [
      { id: 'auth', title: 'mocked auth', code: 'user and tenant' },
      { id: 'admin', title: 'AdminService', code: 'generic handlers' },
    ] },
    DB,
  ],
};

/* ---- the second tenant table and routing into the right one ---- */

function rel(el, base) {
  const r = el.getBoundingClientRect();
  const x = r.left - base.left, y = r.top - base.top;
  return { l: x, t: y, r: x + r.width, b: y + r.height, cx: x + r.width / 2, cy: y + r.height / 2, w: r.width, h: r.height };
}

function addTenantTable(flow, host) {
  const first = host.querySelector('.fl-db .fl-table');
  const t = document.createElement('div');
  t.className = 'fl-table';
  t.dataset.table = 't2';
  t.innerHTML = `<div class="fl-table-name"><code>db-t2.sqlite  Books</code><span class="fl-table-count"></span></div>
    <table><thead><tr>${COLS.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  first.after(t);
  const fake = { id: 't2', table: { name: 'db-t2.sqlite', key: 'ID', columns: COLS, rows: [] } };
  const set = flow.set.bind(flow);
  flow.set = (st) => {
    set(st);
    flow.renderTable(fake, st.tables?.t2);
    host.querySelectorAll('.fl-db .fl-table').forEach((el) => el.classList.toggle('mt-target', st.target === (el.dataset.table === 't2' ? 't2' : 't1')));
  };
  // the query goes into the target tenant's table, not always the first one
  flow.inner = function inner(a, b) {
    const base = this.host.getBoundingClientRect();
    const ra = rel(this.nodes[a].slot, base), rb = rel(this.nodes[b].slot, base);
    const sel = this.target === 't2' ? '[data-table="t2"] tbody' : '[data-table="db"] tbody';
    const tb = this.host.querySelector(sel);
    const pts = [[ra.cx, ra.cy]];
    if (tb) {
      const rt = rel(tb, base);
      const y = this.mode === 'row' ? rt.cy : rt.t + Math.min(rt.h / 2, 40);
      pts.push([ra.cx, y], [rb.cx, y]);
    }
    pts.push([rb.cx, rb.cy]);
    return pts;
  };
}

// the shared highlighter reads the // of a URL as a comment: show URLs as plain code
function unmuteUrls(panel) {
  panel.querySelectorAll('.tk-c').forEach((c) => {
    if (/^\/\/(localhost|[\w-]+\.)/.test(c.textContent)) c.replaceWith(document.createTextNode(c.textContent));
  });
}

/* ---- scenarios ---- */

const T = (t1, t2, x = {}) => ({
  db: { rows: t1, empty: 'No database for t1', ...(x.t1 || {}) },
  t2: { rows: t2, empty: 'No database for t2 yet', ...(x.t2 || {}) },
});
const edited = () => CSV.map((r) => (r.ID === 201 ? { ...r, title: EDITED } : r));

function steps(k) {
  const S = [];
  if (k === 'subscribe') {
    const g = { src: { title: 'Ran', lines: ['cds subscribe t2'] } };
    S.push({ at: 'src', token: { title: 'cds subscribe', meta: 't2', pill: 'subscribe t2', lines: ['cds subscribe t2', '  --to http://localhost:4005'] }, tables: T(CSV, []), file: 'term', code: ['cds subscribe t2'],
      cap: 'Tenant <code>t1</code> is already subscribed and has its own database. In the third terminal, you subscribe tenant <code>t2</code> to the MTX sidecar.' });
    S.push({ at: 'saas', ghosts: g, token: { title: 'POST', meta: 'HTTP', pill: 'POST', lines: ['/-/cds/saas-provisioning', '  /subscribe', ['tenant', '"t2"']], em: [2] }, tables: T(CSV, []), file: 'http', code: [1, 4],
      cap: '<code>cds subscribe</code> sends an HTTP request to the sidecar\'s <code>SaasProvisioningService</code>.' });
    S.push({ at: 'deploy', ghosts: g, token: { title: 'subscribe', meta: 'tenant t2', pill: 'subscribe', lines: ['POST /-/cds/deployment', '  /subscribe', ['tenant', "'t2'"]] }, tables: T(CSV, []), file: 'log', code: [1],
      cap: 'The <code>SaasProvisioningService</code> is a facade for the <code>DeploymentService</code>, which handles <code>subscribe</code> for single tenants.' });
    S.push({ at: 'db', target: 't2', ghosts: g, token: { title: 'deploy', meta: 'SQLite', pill: 'deploy t2', lines: ['(re-)deploying SQLite', 'database for tenant: t2'] }, tables: T(CSV, [], { t2: { empty: 'db-t2.sqlite created, no rows yet' } }), file: 'log', code: [2],
      cap: 'Upon a subscription request, the sidecar creates a new persistent tenant database per tenant, hence keeping tenant data isolated.' });
    S.push({ at: 'db', target: 't2', ghosts: g, token: { title: 'init', meta: 'CSV data', pill: 'init', lines: ['init from db/init.js', 'init from db/data/', '  …-Books.csv'] }, tables: T(CSV, CSV, { t2: { fresh: CSV.map((r) => r.ID) } }), file: 'log', code: [3, 5],
      cap: 'The new database is initialized from the project\'s CSV files, so <code>t2</code> starts with the same sample data as <code>t1</code>, in its own file.' });
    S.push({ at: 'db:back', target: 't2', ghosts: g, token: { title: 'deployed', meta: 't2', pill: 'deployed', lines: ['successfully deployed to', './../../db-t2.sqlite'] }, tables: T(CSV, CSV), file: 'log', code: [8],
      cap: 'Deployment of <code>db-t2.sqlite</code> is done.' });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'log', meta: 'sidecar', pill: 'subscribed', lines: ['[mtx] - successfully', 'subscribed tenant t2'] }, tables: T(CSV, CSV), file: 'log', code: [10],
      cap: 'The sidecar logs <code>successfully subscribed tenant t2</code>. Two tenants, two databases: try alice and erin next.' });
    return S;
  }
  if (k === 'unsubscribe') {
    const g = { src: { title: 'Ran', lines: ['cds unsubscribe t2'] } };
    S.push({ at: 'src', token: { title: 'cds unsubscribe', meta: 't2', pill: 'unsubscribe', lines: ['cds unsubscribe t2', '  --from http://localhost:4005'] }, tables: T(CSV, CSV), file: 'term', code: ['cds unsubscribe t2'],
      cap: 'Both tenants are subscribed. You unsubscribe tenant <code>t2</code> from the sidecar.' });
    S.push({ at: 'saas', ghosts: g, token: { title: 'unsubscribe', meta: 'tenant t2', pill: 'unsubscribe', lines: [['tenant', "'t2'"]] }, tables: T(CSV, CSV), file: 'term', code: ['cds unsubscribe t2'],
      cap: 'The request reaches the <code>SaasProvisioningService</code>, the facade for the <code>DeploymentService</code>.' });
    S.push({ at: 'deploy', ghosts: g, token: { title: 'unsubscribe', meta: 'tenant t2', pill: 'unsubscribe', lines: ['received when a', 'tenant is deleted'] }, tables: T(CSV, CSV), file: 'term', code: ['cds unsubscribe t2'],
      cap: 'The <code>DeploymentService</code> receives <code>unsubscribe</code>, which is received when a tenant is deleted.' });
    S.push({ at: 'db', target: 't2', ghosts: g, token: { title: 'free resources', meta: 'SQLite', pill: 'dispose t2', lines: ['dispose the tenant-', 'specific database'] }, tables: T(CSV, CSV, { t2: { struck: CSV.map((r) => r.ID) } }), file: 'term', code: ['cds unsubscribe t2'],
      cap: 'The implementation frees required resources: the tenant-specific database for SQLite, or the tenant-specific HDI container for SAP HANA. <code>t1</code> is untouched.' });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'done', meta: 't2', pill: 'done', lines: ['tenant t2 unsubscribed'] }, tables: T(CSV, [], { t2: { empty: 'No database for t2' } }), file: 'term', code: ['cds unsubscribe t2'],
      cap: 'Only <code>t1</code> keeps a database. Subscribing <code>t2</code> again would create a fresh one.' });
    return S;
  }
  if (k === 'upgrade') {
    const g = { src: { title: 'Ran', lines: ['cds upgrade t1'] } };
    const fresh = [...CSV, ADDED];
    S.push({ at: 'src', token: { title: 'cds upgrade', meta: 't1', pill: 'upgrade t1', lines: ['cds upgrade t1', '  --at http://localhost:4005', '  -u yves:'] }, tables: T(edited(), CSV), file: 'term', code: ['cds upgrade t1'],
      cap: 'You added an entry to <code>db/data/sap.capire.bookshop-Books.csv</code>. To deploy it, you upgrade tenant <code>t1</code>. Note alice\'s edited title in <code>t1</code>.' });
    S.push({ at: 'deploy', route: 'direct', ghosts: g, dim: ['saas'], notes: { saas: 'Not involved' }, token: { title: 'POST', meta: 'upgrade', pill: 'upgrade', lines: ['/-/cds/deployment', '  /upgrade', ['tenant', '"t1"']], em: [2] }, tables: T(edited(), CSV), file: 'http', code: [6, 9],
      cap: 'The command calls the <code>DeploymentService</code>\'s <code>upgrade</code>: it reads the latest models and content of the app and re-deploys them to the tenant\'s database.' });
    S.push({ at: 'db', target: 't1', ghosts: g, dim: ['saas'], token: { title: 'drop and create', meta: 'SQLite', pill: 'drop t1', lines: ['SQLite: drop and create', 'a new tenant database'] }, tables: T(edited(), CSV, { t1: { struck: CSV.map((r) => r.ID) } }), file: 'term', code: ['cds upgrade t1'],
      cap: 'With SQLite, an upgrade simply drops and creates a new tenant-specific database, which means all data is lost, alice\'s edit included. SAP HANA uses schema evolution instead, without data loss.' });
    S.push({ at: 'db', target: 't1', ghosts: g, dim: ['saas'], token: { title: 'init', meta: 'CSV data', pill: 'init', lines: ['init from db/data/', '  …-Books.csv', `+ ${ADDED.ID}, ${ADDED.title}`], em: [2] }, tables: T(fresh, CSV, { t1: { fresh: fresh.map((r) => r.ID) } }), file: 'term', code: ['cds upgrade t1'],
      cap: 'The new database of <code>t1</code> is filled from the CSV files, now including the added entry.' });
    S.push({ at: 'src:back', ghosts: g, dim: ['saas'], token: { title: 'upgraded', meta: 't1', pill: 'upgraded', lines: ['tenant t1 upgraded'] }, tables: T(fresh, CSV, { t2: { hi: [] } }), file: 'term', code: ['cds upgrade t1'],
      cap: 'The added entry is visible for alice, but still missing for erin, as <code>t2</code> has not been upgraded yet.' });
    return S;
  }
  if (k === 'alice') {
    const save = { title: 'save', meta: 'Books 201', pill: 'save', lines: ['Books 201', ['title', `'${EDITED}'`]], em: [1] };
    const g = { src: { title: 'Sent', lines: ['save Books 201'] } };
    S.push({ at: 'src', token: save, tables: T(CSV, CSV), file: 'auth', code: ['alice:'],
      cap: 'alice opens the Manage Books app, selects Wuthering Heights, edits the title and saves her changes.' });
    S.push({ at: 'auth', ghosts: g, token: { title: 'user', meta: 'mocked', pill: 'alice @ t1', lines: [['id', "'alice'"], ['tenant', "'t1'"]], em: [1] }, tables: T(CSV, CSV), file: 'auth', code: ['alice:'],
      cap: 'The mocked authentication used by <code>cds watch</code> has pre-defined users. alice belongs to tenant <code>t1</code>.' });
    S.push({ at: 'admin', ghosts: g, notes: { admin: '[odata|t1]' }, token: { title: 'UPDATE', meta: 'tenant t1', pill: 'UPDATE', lines: ['UPDATE Books', ['title', `'${EDITED}'`], 'where ID = 201'] }, tables: T(CSV, CSV), file: 'auth', code: ['[odata|t1]'],
      cap: 'The request is served for tenant <code>t1</code>: the server log labels it <code>[odata|t1]</code>.' });
    S.push({ at: 'db', target: 't1', ghosts: g, notes: { admin: '[odata|t1]' }, token: { title: 'UPDATE', meta: 'db-t1.sqlite', pill: 'UPDATE', lines: ['UPDATE Books', 'where ID = 201'] }, tables: T(edited(), CSV, { t1: { cells: { 201: ['title'] }, old: { 201: { title: 'Wuthering Heights' } } } }), file: 'auth', code: ['[odata|t1]'],
      cap: 'The change lands in <code>t1</code>\'s own database. You\'ve changed data in one tenant; <code>db-t2.sqlite</code> is untouched.' });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'saved', meta: 'tenant t1', pill: 'saved', lines: [EDITED] }, tables: T(edited(), CSV), file: 'auth', code: ['alice:'],
      cap: 'alice sees her new title. Now pick erin and look at the same book.' });
    return S;
  }
  // erin
  const g = { src: { title: 'Sent', lines: ['read Books 201'] } };
  S.push({ at: 'src', token: { title: 'read', meta: 'Books 201', pill: 'read', lines: ['Books 201'] }, tables: T(edited(), CSV), file: 'auth', code: ['erin:'],
    cap: 'In a private browser window, erin logs in and opens Wuthering Heights. alice has already changed its title in <code>t1</code>.' });
  S.push({ at: 'auth', ghosts: g, token: { title: 'user', meta: 'mocked', pill: 'erin @ t2', lines: [['id', "'erin'"], ['tenant', "'t2'"]], em: [1] }, tables: T(edited(), CSV), file: 'auth', code: ['erin:'],
    cap: 'erin is another pre-defined user, assigned to tenant <code>t2</code>.' });
  S.push({ at: 'admin', ghosts: g, notes: { admin: '[odata|t2]' }, token: { title: 'SELECT', meta: 'tenant t2', pill: 'SELECT', lines: ['SELECT from Books', 'where ID = 201'] }, tables: T(edited(), CSV), file: 'auth', code: ['[odata|t2]'],
    cap: 'The request is served for tenant <code>t2</code>, labelled <code>[odata|t2]</code> in the log.' });
  S.push({ at: 'db', target: 't2', ghosts: g, notes: { admin: '[odata|t2]' }, token: { title: 'SELECT', meta: 'db-t2.sqlite', pill: 'SELECT', lines: ['from db-t2.sqlite'] }, tables: T(edited(), CSV, { t2: { hi: [201] } }), file: 'auth', code: ['[odata|t2]'],
    cap: 'It reads from <code>t2</code>\'s database, a different database from alice\'s.' });
  S.push({ at: 'db:back', target: 't2', ghosts: g, notes: { admin: '[odata|t2]' }, token: { title: 'row', meta: 'tenant t2', pill: '1 row', lines: [['ID', '201'], ['title', "'Wuthering Heights'"]], em: [1] }, tables: T(edited(), CSV, { t2: { hi: [201] } }), file: 'auth', code: ['[odata|t2]'],
    cap: 'The row still has the original title.' });
  S.push({ at: 'src:back', ghosts: g, token: { title: 'result', meta: 'tenant t2', pill: 'result', lines: ['Wuthering Heights'] }, tables: T(edited(), CSV), file: 'auth', code: ['erin:'],
    cap: 'erin doesn\'t see alice\'s change: requests are served in tenant isolation, from different databases.' });
  return S;
}

const KIND = { subscribe: 'cli', unsubscribe: 'cli', upgrade: 'cli', alice: 'req', erin: 'req' };

export function mountMultitenancy(stage) {
  const host = stage.querySelector('#mt-flow');
  const choices = stage.querySelector('#mt-choices');
  const S = Object.fromEntries(Object.keys(KIND).map((k) => [k, steps(k)]));
  let k = 'subscribe', flow, built = '';

  const code = codePanel(stage.querySelector('#mt-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: TERMINAL },
    { id: 'http', label: 'behind the scenes', lang: 'http', code: BEHIND },
    { id: 'log', label: 'sidecar log', lang: 'text', code: LOG },
    { id: 'auth', label: 'mock users', lang: 'js', code: AUTH },
  ], { label: 'Commands, requests and logs' });
  unmuteUrls(stage.querySelector('#mt-code'));

  function makeFlow() {
    const key = KIND[k] === 'cli' ? 'cli' : k;
    if (built === key) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = KIND[k] === 'cli' ? ACTORS.cli : ACTORS.req(k);
    flow = new Flow(host, { actors, label: KIND[k] === 'cli' ? 'Your terminal, the MTX sidecar and the tenant databases' : `${k}'s request through the bookshop app into a tenant database` });
    if (KIND[k] === 'cli') host.querySelector('.fl-app .fl-icon').innerHTML = TERMINAL_ICON;
    addTenantTable(flow, host);
    flow.reserve(Object.keys(KIND).filter((x) => (KIND[x] === 'cli') === (KIND[k] === 'cli')).flatMap((x) => S[x]));
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    flow.target = st.target;
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  makeFlow();
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Tenants and their databases' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    makeFlow();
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
