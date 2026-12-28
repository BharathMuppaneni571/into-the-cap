// Scene: Data Inspector (@cap-js/data-inspector). An admin browses entities in the Data Inspector
// UI; the plugin's OData service checks the capDataInspectorReadonly scope, reads through the CDS
// services so that authentication, authorization and audit logging apply, hides what is annotated
// @HideFromDataInspector, and logs reads of sensitive elements. Model: capire plugins
// (#data-inspector), the June 2026 release notes, and the plugin's README.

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


const CAP = 'https://cap.cloud.sap/docs/plugins/#data-inspector';
const RM = 'https://github.com/cap-js/data-inspector#readme';

const MODEL = `entity Customers {
  key ID : Integer;
  name   : String;
  email  : String @PersonalData.IsPotentiallySensitive;
}

entity Foo {
    id   : String;
    name : String @HideFromDataInspector;
}

@HideFromDataInspector
entity Bar {
    id   : String;
    name : String;
}

service AdminService @(requires: 'admin') {
  entity Orders as projection on my.Orders;
}`;

const USERS = `"cds": {
  "requires": {
    "auth": {
      "users": {
        "inspector": { "roles": [ "capDataInspectorReadonly" ] }
      }
    }
  }
}
// alice: roles [ "admin" ], plus capDataInspectorReadonly,
//        added automatically for local testing
// bob:   roles [ "cds.ExtensionDeveloper" ]`;

const URL_ = `npm install @cap-js/data-inspector
cds watch

// OData service of the plugin
GET /odata/v4/data-inspector/

// production: xs-security.json scope
capDataInspectorReadonly`;

const DATA = {
  Customers: { cols: ['ID', 'name', 'email'], rows: [{ ID: 1, name: 'Ada', email: 'ada@example.com' }, { ID: 2, name: 'Ben', email: 'ben@example.com' }] },
  Foo: { cols: ['id', 'name'], rows: [{ id: 'f1', name: 'secret one' }, { id: 'f2', name: 'secret two' }] },
  Bar: { cols: ['id', 'name'], rows: [{ id: 'b1', name: 'x' }] },
  'AdminService.Orders': { cols: ['ID', 'status'], rows: [{ ID: 101, status: 'open' }, { ID: 102, status: 'shipped' }] },
};

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Admin', sub: 'Data Inspector UI', outCaption: 'Show Data', inCaption: 'Sees rows', grow: 1, min: 180,
    info: { what: 'Someone using the plugin\'s SAPUI5 app: pick a Data Source (Database or Service), find an entity, tick elements and choose Show Data.',
      like: 'A librarian looking things up in the catalogue, with a pass that only allows reading.' } },
  { id: 'srv', kind: 'service', title: 'data-inspector', sub: 'OData service of the plugin', grow: 2.4,
    info: { what: 'The plugin\'s OData service, served at <code>/odata/v4/data-inspector/</code>. Inspection happens at the CAP service level.',
      like: 'The catalogue desk that only shows what your pass allows.',
      capire: 'Inspection occurs at the CAP service level. This means all built-in authentication, authorization, and audit logging mechanisms are automatically respected.', href: CAP },
    stations: [
      { id: 'scope', title: 'scope check', code: 'xsuaa scope', does: 'Needs the read-only scope',
        info: { what: 'Read access to the app and its OData service needs the xsuaa scope <code>capDataInspectorReadonly</code>. Locally, the scope is added automatically to the mock user <code>alice</code>.',
          like: 'Showing your reading pass at the desk.', href: CAP } },
      { id: 'read', title: 'read via CDS', code: 'service level', does: 'Reads with your app\'s own rules',
        info: { what: 'The plugin reads only through the available CDS services, so the scopes granted to entities and users apply. It doesn\'t implement its own access control and doesn\'t run direct SQL. Entities and elements annotated with <code>@HideFromDataInspector</code> are not revealed.',
          like: 'The desk fetches books the normal way, so locked shelves stay locked.', href: CAP } },
      { id: 'audit', title: 'audit log', code: '@cap-js/audit-logging', lane: 'out', does: 'Logs reads of sensitive data',
        info: { what: 'If your app uses <code>@cap-js/audit-logging</code>, the plugin emits audit logs for read access to elements annotated with <code>@PersonalData.IsPotentiallySensitive</code>.',
          like: 'A logbook entry whenever someone reads a private file.', href: CAP } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'your app\'s data', grow: 1.5, min: 250, inCaption: 'Query', outCaption: 'Rows',
    info: { what: 'Your application\'s data. <code>Database</code> as a Data Source is the raw data in the database; <code>Service</code> is the data served by your CDS services.', like: 'The shelves.' },
    table: { name: 'Customers', key: 'ID', columns: ['ID', 'name', 'email'], rows: DATA.Customers.rows,
      info: { what: 'A sample entity. <code>email</code> is annotated <code>@PersonalData.IsPotentiallySensitive</code>.', like: 'Index cards with one private line.' } } },
];

const USER = { alice: { roles: ['admin', 'capDataInspectorReadonly'] }, bob: { roles: ['cds.ExtensionDeveloper'] }, inspector: { roles: ['capDataInspectorReadonly'] } };

function simulate(o) {
  const u = USER[o.user];
  const ent = o.entity;
  const src = ent === 'AdminService.Orders' ? 'Service' : 'Database';
  const files = {};
  const steps = [];
  const g = { user: { title: `${src}: ${ent}` } };
  const base = DATA.Customers.rows;
  const T = (x = {}) => ({ tables: { db: { rows: base, ...x } } });
  if (o.elements === 'pick' && ent !== 'Customers') throw new LabError('Picking only ID and name is modelled for Customers only. For the other entities, keep all elements.');
  const cols = ent === 'Customers' && o.elements === 'pick' ? ['ID', 'name'] : DATA[ent].cols;
  steps.push({ at: 'user', token: { title: 'Show Data', meta: src, pill: 'Show Data', lines: [['Data Source', src], ['Entity', ent], ['elements', cols.join(', ')], ['user', o.user]] }, ...T(), file: 'url', code: ['GET /odata/v4/data-inspector/'],
    cap: `${o.user} picks the ${src} data source, entity ${ent}, ticks ${cols.join(', ')} and chooses Show Data.`, simple: `${o.user} wants to look at the ${ent} data.` });
  const hasScope = u.roles.includes('capDataInspectorReadonly');
  steps.push({ at: 'scope', token: { title: 'scope', meta: 'xsuaa', pill: hasScope ? 'ok' : 'no scope', lines: [['roles', u.roles.join(', ')], hasScope ? 'has capDataInspectorReadonly' : 'no capDataInspectorReadonly'], em: [1] }, ghosts: g, notes: { scope: hasScope ? 'Allowed' : 'Denied' }, ...T(), file: 'users', code: [o.user === 'inspector' ? '"inspector"' : o.user === 'alice' ? '// alice' : '// bob'],
    cap: hasScope ? `${o.user} has the scope <code>capDataInspectorReadonly</code>${o.user === 'alice' ? ', added automatically to alice for local testing' : ''}.` : `${o.user} doesn't have the scope <code>capDataInspectorReadonly</code>, which grants read access to the plugin's app and OData service.`,
    simple: hasScope ? 'The reading pass is valid.' : 'No reading pass, so no data.' });
  if (!hasScope) {
    steps.push({ at: 'user:back', token: { title: 'denied', meta: 'no scope', pill: 'denied', lines: ['Denied: no read-only scope'], em: [0] }, ghosts: g, ...T(), file: 'users', code: [],
      cap: 'No data is shown. In production, use the scope in your roles and role collections.', simple: 'Nothing is shown.' });
    return { steps, outcome: 'Denied: no read-only scope', files };
  }
  if (ent === 'Bar') {
    steps.push({ at: 'read', token: { title: 'entities', meta: 'list', pill: 'hidden', lines: ['Bar: @HideFromDataInspector', 'not revealed'], em: [0] }, ghosts: g, notes: { scope: 'Allowed', read: 'Bar is hidden' }, ...T(), file: 'model', code: ['@HideFromDataInspector'],
      cap: 'The entity <code>Bar</code> is annotated with <code>@HideFromDataInspector</code>, so the plugin does not reveal it: it doesn\'t show up in the entity search.', simple: 'This drawer is hidden from the catalogue.' });
    steps.push({ at: 'user:back', token: { title: 'result', meta: 'search', pill: 'not listed', lines: ['Bar not listed'], em: [0] }, ghosts: g, ...T(), file: 'model', code: ['@HideFromDataInspector'],
      cap: 'The admin can\'t find or inspect Bar.', simple: 'The admin can\'t see it at all.' });
    return { steps, outcome: 'Not listed', files };
  }
  if (ent === 'AdminService.Orders' && !u.roles.includes('admin')) {
    steps.push({ at: 'read', token: { title: 'READ', meta: 'AdminService', pill: 'requires', lines: ["@requires: 'admin'", `${o.user}: no admin role`], em: [1] }, ghosts: g, notes: { scope: 'Allowed', read: 'Not authorized' }, ...T(), file: 'model', code: ["@(requires: 'admin')"],
      cap: 'The plugin reads through AdminService, which requires the role <code>admin</code>. The plugin has no access control of its own; your service\'s authorization applies, and this user lacks the role.', simple: 'The pass lets you into the catalogue, but this shelf is locked for you.' });
    steps.push({ at: 'user:back', token: { title: 'denied', meta: '@requires', pill: 'denied', lines: ['Denied by @requires'], em: [0] }, ghosts: g, ...T(), file: 'model', code: ["@(requires: 'admin')"],
      cap: 'No rows. The read-only scope opens the Data Inspector, not every entity.', simple: 'Nothing from that shelf.' });
    return { steps, outcome: 'Denied by @requires', files };
  }
  const hidden = ent === 'Foo' ? ['name'] : [];
  const shown = cols.filter((c) => !hidden.includes(c));
  const rows = DATA[ent].rows.map((r) => Object.fromEntries(DATA[ent].cols.map((c) => [c, shown.includes(c) ? r[c] : '(hidden)'])));
  const tbl = ent === 'Customers' ? { rows, cells: Object.fromEntries(rows.map((r) => [r.ID, shown])) } : { rows: base };
  steps.push({ at: 'read', token: { title: 'READ', meta: src === 'Service' ? 'AdminService' : 'database entity', pill: 'READ', lines: [`SELECT ${shown.join(', ')}`, `FROM ${ent}`, hidden.length ? 'name: @HideFromDataInspector' : 'through the CDS service'], em: [2] }, ghosts: g, notes: { scope: 'Allowed', read: hidden.length ? 'name hidden' : 'Allowed' }, ...T(), file: 'model', code: [hidden.length ? 'name : String @HideFromDataInspector' : ent === 'Customers' ? 'entity Customers' : "@(requires: 'admin')"],
    cap: hidden.length ? 'The element <code>name</code> of <code>Foo</code> is annotated with <code>@HideFromDataInspector</code>, so the plugin does not reveal it; only <code>id</code> is read.' : `The plugin reads ${ent} through the CDS service layer${src === 'Service' ? '; alice has the role admin that AdminService requires' : ''}.`,
    simple: hidden.length ? 'One column stays covered.' : 'The data is fetched the normal way.' });
  steps.push({ at: 'db', token: { title: 'rows', meta: ent, pill: `${rows.length} rows`, lines: rows.map((r) => shown.map((c) => r[c]).join(', ')) }, ghosts: g, active: ['read'], tables: { db: ent === 'Customers' ? tbl : { rows: base } }, file: 'model', code: [ent === 'Customers' ? 'entity Customers' : ent === 'Foo' ? 'entity Foo' : 'entity Orders'],
    cap: ent === 'Customers' ? `The rows come back with ${shown.join(', ')}.` : `The rows of ${ent} come back (the table on the right shows Customers only).`, simple: 'The rows are found.' });
  const sensitive = ent === 'Customers' && shown.includes('email');
  const logged = sensitive && o.audit;
  steps.push({ at: 'audit', token: { title: 'audit log', meta: logged ? 'read access' : 'nothing to log', pill: logged ? 'logged' : 'no log', lines: logged ? ['read access to', 'Customers.email', `by ${o.user}`] : [sensitive ? '@cap-js/audit-logging not installed' : 'no sensitive element read'] }, ghosts: g, notes: { scope: 'Allowed', read: 'Done', audit: logged ? 'Logged' : 'Not needed' }, tables: { db: ent === 'Customers' ? tbl : { rows: base } }, file: 'model', code: sensitive ? ['@PersonalData.IsPotentiallySensitive'] : [],
    cap: logged ? 'email is annotated <code>@PersonalData.IsPotentiallySensitive</code> and the app uses <code>@cap-js/audit-logging</code>, so the plugin emits an audit log for the read access.' : sensitive ? 'email is sensitive, but without <code>@cap-js/audit-logging</code> in the app there is no audit log.' : 'No element annotated <code>@PersonalData.IsPotentiallySensitive</code> was read, so there is nothing to log.',
    simple: logged ? 'A note goes in the logbook: someone read private data.' : 'Nothing private was read and logged.' });
  const outcome = hidden.length ? 'Rows shown, name hidden' : logged ? 'Rows shown, read logged' : 'Rows shown';
  steps.push({ at: 'user:back', token: { title: 'Show Data', meta: ent, pill: 'rows', lines: [`${rows.length} rows: ${shown.join(', ')}`, 'More, Advanced Filter'] }, ghosts: g, tables: { db: ent === 'Customers' ? tbl : { rows: base } }, file: 'url', code: [],
    cap: 'The third column shows the data. More loads the next page; Advanced Filter adds conditions. The README recommends selecting only the required columns and adding filters.', simple: 'The admin sees the rows.' });
  return { steps, outcome, files };
}

const DEF = { user: 'alice', entity: 'Customers', elements: 'all', audit: true };
const run = (x) => simulate({ ...DEF, ...x }).steps;
const SCEN = {
  alice: run({}),
  bob: run({ user: 'bob' }),
  hidden: run({ entity: 'Foo' }),
  requires: run({ user: 'inspector', entity: 'AdminService.Orders' }),
};

export function mountDataInspector(stage) {
  return mountScene(stage, 'di', {
    actors: ACTORS,
    label: 'Inspecting data through the CAP service level',
    files: [{ id: 'model', label: 'db/schema.cds', lang: 'cds', code: MODEL }, { id: 'users', label: 'package.json', lang: 'js', code: USERS }, { id: 'url', label: 'setup', lang: 'js', code: URL_ }],
    codeLabel: 'Model, mock users and setup',
    scenarios: SCEN,
    lab: {
      summary: 'Switch users and entities, see what can be inspected',
      intro: 'Choose who is logged in and what they inspect. <code>inspector</code> is a custom mock user with only the read-only scope.',
      fields: [
        { id: 'user', label: 'Logged-in user', type: 'select', options: [['alice', 'alice (admin, plus the scope)'], ['bob', 'bob (no scope)'], ['inspector', 'inspector (scope only)']] },
        { id: 'entity', label: 'Entity', type: 'select', options: [['Customers', 'Database: Customers'], ['Foo', 'Database: Foo'], ['Bar', 'Database: Bar'], ['AdminService.Orders', 'Service: AdminService.Orders']] },
        { id: 'elements', label: 'Elements ticked', type: 'select', options: [['all', 'all'], ['pick', 'ID and name only']] },
        { id: 'audit', label: 'App uses @cap-js/audit-logging', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'alice reads Customers', values: {}, expect: 'Rows shown, read logged', note: 'email is sensitive and audit logging is on.' },
        { label: 'Without audit logging', values: { audit: false }, expect: 'Rows shown' },
        { label: 'Only ID and name', values: { elements: 'pick' }, expect: 'Rows shown', note: 'No sensitive element read, nothing to log.' },
        { label: 'bob tries', values: { user: 'bob' }, expect: 'Denied: no read-only scope' },
        { label: 'Hidden element', values: { entity: 'Foo' }, expect: 'Rows shown, name hidden' },
        { label: 'Hidden entity', values: { entity: 'Bar' }, expect: 'Not listed' },
        { label: 'inspector on AdminService', values: { user: 'inspector', entity: 'AdminService.Orders' }, expect: 'Denied by @requires', note: 'The plugin respects your service\'s authorization.' },
        { label: 'alice on AdminService', values: { entity: 'AdminService.Orders' }, expect: 'Rows shown' },
      ],
      challenges: [
        { id: 'di-nolog', title: 'Inspect without touching personal data',
          task: 'Show Customers rows in a way that needs no audit log, with audit logging still installed.',
          start: {}, outcome: 'Rows shown',
          check: (v) => (v.audit ? true : 'Keep @cap-js/audit-logging installed.'),
          hint: 'Audit logs are written for read access to sensitive elements only.', solution: { elements: 'pick' },
          done: 'Select only the required columns: without email, no sensitive data is read.' },
        { id: 'di-orders', title: 'Read the admin-only orders',
          task: 'Show the rows of AdminService.Orders.',
          start: { user: 'inspector', entity: 'AdminService.Orders' }, outcome: 'Rows shown',
          hint: 'The plugin has no access control of its own: the user needs what the service requires, plus the scope.', solution: { user: 'alice', entity: 'AdminService.Orders' },
          done: 'All built-in authentication, authorization, and audit logging mechanisms are automatically respected.' },
        { id: 'di-scope', title: 'Give bob a reading pass',
          task: '<code>bob</code> is denied. Without changing the entity, show Customers rows to a user who has the read-only scope but no <code>admin</code> role.',
          start: { user: 'bob' }, outcome: 'Rows shown, read logged',
          check: (v) => (v.user !== 'alice' && v.entity === 'Customers' ? true : 'Use a user without the admin role, and keep Customers.'),
          hint: 'Which mock user here has only <code>capDataInspectorReadonly</code>?', solution: { user: 'inspector' },
          done: 'README: define and use the xsuaa scope <code>capDataInspectorReadonly</code> to grant read access to the plugin\'s app and its OData service. Locally it is added to <code>alice</code> automatically; other mock users need it configured.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'Does the Data Inspector bypass your services\' authorization to show raw data?', options: ['Yes, it reads the database directly', 'No: inspection occurs at the CAP service level'], answer: 1,
        why: 'Inspection occurs at the CAP service level, so built-in authentication, authorization and audit logging are automatically respected. The plugin doesn\'t run direct SQL.' },
      { q: 'How do you keep an element out of the Data Inspector?', options: ['@HideFromDataInspector', '@cds.persistence.skip'], answer: 0,
        why: 'Entities and elements annotated with @HideFromDataInspector are not revealed by the plugin.' },
      { q: 'Which scope grants read access to the plugin\'s app and service?', options: ['capDataInspectorReadonly', 'admin'], answer: 0,
        why: 'Define and use the xsuaa scope capDataInspectorReadonly; cds add data-inspector adds it to xs-security.json.' },
      { q: 'When is an audit log written?', options: ['For every row read', 'For read access to elements annotated @PersonalData.IsPotentiallySensitive, when @cap-js/audit-logging is used'], answer: 1,
        why: 'The plugin automatically emits audit logs for read access to sensitive data elements if your app uses @cap-js/audit-logging.' },
    ],
    quizHref: CAP,
  });
}
