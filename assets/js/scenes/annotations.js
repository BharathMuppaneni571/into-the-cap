// Scene: a POST request from the browser meets the annotations of a CAP service as
// stations (input cleansing, input checks, the generic handler) on its way to the
// Books table, and either lands as a new row or comes back rejected.
// Behaviour: guides/services/constraints (@mandatory, @readonly, @assert.range with open
// intervals and _, @assert.format, @<anno>.message) and guides/domain#managed-data
// (@cds.on.insert, and how it differs from default). Annotation values are capire's
// samples; one entity combines them. The scenario buttons and the lab share one simulation.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/';
const J = (o) => JSON.stringify(o, null, 2); // a request body as the lab shows it
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ROWS = [
  { ID: 1, title: 'Jane Eyre', stock: 11, rating: 3, code: 'pear', createdAt: '08:01:12' },
  { ID: 2, title: 'The Raven', stock: 33, rating: 2, code: 'bear', createdAt: '08:14:40' },
  { ID: 3, title: 'Emma', stock: 7, rating: 1, code: 'year', createdAt: '08:30:05' },
];
const COLS = ['ID', 'title', 'stock', 'rating', 'createdAt'];
const NOW = '09:12:07';
const PATH = '/odata/v4/sue/Books';
const PATH_WRAP = '/odata/v4/\u200bsue/Books';
const ELEMENTS = ['ID', 'title', 'stock', 'rating', 'code', 'createdAt'];

const INFO = {
  user: { what: 'A client that creates a book with <code>POST</code>. It can send anything in the body, including fields it shouldn\'t fill.',
    like: 'A customer filling in an order form by hand: some boxes they skip, some they fill wrongly.' },
  srv: { what: 'Service <code>Sue</code>. Its annotations are rules written next to the elements, and CAP enforces them for you: no handler code needed.',
    like: 'A shop whose rules are printed on the order form, and staff who follow them for every customer.',
    capire: 'The constraints are enforced automatically by the CAP runtimes on any input, and if failures occur, the request is ultimately rejected and the transaction rolled back.', href: `${CAP}guides/services/constraints#served-out-of-the-box` },
  clean: { what: 'Values for <code>@readonly</code> elements and for elements filled by <code>@cds.on.insert</code> are dropped from the input. No error: they just disappear.',
    like: 'A clerk crossing out the boxes marked "office use only" before reading the form.',
    capire: 'That is, if a CREATE or UPDATE operation specifies values for such fields, these values are <strong>silently ignored</strong>.', code: 'stock : Integer @readonly;', href: `${CAP}guides/services/constraints#readonly` },
  check: { what: 'The input checks: <code>@mandatory</code>, <code>@assert.range</code> and <code>@assert.format</code>. If one fails, the request is rejected and nothing is written.',
    like: 'A checker who sends the form back if a required box is empty or a number is out of range.',
    capire: 'Elements marked with <code>@mandatory</code> are checked for missing and empty input and respective requests are rejected.', code: "title  : String  @mandatory;\nrating : Integer @assert.range: [ 0, 3 ];\ncode   : String  @assert.format: '[a-z]ear';", href: `${CAP}guides/services/constraints#input-validation` },
  generic: { what: 'CAP\'s generic handler serves the CREATE. It fills <code>@cds.on.insert</code> elements, like <code>createdAt</code> with <code>$now</code>, and writes the row.',
    like: 'The clerk who stamps the date on the form and files it.',
    capire: 'Use the annotations <code>@cds.on.insert</code> and <code>@cds.on.update</code> to signify elements to be auto-filled by the generic handlers upon insert and update.', href: `${CAP}guides/domain/#managed-data` },
  db: { what: 'The database stores the new row. The annotations above aren\'t database constraints: they are checked by CAP before the insert.',
    like: 'The filing cabinet: it only sees forms that passed the counter.',
    capire: 'Database constraints are meant to protect against data corruption due to programming errors, and are not meant for application-level input validation.', href: `${CAP}guides/databases/cdl-to-ddl#database-constraints` },
  table: { what: 'Three sample books. A successful request adds a fourth row; a rejected one leaves the table as it is. The <code>code</code> column is left out to save room.',
    like: 'A drawer of filed forms.' },
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200, info: INFO.user },
  { id: 'srv', kind: 'service', title: 'Sue', sub: 'srv/sue.cds', grow: 2.4, info: INFO.srv, stations: [
    { id: 'clean', title: 'cleanse', code: 'drops input values', does: 'Drops values the client may not set', info: INFO.clean },
    { id: 'check', title: 'check', code: 'rejects bad input', does: 'Rejects missing or invalid values', info: INFO.check },
    { id: 'generic', title: 'on', code: 'generic handler', does: 'Fills managed fields, writes the row', info: INFO.generic },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2.05, min: 300, inCaption: 'INSERT in', outCaption: 'Result out', info: INFO.db,
    table: { name: 'Books', key: 'ID', columns: COLS, rows: ROWS, info: INFO.table } },
];

/* ----- the model, from the annotations that are switched on ----- */
function modelFor(o) {
  const range = o.range ? `@assert.range: ${o.range}` : '';
  const ins = { insert: '@cds.on.insert: $now', default: 'default $now', none: '' }[o.createdAt];
  return [
    'service Sue {',
    '  entity Books {',
    '    key ID    : Integer;',
    `    title     : String${o.mandatory ? '    @mandatory' : ''};`,
    `    stock     : Integer${o.readonly ? '   @readonly' : ''};`,
    ...(o.rangeMsg && o.range ? [`    @assert.range.message: '${o.rangeMsg}'`] : []),
    `    rating    : Integer${range ? `   ${range}` : ''};`,
    `    code      : String${o.format ? `    @assert.format: '${o.format}'` : ''};`,
    `    createdAt : Timestamp${ins ? ` ${ins}` : ''};`,
    '  }',
    '}',
  ].join('\n');
}

// [ min, max ] with optional ( ) for open ends and _ for infinity
function parseRange(text) {
  const t = String(text).trim();
  if (!t) return null;
  const m = t.match(/^\[\s*(\()?\s*(-?\d+|_)\s*(\))?\s*,\s*(\()?\s*(-?\d+|_)\s*(\))?\s*\]$/);
  if (!m || !!m[1] !== !!m[3] || !!m[4] !== !!m[6]) throw new LabError('Write the range like [ 0, 3 ], with ( ) around a bound to exclude it, like [(0),3], or _ for infinity, like [(0),_].');
  const lo = m[2] === '_' ? -Infinity : Number(m[2]);
  const hi = m[5] === '_' ? Infinity : Number(m[5]);
  if (lo > hi) throw new LabError('The minimum is bigger than the maximum. Swap them.');
  return { lo, hi, loOpen: !!m[1], hiOpen: !!m[4], text: t };
}
const inRange = (r, x) => (r.loOpen ? x > r.lo : x >= r.lo) && (r.hiOpen ? x < r.hi : x <= r.hi);

function readBody(text) {
  const body = parseJson(text, 'The request body');
  if (body === undefined) throw new LabError('Send a body, like { "ID": 4, "title": "Eleonora" }.');
  if (typeof body !== 'object' || Array.isArray(body) || body === null) throw new LabError('The body must be one JSON object.');
  const extra = Object.keys(body).filter((k) => !ELEMENTS.includes(k));
  if (extra.length) throw new LabError(`Books has ${ELEMENTS.join(', ')} in this example, not ${extra.join(', ')}.`);
  Object.entries(body).forEach(([k, v]) => { if (v === null) throw new LabError(`null for ${k} isn't modelled here. Leave the field out instead.`); });
  if (!('ID' in body)) throw new LabError('Send an ID. It is an Integer key here, so CAP doesn\'t generate it.');
  if (!Number.isInteger(body.ID)) throw new LabError('Make ID a whole number, like 4.');
  if (ROWS.some((r) => r.ID === body.ID)) throw new LabError(`Book ${body.ID} already exists. Duplicate keys aren't modelled here: pick 4 or higher.`);
  ['stock', 'rating'].forEach((k) => { if (k in body && !Number.isInteger(body[k])) throw new LabError(`Make ${k} a whole number. Type checks aren't modelled here.`); });
  ['title', 'code'].forEach((k) => { if (k in body && typeof body[k] !== 'string') throw new LabError(`Make ${k} a string. Type checks aren't modelled here.`); });
  if ('createdAt' in body && !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(body.createdAt)) throw new LabError('Write createdAt like "2020-01-01T00:00:00Z".');
  return body;
}

function check(v) {
  const body = readBody(v.body);
  const range = parseRange(v.range);
  const format = String(v.format).trim();
  if (format) {
    if (format.startsWith('/')) throw new LabError('This page can\'t tell how CAP reads a pattern written with / delimiters. Write the pattern without them, like [a-z]ear.');
    try { new RegExp(format); } catch { throw new LabError('That pattern isn\'t a valid regular expression.'); }
  }
  if (!['insert', 'default', 'none'].includes(v.createdAt)) throw new LabError('Pick how createdAt is filled.');
  const rangeMsg = String(v.rangeMsg).trim();
  if (rangeMsg && !range) throw new LabError('A message for @assert.range needs a range. Fill in the range or clear the message.');
  if (/['\\]/.test(rangeMsg)) throw new LabError('Leave quotes and backslashes out of the message.');
  return { body, mandatory: !!v.mandatory, readonly: !!v.readonly, range: range?.text || '', r: range, rangeMsg, format, createdAt: v.createdAt };
}

const jsonLines = (body) => { const e = Object.entries(body); return e.map(([k, val], i) => `${i ? ' ' : '{'}"${k}": ${JSON.stringify(val)}${i < e.length - 1 ? ',' : ' }'}`); };
const dataLines = (body) => Object.entries(body).map(([k, val]) => `${k}: ${typeof val === 'string' ? `'${val}'` : val}`);

function simulate(o) {
  const body = o.body;
  const httpReq = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: [PATH_WRAP, ...jsonLines(body)] };
  const g = { user: { ...httpReq, title: 'Sent' } };
  const req = (lines, em = []) => ({ title: 'req.data', meta: 'CREATE Books', pill: 'req', lines, em });
  const S = [];
  const tables = (x = {}) => ({ db: { rows: ROWS, ...x } });
  S.push({ at: 'user', token: httpReq, tables: tables(), file: 'req', code: [1, 2],
    cap: `The browser sends <code>POST ${PATH}</code> with a new book in the body.`,
    simple: 'The browser sends a new book to the shop.' });

  // cleanse
  const drop = [];
  if (o.readonly && 'stock' in body) drop.push(['stock', '@readonly']);
  if (o.createdAt === 'insert' && 'createdAt' in body) drop.push(['createdAt', '@cds.on.insert']);
  const kept = Object.fromEntries(Object.entries(body).filter(([k]) => !drop.some(([d]) => d === k)));
  const data = dataLines(body);
  if (drop.length) {
    const idx = drop.map(([k]) => data.findIndex((l) => l.startsWith(`${k}:`)));
    S.push({ at: 'clean', token: req(data, idx), ghosts: g, notes: { clean: drop.map(([k, a]) => `${a}: ${k}`).join(', ') }, tables: tables(), file: 'model', code: drop.map(([, a]) => a),
      cap: drop.map(([k, a]) => (a === '@readonly'
        ? `Elements annotated with <code>@readonly</code> are protected against write operations. The request specifies a value for <code>${k}</code>…`
        : `<code>${k}</code> is to be auto-filled by the generic handlers upon insert. Data cannot be filled in from external clients…`)).join(' '),
      simple: `The body has ${drop.map(([k]) => `<code>${k}</code>`).join(' and ')}, which the client isn't allowed to fill.` });
    S.push({ at: 'clean', token: req(dataLines(kept)), ghosts: g, notes: { clean: `${drop.map(([k]) => k).join(', ')} ignored` }, tables: tables(), file: 'model', code: drop.map(([, a]) => a),
      cap: `…so ${drop.length === 1 ? 'that value is' : 'those values are'} <strong>silently ignored</strong>: no error, ${drop.map(([k]) => `<code>${k}</code>`).join(' and ')} ${drop.length === 1 ? 'is' : 'are'} simply dropped from the data.`,
      simple: `${drop.length === 1 ? 'It is' : 'They are'} quietly crossed out. No error.` });
  } else {
    const kept2 = [];
    if ('stock' in body) kept2.push('<code>stock</code> has no <code>@readonly</code> here, so it stays');
    if ('createdAt' in body) kept2.push(o.createdAt === 'default' ? '<code>createdAt</code> has a <code>default</code>, not <code>@cds.on.insert</code>, so the provided value stays' : '<code>createdAt</code> has no <code>@cds.on.insert</code> here, so it stays');
    S.push({ at: 'clean', token: req(data), ghosts: g, notes: { clean: 'Nothing to cleanse' }, tables: tables(), file: 'model', code: [],
      cap: `CAP turns the request into <code>req</code>. ${kept2.length ? `${kept2.join('; ')}.` : 'The body has no value for a protected element, so nothing is cleansed.'}`,
      simple: kept2.length ? 'Nothing is crossed out: every field the client sent may stay.' : 'Nothing needs crossing out.' });
  }

  // checks
  const kl = dataLines(kept);
  const fails = [];
  const ran = [];
  if (o.mandatory) {
    if (typeof kept.title === 'string' && kept.title !== '' && !kept.title.trim()) throw new LabError('capire says @mandatory checks for missing and empty input, but not whether blanks count as empty. Use "" or a real title.');
    ran.push('@mandatory');
    if (!('title' in kept) || kept.title === '') fails.push({ el: 'title', anno: '@mandatory', note: 'title is ' + ('title' in kept ? 'empty' : 'missing'),
      cap: `Elements marked with <code>@mandatory</code> are checked for missing and empty input. <code>title</code> is ${'title' in kept ? 'empty' : 'missing'}, so the request is rejected.`,
      simple: `The title is ${'title' in kept ? 'empty' : 'missing'}, but it is required.`, out: '@mandatory title' });
  }
  if (o.r) {
    if (!('rating' in kept)) throw new LabError('Send a rating: capire doesn\'t say what @assert.range does with a value that isn\'t in the input. Or clear the range.');
    ran.push('@assert.range');
    if (!inRange(o.r, kept.rating)) fails.push({ el: 'rating', anno: '@assert.range', note: `${kept.rating} is outside ${o.range}`,
      cap: `<code>@assert.range: ${esc(o.range)}</code> allows ${rangeWords(o.r)}. ${kept.rating} is outside, so the request is rejected${o.rangeMsg ? `, with the custom message from <code>@assert.range.message</code>` : ''}.`,
      simple: `The rating ${kept.rating} is outside the allowed range.`, out: o.rangeMsg || '@assert.range rating' });
  }
  if (o.format) {
    if (!('code' in kept)) throw new LabError('Send a code: capire doesn\'t say what @assert.format does with a value that isn\'t in the input. Or clear the pattern.');
    const part = new RegExp(o.format).test(kept.code);
    const whole = new RegExp(`^(?:${o.format})$`).test(kept.code);
    if (part !== whole) throw new LabError(`'${kept.code}' contains a match for the pattern but isn't one as a whole. capire doesn't say whether the pattern must match the whole value, so pick a value where both agree.`);
    ran.push('@assert.format');
    if (!whole) fails.push({ el: 'code', anno: '@assert.format', note: `'${kept.code}' doesn't match`,
      cap: `All string input must match the regular expression <code>${esc(o.format)}</code>. <code>'${esc(kept.code)}'</code> doesn't, so the request is rejected.`,
      simple: `The code '${esc(kept.code)}' doesn't have the required shape.`, out: '@assert.format code' });
  }
  if (fails.length > 1) throw new LabError(`More than one check fails (${fails.map((f) => f.anno).join(', ')}). capire says the request is rejected, but doesn't show whether the error lists them all, so fix all but one.`);
  if (fails.length) {
    const f = fails[0];
    S.push({ at: 'check', token: req(kl, [kl.findIndex((l) => l.startsWith(`${f.el}:`))]), ghosts: g, notes: { check: `${f.anno}: ${f.note}` }, tables: tables(), file: 'model', code: [f.anno], cap: f.cap, simple: f.simple });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: ['{ "error": {', `  "message": ${f.out === o.rangeMsg ? JSON.stringify(f.out) : '…'}`, '} }'] }, ghosts: g,
      dim: ['generic'], notes: { check: `Rejected: ${f.el}`, generic: 'Never reached' }, tables: tables(), file: 'model', code: [f.anno],
      cap: 'The request is ultimately rejected and the transaction rolled back. No row is written: <code>Books</code> still has three rows.',
      simple: 'The form goes back to the browser with an error. Nothing is saved.' });
    return { steps: S, outcome: `Error: ${f.out}`, code: modelFor(o) };
  }
  S.push({ at: 'check', token: req(kl), ghosts: g, notes: { check: ran.length ? 'All checks pass' : 'No checks annotated' }, tables: tables(), file: 'model', code: ran,
    cap: ran.length ? `${[
      o.mandatory && '<code>title</code> is neither missing nor empty',
      o.r && `<code>rating</code> ${kept.rating} lies within <code>${esc(o.range)}</code>`,
      o.format && `<code>'${esc(kept.code)}'</code> matches <code>${esc(o.format)}</code>`,
    ].filter(Boolean).join(', ')}. Every check passes.` : 'No element has <code>@mandatory</code>, <code>@assert.range</code> or <code>@assert.format</code> switched on, so nothing is checked.',
    simple: ran.length ? 'Every rule is met, so the book may go on.' : 'There are no rules to check, so the book goes straight on.' });

  // generic handler fills createdAt, then insert
  const filled = { ...kept };
  let gcap, gsimple, created;
  if (o.createdAt === 'insert') { filled.createdAt = '$now'; created = NOW; gcap = 'The generic handler serves the CREATE. Upon insert it fills <code>createdAt</code> with <code>$now</code>, the current server time in UTC.'; gsimple = 'The clerk stamps the current time on it.'; }
  else if ('createdAt' in kept) { created = kept.createdAt.slice(11, 19); gcap = `The generic handler serves the CREATE. ${o.createdAt === 'default' ? 'For <code>default</code>, provided values are written to the database, so the client\'s <code>createdAt</code> is kept.' : 'The client\'s <code>createdAt</code> is written as sent.'}`; gsimple = 'The time the client sent is kept.'; }
  else if (o.createdAt === 'default') { created = NOW; gcap = 'The generic handler serves the CREATE. No <code>createdAt</code> was sent, so the database fills in the <code>default $now</code> on <code>INSERT</code>.'; gsimple = 'No time was sent, so the default, the current time, is used.'; }
  else { created = 'null'; gcap = 'The generic handler serves the CREATE. Nothing fills <code>createdAt</code>, so it stays <code>null</code>.'; gsimple = 'Nobody fills in the time, so it stays empty.'; }
  const fl = dataLines(filled);
  S.push({ at: 'generic', token: req(fl, o.createdAt === 'insert' ? [fl.length - 1] : []), ghosts: g, notes: { generic: o.createdAt === 'insert' ? 'Fills createdAt' : 'Serves CREATE' }, tables: tables(), file: 'model', code: o.createdAt === 'insert' ? ['@cds.on.insert'] : o.createdAt === 'default' ? ['default $now'] : [],
    cap: gcap, simple: gsimple });

  const NEW = { ID: kept.ID, title: kept.title ?? 'null', stock: kept.stock ?? 'null', rating: kept.rating ?? 'null', createdAt: created };
  const rows = [...ROWS, NEW];
  const cols = Object.keys(filled).filter((k) => !(k === 'createdAt' && o.createdAt === 'default' && !('createdAt' in kept)));
  const vals = cols.map((k) => (filled[k] === '$now' ? '$now' : typeof filled[k] === 'string' ? `'${filled[k]}'` : filled[k]));
  const sql = { title: 'INSERT', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', `(${cols.join(', ')})`, `[${vals.join(', ')}]`], em: [2] };
  S.push({ at: 'db', token: sql, ghosts: { ...g, generic: { title: 'req.data', lines: fl } }, active: ['generic'], tables: { db: { rows, fresh: [NEW.ID] } }, file: 'model', code: [],
    cap: `The new row is written to <code>Books</code>${drop.some(([k]) => k === 'stock') ? ', without a value for <code>stock</code>: the value the browser sent never reached the database' : ''}${'stock' in kept ? `, with <code>stock</code> ${kept.stock}` : ''}.`,
    simple: 'The new book is saved as a fourth row.' });
  const g2 = { ...g, db: { title: 'INSERT', lines: ['INSERT INTO Books …'] } };
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: [`{"ID": ${NEW.ID},`, ` "stock": ${NEW.stock}, …`, ` "createdAt": "…${created}…" }`] },
    ghosts: g2, tables: { db: { rows } }, file: 'req', code: [],
    cap: 'The browser gets the created book back. <code>Books</code> now has four rows.',
    simple: 'The browser hears back that the book was created.' });
  return { steps: S, outcome: '201 Created', code: modelFor(o) };
}

function rangeWords(r) {
  const lo = r.lo === -Infinity ? 'any value' : `${r.loOpen ? 'more than' : 'at least'} ${r.lo}`;
  const hi = r.hi === Infinity ? '' : `${r.hi === Infinity ? '' : `${r.hiOpen ? 'less than' : 'at most'} ${r.hi}`}`;
  if (r.lo === -Infinity) return hi ? `values ${hi}` : 'any value';
  return hi ? `values ${lo} and ${hi}` : `values ${lo}`;
}

const reqText = (body) => `POST ${PATH}\nContent-Type: application/json\n\n${JSON.stringify(body, null, 1).replace(/\n\s*/g, ' ')}`;

const VALID = J({ "ID": 4, "title": "Eleonora", "rating": 2, "code": "bear" });
const LAB_DEFAULTS = { body: VALID, mandatory: true, readonly: true, range: '[ 0, 3 ]', rangeMsg: '', format: '[a-z]ear', createdAt: 'insert' };
// the stage's scenario buttons
const SCENARIOS = {
  valid: {},
  readonly: { body: J({ "ID": 4, "title": "Eleonora", "stock": 99, "rating": 2, "code": "bear" }) },
  oninsert: { body: J({ "ID": 4, "title": "Eleonora", "rating": 2, "code": "bear", "createdAt": "2020-01-01T00:00:00Z" }) },
  mandatory: { body: J({ "ID": 4, "title": "", "rating": 2, "code": "bear" }) },
  range: { body: J({ "ID": 4, "title": "Eleonora", "rating": 5, "code": "bear" }) },
  format: { body: J({ "ID": 4, "title": "Eleonora", "rating": 2, "code": "beer" }) },
};
const PRESETS = [
  { label: 'Valid book', values: {}, expect: '201 Created', note: 'Every check passes and createdAt is filled with $now.' },
  { label: 'Sends stock', values: SCENARIOS.readonly, expect: '201 Created', note: 'stock is @readonly, so the value is silently ignored: no error.' },
  { label: 'Empty title', values: SCENARIOS.mandatory, expect: 'Error: @mandatory title', note: '@mandatory checks for missing and empty input.' },
  { label: 'Rating 3, closed', values: { body: J({ "ID": 4, "title": "Eleonora", "rating": 3, "code": "bear" }) }, expect: '201 Created', note: 'Ranges are closed intervals by default: min ≤ input ≤ max, so 3 is allowed.' },
  { label: 'Rating 0, open', values: { body: J({ "ID": 4, "title": "Eleonora", "rating": 0, "code": "bear" }), range: '[(0),3]' }, expect: 'Error: @assert.range rating', note: '(0) excludes 0: the check becomes 0 < input ≤ 3.' },
  { label: 'Custom message', values: { ...SCENARIOS.range, rangeMsg: 'Rate from 0 to 3' }, expect: 'Error: Rate from 0 to 3', note: '@assert.range.message replaces the error message.' },
  { label: 'Code beer', values: SCENARIOS.format, expect: 'Error: @assert.format code', note: "'beer' doesn't match the regular expression [a-z]ear." },
  { label: 'default instead', values: { ...SCENARIOS.oninsert, createdAt: 'default' }, expect: '201 Created', note: 'With default $now, provided values are written to the database, so 2020-01-01 is kept.' },
];

export function mountAnnotations(stage) {
  const choices = stage.querySelector('#an-choices');
  const flow = new Flow(stage.querySelector('#an-flow'), { actors: ACTORS, label: 'A request passing the annotation checks of service Sue on its way to the Books table' });
  const S = Object.fromEntries(Object.entries(SCENARIOS).map(([k, v]) => [k, simulate(check({ ...LAB_DEFAULTS, ...v }))]));
  let steps = S.valid.steps;
  flow.reserve(Object.values(S).flatMap((x) => x.steps));
  const code = codePanel(stage.querySelector('#an-code'), [
    { id: 'model', label: 'srv/sue.cds', lang: 'cds', code: modelFor(check(LAB_DEFAULTS)) },
    { id: 'req', label: 'request.http', lang: 'http', code: reqText(JSON.parse(VALID)) },
  ], { label: 'Model and request' });

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Annotation checks' });

  function show(r, o, autoplay) {
    steps = r.steps;
    code.setCode('model', r.code);
    code.setCode('req', reqText(o.body));
    flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
    flow.state = null;
    player.setSteps(caps());
    if (autoplay && !reducedMotion()) player.play();
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const o = check({ ...LAB_DEFAULTS, ...SCENARIOS[b.dataset.sc] });
    show(S[b.dataset.sc], o, true);
  });

  mountLab(stage, {
    summary: 'Change the payload and switch annotations on or off',
    intro: 'Edit the JSON the browser sends, switch annotations on or off, change the range or the pattern. Run it to see which station keeps, drops or rejects each value.',
    fields: [
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 6, wide: true, hint: 'Books has ID, title, stock, rating, code and createdAt.' },
      { id: 'range', label: '<code>@assert.range</code> on rating', type: 'text', hint: 'Like [ 0, 3 ], [(0),3] or [(0),_]. Empty: off' },
      { id: 'rangeMsg', label: '<code>@assert.range.message</code>', type: 'text', hint: 'Optional custom message' },
      { id: 'format', label: '<code>@assert.format</code> on code', type: 'text', hint: 'A regular expression. Empty: off' },
      { id: 'createdAt', label: 'createdAt is filled by', type: 'select', options: [['insert', '@cds.on.insert: $now'], ['default', 'default $now'], ['none', 'nothing']] },
      { id: 'mandatory', label: '<code>@mandatory</code> on title', type: 'toggle' },
      { id: 'readonly', label: '<code>@readonly</code> on stock', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'an-default', title: 'Keep the client\'s createdAt', task: 'The browser sends <code>createdAt</code>. Change how <code>createdAt</code> is filled so that the value the browser sent is stored, while the current time is still used when none is sent.',
        start: SCENARIOS.oninsert, outcome: '201 Created',
        check: (v, r) => (v.createdAt === 'default' && /"createdAt"/.test(v.body)) || 'createdAt is still filled in by CAP, or no longer has a fallback.',
        hint: 'One of the two options with <code>$now</code> cleanses the payload; the other only applies when no value comes.',
        solution: { createdAt: 'default' },
        done: 'Values for <code>@cds.on.insert</code> elements in the request payload are ignored, while provided values for <code>default</code> are written to the database.' },
      { id: 'an-open', title: 'Positive ratings only', task: 'Change the range on <code>rating</code> so that 5 is accepted, but the range still excludes 0 and everything below.',
        start: SCENARIOS.range, outcome: '201 Created',
        check: (v) => { let r; try { r = parseRange(v.range); } catch { return 'Write a valid range.'; } return (r && r.lo === 0 && r.loOpen) || 'The range has to start at 0 with 0 excluded.'; },
        hint: 'Wrap a bound in parentheses to exclude it. Is there a sign for "no upper limit"?',
        solution: { range: '[(0),_]' },
        done: 'Values wrapped in parentheses are excluded, and <code>_</code> represents infinity: <code>[(0),_]</code> means positive numbers only.' },
      { id: 'an-msg', title: 'Your own error text', task: 'Rating 5 is rejected with a generic error. Make it come back with your own message instead, without changing the range.',
        start: SCENARIOS.range,
        check: (v, r) => (String(v.rangeMsg).trim() && r.outcome === `Error: ${String(v.rangeMsg).trim()}` && v.range.replace(/\s/g, '') === '[0,3]') || 'The error isn\'t your own message yet, or the range changed.',
        hint: 'Annotations like <code>@assert.range</code> take a companion annotation for the message.',
        solution: { rangeMsg: 'Rate from 0 to 3' },
        done: 'The annotations <code>@assert.range</code>, <code>@assert.format</code>, and <code>@mandatory</code> also support custom error messages: use <code>@&lt;anno&gt;.message</code>.' },
    ],
    run: (v) => simulate(check(v)),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      show(r, check(v), true);
    },
    onReset() { choices.querySelector('[data-sc="valid"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A client sends <code>stock: 99</code>, and <code>stock</code> is <code>@readonly</code>. What happens?', options: ['The request is rejected', 'The value is silently ignored', 'stock is set to 99'], answer: 1,
      why: 'If a CREATE or UPDATE operation specifies values for <code>@readonly</code> fields, these values are silently ignored.' },
    { q: '<code>rating</code> has <code>@assert.range: [ 0, 3 ]</code>. Is <code>3</code> accepted?', options: ['Yes', 'No'], answer: 0,
      why: 'Ranges are interpreted as closed intervals by default, so the check is <code>min ≤ input ≤ max</code>.' },
    { q: 'And with <code>@assert.range: [(0),3]</code>, is <code>0</code> accepted?', options: ['Yes', 'No'], answer: 1,
      why: 'Values wrapped in parentheses can be read as excluding that value: <code>[(0),3]</code> means <code>0 &lt; input ≤ 3</code>.' },
    { q: 'A client sends <code>createdAt</code>. Which one keeps the client\'s value?', options: ['<code>@cds.on.insert: $now</code>', '<code>default $now</code>'], answer: 1,
      why: 'For CREATE requests, values for <code>@cds.on.insert</code> elements in the payload are ignored, while provided values for <code>default</code> are written to the database.' },
    { q: 'A service is annotated with <code>@cds.autoexpose: false</code>. What still gets auto-exposed in it?', options: ['Nothing at all', 'Composition targets'], answer: 1,
      why: 'capire: the <code>@cds.autoexpose: false</code> annotation does not affect auto-exposure of composition targets. It switches off auto-exposure of entities annotated with <code>@cds.autoexpose</code>.' },
  ], { href: `${CAP}guides/services/constraints` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#an-flow'));
  }
}
