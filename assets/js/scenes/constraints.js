// Scene: a Travels request from the browser meets capire's declarative constraints
// (the @capire/xtravels excerpt in guides/services/constraints). Static @mandatory checks
// run on the input data; @assert: (case ...) constraints are collected into a validation
// query that runs on the database after the INSERT. Any failure rejects the request and
// rolls the transaction back, as capire's "Served Out-of-the-Box" section describes.
// The lab lets the reader edit the payload, switch each annotation on or off and change the
// minimum description length. The case expressions are evaluated with SQL's null rules.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const HREF = {
  page: 'https://cap.cloud.sap/docs/guides/services/constraints',
  ootb: 'https://cap.cloud.sap/docs/guides/services/constraints#served-out-of-the-box',
  fiori: 'https://cap.cloud.sap/docs/guides/services/constraints#served-to-fiori-uis',
  mandatory: 'https://cap.cloud.sap/docs/guides/services/constraints#mandatory',
  assert: 'https://cap.cloud.sap/docs/guides/services/constraints#assert-constraint',
};

const ALL_ON = { mDesc: false, aDesc: true, mAgency: true, aAgency: true, mBegin: true, aBegin: true, aFee: true, min: 3 };

function cdsFor(o) {
  const L = ["using { TravelService } from './travel-service';", 'annotate TravelService.Travels with {', ''];
  if (o.aDesc) L.push('  Description @assert: (case', `    when length(Description) < ${o.min} then 'Description too short'`, '  end);', '');
  if (o.mAgency || o.aAgency) {
    if (o.aAgency) L.push(`  Agency ${o.mAgency ? '@mandatory ' : ''}@assert: (case`, "    when not exists Agency then 'Agency does not exist'", '  end);', '');
    else L.push('  Agency @mandatory;', '');
  }
  if (o.mBegin || o.aBegin) {
    if (o.aBegin) L.push(`  BeginDate ${o.mBegin ? '@mandatory ' : ''}@assert: (case`, "    when BeginDate > EndDate then 'ASSERT_BEGINDATE_BEFORE_ENDDATE'", '    when exists Bookings [Flight.date < Travel.BeginDate]', "      then 'ASSERT_BOOKINGS_IN_TRAVEL_PERIOD'", '  end);', '');
    else L.push('  BeginDate @mandatory;', '');
  }
  if (o.aFee) L.push('  BookingFee @assert: (case', "    when BookingFee < 0 then 'ASSERT_BOOKING_FEE_NON_NEGATIVE'", '  end);', '');
  L.push('}');
  return L.join('\n');
}
function sqlFor(o) {
  const cols = [];
  if (o.aDesc) cols.push(['  (case', `    when length(Description) < ${o.min} then 'Description too short'`, '  end) as Description']);
  if (o.aAgency) cols.push(['  (case', "    when not exists Agency then 'Agency does not exist'", '  end) as Agency']);
  if (o.aBegin) cols.push(['  (case', "    when BeginDate > EndDate then 'ASSERT_BEGINDATE_BEFORE_ENDDATE'", '    when exists Bookings [Flight.date < Travel.BeginDate]', "      then 'ASSERT_BOOKINGS_IN_TRAVEL_PERIOD'", '  end) as BeginDate']);
  if (o.aFee) cols.push(['  (case', "    when BookingFee < 0 then 'ASSERT_BOOKING_FEE_NON_NEGATIVE'", '  end) as BookingFee']);
  if (!cols.length) return '-- no @assert constraints: no validation query';
  return ['SELECT from TravelService.Travels {', cols.map((c) => c.join('\n')).join(',\n'), '}'].join('\n');
}
const CDS = cdsFor(ALL_ON);

const TRAVELS = [
  { ID: 1, Description: 'Rome by train', Agency_ID: '070001', BeginDate: '2027-04-02', EndDate: '2027-04-09' },
  { ID: 2, Description: 'Alps hiking', Agency_ID: '070003', BeginDate: '2027-06-14', EndDate: '2027-06-20' },
];
const AGENCIES = ['070001', '070002', '070003'];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'Fiori UI, browser', outCaption: 'Sends a new travel', inCaption: 'Gets the response', grow: 1.05, min: 220,
    info: { what: 'Someone saving a new travel in a Fiori UI. The browser sends the travel as JSON in a <code>POST</code>.',
      like: 'A traveller handing a booking form to a travel agent.',
      capire: 'For Fiori UIs as clients the error messages will be automatically be equiped with relevant <code>target</code> properties to attach them to the respective fields on the UIs.', href: HREF.fiori } },
  { id: 'srv', kind: 'service', title: 'TravelService', sub: 'CAP runtime', grow: 2,
    info: { what: 'The service that accepts the travel. Nobody wrote checking code: the constraints are annotations in <code>srv/travel-constraints.cds</code>, and CAP enforces them.',
      like: 'A travel agent with a printed checklist of rules, rather than someone making up checks on the spot.',
      capire: 'The constraints are enforced automatically by the CAP runtimes on any input, and if failures occur, the request is ultimately rejected and the transaction rolled back.', href: HREF.ootb },
    stations: [
      { id: 'input', title: 'input checks', code: '@mandatory', does: 'Rejects missing or empty required values',
        info: { what: 'Checks the input data itself, before anything is written. Elements marked <code>@mandatory</code> must be there and not empty.',
          like: 'The agent glancing at the form: is every required box filled in? If not, it goes straight back to you.',
          capire: 'Elements marked with <code>@mandatory</code> are checked for missing and empty input and respective requests are rejected.',
          code: "Agency @mandatory ...\nBeginDate @mandatory ...", href: HREF.mandatory } },
      { id: 'write', title: 'on', code: 'generic handler', does: 'Inserts the travel, not committed yet',
        info: { what: 'CAP\'s generic handler writes the new travel. The <code>@assert</code> constraints haven\'t run yet: they need the data in the database.',
          like: 'The agent pencils the booking into the ledger, but doesn\'t sign it off yet.',
          capire: 'This in turn means, that first the respective <code>INSERT</code>s and <code>UPDATE</code>s are sent to the database, followed by the validation query.', href: HREF.ootb } },
      { id: 'validate', title: 'validation', code: '@assert: (case ...)', lane: 'out', does: 'Runs all @assert checks in one query',
        info: { what: 'Collects every <code>@assert: (case ...)</code> into one query, runs it on the database, and turns any non-null column into an error message.',
          like: 'A supervisor who checks the pencilled booking against the files, and rubs it out if any rule is broken.',
          capire: 'Some of the checks, for example, the static <code>@mandatory</code> checks, are validated directly on the input data, while the ones specified with <code>@assert:(&lt;constraint&gt;)</code> are collected into a query and pushed down to the database for execution.',
          code: "SELECT from TravelService.Travels {\n  (case\n    when length(Description) < 3 then 'Description too short'\n  end) as Description,\n  ...\n}", href: HREF.ootb } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'one transaction', grow: 1.45, min: 320, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: 'The database runs the <code>INSERT</code> and then the validation query, all inside one transaction. A failure rolls the whole thing back.',
      like: 'A ledger written in pencil until the supervisor signs: one rubber covers everything written for this booking.',
      capire: 'Push down to the database is a general principle applied in CAP.', href: HREF.ootb },
    table: { name: 'Travels', key: 'ID', columns: ['Description', 'BeginDate', 'EndDate'], rows: TRAVELS,
      info: { what: 'The table of travels. The new travel arrives as row 3, and leaves again if a constraint fails. Agency and BookingFee are stored too, but not drawn.',
        like: 'The page in the ledger for this season\'s trips.' } } },
];

// cfg: annotation switches + body. Returns { steps, outcome, summary }.
function simulate(o, b, flavour = '') {
  const NEW = { ID: 3, Description: b.Description ?? '', Agency_ID: b.Agency_ID ?? '', BeginDate: b.BeginDate ?? '', EndDate: b.EndDate ?? '' };
  const withNew = [...TRAVELS, NEW];
  const T = (x = {}) => ({ db: { rows: TRAVELS, ...x } });
  const bodyLines = Object.entries(b).flatMap(([n, v]) => (n.endsWith('Date') ? [[n, ''], `  ${JSON.stringify(v)}`] : [[n, JSON.stringify(v)]]));
  const post = { title: 'HTTP request', meta: 'POST', pill: 'POST Travels', lines: ['/Travels', ...bodyLines] };
  const g = { user: { ...post, title: 'Sent' } };
  const req = (extra = [], em = []) => ({ title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'CREATE'"], ['target', 'Travels'], ...extra], em: em.map((i) => i + 2) });
  const empty = (v) => v === undefined || v === null || v === '';

  const userCap = {
    ok: 'The user saves a new travel with all fields filled in correctly.',
    missing: 'The user saves a new travel without an agency. The request body has no <code>Agency_ID</code>.',
    short: 'The user saves a new travel with the description <code>"ab"</code>.',
    agency: 'The user saves a new travel for agency <code>999999</code>, which doesn\'t exist.',
    dates: 'The user saves a new travel that begins on May 10 but ends on May 1.',
  }[flavour] || 'The user saves a new travel with the data in the body.';
  const first = { at: 'user', token: post, tables: T(), file: 'cds', code: [], cap: userCap, simple: 'The user fills in a new trip and presses Save.' };

  // 1. static @mandatory checks on the input data
  const mand = [o.mAgency && ['Agency', 'Agency_ID'], o.mBegin && ['BeginDate', 'BeginDate']].filter(Boolean);
  const missing = mand.filter(([, f]) => empty(b[f]));
  const mandLines = mand.map(([el, f]) => [el, empty(b[f]) ? (b[f] === '' ? 'empty' : 'missing') : 'given']);
  if (missing.length) {
    const names = missing.map(([el]) => el);
    const lines = missing.map(([el]) => `${el} @mandatory`);
    return { steps: [first,
      { at: 'input', token: req(mandLines, mandLines.map((l, i) => (l[1] !== 'given' ? i : -1)).filter((i) => i >= 0)), ghosts: g, notes: { input: `${names.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing` }, tables: T(), file: 'cds', code: lines,
        cap: `Static <code>@mandatory</code> checks are validated directly on the input data. ${names.map((n) => `<code>${n}</code>`).join(' and ')} ${missing.length > 1 ? 'are' : 'is'} checked for missing and empty input, and ${missing.length > 1 ? 'they are' : 'it is'} ${missing.every(([, f]) => b[f] === '') ? 'empty' : 'missing'}.`,
        simple: `The required box for ${names.join(' and ')} is empty, so the form can't go on.` },
      { at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'rejected', lines: ['{ "error": {', '  "message": "…",', `  "target": "${missing[0][1]}" } }`] }, ghosts: g,
        dim: ['write', 'validate'], notes: { input: 'Rejected', write: 'Never reached', validate: 'Never reached' }, tables: T(), file: 'cds', code: lines,
        cap: 'The request is rejected before anything is written: the database never sees it, and <code>Travels</code> keeps its two rows. For Fiori UIs, the error carries a <code>target</code> to attach it to the field.',
        simple: 'The form goes straight back to the user. Nothing was saved.' },
    ], outcome: `Error: ${names.join(' and ')} missing (@mandatory)`, summary: '@mandatory stopped it on the input data.' };
  }

  const insert = { title: 'SQL', meta: 'INSERT', pill: 'INSERT', lines: ['INSERT INTO Travels', '(ID, Description, …)', 'VALUES (?, ?, …)'] };
  const g2 = { ...g, db: { ...insert, title: 'Inserted' } };
  const S = [first,
    { at: 'input', token: req(mand.length ? mandLines : [['@mandatory', 'none']], mand.map((_, i) => i)), ghosts: g, notes: { input: mand.length ? `${mand.map(([el]) => el).join(' and ')} given` : 'No @mandatory' }, tables: T(), file: 'cds', code: mand.map(([el]) => `${el} @mandatory`),
      cap: mand.length ? `Static <code>@mandatory</code> checks are validated directly on the input data. ${mand.map(([el]) => `<code>${el}</code>`).join(' and ')} ${mand.length > 1 ? 'are both' : 'is'} there, so the request goes on.` : 'No element is marked <code>@mandatory</code>, so nothing is checked on the input data.',
      simple: mand.length ? 'Every required box is filled in, so the form moves on.' : 'No box is marked as required, so nothing is checked here.' },
    { at: 'write', token: req(), ghosts: g, notes: { write: 'Serves CREATE' }, tables: T(), file: 'cds', code: [],
      cap: 'The generic handler serves the <code>CREATE</code>. The <code>@assert</code> constraints haven\'t run yet.',
      simple: 'CAP\'s built-in handler gets ready to save the trip.' },
    { at: 'db', token: insert, ghosts: g, active: ['write'], tables: T({ rows: withNew, fresh: [3] }), file: 'cds', code: [],
      cap: 'First the respective <code>INSERT</code> is sent to the database. The new row is in <code>Travels</code>, inside a transaction that isn\'t committed yet.',
      simple: 'The trip is written into the table, but only in pencil for now.' },
    { at: 'db:back', token: { title: 'inserted', meta: '1 row', pill: '1 row', lines: ['Travels: 1 row inserted', 'not committed yet'] }, ghosts: g2, active: ['write'], tables: T({ rows: withNew }), file: 'cds', code: [],
      cap: 'The database reports the row as inserted. Now the constraints get their turn.',
      simple: 'The database says the trip is written. Now come the rule checks.' },
  ];

  // 2. @assert constraints: one case column per annotated element, SQL null rules
  const cmp = (x, y, f) => (x === null || x === undefined || y === null || y === undefined ? null : f(x, y));
  const cols = [];
  if (o.aDesc) { const r = cmp(b.Description, o.min, (d, m) => d.length < m); cols.push({ el: 'Description', msg: r ? 'Description too short' : null, line: `when length(Description) < ${o.min}` }); }
  if (o.aAgency) { const exists = !empty(b.Agency_ID) && AGENCIES.includes(b.Agency_ID); cols.push({ el: 'Agency', msg: exists ? null : 'Agency does not exist', line: 'when not exists Agency' }); }
  if (o.aBegin) { const r = cmp(b.BeginDate, b.EndDate, (x, y) => x > y); cols.push({ el: 'BeginDate', msg: r ? 'ASSERT_BEGINDATE_BEFORE_ENDDATE' : null, line: 'when BeginDate > EndDate', key: true }); }
  if (o.aFee) { const r = cmp(b.BookingFee, 0, (x, y) => x < y); cols.push({ el: 'BookingFee', msg: r ? 'ASSERT_BOOKING_FEE_NON_NEGATIVE' : null, line: 'when BookingFee < 0', key: true }); }

  if (!cols.length) {
    S.push({ at: 'validate', token: { title: 'no @assert', meta: 'commit', pill: 'commit', lines: ['no constraints to check', 'transaction committed'] }, ghosts: g2, notes: { validate: 'Nothing to check' }, tables: T({ rows: withNew }), file: 'sql', code: [],
      cap: 'No element carries <code>@assert</code>, so there is no validation query. The transaction is committed.',
      simple: 'There are no extra rules to check, so the trip is saved for good.' });
  } else {
    const sel = { title: 'validation query', meta: 'SELECT', pill: 'SELECT', tree: true, lines: ['SELECT from Travels {', ...cols.map((c, i) => `  (case … end) as ${c.el}${i < cols.length - 1 ? ',' : ''}`), '} where ID = 3'] };
    const resLines = cols.flatMap((c) => (c.msg ? [`${c.el}:`, `  '${c.msg}'`] : [`${c.el}: null`]));
    const fails = cols.filter((c) => c.msg);
    const emRes = resLines.map((l, i) => (fails.some((c) => l === `${c.el}:` || (resLines[i - 1] === `${c.el}:`)) ? i : -1)).filter((i) => i >= 0);
    S.push({ at: 'validate', token: sel, ghosts: g2, notes: { validate: 'Builds one query' }, tables: T({ rows: withNew }), file: 'sql', code: cols.map((c) => c.line),
      cap: 'The constraints specified with <code>@assert: (&lt;constraint&gt;)</code> are collected into a query, one <code>case</code> column per annotated element.',
      simple: 'CAP puts all the rule checks together into one question for the database.' });
    S.push({ at: 'db', route: 'direct', token: sel, ghosts: g2, active: ['validate'], tables: T({ rows: withNew, hi: [3] }), file: 'sql', code: [1],
      cap: 'The validation query is pushed down to the database for execution, followed right after the <code>INSERT</code>. It reads the new row.',
      simple: 'The database checks the rules right where the data is.' });
    const nullNote = cols.filter((c) => !c.msg && ((c.el === 'Description' && empty(b.Description)) || (c.el === 'BeginDate' && (empty(b.BeginDate) || empty(b.EndDate))) || (c.el === 'BookingFee' && b.BookingFee === undefined)));
    S.push({ at: 'db:back', token: { title: 'messages', meta: fails.length ? `${fails.length} message${fails.length > 1 ? 's' : ''}` : 'all null', pill: fails.length ? `${fails.length} message${fails.length > 1 ? 's' : ''}` : 'all null', lines: resLines, em: emRes }, ghosts: g2, active: ['validate'], tables: T({ rows: withNew }), file: 'cds', code: fails.map((c) => c.line),
      cap: (fails.length ? `${fails.map((c) => `The <code>when</code> branch <code>${c.line.replace('when ', '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code> matches, so the <code>${c.el}</code> column comes back with its error message.`).join(' ')}` : 'No <code>when</code> branch matches, so every column comes back <code>null</code>: no messages.')
        + (nullNote.length ? ` ${nullNote.map((c) => `<code>${c.el}</code>`).join(' and ')}: a comparison with a missing value is <code>null</code> in SQL, so ${nullNote.length > 1 ? 'those branches don\'t' : 'that branch doesn\'t'} match.` : ''),
      simple: fails.length ? `${fails.length === 1 ? 'One rule is' : `${fails.length} rules are`} broken: ${fails.map((c) => c.msg).join(', ')}.` : 'Every rule is fine.' });
    if (fails.length) {
      S.push({ at: 'validate', token: { title: 'rejected', meta: 'rollback', pill: 'rollback', lines: [...fails.flatMap((c) => [`${c.el}:`, `  '${c.msg}'`]), 'request rejected,', 'transaction rolled back'], em: fails.flatMap((_, i) => [2 * i, 2 * i + 1]) }, ghosts: g2, notes: { validate: fails.length > 1 ? 'Constraints failed' : 'A constraint failed' },
        tables: T({ rows: withNew, struck: [3] }), file: 'cds', code: fails.map((c) => c.line),
        cap: 'A failure occurred, so the request is ultimately rejected and the transaction rolled back. The inserted row is undone.',
        simple: 'A rule is broken, so the pencilled trip is rubbed out again.' });
      const f0 = fails[0];
      S.push({ at: 'user:back', token: { title: 'Error response', meta: 'rejected', pill: 'rejected', lines: ['{ "error": {', f0.key ? '  "message": "…",' : `  "message": "${f0.msg}",`, `  "target": "${f0.el}" } }`, ...(fails.length > 1 ? [`+ ${fails.length - 1} more`] : [])] }, ghosts: g2, tables: T(), file: 'cds', code: fails.map((c) => c.line),
        cap: f0.key ? `<code>${f0.msg}</code> is an i18n key, looked up in the message bundle of the service with the user's preferred locale. <code>Travels</code> is back to its two rows.`
          : 'The error message from the <code>then</code> branch goes back to the user, with a <code>target</code> for the field on the Fiori UI. <code>Travels</code> is back to its two rows.',
        simple: `The user sees ${fails.length > 1 ? 'the messages' : 'the message'} next to the field. Nothing was saved.` });
      return { steps: S, outcome: `Error: ${fails.map((c) => c.msg).join(', ')}`, summary: 'The validation query found a broken rule.' };
    }
    S.push({ at: 'validate', token: { title: 'no messages', meta: 'commit', pill: 'commit', lines: ['all constraints pass', 'transaction committed'] }, ghosts: g2, notes: { validate: 'All pass' }, tables: T({ rows: withNew }), file: 'cds', code: [],
      cap: 'With no messages, the transaction is committed and the new travel stays in <code>Travels</code>.',
      simple: 'All rules are fine, so the trip is saved for good.' });
  }
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [['Description', JSON.stringify(b.Description ?? null)], ['Agency_ID', JSON.stringify(b.Agency_ID ?? null)], '…'] }, ghosts: g2, tables: T({ rows: withNew }), file: 'cds', code: [],
    cap: 'The user gets the created travel back. <code>Travels</code> now has three rows.',
    simple: 'The user sees the new trip. The table now has three trips.' });
  return { steps: S, outcome: '201 Created', summary: 'Every check passed.' };
}

// the five page scenarios: what the user sends
const CASES = {
  ok: { Description: 'Lisbon trip', Agency_ID: '070001', BeginDate: '2027-05-01', EndDate: '2027-05-10' },
  missing: { Description: 'Lisbon trip', BeginDate: '2027-05-01', EndDate: '2027-05-10' },
  short: { Description: 'ab', Agency_ID: '070001', BeginDate: '2027-05-01', EndDate: '2027-05-10' },
  agency: { Description: 'Lisbon trip', Agency_ID: '999999', BeginDate: '2027-05-01', EndDate: '2027-05-10' },
  dates: { Description: 'Lisbon trip', Agency_ID: '070001', BeginDate: '2027-05-10', EndDate: '2027-05-01' },
};

/* ----- the lab ----- */
const pretty = (o) => JSON.stringify(o, null, 2);
const LAB_DEFAULTS = { ...ALL_ON, body: pretty(CASES.short) };
const FIELDS = ['Description', 'Agency_ID', 'BeginDate', 'EndDate', 'BookingFee'];
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
function labRun(v) {
  if (v.aDesc && (v.min === '' || !Number.isInteger(v.min) || v.min < 0 || v.min > 50)) throw new LabError('Make the minimum length a whole number from 0 to 50.');
  const b = parseJson(v.body, 'The request body');
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new LabError('The body must be one JSON object, like { "Description": "Lisbon trip", ... }.');
  const extra = Object.keys(b).filter((k) => !FIELDS.includes(k));
  if (extra.length) throw new LabError(`Travels takes ${FIELDS.join(', ')} here, not ${extra.join(', ')}. Customer and Bookings aren't modelled.`);
  for (const k of ['Description', 'Agency_ID']) {
    if (k in b && b[k] !== null && typeof b[k] !== 'string') throw new LabError(`Make ${k} a string, like ${k === 'Agency_ID' ? '"070001"' : '"Lisbon trip"'}.`);
    if (typeof b[k] === 'string' && b[k] !== '' && !b[k].trim()) throw new LabError(`${k} holds only spaces. Whether that counts as empty input isn't modelled here.`);
  }
  for (const k of ['BeginDate', 'EndDate']) {
    if (k in b && b[k] !== null && b[k] !== '' && (typeof b[k] !== 'string' || !isDate(b[k]))) throw new LabError(`Make ${k} a date like "2027-05-01".`);
  }
  if ('BookingFee' in b && b.BookingFee !== null && typeof b.BookingFee !== 'number') throw new LabError('Make BookingFee a number, like 25 or -5.');
  if ((b.BeginDate === '' && !v.mBegin) || (b.EndDate === '')) throw new LabError('Leave a date out rather than sending "". An empty string date isn\'t modelled here.');
  if (b.Description === null || b.Agency_ID === null || b.BookingFee === null || b.BeginDate === null || b.EndDate === null) throw new LabError('Leave the element out instead of sending null. Explicit nulls aren\'t modelled here.');
  return simulate(v, b);
}
const PRESETS = [
  { label: 'A valid travel', values: { body: pretty(CASES.ok) }, expect: '201 Created', note: 'Every <code>@mandatory</code> element is there, and every <code>case</code> column comes back <code>null</code>.' },
  { label: 'No agency', values: { body: pretty(CASES.missing) }, expect: 'Error: Agency missing (@mandatory)', note: 'Static <code>@mandatory</code> checks run on the input data, before the INSERT.' },
  { label: 'No agency, no @mandatory', values: { mAgency: false, body: pretty(CASES.missing) }, expect: 'Error: Agency does not exist', note: 'Without <code>@mandatory</code> the row is inserted, and <code>not exists Agency</code> is true for a missing agency.' },
  { label: 'Description "ab", min 2', values: { min: 2 }, expect: '201 Created', note: '<code>length(\'ab\') &lt; 2</code> is false, so no message.' },
  { label: 'Two broken rules', values: { body: pretty({ ...CASES.short, BeginDate: '2027-05-10', EndDate: '2027-05-01' }) }, expect: 'Error: Description too short, ASSERT_BEGINDATE_BEFORE_ENDDATE', note: 'One validation query checks every constraint, so both messages come back.' },
  { label: 'Negative booking fee', values: { body: pretty({ ...CASES.ok, BookingFee: -5 }) }, expect: 'Error: ASSERT_BOOKING_FEE_NON_NEGATIVE', note: 'The message is an i18n key, looked up in the service\'s message bundle.' },
  { label: 'No EndDate', values: { body: pretty({ Description: 'Lisbon trip', Agency_ID: '070001', BeginDate: '2027-05-10' }) }, expect: '201 Created', note: '<code>BeginDate &gt; EndDate</code> with no EndDate is <code>null</code>, not true: no branch matches.' },
  { label: 'Begins after it ends, no @assert', values: { aBegin: false, body: pretty(CASES.dates) }, expect: '201 Created', note: 'Switch off the constraint and nothing checks the dates.' },
];

export function mountConstraints(stage) {
  const choices = stage.querySelector('#cn-choices');
  const flow = new Flow(stage.querySelector('#cn-flow'), { actors: ACTORS, label: 'A new travel checked by declarative constraints' });
  const code = codePanel(stage.querySelector('#cn-code'), [
    { id: 'cds', label: 'srv/constraints.cds', lang: 'cds', code: CDS },
    { id: 'sql', label: 'validation query', lang: 'sql', code: sqlFor(ALL_ON) },
  ], { label: 'Constraints and the validation query' });
  const S = Object.fromEntries(Object.entries(CASES).map(([k, b]) => [k, simulate(ALL_ON, b, k).steps]));
  let cur = S.short;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = cur[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => cur.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Constraint check' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    code.setCode('cds', CDS); code.setCode('sql', sqlFor(ALL_ON));
    cur = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the travel, the annotations and the minimum length',
    intro: 'Edit the JSON the user sends, switch each constraint on or off, and change the minimum length of <code>Description</code>. The constraints file and the validation query follow what you set.',
    fields: [
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 6, wide: true, hint: 'POST Travels. Elements: Description, Agency_ID, BeginDate, EndDate, BookingFee. Agencies 070001 to 070003 exist.' },
      { id: 'min', label: 'Description min length', type: 'number', hint: 'when length(Description) < …' },
      { id: 'aDesc', label: '<code>Description @assert</code>', type: 'toggle' },
      { id: 'mAgency', label: '<code>Agency @mandatory</code>', type: 'toggle' },
      { id: 'aAgency', label: '<code>Agency @assert</code> (exists)', type: 'toggle' },
      { id: 'mBegin', label: '<code>BeginDate @mandatory</code>', type: 'toggle' },
      { id: 'aBegin', label: '<code>BeginDate @assert</code> (before EndDate)', type: 'toggle' },
      { id: 'aFee', label: '<code>BookingFee @assert</code> (not negative)', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'cn-min', title: 'Let "ab" through', task: 'Make the travel with description <code>"ab"</code> get saved, without changing the body and without switching off the Description constraint.',
        start: {}, outcome: '201 Created',
        check: (v) => (v.body === LAB_DEFAULTS.body && v.aDesc) || 'Keep the body as it is and the Description @assert on.',
        hint: 'The constraint compares <code>length(Description)</code> with a number you can change.',
        solution: { min: 2 },
        done: '<code>length(\'ab\') &lt; 2</code> is false, so the <code>case</code> returns no message for <code>Description</code>. Only a matching <code>when</code> branch raises its error.' },
      { id: 'cn-exists', title: 'Fail later, on the database', task: 'The travel has no agency and is stopped by <code>@mandatory</code> before anything is written. Change the annotations so it is stopped by the <code>exists</code> check on the database instead.',
        start: { body: pretty(CASES.missing) }, outcome: 'Error: Agency does not exist',
        check: (v) => v.aAgency || 'Keep the Agency @assert on.',
        hint: 'Which checks run directly on the input data, and which are pushed down to the database?',
        solution: { mAgency: false },
        done: 'Static <code>@mandatory</code> checks are validated directly on the input data. Without it, the row is inserted, the validation query runs, <code>not exists Agency</code> matches, and the transaction is rolled back.' },
      { id: 'cn-two', title: 'Two messages at once', task: 'Send a travel that breaks two different <code>@assert</code> constraints, so both messages come back from one validation query.',
        start: { body: pretty(CASES.ok) },
        check: (v, r) => (/^Error: /.test(r.outcome) && r.outcome.includes(',') && !r.outcome.includes('@mandatory')) || 'Break two @assert constraints, not a @mandatory one.',
        hint: 'Look at the constraints on <code>Description</code>, <code>BeginDate</code> and <code>BookingFee</code>.',
        solution: { body: pretty({ ...CASES.ok, Description: 'ab', BookingFee: -5 }) },
        done: 'The <code>@assert</code> constraints are collected into one query, one <code>case</code> column per annotated element, so every failing element comes back with its message.' },
    ],
    run: labRun,
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('cds', cdsFor(v));
      code.setCode('sql', sqlFor(v));
      cur = r.steps;
      flow.reserve([...Object.values(S).flat(), ...cur]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="short"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'The agency is missing and <code>Agency</code> is <code>@mandatory</code>. Does the INSERT reach the database?', options: ['Yes, then it is rolled back', 'No, the request is rejected first'], answer: 1,
      why: 'Static <code>@mandatory</code> checks are validated directly on the input data, so the request is rejected before anything is written.' },
    { q: 'When does an <code>@assert: (case ...)</code> constraint run?', options: ['Before the INSERT, in the service', 'After the INSERT, as a query on the database'], answer: 1,
      why: 'They are collected into a query and pushed down to the database: first the INSERTs and UPDATEs are sent, followed by the validation query.' },
    { q: 'A constraint fails after the row was inserted. What happens to the row?', options: ['It stays, with an error flag', 'The transaction is rolled back'], answer: 1,
      why: 'If failures occur, the request is ultimately rejected and the transaction rolled back.' },
    { q: 'Two constraints fail for the same travel. How many validation queries run?', options: ['One, with a column per constraint', 'One per constraint'], answer: 0,
      why: 'capire\'s validation query is one <code>SELECT</code> with one <code>case</code> column per annotated element.' },
  ], { href: HREF.page });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cn-flow'));
  }
}
