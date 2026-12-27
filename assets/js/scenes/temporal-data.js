// Scene: a READ request travels from the browser through HRService, which sets the $valid session variables
// from the temporal query parameter, to the time slices of Alice's work assignments. The slices valid in that
// window light up and come back as the expanded jobs. Model, DDL, requests, $valid values and results from capire
// guides/domain/temporal-data. capire doesn't print the filter SQL: the picture applies its closed-open rule.
// The slice dates come from capire's samples (validFrom values of the transitive example); validTo is the next
// slice's validFrom, as closed-open, non-overlapping periods require.
// The lab lets the reader edit the query, the date, the database and the time slices themselves.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const OPEN = 'open';
const TABLE = 'com_acme_hr_WorkAssignments';
const SLICES = [
  { k: 's1', ID: 'WA1', validFrom: '2014-01-01', validTo: '2017-01-01', role: 'Developer', dept: 'App Development' },
  { k: 's2', ID: 'WA1', validFrom: '2017-01-01', validTo: '2017-04-01', role: 'Developer', dept: 'Core Development' },
  { k: 's3', ID: 'WA1', validFrom: '2017-04-01', validTo: '2018-09-15', role: 'Senior Developer', dept: 'Core Development' },
  { k: 's4', ID: 'WA1', validFrom: '2018-09-15', validTo: OPEN, role: 'Architect', dept: 'Core Development' },
  { k: 's5', ID: 'WA2', validFrom: '2017-01-01', validTo: OPEN, role: 'Consultant', dept: 'App Development' },
];
const monthToDate = (m) => { const y = 2013 + Math.floor((6 + m) / 12), mo = (6 + m) % 12; return `${y}-${String(mo + 1).padStart(2, '0')}-01`; };
const dateToMonth = (d) => (+d.slice(0, 4) - 2013) * 12 + (+d.slice(5, 7) - 1) - 6;

const MODEL = `using { temporal } from '@sap/cds/common';
namespace com.acme.hr;

entity WorkAssignments : temporal {
  key ID  : UUID;
  role    : String(111);
  empl    : Association to Employees;
  dept    : Association to Departments;
}
// Employees and Departments as in capire's timeless model`;
const COMMON = `aspect temporal {
  validFrom : Timestamp @cds.valid.from;
  validTo   : Timestamp @cds.valid.to;
}`;
const SQL = `CREATE TABLE com_acme_hr_WorkAssignments (
  ID : nvarchar(36),
  validFrom : timestamp,
  validTo : timestamp,
  -- ...
  PRIMARY KEY ( ID, validFrom )
)`;

function nowIso() { const d = new Date(); d.setMilliseconds(0); return d.toISOString().replace('.000Z', 'Z'); }
function plus1ms(iso) { return iso.replace(/(:\d\d)(\.\d+)?Z$/, '$1.001Z'); }

function validWindow(o) {
  if (o.mode === 'now') { const f = nowIso(); return { from: f, to: plus1ms(f) }; }
  if (o.mode === 'at') { const f = `${o.date}T00:00:00Z`; return { from: f, to: plus1ms(f) }; }
  return { from: `${o.date}T00:00:00Z`, to: null };
}
// closed-open periods: a slice overlaps the window when validFrom < $valid.to and validTo > $valid.from
function valid(s, w) {
  const t = (d) => Date.parse(d.length === 10 ? `${d}T00:00:00Z` : d);
  const from = t(s.validFrom), to = s.validTo === OPEN ? Infinity : t(s.validTo);
  return from < (w.to ? t(w.to) : Infinity) && to > t(w.from);
}

function request(o) {
  if (o.mode === 'now') return 'GET Employees?\n$expand=jobs($select=role&$expand=dept($select=name))';
  if (o.mode === 'at') return `GET Employees?sap-valid-at=date'${o.date}'\n$expand=jobs($select=role&$expand=dept($select=name))`;
  return `GET Employees?sap-valid-from=date'${o.date}'\n$expand=jobs($select=validFrom,role,dept/name)`;
}

function files(o) {
  return [
    { id: 'cds', label: 'temporal-model.cds', lang: 'cds', code: MODEL },
    { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON, caption: 'The aspect temporal, as capire shows it.' },
    { id: 'sql', label: 'schema.sql', lang: 'sql', code: SQL, caption: 'The DDL as capire prints it under Primary Keys of Time Slices.' },
    { id: 'req', label: 'request', lang: 'http', code: request(o), caption: 'Time-travel and time-period queries aren\'t supported on SQLite, which lacks session_context variables.' },
  ];
}

const HREF = {
  page: 'https://cap.cloud.sap/docs/guides/domain/temporal-data',
  declaring: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#declaring-temporal-entities',
  annotations: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#using-annotations-cds-valid-from-to',
  asofnow: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#as-of-now-queries',
  travel: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#time-travel-queries',
  keys: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#primary-keys-of-time-slices',
};

// o: { mode: 'now'|'at'|'from', date }, slices: rows like SLICES
function steps(o, slices = SLICES) {
  const w = validWindow(o);
  const hits = slices.filter((s) => valid(s, w));
  const T = (extra = {}) => ({ db: { rows: slices, ...extra } });
  const param = o.mode === 'now' ? [] : o.mode === 'at' ? ['sap-valid-at=', `date'${o.date}'`] : ['sap-valid-from=', `date'${o.date}'`];
  const http = { title: 'HTTP request', meta: 'GET', pill: 'GET Employees', lines: ['Employees?', ...param, '$expand=jobs(…)'], em: param.length ? [1, 2] : [] };
  const g = { user: { ...http, title: 'Sent', em: [] } };
  const vars = [['$valid.from', w.from], ['$valid.to', w.to || 'not printed by capire']];
  const res = ['Alice, jobs:', ...(hits.length ? hits.map((s) => (o.mode === 'from' ? [s.validFrom, s.role] : `  ${s.role}`)) : ['  (none)'])];
  const sql = { title: 'SQL', meta: 'on SAP HANA', pill: 'SELECT', lines: ['SELECT … FROM', TABLE.replace(/_/g, '_\u200b'), 'with session_context', "  'valid-from', 'valid-to'"] };
  const atEdge = o.mode === 'at' && slices.some((s) => s.validTo === o.date);
  const when = o.mode === 'now' ? 'right now' : o.mode === 'at' ? `on ${o.date}` : `since ${o.date}`;
  return [
    { at: 'user', token: http, tables: T(), code: ['req', ['GET']],
      cap: {
        now: 'The browser reads employees with their jobs, without any temporal query parameter.',
        at: `A time-travel query: <code>sap-valid-at=date'${o.date}'</code> reads a snapshot of the data as valid on that date.`,
        from: `A time-period query: <code>sap-valid-from=date'${o.date}'</code> reads all history of data valid since that date.`,
      }[o.mode],
      simple: {
        now: 'The browser asks: which jobs does Alice have today?',
        at: `The browser asks: which jobs did Alice have on ${o.date}?`,
        from: `The browser asks: which jobs has Alice had since ${o.date}?`,
      }[o.mode] },
    { at: 'valid', token: { title: '$valid', meta: 'session variables', pill: '$valid', lines: vars, em: o.mode === 'from' ? [0] : [0, 1] }, ghosts: g, notes: { valid: o.mode === 'now' ? 'As of now' : o.mode === 'at' ? '1 ms window' : 'From a date on' }, tables: T(), code: ['req', ['GET']],
      cap: o.mode === 'now'
        ? 'READ requests without a temporal query parameter return data valid as of now: <code>$valid</code> is set to a 1 ms window at the current time.'
        : o.mode === 'at' ? `The values of <code>$valid</code>, and so the respective session variables, are set to a 1 ms window at ${o.date}.` : `<code>$valid.from</code> is set to the start of the period, ${o.date}.`,
      simple: o.mode === 'from' ? `CAP notes down the start of the time window: ${o.date}.` : `CAP notes down the moment to look at: ${o.mode === 'now' ? 'this very moment' : `the start of ${o.date}`}. The window is just one thousandth of a second long.` },
    { at: 'read', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['target', 'Employees'], ['expand', 'jobs'], ['jobs valid', 'within $valid']], em: [2] }, ghosts: g, notes: { read: 'Serves READ' }, tables: T(), code: ['cds', ['entity WorkAssignments : temporal']],
      cap: '<code>WorkAssignments : temporal</code>: the annotations <code>@cds.valid.from/to</code> trigger the built-in support for serving temporal data, so the generic handler reads only the time slices valid within <code>$valid</code>.',
      simple: 'CAP\'s built-in handler knows the jobs have start and end dates, so it only asks for the jobs that fit that time.' },
    { at: 'db', token: sql, ghosts: g, active: ['read'], tables: T({ hi: hits.map((s) => s.k) }), code: ['common', ['validFrom', 'validTo']],
      cap: `Validity periods are non-overlapping and closed-open: valid from <code>validFrom</code> up to, but not including, <code>validTo</code>. ${atEdge ? `The slice ending on ${o.date} doesn't qualify; the one starting then does.` : `${hits.length} of ${slices.length} slices qualify.`}`,
      simple: atEdge ? `A job that ends on ${o.date} is already over on that day; the one that starts that day counts.` : `The database finds ${hits.length} of the ${slices.length} job rows that fit ${when}.` },
    { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T({ hi: hits.map((s) => s.k) }), code: ['req', ['$expand']],
      cap: o.mode === 'now' ? 'The result: Alice\'s work assignments valid as of now.' : o.mode === 'at' ? `The result: the snapshot as valid on ${o.date}. Drag the date and watch other slices light up.` : `The result: all time slices valid since ${o.date}, with <code>validFrom</code> selected.`,
      simple: hits.length ? `The browser gets Alice's jobs ${when}: ${hits.map((s) => s.role).join(', ')}.` : `The browser gets Alice with no jobs ${when}.` },
  ];
}

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190,
    info: { what: 'Whoever reads the data. Here a browser sends an OData <code>GET</code> for employees with their jobs, maybe with <code>sap-valid-at</code> or <code>sap-valid-from</code> to pick a date.',
      like: 'Someone at a library asking for an old newspaper: "show me how things looked on that day."',
      capire: 'Temporal data allows you to maintain information relating to past, present, and future application time.', href: HREF.page } },
  { id: 'srv', kind: 'service', title: 'HRService', sub: 'srv/hr-service.cds', grow: 2.1,
    info: { what: 'The service exposing <code>Employees</code>, <code>WorkAssignments</code> and <code>Departments</code> as projections. It has no custom code: temporal reads are built in.',
      like: 'A records office that keeps every version of a job card, each stamped with "from" and "to" dates.',
      code: "service HRService {\n  entity Employees as projection on hr.Employees;\n  entity WorkAssignments as projection on hr.WorkAssignments;\n  entity Departments as projection on hr.Departments;\n}", href: 'https://cap.cloud.sap/docs/guides/domain/temporal-data#serving-temporal-data' },
    stations: [
      { id: 'valid', title: '$valid', code: 'from the query', does: 'Sets the time window from the query',
        info: { what: 'Sets <code>$valid.from</code> and <code>$valid.to</code>, and with them the database session variables, from the query parameter. With no parameter it uses the current time.',
          like: 'Setting the hands of a clock to the moment you want to look at.',
          capire: 'READ requests without specifying any temporal query parameter will automatically return data valid as of now.', href: HREF.asofnow } },
      { id: 'read', title: 'on READ', code: 'generic handler', does: 'Reads only slices valid in that window',
        info: { what: 'CAP\'s generic handler reads the employees and their jobs, keeping only the time slices that are valid within <code>$valid</code>.',
          like: 'A clerk who only pulls the job cards whose dates cover the moment on the clock.',
          capire: 'The annotation pair <code>@cds.valid.from/to</code> actually triggers the built-in mechanisms for serving temporal data.',
          code: "aspect temporal {\n  validFrom : Timestamp @cds.valid.from;\n  validTo   : Timestamp @cds.valid.to;\n}", href: HREF.annotations } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SAP HANA', grow: 2.2, min: 280, inCaption: 'SQL in', outCaption: 'Valid slices out',
    info: { what: 'SAP HANA here, because it has the session variables the filter needs. SQLite doesn\'t.',
      like: 'An archive with every old version of each card kept in order.',
      capire: 'Time-travel queries aren\'t supported on SQLite due to the lack of <em>session_context</em> variables.', href: HREF.travel },
    table: { name: TABLE, key: 'k', columns: ['ID', 'validFrom', 'validTo', 'role'], rows: SLICES,
      info: { what: 'Each row is one time slice of a work assignment. The same <code>ID</code> appears several times, so a slice is identified by <code>ID</code> plus <code>validFrom</code>.',
        like: 'A notebook where you never rub anything out: when a job changes, you close the old line and start a new one.',
        capire: 'Validity periods are expected to be non-overlapping and closed-open intervals; same as in SQL:2011.', href: HREF.declaring } },
  },
];

/* ----- the lab ----- */
const SLICE_JSON = '[\n' + SLICES.map((s) => `  { "ID": "${s.ID}", "validFrom": "${s.validFrom}", "validTo": "${s.validTo}", "role": "${s.role}" }`).join(',\n') + '\n]';
const LAB_DEFAULTS = { mode: 'at', date: '2017-01-01', db: 'hana', slices: SLICE_JSON };
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
function labSlices(text) {
  const a = parseJson(text, 'The time-slice JSON');
  if (!Array.isArray(a) || !a.length) throw new LabError('The time slices must be a JSON array with at least one slice, like [{ "ID": "WA1", "validFrom": "2014-01-01", "validTo": "open", "role": "Developer" }].');
  if (a.length > 8) throw new LabError('Keep it to 8 slices or fewer, so the table fits.');
  const out = a.map((s, i) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw new LabError(`Slice ${i + 1} must be an object.`);
    const extra = Object.keys(s).filter((k) => !['ID', 'validFrom', 'validTo', 'role'].includes(k));
    if (extra.length) throw new LabError(`Slice ${i + 1}: each slice has ID, validFrom, validTo and role here, not ${extra.join(', ')}.`);
    if (typeof s.ID !== 'string' || !/^[A-Za-z0-9]{1,8}$/.test(s.ID)) throw new LabError(`Slice ${i + 1}: give a short ID, like "WA1".`);
    if (typeof s.role !== 'string' || !s.role.trim() || s.role.length > 30) throw new LabError(`Slice ${i + 1}: give a role of up to 30 characters, like "Developer".`);
    if (!isDate(s.validFrom)) throw new LabError(`Slice ${i + 1}: validFrom must be a date like "2017-01-01".`);
    if (s.validTo !== OPEN && !isDate(s.validTo)) throw new LabError(`Slice ${i + 1}: validTo must be a date like "2018-09-15", or "open" for no end.`);
    if (s.validTo !== OPEN && s.validTo <= s.validFrom) throw new LabError(`Slice ${i + 1}: validTo must come after validFrom. Periods are closed-open: valid from validFrom up to, but not including, validTo.`);
    return { k: `s${i + 1}`, ID: s.ID, validFrom: s.validFrom, validTo: s.validTo, role: s.role.trim() };
  });
  out.forEach((x, i) => out.slice(i + 1).forEach((y) => {
    if (x.ID !== y.ID) return;
    const end = (s) => (s.validTo === OPEN ? '9999-12-31' : s.validTo);
    if (x.validFrom < end(y) && y.validFrom < end(x)) throw new LabError(`Two slices of ${x.ID} overlap (${x.validFrom} and ${y.validFrom}). Validity periods are expected to be non-overlapping; what CAP does with overlapping slices isn't modelled here.`);
  }));
  return out;
}
function labRun(v) {
  if (v.mode !== 'now') {
    if (!isDate(v.date)) throw new LabError('Type the date as YYYY-MM-DD, like 2017-01-01.');
    if (v.date < '2000-01-01' || v.date > '2099-12-31') throw new LabError('Pick a date between 2000 and 2099.');
  }
  const slices = labSlices(v.slices);
  if (v.db === 'sqlite') {
    if (v.mode === 'now') throw new LabError('capire says time-travel and time-period queries aren\'t supported on SQLite. As-of-now reads on SQLite aren\'t modelled here: pick SAP HANA, or a time-travel or time-period query.');
    const o = { mode: v.mode, date: v.date };
    const S = steps(o, slices).slice(0, 2);
    S[1] = { ...S[1], notes: { valid: 'No session_context' }, cap: `On SQLite this query can't be served: ${v.mode === 'at' ? 'time-travel' : 'time-series'} queries aren't supported on SQLite due to the lack of <code>session_context</code> variables.`,
      simple: 'SQLite has no place to store the chosen moment, so CAP can\'t answer this kind of question there.' };
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Not supported', meta: 'SQLite', pill: 'not supported', lines: ['no session_context', 'on SQLite'] }, ghosts: S[1].ghosts, dim: ['read'], notes: { valid: 'No session_context', read: 'Not reached' }, tables: { db: { rows: slices } }, code: ['req', ['GET']],
      cap: 'Use SAP HANA, or another database with session variables, for time-travel and time-period queries. capire doesn\'t print the error SQLite gives, so it isn\'t shown.',
      simple: 'The question can\'t be answered on SQLite. Pick SAP HANA to try it.' });
    return { steps: S, outcome: 'Not supported on SQLite', slices };
  }
  const o = { mode: v.mode, date: v.mode === 'now' ? null : v.date };
  const S = steps(o, slices);
  const hits = slices.filter((s) => valid(s, validWindow(o)));
  return { steps: S, slices, o, outcome: `200 OK · ${hits.length} job${hits.length === 1 ? '' : 's'}${hits.length ? `: ${hits.map((s) => s.role).join(', ')}` : ''}` };
}
const PRESETS = [
  { label: 'As of now', values: { mode: 'now' }, expect: '200 OK · 2 jobs: Architect, Consultant', note: 'No temporal parameter, so data valid as of now: the open slices.' },
  { label: 'At 2017-01-01', values: {}, expect: '200 OK · 2 jobs: Developer, Consultant', note: 'Closed-open: the slice ending on 2017-01-01 is out, the Developer slice starting that day is in. capire prints the same two roles.' },
  { label: 'At 2016-12-31', values: { date: '2016-12-31' }, expect: '200 OK · 1 job: Developer', note: 'One day earlier, the consultant assignment hasn\'t started yet.' },
  { label: 'At 2013-06-01', values: { date: '2013-06-01' }, expect: '200 OK · 0 jobs', note: 'Before every slice\'s validFrom, nothing is valid.' },
  { label: 'Since 2018-01-01', values: { mode: 'from', date: '2018-01-01' }, expect: '200 OK · 3 jobs: Senior Developer, Architect, Consultant', note: 'A time period returns every slice valid at any time since that date.' },
  { label: 'Time travel on SQLite', values: { db: 'sqlite' }, expect: 'Not supported on SQLite', note: 'SQLite lacks the <code>session_context</code> variables.' },
  { label: 'Architect ended 2026-01-01', values: { mode: 'now', slices: SLICE_JSON.replace('"validFrom": "2018-09-15", "validTo": "open"', '"validFrom": "2018-09-15", "validTo": "2026-01-01"') }, expect: '200 OK · 1 job: Consultant', note: 'Close the open slice and it no longer counts as of now.' },
];

export function mountTemporalData(stage) {
  const host = stage.querySelector('#td-flow');
  const qBtns = [...stage.querySelectorAll('#td-query button')];
  const dateField = stage.querySelector('#td-date-f');
  const range = stage.querySelector('#td-date');
  const out = stage.querySelector('#td-date-out');
  const dateLabel = stage.querySelector('#td-date-l');
  const dates = { at: '2017-01-01', from: '2016-01-01' };
  let o, S, flow, code, player, slices = SLICES;

  const read = () => {
    const mode = qBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.q;
    return { mode, date: mode === 'now' ? null : dates[mode] };
  };

  flow = new Flow(host, { label: 'A temporal query travelling to the time slices of Alice\'s work assignments', actors: ACTORS });
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${TABLE}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.code[0], st.code[1]);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function syncDateUi() {
    dateField.hidden = o.mode === 'now';
    if (o.mode === 'now') return;
    dateLabel.textContent = o.mode === 'at' ? 'sap-valid-at date' : 'sap-valid-from date';
    range.value = dateToMonth(o.date);
    out.textContent = o.date;
    range.setAttribute('aria-valuetext', o.date);
  }

  function setup({ play = false, toDb = false } = {}) {
    o = read();
    syncDateUi();
    S = steps(o, slices);
    flow.reserve(S);
    const f = files(o);
    if (!code) code = codePanel(stage.querySelector('#td-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'Temporal query' });
    else { flow.state = null; player.setSteps(caps); }
    if (toDb) player.go(3);
    else if (play && !reducedMotion()) player.play();
  }

  qBtns.forEach((b) => b.addEventListener('click', () => {
    qBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup({ play: true });
  }));
  range.addEventListener('keydown', (e) => e.stopPropagation()); // arrow keys move the date, not the player
  range.addEventListener('input', () => {
    dates[o.mode] = monthToDate(+range.value);
    setup({ toDb: true });
  });
  setup();

  mountLab(stage, {
    summary: 'Change the query, the date, the database and the time slices',
    intro: 'Pick the query and type a date, choose the database, or edit Alice\'s time slices as JSON. Then run it and watch which slices light up.',
    fields: [
      { id: 'mode', label: 'Query', type: 'select', options: [['now', 'As of now (no parameter)'], ['at', 'Time travel: sap-valid-at'], ['from', 'Time period: sap-valid-from']] },
      { id: 'date', label: 'Date (YYYY-MM-DD)', type: 'text', hint: 'Not used for as of now' },
      { id: 'db', label: 'Database', type: 'select', options: [['hana', 'SAP HANA'], ['sqlite', 'SQLite']] },
      { id: 'slices', label: 'Time slices of WorkAssignments (JSON)', type: 'json', rows: 9, wide: true, hint: 'validTo "open" means no end. Periods are closed-open and must not overlap per ID.' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'td-senior', title: 'Travel to the senior days', task: 'With a time-travel query and the slices as they are, get back exactly Senior Developer and Consultant.',
        start: {}, outcome: '200 OK · 2 jobs: Senior Developer, Consultant',
        check: (v) => (v.mode === 'at' && v.slices === SLICE_JSON) || 'Use sap-valid-at and leave the slices as they are.',
        hint: 'Look at the Senior Developer slice: its <code>validFrom</code> is the first day it counts.',
        solution: { date: '2017-04-01' },
        done: 'Validity periods are closed-open: a slice is valid from its <code>validFrom</code>, included, up to its <code>validTo</code>, not included. <code>sap-valid-at</code> reads a snapshot as valid on that date.' },
      { id: 'td-history', title: 'All history since 2016', task: 'Read every time slice of Alice\'s jobs valid at any time since January 1, 2016.',
        start: { mode: 'at', date: '2017-01-01' }, outcome: '200 OK · 5 jobs: Developer, Developer, Senior Developer, Architect, Consultant',
        check: (v) => v.mode === 'from' || 'Use a time-period query.',
        hint: 'Time travel reads one moment. Which parameter reads a period?',
        solution: { mode: 'from', date: '2016-01-01' },
        done: '<code>sap-valid-from</code> reads all history of data as valid since that date. You would add <code>validFrom</code> to <code>$select</code> in such time-period queries.' },
      { id: 'td-lead', title: 'A new role for Alice', task: 'Record that Alice became Lead Architect on 2025-01-01, so that an as-of-now query returns Lead Architect and Consultant.',
        start: { mode: 'now' },
        check: (v, r) => (v.mode === 'now' && /2 jobs/.test(r.outcome) && r.outcome.includes('Lead Architect') && r.outcome.includes('Consultant')) || 'As of now, Alice should have exactly Lead Architect and Consultant.',
        hint: 'Periods must not overlap. Close the Architect slice on the day the new one starts, then add the new slice.',
        solution: { slices: SLICE_JSON.replace('"validFrom": "2018-09-15", "validTo": "open"', '"validFrom": "2018-09-15", "validTo": "2025-01-01"').replace('\n]', ',\n  { "ID": "WA1", "validFrom": "2025-01-01", "validTo": "open", "role": "Lead Architect" }\n]') },
        done: 'Temporal entities record each change as an individual time slice; validity periods are non-overlapping and closed-open. In a real app, writing temporal data must be done in custom handlers.' },
    ],
    run: labRun,
    onRun(r, v) {
      qBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.q === v.mode)));
      slices = r.slices;
      if (v.mode !== 'now' && isDate(v.date)) dates[v.mode] = v.date;
      o = read();
      syncDateUi();
      out.textContent = o.mode === 'now' ? '' : v.date;
      code.setCode('req', request(o));
      S = r.steps;
      flow.reserve(S);
      flow.state = null;
      player.setSteps(S.map((s) => ({ caption: s.cap, simple: s.simple })));
      if (!reducedMotion()) player.play();
    },
    onReset() {
      slices = SLICES; dates.at = '2017-01-01'; dates.from = '2016-01-01';
      qBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.q === 'at')));
      setup();
    },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A slice has <code>validFrom 2014-01-01</code> and <code>validTo 2017-01-01</code>. Is it valid on 2017-01-01?', options: ['Yes', 'No'], answer: 1,
      why: 'Validity periods are closed-open intervals: valid from <code>validFrom</code> up to, but not including, <code>validTo</code>.' },
    { q: 'A READ request has no temporal query parameter. Which data comes back?', options: ['All history', 'Data valid as of now', 'Nothing until you add sap-valid-at'], answer: 1,
      why: 'READ requests without specifying any temporal query parameter will automatically return data valid as of now.' },
    { q: 'What makes an entity temporal for CAP\'s built-in support?', options: ['A key named validFrom', 'Elements annotated with @cds.valid.from/to', 'Calling a temporal handler'], answer: 1,
      why: 'The annotation pair <code>@cds.valid.from/to</code> triggers the built-in mechanisms for serving temporal data. Aspect <code>temporal</code> just adds such a pair.' },
    { q: 'How is one time slice identified in the database?', options: ['By ID alone', 'By ID + validFrom', 'By validTo'], answer: 1,
      why: 'Time slices are uniquely identified by the conceptual <code>key</code> + <code>validFrom</code>: the DDL has <code>PRIMARY KEY ( ID, validFrom )</code>.' },
    { q: 'You run a time-travel query on SQLite. What does capire say?', options: ['It works the same', 'Not supported: SQLite lacks session_context variables'], answer: 1,
      why: 'Time-travel queries aren\'t supported on SQLite due to the lack of session_context variables.' },
  ], { href: HREF.page });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
