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

const NT_HREF = 'https://cap.cloud.sap/docs/plugins/#notifications';
function actors(k) {
  const start = k === 'notify'
    ? { id: 'user', kind: 'app', title: 'Your code', sub: 'srv/service.js', outCaption: 'Calls notify()', inCaption: 'Resolves', grow: 0.9, min: 170,
      info: { what: 'Your own service code. It connects to the <code>notifications</code> service and calls <code>notify()</code> directly, without a predefined notification type.',
        like: 'Writing a quick note by hand instead of using a printed form.', code: NOTIFY, href: NT_HREF } }
    : { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Creates an incident', inCaption: 'Gets the response', grow: 0.9, min: 170,
      info: { what: 'Someone who creates an incident in a browser. Creating it is what makes the app send a notification to the supporters.',
        like: 'A customer who reports a broken heater at the front desk. The desk then tells the repair team.' } };
  const end = k === 'prod'
    ? { id: 'db', kind: 'db', icon: 'bell', plain: true, noBack: true, title: 'SAP Build Work Zone', sub: 'destination SAP_Notifications', inCaption: 'Delivered', outCaption: '', grow: 1.7, min: 250,
      info: { what: 'Where notifications appear in production: under the notifications bell in SAP Build Work Zone. The plugin reaches it through the destination <code>SAP_Notifications</code>.',
        like: 'The bell on a phone: a little badge shows up and you tap it to read the message.',
        capire: 'The Notifications plugin provides support for sending emails and publishing business notifications in SAP Build Work Zone.', href: NT_HREF },
      table: { name: 'Notifications', key: 'n', columns: ['recipient', 'title'], rows: [],
        info: { what: 'The notifications that have arrived, one row per notification, with who gets it and its title.', like: 'The list you see when you tap the bell.' } } }
    : { id: 'db', kind: 'db', icon: 'terminal', plain: true, noBack: true, title: 'Console', sub: 'development', inCaption: 'Printed', outCaption: '', grow: 1.7, min: 250,
      info: { what: 'The terminal where your app runs. During local development, notifications are mocked and printed here, so you need no cloud service.',
        like: 'A practice run: instead of mailing the letter, you read it out loud to check it.', capire: 'Console logging in development — no external service needed', href: NT_HREF },
      table: { name: 'notifications printed', key: 'n', columns: ['recipient', 'title'], rows: [],
        info: { what: 'What got printed to the console: who would get the notification, and its title.', like: 'The lines you read out loud.' } } };
  return [start,
    { id: 'srv', kind: 'service', title: 'Your service', sub: 'with @cap-js/notifications', grow: 2.4,
      info: { what: 'Your CAP service with the notifications plugin added. The plugin watches for events annotated with <code>@notification</code> and turns them into notifications.',
        like: 'An office with a mailroom inside: you drop a letter in the tray, the mailroom does the rest.',
        capire: 'Define notification types declaratively via <code>@notification</code> CDS annotations or JSON config — the plugin intercepts annotated events and forwards them automatically', href: NT_HREF },
      stations: [
        { id: 'on', title: 'on', code: k === 'notify' ? 'your code' : "'CREATE', Incidents", does: k === 'notify' ? 'Calls notify() itself' : k === 'entity' ? 'Creates the incident, no notification code' : 'Emits IncidentCreated with its recipients',
          info: { what: k === 'notify' ? 'Your code, which calls <code>notify()</code> itself.' : 'Your <code>on</code> handler for <code>CREATE</code>. It emits the event <code>IncidentCreated</code> with the data the notification needs and its recipients.',
            like: 'The clerk who writes the letter and drops it in the mailroom tray.', code: k === 'notify' ? NOTIFY : JS, href: NT_HREF } },
        { id: 'notif', title: '@notification', code: 'plugin handler', does: 'Catches the event and fills the template',
          info: { what: 'The plugin\'s part. It catches the annotated event and fills the notification template: <code>{{title}}</code> and <code>{{customer}}</code> are replaced with values from the event data.',
            like: 'A mail merge: a letter template with blanks, filled in with each person\'s details.', code: CDS, href: NT_HREF } },
        { id: 'outbox', title: 'outbox', code: 'transactional', does: 'Sends the notification after the commit',
          info: { what: 'A queue. The notification waits here and is sent once the transaction has committed, so the user doesn\'t wait for it and nothing is sent for work that was undone.',
            like: 'The outgoing mail tray. Letters only leave once the day\'s work is really done.', capire: 'Transactional outbox — maximized scalability and resilience', href: NT_HREF } },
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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  dev: [
    'A user reports a new incident. The app has a notification template for this kind of event.',
    'Your code announces "an incident was created", with the title, the customer and who should be told.',
    'The plugin catches that announcement and fills the blanks in the template with the real title and customer.',
    'The notification waits in the outgoing tray until the work is saved.',
    'The user gets the new incident back. The notification is still on its way.',
    'On your own computer, the notification is just printed in the terminal.',
  ],
  prod: [
    'A user reports a new incident. The app has a notification template for this kind of event.',
    'Your code announces "an incident was created", with the title, the customer and who should be told.',
    'The plugin catches that announcement and fills the blanks in the template.',
    'The notification waits in the outgoing tray until the work is saved.',
    'The user gets the new incident back. The notification is still on its way.',
    'In the cloud, the notification shows up under the bell in SAP Build Work Zone.',
  ],
  entity: [
    'A user reports a new incident. This time there is no handler code, only a note on the entity that says "notify on create".',
    'The incident is created as usual.',
    'The plugin fills the template with fields of the incident, and sends it to the person who created it.',
    'The notification waits in the outgoing tray until the work is saved.',
    'The user gets the new incident back. The notification is still on its way.',
    'On your own computer, the notification is printed in the terminal, addressed to alice.',
  ],
  notify: [
    'Your code sends a quick notification by hand: who gets it, a title and a description.',
    'No template is needed. The notification goes straight into the outgoing tray.',
    'Your code can carry on as soon as the notification is in the tray, before it is really sent.',
    'On your own computer, the notification is printed in the terminal.',
  ],
  disabled: [
    'A user reports a new incident.',
    'Your code announces "an incident was created", like before.',
    'The plugin is switched off, so nobody catches the announcement.',
    'The incident is created, and nobody gets a notification.',
  ],
};

/* ----- the lab: change the event data, the template and the options ----- */
const DECLARED = ['title', 'customer', 'recipients'];
const SIMPLE_KEYS = ['recipients', 'title', 'description', 'priority'];
const PRIOS = ['LOW', 'NEUTRAL', 'MEDIUM', 'HIGH'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function checkRecipients(r, env) {
  if (r === undefined) throw new LabError('recipients is required: give an array, like ["supporter@example.com"].');
  if (!Array.isArray(r) || !r.length || r.some((x) => typeof x !== 'string')) throw new LabError('recipients must be a non-empty array of strings, like ["supporter@example.com"].');
  const bad = r.find((x) => !EMAIL.test(x) && !UUID.test(x));
  if (bad) throw new LabError(`"${bad}" is neither an email address nor a UUID. The README says recipients are one of the two (a value that is neither only logs a warning, which isn't modelled here).`);
  if (env === 'prod' && r.some((x) => !UUID.test(x))) throw new LabError('In production this simulation models only the Work Zone bell, which the README says shows notifications for recipients identified by their SAP BTP Global User ID (a UUID, like "a1b2c3d4-0000-4000-8000-000000000001"). Email delivery needs extra setup.');
}
const fill = (tpl, data, what) => String(tpl).replace(/\{\{\s*([^}]*?)\s*\}\}/g, (m, name) => {
  if (!DECLARED.includes(name) || name === 'recipients') throw new LabError(`The ${what} uses {{${name}}}, but IncidentCreated only declares title and customer for the template.`);
  if (typeof data[name] !== 'string') throw new LabError(`The ${what} uses {{${name}}}, so give ${name} in the event data. What an empty placeholder shows isn't modelled.`);
  return data[name];
});
const cdsFor = (v) => `@notification: {\n  title        : '${v.tplTitle}',\n  publicTitle  : 'New Incident',\n  subtitle     : '${v.tplSub}',\n  groupedTitle : 'Incident Updates'\n}\nevent IncidentCreated {\n  title      : String;\n  customer   : String;\n  recipients : String;\n}`;
function pkgFor(v) {
  const o = [];
  if (!v.enabled) o.push('"enabled": false');
  if (!v.outbox) o.push('"outbox": false');
  if (v.env === 'prod') o.push('"destination": "SAP_Notifications"');
  if (!o.length) return PKG.dev;
  return `"cds": {\n  "requires": {\n    "notifications": {\n${o.map((x) => `      ${x}`).join(',\n')}\n    }\n  }\n}`;
}

function simulateNT(v) {
  const data = parseJson(v.payload, 'The payload');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LabError('The payload must be one JSON object.');
  const prod = v.env === 'prod';
  const S = [];
  const E = { db: { rows: [], empty: prod ? 'Nothing delivered yet' : 'Nothing printed yet' } };
  const sync = !v.outbox;
  const endIn = (row) => (prod ? { title: 'delivered', meta: 'Work Zone', pill: 'delivered' } : { title: 'printed', meta: 'console', pill: 'console' });

  if (v.way === 'notify') {
    const extra = Object.keys(data).filter((x) => !SIMPLE_KEYS.includes(x));
    if (extra.length) throw new LabError(`The simple notify() API supports only recipients, priority, title and description, not ${extra.join(', ')}. For more, the README points to a named notification type.`);
    checkRecipients(data.recipients, v.env);
    if (typeof data.title !== 'string' || !data.title) throw new LabError('title is required for notify(): give it a string.');
    if ('description' in data && typeof data.description !== 'string') throw new LabError('Make description a string.');
    if ('priority' in data && !PRIOS.includes(data.priority)) throw new LabError(`priority is one of ${PRIOS.join(', ')} (NEUTRAL is the default).`);
    const long = [data.title, data.description, ...data.recipients].find((x) => typeof x === 'string' && x.length > 255);
    const lines = [['recipients', JSON.stringify(data.recipients)], ['title', JSON.stringify(data.title)], ...(data.description ? [['description', JSON.stringify(data.description)]] : []), ...(data.priority ? [['priority', JSON.stringify(data.priority)]] : [])];
    S.push({ at: 'user', token: { title: 'notify()', meta: 'simple notification', pill: 'notify', lines }, tables: E, file: 'notify', code: ['await alert.notify({'],
      cap: 'Your code calls <code>notify()</code> with a simple notification: no predefined type is needed, the plugin uses a built-in <code>Default</code> template.', simple: 'Your code sends a quick notification by hand, without a template of its own.' });
    if (long) {
      S.push({ at: 'user:back', route: 'direct', token: { title: 'rejected', meta: 'too long', pill: 'rejected', lines: ['a value is over', '255 characters'] }, dim: ['on', 'notif', 'outbox'], tables: E, file: 'notify', code: [],
        cap: 'Property values must not exceed 255 characters. Longer values cause the notification to be rejected.', simple: 'One of the texts is too long, so the notification is turned down.' });
      return { steps: S, outcome: 'Rejected: value over 255 characters', scene: 'notify' };
    }
    const row = { n: 1, recipient: data.recipients.join(', '), title: data.title };
    if (sync) {
      S.push({ at: 'outbox', token: { title: 'send', meta: 'synchronous', pill: 'send', lines: ['outbox: false', 'sent right away'] }, dim: ['on', 'notif'], notes: { notif: 'No type needed', outbox: 'Off' }, tables: E, file: 'pkg', code: ['"outbox": false'],
        cap: 'With <code>outbox: false</code>, the notification is sent synchronously instead of being queued.', simple: 'The outgoing tray is switched off, so the notification is sent right away.' });
      S.push({ at: 'db', route: 'direct', token: { ...endIn(row), lines: [['to', row.recipient], ['title', row.title]] }, dim: ['on', 'notif'], tables: { db: { rows: [row], fresh: [1] } }, file: 'notify', code: ['await alert.notify({'],
        cap: prod ? 'It is delivered to SAP Build Work Zone.' : 'During local development, notifications are mocked and printed to the console.', simple: prod ? 'It shows up under the bell in Work Zone.' : 'It is printed in the terminal.' });
      S.push({ at: 'user:back', route: 'direct', token: { title: 'resolved', meta: 'after sending', pill: 'resolved', lines: ['notify() resolved', 'after it was sent'] }, dim: ['on', 'notif'], tables: { db: { rows: [row] } }, file: 'notify', code: ['await alert.notify({'],
        cap: 'Only now does your <code>await</code> finish: synchronous sending lets you receive the HTTP response.', simple: 'Your code waited until the notification was really sent.' });
    } else {
      S.push({ at: 'outbox', token: { title: 'queued', meta: 'outbox', pill: 'queued', lines: ['notification queued', 'not sent yet'] }, dim: ['on', 'notif'], notes: { notif: 'No type needed' }, tables: E, file: 'notify', code: ['await alert.notify({'],
        cap: 'By default the notification service uses an outbox: <code>notify()</code> resolves as soon as the message is queued, not when it has been sent.', simple: 'The notification goes into the outgoing tray.' });
      S.push({ at: 'user:back', route: 'direct', token: { title: 'resolved', meta: 'await done', pill: 'resolved', lines: ['notify() resolved'] }, dim: ['on', 'notif'], tables: E, file: 'notify', code: ['await alert.notify({'],
        cap: 'Your <code>await</code> is done while the notification still waits in the outbox.', simple: 'Your code carries on before the notification is really sent.' });
      S.push({ at: 'db', route: 'direct', token: { ...endIn(row), lines: [['to', row.recipient], ['title', row.title]] }, dim: ['on', 'notif'], tables: { db: { rows: [row], fresh: [1] } }, file: 'notify', code: ['await alert.notify({'],
        cap: prod ? 'From the outbox, it is delivered to SAP Build Work Zone.' : 'During local development, notifications are mocked and printed to the console.', simple: prod ? 'Later it shows up under the bell in Work Zone.' : 'Later it is printed in the terminal.' });
    }
    return { steps: S, outcome: prod ? 'Done: delivered to SAP Build Work Zone' : 'Done: printed to the console', scene: 'notify' };
  }

  // this.emit('IncidentCreated', …)
  const extra = Object.keys(data).filter((x) => !DECLARED.includes(x));
  if (extra.length) throw new LabError(`IncidentCreated declares title, customer and recipients, not ${extra.join(', ')}.`);
  for (const x of ['title', 'customer']) if (x in data && typeof data[x] !== 'string') throw new LabError(`${x} is a String in the event: give it as text.`);
  const scene = !v.enabled ? 'disabled' : prod ? 'prod' : 'dev';
  const shown = ['title', 'customer'].filter((x) => x in data).map((x) => [x, `'${data[x]}'`]);
  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'POST', pill: 'POST', lines: ['POST Incidents', ...shown] }, tables: E, file: 'cds', code: ['event IncidentCreated'],
    cap: 'A user creates an incident. The event <code>IncidentCreated</code> is annotated with <code>@notification</code>, which defines its notification type.', simple: 'A user reports a new incident.' });
  S.push({ at: 'on', token: { title: 'emit', meta: 'IncidentCreated', pill: 'emit', lines: ["this.emit('IncidentCreated',", ...shown, ...(data.recipients !== undefined ? [['recipients', JSON.stringify(data.recipients)]] : [])] }, tables: E, file: 'js', code: ["await this.emit('IncidentCreated'"],
    cap: 'Your <code>on</code> handler for <code>CREATE</code> emits <code>IncidentCreated</code> with the event data.', simple: 'Your code announces "an incident was created", with its details.' });
  if (!v.enabled) {
    S.push({ at: 'notif', token: { title: 'emit', meta: 'not intercepted', pill: 'emit', lines: ['no plugin hooks'] }, notes: { notif: 'Disabled' }, dim: ['notif', 'outbox'], tables: E, file: 'pkg', code: ['"enabled": false'],
      cap: 'With <code>enabled: false</code>, the plugin registers no hooks: no automatic interception of <code>this.emit()</code>, no notification type registration, no build task.', simple: 'The plugin is switched off, so nobody catches the announcement.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'created', pill: 'created', lines: ['incident created'] }, dim: ['notif', 'outbox'], tables: { db: { rows: [], empty: 'Nothing printed' } }, file: 'pkg', code: ['"enabled": false'],
      cap: 'The incident is created and nobody is notified. Direct calls to <code>notify()</code> would not be affected by this flag.', simple: 'The incident is created, and nobody is told.' });
    return { steps: S, outcome: 'Done: nobody notified', scene };
  }
  checkRecipients(data.recipients, v.env);
  const title = fill(v.tplTitle, data, 'title template');
  const subtitle = fill(v.tplSub, data, 'subtitle template');
  const filled = { title: 'notification', meta: 'IncidentCreated', pill: 'IncidentCreated', lines: [['title', `'${title}'`], ['subtitle', `'${subtitle}'`], ['recipients', JSON.stringify(data.recipients)]] };
  S.push({ at: 'notif', token: filled, notes: { notif: 'Intercepted' }, tables: E, file: 'cds', code: ['title        :', 'subtitle     :'],
    cap: 'The plugin intercepts the annotated event and fills the Mustache placeholders of the template from the event data.', simple: 'The plugin catches the announcement and fills the blanks in the template.' });
  const long = [title, subtitle, ...data.recipients].find((x) => x.length > 255);
  if (long) {
    S.push({ at: 'user:back', route: 'direct', token: { title: 'rejected', meta: 'too long', pill: 'rejected', lines: ['a value is over', '255 characters'] }, dim: ['outbox'], tables: E, file: 'cds', code: [],
      cap: 'Property values must not exceed 255 characters. Longer values cause the notification to be rejected. Where the rejection is reported isn\'t shown here.', simple: 'One of the texts is too long, so the notification is turned down.' });
    return { steps: S, outcome: 'Rejected: value over 255 characters', scene };
  }
  const row = { n: 1, recipient: data.recipients.join(', '), title };
  const end = { ...endIn(row), lines: [['to', row.recipient], ['title', title]] };
  const endCap = prod ? 'In production, the plugin connects through the destination <code>SAP_Notifications</code>, and the notification appears under the notifications bell in SAP Build Work Zone.' : 'During local development, notifications are printed to the console: no BTP connection required.';
  const endSimple = prod ? 'It shows up under the bell in SAP Build Work Zone.' : 'It is printed in the terminal.';
  if (sync) {
    S.push({ at: 'outbox', token: { ...filled, title: 'send', meta: 'synchronous', pill: 'send' }, notes: { outbox: 'Off' }, tables: E, file: 'pkg', code: ['"outbox": false'],
      cap: 'With <code>outbox: false</code>, the notification is sent synchronously, not queued.', simple: 'The outgoing tray is switched off, so it is sent right away.' });
    S.push({ at: 'db', route: 'direct', token: end, tables: { db: { rows: [row], fresh: [1] } }, file: 'pkg', code: [], cap: endCap, simple: endSimple });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'created', pill: 'created', lines: ['incident created', ['title', `'${data.title ?? ''}'`]] }, tables: { db: { rows: [row] } }, file: 'js', code: [],
      cap: 'The user gets the incident back after the notification was sent.', simple: 'Then the user gets the new incident back.' });
  } else {
    S.push({ at: 'outbox', token: { ...filled, title: 'queued', meta: 'outbox', pill: 'queued' }, tables: E, file: 'pkg', code: [],
      cap: 'The notification goes through the transactional outbox and is sent once the transaction has committed.', simple: 'The notification waits in the outgoing tray until the work is saved.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'created', pill: 'created', lines: ['incident created', ['title', `'${data.title ?? ''}'`]] }, tables: E, file: 'js', code: [],
      cap: 'The user gets the created incident back. The notification is still on its way.', simple: 'The user gets the new incident back. The notification is still on its way.' });
    S.push({ at: 'db', route: 'direct', token: end, tables: { db: { rows: [row], fresh: [1] } }, file: 'pkg', code: [], cap: endCap, simple: endSimple });
  }
  return { steps: S, outcome: prod ? 'Done: delivered to SAP Build Work Zone' : 'Done: printed to the console', scene };
}

const NT_PAYLOAD = '{ "title": "Inverter not functional",\n  "customer": "Sunny Sunshine",\n  "recipients": ["supporter@example.com"] }';
const NT_DEFAULTS = { way: 'emit', env: 'dev', payload: NT_PAYLOAD, tplTitle: 'New incident: {{title}}', tplSub: 'Created by {{customer}}', enabled: true, outbox: true };
const UID = 'a1b2c3d4-0000-4000-8000-000000000001';
const NT_PRESETS = [
  { label: 'Emit, locally', values: {}, expect: 'Done: printed to the console', note: 'The plugin fills the template and prints it in development.' },
  { label: 'Change the template', values: { tplTitle: '{{customer}} needs help', tplSub: 'Incident: {{title}}' }, expect: 'Done: printed to the console', note: 'The placeholders are filled from the event data, wherever you put them.' },
  { label: 'Title over 255 characters', values: { payload: `{ "title": "${'Inverter fails at noon on every sunny day. '.repeat(6).trim()}",\n  "customer": "Sunny Sunshine",\n  "recipients": ["supporter@example.com"] }` }, expect: 'Rejected: value over 255 characters', note: 'The README: property values must not exceed 255 characters, or the notification is rejected.' },
  { label: 'In production', values: { env: 'prod', payload: `{ "title": "Inverter not functional",\n  "customer": "Sunny Sunshine",\n  "recipients": ["${UID}"] }` }, expect: 'Done: delivered to SAP Build Work Zone', note: 'Recipients are SAP BTP Global User IDs; the destination is <code>SAP_Notifications</code>.' },
  { label: 'Plugin disabled', values: { enabled: false }, expect: 'Done: nobody notified', note: '<code>enabled: false</code> means no interception of <code>this.emit()</code>.' },
  { label: 'Disabled, but notify()', values: { enabled: false, way: 'notify', payload: '{ "recipients": ["user@example.com"],\n  "title": "Book Order Received" }' }, expect: 'Done: printed to the console', note: 'Direct <code>notify()</code> calls are not affected by the flag.' },
  { label: 'notify() with priority', values: { way: 'notify', payload: '{ "recipients": ["user@example.com"],\n  "title": "Book Order Received",\n  "priority": "HIGH" }' }, expect: 'Done: printed to the console', note: 'The simple API takes recipients, priority, title and description, and needs no notification type.' },
  { label: 'Outbox off', values: { outbox: false }, expect: 'Done: printed to the console', note: 'Sent synchronously: the response waits for the notification.' },
];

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
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Change the event data, the template and the options',
      intro: 'Edit what your handler emits (or what <code>notify()</code> gets), the template, and the options, then run it. Placeholders like <code>{{title}}</code> are filled from the event data.',
      fields: [
        { id: 'way', label: 'Your code calls', type: 'select', options: [['emit', "this.emit('IncidentCreated', …)"], ['notify', 'alert.notify({ … })']] },
        { id: 'env', label: 'Running', type: 'select', options: [['dev', 'locally (development)'], ['prod', 'in production']] },
        { id: 'payload', label: 'Event data, or notify() argument (JSON)', type: 'json', rows: 4, wide: true, hint: 'IncidentCreated has title, customer, recipients. notify() takes recipients, title, description, priority.' },
        { id: 'tplTitle', label: '<code>@notification</code> title', type: 'text' },
        { id: 'tplSub', label: '<code>@notification</code> subtitle', type: 'text' },
        { id: 'enabled', label: 'Plugin enabled (<code>enabled</code>)', type: 'toggle' },
        { id: 'outbox', label: 'Use the outbox (<code>outbox</code>)', type: 'toggle' },
      ],
      defaults: NT_DEFAULTS,
      presets: NT_PRESETS,
      run: simulateNT,
      challenges: [
        { id: 'nt-tpl', title: 'Customer first',
          task: 'Change the <code>@notification</code> title so the notification\'s title starts with the customer\'s name, for example "Sunny Sunshine needs help". Keep the event data as it is.',
          start: {},
          outcome: 'Done: printed to the console',
          check: (v) => (v.way !== 'emit' ? 'Keep emitting IncidentCreated.' : /^\s*\{\{\s*customer\s*\}\}/.test(v.tplTitle) ? true : 'The title template should start with the customer placeholder.'),
          hint: 'Mustache placeholders like <code>{{customer}}</code> are filled from the event data, wherever you put them.',
          solution: { tplTitle: '{{customer}} needs help' },
          done: 'The notification type is a template: the plugin fills its Mustache placeholders, such as <code>{{customer}}</code>, from the data of the emitted event.' },
        { id: 'nt-off', title: 'Notify while disabled',
          task: 'The plugin is set to <code>enabled: false</code>, so nobody is notified. Keep it disabled and still get a notification printed for <code>supporter@example.com</code>.',
          start: { enabled: false },
          outcome: 'Done: printed to the console',
          check: (v) => (v.enabled ? 'Keep enabled set to false.' : String(v.payload).includes('supporter@example.com') ? true : 'Send it to supporter@example.com.'),
          hint: 'The flag stops the automatic interception of <code>this.emit()</code>. What else can your code call?',
          solution: { way: 'notify', payload: '{ "recipients": ["supporter@example.com"],\n  "title": "New incident" }' },
          done: '<code>enabled: false</code> prevents the plugin from registering its hooks, so <code>this.emit()</code> isn\'t intercepted. Direct calls to <code>cds.connect.to(\'notifications\').notify()</code> are not affected by this flag.' },
        { id: 'nt-prod', title: 'Ring the Work Zone bell',
          task: 'In production, emit <code>IncidentCreated</code> so the notification is delivered to SAP Build Work Zone. The email recipient doesn\'t get there in this simulation.',
          start: { env: 'prod' },
          outcome: 'Done: delivered to SAP Build Work Zone',
          check: (v) => (v.way === 'emit' && v.env === 'prod' ? true : 'Stay in production and keep emitting the event.'),
          hint: 'The Work Zone bell shows notifications for recipients identified by their SAP BTP Global User ID, a UUID.',
          solution: { payload: `{ "title": "Inverter not functional",\n  "customer": "Sunny Sunshine",\n  "recipients": ["a1b2c3d4-0000-4000-8000-000000000001"] }` },
          done: 'Recipients can be email addresses or SAP BTP Global User IDs. The Work Zone bell shows notifications for recipients identified by their Global User ID; in the default <code>auto</code> mode, the plugin detects the format per recipient.' },
      ],
      labCode(code, r, v) {
        code.setCode('cds', cdsFor(v));
        code.setCode('notify', v.way === 'notify' ? `const alert = await cds.connect.to("notifications")\n\nawait alert.notify(${String(v.payload).trim()})` : NOTIFY);
        code.setCode('pkg', pkgFor(v));
        const tab = document.querySelector('#nt-code [role="tab"]:last-of-type');
        if (tab) tab.textContent = pkgFor(v) === PKG.dev ? 'terminal' : 'package.json';
      },
    },
    quiz: [
      { q: 'Your handler emits <code>IncidentCreated</code>, which carries <code>@notification</code>. Who turns it into a notification?', options: ['You call notify() yourself', 'The plugin intercepts the event'], answer: 1,
        why: 'capire: the plugin intercepts annotated events and forwards them automatically.' },
      { q: 'You run the app locally with <code>cds watch</code>. Where does the notification go?', options: ['To SAP Build Work Zone', 'It is printed to the console'], answer: 1,
        why: 'capire lists console logging in development, so no external service is needed.' },
      { q: 'With the default outbox, when does <code>notify()</code> resolve?', options: ['When the message is queued', 'When it has been sent'], answer: 0,
        why: 'The README that capire links to: notify() resolves as soon as the message is queued, not when it has been sent. capire lists the transactional outbox among the features.' },
      { q: 'The plugin is configured with <code>enabled: false</code>. Your code calls <code>notify()</code> directly. Is it sent?', options: ['Yes', 'No'], answer: 0,
        why: 'The flag stops the automatic interception of <code>this.emit()</code>; direct calls to <code>notify()</code> are not affected.' },
    ],
    quizHref: NT_HREF,
  });
}
