// Scene: SAP Build Process Automation with @cap-js/process. A request on an annotated entity
// starts a process in SAP Build Process Automation with a context built from the entity, or
// cancels, suspends or resumes the processes with the entity's business key. Model: capire's
// April 2026 release notes (first beta of @cap-js/process) and the plugin's README (Annotations,
// Input Mapping, Programmatic Approach). capire's plugin menu lists Process Automation; the
// section itself is not on the plugins page yet.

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


const REL = 'https://cap.cloud.sap/docs/releases/2026/apr26';
const RM = 'https://github.com/cap-js/process#readme';
const DEFID = 'eu12.myorg.myproject.orderProcess';

const INPUTS = {
  none: '',
  pick: `,
    inputs: [
        $self.ID,
        $self.status
    ]`,
  alias: `,
    inputs: [
        $self.ID,
        { path: $self.total, as: 'OrderAmount' }
    ]`,
  deep: `,
    inputs: [
        $self,
        $self.items
    ]`,
};

function model(o) {
  const ann = o.op === 'start'
    ? `@bpm.process.start: {
    id: '${DEFID}',
    on: '${o.on}'${o.cond === 'approved' ? `,
    if: (status = 'approved')` : ''}${INPUTS[o.inputs]}
}`
    : `@bpm.process.${o.op}: {
    on: '${o.on}'${o.cond === 'approved' ? `,
    if: (status = 'approved')` : ''}
}`;
  const bk = o.bk === 'none' ? '' : `\n@bpm.process.businessKey: (${o.bk === 'long' ? "note || '-' || ID" : 'ID'})`;
  return `${ann}${bk}
entity Orders {
    key ID       : UUID;
        status   : String(20);
        total    : Decimal(15, 2);
        items    : Composition of many OrderItems on items.parent = $self;
};`;
}

const PROG = `const processService = await cds.connect.to('ProcessService');

// Start a process
await processService.emit('start', {
  definitionId: 'eu12.myorg.myproject.myProcess',
  context: { orderId: '12345', amount: 100.0 },
});

// Cancel all running instances for a business key
await processService.emit('cancel', {
  businessKey: 'order-12345',
  cascade: false,
});`;

const ORDER = { ID: 'o-17', status: 'approved', total: 120 };

const ACTORS = [
  { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends', inCaption: 'Gets the response', grow: 1, min: 170,
    info: { what: 'Someone creating, changing or deleting an order in your app. The request itself is an ordinary CRUD request.', like: 'A clerk filling in an order form.' } },
  { id: 'srv', kind: 'service', title: 'OrderService', sub: 'with @cap-js/process', grow: 2.3,
    info: { what: 'Your service. The <code>@bpm.process.*</code> annotations on its entity tell the plugin which process operation to trigger on which event.',
      like: 'An office that passes certain forms on to the workflow team.',
      capire: 'The Node.js plugin @cap-js/process is released as a first beta release. It can be used to interact with SAP Build Process Automation.', href: REL },
    stations: [
      { id: 'crud', title: 'Orders', code: 'CRUD events', does: 'Handles the request as usual',
        info: { what: 'The generic CRUD handling of your service. The process operation is triggered on the event named in the annotation\'s <code>on</code>: a CRUD operation or a custom bound action.', like: 'Filing the form.' } },
      { id: 'ann', title: 'annotation', code: '@bpm.process…', does: 'Decides and builds the context',
        info: { what: 'Checks <code>on</code> and the optional <code>if</code> expression. For <code>start</code>, it builds the process context from <code>inputs</code>; for <code>cancel</code>, <code>suspend</code> and <code>resume</code>, it evaluates <code>@bpm.process.businessKey</code>, which is required.',
          like: 'Deciding whether the form needs the workflow team, and copying the right fields onto their sheet.', href: REL } },
      { id: 'ps', title: 'ProcessService', code: 'start | cancel | …', does: 'Talks to SAP Build Process Automation',
        info: { what: 'The plugin\'s service for SAP Build Process Automation. You bind it to an instance with <code>cds bind ProcessService</code>; process definitions are looked up in the <code>Public</code> environment by default.',
          like: 'The messenger to the workflow team.', code: 'cds bind ProcessService -2 <service-instance>', href: REL } },
    ] },
  { id: 'db', kind: 'db', title: 'SAP Build Process Automation', sub: 'bound instance', icon: 'flow', grow: 1.6, min: 250, inCaption: 'Operation', outCaption: 'Done',
    info: { what: 'Where processes run. The plugin manages the lifecycle of processes and retrieves information on running and finished processes.',
      like: 'The workflow team\'s board of jobs in progress.',
      capire: 'It can be used to manage the lifecycle of processes and to retrieve information on running and finished processes.', href: REL },
    table: { name: 'process instances', key: 'businessKey', columns: ['businessKey', 'definition', 'status'], rows: [], empty: 'No instances',
      info: { what: 'Process instances with their business key and status. Status values: RUNNING, SUSPENDED, CANCELLED, ERRONEOUS, COMPLETED.', like: 'Cards on the workflow board.' } } },
];

function context(o) {
  if (o.inputs === 'pick') return { ID: ORDER.ID, status: o.status, businesskey: '…' };
  if (o.inputs === 'alias') return { ID: ORDER.ID, OrderAmount: ORDER.total, businesskey: '…' };
  if (o.inputs === 'deep') return { ID: ORDER.ID, status: o.status, total: ORDER.total, businesskey: '…', items: '[{ ID, title, quantity, parent_ID }, …]' };
  return { ID: ORDER.ID, status: o.status, total: ORDER.total, businesskey: '…' };
}

function simulate(o) {
  const files = { model: model(o) };
  const steps = [];
  const bkVal = o.bk === 'long' ? `${'x'.repeat(40)}… (${300} chars)` : ORDER.ID;
  const existing = o.existing === 'none' ? [] : [{ businessKey: ORDER.ID, definition: 'orderProcess', status: o.existing }];
  const T = (rows = existing, x = {}) => ({ tables: { db: { rows, ...x } } });
  const g = { user: { title: `${o.event} Orders` } };
  steps.push({ at: 'user', token: { title: o.event, meta: 'Orders', pill: o.event, lines: [`${o.event} /odata/v4/order/Orders`, o.event === 'DELETE' ? `ID: ${ORDER.ID}` : `{ ID: '${ORDER.ID}', status: '${o.status}' }`] }, ...T(), file: 'model', code: ['entity Orders'],
    cap: `A user sends ${o.event} for order ${ORDER.ID}${o.event === 'DELETE' ? '' : ` with status <code>${esc(o.status)}</code>`}.`, simple: o.event === 'CREATE' ? 'Someone places an order.' : o.event === 'UPDATE' ? 'Someone changes an order.' : 'Someone deletes an order.' });
  steps.push({ at: 'crud', token: { title: 'req', meta: 'cds.Request', pill: o.event, lines: [['event', `'${o.event}'`], ['target', 'Orders']] }, ghosts: g, notes: { crud: 'Handled' }, ...T(), file: 'model', code: ['entity Orders'],
    cap: 'The service handles the request as usual. The annotation runs on the event it names.', simple: 'The order is saved as usual.' });
  const noteAnn = (n) => ({ crud: 'Handled', ann: n });
  if (o.event !== o.on) {
    steps.push({ at: 'ann', token: { title: `@bpm.process.${o.op}`, meta: 'on', pill: 'not this event', lines: [`on: '${o.on}'`, `event: '${o.event}'`], em: [0] }, ghosts: g, notes: noteAnn('Not this event'), ...T(), file: 'model', code: [`on: '${o.on}'`],
      cap: `The annotation is for <code>${o.on}</code>, not <code>${o.event}</code>, so nothing is triggered.`, simple: 'This kind of change doesn\'t concern the workflow team.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['order saved', 'no process operation'] }, ghosts: g, ...T(), file: 'model', code: [],
      cap: 'The request completes; the process instances are unchanged.', simple: 'Done, and no workflow job changes.' });
    return { steps, outcome: 'Not triggered', files };
  }
  if (o.cond === 'approved' && o.event === 'DELETE') throw new LabError('The README doesn\'t say which entity state the if expression is checked against for DELETE, so this lab doesn\'t model if together with DELETE.');
  if (o.cond === 'approved' && o.status !== 'approved') {
    steps.push({ at: 'ann', token: { title: 'if', meta: 'false', pill: 'if: false', lines: ["if: (status = 'approved')", `status: '${o.status}'`], em: [1] }, ghosts: g, notes: noteAnn('if is false'), ...T(), file: 'model', code: ["if: (status = 'approved')"],
      cap: 'The <code>if</code> expression evaluates to false, so the operation is not triggered.', simple: 'The order isn\'t approved yet, so nothing goes to the workflow team.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['order saved', 'if was false'] }, ghosts: g, ...T(), file: 'model', code: [],
      cap: 'The request completes without a process operation.', simple: 'Done, and nothing else happens.' });
    return { steps, outcome: 'Skipped: if is false', files };
  }
  if (o.op === 'start') {
    if (o.bk === 'long') {
      steps.push({ at: 'ann', token: { title: 'businessKey', meta: '> 255 chars', pill: 'too long', lines: ["businessKey: (note || '-' || ID)", 'length > 255'], em: [1] }, ghosts: g, notes: noteAnn('Key too long'), ...T(), file: 'model', code: ['@bpm.process.businessKey'],
        cap: 'The business key is evaluated at process start. It exceeds SAP Build Process Automation\'s limit of 255 characters, so the request is rejected: the process start would fail.', simple: 'The job label is too long for the workflow board.' });
      steps.push({ at: 'user:back', token: { title: 'error', meta: 'rejected', pill: 'rejected', lines: ['Rejected: business key too long'], em: [0] }, ghosts: g, ...T(), file: 'model', code: ['@bpm.process.businessKey'],
        cap: 'The whole request is rejected.', simple: 'The order is turned away.' });
      return { steps, outcome: 'Rejected: business key too long', files };
    }
    const ctx = context(o);
    const ctxLines = Object.entries(ctx).map(([k, v]) => [k, typeof v === 'string' && !v.startsWith('[') ? `'${v}'` : String(v)]);
    steps.push({ at: 'ann', token: { title: 'context', meta: o.inputs === 'none' ? 'default' : 'inputs', pill: 'context', lines: ctxLines }, ghosts: g, notes: noteAnn('Context built'), ...T(), file: 'model', code: [o.inputs === 'none' ? '@bpm.process.start' : o.inputs === 'alias' ? "as: 'OrderAmount'" : o.inputs === 'deep' ? '$self.items' : '$self.status'],
      cap: { none: 'Without <code>inputs</code>, all direct attributes are passed as process context; compositions like <code>items</code> are not expanded.', pick: '<code>$self.ID</code> and <code>$self.status</code> pick just those fields; <code>total</code> is not included.', alias: 'Field aliasing: <code>total</code> is passed as <code>OrderAmount</code>.', deep: '<code>$self</code> takes all scalar fields, and <code>$self.items</code> adds the composition with all its scalar fields.' }[o.inputs],
      simple: 'The order details are copied onto the workflow sheet.' });
    steps.push({ at: 'ps', token: { title: 'start', meta: DEFID, pill: 'start', lines: [['id', DEFID], ['context', `{ ${Object.keys(ctx).join(', ')} }`]] }, ghosts: g, notes: { crud: 'Handled', ann: 'Context built', ps: 'Starting' }, ...T(), file: 'model', code: [`id: '${DEFID}'`],
      cap: 'The plugin starts the deployed process with the definition ID from <code>@bpm.process.start.id</code>.', simple: 'The messenger asks the workflow team to start a job.' });
    const rows = [...existing, { businessKey: o.bk === 'none' ? '(none)' : ORDER.ID, definition: 'orderProcess', status: 'RUNNING' }];
    steps.push({ at: 'db', token: { title: 'instance', meta: 'RUNNING', pill: 'RUNNING', lines: [`definition: orderProcess`, `businessKey: ${o.bk === 'none' ? '(not annotated)' : ORDER.ID}`, 'status: RUNNING'], em: [2] }, ghosts: g, active: ['ps'], ...T(rows, { fresh: [rows[rows.length - 1].businessKey] }), file: 'model', code: [`id: '${DEFID}'`],
      cap: 'A process instance runs in SAP Build Process Automation.', simple: 'A new job card appears on the workflow board.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['order saved', 'process started'] }, ghosts: g, ...T(rows), file: 'model', code: [],
      cap: 'The request completes. Later operations find this process by its business key.', simple: 'The order is saved and the job is running.' });
    return { steps, outcome: 'Started: RUNNING', files };
  }
  // cancel, suspend, resume
  if (o.bk === 'none') {
    steps.push({ at: 'ann', token: { title: 'businessKey', meta: 'missing', pill: 'no key', lines: [`@bpm.process.${o.op}`, 'no @bpm.process.businessKey'], em: [1] }, ghosts: g, notes: noteAnn('No business key'), ...T(), file: 'model', code: [`@bpm.process.${o.op}`],
      cap: `For ${o.op}, a business key expression annotated with <code>@bpm.process.businessKey</code> is required. If none is annotated, the request is rejected.`, simple: 'Without a job label, the team can\'t find the job.' });
    steps.push({ at: 'user:back', token: { title: 'error', meta: 'rejected', pill: 'rejected', lines: ['Rejected: no business key'], em: [0] }, ghosts: g, ...T(), file: 'model', code: [`@bpm.process.${o.op}`],
      cap: 'The request is rejected.', simple: 'The change is turned away.' });
    return { steps, outcome: 'Rejected: no business key', files };
  }
  if (o.bk === 'long') throw new LabError('A business key over 255 characters is modelled for start only, where the README says the request is rejected. For cancel, suspend and resume, use the key (ID).');
  const from = { cancel: ['RUNNING', 'SUSPENDED'], suspend: ['RUNNING'], resume: ['SUSPENDED'] }[o.op];
  const to = { cancel: 'CANCELLED', suspend: 'SUSPENDED', resume: 'RUNNING' }[o.op];
  const hit = existing.filter((r) => from.includes(r.status));
  steps.push({ at: 'ann', token: { title: 'businessKey', meta: ORDER.ID, pill: o.op, lines: ['@bpm.process.businessKey: (ID)', `→ '${ORDER.ID}'`] }, ghosts: g, notes: noteAnn('Key evaluated'), ...T(), file: 'model', code: ['@bpm.process.businessKey'],
    cap: `The business key expression is evaluated: <code>${ORDER.ID}</code>. ${o.op[0].toUpperCase() + o.op.slice(1)} applies to the ${from.join(' or ').toLowerCase()} instances with this key.`, simple: 'The job label is read from the order.' });
  steps.push({ at: 'ps', token: { title: o.op, meta: 'by business key', pill: o.op, lines: [['businessKey', `'${ORDER.ID}'`], ['cascade', 'false']] }, ghosts: g, notes: { crud: 'Handled', ann: 'Key evaluated', ps: o.op }, ...T(), file: 'model', code: [`@bpm.process.${o.op}`],
    cap: '<code>cascade</code> defaults to false; with true, child process instances are affected too.', simple: `The messenger asks the team to ${o.op} the job.` });
  if (!hit.length) {
    steps.push({ at: 'db', token: { title: 'instances', meta: 'none matching', pill: 'none', lines: [`no ${from.join('/')} instance`, `with key ${ORDER.ID}`] }, ghosts: g, active: ['ps'], ...T(), file: 'model', code: [],
      cap: `No ${from.join(' or ').toLowerCase()} instance has this business key, so nothing changes.`, simple: 'There is no matching job on the board.' });
    steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: ['no instance changed'] }, ghosts: g, ...T(), file: 'model', code: [],
      cap: 'The request completes.', simple: 'Done; the board is unchanged.' });
    return { steps, outcome: 'No matching instance', files };
  }
  const rows = existing.map((r) => (from.includes(r.status) ? { ...r, status: to } : r));
  steps.push({ at: 'db', token: { title: 'instance', meta: to, pill: to, lines: [`${ORDER.ID}: ${existing[0].status} → ${to}`], em: [0] }, ghosts: g, active: ['ps'], tables: { db: { rows, cells: { [ORDER.ID]: ['status'] }, old: { [ORDER.ID]: { status: existing[0].status } } } }, file: 'model', code: [`@bpm.process.${o.op}`],
    cap: `The instance with business key ${ORDER.ID} goes from ${existing[0].status} to ${to}.`, simple: `The job card now says ${to.toLowerCase()}.` });
  steps.push({ at: 'user:back', token: { title: 'response', meta: o.event, pill: 'done', lines: [`process ${to.toLowerCase()}`] }, ghosts: g, tables: { db: { rows } }, file: 'model', code: [],
    cap: 'The request completes.', simple: 'Done.' });
  return { steps, outcome: { cancel: 'Cancelled', suspend: 'Suspended', resume: 'Resumed' }[o.op], files };
}

const DEF = { event: 'CREATE', op: 'start', on: 'CREATE', cond: 'none', status: 'approved', inputs: 'none', bk: 'id', existing: 'none' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  start: run({}),
  skip: run({ event: 'UPDATE', on: 'UPDATE', cond: 'approved', status: 'open', existing: 'none' }),
  cancel: run({ event: 'DELETE', op: 'cancel', on: 'DELETE', existing: 'RUNNING' }),
  nokey: run({ event: 'UPDATE', op: 'suspend', on: 'UPDATE', bk: 'none', existing: 'RUNNING' }),
};

export function mountProcessAutomation(stage) {
  return mountScene(stage, 'pa', {
    actors: ACTORS,
    label: 'An order starts or changes a process',
    files: [{ id: 'model', label: 'srv/order-service.cds', lang: 'cds', code: model(DEF) }, { id: 'prog', label: 'programmatic', lang: 'js', code: PROG }],
    codeLabel: 'Annotations and programmatic API',
    scenarios: SCEN,
    lab: {
      summary: 'Annotate, send a request, watch the process status',
      intro: 'Set the annotation on Orders and the request, then run it. Order <code>o-17</code> may already have a process instance.',
      fields: [
        { id: 'op', label: 'Annotation', type: 'select', options: [['start', '@bpm.process.start'], ['cancel', '@bpm.process.cancel'], ['suspend', '@bpm.process.suspend'], ['resume', '@bpm.process.resume']] },
        { id: 'on', label: 'Its on', type: 'select', options: ['CREATE', 'UPDATE', 'DELETE'] },
        { id: 'cond', label: 'Its if', type: 'select', options: [['none', 'none'], ['approved', "(status = 'approved')"]] },
        { id: 'inputs', label: 'Its inputs (start only)', type: 'select', options: [['none', 'none (default)'], ['pick', '$self.ID, $self.status'], ['alias', "$self.ID, total as 'OrderAmount'"], ['deep', '$self, $self.items']] },
        { id: 'bk', label: '@bpm.process.businessKey', type: 'select', options: [['id', '(ID)'], ['long', 'an expression over 255 characters'], ['none', 'not annotated']] },
        { id: 'event', label: 'Request', type: 'select', options: ['CREATE', 'UPDATE', 'DELETE'] },
        { id: 'status', label: 'Order status sent', type: 'select', options: ['approved', 'open'] },
        { id: 'existing', label: 'Existing instance for o-17', type: 'select', options: [['none', 'none'], ['RUNNING', 'RUNNING'], ['SUSPENDED', 'SUSPENDED']] },
      ],
      defaults: DEF,
      presets: [
        { label: 'Start on CREATE', values: {}, expect: 'Started: RUNNING', note: 'All direct attributes as context.' },
        { label: 'With aliased input', values: { inputs: 'alias' }, expect: 'Started: RUNNING' },
        { label: 'if is false', values: { event: 'UPDATE', on: 'UPDATE', cond: 'approved', status: 'open' }, expect: 'Skipped: if is false' },
        { label: 'Wrong event', values: { event: 'UPDATE' }, expect: 'Not triggered' },
        { label: 'Key too long', values: { bk: 'long' }, expect: 'Rejected: business key too long' },
        { label: 'Cancel on DELETE', values: { event: 'DELETE', op: 'cancel', on: 'DELETE', existing: 'RUNNING' }, expect: 'Cancelled' },
        { label: 'Suspend without key', values: { event: 'UPDATE', op: 'suspend', on: 'UPDATE', bk: 'none', existing: 'RUNNING' }, expect: 'Rejected: no business key' },
        { label: 'Resume a suspended one', values: { event: 'UPDATE', op: 'resume', on: 'UPDATE', existing: 'SUSPENDED' }, expect: 'Resumed' },
        { label: 'Resume a running one', values: { event: 'UPDATE', op: 'resume', on: 'UPDATE', existing: 'RUNNING' }, expect: 'No matching instance', note: 'Resume affects suspended instances only.' },
      ],
      challenges: [
        { id: 'pa-approved', title: 'Start only approved orders',
          task: 'Start the process on UPDATE, but only when the order is approved. Then send an approved order.',
          start: { event: 'UPDATE', on: 'UPDATE' }, outcome: 'Started: RUNNING',
          check: (v) => (v.cond === 'approved' ? true : "Add the if condition (status = 'approved')."),
          hint: 'Use the .if annotation.', solution: { event: 'UPDATE', on: 'UPDATE', cond: 'approved', status: 'approved' },
          done: 'The .if annotation ensures the operation is only triggered when the expression evaluates to true.' },
        { id: 'pa-pause', title: 'Pause the running process',
          task: 'Order o-17 has a RUNNING process. Suspend it with an UPDATE.',
          start: { event: 'UPDATE', op: 'suspend', on: 'UPDATE', bk: 'none', existing: 'RUNNING' }, outcome: 'Suspended',
          hint: 'Suspend needs a business key to find the process.', solution: { event: 'UPDATE', op: 'suspend', on: 'UPDATE', bk: 'id', existing: 'RUNNING' },
          done: 'For cancelling, resuming or suspending, a business key annotated with @bpm.process.businessKey is required.' },
        { id: 'pa-wake', title: 'Wake the paused process',
          task: 'Order o-17 has a SUSPENDED process. Change the annotation so that an UPDATE brings it back to RUNNING.',
          start: { event: 'UPDATE', op: 'suspend', on: 'UPDATE', existing: 'SUSPENDED' }, outcome: 'Resumed',
          hint: 'Suspend works on running instances only. Which operation works on suspended ones?', solution: { event: 'UPDATE', op: 'resume', on: 'UPDATE', existing: 'SUSPENDED' },
          done: 'Resume resumes all suspended instances matching the business key; suspend applies to running ones.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'Without an <code>inputs</code> array, what goes into the process context?', options: ['Nothing', 'All direct attributes; compositions are not expanded', 'All fields including compositions'], answer: 1,
        why: 'When inputs is not specified, all direct attributes of the entity are passed as process context. Associations and compositions are not expanded.' },
      { q: 'What does <code>@bpm.process.cancel</code> need on the entity?', options: ['A @bpm.process.businessKey expression', 'Nothing else'], answer: 0,
        why: 'For cancelling, resuming or suspending, a business key expression is required; without it, the request is rejected.' },
      { q: '<code>@bpm.process.resume</code> runs for business key o-17. Which instances are affected?', options: ['Suspended instances with that key', 'All instances with that key'], answer: 0,
        why: 'Resume resumes all suspended instances matching the business key; suspend works on running ones, and cancel on running or suspended ones.' },
    ],
    quizHref: REL,
  });
}
