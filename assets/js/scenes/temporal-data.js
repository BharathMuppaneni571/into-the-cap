// Scene: a READ request travels from the browser through HRService, which sets the $valid session variables
// from the temporal query parameter, to the time slices of Alice's work assignments. The slices valid in that
// window light up and come back as the expanded jobs. Model, DDL, requests, $valid values and results from capire
// guides/domain/temporal-data. capire doesn't print the filter SQL: the picture applies its closed-open rule.
// The slice dates come from capire's samples (validFrom values of the transitive example); validTo is the next
// slice's validFrom, as closed-open, non-overlapping periods require.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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

function steps(o) {
  const w = validWindow(o);
  const hits = SLICES.filter((s) => valid(s, w));
  const T = (extra = {}) => ({ db: { rows: SLICES, ...extra } });
  const param = o.mode === 'now' ? [] : o.mode === 'at' ? ['sap-valid-at=', `date'${o.date}'`] : ['sap-valid-from=', `date'${o.date}'`];
  const http = { title: 'HTTP request', meta: 'GET', pill: 'GET Employees', lines: ['Employees?', ...param, '$expand=jobs(…)'], em: param.length ? [1, 2] : [] };
  const g = { user: { ...http, title: 'Sent', em: [] } };
  const vars = [['$valid.from', w.from], ['$valid.to', w.to || 'not printed by capire']];
  const res = ['Alice, jobs:', ...hits.map((s) => (o.mode === 'from' ? [s.validFrom, s.role] : `  ${s.role}`))];
  const sql = { title: 'SQL', meta: 'on SAP HANA', pill: 'SELECT', lines: ['SELECT … FROM', TABLE.replace(/_/g, '_\u200b'), 'with session_context', "  'valid-from', 'valid-to'"] };
  const atEdge = o.mode === 'at' && SLICES.some((s) => s.validTo === o.date);
  return [
    { at: 'user', token: http, tables: T(), code: ['req', ['GET']],
      cap: {
        now: 'The browser reads employees with their jobs, without any temporal query parameter.',
        at: `A time-travel query: <code>sap-valid-at=date'${o.date}'</code> reads a snapshot of the data as valid on that date.`,
        from: `A time-period query: <code>sap-valid-from=date'${o.date}'</code> reads all history of data valid since that date.`,
      }[o.mode] },
    { at: 'valid', token: { title: '$valid', meta: 'session variables', pill: '$valid', lines: vars, em: o.mode === 'from' ? [0] : [0, 1] }, ghosts: g, notes: { valid: o.mode === 'now' ? 'As of now' : o.mode === 'at' ? '1 ms window' : 'From a date on' }, tables: T(), code: ['req', ['GET']],
      cap: o.mode === 'now'
        ? 'READ requests without a temporal query parameter return data valid as of now: <code>$valid</code> is set to a 1 ms window at the current time.'
        : o.mode === 'at' ? `The values of <code>$valid</code>, and so the respective session variables, are set to a 1 ms window at ${o.date}.` : `<code>$valid.from</code> is set to the start of the period, ${o.date}.` },
    { at: 'read', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['target', 'Employees'], ['expand', 'jobs'], ['jobs valid', 'within $valid']], em: [2] }, ghosts: g, notes: { read: 'Serves READ' }, tables: T(), code: ['cds', ['entity WorkAssignments : temporal']],
      cap: '<code>WorkAssignments : temporal</code>: the annotations <code>@cds.valid.from/to</code> trigger the built-in support for serving temporal data, so the generic handler reads only the time slices valid within <code>$valid</code>.' },
    { at: 'db', token: sql, ghosts: g, active: ['read'], tables: T({ hi: hits.map((s) => s.k) }), code: ['common', ['validFrom', 'validTo']],
      cap: `Validity periods are non-overlapping and closed-open: valid from <code>validFrom</code> up to, but not including, <code>validTo</code>. ${atEdge ? `The slice ending on ${o.date} doesn't qualify; the one starting then does.` : `${hits.length} of ${SLICES.length} slices qualify.`}` },
    { at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: res }, ghosts: { ...g, db: { ...sql, title: 'Ran' } }, tables: T({ hi: hits.map((s) => s.k) }), code: ['req', ['$expand']],
      cap: o.mode === 'now' ? 'The result: Alice\'s work assignments valid as of now.' : o.mode === 'at' ? `The result: the snapshot as valid on ${o.date}. Drag the date and watch other slices light up.` : `The result: all time slices valid since ${o.date}, with <code>validFrom</code> selected.` },
  ];
}

export function mountTemporalData(stage) {
  const host = stage.querySelector('#td-flow');
  const qBtns = [...stage.querySelectorAll('#td-query button')];
  const dateField = stage.querySelector('#td-date-f');
  const range = stage.querySelector('#td-date');
  const out = stage.querySelector('#td-date-out');
  const dateLabel = stage.querySelector('#td-date-l');
  const dates = { at: '2017-01-01', from: '2016-01-01' };
  let o, S, flow, code, player;

  const read = () => {
    const mode = qBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.q;
    return { mode, date: mode === 'now' ? null : dates[mode] };
  };

  flow = new Flow(host, {
    label: 'A temporal query travelling to the time slices of Alice\'s work assignments',
    actors: [
      { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190 },
      { id: 'srv', kind: 'service', title: 'HRService', sub: 'srv/hr-service.cds', grow: 2.1, stations: [
        { id: 'valid', title: '$valid', code: 'from the query' },
        { id: 'read', title: 'on READ', code: 'generic handler' },
      ] },
      { id: 'db', kind: 'db', title: 'Database', sub: 'SAP HANA', grow: 2.2, min: 280, inCaption: 'SQL in', outCaption: 'Valid slices out',
        table: { name: TABLE, key: 'k', columns: ['ID', 'validFrom', 'validTo', 'role'], rows: SLICES } },
    ],
  });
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
    S = steps(o);
    flow.reserve(S);
    const f = files(o);
    if (!code) code = codePanel(stage.querySelector('#td-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap }));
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

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
