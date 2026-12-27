// Scene: a POST request from the browser meets the annotations of a CAP service as
// stations (input cleansing, input checks, the generic handler) on its way to the
// Books table, and either lands as a new row or comes back rejected.
// Behaviour: guides/services/constraints (@mandatory, @readonly, @assert.range,
// @assert.format) and guides/domain#managed-data (@cds.on.insert).
// Annotation values are capire's samples; one entity combines them.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const MODEL = `service Sue {
  entity Books {
    key ID    : Integer;
    title     : String    @mandatory;
    stock     : Integer   @readonly;
    rating    : Integer   @assert.range: [ 0, 3 ];
    code      : String    @assert.format: '[a-z]ear';
    createdAt : Timestamp @cds.on.insert: $now;
  }
}`;

const ROWS = [
  { ID: 1, title: 'Jane Eyre', stock: 11, rating: 3, code: 'pear', createdAt: '08:01:12' },
  { ID: 2, title: 'The Raven', stock: 33, rating: 2, code: 'bear', createdAt: '08:14:40' },
  { ID: 3, title: 'Emma', stock: 7, rating: 1, code: 'year', createdAt: '08:30:05' },
];
const COLS = ['ID', 'title', 'stock', 'rating', 'createdAt'];
const NOW = '09:12:07';
const PATH = '/odata/v4/sue/Books';
const PATH_WRAP = '/odata/v4/\u200bsue/Books';

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200 },
  { id: 'srv', kind: 'service', title: 'Sue', sub: 'srv/sue.cds', grow: 2.4, stations: [
    { id: 'clean', title: 'cleanse', code: 'drops input values' },
    { id: 'check', title: 'check', code: 'rejects bad input' },
    { id: 'generic', title: 'on', code: 'generic handler' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 2.05, min: 300, inCaption: 'INSERT in', outCaption: 'Result out',
    table: { name: 'Books', key: 'ID', columns: COLS, rows: ROWS } },
];

// payload as [element, JSON text]
const P = {
  valid: { label: 'Valid book', body: [['ID', 4], ['title', '"Eleonora"'], ['rating', 2], ['code', '"bear"']] },
  readonly: { label: 'Sends stock', body: [['ID', 4], ['title', '"Eleonora"'], ['stock', 99], ['rating', 2], ['code', '"bear"']] },
  oninsert: { label: 'Sends createdAt', body: [['ID', 4], ['title', '"Eleonora"'], ['rating', 2], ['code', '"bear"'], ['createdAt', '"2020-01-01…"']] },
  mandatory: { label: 'No title', body: [['ID', 4], ['title', '""'], ['rating', 2], ['code', '"bear"']] },
  range: { label: 'Rating 5', body: [['ID', 4], ['title', '"Eleonora"'], ['rating', 5], ['code', '"bear"']] },
  format: { label: 'Code beer', body: [['ID', 4], ['title', '"Eleonora"'], ['rating', 2], ['code', '"beer"']] },
};

const jsonLines = (body) => body.map(([k, v], i) => `${i ? ' ' : '{'}"${k}": ${v}${i < body.length - 1 ? ',' : ' }'}`);
const dataLines = (body) => body.map(([k, v]) => `${k}: ${String(v).replace(/"/g, "'")}`);

function scenario(id) {
  const body = P[id].body;
  const httpReq = { title: 'HTTP request', meta: 'POST', pill: 'POST /Books', lines: [PATH_WRAP, ...jsonLines(body)] };
  const g = { user: { ...httpReq, title: 'Sent' } };
  const req = (lines, em = []) => ({ title: 'req.data', meta: 'CREATE Books', pill: 'req', lines, em });
  const data = dataLines(body);
  const S = [];
  const tables = (x = {}) => ({ db: { rows: ROWS, ...x } });

  S.push({ at: 'user', token: httpReq, tables: tables(), file: 'req', code: [1, 2],
    cap: `The browser sends <code>POST ${PATH}</code> with a new book in the body.` });

  // cleanse station
  let kept = data;
  if (id === 'readonly') {
    kept = data.filter((l) => !l.startsWith('stock'));
    S.push({ at: 'clean', token: req(data, [data.findIndex((l) => l.startsWith('stock'))]), ghosts: g, notes: { clean: '@readonly: stock' }, tables: tables(), file: 'model', code: ['@readonly'],
      cap: 'Elements annotated with <code>@readonly</code> are protected against write operations. The request specifies a value for <code>stock</code>…' });
    S.push({ at: 'clean', token: req(kept), ghosts: g, notes: { clean: 'stock silently ignored' }, tables: tables(), file: 'model', code: ['@readonly'],
      cap: '…so that value is <strong>silently ignored</strong>: no error, <code>stock</code> is simply dropped from the data.' });
  } else if (id === 'oninsert') {
    kept = data.filter((l) => !l.startsWith('createdAt'));
    S.push({ at: 'clean', token: req(data, [data.findIndex((l) => l.startsWith('createdAt'))]), ghosts: g, notes: { clean: '@cds.on.insert: createdAt' }, tables: tables(), file: 'model', code: ['@cds.on.insert'],
      cap: '<code>createdAt</code> is to be auto-filled by the generic handlers upon insert. Data cannot be filled in from external clients…' });
    S.push({ at: 'clean', token: req(kept), ghosts: g, notes: { clean: 'createdAt ignored' }, tables: tables(), file: 'model', code: ['@cds.on.insert'],
      cap: '…payloads are cleansed: the value the browser sent for <code>createdAt</code> is ignored.' });
  } else {
    S.push({ at: 'clean', token: req(data), ghosts: g, notes: { clean: 'Nothing to cleanse' }, tables: tables(), file: 'model', code: [],
      cap: 'CAP turns the request into <code>req</code>. The body has no value for <code>stock</code> or <code>createdAt</code>, so nothing is cleansed.' });
  }

  // check station
  const fail = { mandatory: ['title', '@mandatory', 'title is empty', 'Elements marked with <code>@mandatory</code> are checked for missing and empty input. <code>title</code> is empty, so the request is rejected.'],
    range: ['rating', '@assert.range', '5 is outside [ 0, 3 ]', '<code>@assert.range: [ 0, 3 ]</code> is a closed interval: 0 to 3, both included. 5 is outside, so the request is rejected.'],
    format: ['code', '@assert.format', "'beer' doesn't match", "All string input must match the regular expression <code>[a-z]ear</code>. <code>'beer'</code> doesn't, so the request is rejected."] }[id];
  if (fail) {
    const [el, anno, note, cap] = fail;
    S.push({ at: 'check', token: req(kept, [kept.findIndex((l) => l.startsWith(el))]), ghosts: g, notes: { check: `${anno}: ${note}` }, tables: tables(), file: 'model', code: [anno], cap });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: 'rejected', pill: 'error', lines: ['{ "error": {', '  "message": …', '} }'] }, ghosts: g,
      dim: ['generic'], notes: { check: `Rejected: ${el}`, generic: 'Never reached' }, tables: tables(), file: 'model', code: [anno],
      cap: 'The request is ultimately rejected and the transaction rolled back. No row is written: <code>Books</code> still has three rows.' });
    return S;
  }
  S.push({ at: 'check', token: req(kept), ghosts: g, notes: { check: 'All checks pass' }, tables: tables(), file: 'model', code: ['@mandatory', '@assert.range', '@assert.format'],
    cap: '<code>title</code> is neither missing nor empty, <code>rating</code> 2 lies within <code>[ 0, 3 ]</code>, and <code>\'bear\'</code> matches <code>[a-z]ear</code>. Every check passes.' });

  const filled = [...kept, `createdAt: $now`];
  S.push({ at: 'generic', token: req(filled, [filled.length - 1]), ghosts: g, notes: { generic: 'Fills createdAt' }, tables: tables(), file: 'model', code: ['@cds.on.insert'],
    cap: 'The generic handler serves the CREATE. Upon insert it fills <code>createdAt</code> with <code>$now</code>, the current server time in UTC.' });

  const NEW = { ID: 4, title: 'Eleonora', stock: null, rating: 2, code: 'bear', createdAt: NOW };
  const rows = [...ROWS, { ...NEW, stock: 'null' }];
  const sql = { title: 'INSERT', meta: 'to cds.db', pill: 'INSERT', lines: ['INSERT INTO Books', '(ID, title, rating,', ' code, createdAt)', `[4, 'Eleonora',`, ` 2, 'bear', $now]`], em: [3, 4] };
  S.push({ at: 'db', token: sql, ghosts: { ...g, generic: { title: 'req.data', lines: filled } }, active: ['generic'], tables: { db: { rows, fresh: [4] } }, file: 'model', code: [],
    cap: id === 'readonly'
      ? 'The row is written without a value for <code>stock</code>, so it stays <code>null</code>. The value the browser sent never reached the database.'
      : id === 'oninsert'
        ? `The row is written with the server's time for <code>createdAt</code>, not <code>2020-01-01</code> from the request.`
        : 'The new row is written to <code>Books</code>, with <code>createdAt</code> filled by the server.' });
  const g2 = { ...g, db: { title: 'INSERT', lines: ['INSERT INTO Books …'] } };
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '201 Created', pill: '201 Created', lines: ['{"ID": 4,', ' "title": "Eleonora",', ' "stock": null, …', ' "createdAt":', '  "…' + NOW + 'Z" }'], em: id === 'readonly' ? [2] : id === 'oninsert' ? [3, 4] : [] },
    ghosts: g2, tables: { db: { rows } }, file: 'req', code: [],
    cap: 'The browser gets the created book back. <code>Books</code> now has four rows.' });
  return S;
}

const REQ = (id) => `POST ${PATH}\nContent-Type: application/json\n\n${jsonLines(P[id].body).join('\n').replace('"2020-01-01…"', '"2020-01-01T00:00:00Z"')}`;

export function mountAnnotations(stage) {
  const choices = stage.querySelector('#an-choices');
  const flow = new Flow(stage.querySelector('#an-flow'), { actors: ACTORS, label: 'A request passing the annotation checks of service Sue on its way to the Books table' });
  const S = Object.fromEntries(Object.keys(P).map((k) => [k, scenario(k)]));
  let id = 'valid';
  let steps = S[id];
  flow.reserve(Object.values(S).flat());
  const code = codePanel(stage.querySelector('#an-code'), [
    { id: 'model', label: 'srv/sue.cds', lang: 'cds', code: MODEL },
    { id: 'req', label: 'request.http', lang: 'http', code: REQ(id) },
  ], { label: 'Model and request' });

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Annotation checks' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    id = b.dataset.sc;
    steps = S[id];
    code.setCode('req', REQ(id));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#an-flow'));
  }
}
