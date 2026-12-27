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
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MODEL = `annotate my.Customers with @PersonalData : {
  DataSubjectRole : 'Customer',
  EntitySemantics : 'DataSubject'
} {
  ID           @PersonalData.FieldSemantics: 'DataSubjectID';
  firstName    @PersonalData.IsPotentiallyPersonal;
  lastName     @PersonalData.IsPotentiallyPersonal;
  email        @PersonalData.IsPotentiallyPersonal;
  phone        @PersonalData.IsPotentiallyPersonal;
  dateOfBirth  @PersonalData.IsPotentiallyPersonal;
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
const AL_HREF = 'https://cap.cloud.sap/docs/guides/security/dpp-audit-logging';
const ACTORS = (prod) => [
  { id: 'user', kind: 'user', title: 'alice', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.95, min: 190,
    info: { what: 'alice, a logged-in user of the admin app. She reads or changes a customer\'s data. Her name goes into every audit log message as the user.', like: 'A clerk at a bank who opens a customer\'s file. The bank writes down who opened it.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: '+ @cap-js/audit-logging', grow: 2.3,
    info: { what: 'The service that exposes <code>Customers</code>, with the audit logging plugin added. You write no logging code: the plugin reads your <code>@PersonalData</code> annotations and logs automatically.', like: 'An office with a security guard who keeps a logbook of who touched which file.',
      capire: 'The new Audit Log plugin provides out-of-the-box support for logging personal data-related operations with the SAP Audit Log Service.', href: 'https://cap.cloud.sap/docs/plugins/#audit-logging' },
    stations: [
      { id: 'audit', title: 'audit logging', code: 'intercepts', does: 'Finds the personal fields this request touches',
        info: { what: 'The plugin\'s generic audit logging. It intercepts writes that may involve personal data and reads that may involve sensitive data, and works out which annotated fields are affected.', like: 'The guard checking which pages of the file you are about to touch.',
          capire: 'Intercept all write operations potentially involving personal data.', href: `${AL_HREF}#generic-audit-logging` } },
      { id: 'on', title: 'generic handlers', code: 'reads, writes', does: 'Reads or writes the customer as usual',
        info: { what: 'CAP\'s built-in handlers read or update the customer as usual.', like: 'The clerk doing the actual work on the file.', href: `${AL_HREF}#generic-audit-logging` } },
      { id: 'outbox', title: 'outbox', code: 'after commit', lane: 'out', does: 'Forwards the message after a successful commit',
        info: { what: 'The transactional outbox. Log messages wait in a local table and are forwarded only after the request has fully succeeded, with retries if the audit log service is down.', like: 'Outgoing mail that only leaves once the day\'s work is really saved.',
          capire: 'Only when requests are fully and successfully processed, these messages are forwarded to the audit log service.', href: `${AL_HREF}#transactional-outbox` } },
      { id: 'log', title: 'audit-log', code: prod ? 'audit-log-to-restv2' : 'audit-log-to-console', lane: 'out', does: prod ? 'Sends it to SAP Audit Log Service' : 'Prints the message in the console',
        info: prod ? { what: 'In production, the kind <code>audit-log-to-restv2</code> sends messages to SAP Audit Log Service, bound with the label <code>auditlog</code>. Auditors read them with the Audit Log Viewer or the retrieval API.', like: 'The official logbook kept in a locked archive.', capire: 'Logging to SAP Audit Log Service in production', href: 'https://cap.cloud.sap/docs/plugins/#audit-logging' }
          : { what: 'In development, the kind <code>audit-log-to-console</code> just prints each message in the server\'s console.', like: 'A practice logbook on the desk.', capire: 'Logging to console in development → fast turnarounds, minimized costs', href: 'https://cap.cloud.sap/docs/plugins/#audit-logging' } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one transaction', grow: 1.75, min: 290, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: 'The database. The customer change and the stored log message are written in one transaction, so they are kept or undone together.', like: 'One envelope: either both papers go in, or neither does.', href: `${AL_HREF}#transactional-outbox` },
    table: { name: 'Customers', key: 'ID', columns: ['ID', 'firstName', 'lastName', 'creditCardNo'], rows: [],
      info: { what: 'Customer rows. <code>firstName</code>, <code>lastName</code>, <code>email</code> and <code>phone</code> are annotated as potentially personal; <code>creditCardNo</code> as potentially sensitive.', like: 'The customer files in the cabinet, some pages stamped "personal", one stamped "sensitive".',
        capire: '<code>@PersonalData.IsPotentiallyPersonal</code> tags which fields are personal and, for example, require audit logs if modified.', code: MODEL, href: 'https://cap.cloud.sap/docs/guides/security/dpp-annotations' } } },
];

/* ---- the outbox table under Customers ---- */
const OB_COLS = ['target', 'msg'];
const OB_INFO = { title: 'cds.outbox.Messages', sub: 'table', what: 'The local outbox table. Each log message is stored here first, in the same transaction as the change, and removed once it was delivered.', like: 'The outgoing mail tray.',
  capire: 'This means, when sent, log messages are first stored in a local outbox table, which acts like a queue for outbound messages.', href: `${AL_HREF}#transactional-outbox` };
function addOutboxTable(flow, host) {
  const first = host.querySelector('.fl-db .fl-table');
  const t = document.createElement('div');
  t.className = 'fl-table';
  t.dataset.table = 'ob';
  flow.info['db:outbox'] = OB_INFO;
  t.innerHTML = `<div class="fl-table-name"><button type="button" class="fl-tap fl-table-btn" data-info="db:outbox" aria-haspopup="dialog" aria-label="Table cds.outbox.Messages: what it holds"><code>cds.outbox.Messages</code><span class="fl-more" aria-hidden="true">i</span></button><span class="fl-table-count"></span></div>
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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  patch: [
    'alice changes the first and last name of customer Sunny Sunshine.',
    'The plugin notices that both names are marked as personal data.',
    'The service saves the change, like always.',
    'The customer row changes, and in the same go a log note is put in a waiting tray in the database.',
    'Everything worked, so the change and the note are both saved for good.',
    'alice gets her answer right away. She doesn\'t wait for the log.',
    'Only now is the note sent on to the audit log.',
    'On your own computer, the note is printed: who changed which names, from what to what.',
  ],
  read: [
    'alice reads a customer, including the credit card number, which is marked as sensitive.',
    'The plugin notices that a sensitive field is being read.',
    'The service reads the customer, like always.',
    'The row is read from the database.',
    'A log note saying "sensitive data was read" goes into the waiting tray.',
    'alice gets the data right away.',
    'The work is done, so the note is sent on.',
    'The note is printed. It says which field was read, but not the card number itself.',
  ],
  rollback: [
    'alice changes the customer\'s names.',
    'The plugin notices personal data is being changed.',
    'The service saves the change.',
    'The row changes, and a log note goes into the waiting tray, in the same go.',
    'Then something else fails, and everything is undone: the change and the note.',
    'Sunny Sunshine is unchanged, and no log claims otherwise.',
  ],
  prod: [
    'alice changes the customer\'s names, this time in the cloud.',
    'The plugin notices both names are personal data.',
    'The service saves the change.',
    'The row changes, and a log note goes into the waiting tray.',
    'Everything worked, so both are saved for good.',
    'alice gets her answer right away.',
    'Now the note is sent on, and tried again later if the log service is busy.',
    'In the cloud, the note goes to SAP Audit Log Service, the official logbook.',
    'The note is sure to arrive, even if the log service was down for a while.',
  ],
};

/* ----- the lab: change the request, the annotations and the configuration ----- */
const PERSONAL = ['firstName', 'lastName', 'email', 'phone'];
const READABLE = ['ID', ...PERSONAL, 'creditCardNo'];
const OLD = { firstName: 'Sunny', lastName: 'Sunshine', email: '…', phone: '…' };
const handles = (v) => v.handle.split(',');

function modelFor(v) {
  const L = ["annotate my.Customers with @PersonalData : {", "  DataSubjectRole : 'Customer',", "  EntitySemantics : 'DataSubject'", '} {', "  ID           @PersonalData.FieldSemantics: 'DataSubjectID';"];
  if (v.personal) PERSONAL.forEach((f) => L.push(`  ${f.padEnd(12)} @PersonalData.IsPotentiallyPersonal;`));
  if (v.sensitive) L.push('  creditCardNo @PersonalData.IsPotentiallySensitive;');
  L.push('};');
  return L.join('\n');
}
function presetFor(v) {
  return `{\n  "audit-log": {\n    "handle": [${handles(v).map((h) => `"${h}"`).join(', ')}],\n    "outbox": ${v.outbox},\n    "[development]": { "kind": "audit-log-to-console" },\n    "[hybrid]": { "kind": "audit-log-to-restv2" },\n    "[production]": { "kind": "audit-log-to-restv2" }\n  }\n}\n// running with the ${v.env} profile`;
}
function httpFor(v) {
  if (v.op === 'GET') return `GET http://localhost:4004/admin/Customers(2b87f6ca-28a2-41d6-8c69-ccf16aa6389d)?$select=${String(v.select).replace(/\s/g, '')} HTTP/1.1\nAuthorization: Basic alice:in-wonderland`;
  return `PATCH http://localhost:4004/admin/Customers(2b87f6ca-28a2-41d6-8c69-ccf16aa6389d) HTTP/1.1\nAuthorization: Basic alice:in-wonderland\nContent-Type: application/json\n\n${String(v.body).trim()}`;
}

function simulateAL(v) {
  const prod = v.env === 'production';
  const g0 = (line) => ({ user: { title: 'Sent', lines: [line] } });
  const S = [];
  const kindNeedle = prod ? '"[production]"' : '"[development]"';
  let event, fields, logged, attrs, row = SUNNY, changed = SUNNY, cells = [], old = {};
  if (v.op === 'GET') {
    if (String(v.body).trim()) throw new LabError('A GET has no body here. Clear the body, or pick PATCH.');
    fields = String(v.select).split(',').map((x) => x.trim()).filter(Boolean);
    if (!fields.length) throw new LabError('List the fields to read, like firstName,creditCardNo');
    const bad = fields.filter((f) => !READABLE.includes(f));
    if (bad.length) throw new LabError(`This example's Customers has ${READABLE.join(', ')}, not ${bad.join(', ')}.`);
    event = 'SensitiveDataRead';
    const sens = v.sensitive && fields.includes('creditCardNo');
    logged = sens && handles(v).includes('READ');
    attrs = sens ? ['creditCardNo'] : [];
    S.push({ at: 'user', token: { title: 'GET', meta: 'read', pill: 'GET', lines: ['GET /admin/Customers(2b87…)', `  ?$select=${fields.join(',')}`] }, tables: T(SUNNY, []), file: 'http', code: ['GET'],
      cap: `alice reads ${fields.map((f) => `<code>${f}</code>`).join(', ')} of a customer.`, simple: `alice reads ${fields.join(', ')} of a customer.` });
    S.push({ at: 'audit', ghosts: g0('GET Customers(2b87…)'), token: { title: 'READ', meta: 'Customers', pill: 'READ', lines: sens ? ['sensitive fields read:', ['creditCardNo', '']] : ['no sensitive field read'] }, notes: { audit: logged ? 'Intercepted' : sens ? 'READ not handled' : 'Nothing sensitive' }, tables: T(SUNNY, []), file: sens && !logged ? 'preset' : 'model', code: sens && !logged ? ['"handle"'] : sens ? ['creditCardNo @PersonalData.IsPotentiallySensitive'] : [],
      cap: !sens ? (fields.includes('creditCardNo') ? '<code>creditCardNo</code> isn\'t annotated as sensitive here, so this read involves no sensitive data.' : 'Only reads potentially involving sensitive data are intercepted. None of these fields is annotated <code>IsPotentiallySensitive</code>; personal fields alone aren\'t logged on read.')
        : logged ? 'The generic audit logging intercepts the read: <code>creditCardNo</code> is annotated as potentially sensitive, and <code>handle</code> includes <code>READ</code>.' : '<code>creditCardNo</code> is sensitive, but <code>handle</code> doesn\'t include <code>READ</code>, so reads aren\'t intercepted.',
      simple: !sens ? 'Nothing sensitive is being read, so the plugin doesn\'t take note.' : logged ? 'The plugin notices a sensitive field is being read.' : 'The plugin is told not to watch reads, so it doesn\'t take note.' });
    S.push({ at: 'on', ghosts: g0('GET Customers(2b87…)'), token: { title: 'SELECT', meta: 'Customers', pill: 'SELECT', lines: [`SELECT ${fields.join(', ')}`, `  from Customers where ID = '${CID}'`] }, tables: T(SUNNY, []), file: 'http', code: [],
      cap: 'The generic handlers read the customer as usual.', simple: 'The service reads the customer, like always.' });
    S.push({ at: 'db', ghosts: g0('GET Customers(2b87…)'), token: { title: 'SELECT', meta: 'Customers', pill: 'SELECT', lines: logged && v.outbox ? ['one row', 'INSERT INTO', '  cds.outbox.Messages'] : ['one row'] }, tables: T(SUNNY, logged && v.outbox ? [msgRow(event)] : [], { db: { hi: [CID] }, ...(logged && v.outbox ? { ob: { fresh: ['m1'] } } : {}) }), file: 'preset', code: logged && v.outbox ? ['"outbox": true'] : [],
      cap: logged && v.outbox ? 'The row is read, and a <code>SensitiveDataRead</code> message is stored in the local outbox table, within the same transaction.' : 'The row is read.', simple: logged && v.outbox ? 'The row is read, and a log note goes into the waiting tray.' : 'The row is read from the database.' });
  } else {
    const body = parseJson(v.body, 'The request body');
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) throw new LabError('The body must be a JSON object with at least one field, like { "firstName": "Jane" }.');
    const keys = Object.keys(body);
    if (keys.includes('creditCardNo')) throw new LabError('capire tags creditCardNo as sensitive, requiring logs in case of access. Whether changing it is logged as PersonalDataModified isn\'t stated, so change firstName, lastName, email or phone.');
    const bad = keys.filter((k) => !PERSONAL.includes(k));
    if (bad.length) throw new LabError(`Change firstName, lastName, email or phone, not ${bad.join(', ')}.`);
    if (keys.some((k) => typeof body[k] !== 'string' || !body[k])) throw new LabError('Give each field a text value, like "Jane".');
    if (keys.some((k) => OLD[k] === body[k])) throw new LabError('Setting a field to the value it already has isn\'t modelled. Pick a new value.');
    event = 'PersonalDataModified';
    fields = keys;
    attrs = v.personal ? keys : [];
    logged = attrs.length > 0 && handles(v).includes('WRITE');
    changed = { ...SUNNY, ...Object.fromEntries(keys.filter((k) => k in SUNNY).map((k) => [k, body[k]])) };
    cells = keys.filter((k) => k in SUNNY);
    keys.filter((k) => k in SUNNY).forEach((k) => { old[k] = SUNNY[k]; });
    row = changed;
    S.push({ at: 'user', token: { title: 'PATCH', meta: 'customer data', pill: 'PATCH', lines: ['PATCH /admin/Customers(2b87…)', ...keys.map((k) => [k, JSON.stringify(body[k])])] }, tables: T(SUNNY, []), file: 'http', code: ['PATCH'],
      cap: `alice changes ${keys.map((k) => `<code>${k}</code>`).join(', ')} of customer Sunny Sunshine.`, simple: `alice changes ${keys.join(' and ')} of customer Sunny Sunshine.` });
    S.push({ at: 'audit', ghosts: g0('PATCH Customers(2b87…)'), token: { title: 'WRITE', meta: 'Customers', pill: 'WRITE', lines: attrs.length ? ['personal fields changed:', ...attrs.map((a) => [a, 'IsPotentiallyPersonal'])] : ['no personal field changed'] }, notes: { audit: logged ? 'Intercepted' : attrs.length ? 'WRITE not handled' : 'Nothing personal' }, tables: T(SUNNY, []), file: attrs.length && !logged ? 'preset' : 'model', code: attrs.length && !logged ? ['"handle"'] : attrs.map((a) => `${a.padEnd(12)} @PersonalData`),
      cap: !attrs.length ? 'None of the changed fields is annotated as personal in this model, so there are no affected fields to log.' : logged ? `The generic audit logging intercepts the write and determines the affected fields: ${attrs.map((a) => `<code>${a}</code>`).join(', ')}.` : 'The fields are personal, but <code>handle</code> doesn\'t include <code>WRITE</code>, so writes aren\'t intercepted.',
      simple: !attrs.length ? 'Nothing being changed is marked as personal, so the plugin doesn\'t take note.' : logged ? `The plugin notices ${attrs.join(' and ')} ${attrs.length === 1 ? 'is' : 'are'} personal data.` : 'The plugin is told not to watch changes, so it doesn\'t take note.' });
    S.push({ at: 'on', ghosts: g0('PATCH Customers(2b87…)'), token: { title: 'UPDATE', meta: 'Customers', pill: 'UPDATE', lines: ['UPDATE Customers', ...keys.map((k) => [k, `'${body[k]}'`])] }, tables: T(SUNNY, []), file: 'http', code: [],
      cap: 'The generic handlers write the change.', simple: 'The service saves the change, like always.' });
    const stored = logged && v.outbox;
    S.push({ at: 'db', ghosts: g0('PATCH Customers(2b87…)'), token: { title: 'SQL', meta: 'one transaction', pill: 'UPDATE', lines: stored ? ['UPDATE Customers …', 'INSERT INTO', '  cds.outbox.Messages'] : ['UPDATE Customers …'] }, tables: T(changed, stored ? [msgRow(event)] : [], { db: { cells: { [CID]: cells }, old: { [CID]: old } }, ...(stored ? { ob: { fresh: ['m1'] } } : {}) }), file: 'preset', code: stored ? ['"outbox": true'] : [],
      cap: stored ? 'The customer row changes. In the same transaction, the log message is stored in the local outbox table.' : 'The customer row changes.', simple: stored ? 'The row changes, and a log note goes into the waiting tray, in the same go.' : 'The customer row changes.' });
  }
  const g = g0(`${v.op} Customers(2b87…)`);
  const ob = logged && v.outbox ? [msgRow(event)] : [];
  if (v.fails) {
    if (logged && !v.outbox) throw new LabError('capire describes rollbacks for messages sent through the outbox. What happens to a message sent without the outbox when the request rolls back isn\'t stated: switch the outbox on.');
    S.push({ at: 'db', ghosts: g, token: { title: 'ROLLBACK', meta: 'transaction', pill: 'rollback', lines: ['the request fails later', 'the transaction rolls back'] }, tables: T(row, ob, { db: { struck: v.op === 'PATCH' ? [CID] : [] }, ob: { struck: ob.length ? ['m1'] : [] } }), file: 'preset', code: ob.length ? ['"outbox": true'] : [], dim: ['outbox', 'log'], notes: { outbox: 'Nothing to forward', log: 'Never called' },
      cap: `Something fails later in the request, and the transaction rolls back${ob.length ? ': the stored log message is undone together with the rest' : ''}.`, simple: `Something else fails, and everything is undone${ob.length ? ', the log note too' : ''}.` });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: 'error', meta: 'rolled back', pill: 'error', lines: ['no change, no log'] }, tables: T(SUNNY, []), file: 'preset', code: [], dim: ['outbox', 'log'], notes: { outbox: 'Nothing to forward', log: 'Never called' },
      cap: ob.length ? 'False log messages are avoided: messages are forwarded on successfully committed requests and skipped in case of rollbacks.' : 'Nothing was logged in the first place.', simple: 'Nothing changed, and no log says otherwise.' });
    return { steps: S, outcome: 'Rolled back: nothing logged', prod };
  }
  const logTok = () => (prod ? { title: 'SAP Audit Log Service', meta: 'log2restv2', pill: 'logged', lines: [event, ['attributes', attrs.join(', ')], ['user', "'alice'"]] }
    : { title: 'console', meta: 'log2console', pill: 'logged', lines: [event, ...(event === 'PersonalDataModified' ? attrs.map((a) => [a, `${OLD[a]} → ${JSON.parse(v.body)[a]}`]) : [['attributes', "[{ name: 'creditCardNo' }]"]]), ['user', "'alice'"]] });
  const logCap = prod ? 'In production, the kind <code>audit-log-to-restv2</code> sends the message to SAP Audit Log Service.' : 'In development, the kind <code>audit-log-to-console</code> prints the message in the server\'s console, with user, tenant and time filled in automatically.';
  const logSimple = prod ? 'The note goes to SAP Audit Log Service, the official logbook.' : 'The note is printed in the terminal.';
  if (logged && !v.outbox) {
    S.push({ at: 'log', ghosts: g, token: logTok(), notes: { outbox: 'Opted out' }, dim: ['outbox'], tables: T(row, [], { db: { cells: { [CID]: cells } } }), file: 'preset', code: ['"outbox": false'],
      cap: `With <code>outbox</code> set to <code>false</code>, the message isn't stored in a local outbox table first, so none of the outbox's guarantees apply. ${logCap}`, simple: `The waiting tray is switched off, so the note goes straight out. ${logSimple}` });
    S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: 'response', meta: 'OK', pill: 'done', lines: v.op === 'GET' ? ['the data'] : ['the changed customer'] }, dim: ['outbox'], tables: T(row, []), file: 'http', code: [],
      cap: 'alice gets her response.', simple: 'alice gets her answer.' });
    return { steps: S, outcome: 'Done: logged without the outbox', prod };
  }
  S.push({ at: 'db', ghosts: g, token: { title: 'COMMIT', meta: 'transaction', pill: 'commit', lines: ['the request succeeds'] }, tables: T(row, ob, { db: { hi: [CID] }, ...(ob.length ? { ob: { hi: ['m1'] } } : {}) }), file: 'preset', code: ob.length ? ['"outbox": true'] : [],
    cap: 'The request is fully and successfully processed, and the transaction commits.', simple: 'Everything worked, so it is saved for good.' });
  S.push({ at: 'user:back', route: 'direct', ghosts: g, token: { title: 'response', meta: 'OK', pill: 'done', lines: v.op === 'GET' ? ['the data'] : ['the changed customer'] }, tables: T(row, ob), file: 'http', code: [],
    cap: logged ? 'alice gets her response. The main thread doesn\'t wait for the audit log service.' : 'alice gets her response, and nothing is logged.', simple: logged ? 'alice gets her answer right away.' : 'alice gets her answer. Nothing goes in the log.' });
  if (!logged) return { steps: S, outcome: 'Done: nothing logged', prod };
  S.push({ at: 'outbox', from: 'db:back', ghosts: g, token: { title: 'forward', meta: 'committed', pill: 'forward', lines: [event, '→ audit-log service'] }, tables: T(row, ob, { ob: { hi: ['m1'] } }), file: 'preset', code: ['"outbox": true'],
    cap: 'Only now does the outbox forward the message to the audit log service.', simple: 'Now the note is sent on.' });
  S.push({ at: 'log', ghosts: g, token: logTok(), tables: T(row, ob, { ob: { struck: ['m1'] } }), file: 'preset', code: [kindNeedle], cap: logCap, simple: logSimple });
  return { steps: S, outcome: `Done: ${event} logged`, prod };
}

const AL_DEFAULTS = { op: 'PATCH', body: '{ "firstName": "Jane", "lastName": "Doe" }', select: 'firstName,creditCardNo', handle: 'READ,WRITE', env: 'development', outbox: true, fails: false, personal: true, sensitive: true };
const AL_PRESETS = [
  { label: 'Change the names', values: {}, expect: 'Done: PersonalDataModified logged', note: 'Both fields are potentially personal.' },
  { label: 'Read the card number', values: { op: 'GET', body: '' }, expect: 'Done: SensitiveDataRead logged', note: '<code>creditCardNo</code> is potentially sensitive.' },
  { label: 'Read first name only', values: { op: 'GET', body: '', select: 'firstName' }, expect: 'Done: nothing logged', note: 'Reads are logged only for sensitive data.' },
  { label: 'Change, then fail', values: { fails: true }, expect: 'Rolled back: nothing logged', note: 'Messages are skipped in case of rollbacks.' },
  { label: 'handle: WRITE only, read card', values: { op: 'GET', body: '', handle: 'WRITE' }, expect: 'Done: nothing logged', note: '<code>handle</code> decides which events are intercepted.' },
  { label: 'No personal annotations', values: { personal: false }, expect: 'Done: nothing logged', note: 'Without <code>@PersonalData</code> there are no affected fields.' },
  { label: 'Outbox off', values: { outbox: false }, expect: 'Done: logged without the outbox', note: 'Opting out skips the local outbox table.' },
  { label: 'In production', values: { env: 'production' }, expect: 'Done: PersonalDataModified logged', note: 'The kind is <code>audit-log-to-restv2</code>.' },
];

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
  Object.entries(SIMPLE).forEach(([c, list]) => S[c].forEach((st, i) => { st.simple = list[i]; }));
  let k = 'patch', flow, built = '', cur = S.patch, labSteps = [];
  const code = codePanel(stage.querySelector('#al-code'), [
    { id: 'http', label: 'audit-logging.http', lang: 'http', code: HTTP },
    { id: 'model', label: 'data-privacy.cds', lang: 'cds', code: MODEL },
    { id: 'preset', label: 'audit-log preset', lang: 'js', code: PRESET },
    { id: 'console', label: 'console', lang: 'js', code: CONSOLE },
  ], { label: 'Request, annotations, configuration and log output' });
  unmuteUrls(stage.querySelector('#al-code'));

  function makeFlow(prod, force) {
    const key = prod ? 'prod' : 'dev';
    if (built === key && !force) return;
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    flow = new Flow(host, { actors: ACTORS(prod), label: 'A request changing personal data, its audit log message in the outbox, and its delivery after commit' });
    addOutboxTable(flow, host);
    flow.reserve([...CASES.filter((c) => (c === 'prod') === prod).flatMap((c) => S[c]), ...labSteps]);
    built = key;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = cur[i];
    flow.settle();
    code.show(st.file, st.code);
    // a message that leaves from the database after the response went back
    if (st.from && flow.state && animate && direction === 1) flow.state = { ...flow.state, at: st.from };
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => cur.map((s) => ({ caption: s.cap, simple: s.simple }));
  const resetCode = () => { code.setCode('http', HTTP); code.setCode('model', MODEL); code.setCode('preset', PRESET); unmuteUrls(stage.querySelector('#al-code')); };
  makeFlow(false);
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Audit logging through the outbox' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    cur = S[k];
    resetCode();
    makeFlow(k === 'prod');
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  // manual controls: edit the request, the annotations and the configuration, then run it
  mountLab(stage, {
    summary: 'Change the request, the annotations and the configuration',
    intro: 'Send a PATCH or a GET, switch the <code>@PersonalData</code> annotations, the <code>handle</code> and <code>outbox</code> options and the profile, or make the request fail, then run it.',
    fields: [
      { id: 'op', label: 'Request', type: 'select', options: [['PATCH', 'PATCH Customers(2b87…)'], ['GET', 'GET Customers(2b87…)']] },
      { id: 'select', label: 'GET: <code>$select</code> fields', type: 'text', hint: 'ID, firstName, lastName, email, phone, creditCardNo' },
      { id: 'body', label: 'PATCH body (JSON)', type: 'json', rows: 3, wide: true, hint: 'firstName, lastName, email or phone' },
      { id: 'handle', label: '<code>handle</code>', type: 'select', options: [['READ,WRITE', '["READ", "WRITE"]'], ['WRITE', '["WRITE"]'], ['READ', '["READ"]']] },
      { id: 'env', label: 'Profile', type: 'select', options: ['development', 'production'] },
      { id: 'personal', label: 'Names, email, phone: <code>IsPotentiallyPersonal</code>', type: 'toggle' },
      { id: 'sensitive', label: '<code>creditCardNo</code>: <code>IsPotentiallySensitive</code>', type: 'toggle' },
      { id: 'outbox', label: '<code>outbox: true</code>', type: 'toggle' },
      { id: 'fails', label: 'Request fails later (rollback)', type: 'toggle' },
    ],
    defaults: AL_DEFAULTS,
    presets: AL_PRESETS,
    run: simulateAL,
    challenges: [
      { id: 'al-read', title: 'Log a sensitive read',
        task: 'alice\'s GET reads <code>firstName,lastName</code>, and nothing is logged. Change only the <code>$select</code> fields so that a <code>SensitiveDataRead</code> message is logged.',
        start: { op: 'GET', body: '', select: 'firstName,lastName' },
        outcome: 'Done: SensitiveDataRead logged',
        check: (v) => (v.op === 'GET' && v.handle === 'READ,WRITE' && v.sensitive && v.personal ? true : 'Keep the GET and the annotations and handle as they were; change only $select.'),
        hint: 'Reads are intercepted only when they potentially involve <em>sensitive</em> data. Which field is <code>IsPotentiallySensitive</code>?',
        solution: { select: 'firstName,creditCardNo' },
        done: 'The generic audit logging intercepts all read operations potentially involving sensitive data. <code>creditCardNo</code> is annotated <code>@PersonalData.IsPotentiallySensitive</code>; personal fields alone aren\'t logged on read.' },
      { id: 'al-handle', title: 'Changes without logs',
        task: 'alice changes <code>email</code>. Keep every <code>@PersonalData</code> annotation on and let the change succeed, yet make the plugin write no audit log for it.',
        start: { body: '{ "email": "sunny@example.com" }' },
        outcome: 'Done: nothing logged',
        check: (v) => (v.op !== 'PATCH' ? 'Keep the PATCH.' : !v.personal || !v.sensitive ? 'Keep both annotation switches on.' : v.fails ? 'Let the change succeed.' : true),
        hint: 'One configuration option says which events (<code>READ</code> and/or <code>WRITE</code>) to intercept.',
        solution: { handle: 'READ' },
        done: '<code>handle</code> decides which events, <code>READ</code> and/or <code>WRITE</code>, are intercepted and turned into log messages. Without <code>WRITE</code>, changes to personal data aren\'t logged.' },
      { id: 'al-rollback', title: 'No false log messages',
        task: 'The request changes the names and then fails. Make it so that nothing reaches the audit log service, while a successful change would still be logged.',
        start: { fails: true, outbox: false },
        outcome: 'Rolled back: nothing logged',
        check: (v) => (!v.personal || !v.handle.includes('WRITE') ? 'A successful change must still be logged: keep the personal annotations and WRITE in handle.' : v.op !== 'PATCH' ? 'Keep the PATCH.' : true),
        hint: 'Which mechanism forwards messages only for successfully committed requests?',
        solution: { outbox: true },
        done: 'With the transactional outbox, messages are first stored in a local outbox table and forwarded only on successfully committed requests; in case of rollbacks they are skipped, so false log messages are avoided.' },
    ],
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('http', httpFor(v));
      code.setCode('model', modelFor(v));
      code.setCode('preset', presetFor(v));
      unmuteUrls(stage.querySelector('#al-code'));
      labSteps = keepResponse(r.steps);
      cur = labSteps;
      makeFlow(r.prod, true);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="patch"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'alice reads only <code>firstName</code>, which is <code>IsPotentiallyPersonal</code>. Is an audit log written?', options: ['Yes, SensitiveDataRead', 'No'], answer: 1,
      why: 'The generic audit logging intercepts read operations potentially involving <em>sensitive</em> data, and writes potentially involving personal data. Personal fields alone aren\'t logged on read.' },
    { q: 'The request changes personal data, then fails and rolls back. What reaches the audit log service?', options: ['The PersonalDataModified message', 'Nothing'], answer: 1,
      why: 'With the transactional outbox, messages are forwarded on successfully committed requests and skipped in case of rollbacks: false log messages are avoided.' },
    { q: 'Does alice\'s request wait until SAP Audit Log Service has stored the message?', options: ['Yes', 'No, delivery is asynchronous'], answer: 1,
      why: 'Asynchronous delivery of log messages: the main thread doesn\'t wait for requests being sent and processed by the audit log service.' },
    { q: 'Where do audit logs go when you run <code>cds watch</code> locally?', options: ['To the server\'s console', 'To SAP Audit Log Service'], answer: 0,
      why: 'The preset uses <code>audit-log-to-console</code> in the development profile, and <code>audit-log-to-restv2</code> in hybrid and production.' },
  ], { href: AL_HREF });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
