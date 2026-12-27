// Scene: automatic audit logging with @cap-js/audit-logging. alice changes or reads personal data
// of a customer annotated with @PersonalData; the generic audit logging intercepts the request,
// determines the affected fields, and constructs a log message that goes into the transactional
// outbox within the same transaction. Only after a successful commit is it forwarded to the
// audit-log service: the console in development, SAP Audit Log Service in production.
// Annotations, requests, log output and configuration follow capire, guides/security/dpp-audit-logging,
// guides/security/dpp-annotations and plugins#audit-logging.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const MODEL = `annotate my.Customers with @PersonalData : {
  DataSubjectRole : 'Customer',
  EntitySemantics : 'DataSubject'
} {
  ID           @PersonalData.FieldSemantics: 'DataSubjectID';
  firstName    @PersonalData.IsPotentiallyPersonal;
  lastName     @PersonalData.IsPotentiallyPersonal;
  email        @PersonalData.IsPotentiallyPersonal;
  creditCardNo @PersonalData.IsPotentiallySensitive;
};`;

const HTTP = `PATCH http://localhost:4004/admin/Customers(2b87f6ca-28a2-41d6-8c69-ccf16aa6389d) HTTP/1.1
Authorization: Basic alice:in-wonderland
Content-Type: application/json

{
  "firstName": "Jane",
  "lastName": "Doe"
}`;

const CONSOLE = `{
  data_subject: {
    id: { ID: '2b87f6ca-28a2-41d6-8c69-ccf16aa6389d' },
    role: 'Customer',
    type: 'AdminService.Customers'
  },
  object: {
    type: 'AdminService.Customers',
    id: { ID: '2b87f6ca-28a2-41d6-8c69-ccf16aa6389d' }
  },
  attributes: [
    { name: 'firstName', old: 'Sunny', new: 'Jane' },
    { name: 'lastName', old: 'Sunshine', new: 'Doe' }
  ],
  uuid: '5cddbc91-8edf-4ba2-989b-87869d94070d',
  tenant: 't1',
  user: 'alice',
  time: 2024-02-08T09:21:45.021Z
}`;

const PRESET = `{
  "audit-log": {
    "handle": ["READ", "WRITE"],
    "outbox": true,
    "[development]": { "kind": "audit-log-to-console" },
    "[hybrid]": { "kind": "audit-log-to-restv2" },
    "[production]": { "kind": "audit-log-to-restv2" }
  },
  "kinds": {
    "audit-log-to-console": {
      "impl": "@cap-js/audit-logging/srv/log2console"
    },
    "audit-log-to-restv2": {
      "impl": "@cap-js/audit-logging/srv/log2restv2",
      "vcap": { "label": "auditlog" }
    }
  }
}`;

const CID = '2b87…';
const ACTORS = (prod) => [
  { id: 'user', kind: 'user', title: 'alice', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.95, min: 190 },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: '+ @cap-js/audit-logging', grow: 2.3, stations: [
    { id: 'audit', title: 'audit logging', code: 'intercepts' },
    { id: 'on', title: 'generic handlers', code: 'reads, writes' },
    { id: 'outbox', title: 'outbox', code: 'after commit', lane: 'out' },
    { id: 'log', title: 'audit-log', code: prod ? 'audit-log-to-restv2' : 'audit-log-to-console', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one transaction', grow: 1.75, min: 290, inCaption: 'SQL in', outCaption: 'Result out',
    table: { name: 'Customers', key: 'ID', columns: ['ID', 'firstName', 'lastName', 'creditCardNo'], rows: [] } },
];

/* ---- the outbox table under Customers ---- */
const OB_COLS = ['target', 'msg'];
function addOutboxTable(flow, host) {
  const first = host.querySelector('.fl-db .fl-table');
  const t = document.createElement('div');
  t.className = 'fl-table';
  t.dataset.table = 'ob';
  t.innerHTML = `<div class="fl-table-name"><code>cds.outbox.Messages</code><span class="fl-table-count"></span></div>
    <table><thead><tr>${OB_COLS.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  first.after(t);
  const fake = { id: 'ob', table: { name: 'cds.outbox.Messages', key: 'ID', columns: OB_COLS, rows: [] } };
  const set = flow.set.bind(flow);
  flow.set = (st) => { set(st); flow.renderTable(fake, st.tables?.ob); };
}

const SUNNY = { ID: CID, firstName: 'Sunny', lastName: 'Sunshine', creditCardNo: '…' };
const JANE = { ...SUNNY, firstName: 'Jane', lastName: 'Doe' };
const msgRow = (msg) => ({ ID: 'm1', target: 'audit-log', msg });
const T = (cust, ob, x = {}) => ({ db: { rows: [cust], ...(x.db || {}) }, ob: { rows: ob, empty: 'No messages', ...(x.ob || {}) } });

function steps(k) {
  return keepResponse(rawSteps(k));
}

// once the response is back, it stays visible while the outbox delivers the message
function keepResponse(S) {
  let seen = null;
  S.forEach((st) => {
    if (st.at === 'user:back') seen = { title: st.token.title, lines: st.token.lines.map((l) => (Array.isArray(l) ? l.join(' ') : l)) };
    else if (seen) st.ghosts = { ...st.ghosts, 'user:back': seen };
  });
  return S;
}

function rawSteps(k) {
  const S = [];
  const prod = k === 'prod';
  if (k === 'read') {
    const g = { user: { title: 'Sent', lines: ['GET Customers(2b87…)'] } };
    S.push({ at: 'user', token: { title: 'GET', meta: 'sensitive data', pill: 'GET', lines: ['GET /admin/Customers(2b87…)', '  ?$select=firstName,', '   creditCardNo'], em: [2] }, tables: T(SUNNY, []), file: 'model', code: ['creditCardNo @PersonalData.IsPotentiallySensitive'],
      cap: 'alice reads a customer, including <code>creditCardNo</code>, which is annotated as potentially sensitive.' });
    S.push({ at: 'audit', ghosts: g, token: { title: 'READ', meta: 'Customers', pill: 'READ', lines: ['sensitive fields read:', ['creditCardNo', '']], em: [1] }, tables: T(SUNNY, []), file: 'preset', code: ['"handle": ["READ", "WRITE"]'],
      cap: 'The generic audit logging intercepts all read operations potentially involving sensitive data, as <code>handle</code> includes <code>READ</code>.' });
    S.push({ at: 'on', ghosts: g, token: { title: 'SELECT', meta: 'Customers', pill: 'SELECT', lines: ['SELECT firstName,', '  creditCardNo', `  from Customers where ID = '${CID}'`] }, tables: T(SUNNY, []), file: 'model', code: ['annotate my.Customers'],
      cap: 'The generic handlers read the customer as usual.' });
    S.push({ at: 'db', ghosts: g, token: { title: 'SELECT', meta: 'Customers', pill: 'SELECT', lines: ['one row'] }, tables: T(SUNNY, [], { db: { cells: { [CID]: ['creditCardNo'] } } }), file: 'model', code: ['creditCardNo @PersonalData.IsPotentiallySensitive'],
      cap: 'The row is read, its sensitive field among the columns.' });
    S.push({ at: 'db:back', ghosts: g, token: { title: 'log message', meta: 'into the outbox', pill: 'outbox', lines: ['SensitiveDataRead', ['attributes', "[{ name: 'creditCardNo' }]"]], em: [0] }, tables: T(SUNNY, [msgRow('SensitiveDataRead')], { ob: { fresh: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
      cap: 'A <code>SensitiveDataRead</code> log message is constructed and stored in the local outbox table, within the same transaction.' });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: '200', meta: 'OK', pill: '200', lines: [['firstName', "'Sunny'"], ['creditCardNo', '…']] }, tables: T(SUNNY, [msgRow('SensitiveDataRead')]), file: 'model', code: ['annotate my.Customers'],
      cap: 'alice gets the data. The main thread doesn\'t wait for the audit log service.' });
    S.push({ at: 'outbox', from: 'db:back', ghosts: g, token: { title: 'forward', meta: 'committed', pill: 'forward', lines: ['SensitiveDataRead', '→ audit-log service'] }, tables: T(SUNNY, [msgRow('SensitiveDataRead')], { ob: { hi: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
      cap: 'The request was fully and successfully processed, so the outbox forwards the message to the audit log service.' });
    S.push({ at: 'log', ghosts: g, token: { title: 'console', meta: 'log2console', pill: 'logged', lines: ['SensitiveDataRead', ['data_subject', "role 'Customer'"], ['attributes', "[{ name: 'creditCardNo' }]"], ['user', "'alice'"]], em: [2] }, tables: T(SUNNY, [msgRow('SensitiveDataRead')], { ob: { struck: ['m1'] } }), file: 'preset', code: ['"audit-log-to-console"'],
      cap: 'In development, the message is written to the server\'s console. It names the data subject and the sensitive attribute that was read, not its value.' });
    return S;
  }

  const g = { user: { title: 'Sent', lines: ['PATCH Customers(2b87…)'] } };
  S.push({ at: 'user', token: { title: 'PATCH', meta: 'personal data', pill: 'PATCH', lines: ['PATCH /admin/Customers(2b87…)', ['firstName', '"Jane"'], ['lastName', '"Doe"']], em: [1, 2] }, tables: T(SUNNY, []), file: 'http', code: [1, 6, 7],
    cap: 'alice sends an update request that changes personal data of customer Sunny Sunshine.' });
  S.push({ at: 'audit', ghosts: g, token: { title: 'WRITE', meta: 'Customers', pill: 'WRITE', lines: ['personal fields changed:', ['firstName', 'IsPotentiallyPersonal'], ['lastName', 'IsPotentiallyPersonal']], em: [1, 2] }, tables: T(SUNNY, []), file: 'model', code: ['firstName    @PersonalData', 'lastName     @PersonalData'],
    cap: 'The generic audit logging intercepts all write operations potentially involving personal data and determines the affected fields: <code>firstName</code> and <code>lastName</code> are annotated as potentially personal.' });
  S.push({ at: 'on', ghosts: g, token: { title: 'UPDATE', meta: 'Customers', pill: 'UPDATE', lines: ['UPDATE Customers', ['firstName', "'Jane'"], ['lastName', "'Doe'"]] }, tables: T(SUNNY, []), file: 'http', code: [6, 7],
    cap: 'The generic handlers write the change.' });
  S.push({ at: 'db', ghosts: g, token: { title: 'SQL', meta: 'one transaction', pill: 'UPDATE', lines: ['UPDATE Customers …', 'INSERT INTO', '  cds.outbox.Messages'], em: [1, 2] },
    tables: T(JANE, [msgRow('PersonalDataModified')], { db: { cells: { [CID]: ['firstName', 'lastName'] }, old: { [CID]: { firstName: 'Sunny', lastName: 'Sunshine' } } }, ob: { fresh: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
    cap: 'The customer row changes. In the same transaction, the log message is first stored in a local outbox table, which acts like a queue for outbound messages.' });
  if (k === 'rollback') {
    S.push({ at: 'db', ghosts: g, token: { title: 'ROLLBACK', meta: 'transaction', pill: 'rollback', lines: ['the request fails later', 'the transaction rolls back'] },
      tables: T(JANE, [msgRow('PersonalDataModified')], { db: { struck: [CID] }, ob: { struck: ['m1'] } }), file: 'preset', code: ['"outbox": true'], dim: ['outbox', 'log'], notes: { outbox: 'Nothing to forward', log: 'Never called' },
      cap: 'Something fails later in the request, and the transaction rolls back: the update and the stored log message are undone together.' });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: 'error', meta: 'rolled back', pill: 'error', lines: ['no change, no log'] }, tables: T(SUNNY, []), file: 'preset', code: ['"outbox": true'], dim: ['outbox', 'log'], notes: { outbox: 'Nothing to forward', log: 'Never called' },
      cap: 'Sunny Sunshine is unchanged, and no audit log claims otherwise: false log messages are avoided, as messages are forwarded only for successfully committed requests.' });
    return S;
  }
  S.push({ at: 'db', ghosts: g, token: { title: 'COMMIT', meta: 'transaction', pill: 'commit', lines: ['the request succeeds'] }, tables: T(JANE, [msgRow('PersonalDataModified')], { db: { hi: [CID] }, ob: { hi: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
    cap: 'The request is fully and successfully processed, and the transaction commits: the change and the message are stored together.' });
  S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: '200', meta: 'OK', pill: '200', lines: [['firstName', "'Jane'"], ['lastName', "'Doe'"]] }, tables: T(JANE, [msgRow('PersonalDataModified')]), file: 'http', code: [1],
    cap: 'alice gets her response. Delivery is asynchronous: the main thread doesn\'t wait for the audit log service.' });
  S.push({ at: 'outbox', from: 'db:back', ghosts: g, token: { title: 'forward', meta: 'committed', pill: 'forward', lines: ['PersonalDataModified', '→ audit-log service'] }, tables: T(JANE, [msgRow('PersonalDataModified')], { ob: { hi: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
    cap: 'Only now does the outbox forward the message to the audit log service, with resiliency mechanisms like retry with exponential backoff.' });
  if (prod) {
    S.push({ at: 'log', ghosts: g, token: { title: 'SAP Audit Log Service', meta: 'log2restv2', pill: 'logged', lines: ['PersonalDataModified', ['attributes', 'firstName, lastName'], ['old / new', 'Sunny → Jane, …'], ['tenant', "'t1'"]], em: [0] }, tables: T(JANE, [msgRow('PersonalDataModified')], { ob: { struck: ['m1'] } }), file: 'preset', code: ['"[production]": { "kind": "audit-log-to-restv2" }', '"vcap": { "label": "auditlog" }'],
      cap: 'In production, the kind is <code>audit-log-to-restv2</code>: the message goes to SAP Audit Log Service, bound with the label <code>auditlog</code>, which stores all audit logs for a tenant in a common, compliant data store.' });
    S.push({ at: 'log', ghosts: g, token: { title: 'delivered', meta: 'guaranteed', pill: 'delivered', lines: ['delivered even if the', 'service was down a while'] }, tables: T(JANE, []), file: 'preset', code: ['"outbox": true'],
      cap: 'Audit log messages are guaranteed to be delivered, even if the audit log service should be down for a longer time period. Auditors retrieve them with the Audit Log Viewer or the retrieval API.' });
    return S;
  }
  S.push({ at: 'log', ghosts: g, token: { title: 'console', meta: 'log2console', pill: 'logged', lines: ['PersonalDataModified', ['firstName', 'Sunny → Jane'], ['lastName', 'Sunshine → Doe'], ['user', "'alice'"], ['tenant', "'t1'"]], em: [1, 2] }, tables: T(JANE, [msgRow('PersonalDataModified')], { ob: { struck: ['m1'] } }), file: 'console', code: ["{ name: 'firstName'", "{ name: 'lastName'"],
    cap: 'In development, the kind is <code>audit-log-to-console</code>: the message appears in the server\'s console, with the data subject, the old and new values, and the user, tenant and time filled in automatically.' });
  return S;
}

const CASES = ['patch', 'read', 'rollback', 'prod'];

function unmuteUrls(panel) {
  panel.querySelectorAll('.tk-c').forEach((c) => {
    if (/^\/\/(localhost|[\w-]+\.)/.test(c.textContent)) c.replaceWith(document.createTextNode(c.textContent));
  });
}

export function mountAuditLogging(stage) {
  const host = stage.querySelector('#al-flow');
  const choices = stage.querySelector('#al-choices');
  const S = Object.fromEntries(CASES.map((c) => [c, steps(c)]));
  let k = 'patch', flow, built = '';
  const code = codePanel(stage.querySelector('#al-code'), [
    { id: 'http', label: 'audit-logging.http', lang: 'http', code: HTTP },
    { id: 'model', label: 'data-privacy.cds', lang: 'cds', code: MODEL },
    { id: 'preset', label: 'audit-log preset', lang: 'js', code: PRESET },
    { id: 'console', label: 'console', lang: 'js', code: CONSOLE },
  ], { label: 'Request, annotations, configuration and log output' });
  unmuteUrls(stage.querySelector('#al-code'));

  function makeFlow() {
    const prod = k === 'prod';
    const key = prod ? 'prod' : 'dev';
    if (built === key) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flow = new Flow(host, { actors: ACTORS(prod), label: 'A request changing personal data, its audit log message in the outbox, and its delivery after commit' });
    addOutboxTable(flow, host);
    flow.reserve(CASES.filter((c) => (c === 'prod') === prod).flatMap((c) => S[c]));
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[k][i];
    flow.settle();
    code.show(st.file, st.code);
    // a message that leaves from the database after the response went back
    if (st.from && flow.state && animate && direction === 1) flow.state = { ...flow.state, at: st.from };
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S[k].map((s) => ({ caption: s.cap }));
  makeFlow();
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Audit logging through the outbox' });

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
