import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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

// a second table inside the database card, drawn like the first one; with `info` its name opens a detail panel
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
 * One stage: scenario buttons, an actor flow, the shared player, a code panel,
 * the lab (edit the input and run it) and the quick check.
 * cfg: { flow, code, choices, initial, label, name, hold, oneway,
 *        files: [{ id, label, lang, code }], actors(k), steps(k), second?(k) -> table def, setCode?(code, k),
 *        simple?: { k: [one plain sentence per step] },
 *        lab?: { mountLab options, run(values) -> { steps, outcome, scene, summary? }, labCode?(code, result, values) },
 *        quiz?: [questions], quizHref }
 * Each step is a flow state plus { file, code: [needles], cap, simple?, tables2? }.
 */
function mountScene(stage, cfg) {
  const host = stage.querySelector(cfg.flow);
  const choices = stage.querySelector(cfg.choices);
  let k = cfg.initial, flow, S, player, second = null;
  const code = codePanel(stage.querySelector(cfg.code), cfg.files, { label: cfg.codeLabel || 'Code' });

  function build(scene, steps) {
    if (flow) { flow.ro.disconnect(); flow.settle(); }
    const actors = cfg.actors(scene);
    flow = new Flow(host, { actors, label: cfg.label });
    host.classList.toggle('flow-oneway', !!cfg.oneway);
    host.classList.toggle('flow-noback', actors.some((a) => a.noBack));
    actors.forEach((a) => {
      if (a.icon && ICONS[a.icon]) host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-icon`).innerHTML = ICONS[a.icon];
      if (a.plain) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-plainbox');
      if (a.noBack) host.querySelector(`.fl-actor[data-actor="${a.id}"]`).classList.add('fl-noback');
    });
    const t2 = cfg.second?.(scene);
    second = t2 ? addTable(host, t2.actor, t2, flow) : null;
    wrapTables(host);
    const set = flow.set.bind(flow);
    flow.set = (st) => {
      set(st);
      if (second) second.render(st.tables2);
      keepLit(host);
    };
    S = steps;
    flow.reserve(S);
  }

  // plain captions, one per step, from cfg.simple unless a step brings its own
  const withSimple = (scene, steps) => {
    const list = cfg.simple?.[scene] || [];
    steps.forEach((st, i) => { if (!st.simple && list[i]) st.simple = list[i]; });
    return steps;
  };

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => S.map((s) => ({ caption: s.cap, simple: s.simple }));

  function setup(play) {
    cfg.setCode?.(code, k);
    build(k, withSimple(k, cfg.steps(k)));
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

  // manual controls: edit the input, run it, and the flow plays the result
  if (cfg.lab) {
    const { labCode, ...opts } = cfg.lab;
    mountLab(stage, {
      ...opts,
      onRun(r, v) {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        k = r.scene;
        cfg.setCode?.(code, k);
        labCode?.(code, r, v);
        build(r.scene, r.steps);
        player.setSteps(caps());
        if (!reducedMotion()) player.play();
      },
      onReset() { choices.querySelector(`[data-sc="${cfg.initial}"]`)?.click(); },
    });
  }
  if (cfg.quiz) mountQuiz(document.querySelector('article.doc'), cfg.quiz, { href: cfg.quizHref });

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

const CT_HREF = 'https://cap.cloud.sap/docs/plugins/#change-tracking';
const CT_SAYS = 'The Change Tracking plugin provides out-of-the-box support for automated capturing, storing, and viewing of the change records of modeled entities.';
const ACTORS = () => [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.8, min: 160,
    info: { what: 'Someone working with incidents in a browser. They change, delete or look at an incident, and never write change records themselves.',
      like: 'A person editing a shared notebook. They just write; somebody else keeps the diary of who changed what.' } },
  { id: 'srv', kind: 'service', title: 'ProcessorService', sub: 'generic handlers', grow: 1.2, min: 250,
    info: { what: 'The service that exposes <code>Incidents</code>. Its generic handlers turn requests into queries. The plugin adds no handler code here: since version 2 it tracks changes on the database layer.',
      like: 'A shop counter that passes your order to the storeroom. The counter staff don\'t keep the diary.', capire: CT_SAYS, href: CT_HREF },
    stations: [
      { id: 'on', title: 'on', code: 'generic handler', does: 'Turns the request into a database query',
        info: { what: 'CAP\'s built-in handler. It turns a PATCH into an UPDATE and a DELETE into a DELETE on the database, exactly as without the plugin.',
          like: 'A clerk who knows every standard order form by heart.', href: CT_HREF } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'with triggers', grow: 3, min: 300, inCaption: 'SQL in', outCaption: 'Result out',
    info: { what: 'The database, with native triggers the plugin generated from your <code>@changelog</code> annotations when it built the model. The triggers fire whenever a tracked element changes, whoever writes to the table.',
      like: 'A diary that writes itself: every time a page of the notebook changes, a line appears saying what changed, from what to what, and who did it.', href: CT_HREF },
    table: { name: 'sap_capire_incidents_Incidents', key: 'ID', columns: ['ID', 'title', 'status_code', 'customer_ID', 'urgency_code'], rows: INC,
      info: { what: 'The table behind the <code>Incidents</code> entity: one row per incident. <code>title</code>, <code>status</code> and <code>customer</code> are annotated with <code>@changelog</code>; <code>urgency</code> isn\'t.',
        like: 'The pages of the notebook itself.', code: ANN, href: CT_HREF } } },
];
const SECOND = () => ({ actor: 'db', name: 'sap_changelog_Changes', key: 'ID', columns: ['attribute', 'valueChangedFrom', 'valueChangedTo', 'valueChangedToLabel', 'modification', 'entityKey', 'createdBy'],
  info: { what: 'Where the change records land: one row per changed element, with the old and new value, a readable label where you asked for one, the kind of change, the key of the changed record, and who made it.',
    like: 'The diary itself: "alice changed status from N to I".', href: CT_HREF } });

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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  status: [
    'The user changes the status of an incident. Status is on the list of things to track.',
    'The service turns the request into a change for the database, like always.',
    'The incident\'s row in the table gets the new status.',
    'A trigger in the database notices and writes one line in the change log: status went from N to I.',
    'The user gets the changed incident back, and the change shows up in the history.',
  ],
  two: [
    'The user changes the title and the status at once. Both are tracked.',
    'The service turns the request into a change for the database, like always.',
    'The incident\'s row gets the new title and status.',
    'The trigger writes one line per changed thing: one for the title, one for the status.',
    'The user gets the changed incident back, and both changes are in the history.',
  ],
  customer: [
    'The user gives the incident to a different customer. Customer is tracked, with the customer\'s name as a label.',
    'The service turns the request into a change for the database, like always.',
    'The incident\'s row now points to the other customer.',
    'The trigger writes one line. The values are customer keys, so it adds the readable name Daniel Watts next to them.',
    'The user gets the changed incident back, and the history shows the new customer by name.',
  ],
  untracked: [
    'The user changes the urgency. Urgency is not on the list of things to track.',
    'The service turns the request into a change for the database, like always.',
    'The incident\'s row gets the new urgency.',
    'Urgency has no <code>@changelog</code>, so the trigger writes nothing in the change log.',
    'The incident changed, but the change log stays empty.',
  ],
  delete: [
    'The incident already has one line in the change log. Now the user deletes the incident.',
    'The service turns it into a delete, like always.',
    'The incident\'s row is removed from the table.',
    'By default, the incident\'s change log lines are deleted too.',
    'The incident and its change log lines are gone. The other incident keeps its line.',
  ],
  history: [
    'The user opens the incident and looks at its Change History.',
    'The service reads the change log lines that belong to this incident.',
    'Only this incident\'s lines match. The other incident\'s line stays where it is.',
    'The user sees who changed which field, from what to what.',
  ],
};

/* ----- the lab: change the request, the annotations and the options ----- */
const CUSTOMERS = { [SUNNY]: 'Sunny Sunshine', [DANIEL]: 'Daniel Watts' };
const STATUS = ['N', 'A', 'I', 'H', 'R', 'C'];
const URGENCY = ['H', 'M', 'L'];
const FIELDS = { title: 'title', status_code: 'status', customer_ID: 'customer', urgency_code: 'urgency' };

function annFor(v) {
  const L = ['annotate my.Incidents {'];
  if (v.annCustomer === 'label') L.push('  customer @changelog: [customer.name];');
  if (v.annCustomer === 'plain') L.push('  customer @changelog;');
  if (v.annTitle) L.push('  title    @changelog;');
  if (v.annStatus) L.push('  status   @changelog;');
  if (v.annUrgency) L.push('  urgency  @changelog;');
  if (L.length === 1) L.push('  // no element is annotated');
  L.push('}');
  return L.join('\n');
}
function pkgFor(v) {
  const o = [];
  if (v.disableUpdate) o.push('      "disableUpdateTracking": true');
  if (v.preserveDeletes) o.push('      "preserveDeletes": true');
  if (!o.length) return '"cds": {\n  "requires": {\n    "change-tracking": true\n  }\n}\n// no options set: the defaults apply';
  return `"cds": {\n  "requires": {\n    "change-tracking": {\n${o.join(',\n')}\n    }\n  }\n}`;
}
const tracked = (v, el) => ({ title: v.annTitle, status: v.annStatus, customer: v.annCustomer !== 'off', urgency: v.annUrgency })[el];
const annNeedle = (el, v) => ({ title: 'title    @changelog', status: 'status   @changelog', urgency: 'urgency  @changelog', customer: v.annCustomer === 'label' ? 'customer @changelog: [customer.name]' : 'customer @changelog' })[el];

function simulateCT(v) {
  const S = [];
  const E = { empty: 'No change records yet' };
  if (v.op === 'DELETE') {
    if (String(v.body).trim()) throw new LabError('A DELETE has no body. Clear the body, or pick PATCH.');
    const keep = v.preserveDeletes;
    S.push({ at: 'user', token: { title: 'HTTP request', meta: 'DELETE', pill: 'DELETE', lines: [`DELETE Incidents(${A})`] }, tables: { db: { rows: INC } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The incident already has a change record for its title. The user deletes the incident.', simple: 'The incident has one line in the change log. The user deletes the incident.' });
    S.push({ at: 'on', token: { title: 'DELETE', meta: 'query', pill: 'DELETE', lines: ['DELETE.from(Incidents)', `  .where({ ID: '${A}' })`] }, tables: { db: { rows: INC } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The generic handler runs the delete as usual.', simple: 'The service turns it into a delete, like always.' });
    S.push({ at: 'db', token: { title: 'SQL', meta: 'DELETE', pill: 'DELETE', lines: ['DELETE FROM', '  sap_capire_incidents_Incidents', `WHERE ID = '${A}'`] }, tables: { db: { rows: INC, struck: [A] } }, tables2: { rows: OLDLOG }, file: 'pkg', code: [],
      cap: 'The row is deleted from the Incidents table.', simple: 'The incident\'s row is removed.' });
    S.push({ at: 'db', token: { title: keep ? 'kept' : 'trigger', meta: 'change logs', pill: keep ? 'kept' : 'trigger', lines: keep ? ['preserveDeletes: true', 'change logs stay'] : ['delete the change logs', `of entityKey '${A}'`] }, tables: { db: { rows: INC, struck: [A] } }, tables2: keep ? { rows: OLDLOG, hi: ['c2'] } : { rows: OLDLOG, struck: ['c2'] }, file: 'pkg', code: keep ? ['"preserveDeletes": true'] : [],
      cap: keep ? 'With <code>preserveDeletes: true</code>, the change logs of the deleted record are kept. You now need your own data retention strategy for the change log table. Whether a delete record is added as well isn\'t shown here.'
        : 'By default, deleting a record also automatically deletes all associated change logs, which helps reduce the size of the database.',
      simple: keep ? 'Because of <code>preserveDeletes</code>, the incident\'s change log line stays.' : 'By default, the incident\'s change log lines are deleted too.' });
    const left = keep ? OLDLOG : OLDLOG.filter((r) => r.ID !== 'c2');
    S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'deleted', pill: 'deleted', lines: ['incident deleted', keep ? 'change logs kept' : 'change logs deleted'] }, tables: { db: { rows: INC.filter((r) => r.ID !== A) } }, tables2: { rows: left }, file: 'pkg', code: keep ? ['"preserveDeletes": true'] : [],
      cap: keep ? 'The incident is gone; its change record stays in <code>sap.changelog.Changes</code>.' : 'The incident and its change logs are gone. The other incident keeps its record.',
      simple: keep ? 'The incident is gone, but its history stays.' : 'The incident and its history are gone.' });
    return { steps: S, outcome: keep ? 'Done: change logs kept' : 'Done: change logs deleted', scene: 'delete' };
  }
  const body = parseJson(v.body, 'The request body');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new LabError('The body must be one JSON object, like { "status_code": "I" }.');
  const keys = Object.keys(body);
  if (!keys.length) throw new LabError('Put at least one element to change in the body, like { "status_code": "I" }.');
  const extra = keys.filter((x) => !(x in FIELDS));
  if (extra.length) throw new LabError(`This example only changes title, status_code, customer_ID and urgency_code, not ${extra.join(', ')}.`);
  const set = {};
  for (const x of keys) {
    let val = body[x];
    if (typeof val !== 'string') throw new LabError(`Give ${x} as a string, like "I".`);
    if (x === 'status_code' && !STATUS.includes(val)) throw new LabError(`Use one of the sample status codes ${STATUS.join(', ')}.`);
    if (x === 'urgency_code' && !URGENCY.includes(val)) throw new LabError(`Use one of the sample urgency codes ${URGENCY.join(', ')}.`);
    if (x === 'customer_ID') {
      const id = Object.keys(CUSTOMERS).find((c) => c === val || c.replace('…', '') === val);
      if (!id) throw new LabError('Use one of the two sample customers: "1004" (Sunny Sunshine) or "1001" (Daniel Watts).');
      val = id;
    }
    if (x === 'title' && !val.trim()) throw new LabError('Give the title some text.');
    if (INC[0][x] === val) throw new LabError(`${x} is already ${JSON.stringify(val.replace('…', ''))}. Setting the same value isn't modelled: pick a different one.`);
    set[x] = val;
  }
  const after = inc(set);
  const cells = keys;
  const old = Object.fromEntries(keys.map((x) => [x, INC[0][x]]));
  const show = (x) => (x === 'title' ? `'${set[x]}'` : `'${set[x]}'`);
  const bodyLines = keys.map((x) => [x, show(x)]);
  const els = keys.map((x) => FIELDS[x]);
  const trackedEls = els.filter((el) => tracked(v, el));
  const log = v.disableUpdate ? [] : keys.filter((x) => tracked(v, FIELDS[x])).map((x, i) => ch(`n${i + 1}`, FIELDS[x], INC[0][x], set[x], x === 'customer_ID' && v.annCustomer === 'label' ? CUSTOMERS[set[x]] : '', A, 'alice'));
  const needles = trackedEls.map((el) => annNeedle(el, v));
  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'PATCH', pill: 'PATCH', lines: [`PATCH Incidents(${A})`, ...bodyLines] }, tables: { db: { rows: INC } }, tables2: { rows: [], ...E }, file: 'ann', code: needles,
    cap: `The user changes ${els.map((e) => `<code>${e}</code>`).join(' and ')}. ${trackedEls.length ? `Annotated with <code>@changelog</code>: ${trackedEls.map((e) => `<code>${e}</code>`).join(', ')}.` : 'None of them is annotated with <code>@changelog</code>.'}`,
    simple: `The user changes ${els.join(' and ')}. ${trackedEls.length ? `Tracked: ${trackedEls.join(', ')}.` : 'None of it is on the list of things to track.'}` });
  S.push({ at: 'on', token: { title: 'UPDATE', meta: 'query', pill: 'UPDATE', lines: ['UPDATE(Incidents)', `  .where({ ID: '${A}' })`, ...bodyLines.map(([a, b]) => `  .set ${a} = ${b}`)] }, tables: { db: { rows: INC } }, tables2: { rows: [], ...E }, file: 'ann', code: [],
    cap: 'The generic handler of <code>ProcessorService</code> turns the request into an UPDATE. Changes are tracked on the database layer, not here.', simple: 'The service turns the request into a change for the database, like always.' });
  S.push({ at: 'db', token: { title: 'SQL', meta: 'UPDATE', pill: 'UPDATE', lines: ['UPDATE', '  sap_capire_incidents_Incidents', `SET ${cells.join(', ')}`, `WHERE ID = '${A}'`] }, tables: { db: { rows: after, cells: { [A]: cells }, old: { [A]: old } } }, tables2: { rows: [], ...E }, file: 'ann', code: needles,
    cap: 'The database changes the row.', simple: 'The incident\'s row in the table changes.' });
  if (v.disableUpdate && trackedEls.length) {
    S.push({ at: 'db', token: { title: 'not tracked', meta: 'updates off', pill: 'trigger', lines: ['disableUpdateTracking', 'no change record'] }, tables: { db: { rows: after, cells: { [A]: cells } } }, tables2: { rows: [], empty: 'Still no change records' }, file: 'pkg', code: ['"disableUpdateTracking": true'],
      cap: 'With <code>disableUpdateTracking</code>, updates are a type of change you chose not to track, so no change record is written, although the elements are annotated.',
      simple: 'Tracking changes of this kind is switched off, so nothing is written in the change log.' });
  } else if (!log.length) {
    S.push({ at: 'db', token: { title: 'not tracked', meta: 'no @changelog', pill: 'trigger', lines: [`${els.join(', ')}: no @changelog`, 'no change record'] }, tables: { db: { rows: after, cells: { [A]: cells } } }, tables2: { rows: [], empty: 'Still no change records' }, file: 'ann', code: ['annotate my.Incidents'],
      cap: 'Only what you annotate is change-tracked, so no row is written to <code>sap.changelog.Changes</code>.', simple: 'Nothing changed is on the tracking list, so nothing is written in the change log.' });
  } else {
    const assoc = log.some((r) => r.attribute === 'customer');
    S.push({ at: 'db', token: { title: 'trigger', meta: 'sap.changelog.Changes', pill: 'trigger', lines: log.flatMap((r) => [['attribute', `'${r.attribute}'`], ['from', `'${r.valueChangedFrom}'`], ['to', `'${r.valueChangedTo}'`], ...(r.valueChangedToLabel ? [['toLabel', `'${r.valueChangedToLabel}'`]] : [])]) },
      tables: { db: { rows: after, cells: { [A]: cells } } }, tables2: { rows: log, fresh: log.map((r) => r.ID) }, file: 'ann', code: needles,
      cap: `A database trigger writes ${log.length === 1 ? 'a row' : 'one row per changed tracked element'} into <code>sap.changelog.Changes</code>, in the same transaction.${assoc ? (v.annCustomer === 'label' ? ' <code>customer</code> is an association, so the values are keys; <code>[customer.name]</code> adds a human-readable label.' : ' <code>customer</code> is an association and has no identifier, so the record shows only the keys.') : ''}${trackedEls.length < els.length ? ' The elements without <code>@changelog</code> get no record.' : ''}`,
      simple: `The trigger writes ${log.length === 1 ? 'one line' : `${log.length} lines`} in the change log${assoc ? (v.annCustomer === 'label' ? ', with the customer\'s name as a label' : ', showing only customer keys, not names') : ''}.` });
  }
  S.push({ at: 'user:back', token: { title: 'HTTP response', meta: 'changed', pill: 'changed', lines: [`ID: '${A}'`, ...bodyLines.map(([a, b]) => `${a}: ${b}`)] }, tables: { db: { rows: after } }, tables2: log.length ? { rows: log } : { rows: [], ...E }, file: 'ann', code: needles,
    cap: log.length ? 'The user gets the changed incident back, and the change records show up in the Change History view.' : 'The incident changed, and the change log stayed empty.',
    simple: log.length ? 'The user gets the changed incident back, with the change in its history.' : 'The incident changed, but its history stays empty.' });
  const n = log.length;
  return { steps: S, outcome: n ? `Done: ${n} change record${n === 1 ? '' : 's'}` : 'Done: no change record', scene: 'status' };
}

const CT_DEFAULTS = { op: 'PATCH', body: '{ "status_code": "I" }', annCustomer: 'label', annTitle: true, annStatus: true, annUrgency: false, disableUpdate: false, preserveDeletes: false };
const CT_PRESETS = [
  { label: 'Change status', values: {}, expect: 'Done: 1 change record', note: '<code>status</code> carries <code>@changelog</code>, so one record is written.' },
  { label: 'Title and status', values: { body: '{ "title": "Inverter replaced", "status_code": "R" }' }, expect: 'Done: 2 change records', note: 'One record per changed tracked element.' },
  { label: 'Customer, with label', values: { body: '{ "customer_ID": "1001" }' }, expect: 'Done: 1 change record', note: '<code>[customer.name]</code> adds a readable label next to the keys.' },
  { label: 'Customer, no label', values: { body: '{ "customer_ID": "1001" }', annCustomer: 'plain' }, expect: 'Done: 1 change record', note: 'Associations can\'t be uniquely mapped, so plain <code>@changelog</code> shows the keys only.' },
  { label: 'Urgency, not annotated', values: { body: '{ "urgency_code": "L" }' }, expect: 'Done: no change record', note: 'Only what you annotate is tracked.' },
  { label: 'Annotate urgency too', values: { body: '{ "urgency_code": "L" }', annUrgency: true }, expect: 'Done: 1 change record', note: 'Now <code>urgency</code> carries <code>@changelog</code>.' },
  { label: 'Updates switched off', values: { body: '{ "title": "Inverter replaced" }', disableUpdate: true }, expect: 'Done: no change record', note: '<code>disableUpdateTracking</code> turns off tracking for that type of change.' },
  { label: 'Delete, keep logs', values: { op: 'DELETE', body: '', preserveDeletes: true }, expect: 'Done: change logs kept', note: 'By default the logs would be deleted with the record.' },
];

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
    setCode(code) { code.setCode('ann', ANN); code.setCode('pkg', PKG); },
    actors: ACTORS, second: SECOND, steps, simple: SIMPLE,
    lab: {
      summary: 'Change the request, the annotations and the options',
      intro: 'Write the PATCH body, choose which elements carry <code>@changelog</code> and which options are set, then run it. The change log table and the code follow what you set.',
      fields: [
        { id: 'op', label: 'Request', type: 'select', options: [['PATCH', 'PATCH Incidents(3b23…)'], ['DELETE', 'DELETE Incidents(3b23…)']] },
        { id: 'annCustomer', label: '<code>customer</code> annotation', type: 'select', options: [['label', '@changelog: [customer.name]'], ['plain', '@changelog'], ['off', 'none']] },
        { id: 'body', label: 'PATCH body (JSON)', type: 'json', rows: 3, wide: true, hint: 'title, status_code (N A I H R C), customer_ID ("1004" or "1001"), urgency_code (H M L)' },
        { id: 'annTitle', label: '<code>title @changelog</code>', type: 'toggle' },
        { id: 'annStatus', label: '<code>status @changelog</code>', type: 'toggle' },
        { id: 'annUrgency', label: '<code>urgency @changelog</code>', type: 'toggle' },
        { id: 'disableUpdate', label: '<code>disableUpdateTracking: true</code>', type: 'toggle' },
        { id: 'preserveDeletes', label: '<code>preserveDeletes: true</code>', type: 'toggle' },
      ],
      defaults: CT_DEFAULTS,
      presets: CT_PRESETS,
      run: simulateCT,
      challenges: [
        { id: 'ct-urgency', title: 'Track urgency',
          task: 'The user changes <code>urgency_code</code> to L, and no change record is written. Get exactly one record for it, without changing the request.',
          start: { body: '{ "urgency_code": "L" }' },
          outcome: 'Done: 1 change record',
          check: (v) => { try { const b = JSON.parse(v.body); return v.op === 'PATCH' && Object.keys(b).join() === 'urgency_code' && b.urgency_code === 'L' ? true : 'Keep the PATCH body as { "urgency_code": "L" }.'; } catch { return 'Keep the PATCH body as { "urgency_code": "L" }.'; } },
          hint: 'The plugin only tracks what you annotate.',
          solution: { annUrgency: true },
          done: 'The minimal annotation for change tracking is <code>@changelog</code> on an element. With <code>urgency @changelog</code>, the generated trigger writes a record when urgency changes.' },
        { id: 'ct-label', title: 'Show the customer by name',
          task: 'The customer changes, but the change record shows only keys. Make the record carry the customer\'s name as a label.',
          start: { body: '{ "customer_ID": "1001" }', annCustomer: 'plain' },
          outcome: 'Done: 1 change record',
          check: (v) => (v.annCustomer === 'label' ? true : 'The record still has no readable label for the customer.'),
          hint: 'Association values can\'t be uniquely mapped. Give <code>@changelog</code> a path to show instead.',
          solution: { annCustomer: 'label' },
          done: 'Values are human-readable by default, unless they can\'t be uniquely mapped, such as an <code>Association</code>. <code>customer @changelog: [customer.name]</code> adds the name as a label next to the keys.' },
        { id: 'ct-keep', title: 'Keep the history',
          task: 'The incident is deleted, and its change logs go with it. Keep them.',
          start: { op: 'DELETE', body: '' },
          outcome: 'Done: change logs kept',
          hint: 'There is an option under <code>cds.requires.change-tracking</code> for deleted data.',
          solution: { preserveDeletes: true },
          done: 'By default, deleting a record also deletes its change logs. <code>preserveDeletes: true</code> keeps them, and you then need your own data retention strategy for the change log table.' },
      ],
      labCode(code, r, v) { code.setCode('ann', annFor(v)); code.setCode('pkg', pkgFor(v)); },
    },
    quiz: [
      { q: 'The user changes <code>urgency</code>, which has no <code>@changelog</code>. What lands in <code>sap.changelog.Changes</code>?', options: ['A record for urgency', 'Nothing'], answer: 1,
        why: 'Only the entities and elements you annotate with <code>@changelog</code> are change-tracked.' },
      { q: 'Where does the plugin capture the changes, since version 2?', options: ['In an after handler of the service', 'In database triggers generated from the model'], answer: 1,
        why: 'The README that capire links to: changes are tracked on the database layer via triggers generated at build time, so any write to the tracked tables is captured.' },
      { q: '<code>customer @changelog;</code> without an identifier. What do the old and new values show?', options: ['The customer names', 'The keys (UUIDs)'], answer: 1,
        why: 'Values of an association can\'t be uniquely mapped, so they show up as keys. <code>@changelog: [customer.name]</code> adds a readable label.' },
      { q: 'An incident with change records is deleted, with default options. What happens to its records?', options: ['They are deleted too', 'They stay'], answer: 0,
        why: 'By default, deleting a record also deletes its change logs. Set <code>preserveDeletes: true</code> to keep them, with your own data retention strategy.' },
    ],
    quizHref: CT_HREF,
  });
}
