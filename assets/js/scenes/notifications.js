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

// Scene: Notifications. A request creates an incident; your handler emits the event that is
// annotated with @notification; the plugin intercepts it, fills the template and hands it to the
// transactional outbox; after the response, the notification is printed to the console (development)
// or delivered to SAP Build Work Zone. Code from capire (plugins#notifications); options, notify()
// and local behaviour from the plugin's README, which capire links to.

const CDS = `@notification: {
  title        : 'New incident: {{title}}',
  publicTitle  : 'New Incident',
  subtitle     : 'Created by {{customer}}',
  groupedTitle : 'Incident Updates'
}
event IncidentCreated {
  title      : String;
  customer   : String;
  recipients : String;
}`;

const ENTITY = `service IncidentService {
    @notifications : [{
        type       : 'IncidentCreated',
        on         : ['CREATE'],
        recipients : $self.createdBy,
        parameters : {
            title    : $self.title,
            customer : $self.customer
        }
    }]
    entity Incidents as projection on my.Incidents;
}`;

const JS = `this.on('CREATE', 'Incidents', async req => {
  await this.emit('IncidentCreated', {
    title:      req.data.title,
    customer:   customer.info,
    recipients: [ ...supporters ],
  })
})`;

const NOTIFY = `const alert = await cds.connect.to("notifications")

await alert.notify({
  recipients: ["user@example.com"],
  title: "Book Order Received",
  description: 'Your order for "Wuthering Heights" is being processed.'
})`;

const PKG = {
  dev: `npm add @cap-js/notifications
cds watch`,
  prod: `"cds": {
  "requires": {
    "notifications": {
      "destination": "SAP_Notifications"
    }
  }
}`,
  disabled: `"cds": {
  "requires": {
    "notifications": {
      "enabled": false
    }
  }
}`,
};

const TITLE = 'Inverter not functional', CUST = 'Sunny Sunshine', REC = 'supporter@example.com';

function actors(k) {
  const start = k === 'notify'
    ? { id: 'user', kind: 'app', title: 'Your code', sub: 'srv/service.js', outCaption: 'Calls notify()', inCaption: 'Resolves', grow: 0.9, min: 170 }
    : { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Creates an incident', inCaption: 'Gets the response', grow: 0.9, min: 170 };
  const end = k === 'prod'
    ? { id: 'db', kind: 'db', icon: 'bell', plain: true, noBack: true, title: 'SAP Build Work Zone', sub: 'destination SAP_Notifications', inCaption: 'Delivered', outCaption: '', grow: 1.7, min: 250,
      table: { name: 'Notifications', key: 'n', columns: ['recipient', 'title'], rows: [] } }
    : { id: 'db', kind: 'db', icon: 'terminal', plain: true, noBack: true, title: 'Console', sub: 'development', inCaption: 'Printed', outCaption: '', grow: 1.7, min: 250,
      table: { name: 'notifications printed', key: 'n', columns: ['recipient', 'title'], rows: [] } };
  return [start,
    { id: 'srv', kind: 'service', title: 'Your service', sub: 'with @cap-js/notifications', grow: 2.4, stations: [
      { id: 'on', title: 'on', code: k === 'notify' ? 'your code' : "'CREATE', Incidents" },
      { id: 'notif', title: '@notification', code: 'plugin handler' },
      { id: 'outbox', title: 'outbox', code: 'transactional' },
    ] },
    end];
}

function steps(k) {
  const S = [];
  const E = { db: { rows: [], empty: k === 'prod' ? 'Nothing delivered yet' : 'Nothing printed yet' } };
  const filled = { title: 'notification', meta: 'IncidentCreated', pill: 'IncidentCreated', lines: [['title', `'New incident: ${TITLE}'`], ['subtitle', `'Created by ${CUST}'`], ['recipients', `['${REC}']`]] };
  const done = (rows, empty) => ({ db: { rows, ...(empty ? { empty } : {}) } });

  if (k === 'notify') {
    S.push({ at: 'user', token: { title: 'notify()', meta: 'simple notification', pill: 'notify', lines: [['recipients', '["user@example.com"]'], ['title', '"Book Order Received"'], ['description', '"Your order for…"']] }, tables: E, file: 'notify', code: ['await alert.notify({'],
      cap: 'Your code connects to the <code>notifications</code> service and calls <code>notify()</code> directly. The simple API supports only <code>recipients</code>, <code>priority</code>, <code>title</code> and <code>description</code>.' });
    S.push({ at: 'outbox', token: { title: 'queued', meta: 'outbox', pill: 'queued', lines: ['notification queued', 'not sent yet'] }, dim: ['on', 'notif'], notes: { notif: 'No type needed' }, tables: E, file: 'notify', code: ['await alert.notify({'],
      cap: 'No predefined notification type is needed. By default the notification service uses an outbox: <code>notify()</code> resolves as soon as the message is queued, not when it has been sent.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'resolved', meta: 'await done', pill: 'resolved', lines: ['notify() resolved'] }, dim: ['on', 'notif'], tables: E, file: 'notify', code: ['await alert.notify({'],
      cap: 'Your <code>await</code> is done while the notification still waits in the outbox.' });
    S.push({ at: 'db', route: 'direct', token: { title: 'printed', meta: 'mocked', pill: 'console', lines: [['to', 'user@example.com'], ['title', 'Book Order Received']] }, dim: ['on', 'notif'],
      tables: { db: { rows: [{ n: 1, recipient: 'user@example.com', title: 'Book Order Received' }], fresh: [1] } }, file: 'notify', code: ['title: "Book Order Received"'],
      cap: 'During local development, notifications are mocked and printed to the console. No external service is required.' });
    return S;
  }

  const entity = k === 'entity';
  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'POST', pill: 'POST', lines: ['POST Incidents', ['title', `'${TITLE}'`], ['customer', `'${CUST}'`]] }, tables: E,
    file: entity ? 'entity' : 'cds', code: entity ? ["on         : ['CREATE']"] : ['event IncidentCreated'],
    cap: entity ? 'This time there is no handler code: the entity <code>Incidents</code> carries a declarative <code>@notifications</code> annotation that fires on <code>CREATE</code>.'
      : 'A user creates an incident. The event <code>IncidentCreated</code> is annotated with <code>@notification</code>, which defines its notification type.' });
  S.push({ at: 'on', token: entity ? { title: 'CREATE', meta: 'Incidents', pill: 'CREATE', lines: ['generic handler', 'creates the incident'] }
    : { title: 'emit', meta: 'IncidentCreated', pill: 'emit', lines: ["this.emit('IncidentCreated',", ['title', `'${TITLE}'`], ['customer', `'${CUST}'`], ['recipients', `['${REC}']`]] },
  tables: E, file: entity ? 'entity' : 'js', code: entity ? ['entity Incidents as projection'] : ["await this.emit('IncidentCreated'", 'title:      req.data.title'],
  cap: entity ? 'The incident is created as usual.' : 'Your <code>on</code> handler for <code>CREATE</code> emits <code>IncidentCreated</code> with the data the template needs and the recipients.' });

  if (k === 'disabled') {
    S.push({ at: 'notif', token: { title: 'emit', meta: 'not intercepted', pill: 'emit', lines: ['no plugin hooks', 'no type registration'] }, notes: { notif: 'Disabled' }, dim: ['notif', 'outbox'], tables: E, file: 'pkg', code: ['"enabled": false'],
      cap: 'With <code>enabled: false</code>, the plugin registers no hooks: no automatic interception of <code>this.emit()</code>, no notification type registration, and no build task.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: '201', pill: '201', lines: ['Created'] }, dim: ['notif', 'outbox'], tables: { db: { rows: [], empty: 'Nothing printed' } }, file: 'pkg', code: ['"enabled": false'],
      cap: 'The incident is created and nobody is notified. Direct calls to <code>cds.connect.to(\'notifications\').notify()</code> are not affected by this flag.' });
    return S;
  }

  S.push({ at: 'notif', token: filled, notes: { notif: 'Intercepted' }, tables: E, file: entity ? 'entity' : 'cds', code: entity ? ['recipients : $self.createdBy', 'title    : $self.title'] : ["title        : 'New incident: {{title}}'", "subtitle     : 'Created by {{customer}}'"],
    cap: entity ? 'The plugin fires the notification type <code>IncidentCreated</code>. <code>recipients</code> and <code>parameters</code> map entity fields into the template.'
      : 'The plugin intercepts the annotated event and forwards it automatically. The Mustache placeholders <code>{{title}}</code> and <code>{{customer}}</code> are filled from the event data.' });
  S.push({ at: 'outbox', token: { ...filled, title: 'queued', meta: 'outbox', pill: 'queued' }, tables: E, file: 'pkg', code: [],
    cap: 'The notification goes through the transactional outbox, for scalability and resilience. It is sent once the transaction has committed.' });
  S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: '201', pill: '201', lines: ['Created', ['title', `'${TITLE}'`]] }, tables: E, file: entity ? 'entity' : 'js', code: [],
    cap: 'The user gets the created incident back. The notification is still on its way.' });
  const row = { n: 1, recipient: entity ? 'alice' : REC, title: `New incident: ${TITLE}` };
  if (k === 'prod') {
    S.push({ at: 'db', route: 'direct', token: { title: 'delivered', meta: 'Work Zone', pill: 'delivered', lines: [['title', `'New incident: ${TITLE}'`], ['subtitle', `'Created by ${CUST}'`]] },
      tables: { db: { rows: [row], fresh: [1] } }, file: 'pkg', code: ['"destination": "SAP_Notifications"'],
      cap: 'In hybrid and production environments, the plugin connects through the destination <code>SAP_Notifications</code>. Notification types are registered on startup, and the notification appears under the Fiori notifications icon in SAP Build Work Zone.' });
  } else {
    S.push({ at: 'db', route: 'direct', token: { title: 'printed', meta: 'console', pill: 'console', lines: [['to', row.recipient], ['title', row.title]] },
      tables: { db: { rows: [row], fresh: [1] } }, file: entity ? 'entity' : 'pkg', code: entity ? ["type       : 'IncidentCreated'"] : ['cds watch'],
      cap: entity ? `During local development, the notification is printed to the console. <code>$self.createdBy</code> is the user who created the incident, here <code>alice</code>.`
        : 'During local development, notifications are printed to the console: no BTP connection required.' });
  }
  return S;
}

export function mountNotifications(stage) {
  mountScene(stage, {
    flow: '#nt-flow', code: '#nt-code', choices: '#nt-choices', initial: 'dev',
    label: 'An event travelling through the notifications plugin to the console or SAP Build Work Zone', name: 'Notifications',
    codeLabel: 'Notification type, handler and configuration',
    files: [
      { id: 'cds', label: '@notification event', lang: 'cds', code: CDS },
      { id: 'js', label: 'handler (Node.js)', lang: 'js', code: JS },
      { id: 'entity', label: '@notifications', lang: 'cds', code: ENTITY },
      { id: 'notify', label: 'notify()', lang: 'js', code: NOTIFY },
      { id: 'pkg', label: 'terminal', lang: 'text', code: PKG.dev },
    ],
    setCode(code, k) {
      code.setCode('pkg', PKG[k] || PKG.dev);
      const tab = document.querySelector('#nt-code [role="tab"]:last-of-type');
      if (tab) tab.textContent = PKG[k] && k !== 'dev' ? 'package.json' : 'terminal';
    },
    actors, steps,
  });
}
