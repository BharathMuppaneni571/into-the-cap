// Scene: n8n (@cap-js/n8n, Alpha). A request on an entity annotated with @n8n.process.start
// queues a webhook trigger with the business transaction; after it succeeds, the plugin logs
// the trigger (development) or sends it to n8n (hybrid, production). Model: capire plugins (#n8n),
// the September 2026 release notes, and the plugin's README that capire links to.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */

const ICONS = {
  terminal: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>',
  folder: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .8-11.95A8 8 0 0 0 9.3 12 6.5 6.5 0 0 0 9 25z"/></svg>',
  docs: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h11l5 5v19H9z"/><path d="M20 4v5h5M13 15h8M13 19h8M13 23h5"/></svg>',
  flow: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="8" height="7" rx="2"/><rect x="21" y="6" width="8" height="7" rx="2"/><rect x="12" y="20" width="8" height="7" rx="2"/><path d="M11 9.5h10M7 13v4a3 3 0 0 0 3 3h2M25 13v4a3 3 0 0 1-3 3h-2"/></svg>',
  server: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="9" rx="2"/><rect x="4" y="18" width="24" height="9" rx="2"/><path d="M9 9.5h.01M9 22.5h.01M14 9.5h9M14 22.5h9"/></svg>',
  cluster: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l11 6.5v13L16 29 5 22.5v-13z"/><path d="M16 10l5.5 3.2v6.6L16 23l-5.5-3.2v-6.6z"/></svg>',
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// a table wider than its card scrolls sideways inside the card
function wrapTables(host) {
  host.querySelectorAll('.fl-table > table').forEach((t) => {
    if (t.parentElement.classList.contains('fl-scroll')) return;
    const w = document.createElement('div');
    w.className = 'fl-scroll';
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', `Table ${t.closest('.fl-table').querySelector('.fl-table-name code')?.textContent || ''}, scrolls sideways`);
    t.before(w);
    w.appendChild(t);
  });
}

// a second table inside the database card, drawn like the first one
function addTable(host, actorId, t, flow) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  const infoId = `${actorId}:table2`;
  if (t.info && flow) flow.info[infoId] = { title: t.name, sub: 'table', ...t.info };
  const name = t.info ? `<button type="button" class="fl-tap fl-table-btn" data-info="${infoId}" aria-haspopup="dialog" aria-label="Table ${esc(t.name)}: what it holds"><code>${esc(t.name)}</code><span class="fl-more" aria-hidden="true">i</span></button>` : `<code>${esc(t.name)}</code>`;
  el.innerHTML = `<div class="fl-table-name">${name}<span class="fl-table-count"></span></div>
    <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  dbEl.appendChild(el);
  return {
    render(ts = {}) {
      const rows = ts.rows ?? t.rows ?? [];
      const key = t.key ?? t.columns[0];
      const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
      const cells = ts.cells || {};
      el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
        const k = String(r[key]);
        const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => `<td${(cells[k] || []).includes(c) ? ' class="is-hi"' : ''}>${esc(r[c])}</td>`).join('')}</tr>`;
      }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? t.empty ?? 'No rows yet')}</td></tr>`;
      const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
      el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
    },
  };
}

function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const host = stage.querySelector(`#${p}-flow`);
  const flow = new Flow(host, { actors: cfg.actors, label: cfg.label });
  cfg.actors.forEach((a) => {
    if (a.icon && ICONS[a.icon]) { const ic = host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`); if (ic) ic.innerHTML = ICONS[a.icon]; }
  });
  const second = cfg.second ? addTable(host, cfg.second.actor, cfg.second, flow) : null;
  wrapTables(host);
  if (second) {
    const set = flow.set.bind(flow);
    flow.set = (st) => { set(st); second.render(st.tables2); };
  }
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());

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
    io.observe(host);
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}


const CAP = 'https://cap.cloud.sap/docs/plugins/#n8n';
const RM = 'https://github.com/cap-js/n8n#readme';

const ON = { CREATE: "'CREATE'", UPDATE: "'UPDATE'", both: "[ 'CREATE', 'UPDATE' ]", off: '[]' };
const INP = {
  all: '',
  pick: `,
  inputs: [
    $self.ID,
    $self.name
  ]`,
  alias: `,
  inputs: [
    $self.ID,
    { path: $self.name, as: 'authorName' }
  ]`,
};

function annotation(o) {
  return `// srv/admin-service.cds
annotate AdminService.Authors with @n8n.process.start: {
  path: 'author-created',${o.method !== 'POST' ? `\n  method: '${o.method}',` : ''}
  on: ${ON[o.on]}${o.cond === 'london' ? ",\n  if: (placeOfBirth = 'London')" : ''}${INP[o.inputs]}
};`;
}

function pkg(o) {
  const cred = {};
  if (o.profile === 'production') {
    if (o.conn === 'url') cred.url = 'https://your.n8n.cloud';
    if (o.conn === 'destination') cred.destination = 'n8n';
  }
  if (o.auth !== 'none') cred.webhookAuth = { basic: { type: 'basic', username: 'u', password: 'p' }, header: { type: 'header', name: 'X-Token', value: '…' }, bearer: { type: 'bearer', token: '<jwt>' } }[o.auth];
  const prof = { credentials: cred };
  if (o.test) prof.useTestWebhook = true;
  const n8n = o.profile === 'development' && !Object.keys(cred).length && !o.test ? {} : { [`[${o.profile}]`]: prof };
  return `${JSON.stringify({ cds: { requires: { n8n } } }, null, 2)}

// cds watch${o.profile === 'development' ? '' : ` --profile ${o.profile}`}`;
}

const PROG = `const cds = require("@sap/cds")

const n8n = await cds.connect.to("n8n")

await n8n.trigger({
  path: "book-created",
  payload: { title: "Moby Dick", quantity: 3 },
})`;

const AUTHOR = { ID: 999, name: 'Jane Doe', dateOfBirth: '1970-01-15', placeOfBirth: 'London' };

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'alice, via curl', outCaption: 'Sends', inCaption: 'Gets the response', grow: 1, min: 170,
    info: { what: 'Someone creating or changing an author in the bookshop\'s AdminService, like the README\'s <code>curl -X POST http://localhost:4004/admin/Authors</code>.', like: 'A clerk entering a new author into the register.' } },
  { id: 'srv', kind: 'service', title: 'AdminService', sub: 'with @cap-js/n8n', grow: 2.3,
    info: { what: 'Your service. <code>@n8n.process.start</code> on one of its entities triggers an n8n workflow on the events it names.',
      like: 'An office that rings a bell in another building whenever a certain form is filed.',
      capire: 'The n8n plugin lets you trigger and automate n8n workflows from CAP applications.', href: CAP, code: "annotate AdminService.Books with @n8n.process.start: {\n  on: 'CREATE',\n  path: 'book-created'\n};" },
    stations: [
      { id: 'crud', title: 'Authors', code: 'CRUD events', does: 'Handles the request as usual',
        info: { what: 'The generic CRUD handling. CRUD events, Fiori events and bound action names are accepted as trigger events.', like: 'Filing the form.' } },
      { id: 'ann', title: 'trigger', code: 'on, if, inputs', does: 'Decides and picks the payload',
        info: { what: 'Checks <code>on</code> and <code>if</code> (against the entity state after the event; for DELETE, the state just before), and builds the payload: by default all direct entity attributes, or what <code>inputs</code> selects.',
          like: 'Deciding whether to ring, and writing the note to send along.', href: CAP } },
      { id: 'queue', title: 'queue', code: 'after commit', does: 'Sends once the transaction succeeds',
        info: { what: 'Annotation-driven triggers are queued with the CAP business transaction and delivered asynchronously after it succeeds, through the CAP outbox with retries. A later failure doesn\'t roll back the committed change.',
          like: 'The note waits in the out-tray until the form is really filed.',
          capire: 'Reliable delivery through the CAP persistent outbox with retry logic', href: CAP } },
    ] },
  { id: 'db', kind: 'db', title: 'n8n', sub: 'or the console, by profile', icon: 'flow', grow: 1.7, min: 250, inCaption: 'Webhook', outCaption: 'Done',
    info: { what: 'Where the trigger goes. In development, the plugin only logs the webhook path and payload. With the hybrid profile, it sends to a local n8n at <code>http://localhost:5678</code>; in production, to the configured connection.',
      like: 'The other building with the bell, or, while testing, just a line in the notebook.', href: CAP },
    table: { name: 'webhook triggers', key: 'n', columns: ['n', 'request', 'goes to'], rows: [], empty: 'Nothing triggered yet',
      info: { what: 'Each trigger: the method and webhook path, and where it ends up for the active profile.', like: 'The bell log.' } } },
];

function simulate(o) {
  if (o.inputs === 'alias') throw new LabError('Field aliases are not supported by @cap-js/n8n; rename fields in the n8n workflow if needed.');
  if (o.test && o.profile === 'development') throw new LabError('In the development profile the plugin only logs triggers; the README enables useTestWebhook for a profile that sends requests, like hybrid. What the log shows with it isn\'t described, so it isn\'t modelled.');
  const files = { ann: annotation(o), pkg: pkg(o) };
  const steps = [];
  const author = { ...AUTHOR, placeOfBirth: o.place };
  const g = { user: { title: `${o.event} /admin/Authors` } };
  const T = (rows = [], x = {}) => ({ tables: { db: { rows, ...x } } });
  steps.push({ at: 'user', token: { title: o.event, meta: 'Authors', pill: o.event, lines: [`${o.event === 'CREATE' ? 'POST' : o.event === 'UPDATE' ? 'PATCH' : 'DELETE'} /admin/Authors${o.event === 'CREATE' ? '' : '(999)'}`, o.event === 'DELETE' ? '' : `{ ID: 999, name: 'Jane Doe', placeOfBirth: '${o.place}' }`].filter(Boolean) }, ...T(), file: 'ann', code: ['annotate AdminService.Authors'],
    cap: `alice sends ${o.event} for author 999${o.event === 'DELETE' ? '' : `, born in ${o.place}`}.`, simple: o.event === 'CREATE' ? 'Someone adds a new author.' : o.event === 'UPDATE' ? 'Someone changes an author.' : 'Someone removes an author.' });
  steps.push({ at: 'crud', token: { title: 'req', meta: 'cds.Request', pill: o.event, lines: [['event', `'${o.event}'`], ['target', 'AdminService.Authors']] }, ghosts: g, notes: { crud: 'Handled' }, ...T(), file: 'ann', code: ['annotate AdminService.Authors'],
    cap: 'AdminService handles the request as usual.', simple: 'The author is saved as usual.' });
  const ons = o.on === 'both' ? ['CREATE', 'UPDATE'] : o.on === 'off' ? [] : [o.on];
  const stop = (outcome, line, cap, simple) => {
    steps.push({ at: 'ann', token: { title: '@n8n.process.start', meta: 'no trigger', pill: 'skip', lines: line, em: [0] }, ghosts: g, notes: { crud: 'Handled', ann: outcome }, ...T(), file: 'ann', code: [o.on === 'off' ? 'on: []' : o.cond === 'london' && ons.includes(o.event) ? 'if:' : 'on:'], cap, simple });
    steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['author saved', 'no workflow triggered'] }, ghosts: g, ...T(), file: 'ann', code: [],
      cap: 'The request completes; n8n hears nothing.', simple: 'Done, and no bell rings.' });
    return { steps, outcome, files };
  };
  if (!ons.length) return stop('Disabled', ['on: []'], '<code>on: []</code> disables the trigger without removing its annotation.', 'The bell is switched off.');
  if (!ons.includes(o.event)) return stop('Not triggered', [`on: ${ON[o.on]}`, `event: '${o.event}'`], `The annotation listens on ${ons.join(' and ')}, not ${o.event}.`, 'This change doesn\'t ring the bell.');
  if (o.cond === 'london' && o.place !== 'London') return stop('Not triggered', ["if: (placeOfBirth = 'London')", `placeOfBirth: '${o.place}'`], `The <code>if</code> predicate is checked against the entity state ${o.event === 'DELETE' ? 'immediately before the deletion' : 'after the event'}; it is false here.`, 'The condition isn\'t met, so no bell.');
  const full = { createdAt: '…', createdBy: 'alice', modifiedAt: '…', modifiedBy: 'alice', ID: 999, name: 'Jane Doe', dateOfBirth: '1970-01-15', dateOfDeath: null, placeOfBirth: author.placeOfBirth, placeOfDeath: null };
  const payload = o.inputs === 'pick' ? { ID: 999, name: 'Jane Doe' } : full;
  const pl = Object.entries(payload).map(([k, v]) => [k, v === null ? 'null' : typeof v === 'number' ? String(v) : `'${v}'`]);
  steps.push({ at: 'ann', token: { title: 'payload', meta: o.inputs === 'pick' ? 'inputs' : 'all direct attributes', pill: 'payload', lines: pl.slice(0, o.inputs === 'pick' ? 2 : 6).concat(o.inputs === 'pick' ? [] : [`… ${pl.length - 6} more`]) }, ghosts: g, notes: { crud: 'Handled', ann: 'Payload built' }, ...T(), file: 'ann', code: [o.inputs === 'pick' ? '$self.name' : o.cond === 'london' ? 'if:' : 'on:'],
    cap: o.inputs === 'pick' ? '<code>inputs</code> selects <code>ID</code> and <code>name</code>.' : 'Without <code>inputs</code>, all direct entity attributes are sent as payload; associations are not expanded.',
    simple: 'A note is written with the author\'s details.' });
  steps.push({ at: 'queue', token: { title: 'queued', meta: 'outbox', pill: 'queued', lines: [`${o.method} …/author-created`, 'after commit'] }, ghosts: g, notes: { crud: 'Handled', ann: 'Payload built', queue: 'Queued' }, ...T(), file: 'ann', code: ["path: 'author-created'"],
    cap: 'The trigger is queued with the business transaction and delivered asynchronously after it succeeds.', simple: 'The note waits until the author is really saved.' });
  let goesTo, outcome, cap, simple;
  const base = o.profile === 'hybrid' ? 'http://localhost:5678' : 'https://your.n8n.cloud';
  if (o.profile === 'development') {
    goesTo = 'console log, no request'; outcome = 'Logged, not sent';
    cap = 'In the development profile, the plugin logs the trigger instead of sending a request: <code>[n8n] - Triggering n8n workflow { method, webhookUrl, payload }</code>.'; simple = 'While testing, the bell only writes a line in the notebook.';
  } else if (o.profile === 'production' && o.conn === 'none') {
    goesTo = 'no connection'; outcome = 'Fails: no connection';
    cap = 'In production, the plugin resolves <code>credentials.destination</code>, then <code>credentials.url</code>. An operation fails when neither is set.'; simple = 'Nobody said where the other building is.';
  } else {
    const via = o.profile === 'production' && o.conn === 'destination' ? 'destination n8n' : `${base}`;
    goesTo = `${via}${o.auth !== 'none' ? `, ${o.auth} auth` : ''}`; outcome = 'Sent to n8n';
    cap = `${o.profile === 'hybrid' ? 'The hybrid profile sends to a local n8n at <code>http://localhost:5678</code>.' : o.conn === 'destination' ? 'A BTP destination wins outright; its authentication headers are sent on every request.' : 'Production sends with the inline <code>url</code>.'}${o.test ? ' With <code>useTestWebhook</code>, the request goes to <code>/webhook-test</code>, for one test event in n8n.' : ''}${o.auth !== 'none' ? ` <code>webhookAuth</code> adds the ${o.auth === 'basic' ? 'Authorization: Basic' : o.auth === 'header' ? 'X-Token' : 'Authorization: Bearer'} header.` : ''}`;
    simple = 'The bell rings in the other building.';
  }
  const row = { n: 1, request: `${o.method} /${o.test ? 'webhook-test' : 'webhook'}/author-created`, 'goes to': goesTo };
  steps.push({ at: 'db', token: { title: o.profile === 'development' ? '[n8n] log' : 'webhook', meta: o.profile, pill: outcome === 'Fails: no connection' ? 'fails' : o.profile === 'development' ? 'logged' : o.method, lines: [row.request, goesTo], em: [1] }, ghosts: g, active: ['queue'], ...T([row], { fresh: [1] }), file: 'pkg', code: o.profile === 'development' ? ['cds watch'] : o.test ? ['"useTestWebhook"'] : o.conn === 'destination' ? ['"destination"'] : o.conn === 'url' ? ['"url"'] : ['cds watch'],
    cap, simple });
  steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['author saved'] }, ghosts: g, ...T([row]), file: 'ann', code: [],
    cap: outcome === 'Fails: no connection' ? 'The business change is already committed: a later delivery failure doesn\'t roll it back. Queued webhooks are retried according to the CAP queue configuration.' : 'The business response doesn\'t wait for n8n. Don\'t assume exactly-once or ordered delivery: include a stable business identifier in the payload.',
    simple: 'The author is saved either way.' });
  return { steps, outcome, files, summary: `${row.request}, ${goesTo}` };
}

const DEF = { event: 'CREATE', on: 'CREATE', method: 'POST', cond: 'none', inputs: 'all', place: 'London', profile: 'development', conn: 'url', auth: 'none', test: false };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  dev: run({}),
  hybrid: run({ profile: 'hybrid', inputs: 'pick' }),
  cond: run({ event: 'UPDATE', on: 'both', cond: 'london', place: 'Paris' }),
  prod: run({ profile: 'production', conn: 'none' }),
};

export function mountN8n(stage) {
  return mountScene(stage, 'nn', {
    actors: ACTORS,
    label: 'A CAP event triggers an n8n workflow',
    files: [{ id: 'ann', label: 'srv/admin-service.cds', lang: 'cds', code: annotation(DEF) }, { id: 'pkg', label: 'package.json', lang: 'js', code: pkg(DEF) }, { id: 'prog', label: 'programmatic', lang: 'js', code: PROG }],
    codeLabel: 'Annotation, configuration and programmatic API',
    scenarios: SCEN,
    lab: {
      summary: 'Map the event to a workflow trigger',
      intro: 'Annotate AdminService.Authors, choose the request and the profile, then run it and see what n8n gets.',
      fields: [
        { id: 'on', label: 'on', type: 'select', options: [['CREATE', "'CREATE'"], ['UPDATE', "'UPDATE'"], ['both', "[ 'CREATE', 'UPDATE' ]"], ['off', '[] (disabled)']] },
        { id: 'method', label: 'method', type: 'select', options: ['POST', 'PATCH', 'PUT', 'GET', 'DELETE', 'HEAD'] },
        { id: 'cond', label: 'if', type: 'select', options: [['none', 'none'], ['london', "(placeOfBirth = 'London')"]] },
        { id: 'inputs', label: 'inputs', type: 'select', options: [['all', 'none: all direct attributes'], ['pick', '$self.ID, $self.name'], ['alias', "$self.ID, name as 'authorName'"]] },
        { id: 'event', label: 'Request', type: 'select', options: ['CREATE', 'UPDATE', 'DELETE'] },
        { id: 'place', label: 'placeOfBirth', type: 'select', options: ['London', 'Paris'] },
        { id: 'profile', label: 'Profile', type: 'select', options: ['development', 'hybrid', 'production'] },
        { id: 'conn', label: 'Production connection', type: 'select', options: [['url', 'credentials.url'], ['destination', 'credentials.destination'], ['none', 'none']] },
        { id: 'auth', label: 'webhookAuth', type: 'select', options: [['none', 'none'], ['basic', 'basic'], ['header', 'header'], ['bearer', 'bearer']] },
        { id: 'test', label: 'useTestWebhook', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Development: logged only', values: {}, expect: 'Logged, not sent', note: 'No n8n instance needed.' },
        { label: 'Hybrid: local n8n', values: { profile: 'hybrid' }, expect: 'Sent to n8n' },
        { label: 'Production, destination', values: { profile: 'production', conn: 'destination' }, expect: 'Sent to n8n' },
        { label: 'Production, no connection', values: { profile: 'production', conn: 'none' }, expect: 'Fails: no connection' },
        { label: 'UPDATE on a CREATE trigger', values: { event: 'UPDATE' }, expect: 'Not triggered' },
        { label: 'if is false', values: { cond: 'london', place: 'Paris' }, expect: 'Not triggered' },
        { label: 'Disabled with on: []', values: { on: 'off' }, expect: 'Disabled' },
      ],
      challenges: [
        { id: 'nn-update', title: 'Trigger on changes too',
          task: 'Make the same annotation trigger for both CREATE and UPDATE, then send an UPDATE.',
          start: { event: 'UPDATE' }, outcome: 'Logged, not sent',
          check: (v) => (v.on === 'both' ? true : "Use on: [ 'CREATE', 'UPDATE' ]."),
          hint: 'on takes an array of event names.', solution: { event: 'UPDATE', on: 'both' },
          done: 'CAP event names, including CRUD events, Fiori events, and bound action names, are accepted.' },
        { id: 'nn-test', title: 'Listen for a test event',
          task: 'In hybrid mode, send the trigger to n8n\'s test webhook.',
          start: { profile: 'hybrid' }, outcome: 'Sent to n8n',
          check: (v, r) => (r.summary?.includes('/webhook-test/') ? true : 'The request still goes to /webhook.'),
          hint: 'There is a flag for the test URL.', solution: { profile: 'hybrid', test: true },
          done: 'useTestWebhook only specifies on which URL the webhook is triggered; workflow and execution queries still use /api/v1.' },
        { id: 'nn-london', title: 'Only London-born authors',
          task: 'The trigger has <code>if: (placeOfBirth = \'London\')</code> and stays quiet. Make it fire for a new author, without removing the condition.',
          start: { cond: 'london', place: 'Paris' }, outcome: 'Logged, not sent',
          check: (v) => (v.cond === 'london' ? true : 'Keep the if condition.'),
          hint: 'The condition is checked against the entity state after the event.', solution: { cond: 'london', place: 'London' },
          done: 'In general, the state of the entity after the event was executed is used to check against the condition; for DELETE, the state immediately before the deletion.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'You run <code>cds watch</code> without a profile and create an author. What happens?', options: ['The plugin calls n8n at localhost:5678', 'The plugin logs the webhook path and payload, no request'], answer: 1,
        why: 'During local development, the plugin simply logs the webhook path and payload instead of sending actual requests to n8n.' },
      { q: 'n8n is down after the author was saved. Is the author creation rolled back?', options: ['Yes', 'No'], answer: 1,
        why: 'Triggers are delivered asynchronously after the transaction succeeds. A later network or n8n failure does not roll back the committed business change; CAP retries per its queue configuration.' },
      { q: 'Without <code>inputs</code>, what does the payload contain?', options: ['All direct entity attributes', 'Only the key', 'The entity with its associations expanded'], answer: 0,
        why: 'By default, all direct entity attributes are sent; associations are not expanded unless you list $self.<association>.' },
      { q: 'Which <code>path</code> does <code>n8n.trigger()</code> accept?', options: ['A relative webhook path like book-created', 'Any absolute URL'], answer: 0,
        why: 'path is required and must be a relative webhook path. Absolute URLs, protocol-relative URLs, newline characters, and .. path segments are rejected.' },
    ],
    quizHref: CAP,
  });
}
