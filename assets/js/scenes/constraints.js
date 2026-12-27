// Scene: a Travels request from the browser meets capire's declarative constraints
// (the @capire/xtravels excerpt in guides/services/constraints). Static @mandatory checks
// run on the input data; @assert: (case ...) constraints are collected into a validation
// query that runs on the database after the INSERT. Any failure rejects the request and
// rolls the transaction back, as capire's "Served Out-of-the-Box" section describes.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const CDS = `using { TravelService } from './travel-service';
annotate TravelService.Travels with {

  Description @assert: (case
    when length(Description) < 3 then 'Description too short'
  end);

  Agency @mandatory @assert: (case
    when not exists Agency then 'Agency does not exist'
  end);

  BeginDate @mandatory @assert: (case
    when BeginDate > EndDate then 'ASSERT_BEGINDATE_BEFORE_ENDDATE'
    when exists Bookings [Flight.date < Travel.BeginDate]
      then 'ASSERT_BOOKINGS_IN_TRAVEL_PERIOD'
  end);

}`;

const SQL = `SELECT from TravelService.Travels {
  (case
    when length(Description) < 3 then 'Description too short'
  end) as Description,
  ...
}`;

const TRAVELS = [
  { ID: 1, Description: 'Rome by train', Agency_ID: '070001', BeginDate: '2027-04-02', EndDate: '2027-04-09' },
  { ID: 2, Description: 'Alps hiking', Agency_ID: '070003', BeginDate: '2027-06-14', EndDate: '2027-06-20' },
];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'Fiori UI, browser', outCaption: 'Sends a new travel', inCaption: 'Gets the response', grow: 1.05, min: 220 },
  { id: 'srv', kind: 'service', title: 'TravelService', sub: 'CAP runtime', grow: 2, stations: [
    { id: 'input', title: 'input checks', code: '@mandatory' },
    { id: 'write', title: 'on', code: 'generic handler' },
    { id: 'validate', title: 'validation', code: '@assert: (case ...)', lane: 'out' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one transaction', grow: 1.45, min: 320, inCaption: 'SQL in', outCaption: 'Result out',
    table: { name: 'Travels', key: 'ID', columns: ['Description', 'BeginDate', 'EndDate'], rows: TRAVELS } },
];

// the five requests: what the user sends, and which constraint answers
const CASES = {
  ok: { body: { Description: 'Lisbon trip', Agency_ID: '070001', BeginDate: '2027-05-01', EndDate: '2027-05-10' } },
  missing: { body: { Description: 'Lisbon trip', BeginDate: '2027-05-01', EndDate: '2027-05-10' }, mandatory: 'Agency',
    line: 'Agency @mandatory' },
  short: { body: { Description: 'ab', Agency_ID: '070001', BeginDate: '2027-05-01', EndDate: '2027-05-10' }, el: 'Description',
    msg: "'Description too short'", line: 'when length(Description) < 3' },
  agency: { body: { Description: 'Lisbon trip', Agency_ID: '999999', BeginDate: '2027-05-01', EndDate: '2027-05-10' }, el: 'Agency',
    msg: "'Agency does not exist'", line: 'when not exists Agency' },
  dates: { body: { Description: 'Lisbon trip', Agency_ID: '070001', BeginDate: '2027-05-10', EndDate: '2027-05-01' }, el: 'BeginDate',
    msg: "'ASSERT_BEGINDATE_BEFORE_ENDDATE'", line: 'when BeginDate > EndDate', key: true },
};

function steps(k) {
  const c = CASES[k];
  const b = c.body;
  const NEW = { ID: 3, Description: b.Description, Agency_ID: b.Agency_ID ?? '', BeginDate: b.BeginDate, EndDate: b.EndDate };
  const withNew = [...TRAVELS, NEW];
  const T = (x = {}) => ({ db: { rows: TRAVELS, ...x } });
  // dates go on their own line so the card stays readable in a narrow column
  const bodyLines = Object.entries(b).flatMap(([n, v]) => (n.endsWith('Date') ? [[n, ''], `  "${v}"`] : [[n, `"${v}"`]]));
  const post = { title: 'HTTP request', meta: 'POST', pill: 'POST Travels', lines: ['/Travels', ...bodyLines] };
  const g = { user: { ...post, title: 'Sent' } };
  const req = (extra = [], em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'CREATE'"], ['target', 'Travels'], ...extra], em: em.map((i) => i + 2) });

  if (c.mandatory) {
    return [
      { at: 'user', token: post, tables: T(), file: 'cds', code: [],
        cap: 'The user saves a new travel without an agency. The request body has no <code>Agency_ID</code>.' },
      { at: 'input', token: req([['Agency', 'missing'], ['BeginDate', 'given']], [0]), ghosts: g, notes: { input: 'Agency is missing' }, tables: T(), file: 'cds', code: [c.line],
        cap: 'Static <code>@mandatory</code> checks are validated directly on the input data. <code>Agency</code> is checked for missing and empty input, and it is missing.' },
      { at: 'user:back', route: 'direct', token: { title: 'Error response', meta: '400', pill: '400', lines: ['{ "error": {', '  "message": "…",', '  "target": "Agency_ID" } }'] }, ghosts: g,
        dim: ['write', 'validate'], notes: { input: 'Rejected', write: 'Never reached', validate: 'Never reached' }, tables: T(), file: 'cds', code: [c.line],
        cap: 'The request is rejected before anything is written: the database never sees it, and <code>Travels</code> keeps its two rows. For Fiori UIs, the error carries a <code>target</code> to attach it to the field.' },
    ];
  }

  const insert = { title: 'SQL', meta: 'INSERT', pill: 'INSERT', lines: ['INSERT INTO Travels', '(ID, Description, …)', 'VALUES (?, ?, …)'] };
  const sel = { title: 'validation query', meta: 'SELECT', pill: 'SELECT', tree: true, lines: ['SELECT from Travels {', '  (case … end) as Description,', '  (case … end) as Agency,', '  (case … end) as BeginDate', '} where ID = 3'] };
  const nulls = ['Description: null', 'Agency: null', 'BeginDate: null'];
  const resLines = k === 'ok' ? nulls : nulls.flatMap((l) => (l.startsWith(c.el + ':') ? [`${c.el}:`, `  ${c.msg}`] : [l]));
  const at = resLines.indexOf(`${c?.el}:`);
  const emRes = k === 'ok' ? [] : [at, at + 1];
  const g2 = { ...g, db: { ...insert, title: 'Inserted' } };

  const S = [
    { at: 'user', token: post, tables: T(), file: 'cds', code: [],
      cap: k === 'ok' ? 'The user saves a new travel with all fields filled in correctly.'
        : k === 'short' ? 'The user saves a new travel with the description <code>"ab"</code>.'
          : k === 'agency' ? 'The user saves a new travel for agency <code>999999</code>, which doesn\'t exist.'
            : 'The user saves a new travel that begins on May 10 but ends on May 1.' },
    { at: 'input', token: req([['Agency', 'given'], ['BeginDate', 'given']], [0, 1]), ghosts: g, notes: { input: 'Agency and BeginDate given' }, tables: T(), file: 'cds', code: ['Agency @mandatory', 'BeginDate @mandatory'],
      cap: 'Static <code>@mandatory</code> checks are validated directly on the input data. <code>Agency</code> and <code>BeginDate</code> are both there, so the request goes on.' },
    { at: 'write', token: req([], []), ghosts: g, notes: { write: 'Serves CREATE' }, tables: T(), file: 'cds', code: [],
      cap: 'The generic handler serves the <code>CREATE</code>. The <code>@assert</code> constraints haven\'t run yet.' },
    { at: 'db', token: insert, ghosts: g, active: ['write'], tables: T({ rows: withNew, fresh: [3] }), file: 'cds', code: [],
      cap: 'First the respective <code>INSERT</code> is sent to the database. The new row is in <code>Travels</code>, inside a transaction that isn\'t committed yet.' },
    { at: 'db:back', token: { title: 'inserted', meta: '1 row', pill: '1 row', lines: ['Travels: 1 row inserted', 'not committed yet'] }, ghosts: g2, active: ['write'], tables: T({ rows: withNew }), file: 'cds', code: [],
      cap: 'The database reports the row as inserted. Now the constraints get their turn.' },
    { at: 'validate', token: sel, ghosts: g2, notes: { validate: 'Builds one query' }, tables: T({ rows: withNew }), file: 'sql', code: [1, 2, 3, 4],
      cap: 'The constraints specified with <code>@assert: (&lt;constraint&gt;)</code> are collected into a query, one <code>case</code> column per annotated element.' },
    { at: 'db', route: 'direct', token: sel, ghosts: g2, active: ['validate'], tables: T({ rows: withNew, hi: [3] }), file: 'sql', code: [1],
      cap: 'The validation query is pushed down to the database for execution, followed right after the <code>INSERT</code>. It reads the new row.' },
    { at: 'db:back', token: { title: 'messages', meta: k === 'ok' ? 'all null' : '1 message', pill: k === 'ok' ? 'all null' : '1 message', lines: resLines, em: emRes }, ghosts: g2, active: ['validate'], tables: T({ rows: withNew }), file: 'cds', code: k === 'ok' ? [] : [c.line],
      cap: k === 'ok' ? 'No <code>when</code> branch matches, so every column comes back <code>null</code>: no messages.'
        : `The <code>when</code> branch <code>${c.line.replace('when ', '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code> matches, so the <code>${c.el}</code> column comes back with its error message.` },
  ];
  if (k === 'ok') {
    S.push({ at: 'validate', token: { title: 'no messages', meta: 'commit', pill: 'commit', lines: ['all constraints pass', 'transaction committed'] }, ghosts: g2, notes: { validate: 'All pass' }, tables: T({ rows: withNew }), file: 'cds', code: [],
      cap: 'With no messages, the transaction is committed and the new travel stays in <code>Travels</code>.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['Description', `"${b.Description}"`], ['Agency_ID', `"${b.Agency_ID}"`], '…'] }, ghosts: g2, tables: T({ rows: withNew }), file: 'cds', code: [],
      cap: 'The user gets the created travel back. <code>Travels</code> now has three rows.' });
    return S;
  }
  S.push({ at: 'validate', token: { title: 'rejected', meta: 'rollback', pill: 'rollback', lines: [`${c.el}:`, `  ${c.msg}`, 'request rejected,', 'transaction rolled back'], em: [0, 1] }, ghosts: g2, notes: { validate: 'A constraint failed' },
    tables: T({ rows: withNew, struck: [3] }), file: 'cds', code: [c.line],
    cap: 'A failure occurred, so the request is ultimately rejected and the transaction rolled back. The inserted row is undone.' });
  S.push({ at: 'user:back', token: { title: 'Error response', meta: '400', pill: '400', lines: ['{ "error": {', c.key ? '  "message": "…",' : `  "message": ${c.msg.replace(/'/g, '"')},`, `  "target": "${c.el}" } }`] }, ghosts: g2, tables: T(), file: 'cds', code: [c.line],
    cap: c.key ? '<code>ASSERT_BEGINDATE_BEFORE_ENDDATE</code> is an i18n key, looked up in the message bundle of the service with the user\'s preferred locale. <code>Travels</code> is back to its two rows.'
      : 'The error message from the <code>then</code> branch goes back to the user, with a <code>target</code> for the field on the Fiori UI. <code>Travels</code> is back to its two rows.' });
  return S;
}

export function mountConstraints(stage) {
  const choices = stage.querySelector('#cn-choices');
  const flow = new Flow(stage.querySelector('#cn-flow'), { actors: ACTORS, label: 'A new travel checked by declarative constraints' });
  const code = codePanel(stage.querySelector('#cn-code'), [
    { id: 'cds', label: 'srv/constraints.cds', lang: 'cds', code: CDS },
    { id: 'sql', label: 'validation query', lang: 'sql', code: SQL },
  ], { label: 'Constraints and the validation query' });
  const S = Object.fromEntries(Object.keys(CASES).map((k) => [k, steps(k)]));
  let cur = S.short;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = cur[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => cur.map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Constraint check' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    cur = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cn-flow'));
  }
}
