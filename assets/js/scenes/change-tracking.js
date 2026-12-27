import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ICONS = {
  terminal: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>',
  editor: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M3 11h26M9 16h8M9 20h12M9 24h5"/></svg>',
  folder: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  cloud: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M9 25h15a6 6 0 0 0 .8-11.95A8 8 0 0 0 9.3 12 6.5 6.5 0 0 0 9 25z"/></svg>',
  bell: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22V14a8 8 0 0 1 16 0v8l2 3H6z"/><path d="M13 28a3 3 0 0 0 6 0"/></svg>',
};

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

// keep lit cells in view inside sideways-scrolling tables
function keepLit(host) {
  host.querySelectorAll('.fl-scroll').forEach((wrap) => {
    if (wrap.scrollWidth <= wrap.clientWidth + 2) return;
    const lit = [...wrap.querySelectorAll('td.is-hi, tr.is-fresh td, tr.is-hi td, tr.is-struck td')];
    if (!lit.length) return;
    const b = wrap.getBoundingClientRect();
    const right = Math.max(...lit.map((td) => td.getBoundingClientRect().right));
    const left = Math.min(...lit.map((td) => td.getBoundingClientRect().left));
    if (right > b.right) wrap.scrollLeft += Math.min(right - b.right + 12, left - b.left);
    else if (left < b.left) wrap.scrollLeft -= b.left - left + 12;
  });
}

// a second table inside the database card, drawn like the first one
function addTable(host, actorId, t) {
  const dbEl = host.querySelector(`.fl-actor[data-actor="${actorId}"]`);
  const el = document.createElement('div');
  el.className = 'fl-table fl-table2';
  el.innerHTML = `<div class="fl-table-name"><code>${esc(t.name)}</code><span class="fl-table-count"></span></div>
    <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
  dbEl.appendChild(el);
  return {
    render(ts = {}) {
      const rows = ts.rows ?? [];
      const key = t.key ?? t.columns[0];
      const hi = (ts.hi || []).map(String), fresh = (ts.fresh || []).map(String), struck = (ts.struck || []).map(String);
      const cells = ts.cells || {};
      el.querySelector('tbody').innerHTML = rows.length ? rows.map((r) => {
        const k = String(r[key]);
        const cls = [hi.includes(k) && 'is-hi', fresh.includes(k) && 'is-fresh', struck.includes(k) && 'is-struck'].filter(Boolean).join(' ');
        return `<tr${cls ? ` class="${cls}"` : ''}>${t.columns.map((c) => `<td${(cells[k] || []).includes(c) ? ' class="is-hi"' : ''}>${esc(r[c])}</td>`).join('')}</tr>`;
      }).join('') : `<tr class="fl-empty"><td colspan="${t.columns.length}">${esc(ts.empty ?? 'No rows yet')}</td></tr>`;
      const n = rows.filter((r) => !struck.includes(String(r[key]))).length;
      el.querySelector('.fl-table-count').textContent = `${n} row${n === 1 ? '' : 's'}`;
    },
  };
}

/**
 * One stage: scenario buttons, an actor flow, the shared player and a code panel.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k) }
 * Each step is a flow state plus { file, code: [needles], cap, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build() {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(k);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(k);
    second = t2 ? addTable(host, t2.actor, t2) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = cfg.steps(k);
    flow.reserve(S);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build();
    if (!player) player = new Player(stage, { steps: caps(), render, hold: cfg.hold ?? 2600, name: cfg.name });
    else player.setSteps(caps());
    if (play && !reducedMotion()) player.play();
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    setup(true);
  });
  setup(false);
  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}

// Scene: Change Tracking. A request changes a change-tracked element of Incidents; the
// generic handler updates the row; database triggers generated by the plugin from @changelog
// write a row into sap.changelog.Changes. Annotation from capire (plugins#change-tracking);
// entity, options and behaviour from the plugin's README and model, linked from capire.

const ANN = `annotate my.Incidents {
  customer @changelog: [customer.name];
  title    @changelog;
  status   @changelog;
}`;

const TERM = `npm add @cap-js/change-tracking
cds watch`;

const MODEL = `namespace sap.changelog;

entity Changes : cuid {
  parent                : Association to one Changes;
  attribute             : String(127);
  valueChangedFrom      : String(5000);
  valueChangedTo        : String(5000);
  valueChangedFromLabel : String(5000);
  valueChangedToLabel   : String(5000);
  entity                : String(150);
  entityKey             : String(5000);
  objectID              : String(5000);
  modification          : String(6) enum {
    Create = 'create';
    Update = 'update';
    Delete = 'delete';
  };
  valueDataType         : String(5000);
  createdAt             : managed:createdAt;
  createdBy             : managed:createdBy;
  transactionID         : Int64;
}

// added to every change-tracked entity
changes : Association to many ChangeView
            on  changes.entityKey = ID
            and changes.entity    = 'ENTITY';`;

const PKG = `"cds": {
  "requires": {
    "change-tracking": {
      "preserveDeletes": true
    }
  }
}`;

const A = '3b23…', B = '5a1c…';
const SUNNY = '1004…', DANIEL = '1001…';
const INC = [
  { ID: A, title: 'Inverter not functional', status_code: 'N', customer_ID: SUNNY, urgency_code: 'H' },
  { ID: B, title: 'No current on a sunny day', status_code: 'A', customer_ID: DANIEL, urgency_code: 'M' },
];
const inc = (patch = {}) => INC.map((r) => (r.ID === A ? { ...r, ...patch } : { ...r }));
const ch = (ID, attribute, from, to, label, entityKey, by, modification = 'update') => ({ ID, attribute, valueChangedFrom: from, valueChangedTo: to, valueChangedToLabel: label, modification, entityKey, createdBy: by });
const OLDLOG = [ch('c1', 'status', 'N', 'A', '', B, 'bob'), ch('c2', 'title', 'Inverter broken', 'Inverter not functional', '', A, 'alice')];

const ACTORS = () => [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 160 },
  { id: 'srv', kind: 'service', title: 'ProcessorService', sub: 'generic handlers', grow: 1.2, min: 250, stations: [
    { id: 'on', title: 'on', code: 'generic handler' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'with triggers', grow: 3, min: 300, inCaption: 'SQL in', outCaption: 'Result out',
    table: { name: 'sap_capire_incidents_Incidents', key: 'ID', columns: ['ID', 'title', 'status_code', 'customer_ID', 'urgency_code'], rows: INC } },
];
const SECOND = () => ({ actor: 'db', name: 'sap_changelog_Changes', key: 'ID', columns: ['attribute', 'valueChangedFrom', 'valueChangedTo', 'valueChangedToLabel', 'modification', 'entityKey', 'createdBy'] });

const PATCHES = {
  status: { body: [['status_code', "'I'"]], set: { status_code: 'I' }, cells: ['status_code'], old: { status_code: 'N' },
    log: [ch('n1', 'status', 'N', 'I', '', A, 'alice')], ann: ['status   @changelog'] },
  two: { body: [['title', "'Inverter replaced'"], ['status_code', "'R'"]], set: { title: 'Inverter replaced', status_code: 'R' }, cells: ['title', 'status_code'], old: { title: 'Inverter not functional', status_code: 'N' },
    log: [ch('n1', 'title', 'Inverter not functional', 'Inverter replaced', '', A, 'alice'), ch('n2', 'status', 'N', 'R', '', A, 'alice')], ann: ['title    @changelog', 'status   @changelog'] },
  customer: { body: [['customer_ID', `'${DANIEL}'`]], set: { customer_ID: DANIEL }, cells: ['customer_ID'], old: { customer_ID: SUNNY },
    log: [ch('n1', 'customer', SUNNY, DANIEL, 'Daniel Watts', A, 'alice')], ann: ['customer @changelog: [customer.name]'] },
  untracked: { body: [['urgency_code', "'L'"]], set: { urgency_code: 'L' }, cells: ['urgency_code'], old: { urgency_code: 'H' }, log: [], ann: [] },
};

function steps(k) {
  const S = [];
  const E = { empty: 'No change records yet' };
  if (k === 'history') {
    const log = OLDLOG;
    S.push({ at: 'user', token: { title: 'HTTP request', meta: 'GET', pill: 'GET', lines: [`GET Incidents(${A})`, '    /changes'] }, tables: { db: { rows: INC } }, tables2: { rows: log }, file: 'model', code: ['changes : Association to many ChangeView'],
      cap: 'The Object Page of a change-tracked entity shows a Change History table. It reads the <code>changes</code> association that the plugin adds to the entity.' });
    S.push({ at: 'on', token: { title: 'READ', meta: 'ChangeView', pill: 'READ', lines: ['SELECT from ChangeView', `where entityKey = '${A}'`, "  and entity = 'ENTITY'"] }, tables: { db: { rows: INC } }, tables2: { rows: log }, file: 'model', code: ['on  changes.entityKey = ID', "and changes.entity    = 'ENTITY'"],
      cap: '<code>sap.changelog.ChangeView</code> is a view on <code>Changes</code>. The association matches the incident by its key and by its entity name.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'SELECT', pill: 'SELECT', lines: ['SELECT … FROM', '  sap_changelog_Changes', `WHERE entityKey = '${A}'`] }, tables: { db: { rows: INC, hi: [A] } }, tables2: { rows: log, hi: ['c2'] }, file: 'model', code: ['entityKey             : String(5000)'],
      cap: 'Only the change records of this incident match. The record for the other incident stays where it is.' });
    S.push({ at: 'user:back', token: { title: 'Change History', meta: '1 record', pill: '200 OK', lines: [['Field', 'title'], ['Old value', 'Inverter broken'], ['New value', 'Inverter not functional'], ['Changed by', 'alice']] }, tables: { db: { rows: INC } }, tables2: { rows: log }, file: 'ann', code: ['title    @changelog'],
      cap: 'The Change History table lists who changed which field, with old and new values. Labels come from <code>@title</code> or <code>@Common.Label</code>, with the technical name as a fallback.' });
    return S;
  }
  if (k === 'delete') {
    S.push({ at: 'user', token: { title: 'HTTP request', meta: 'DELETE', pill: 'DELETE', lines: [`DELETE Incidents(${A})`] }, tables: { db: { rows: INC } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The incident already has a change record for its title. Now the user deletes the incident.' });
    S.push({ at: 'on', token: { title: 'DELETE', meta: 'query', pill: 'DELETE', lines: ['DELETE.from(Incidents)', `  .where({ ID: '${A}' })`] }, tables: { db: { rows: INC } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The generic handler runs the delete as usual. Nothing about change tracking happens in the service.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'DELETE', pill: 'DELETE', lines: ['DELETE FROM', '  sap_capire_incidents_Incidents', `WHERE ID = '${A}'`] }, tables: { db: { rows: INC, struck: [A] } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The row is deleted from the Incidents table.' });
    S.push({ at: 'db', token: { title: 'trigger', meta: 'change logs', pill: 'trigger', lines: ['delete the change logs', `of entityKey '${A}'`] }, tables: { db: { rows: INC, struck: [A] } }, tables2: { rows: OLDLOG, struck: ['c2'] }, file: 'pkg', code: ['"preserveDeletes": true'],
      cap: 'By default, deleting a record also automatically deletes all associated change logs. Set <code>preserveDeletes</code> to <code>true</code> to keep them, and plan your own data retention for the table.' });
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '204', pill: '204', lines: ['No Content'] }, tables: { db: { rows: INC.filter((r) => r.ID !== A) } }, tables2: { rows: OLDLOG.filter((r) => r.ID !== 'c2') }, file: 'pkg', code: [],
      cap: 'The incident and its change logs are gone. The other incident keeps its record.' });
    return S;
  }
  const p = PATCHES[k];
  const after = inc(p.set);
  const logAfter = p.log;
  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH', lines: [`PATCH Incidents(${A})`, ...p.body] }, tables: { db: { rows: INC } }, tables2: { rows: [], ...E }, file: 'ann', code: p.ann,
    cap: k === 'untracked' ? 'The user changes <code>urgency</code>. The annotation lists <code>customer</code>, <code>title</code> and <code>status</code>, but not <code>urgency</code>.'
      : 'The user changes an element that is annotated with <code>@changelog</code> in <code>db/change-tracking.cds</code>.' });
  S.push({ at: 'on', token: { title: 'UPDATE', meta: 'query', pill: 'UPDATE', lines: ['UPDATE(Incidents)', `  .where({ ID: '${A}' })`, ...p.body.map(([a, b]) => `  .set ${a} = ${b}`)] }, tables: { db: { rows: INC } }, tables2: { rows: [], ...E }, file: 'term', code: [],
    cap: 'The generic handler of <code>ProcessorService</code> turns the request into an UPDATE. The plugin adds no code here: since version 2, changes are tracked on the database layer.' });
  S.push({ at: 'db', token: { title: 'SQL', meta: 'UPDATE', pill: 'UPDATE', lines: ['UPDATE', '  sap_capire_incidents_Incidents', `SET ${p.cells.join(', ')}`, `WHERE ID = '${A}'`] },
    tables: { db: { rows: after, cells: { [A]: p.cells }, old: { [A]: p.old } } }, tables2: { rows: [], ...E }, file: 'ann', code: p.ann,
    cap: 'The database changes the row.' });
  if (k === 'untracked') {
    S.push({ at: 'db', token: { title: 'trigger', meta: 'not tracked', pill: 'trigger', lines: ['urgency has no @changelog', 'no change record'] }, tables: { db: { rows: after, cells: { [A]: p.cells } } }, tables2: { rows: [], empty: 'Still no change records' }, file: 'ann', code: ['annotate my.Incidents'],
      cap: 'The triggers only cover annotated elements, so no row is written to <code>sap.changelog.Changes</code>. Only what you annotate is change-tracked.' });
  } else {
    const fresh = logAfter.map((r) => r.ID);
    S.push({ at: 'db', token: { title: 'trigger', meta: 'sap.changelog.Changes', pill: 'trigger', lines: logAfter.flatMap((r) => [['attribute', `'${r.attribute}'`], ['from', `'${r.valueChangedFrom}'`], ['to', `'${r.valueChangedTo}'`], ...(r.valueChangedToLabel ? [['toLabel', `'${r.valueChangedToLabel}'`]] : [])]) },
      tables: { db: { rows: after, cells: { [A]: p.cells } } }, tables2: { rows: logAfter, fresh }, file: 'model', code: k === 'customer' ? ['valueChangedToLabel'] : ['attribute             : String(127)', 'modification          : String(6)'],
      cap: k === 'customer' ? 'A database trigger writes the change. <code>customer</code> is an association, so the values are keys; <code>[customer.name]</code> adds a human-readable label next to them.'
        : `A database trigger, generated from <code>@changelog</code> when the plugin builds the model, writes ${logAfter.length === 1 ? 'a row' : 'one row per changed element'} into <code>sap.changelog.Changes</code>, in the same transaction.` });
  }
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: [`ID: '${A}'`, ...p.body.map(([a, b]) => `${a}: ${b}`)] }, tables: { db: { rows: after } }, tables2: logAfter.length ? { rows: logAfter } : { rows: [], ...E }, file: 'ann', code: p.ann,
    cap: logAfter.length ? 'The user gets the changed incident back. The change record is in the table and shows up in the Change History view.' : 'The incident changed, and the change log stayed empty. Annotate <code>urgency</code> with <code>@changelog</code> to track it.' });
  return S;
}

export function mountChangeTracking(stage) {
  mountScene(stage, {
    flow: '#ct2-flow', code: '#ct2-code', choices: '#ct2-choices', initial: 'status',
    label: 'An update travelling to the Incidents table and the change log', name: 'Change tracking',
    codeLabel: 'Annotations, change log model and options',
    files: [
      { id: 'ann', label: 'db/change-tracking.cds', lang: 'cds', code: ANN },
      { id: 'model', label: 'sap.changelog (excerpt)', lang: 'cds', code: MODEL },
      { id: 'pkg', label: 'package.json', lang: 'js', code: PKG },
      { id: 'term', label: 'terminal', lang: 'text', code: TERM },
    ],
    actors: ACTORS, second: SECOND, steps,
  });
}
