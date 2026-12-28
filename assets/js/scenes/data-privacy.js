// Scene: data privacy in CAP. @PersonalData annotations on Customers drive what the
// audit logging plugin logs (personal data modified, sensitive data read), and a dedicated
// PDMService, protected by @requires: 'PersonalDataManagerUser', answers SAP Personal Data Manager.
// Model: capire guides/security/data-privacy, dpp-annotations, dpp-pdm, dpp-audit-logging
// (Incidents Management sample) and plugins/#data-privacy.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const DP = 'https://cap.cloud.sap/docs/guides/security/';

const CUST = [
  { ID: 1004155, firstName: 'Daniel', lastName: 'Watts', email: 'daniel.watts@demo.com', creditCardNo: '(set)' },
  { ID: 1004161, firstName: 'Stormy', lastName: 'Weathers', email: 'stormy.weathers@demo.com', creditCardNo: '(set)' },
  { ID: 1004100, firstName: 'Sunny', lastName: 'Sunshine', email: 'sunny.sunshine@demo.com', creditCardNo: '(set)' },
];
const ANN = { firstName: 'IsPotentiallyPersonal', lastName: 'IsPotentiallyPersonal', email: 'IsPotentiallyPersonal', creditCardNo: 'IsPotentiallySensitive' };

function annotationsFor(a = ANN, subjectId = true) {
  const f = (n) => (a[n] && a[n] !== 'none' ? `  ${n.padEnd(12)} @PersonalData.${a[n]};` : `  // ${n}: not annotated`);
  return `using { sap.capire.incidents as my } from '../db/schema';
annotate my.Customers with @PersonalData : {
  DataSubjectRole : 'Customer',
  EntitySemantics : 'DataSubject'
} {
${subjectId ? "  ID           @PersonalData.FieldSemantics: 'DataSubjectID';" : '  // ID: no DataSubjectID'}
${f('firstName')}
${f('lastName')}
${f('email')}
${f('creditCardNo')}
};`;
}

const PDM = `using {sap.capire.incidents as db} from '../db/schema';
@requires: 'PersonalDataManagerUser' // security check
service PDMService @(path: '/pdm') {
  // Data Privacy annotations on 'Customers' and 'Addresses' are derived from original entity definitions
  entity Customers                as projection on db.Customers;
  entity Addresses                as projection on db.Addresses;
  entity Incidents                as projection on db.Incidents
  // [...]
}`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Caller', sub: 'admin app or Personal Data Manager', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'Either a user of the Incidents app, here <code>alice</code>, or SAP Personal Data Manager, which calls the application to show a person the data stored about them.',
      like: 'A clerk at the records office, or a person asking what the office knows about them.' } },
  { id: 'srv', kind: 'service', title: 'Incidents app', sub: 'AdminService and PDMService', grow: 2.6,
    info: { what: 'The Incidents Management sample with <code>@PersonalData</code> annotations. The same annotations serve audit logging, personal data management and data retention.',
      like: 'An office whose files carry stickers saying which pages are personal.',
      capire: 'The first and frequently only task to do as an application developer is to identify entities and elements (potentially) holding personal data using <code>@PersonalData</code> annotations.', href: `${DP}data-privacy#intro` },
    stations: [
      { id: 'service', title: 'service', code: '/admin or /pdm', does: 'Checks who may call it',
        info: { what: '<code>AdminService</code> serves the app. <code>PDMService</code> is a dedicated service for SAP Personal Data Manager, protected by <code>@requires: \'PersonalDataManagerUser\'</code>.',
          like: 'Two counters: one for staff, one only for the official records inspector.',
          capire: 'To restrict access to this sensitive data, the <code>PDMservice</code> is protected by the <code>@requires: \'PersonalDataManagerUser\'</code> annotation. Calling the <code>PDMservice</code> externally without the corresponding permission is forbidden.', href: `${DP}dpp-pdm#restrict-access-using-the-requires-annotation` } },
      { id: 'generic', title: 'on', code: 'generic handler', does: 'Reads or writes Customers',
        info: { what: 'CAP\'s generic handler serves the request.', like: 'The clerk who fetches or updates the file.' } },
      { id: 'audit', title: 'audit logging', code: '@cap-js/audit-logging', lane: 'out', does: 'Logs personal data changes and sensitive reads',
        info: { what: 'The audit logging plugin. It looks at the annotations: writes touching personal fields and reads touching sensitive fields produce log messages, sent through the transactional outbox.',
          like: 'A logbook at the exit that notes who changed or looked at which sticker-marked page.',
          capire: 'Intercept all write operations potentially involving personal data. Intercept all read operations potentially involving sensitive data.', href: `${DP}dpp-audit-logging#generic-audit-logging` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.6, min: 260, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'The Incidents app\'s database.', like: 'The filing cabinet.' },
    table: { name: 'Customers', key: 'ID', columns: ['ID', 'firstName', 'lastName', 'email', 'creditCardNo'], rows: CUST,
      info: { what: 'Customers are the data subjects in this sample: <code>EntitySemantics: \'DataSubject\'</code>, role <code>Customer</code>. Credit card numbers are hidden here as <code>(set)</code>.', like: 'One file per customer.' } } },
];

const COLS = ['ID', 'firstName', 'lastName', 'email', 'creditCardNo'];

function simulate(o) {
  const ann = { firstName: o.aFirst, lastName: 'IsPotentiallyPersonal', email: o.aEmail, creditCardNo: o.aCard };
  if (!o.subjectId) throw new LabError('capire: each @PersonalData entity needs to identify a DataSubjectID element. Without it, the simulation can\'t say which person a log is about. Switch it back on.');
  const files = { ann: annotationsFor(ann, true), pdm: PDM };
  const pdm = o.service === 'pdm';
  const base = pdm ? '/pdm' : '/admin';
  const T = (x = {}) => ({ db: { rows: CUST, ...x } });
  const steps = [];
  let req, url, target, cols, patch;
  if (o.op === 'patch') {
    if (pdm) throw new LabError('SAP Personal Data Manager reads personal data through PDMService. Changes through PDMService aren\'t modelled here: pick AdminService for a PATCH.');
    if (!['firstName', 'email', 'creditCardNo'].includes(o.field)) throw new LabError('Pick firstName, email or creditCardNo to change.');
    const v = String(o.value ?? '').trim();
    if (!v || v.length > 30 || /["\\]/.test(v)) throw new LabError('Type a short new value without quotes, like Jane.');
    if (ann[o.field] === 'IsPotentiallySensitive') throw new LabError('capire describes IsPotentiallySensitive for logging access to a field. What a change to a field annotated only as sensitive logs isn\'t modelled here: annotate it as IsPotentiallyPersonal, or pick another field.');
    target = 1004100; patch = { [o.field]: v };
    url = `${base}/Customers(${target})`;
    req = { title: 'HTTP request', meta: 'PATCH', pill: `PATCH /Customers(${target})`, lines: [`PATCH ${url}`, 'Authorization: Basic alice:…', `{ "${o.field}": "${v}" }`], em: [2] };
  } else {
    cols = String(o.columns ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!cols.length) throw new LabError('List the columns to read, like firstName, lastName, creditCardNo.');
    const bad = cols.filter((c) => !COLS.includes(c));
    if (bad.length) throw new LabError(`Customers here has ${COLS.join(', ')}, not ${bad.join(', ')}.`);
    target = pdm ? 1004155 : 1004100;
    url = pdm ? `${base}/Customers?$filter=lastName eq 'Watts'` : `${base}/Customers(${target})`;
    req = { title: 'HTTP request', meta: 'GET', pill: pdm ? 'GET /pdm/Customers' : `GET /Customers(${target})`, lines: [`GET ${url.replace('?', '\u200b?')}`, `$select=${cols.join(',')}`, pdm ? (o.role ? 'role: PersonalDataManagerUser' : 'no PersonalDataManagerUser role') : 'Authorization: Basic alice:…'], em: [1] };
  }
  const g = { user: { ...req, title: 'Sent' } };
  steps.push({ at: 'user', token: req, tables: T(), file: pdm ? 'pdm' : 'ann', code: [],
    cap: pdm ? `SAP Personal Data Manager searches for a data subject: <code>GET ${url}</code>.` : `alice sends <code>${o.op === 'patch' ? 'PATCH' : 'GET'} ${url}</code> to <code>AdminService</code>.`,
    simple: pdm ? 'The records inspector asks what the office knows about Daniel Watts.' : o.op === 'patch' ? 'A clerk changes something in a customer\'s file.' : 'A clerk opens a customer\'s file.' });

  if (pdm && !o.role) {
    steps.push({ at: 'service', token: { title: 'check', meta: '@requires', pill: '403', lines: ["needs 'PersonalDataManagerUser'", 'caller doesn\'t have it'] }, ghosts: g, notes: { service: 'Fails: role missing' }, tables: T(), file: 'pdm', code: ["@requires: 'PersonalDataManagerUser'"],
      cap: '<code>PDMService</code> requires <code>PersonalDataManagerUser</code>. Calling it externally without the corresponding permission is forbidden.', simple: 'Only the official inspector may use this counter.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403', 'Forbidden'] }, ghosts: g, dim: ['generic', 'audit'], notes: { generic: 'Not run', audit: 'Not run' }, tables: T(), file: 'pdm', code: [],
      cap: 'The request is rejected with <code>403</code>; no personal data leaves the app.', simple: 'Not allowed. Nothing is read.' });
    return { steps, outcome: '403 Forbidden', files, tone: 'fail' };
  }
  steps.push({ at: 'service', token: { title: 'req', meta: pdm ? 'PDMService' : 'AdminService', pill: 'req', lines: [['event', o.op === 'patch' ? "'UPDATE'" : "'READ'"], ['target', `${pdm ? 'PDMService' : 'AdminService'}.Customers`]] }, ghosts: g, notes: { service: pdm ? 'Passes: has the role' : 'AdminService' }, tables: T(), file: pdm ? 'pdm' : 'ann', code: pdm ? ["@requires: 'PersonalDataManagerUser'"] : [],
    cap: pdm ? 'The caller has <code>PersonalDataManagerUser</code>. In <code>PDMService</code>, the data privacy annotations on <code>Customers</code> are derived from the original entity definitions.' : 'The request reaches <code>AdminService.Customers</code>, a projection that carries the annotations of <code>my.Customers</code>.',
    simple: pdm ? 'The inspector\'s badge is accepted.' : 'The request reaches the customer files.' });
  steps.push({ at: 'generic', token: { title: 'req', meta: 'generic', pill: o.op === 'patch' ? 'UPDATE' : 'SELECT', lines: o.op === 'patch' ? [`UPDATE Customers`, `SET ${o.field} = ?`] : [`SELECT ${cols.join(', ')}`, 'FROM Customers'] }, ghosts: g, notes: { generic: o.op === 'patch' ? 'Serves UPDATE' : 'Serves READ' }, tables: T(), file: 'ann', code: [],
    cap: 'The generic handler serves the request.', simple: 'The clerk goes to the cabinet.' });

  let rows = CUST, dbT, res;
  const row = CUST.find((c) => c.ID === target);
  if (o.op === 'patch') {
    rows = CUST.map((c) => (c.ID === target ? { ...c, ...patch } : c));
    dbT = { db: { rows, cells: { [target]: [o.field] }, old: { [target]: { [o.field]: row[o.field] } } } };
    res = ['200 OK', `{ ID: ${target}, ${o.field}: '${patch[o.field]}', … }`];
  } else {
    dbT = T({ hi: [target] });
    res = ['200 OK', ...cols.map((c) => `${c}: ${c === 'ID' ? row[c] : `'${row[c]}'`}`)];
  }
  steps.push({ at: 'db', token: { title: 'SQL', meta: 'to cds.db', pill: o.op === 'patch' ? 'UPDATE' : 'SELECT', lines: o.op === 'patch' ? [`UPDATE Customers SET ${o.field} = ?`, `WHERE ID = ${target}`] : [`SELECT ${cols.join(', ')}`, `FROM Customers WHERE …`] }, ghosts: g, active: ['generic'], tables: dbT, file: 'ann', code: [],
    cap: o.op === 'patch' ? `Row ${target} changes: <code>${o.field}</code> from <code>${row[o.field]}</code> to <code>${patch[o.field]}</code>.` : `Row ${target} is read.`, simple: o.op === 'patch' ? 'The file is updated.' : 'The file is found.' });
  steps.push({ at: 'db:back', token: { title: 'result', meta: 'rows', pill: 'result', lines: res.slice(1) }, ghosts: g, active: ['generic'], tables: { db: { rows } }, file: 'ann', code: [],
    cap: 'The result comes back out of the database.', simple: 'The answer leaves the cabinet.' });

  // audit logging
  let log = null, outcome, line;
  if (o.op === 'patch') {
    if (ann[o.field] === 'IsPotentiallyPersonal') {
      log = ['PersonalDataModified', 'data_subject:', "  { id: { ID: 1004100 },", "    role: 'Customer', … }", `attributes: [{ name: '${o.field}',`, `  old: '${row[o.field]}', new: '${patch[o.field]}' }]`, "user: 'alice'"];
      outcome = 'Logged: PersonalDataModified'; line = `${o.field.padEnd(12)} @PersonalData.IsPotentiallyPersonal`;
    } else { outcome = 'No audit log'; line = `// ${o.field}: not annotated`; }
  } else {
    const sens = cols.filter((c) => ann[c] === 'IsPotentiallySensitive');
    if (sens.length) {
      log = ['SensitiveDataRead', 'data_subject:', `  { id: { ID: ${target} },`, "    role: 'Customer', … }", `attributes: [${sens.map((s) => `{ name: '${s}' }`).join(', ')}]`, `user: '${pdm ? '…' : 'alice'}'`];
      outcome = 'Logged: SensitiveDataRead'; line = 'creditCardNo @PersonalData.IsPotentiallySensitive';
      if (sens[0] !== 'creditCardNo') line = `${sens[0].padEnd(12)} @PersonalData.IsPotentiallySensitive`;
    } else { outcome = 'No audit log'; }
  }
  if (log) {
    steps.push({ at: 'audit', token: { title: 'audit log', meta: 'via outbox', pill: log[0], lines: log, em: [0, 4] }, ghosts: g, notes: { audit: `Logs ${log[0]}` }, tables: { db: { rows } }, file: 'ann', code: [line],
      cap: o.op === 'patch' ? `<code>${o.field}</code> is annotated <code>@PersonalData.IsPotentiallyPersonal</code>, so the change is logged as <code>PersonalDataModified</code> with the old and the new value. The data subject is found through the <code>DataSubjectID</code> element. All emitted log messages are sent through the transactional outbox.` : `The request read a field annotated <code>@PersonalData.IsPotentiallySensitive</code>, so the access is logged as <code>SensitiveDataRead</code>. All emitted log messages are sent through the transactional outbox.`,
      simple: o.op === 'patch' ? 'The logbook notes who changed which personal detail, from what to what.' : 'The logbook notes that someone looked at a sensitive detail.' });
  } else {
    steps.push({ at: 'audit', token: { title: 'audit logging', meta: 'nothing to log', pill: 'no log', lines: o.op === 'patch' ? [`${o.field}: not annotated`] : ['no sensitive field', 'was read'] }, ghosts: g, notes: { audit: 'Nothing to log' }, tables: { db: { rows } }, file: 'ann', code: line ? [line] : [],
      cap: o.op === 'patch' ? `<code>${o.field}</code> carries no <code>@PersonalData</code> field annotation here, so the write isn't treated as involving personal data, and nothing is logged.` : 'Reads are only logged when they potentially involve sensitive data. None of the selected columns is annotated <code>IsPotentiallySensitive</code>.',
      simple: 'Nothing sticker-marked was touched in a way that needs a note.' });
  }
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res.slice(1) }, ghosts: g, tables: { db: { rows } }, file: 'ann', code: [],
    cap: 'The caller gets the response. The audit log travels separately and doesn\'t change the answer.', simple: 'The answer comes back. The logbook entry stays in the office.' });
  return { steps, outcome, files, tone: 'ok' };
}

const DEF = { op: 'patch', service: 'admin', role: true, field: 'firstName', value: 'Jane', columns: 'ID, firstName, lastName, creditCardNo', aFirst: 'IsPotentiallyPersonal', aEmail: 'IsPotentiallyPersonal', aCard: 'IsPotentiallySensitive', subjectId: true };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  modify: run({}),
  sensitive: run({ op: 'read' }),
  pdm: run({ op: 'read', service: 'pdm', columns: 'ID, firstName, lastName, email' }),
  forbidden: run({ op: 'read', service: 'pdm', role: false, columns: 'ID, firstName, lastName, email' }),
};
const ANNOPT = [['IsPotentiallyPersonal', 'IsPotentiallyPersonal'], ['IsPotentiallySensitive', 'IsPotentiallySensitive'], ['none', 'not annotated']];

export function mountDataPrivacy(stage) {
  return mountScene(stage, 'dp', {
    actors: ACTORS,
    label: 'Personal data through the Incidents app',
    files: [{ id: 'ann', label: 'db/data-privacy.cds', lang: 'cds', code: annotationsFor() }, { id: 'pdm', label: 'srv/pdm-service.cds', lang: 'cds', code: PDM }],
    codeLabel: 'Annotations and PDM service',
    scenarios: SCEN,
    lab: {
      summary: 'Change the annotations, then read or change a customer',
      intro: 'Annotate the fields, pick a request and run it. You see which audit log message the plugin writes, and whether PDMService lets the caller in.',
      fields: [
        { id: 'op', label: 'Request', type: 'select', options: [['patch', 'PATCH one field'], ['read', 'GET with $select']] },
        { id: 'service', label: 'Service', type: 'select', options: [['admin', 'AdminService, as alice'], ['pdm', 'PDMService, as Personal Data Manager']] },
        { id: 'field', label: 'Field to PATCH', type: 'select', options: ['firstName', 'email', 'creditCardNo'] },
        { id: 'value', label: 'New value', type: 'text' },
        { id: 'columns', label: 'Columns to GET', type: 'text', hint: 'ID, firstName, lastName, email, creditCardNo' },
        { id: 'aFirst', label: 'firstName is', type: 'select', options: ANNOPT },
        { id: 'aEmail', label: 'email is', type: 'select', options: ANNOPT },
        { id: 'aCard', label: 'creditCardNo is', type: 'select', options: ANNOPT },
        { id: 'role', label: 'Caller has <code>PersonalDataManagerUser</code>', type: 'toggle' },
        { id: 'subjectId', label: "ID is <code>FieldSemantics: 'DataSubjectID'</code>", type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Change firstName', values: {}, expect: 'Logged: PersonalDataModified', note: 'A personal field changed, with old and new value in the log.' },
        { label: 'Read creditCardNo', values: { op: 'read' }, expect: 'Logged: SensitiveDataRead', note: 'Reading a sensitive field is logged.' },
        { label: 'Read names only', values: { op: 'read', columns: 'ID, firstName, lastName' }, expect: 'No audit log', note: 'Reads are logged only for sensitive data.' },
        { label: 'Change an unannotated field', values: { aEmail: 'none', field: 'email', value: 'sun@demo.com' }, expect: 'No audit log', note: 'Without an annotation, the plugin doesn\'t know email is personal.' },
        { label: 'PDM search', values: { op: 'read', service: 'pdm', columns: 'ID, firstName, lastName, email' }, expect: 'No audit log', note: 'PDMService answers with personal data; nothing sensitive is selected.' },
        { label: 'PDMService without the role', values: { op: 'read', service: 'pdm', role: false }, expect: '403 Forbidden', note: '<code>@requires: \'PersonalDataManagerUser\'</code>.' },
      ],
      challenges: [
        { id: 'dp-email', title: 'Make email changes auditable',
          task: 'Changing <code>email</code> writes no audit log. Make the same PATCH write <code>PersonalDataModified</code>.',
          start: { field: 'email', value: 'sun@demo.com', aEmail: 'none' }, outcome: 'Logged: PersonalDataModified',
          check: (v) => (v.op === 'patch' && v.field === 'email' ? true : 'Keep the PATCH of email.'),
          hint: 'Which field annotation tags fields that require audit logs if modified?', solution: { field: 'email', value: 'sun@demo.com', aEmail: 'IsPotentiallyPersonal' },
          done: '<code>@PersonalData.IsPotentiallyPersonal</code> tags which fields are personal and require audit logs if modified.' },
        { id: 'dp-read', title: 'Log reading a first name',
          task: 'Make <code>GET</code> of <code>ID, firstName</code> through AdminService write <code>SensitiveDataRead</code>.',
          start: { op: 'read', columns: 'ID, firstName' }, outcome: 'Logged: SensitiveDataRead',
          check: (v) => (v.op === 'read' && v.service === 'admin' && /^\s*ID\s*,\s*firstName\s*$/.test(v.columns) ? true : 'Keep the GET of ID, firstName through AdminService.'),
          hint: 'Reads are logged for fields tagged as sensitive.', solution: { op: 'read', columns: 'ID, firstName', aFirst: 'IsPotentiallySensitive' },
          done: '<code>@PersonalData.IsPotentiallySensitive</code> tags fields that require audit logs in case of access.' },
        { id: 'dp-pdm', title: 'Let Personal Data Manager in',
          task: 'SAP Personal Data Manager gets <code>403</code> from PDMService. Make its read of <code>ID, lastName, creditCardNo</code> succeed; the read of the credit card must still be logged.',
          start: { op: 'read', service: 'pdm', role: false, columns: 'ID, lastName, creditCardNo' }, outcome: 'Logged: SensitiveDataRead',
          check: (v) => (v.op === 'read' && v.service === 'pdm' && /creditCardNo/.test(v.columns) ? true : 'Keep the PDMService read that includes creditCardNo.'),
          hint: 'PDMService is protected with <code>@requires</code>. Which role does the Personal Data Manager service get granted?', solution: { op: 'read', service: 'pdm', role: true, columns: 'ID, lastName, creditCardNo' },
          done: 'The Personal Data Manager service calls <code>PDMService</code> with <code>PersonalDataManagerUser</code> granted (configured in <em>xs-security.json</em>). Generic audit logging applies to all defined services, so the sensitive read is logged here too.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Which question does SAP Personal Data Manager help you answer?', options: ['What data about me do you have stored?', 'Delete all personal data about me!', 'When was personal data stored or changed?'], answer: 0,
        why: 'Right of access is answered with Personal Data Management. Deletion is Data Retention Management; when data changed is Audit Logging.' },
      { q: 'A field is annotated <code>@PersonalData.IsPotentiallySensitive</code>. What is logged when it is read?', options: ['Nothing', 'SensitiveDataRead', 'PersonalDataModified'], answer: 1,
        why: 'The generic audit logging intercepts read operations potentially involving sensitive data.' },
      { q: 'What does every <code>@PersonalData</code> entity need to identify?', options: ['A DataSubjectRole', 'A DataSubjectID element', 'A creditCardNo field'], answer: 1,
        why: 'Each <code>@PersonalData</code> entity needs to identify a <code>DataSubjectID</code> element: the key for data subjects, usually an association for details and other entities.' },
    ],
    quizHref: `${DP}data-privacy`,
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
