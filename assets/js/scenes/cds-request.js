// Scene: a PATCH request becomes a cds.Request with its event context (user, tenant, locale),
// a before handler records errors with req.error() or throws with req.reject(), and the
// protocol adapter turns them into a (translated) error response. Code and rules follow
// capire, node.js/events (cds.context, cds.Request, req.error, req.reject, Error Responses).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/events';
const PATH = '/odata/v4/admin/Books(201)';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', stock: 12 },
  { ID: 251, title: 'The Raven', stock: 333 },
  { ID: 271, title: 'Catweazle', stock: 222 },
];

// i18n/messages bundles, as in capire's Error Responses example
const BUNDLES = {
  '': { MISSING_INPUT: 'Input is required' },
  de: { MISSING_INPUT: 'Eingabe ist erforderlich' },
};
const I18N = `# i18n/messages.properties
MISSING_INPUT=Input is required

# i18n/messages_de.properties
MISSING_INPUT=Eingabe ist erforderlich`;

function implFor(o) {
  const call = o.mode === 'reject' ? 'req.reject' : 'req.error';
  const L = ["const cds = require('@sap/cds')", 'class AdminService extends cds.ApplicationService { init() {', '  const { Books } = this.entities', '',
    "  this.before ('UPDATE', Books, req => {",
    '    const { title, stock } = req.data',
    '    if (title !== undefined && !title?.trim().length)',
    `      ${call} (400, 'MISSING_INPUT'${o.target ? ", 'title'" : ''})`,
    '    if (stock < 0)',
    `      ${call} (400, 'stock must be >= 0'${o.target ? ", 'stock'" : ''})`,
    '  })', ''];
  if (o.info) L.push("  this.after ('UPDATE', Books, (book, req) => {", "    req.info ('Some information message')", '  })', '');
  L.push('  return super.init()', '}}', 'module.exports = AdminService');
  return L.join('\n');
}

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1.1, min: 200,
    info: { what: 'A browser sending an OData <code>PATCH</code> to change book 201. Its <code>Accept-Language</code> header says which language it prefers.',
      like: 'A customer handing in a change form, written in their own language.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'srv/admin-service.js', grow: 2.75,
    info: { what: 'The service. Every handler gets <code>req</code>, which carries the data, the target and the event context: user, tenant and locale.',
      like: 'An office where each form comes in a folder that also says who sent it and in which language to answer.',
      capire: 'Class <code>cds.Request</code> extends <code>cds.Event</code> with additional features to represent and deal with synchronous requests to services in event handlers, such as the query, additional request parameters, the authenticated user, and methods to send responses.', href: `${CAPIRE}#cds-request` },
    stations: [
      { id: 'req', title: 'cds.Request', code: 'req + cds.context', does: 'Wraps the request with user and locale',
        info: { what: 'CAP turns the HTTP request into <code>req</code>. It inherits the event context, so <code>req.user</code>, <code>req.tenant</code> and <code>req.locale</code> are there, and <code>cds.context</code> gives the same context anywhere in your code.',
          like: 'A folder clipped to the form, with a sticker that says who sent it, for which company and in which language.',
          capire: 'This property provides seemingly static access to the current <code>cds.EventContext</code>, that is, the current <code>tenant</code>, <code>user</code>, <code>locale</code>, and so on, from wherever you are in your code.',
          code: 'let { tenant, user } = cds.context', href: `${CAPIRE}#cds-context` } },
      { id: 'before', title: 'before', code: "'UPDATE', Books", does: 'Checks the input and records errors',
        info: { what: 'A before handler that checks <code>req.data</code>. <code>req.error()</code> only records an error and keeps going; <code>req.reject()</code> throws right away.',
          like: 'A clerk who either lists every mistake on the form, or hands it back at the first one.',
          capire: 'Constructs and records an error with the given arguments. The method is similar to <code>req.reject()</code>, and accepts the same arguments, but does not throw the error immediately.',
          code: "req.error (400, 'Invalid input', 'some_field')\nreq.error (404, 'Not found')", href: `${CAPIRE}#req-error` } },
      { id: 'gen', title: 'on', code: 'generic handler', does: 'Writes the change to the database',
        info: { what: 'CAP\'s built-in handler for <code>UPDATE</code>. It only runs when no errors were recorded in the before phase.',
          like: 'The clerk who files the form, but only once it has been checked.',
          capire: 'After each phase of request processing, that is, <em>before</em> / <em>on</em> / <em>after</em>, the framework checks whether errors got recorded in <code>req.errors</code>.', href: `${CAPIRE}#req-error` } },
      { id: 'after', title: 'after', code: "'UPDATE', Books", lane: 'out', does: 'Adds an info message to the answer',
        info: { what: 'An after handler that calls <code>req.info()</code>. Such messages go into <code>req.messages</code> and travel back in a response header, not in an error.',
          like: 'A note stapled to the receipt: done, and here is something you should know.',
          capire: 'Use these methods to record messages to be sent back to the client not in an error response but in addition to a successful response.',
          code: "req.notify ('Some notification message')\nreq.info ('Some information message')\nreq.warn ('Some warning message')", href: `${CAPIRE}#req-warn` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'cds.db', grow: 1.35, min: 250, inCaption: 'SQL in', outCaption: 'Rows out',
    info: { what: 'The primary database. It only sees the update when no handler stopped the request.', like: 'The filing cabinet.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'stock'], rows: BOOKS,
      info: { what: 'The table for the <code>Books</code> entity.', like: 'One index card per book.' } } },
];

const COLS = ['title', 'stock'];
const q = (v) => JSON.stringify(v).replace(/"/g, "'");

function translate(key, lang) {
  const base = BUNDLES[''][key];
  if (base === undefined) return null; // not an i18n key
  return (lang && BUNDLES[lang]?.[key]) ?? base;
}

function simulate(o) {
  const body = parseJson(o.body, 'The request body');
  if (body === undefined) throw new LabError('Send a JSON body, like { "stock": 5 }.');
  if (typeof body !== 'object' || Array.isArray(body) || body === null) throw new LabError('The body must be one JSON object, like { "stock": 5 }.');
  const keys = Object.keys(body);
  if (!keys.length) throw new LabError('Put at least one field to change in the body, like { "stock": 5 }.');
  const extra = keys.filter((k) => !COLS.includes(k));
  if (extra.length) throw new LabError(`Change title or stock here. ${extra.join(', ')} isn't modelled in this example (the key is in the URL).`);
  if ('stock' in body && !Number.isInteger(body.stock)) throw new LabError('Make stock a whole number, like 5 or -1.');
  if ('title' in body && typeof body.title !== 'string') throw new LabError('Make title a string, like "Sturmhöhe" or "".');
  const lang = o.lang;
  const tables = (extra2 = {}) => ({ db: { rows: BOOKS, ...extra2 } });
  const http = { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH', lines: ['/odata/v4/\u200badmin', '/Books(201)', `Accept-Language: ${lang}`, ...JSON.stringify(body, null, 1).split('\n').map((l) => l.replace(/^ /, '  '))] , em: [2] };
  const g = { user: { ...http, title: 'Sent' } };
  const steps = [];
  steps.push({ at: 'user', token: http, tables: tables(), code: [],
    cap: `The browser sends <code>PATCH ${PATH}</code> with <code>Accept-Language: ${lang}</code>.`,
    simple: `The browser asks to change book 201 and says it prefers the language "${lang}".` });
  steps.push({ at: 'req', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['event', "'UPDATE'"], ['data', q(body)], ['params', '[ { ID: 201 } ]'], ['target', 'AdminService.Books'], ['user', "'alice'"], ['tenant', 'undefined'], ['locale', `'${lang}'`]], em: [6] }, ghosts: g, notes: { req: 'Context set' }, tables: tables(), code: [],
    cap: `CAP wraps the request into <code>req</code>. <code>req.data</code> is the body, <code>req.params</code> holds the key from the URL, and the event context gives <code>req.user</code>, <code>req.tenant</code> (undefined, not multitenant) and <code>req.locale</code>, taken from <code>Accept-Language</code>.`,
    simple: 'CAP puts the request in a folder called req, with a sticker saying who sent it and which language they want.' });

  // before phase
  const problems = [];
  if ('title' in body && !body.title.trim().length) problems.push({ status: 400, message: 'MISSING_INPUT', target: 'title', line: "'MISSING_INPUT'" });
  if ('stock' in body && body.stock < 0) problems.push({ status: 400, message: 'stock must be >= 0', target: 'stock', line: "'stock must be >= 0'" });
  const recorded = o.mode === 'reject' ? problems.slice(0, 1) : problems;
  const errLines = recorded.map((e) => `{ ${e.status}, ${q(e.message)}${o.target ? `, ${q(e.target)}` : ''} }`);
  if (recorded.length) {
    const call = o.mode === 'reject' ? 'req.reject' : 'req.error';
    steps.push({ at: 'before', token: { title: o.mode === 'reject' ? 'thrown' : 'req.errors', meta: o.mode === 'reject' ? 'req.reject()' : `${recorded.length} recorded`, pill: o.mode === 'reject' ? 'reject' : 'errors', lines: errLines, em: errLines.map((_, i) => i) }, ghosts: g,
      notes: { before: o.mode === 'reject' ? 'Throws at the first' : `Records ${recorded.length} error${recorded.length > 1 ? 's' : ''}` }, tables: tables(), code: recorded.map((e) => e.line),
      cap: o.mode === 'reject'
        ? `<code>req.reject()</code> constructs and throws an error right away${problems.length > 1 ? ', so the second check never runs' : ''}.`
        : `<code>req.error()</code> records ${recorded.length === 1 ? 'an error' : 'both errors'} in <code>req.errors</code> and does not throw, so the handler runs to the end.`,
      simple: o.mode === 'reject' ? 'The clerk finds a mistake and hands the form straight back.' : `The clerk writes down ${recorded.length === 1 ? 'the mistake' : 'every mistake'} and keeps checking.` });
    let resp, outcome;
    if (recorded.length > 1) {
      resp = ['{ "error": {', '  "code": "MULTIPLE_ERRORS",', '  "details": [', ...recorded.map((e) => `   { ${e.status}, ${q(e.message)}${o.target ? `, ${q(e.target)}` : ''} }`), ' ] } }'];
      outcome = `MULTIPLE_ERRORS (${recorded.length} details)`;
    } else {
      const e = recorded[0];
      const tr = translate(e.message, lang);
      const msg = tr ?? e.message;
      resp = ['Status: 400', '{ "error": {', ...(tr ? [`  "code": "${e.message}",`] : []), `  "message": "${msg}"${o.target ? ',' : ''}`, ...(o.target ? [`  "target": "${e.target}"`] : []), '} }'];
      outcome = `Error 400: ${msg}`;
    }
    const why = recorded.length > 1
      ? '<code>req.errors</code> is set after the before phase, so the framework rejects the request with one aggregate error: code <code>MULTIPLE_ERRORS</code> with every recorded error in <code>details</code>.'
      : (() => {
        const e = recorded[0];
        const tr = translate(e.message, lang);
        if (!tr) return `The error goes back as a response. <code>'${e.message}'</code> isn't a key in <code>i18n/messages</code>, so the original message is returned${lang !== 'en' ? ' untranslated' : ''}.`;
        if (lang === 'de') return '<code>MISSING_INPUT</code> is found in <code>i18n/messages</code>, so it becomes the <code>code</code>. <code>Accept-Language: de</code> finds a German text, which becomes the <code>message</code>.';
        if (lang === 'en') return '<code>MISSING_INPUT</code> is found in <code>i18n/messages</code>, so it becomes the <code>code</code> and its text the <code>message</code>.';
        return `<code>MISSING_INPUT</code> is found in <code>i18n/messages</code>, so it becomes the <code>code</code>. There is no <code>${lang}</code> text, so the message resolved from the default bundle is returned.`;
      })();
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Error response', meta: recorded.length > 1 ? 'aggregate' : '400', pill: 'error', lines: resp }, ghosts: g, dim: ['gen', 'after'], notes: { gen: 'Never runs', after: 'Never runs' }, tables: tables(), code: [],
      cap: `${why} The on and after phases never run, and the table is untouched.`,
      simple: recorded.length > 1 ? 'The answer lists both mistakes at once. The table never changes.' : 'The answer explains the mistake. The table never changes.' });
    return { steps, outcome, code: implFor(o), tone: 'fail' };
  }
  steps.push({ at: 'before', token: { title: 'req.errors', meta: 'undefined', pill: 'req', lines: ['undefined', '(nothing recorded)'] }, ghosts: g, notes: { before: 'No errors' }, tables: tables(), code: ['const { title, stock } = req.data'],
    cap: 'The before handler checks <code>title</code> and <code>stock</code> and finds nothing wrong. <code>req.errors</code> stays <code>undefined</code>.',
    simple: 'The clerk checks the form and finds no mistakes.' });
  const found = BOOKS[0];
  const changed = { ...found, ...body };
  const rows = BOOKS.map((b) => (b.ID === 201 ? changed : b));
  const sets = keys;
  const old = {}; sets.forEach((c) => { old[c] = found[c]; });
  const sql = { title: 'SQL', meta: 'to cds.db', pill: 'UPDATE', lines: ['UPDATE Books', `SET ${sets.map((c) => `${c} = ?`).join(', ')}`, 'WHERE ID = ?', `[${[...sets.map((c) => q(body[c])), 201].join(', ')}]`], em: [3] };
  steps.push({ at: 'gen', token: { title: 'req', meta: 'cds.Request', pill: 'req', lines: [['query', 'UPDATE Books'], ['subject', 'Books, ID = 201']] }, ghosts: g, notes: { gen: 'Serves UPDATE' }, tables: tables(), code: [],
    cap: 'No errors after the before phase, so the on phase runs: the generic handler serves the <code>UPDATE</code>.',
    simple: 'No mistakes, so the built-in handler turns it into a database update.' });
  steps.push({ at: 'db', token: sql, ghosts: g, active: ['gen'], tables: { db: { rows, cells: { 201: sets }, old: { 201: old } } }, code: [],
    cap: 'The update runs on the database. Row 201 changes.', simple: 'Book 201 changes in the table.' });
  steps.push({ at: 'db:back', token: { title: 'req.results', meta: 'update', pill: 'results', lines: [`{ ID: 201, ${sets.map((c) => `${c}: ${q(body[c])}`).join(', ')}, … }`] }, ghosts: g, active: ['gen'], tables: { db: { rows } }, code: [],
    cap: 'The outcome comes back as <code>req.results</code>.', simple: 'The changed book comes back.' });
  steps.push({ at: 'after', token: { title: 'req.messages', meta: o.info ? '1 message' : 'none', pill: o.info ? 'info' : 'results', lines: o.info ? ["{ message: 'Some information", "  message' }"] : ['(no messages)'] }, ghosts: g, notes: { after: o.info ? 'Calls req.info()' : 'Not registered' }, tables: { db: { rows } }, code: o.info ? ["req.info ('Some information message')"] : [],
    cap: o.info ? 'After phase: <code>req.info()</code> collects a message in <code>req.messages</code>, not in <code>req.errors</code>, so the request still succeeds.' : 'After phase: no after handler is registered, so no message is added.',
    simple: o.info ? 'On the way out, a short note is added for the user.' : 'Nothing is added on the way out.' });
  steps.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['200 OK', ...(o.info ? ['sap-messages:', '  Some information message'] : []), `{ ID: 201, ${sets.map((c) => `${c}: ${q(body[c])}`).join(', ')}, … }`], em: o.info ? [1, 2] : [] }, ghosts: g, tables: { db: { rows } }, code: [],
    cap: o.info ? 'The browser gets <code>200 OK</code>. The info message travels in a response header, for example <code>sap-messages</code>, not in the body.' : 'The browser gets <code>200 OK</code> with the changed book.',
    simple: o.info ? 'The browser gets the changed book, plus the note in a header.' : 'The browser gets the changed book.' });
  return { steps, outcome: '200 OK', code: implFor(o), tone: 'ok' };
}

const LAB_DEFAULTS = { body: '{ "stock": 5 }', lang: 'en', mode: 'error', target: true, info: true };
const PRESETS = [
  { label: 'PATCH stock to 5', values: {}, expect: '200 OK', note: 'No errors, so the request goes through, and the info message rides back in a header.' },
  { label: 'Empty title', values: { body: '{ "title": "" }' }, expect: 'Error 400: Input is required', note: '<code>MISSING_INPUT</code> is an i18n key, so it becomes the code and its text the message.' },
  { label: 'Empty title in German', values: { body: '{ "title": "" }', lang: 'de' }, expect: 'Error 400: Eingabe ist erforderlich', note: 'The German bundle has the key, so the message is translated.' },
  { label: 'Empty title in French', values: { body: '{ "title": "" }', lang: 'fr' }, expect: 'Error 400: Input is required', note: 'No French text, so the message resolved from the default bundle is returned.' },
  { label: 'Title of spaces only', values: { body: '{ "title": "   " }' }, expect: 'Error 400: Input is required', note: '<code>title?.trim().length</code> is 0, so it counts as missing.' },
  { label: 'Stock -1 in German', values: { body: '{ "stock": -1 }', lang: 'de' }, expect: 'Error 400: stock must be >= 0', note: 'The text isn\'t an i18n key, so it goes back as written.' },
  { label: 'Two errors, req.error', values: { body: '{ "title": "", "stock": -1 }' }, expect: 'MULTIPLE_ERRORS (2 details)', note: 'Both are recorded, and the framework rejects with one aggregate error.' },
  { label: 'Two errors, req.reject', values: { body: '{ "title": "", "stock": -1 }', mode: 'reject' }, expect: 'Error 400: Input is required', note: '<code>req.reject()</code> throws at the first problem, so only one error comes back.' },
];

const SCEN = {
  ok: { ...LAB_DEFAULTS },
  de: { ...LAB_DEFAULTS, body: '{ "title": "" }', lang: 'de' },
  multi: { ...LAB_DEFAULTS, body: '{ "title": "", "stock": -1 }' },
  reject: { ...LAB_DEFAULTS, body: '{ "title": "", "stock": -1 }', mode: 'reject' },
};

export function mountCdsRequest(stage) {
  const choices = stage.querySelector('#rq-choices');
  const flow = new Flow(stage.querySelector('#rq-flow'), { actors: ACTORS, label: 'A request with its event context through AdminService' });
  const code = codePanel(stage.querySelector('#rq-code'), [
    { id: 'impl', label: 'srv/admin-service.js', lang: 'js', code: implFor(SCEN.ok) },
    { id: 'i18n', label: 'i18n/messages', lang: 'text', code: I18N },
  ], { label: 'Service implementation and message bundles' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  let run = S.ok;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));

  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show('impl', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Request flow' });
  const load = (r) => { run = r; code.setCode('impl', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change the body, the language and how errors are raised',
    intro: 'Edit the request body, pick the browser\'s language, and choose <code>req.error()</code> or <code>req.reject()</code>. The flow, the response and the code follow.',
    fields: [
      { id: 'body', label: 'Request body (JSON)', type: 'json', rows: 2, wide: true, hint: 'PATCH /odata/v4/admin/Books(201). Change title and stock.' },
      { id: 'lang', label: 'Accept-Language', type: 'select', options: [['en', 'en, English'], ['de', 'de, German'], ['fr', 'fr, French (no bundle)']] },
      { id: 'mode', label: 'The before handler uses', type: 'select', options: [['error', 'req.error(): record and go on'], ['reject', 'req.reject(): throw now']] },
      { id: 'target', label: 'Pass a <code>target</code> field name', type: 'toggle' },
      { id: 'info', label: "Register <code>after ('UPDATE')</code> with <code>req.info()</code>", type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'rq-both', title: 'Get both errors back',
        task: 'The body has an empty title and stock -1, but only one error comes back. Make the response list both, without changing the body.',
        start: { body: '{ "title": "", "stock": -1 }', mode: 'reject' }, outcome: 'MULTIPLE_ERRORS (2 details)',
        check: (v) => (/"title"\s*:\s*""/.test(v.body) && /"stock"\s*:\s*-1/.test(v.body) ? true : 'Keep the body with an empty title and stock -1.'),
        hint: 'One method throws right away, the other only records.', solution: { body: '{ "title": "", "stock": -1 }', mode: 'error' },
        done: '<code>req.error()</code> collects errors in <code>req.errors</code>. After the before phase, the framework rejects with an aggregate error holding all of them.' },
      { id: 'rq-de', title: 'Answer in German',
        task: 'Send an empty title and get the message <code>Eingabe ist erforderlich</code>.',
        start: { body: '{ "title": "" }', lang: 'en' }, outcome: 'Error 400: Eingabe ist erforderlich',
        hint: 'The message is looked up again in the language of a request header.', solution: { body: '{ "title": "" }', lang: 'de' },
        done: 'With <code>Accept-Language: de</code>, the localized message from <code>i18n/messages_de</code> is used for <code>message</code>, while <code>code</code> stays <code>MISSING_INPUT</code>.' },
      { id: 'rq-target', title: 'Point the error at the field',
        task: 'The empty-title error comes back without a <code>target</code>, so a UI can\'t mark the field. Make it name <code>title</code>.',
        start: { body: '{ "title": "" }', target: false }, outcome: 'Error 400: Input is required',
        check: (v, r) => (r.steps.some((s) => (s.token?.lines || []).some((l) => String(l).includes('"target": "title"'))) ? true : 'The response has no target yet.'),
        hint: 'The third argument of the convenience variant is the target.', solution: { body: '{ "title": "" }', target: true },
        done: '<code>target</code> is the name of an input field an error is related to. Fiori UIs use it to put the message next to the field.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="ok"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'A before handler calls <code>req.error()</code> twice. What happens?', options: ['The first call throws', 'Both are recorded, then the request is rejected with both', 'The request goes on to the database'], answer: 1,
      why: '<code>req.error()</code> collects errors in <code>req.errors</code>. After each phase the framework checks it and rejects with an aggregate error containing all recorded errors.' },
    { q: 'Where does <code>req.locale</code> come from for an HTTP request?', options: ['The Accept-Language header', 'The user\'s tenant', 'The database'], answer: 0,
      why: 'capire: the current user\'s preferred locale, taken from the HTTP Accept-Language header of incoming requests and resolved to normalized locales.' },
    { q: 'What is <code>req.reject(400, \'MISSING_INPUT\', \'title\')</code> the same as?', options: ["req.reject({ code: 400, message: 'MISSING_INPUT', target: 'title' })", "req.warn('MISSING_INPUT')", "req.error(400)"], answer: 0,
      why: 'capire shows both lines as equivalent. A numeric <code>code</code> without <code>status</code> is used as the status.' },
    { q: 'Where do <code>req.info()</code> messages travel?', options: ['In the error body', 'In a response header, with a successful response'], answer: 1,
      why: 'They are collected in <code>req.messages</code> and returned in an HTTP response header, for example <code>sap-messages</code>, instead of the body.' },
    { q: 'An OData request <code>GET Books?$filter=ID eq 201</code> comes in. What is <code>req.subject</code>?', options: ["{ ref: [{ id: 'AdminService.Books' }] }", "{ ref: [{ id: 'AdminService.Books', where: [ID = 201] }] }"], answer: 0,
      why: 'The target of a request is equivalent to the <code>source</code> of a query, so additional query options such as OData\'s <code>$filter</code> are not considered.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#rq-flow'));
  }
  return { flow, player };
}
