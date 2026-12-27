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
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MT = 'https://cap.cloud.sap/docs/guides/multitenancy/';
const MTXS = 'https://cap.cloud.sap/docs/guides/multitenancy/mtxs';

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
const ADDED = { ID: 300, title: 'A new book' };

const DB = {
  id: 'db', kind: 'db', title: 'Tenant databases', sub: 'SQLite, one per tenant', grow: 1.7, min: 270,
  inCaption: 'Into one tenant', outCaption: 'Result out',
  info: { what: 'One SQLite database file per tenant: <code>db-t1.sqlite</code>, <code>db-t2.sqlite</code>. Each tenant\'s data lives only in its own file.',
    like: 'Separate lockers, one per family, in the same building.',
    capire: 'Upon receiving a subscription request, the sidecar creates a new persistent tenant database per tenant, hence keeping tenant data isolated:', href: `${MT}#test-drive-locally` },
  table: { name: 'db-t1.sqlite  Books', key: 'ID', columns: COLS, rows: [],
    info: { what: 'The Books table in tenant t1\'s own database. Tenant t2\'s table sits next to it, in a different file.', like: 'What\'s inside the t1 family\'s locker.' } },
};

const ACTORS = {
  cli: [
    { id: 'src', kind: 'app', title: 'Your terminal', sub: 'third terminal', outCaption: 'Runs a command', inCaption: 'Log output', grow: 1.15, min: 210,
      info: { what: 'The third terminal of the local test drive. Here you subscribe, upgrade and unsubscribe tenants with <code>cds subscribe</code>, <code>cds upgrade</code> and <code>cds unsubscribe</code>.',
        like: 'The front desk where new families sign up for a locker, or give it back.' } },
    { id: 'mtx', kind: 'service', title: 'MTX sidecar', sub: 'mtx/sidecar, localhost:4005', grow: 2.2,
      info: { what: 'A small, separate CAP app next to your app. It runs the MTX services that set up and tear down tenants.',
        like: 'The building manager\'s office, apart from the flats themselves.',
        capire: 'The main task for the MTX sidecar is to serve <code>subscribe</code> and <code>upgrade</code> requests.', href: `${MT}#about-sidecar-setups` },
      stations: [
        { id: 'saas', title: 'SaasProvisioning\u200bService', code: '/-/cds/saas-provisioning', does: 'Takes the subscription and hands it on',
          info: { what: 'The entry for subscriptions, shaped like the API that SAP BTP\'s SaaS Provisioning service expects. It passes the work on to the DeploymentService.',
            like: 'The receptionist who takes the sign-up form and hands it to the caretaker.',
            capire: 'The SaasProvisioningService is a façade for the DeploymentService to adapt to the API expected by SAP BTP\'s SaaS Provisioning service, hence providing out-of-the-box integration.', href: `${MTXS}#saasprovisioningservice` } },
        { id: 'deploy', title: 'DeploymentService', code: '/-/cds/deployment', does: 'Creates, upgrades or frees a tenant database',
          info: { what: 'Does the actual work for one tenant: creates its database on subscribe, re-deploys it on upgrade, and frees it on unsubscribe.',
            like: 'The caretaker who sets up, refits or clears out a locker.',
            capire: 'The DeploymentService handles <code>subscribe</code>, <code>unsubscribe</code>, and <code>upgrade</code> events for single tenants and single apps or micro services.', href: `${MTXS}#deploymentservice` } },
      ] },
    DB,
  ],
  req: (who) => [
    { id: 'src', kind: 'user', title: who, sub: `Manage Books, tenant ${USERS[who]}`, outCaption: 'Sends a request', inCaption: 'Sees the result', grow: 1.15, min: 210,
      info: { what: `${who} is a pre-defined mock user of tenant <code>${USERS[who]}</code>, working in the Manage Books app.`, like: `A member of family ${USERS[who]}, using the shared building.` } },
    { id: 'app', kind: 'service', title: 'bookshop app', sub: 'cds watch --with-mtx, :4004', grow: 2.2,
      info: { what: 'Your app, started with <code>cds watch --with-mtx</code>. One app serves all tenants.', like: 'One building with one entrance for all families.' },
      stations: [
        { id: 'auth', title: 'mocked auth', code: 'user and tenant', does: 'Finds the user and their tenant',
          info: { what: 'Mocked authentication finds the user and the tenant the user belongs to.', like: 'The doorkeeper who checks which family you belong to.',
            capire: 'Apart from anonymous users, all users have a unique tenant.', href: 'https://cap.cloud.sap/docs/guides/security/cap-users' } },
        { id: 'admin', title: 'AdminService', code: 'generic handlers', does: 'Serves the request from that tenant\'s database',
          info: { what: 'The service behind Manage Books. The same code serves every tenant; each request is served from its own tenant\'s database.', like: 'The same caretaker, opening only your family\'s locker.' } },
      ] },
    DB,
  ],
};

const USERS = { alice: 't1', erin: 't2' };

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
  t.innerHTML = `<div class="fl-table-name"><button type="button" class="fl-tap fl-table-btn" data-info="t2:table" aria-haspopup="dialog" aria-label="Table db-t2.sqlite Books: what it holds"><code>db-t2.sqlite  Books</code><span class="fl-more" aria-hidden="true">i</span></button><span class="fl-table-count"></span></div>
    <table><thead><tr>${COLS.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  first.after(t);
  flow.info['t2:table'] = { title: 'db-t2.sqlite  Books', sub: 'table', what: 'The Books table in tenant t2\'s own database file. Nothing that happens in t1 reaches it.', like: 'What\'s inside the t2 family\'s locker.' };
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

/* ---- the simulation ---- */

const T = (t1, t2, x = {}) => ({
  db: { rows: t1, empty: 'No database for t1', ...(x.t1 || {}) },
  t2: { rows: t2, empty: 'No database for t2', ...(x.t2 || {}) },
});
const editedTitle = (t) => `Wuthering Heights (only in ${t})`;
const HOST = 'http://localhost:4005';

function simulate(v) {
  const action = v.action;
  if (!['subscribe', 'upgrade', 'unsubscribe', 'read', 'edit'].includes(action)) throw new LabError('Pick one of the actions offered.');
  if (!['t1', 't2'].includes(v.tenant) || !(v.user in USERS)) throw new LabError('Pick one of the tenants and users offered.');
  const sub = { t1: true, t2: !!v.t2sub };
  const csv = v.csvAdded ? [...CSV, ADDED] : CSV;
  const start = { t1: v.edited ? CSV.map((r) => (r.ID === 201 ? { ...r, title: editedTitle('t1') } : r)) : CSV, t2: sub.t2 ? CSV : [] };
  const cli = ['subscribe', 'upgrade', 'unsubscribe'].includes(action);
  const t = cli ? v.tenant : USERS[v.user];
  const other = t === 't1' ? 't2' : 't1';
  const S = [];
  const term = ['cds watch mtx/sidecar          # first terminal', 'cds watch --with-mtx           # second terminal', ''];
  const tab = (a, b) => (t === 't1' ? T(a, b) : T(b, a));
  const out = (outcome, summary, extra = {}) => ({ steps: S, outcome, summary, kind: cli ? 'cli' : v.user, ...extra });

  if (action === 'subscribe') {
    if (sub[t]) throw new LabError(`${t} is already subscribed. capire notes that subscribe can be triggered multiple times, but not what happens to the existing data in this test drive, so that isn't modelled. Pick a tenant that isn't subscribed: switch "t2 is subscribed" off and subscribe t2.`);
    const cmd = `cds subscribe ${t} --to ${HOST}`;
    const g = { src: { title: 'Ran', lines: [`cds subscribe ${t}`] } };
    const keep = start[other];
    const T2 = (rows, x) => (t === 't2' ? T(keep, rows, { t2: x }) : T(rows, keep, { t1: x }));
    S.push({ at: 'src', token: { title: 'cds subscribe', meta: t, pill: `subscribe ${t}`, lines: [`cds subscribe ${t}`, `  --to ${HOST}`] }, tables: T2([], { empty: `No database for ${t} yet` }), file: 'term', code: [`cds subscribe ${t}`],
      cap: `Tenant <code>${other}</code> is already subscribed and has its own database. In the third terminal, you subscribe tenant <code>${t}</code> to the MTX sidecar.`,
      simple: `A new customer, ${t}, signs up.` });
    S.push({ at: 'saas', ghosts: g, token: { title: 'POST', meta: 'HTTP', pill: 'POST', lines: ['/-/cds/saas-provisioning', '  /subscribe', ['tenant', `"${t}"`]], em: [2] }, tables: T2([], { empty: `No database for ${t} yet` }), file: 'http', code: [1, 4],
      cap: '<code>cds subscribe</code> sends an HTTP request to the sidecar\'s <code>SaasProvisioningService</code>.', simple: 'The sign-up goes to the reception desk of the helper app.' });
    S.push({ at: 'deploy', ghosts: g, token: { title: 'subscribe', meta: `tenant ${t}`, pill: 'subscribe', lines: ['POST /-/cds/deployment', '  /subscribe', ['tenant', `'${t}'`]] }, tables: T2([], { empty: `No database for ${t} yet` }), file: 'log', code: [1],
      cap: 'The <code>SaasProvisioningService</code> is a façade for the <code>DeploymentService</code>, which handles <code>subscribe</code> for single tenants.', simple: 'Reception passes it to the caretaker, who does the real work.' });
    S.push({ at: 'db', target: t, ghosts: g, token: { title: 'deploy', meta: 'SQLite', pill: `deploy ${t}`, lines: ['(re-)deploying SQLite', `database for tenant: ${t}`] }, tables: T2([], { empty: `db-${t}.sqlite created, no rows yet` }), file: 'log', code: [2],
      cap: 'Upon a subscription request, the sidecar creates a new persistent tenant database per tenant, hence keeping tenant data isolated.', simple: `A brand-new database is made just for ${t}.` });
    S.push({ at: 'db', target: t, ghosts: g, token: { title: 'init', meta: 'CSV data', pill: 'init', lines: ['init from db/init.js', 'init from db/data/', '  …-Books.csv', ...(v.csvAdded ? [`+ ${ADDED.ID}, ${ADDED.title}`] : [])] }, tables: T2(csv, { fresh: csv.map((r) => r.ID) }), file: 'log', code: [3, 5],
      cap: `The new database is initialized from the project's CSV files${v.csvAdded ? ', which now include the added entry' : ''}, so <code>${t}</code> starts with the sample data, in its own file.${v.edited && t === 't2' ? ' alice\'s edit in <code>t1</code> isn\'t copied.' : ''}`,
      simple: `It's filled with the starting data from the CSV files${v.csvAdded ? ', including the new book' : ''}.` });
    S.push({ at: 'db:back', target: t, ghosts: g, token: { title: 'deployed', meta: t, pill: 'deployed', lines: ['successfully deployed to', `./../../db-${t}.sqlite`] }, tables: T2(csv), file: 'log', code: [8],
      cap: `Deployment of <code>db-${t}.sqlite</code> is done.`, simple: 'The new database is ready.' });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'log', meta: 'sidecar', pill: 'subscribed', lines: ['[mtx] - successfully', `subscribed tenant ${t}`] }, tables: T2(csv), file: 'log', code: [10],
      cap: `The sidecar logs <code>successfully subscribed tenant ${t}</code>. Two tenants, two databases.`, simple: `${t} is signed up and has its own database.` });
    return out(`Done: ${t} subscribed, ${csv.length} rows`, '', { term: [...term, cmd].join('\n'), http: `POST ${HOST}/-/cds/saas-provisioning/subscribe HTTP/1.1\nContent-Type: application/json\nAuthorization: Basic yves:\n{ "tenant": "${t}" }`, log: LOG.replace(/t2/g, t) });
  }

  if (!sub[t]) throw new LabError(`${t} isn't subscribed, so it has no database${cli ? '' : `, and ${v.user} has nothing to work in`}. What happens then isn't described in the test drive. Subscribe ${t} first (switch "t2 is subscribed" on).`);

  if (action === 'upgrade') {
    const cmd = `cds upgrade ${t} --at ${HOST} -u yves:`;
    const g = { src: { title: 'Ran', lines: [`cds upgrade ${t}`] } };
    const lost = t === 't1' && v.edited;
    const was = start[t];
    S.push({ at: 'src', token: { title: 'cds upgrade', meta: t, pill: `upgrade ${t}`, lines: [`cds upgrade ${t}`, `  --at ${HOST}`, '  -u yves:'] }, tables: tab(was, start[other]), file: 'term', code: [`cds upgrade ${t}`],
      cap: `${v.csvAdded ? 'You added an entry to <code>db/data/sap.capire.bookshop-Books.csv</code>. To deploy it, you' : 'You'} upgrade tenant <code>${t}</code>.${lost ? ' Note alice\'s edited title in <code>t1</code>.' : ''}`,
      simple: `You refresh ${t}'s database with the app's latest model and data.` });
    S.push({ at: 'deploy', route: 'direct', ghosts: g, dim: ['saas'], notes: { saas: 'Not involved' }, token: { title: 'POST', meta: 'upgrade', pill: 'upgrade', lines: ['/-/cds/deployment', '  /upgrade', ['tenant', `"${t}"`]], em: [2] }, tables: tab(was, start[other]), file: 'http', code: [1, 4],
      cap: 'The command calls the <code>DeploymentService</code>\'s <code>upgrade</code>: it reads the latest models and content of the app and re-deploys them to the tenant\'s database.', simple: 'The caretaker gets the job directly.' });
    S.push({ at: 'db', target: t, ghosts: g, dim: ['saas'], token: { title: 'drop and create', meta: 'SQLite', pill: `drop ${t}`, lines: ['SQLite: drop and create', 'a new tenant database'] }, tables: t === 't1' ? T(was, start.t2, { t1: { struck: was.map((r) => r.ID) } }) : T(start.t1, was, { t2: { struck: was.map((r) => r.ID) } }), file: 'term', code: [`cds upgrade ${t}`],
      cap: `With SQLite, an upgrade simply drops and creates a new tenant-specific database, which means all data is lost${lost ? ', alice\'s edit included' : ''}. SAP HANA uses schema evolution instead, without data loss.`,
      simple: `With SQLite, ${t}'s old database is thrown away and a new one is made. Anything changed in it is lost.` });
    S.push({ at: 'db', target: t, ghosts: g, dim: ['saas'], token: { title: 'init', meta: 'CSV data', pill: 'init', lines: ['init from db/data/', '  …-Books.csv', ...(v.csvAdded ? [`+ ${ADDED.ID}, ${ADDED.title}`] : [])], em: v.csvAdded ? [2] : [] },
      tables: t === 't1' ? T(csv, start.t2, { t1: { fresh: csv.map((r) => r.ID) } }) : T(start.t1, csv, { t2: { fresh: csv.map((r) => r.ID) } }), file: 'term', code: [`cds upgrade ${t}`],
      cap: `The new database of <code>${t}</code> is filled from the CSV files${v.csvAdded ? ', now including the added entry' : ''}.`, simple: `It's filled again from the starting data${v.csvAdded ? ', now with the new book' : ''}.` });
    S.push({ at: 'src:back', ghosts: g, dim: ['saas'], token: { title: 'upgraded', meta: t, pill: 'upgraded', lines: [`tenant ${t} upgraded`] }, tables: tab(csv, start[other]), file: 'term', code: [`cds upgrade ${t}`],
      cap: v.csvAdded && sub[other] ? `The added entry is visible in <code>${t}</code>, but still missing in <code>${other}</code>, as it has not been upgraded yet.` : `Tenant <code>${t}</code> is upgraded; <code>${other}</code> is untouched.`,
      simple: v.csvAdded && sub[other] ? `${t} now has the new book; ${other} doesn't, until it is upgraded too.` : `${t} is refreshed; ${other} is left alone.` });
    return out(`Done: ${t} upgraded, ${csv.length} rows${lost ? ', edit lost' : ''}`, '', { term: [...term, cmd].join('\n'), http: `POST ${HOST}/-/cds/deployment/upgrade HTTP/1.1\nContent-Type: application/json\nAuthorization: Basic yves:\n{ "tenant": "${t}" }`, log: '# capire shows the sidecar log only for cds subscribe.\n# Run a subscribe to see it here.' });
  }

  if (action === 'unsubscribe') {
    const cmd = `cds unsubscribe ${t} --from ${HOST}`;
    const g = { src: { title: 'Ran', lines: [`cds unsubscribe ${t}`] } };
    const was = start[t];
    S.push({ at: 'src', token: { title: 'cds unsubscribe', meta: t, pill: 'unsubscribe', lines: [`cds unsubscribe ${t}`, `  --from ${HOST}`] }, tables: tab(was, start[other]), file: 'term', code: [`cds unsubscribe ${t}`],
      cap: `You unsubscribe tenant <code>${t}</code> from the sidecar.`, simple: `${t} cancels its subscription.` });
    S.push({ at: 'saas', ghosts: g, token: { title: 'unsubscribe', meta: `tenant ${t}`, pill: 'unsubscribe', lines: [['tenant', `'${t}'`]] }, tables: tab(was, start[other]), file: 'term', code: [`cds unsubscribe ${t}`],
      cap: 'The request reaches the <code>SaasProvisioningService</code>, the facade for the <code>DeploymentService</code>.', simple: 'Reception takes the cancellation.' });
    S.push({ at: 'deploy', ghosts: g, token: { title: 'unsubscribe', meta: `tenant ${t}`, pill: 'unsubscribe', lines: ['received when a', 'tenant is deleted'] }, tables: tab(was, start[other]), file: 'term', code: [`cds unsubscribe ${t}`],
      cap: 'The <code>DeploymentService</code> receives <code>unsubscribe</code>, which is received when a tenant is deleted.', simple: 'The caretaker gets the job.' });
    S.push({ at: 'db', target: t, ghosts: g, token: { title: 'free resources', meta: 'SQLite', pill: `dispose ${t}`, lines: ['dispose the tenant-', 'specific database'] },
      tables: t === 't1' ? T(was, start.t2, { t1: { struck: was.map((r) => r.ID) } }) : T(start.t1, was, { t2: { struck: was.map((r) => r.ID) } }), file: 'term', code: [`cds unsubscribe ${t}`],
      cap: `The implementation frees required resources: the tenant-specific database for SQLite, or the tenant-specific HDI container for SAP HANA. <code>${other}</code> is untouched.`, simple: `${t}'s database is removed. ${other}'s stays as it is.` });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'done', meta: t, pill: 'done', lines: [`tenant ${t} unsubscribed`] }, tables: tab([], start[other]), file: 'term', code: [`cds unsubscribe ${t}`],
      cap: `<code>${t}</code> no longer has a database. Subscribing it again would create a fresh one.`, simple: `${t} is gone. Signing up again would start from scratch.` });
    return out(`Done: ${t} unsubscribed`, '', { term: [...term, cmd].join('\n'), log: '# capire shows the sidecar log only for cds subscribe.\n# Run a subscribe to see it here.' });
  }

  // a request from a user
  const who = v.user;
  const mine = start[t];
  const g = { src: { title: 'Sent', lines: [`${action === 'edit' ? 'save' : 'read'} Books 201`] } };
  const cur = mine.find((r) => r.ID === 201).title;
  S.push({ at: 'src', token: action === 'edit' ? { title: 'save', meta: 'Books 201', pill: 'save', lines: ['Books 201', ['title', `'${editedTitle(t)}'`]], em: [1] } : { title: 'read', meta: 'Books 201', pill: 'read', lines: ['Books 201'] },
    tables: tab(mine, start[other]), file: 'auth', code: [`${who}:`],
    cap: action === 'edit' ? `${who} opens the Manage Books app, selects Wuthering Heights, edits the title and saves the changes.` : `${who} logs in and opens Wuthering Heights.${v.edited && t === 't2' ? ' alice has already changed its title in <code>t1</code>.' : ''}`,
    simple: action === 'edit' ? `${who} changes the title of a book and saves it.` : `${who} opens a book to read it.` });
  S.push({ at: 'auth', ghosts: g, token: { title: 'user', meta: 'mocked', pill: `${who} @ ${t}`, lines: [['id', `'${who}'`], ['tenant', `'${t}'`]], em: [1] }, tables: tab(mine, start[other]), file: 'auth', code: [`${who}:`],
    cap: `The mocked authentication used by <code>cds watch</code> has pre-defined users. ${who} belongs to tenant <code>${t}</code>.`, simple: `The doorkeeper sees that ${who} belongs to ${t}.` });
  S.push({ at: 'admin', ghosts: g, notes: { admin: `[odata|${t}]` }, token: action === 'edit' ? { title: 'UPDATE', meta: `tenant ${t}`, pill: 'UPDATE', lines: ['UPDATE Books', ['title', `'${editedTitle(t)}'`], 'where ID = 201'] } : { title: 'SELECT', meta: `tenant ${t}`, pill: 'SELECT', lines: ['SELECT from Books', 'where ID = 201'] },
    tables: tab(mine, start[other]), file: 'auth', code: [`[odata|${t}]`],
    cap: `The request is served for tenant <code>${t}</code>: the server log labels it <code>[odata|${t}]</code>.`, simple: `The request is handled for ${t} only.` });
  if (action === 'edit') {
    const changed = mine.map((r) => (r.ID === 201 ? { ...r, title: editedTitle(t) } : r));
    S.push({ at: 'db', target: t, ghosts: g, notes: { admin: `[odata|${t}]` }, token: { title: 'UPDATE', meta: `db-${t}.sqlite`, pill: 'UPDATE', lines: ['UPDATE Books', 'where ID = 201'] },
      tables: t === 't1' ? T(changed, start.t2, { t1: { cells: { 201: ['title'] }, old: { 201: { title: cur } } } }) : T(start.t1, changed, { t2: { cells: { 201: ['title'] }, old: { 201: { title: cur } } } }), file: 'auth', code: [`[odata|${t}]`],
      cap: `The change lands in <code>${t}</code>'s own database. You've changed data in one tenant${sub[other] ? `; <code>db-${other}.sqlite</code> is untouched` : ''}.`, simple: `The new title is written into ${t}'s own database only.` });
    S.push({ at: 'src:back', ghosts: g, token: { title: 'saved', meta: `tenant ${t}`, pill: 'saved', lines: [editedTitle(t)] }, tables: tab(changed, start[other]), file: 'auth', code: [`${who}:`],
      cap: `${who} sees the new title.${sub[other] ? ' Users of the other tenant won\'t.' : ''}`, simple: `${who} sees the new title.` });
    return out(`Done: saved in ${t}`);
  }
  S.push({ at: 'db', target: t, ghosts: g, notes: { admin: `[odata|${t}]` }, token: { title: 'SELECT', meta: `db-${t}.sqlite`, pill: 'SELECT', lines: [`from db-${t}.sqlite`] }, tables: t === 't1' ? T(mine, start.t2, { t1: { hi: [201] } }) : T(start.t1, mine, { t2: { hi: [201] } }), file: 'auth', code: [`[odata|${t}]`],
    cap: `It reads from <code>${t}</code>'s database${sub[other] ? `, a different database from the one of <code>${other}</code>` : ''}.`, simple: `It looks only in ${t}'s database.` });
  S.push({ at: 'db:back', target: t, ghosts: g, notes: { admin: `[odata|${t}]` }, token: { title: 'row', meta: `tenant ${t}`, pill: '1 row', lines: [['ID', '201'], ['title', `'${cur}'`]], em: [1] }, tables: t === 't1' ? T(mine, start.t2, { t1: { hi: [201] } }) : T(start.t1, mine, { t2: { hi: [201] } }), file: 'auth', code: [`[odata|${t}]`],
    cap: cur === 'Wuthering Heights' ? 'The row has the original title.' : 'The row has the edited title.', simple: `The book's title is "${cur}".` });
  S.push({ at: 'src:back', ghosts: g, token: { title: 'result', meta: `tenant ${t}`, pill: 'result', lines: [cur] }, tables: tab(mine, start[other]), file: 'auth', code: [`${who}:`],
    cap: v.edited && t === 't2' ? 'erin doesn\'t see alice\'s change: requests are served in tenant isolation, from different databases.' : `${who} sees <code>${cur}</code>.`,
    simple: v.edited && t === 't2' ? 'erin doesn\'t see alice\'s change: each customer has their own data.' : `${who} sees "${cur}".` });
  return out(`Done: ${who} sees "${cur}"`);
}

const DEFAULTS = { action: 'subscribe', tenant: 't2', user: 'alice', t2sub: false, edited: false, csvAdded: false };
const BUTTONS = {
  subscribe: {},
  alice: { action: 'edit', user: 'alice', t2sub: true },
  erin: { action: 'read', user: 'erin', t2sub: true, edited: true },
  upgrade: { action: 'upgrade', tenant: 't1', t2sub: true, edited: true, csvAdded: true },
  unsubscribe: { action: 'unsubscribe', tenant: 't2', t2sub: true },
};
const PRESETS = [
  { label: 'Subscribe t2', values: {}, expect: 'Done: t2 subscribed, 3 rows', note: 'The sidecar creates a new database for t2 and fills it from the CSV files.' },
  { label: 'Subscribe after a CSV change', values: { csvAdded: true }, expect: 'Done: t2 subscribed, 4 rows', note: 'A new tenant database is initialized from the current CSV files, so it gets the added book.' },
  { label: 'alice edits in t1', values: { action: 'edit', user: 'alice', t2sub: true }, expect: 'Done: saved in t1', note: 'The change lands only in t1\'s own database.' },
  { label: 'erin reads, after the edit', values: { action: 'read', user: 'erin', t2sub: true, edited: true }, expect: 'Done: erin sees "Wuthering Heights"', note: 'Requests are served in tenant isolation, from different databases.' },
  { label: 'alice reads her edit', values: { action: 'read', user: 'alice', t2sub: true, edited: true }, expect: 'Done: alice sees "Wuthering Heights (only in t1)"', note: 'Same tenant, same database: alice sees her own change.' },
  { label: 'Upgrade t1 after the edit', values: { action: 'upgrade', tenant: 't1', t2sub: true, edited: true, csvAdded: true }, expect: 'Done: t1 upgraded, 4 rows, edit lost', note: 'With SQLite, an upgrade drops and creates the tenant database: all data is lost, and the CSV data comes back with the new entry.' },
  { label: 'Unsubscribe t2', values: { action: 'unsubscribe', tenant: 't2', t2sub: true }, expect: 'Done: t2 unsubscribed', note: 'The tenant-specific database is freed; t1 is untouched.' },
];

export function mountMultitenancy(stage) {
  const host = stage.querySelector('#mt-flow');
  const choices = stage.querySelector('#mt-choices');
  const S = Object.fromEntries(Object.entries(BUTTONS).map(([k, x]) => [k, simulate({ ...DEFAULTS, ...x })]));
  let run = S.subscribe, flow, built = '', extra = [];
  const panel = stage.querySelector('#mt-code');
  const code = codePanel(panel, [
    { id: 'term', label: 'terminal', lang: 'text', code: TERMINAL },
    { id: 'http', label: 'behind the scenes', lang: 'http', code: BEHIND },
    { id: 'log', label: 'sidecar log', lang: 'text', code: LOG },
    { id: 'auth', label: 'mock users', lang: 'js', code: AUTH },
  ], { label: 'Commands, requests and logs' });
  code.setCode('term', S.subscribe.term);
  code.setCode('http', S.subscribe.http);
  unmuteUrls(panel);

  function makeFlow(force) {
    const key = run.kind;
    if (built === key && !force) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const cli = key === 'cli';
    flow = new Flow(host, { actors: cli ? ACTORS.cli : ACTORS.req(key), label: cli ? 'Your terminal, the MTX sidecar and the tenant databases' : `${key}'s request through the bookshop app into a tenant database` });
    if (cli) host.querySelector('.fl-app .fl-icon').innerHTML = TERMINAL_ICON;
    addTenantTable(flow, host);
    flow.reserve([...Object.values(S), ...extra].filter((r) => (r.kind === 'cli') === cli).flatMap((r) => r.steps));
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    flow.target = st.target;
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  makeFlow();
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Tenants and their databases' });
  const load = (r, custom) => {
    run = r;
    code.setCode('term', r.term || TERMINAL);
    code.setCode('http', r.http || BEHIND);
    code.setCode('log', r.log || LOG);
    unmuteUrls(panel);
    makeFlow(custom || extra.length > 0);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc], false);
  });

  mountLab(stage, {
    summary: 'Pick the command or the user, and the starting state',
    intro: 'Set up where things stand, then run a command against a tenant or send a request as a user. Watch which tenant database is touched.',
    fields: [
      { id: 'action', label: 'Do this', type: 'select', options: [['subscribe', 'cds subscribe'], ['upgrade', 'cds upgrade'], ['unsubscribe', 'cds unsubscribe'], ['read', 'user reads book 201'], ['edit', 'user edits book 201']] },
      { id: 'tenant', label: 'Tenant (for commands)', type: 'select', options: ['t1', 't2'] },
      { id: 'user', label: 'User (for requests)', type: 'select', options: [['alice', 'alice, tenant t1'], ['erin', 'erin, tenant t2']] },
      { id: 't2sub', label: 'Before: t2 is subscribed', type: 'toggle', hint: 't1 is always subscribed here' },
      { id: 'edited', label: "Before: book 201's title was edited in t1", type: 'toggle' },
      { id: 'csvAdded', label: 'Before: a book was added to the CSV file', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      extra = [r];
      load(r, true);
    },
    onReset() { choices.querySelector('[data-sc="subscribe"]').click(); },
    challenges: [
      { id: 'mt-isolation', title: 'Prove the tenants are isolated',
        task: 'alice has edited the title of book 201 in t1, and t2 is subscribed. Send a request that shows the edit did not reach the other tenant.',
        start: { action: 'read', user: 'alice', t2sub: true, edited: true }, outcome: 'Done: erin sees "Wuthering Heights"',
        hint: 'Which pre-defined user belongs to tenant t2?',
        solution: { user: 'erin' },
        done: 'Upon a subscription request, the sidecar creates a new persistent tenant database per tenant, hence keeping tenant data isolated. erin\'s request is served from <code>db-t2.sqlite</code>, which alice\'s edit never touched.' },
      { id: 'mt-upgrade-t2', title: 'Bring the new book to t2',
        task: 'You added a book to the CSV file and upgraded t1 already. t2 is subscribed but still has 3 rows. Get the new book into t2 with one command.',
        start: { action: 'subscribe', tenant: 't2', t2sub: true, csvAdded: true }, outcome: 'Done: t2 upgraded, 4 rows',
        hint: 't2 already exists. Which command re-deploys the latest content to an existing tenant?',
        solution: { action: 'upgrade' },
        done: 'When deploying new versions of your app, you also need to upgrade your tenants\' databases. <code>upgrade</code> reads the latest models and content of the app and re-deploys them to that tenant\'s database.' },
      { id: 'mt-new-tenant', title: 'A new tenant starts with the latest data',
        task: 'The CSV file has a new book. Subscribe tenant t2 so that its database starts with all four books.',
        start: { action: 'subscribe', tenant: 't2', t2sub: true, csvAdded: true }, outcome: 'Done: t2 subscribed, 4 rows',
        hint: 'A tenant that is already subscribed can\'t be subscribed again here. What should the starting state be?',
        solution: { t2sub: false },
        done: 'Upon a subscription request, the sidecar creates a new tenant database and initializes it from the project\'s CSV files, so it gets the current content, the added book included.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'alice (tenant t1) changes a book title. Does erin (tenant t2) see the change?', options: ['Yes, it\'s the same app', 'No, each tenant has its own database'], answer: 1,
      why: 'Upon a subscription request, the sidecar creates a new persistent tenant database per tenant, hence keeping tenant data isolated. Requests are served in tenant isolation.' },
    { q: 'You upgrade tenant t1, which runs on SQLite. What happens to data its users changed?', options: ['It is kept', 'It is lost'], answer: 1,
      why: 'In case of SQLite, an upgrade will simply drop and create a new tenant-specific database, which means all data is lost. SAP HANA uses schema evolution without data loss.' },
    { q: 'Which MTX service does the actual work of creating a tenant\'s database?', options: ['SaasProvisioningService', 'DeploymentService'], answer: 1,
      why: 'The SaasProvisioningService is a façade for the DeploymentService, which handles subscribe, unsubscribe and upgrade for single tenants.' },
    { q: 'You added a row to a CSV file and upgraded only t1. Does t2 have the new row?', options: ['Yes', 'No, not until t2 is upgraded'], answer: 1,
      why: 'An upgrade re-deploys the latest models and content to that one tenant\'s database. Other tenants keep their state until they are upgraded too.' },
  ], { href: MT });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
