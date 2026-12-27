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

// Scene: Hybrid testing with cds bind. cds bind asks Cloud Foundry for the service instance,
// creates a service key if none is given, and saves only where to get the credentials to
// .cdsrc-private.json, in profile hybrid. cds watch --profile hybrid and cds bind --exec later
// download the credentials from the service key. Commands, outputs and JSON from capire, tools/cds-bind.

const RC = `{
  "requires": {
    "[hybrid]": {
      "db": {
        "kind": "hana",
        "binding": {
          "type": "cf",
          "apiEndpoint": "https://api.sap.hana.ondemand.com",
          "org": "your-cf-org",
          "space": "your-cf-space",
          "instance": "bookshop-db",
          "key": "bookshop-db-key",
          "vcap": {
            "label": "hana",
            "plan": "hdi-shared"
          },
          "resolved": false
        }
      }
    }
  }
}`;

const LOG = {
  managed: `[bind] - Retrieving data from Cloud Foundry...
[bind] - Binding db to Cloud Foundry managed service bookshop-db:bookshop-db-key with kind hana.
[bind] - Saving bindings to .cdsrc-private.json in profile hybrid.
[bind] -
[bind] - TIP: Run with cloud bindings: cds watch --profile hybrid`,
  ups: `[bind] - Retrieving data from Cloud Foundry...
[bind] - Binding my to Cloud Foundry user provided service bookshop-ups.
[bind] - Saving bindings to .cdsrc-private.json in profile hybrid.
[bind] -
[bind] - TIP: Run with cloud bindings: cds watch --profile hybrid`,
};

const TERM = {
  managed: 'cds bind db --to bookshop-db',
  ups: 'cds bind my --to bookshop-ups',
  profile: 'cds bind --to bookshop-db --for test\n\ncds watch --profile test',
  watch: 'cds watch --profile hybrid\n\ncds env get requires.db.credentials --profile hybrid --resolve-bindings',
  exec: "cds bind --exec -- npm start --prefix approuter\n\ncds bind --exec -- node -e 'console.log(process.env.VCAP_SERVICES)'",
};

const BIND = (k) => k === 'managed' || k === 'ups' || k === 'profile';
const STATIONS = {
  bind: [{ id: 'ask', title: 'retrieve', code: 'from Cloud Foundry' }, { id: 'keep', title: 'save', code: '.cdsrc-private.json', lane: 'out' }],
  watch: [{ id: 'ask', title: 'resolve', code: 'bindings of profile hybrid' }, { id: 'keep', title: 'connect', code: 'credentials in memory', lane: 'out' }],
  exec: [{ id: 'ask', title: 'resolve', code: 'bindings of profile hybrid' }, { id: 'keep', title: 'exec', code: 'VCAP_SERVICES', lane: 'out' }],
};

const INST = [
  { name: 'bookshop-db', type: 'managed service', details: 'hana, hdi-shared' },
  { name: 'bookshop-ups', type: 'user-provided service', details: '' },
];
const KEY = { name: 'bookshop-db-key', type: 'service key', details: 'of bookshop-db' };

function actors(k) {
  const mode = BIND(k) ? 'bind' : k;
  return [
    { id: 'user', kind: 'app', icon: 'terminal', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Sees the result', grow: 1, min: 200 },
    { id: 'cli', kind: 'service', title: BIND(k) ? 'cds bind' : k === 'watch' ? 'cds watch' : 'cds bind --exec', sub: '@sap/cds-dk', grow: 1.6, min: 250, stations: STATIONS[mode] },
    { id: 'cf', kind: 'db', icon: 'cloud', plain: true, title: 'Cloud Foundry', sub: 'your targeted space', inCaption: 'Asked', outCaption: 'Answers', grow: 2.1, min: 290,
      table: { name: 'your-cf-space', key: 'name', columns: ['name', 'type', 'details'], rows: INST } },
  ];
}

function steps(k) {
  const S = [];
  const withKey = [...INST, KEY];
  if (BIND(k)) {
    const ups = k === 'ups';
    const prof = k === 'profile' ? 'test' : 'hybrid';
    const svc = ups ? 'my' : 'db';
    const inst = ups ? 'bookshop-ups' : 'bookshop-db';
    S.push({ at: 'user', token: { title: TERM[k].split('\n')[0], meta: 'command', pill: 'cds bind', lines: [`$ ${TERM[k].split('\n')[0]}`] }, tables: { cf: { rows: INST } }, file: 'term', code: [TERM[k].split('\n')[0]],
      cap: ups ? 'Binds the service <code>my</code> of your local CAP application to the user-provided service instance <code>bookshop-ups</code>. The name <code>my</code> has to match the service name in your <code>requires</code> configuration.'
        : k === 'profile' ? 'By default <code>cds bind</code> stores binding information in the profile <code>hybrid</code>. <code>--for</code>, or <code>-4</code>, picks a different profile. The service name <code>db</code> can be omitted: it is the default for kind <code>hana</code>.'
          : 'Binds the service <code>db</code> of your local CAP application to the service instance <code>bookshop-db</code>, using your currently targeted Cloud Foundry space.' });
    S.push({ at: 'ask', token: { title: 'retrieve', meta: 'cf', pill: 'retrieve', lines: [['instance', `'${inst}'`]] }, tables: { cf: { rows: INST } }, file: 'log', code: ['Retrieving data from Cloud Foundry'],
      cap: '<code>cds bind</code> retrieves data from Cloud Foundry.' });
    S.push({ at: 'cf', token: { title: inst, meta: ups ? 'user-provided' : 'managed', pill: inst, lines: ups ? ['user provided service'] : [['kind', 'hana'], ['plan', 'hdi-shared']] }, tables: { cf: { rows: INST, hi: [inst] } }, file: 'rc', code: ups ? [] : ['"label": "hana"', '"plan": "hdi-shared"'],
      cap: ups ? 'It finds the user-provided service.' : '<code>bookshop-db</code> is a managed service of kind <code>hana</code> with plan <code>hdi-shared</code>. For most commonly used services, CAP infers the service type and kind without additional parameters.' });
    if (!ups) {
      S.push({ at: 'cf', token: { title: 'service key', meta: 'created', pill: 'key', lines: [['key', "'bookshop-db-key'"]] }, tables: { cf: { rows: withKey, fresh: ['bookshop-db-key'] } }, file: 'rc', code: ['"key": "bookshop-db-key"'],
        cap: 'No service key was specified, so <code>cds bind</code> automatically creates one: <code>&lt;srv&gt;-key</code>. Use <code>--to bookshop-db:my-db-key</code> to name a different key.' });
    }
    const rows = ups ? INST : withKey;
    S.push({ at: 'db:back'.replace('db', 'cf'), token: { title: 'where to get them', meta: 'no credentials', pill: 'binding', lines: [['type', "'cf'"], ['org', "'your-cf-org'"], ['space', "'your-cf-space'"], ['instance', `'${inst}'`], ...(ups ? [] : [['key', "'bookshop-db-key'"]])] }, tables: { cf: { rows } }, file: 'rc', code: ['"type": "cf"', '"org": "your-cf-org"', '"space": "your-cf-space"', '"instance": "bookshop-db"'],
      cap: 'What comes back is the information about where the credentials can be obtained: endpoint, org, space, instance and key.' });
    S.push({ at: 'keep', token: { title: '.cdsrc-private.json', meta: `profile ${prof}`, pill: 'save', lines: ['"requires": {', `  "[${prof}]": {`, `    "${svc}": { "binding": {`, '      …, "resolved": false } }'] }, notes: { keep: `Profile ${prof}` }, tables: { cf: { rows } }, file: 'rc', code: ['"[hybrid]"', '"resolved": false'],
      cap: `The bindings are saved to <code>.cdsrc-private.json</code> in profile <code>${prof}</code>. No credentials are saved on disk: only where they can be obtained.` });
    S.push({ at: 'user:back', token: { title: 'output', meta: '[bind]', pill: 'done', lines: k === 'profile' ? ['Saving bindings to', '.cdsrc-private.json', 'in profile test.'] : ['Saving bindings to', '.cdsrc-private.json', 'in profile hybrid.', 'TIP: Run with cloud bindings:', 'cds watch --profile hybrid'] }, tables: { cf: { rows } }, file: k === 'profile' ? 'term' : 'log', code: k === 'profile' ? ['cds watch --profile test'] : ['Saving bindings', 'TIP: Run with cloud bindings'],
      cap: k === 'profile' ? 'Use the same profile name when you test, <code>cds watch --profile test</code>, so the bindings you created are resolved.' : 'Done. Run with cloud bindings: <code>cds watch --profile hybrid</code>.' });
    return S;
  }
  const exec = k === 'exec';
  const first = TERM[k].split('\n')[0];
  S.push({ at: 'user', token: { title: first, meta: 'command', pill: exec ? 'cds bind --exec' : 'cds watch', lines: [`$ ${first}`] }, tables: { cf: { rows: withKey } }, file: 'term', code: [first],
    cap: exec ? 'With <code>cds bind --exec</code> you start any other local program with cloud service bindings, here the App Router from an <code>approuter</code> child directory.'
      : 'Now run your CAP service locally using the cloud service bindings.' });
  S.push({ at: 'ask', token: { title: 'binding', meta: '.cdsrc-private.json', pill: 'hybrid', lines: [['instance', "'bookshop-db'"], ['key', "'bookshop-db-key'"], ['resolved', 'false']] }, tables: { cf: { rows: withKey } }, file: 'rc', code: ['"[hybrid]"', '"instance": "bookshop-db"', '"key": "bookshop-db-key"'],
    cap: 'The bindings of profile <code>hybrid</code> say where the credentials are. This requires you to be logged in to the right Cloud Foundry API endpoint.' });
  S.push({ at: 'cf', token: { title: 'service key', meta: 'read', pill: 'key', lines: ['bookshop-db-key'] }, tables: { cf: { rows: withKey, hi: ['bookshop-db-key'] } }, file: 'rc', code: ['"key": "bookshop-db-key"'],
    cap: 'The credentials are downloaded from the service key, in the API endpoint, org and space that were targeted when <code>cds bind</code> was called.' });
  S.push({ at: 'cf:back', token: { title: 'credentials', meta: 'downloaded', pill: 'credentials', lines: [['host', "'bdb9…hanacloud.ondemand.com'"], ['port', "'443'"], ['user', "'BDB9…_RT'"], ['password', "'abc....xyz'"]] }, tables: { cf: { rows: withKey } }, file: 'term', code: exec ? [] : ['cds env get requires.db.credentials'],
    cap: exec ? 'The credentials come back.' : 'The credentials come back. <code>cds env get requires.db.credentials --profile hybrid --resolve-bindings</code> shows them, too.' });
  S.push({ at: 'keep', token: exec ? { title: 'VCAP_SERVICES', meta: 'env variable', pill: 'VCAP_SERVICES', lines: ['{ "hana": [ { …,', '  "credentials": { … } } ] }'] } : { title: 'db', meta: 'hana', pill: 'connect', lines: ['connects with the', 'downloaded credentials'] }, tables: { cf: { rows: withKey } }, file: 'term', code: exec ? ['npm start --prefix approuter'] : [first],
    cap: exec ? 'It works by constructing a <code>VCAP_SERVICES</code> environment variable for the program, so it works with every application that can consume Cloud Foundry credentials.'
      : 'Your local app uses them to connect to the cloud service: hybrid testing, without a deployment.' });
  S.push({ at: 'user:back', token: exec ? { title: 'npm start', meta: 'approuter', pill: 'running', lines: ['App Router running', 'with cloud bindings'] } : { title: 'running', meta: 'localhost', pill: 'running', lines: ['local server', 'with cloud bindings'] }, tables: { cf: { rows: withKey } }, file: 'term', code: exec ? ["console.log(process.env.VCAP_SERVICES)"] : [first],
    cap: 'With <code>cds bind</code> you avoid storing credentials on your hard disk: they are fetched each time you start.' });
  return S;
}

export function mountBind(stage) {
  mountScene(stage, {
    flow: '#bd-flow', code: '#bd-code', choices: '#bd-choices', initial: 'managed',
    label: 'cds bind asking Cloud Foundry and saving where the credentials are', name: 'cds bind',
    codeLabel: 'Commands, output and bindings file',
    files: [
      { id: 'term', label: 'terminal', lang: 'text', code: TERM.managed },
      { id: 'log', label: 'output', lang: 'text', code: LOG.managed },
      { id: 'rc', label: '.cdsrc-private.json', lang: 'js', code: RC },
    ],
    setCode(code, k) {
      code.setCode('term', TERM[k]);
      code.setCode('log', LOG[k === 'ups' ? 'ups' : 'managed']);
    },
    actors, steps,
  });
}
