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

const BD_HREF = 'https://cap.cloud.sap/docs/advanced/hybrid-testing';
const BIND = (k) => k === 'managed' || k === 'ups' || k === 'profile';
const ASK_BIND = { what: '<code>cds bind</code> asks Cloud Foundry about the service instance in your currently targeted space: its kind, its plan, and a service key to get credentials from.', like: 'Phoning the bank to ask which safe-deposit box your papers are in, without taking the papers home.', href: `${BD_HREF}#bind-to-cloud-services` };
const KEEP_BIND = { what: 'The answer is saved to <code>.cdsrc-private.json</code>, under a profile (<code>hybrid</code> unless you say otherwise). Only where the credentials can be obtained is stored, never the credentials themselves.', like: 'Writing down the box number in your notebook, not the contents of the box.',
  capire: 'Only the information about where the credentials can be obtained is stored on your machine.', href: `${BD_HREF}#bind-to-cloud-services` };
const ASK_RUN = { what: 'Started with <code>--profile hybrid</code>, your local app reads the bindings of that profile and fetches the credentials from the service key, each time it starts.', like: 'Looking up the box number in your notebook and fetching the papers when you need them.',
  capire: 'You have to use the same profile name for hybrid testing to correctly resolve any bindings you\'ve created with this profile.', href: `${BD_HREF}#node` };
const STATIONS = {
  bind: [{ id: 'ask', title: 'retrieve', code: 'from Cloud Foundry', does: 'Asks Cloud Foundry about the instance', info: ASK_BIND }, { id: 'keep', title: 'save', code: '.cdsrc-private.json', lane: 'out', does: 'Saves where the credentials are', info: KEEP_BIND }],
  watch: [{ id: 'ask', title: 'resolve', code: 'bindings of profile hybrid', does: 'Reads the bindings of the profile', info: ASK_RUN },
    { id: 'keep', title: 'connect', code: 'credentials in memory', lane: 'out', does: 'Connects with the downloaded credentials', info: { what: 'With the downloaded credentials, your locally running app connects to the cloud service, for example the SAP HANA database, without a deployment.', like: 'Using the papers right away, then putting them back.', href: `${BD_HREF}#node` } }],
  exec: [{ id: 'ask', title: 'resolve', code: 'bindings of profile hybrid', does: 'Reads the bindings of the profile', info: ASK_RUN },
    { id: 'keep', title: 'exec', code: 'VCAP_SERVICES', lane: 'out', does: 'Starts the program with VCAP_SERVICES', info: { what: '<code>cds bind --exec</code> starts another program and hands it the credentials in a <code>VCAP_SERVICES</code> environment variable, the way Cloud Foundry does.', like: 'Lending the papers to a friend in the envelope format they already know.', href: `${BD_HREF}#run-arbitrary-commands-with-service-bindings` } }],
  both: [{ id: 'ask', title: 'ask Cloud Foundry', code: 'bind, then resolve', does: 'Binds, then resolves the bindings', info: { ...ASK_BIND, what: `${ASK_BIND.what} Later, <code>cds watch --profile …</code> resolves the saved bindings of that profile.` } },
    { id: 'keep', title: 'bindings', code: '.cdsrc-private.json', lane: 'out', does: 'Keeps the bindings per profile', info: KEEP_BIND }],
};

const INST = [
  { name: 'bookshop-db', type: 'managed service', details: 'hana, hdi-shared' },
  { name: 'bookshop-ups', type: 'user-provided service', details: '' },
];
const KEY = { name: 'bookshop-db-key', type: 'service key', details: 'of bookshop-db' };

function actors(k) {
  const mode = BIND(k) ? 'bind' : k;
  return [
    { id: 'user', kind: 'app', icon: 'terminal', title: 'Developer', sub: 'terminal', outCaption: 'Runs a command', inCaption: 'Sees the result', grow: 1, min: 200,
      info: { what: 'You, developing on your own computer, logged in to Cloud Foundry with the <code>cf</code> CLI. You want your local app to use a real cloud service.', like: 'Cooking at home, but borrowing one special oven from a restaurant.',
        capire: 'Hybrid testing capabilities help you stay in a local development environment and avoid long turnaround times of cloud deployments, by selectively connecting to services in the cloud.', href: BD_HREF } },
    { id: 'cli', kind: 'service', title: k === 'both' ? 'cds bind, cds watch' : BIND(k) ? 'cds bind' : k === 'watch' ? 'cds watch' : 'cds bind --exec', sub: '@sap/cds-dk', grow: 1.6, min: 250, stations: STATIONS[mode],
      info: { what: '<code>cds bind</code> connects a service of your local app (like <code>db</code>) to a service instance in the cloud. <code>cds watch --profile hybrid</code> then runs your app with that connection.', like: 'A phone book entry: "for the oven, call this restaurant".', href: BD_HREF } },
    { id: 'cf', kind: 'db', icon: 'cloud', plain: true, title: 'Cloud Foundry', sub: 'your targeted space', inCaption: 'Asked', outCaption: 'Answers', grow: 2.1, min: 290,
      info: { what: 'Your Cloud Foundry space on SAP BTP, which holds the service instances, like the SAP HANA database <code>bookshop-db</code>, and their service keys.', like: 'The bank that keeps the safe-deposit boxes.', href: `${BD_HREF}#bind-to-cloud-services` },
      table: { name: 'your-cf-space', key: 'name', columns: ['name', 'type', 'details'], rows: INST,
        info: { what: 'What is in the space: a managed SAP HANA instance, a user-provided service, and, once created, a service key that holds credentials.', like: 'The list of boxes and keys at the bank.',
          capire: 'If no service key for your service <code>&lt;srv&gt;</code> is specified, a <code>&lt;srv&gt;-key</code> is automatically created.', href: `${BD_HREF}#bind-to-cloud-services` } } },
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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  managed: [
    'You ask cds bind to connect your app\'s database, db, to the cloud database bookshop-db.',
    'cds bind asks Cloud Foundry about it.',
    'Cloud Foundry finds bookshop-db: an SAP HANA database.',
    'You didn\'t name a key, so cds bind makes one, called bookshop-db-key.',
    'What comes back is only where the password can be found, not the password itself.',
    'cds bind writes that down in .cdsrc-private.json, under the name hybrid.',
    'Done. It tells you how to run your app with the cloud database: cds watch --profile hybrid.',
  ],
  ups: [
    'You ask cds bind to connect the service called my to a user-provided service, bookshop-ups. The name my must match your settings.',
    'cds bind asks Cloud Foundry about it.',
    'Cloud Foundry finds the user-provided service.',
    'What comes back is only where the details can be found, not the details themselves.',
    'cds bind writes that down in .cdsrc-private.json, under the name hybrid.',
    'Done. It tells you to run cds watch --profile hybrid.',
  ],
  profile: [
    'This time you ask cds bind to save the connection under the name test instead of hybrid.',
    'cds bind asks Cloud Foundry about it.',
    'Cloud Foundry finds bookshop-db, an SAP HANA database.',
    'No key was named, so cds bind makes one.',
    'What comes back is only where the password can be found.',
    'cds bind writes it down under the name test.',
    'To use it, start your app with the same name: cds watch --profile test.',
  ],
  watch: [
    'You start your app on your computer, using the cloud connections saved under hybrid.',
    'It reads where the password is kept. You must be logged in to Cloud Foundry for this.',
    'It goes to the service key in Cloud Foundry.',
    'The password and address come back, just for this run.',
    'Your app on your computer connects to the real cloud database.',
    'Your app runs with the cloud database, and no password was ever saved on your disk.',
  ],
  exec: [
    'You start another program, the App Router, with the cloud connections.',
    'It reads where the password is kept, under hybrid.',
    'It goes to the service key in Cloud Foundry.',
    'The password and address come back.',
    'They are handed to the program in the same format Cloud Foundry uses, called VCAP_SERVICES.',
    'The App Router runs with the cloud connections, and nothing secret is saved on your disk.',
  ],
};

/* ----- the lab: bind a service, then run with a profile ----- */
const NAME = /^[A-Za-z][\w-]*$/;
function termFor(v) {
  const svc = String(v.service).trim(), key = String(v.key).trim(), prof = String(v.forProf).trim(), run = String(v.runProf).trim();
  const L = [`cds bind${svc ? ` ${svc}` : ''} --to ${v.inst}${key ? `:${key}` : ''}${prof ? ` --for ${prof}` : ''}`];
  if (run) L.push('', `cds watch --profile ${run}`);
  return L.join('\n');
}
function rcFor(prof, svc, inst, key, ups) {
  const b = ups ? `"binding": {\n          "type": "cf",\n          …\n          "instance": "${inst}",\n          "resolved": false\n        }\n        // capire shows this file only for the managed\n        // service; the user-provided one is shortened`
    : `"kind": "hana",\n        "binding": {\n          "type": "cf",\n          "apiEndpoint": "https://api.sap.hana.ondemand.com",\n          "org": "your-cf-org",\n          "space": "your-cf-space",\n          "instance": "${inst}",\n          "key": "${key}",\n          "vcap": {\n            "label": "hana",\n            "plan": "hdi-shared"\n          },\n          "resolved": false\n        }`;
  return `{\n  "requires": {\n    "[${prof}]": {\n      "${svc}": {\n        ${b}\n      }\n    }\n  }\n}`;
}

function simulateBind(v) {
  const ups = v.inst === 'bookshop-ups';
  let svc = String(v.service).trim();
  const key0 = String(v.key).trim();
  const prof = String(v.forProf).trim() || 'hybrid';
  const run = String(v.runProf).trim();
  if (!NAME.test(prof) || (run && !NAME.test(run))) throw new LabError('Profile names here are simple words, like hybrid or test.');
  if (ups) {
    if (!svc) throw new LabError('Give the service name for a user-provided service, here my. capire describes the default name only for kinds like hana.');
    if (svc !== 'my') throw new LabError(`The service name has to match the service name in your requires configuration. In this example that is my, not ${svc}.`);
    if (key0) throw new LabError('Service keys aren\'t modelled for the user-provided service here. Clear the key.');
  } else {
    if (!svc) svc = 'db';
    else if (svc !== 'db') throw new LabError(`In this example the app's database service is called db, not ${svc}. You can also leave it empty: db is the default for kind hana.`);
    if (key0 && !NAME.test(key0)) throw new LabError('A key name is a simple word, like my-db-key.');
  }
  const key = ups ? '' : key0 || 'bookshop-db-key';
  const made = !ups && !key0;
  const keyRow = { name: key, type: 'service key', details: 'of bookshop-db' };
  const rows = ups ? INST : [...INST, keyRow];
  const first = termFor(v).split('\n')[0];
  const S = [];
  const scene = run ? 'both' : ups ? 'ups' : 'managed';
  S.push({ at: 'user', token: { title: first, meta: 'command', pill: 'cds bind', lines: [`$ ${first}`] }, tables: { cf: { rows: INST } }, file: 'term', code: [first],
    cap: `Binds the service <code>${svc}</code> of your local CAP application to the service instance <code>${v.inst}</code>${String(v.service).trim() ? '' : ' (the service name <code>db</code> was omitted: it is the default for kind <code>hana</code>)'}${prof !== 'hybrid' ? `, storing the binding in profile <code>${prof}</code>` : ''}.`,
    simple: `You ask cds bind to connect ${svc} to ${v.inst}${prof !== 'hybrid' ? `, saved under the name ${prof}` : ''}.` });
  S.push({ at: 'ask', token: { title: 'retrieve', meta: 'cf', pill: 'retrieve', lines: [['instance', `'${v.inst}'`]] }, tables: { cf: { rows: INST } }, file: 'log', code: ['Retrieving data from Cloud Foundry'],
    cap: '<code>cds bind</code> retrieves data from Cloud Foundry, in your currently targeted space.', simple: 'cds bind asks Cloud Foundry.' });
  S.push({ at: 'cf', token: { title: v.inst, meta: ups ? 'user-provided' : 'managed', pill: v.inst, lines: ups ? ['user provided service'] : [['kind', 'hana'], ['plan', 'hdi-shared']] }, tables: { cf: { rows: INST, hi: [v.inst] } }, file: 'rc', code: [],
    cap: ups ? 'It finds the user-provided service.' : '<code>bookshop-db</code> is a managed service of kind <code>hana</code> with plan <code>hdi-shared</code>.', simple: ups ? 'It finds the user-provided service.' : 'It finds bookshop-db, an SAP HANA database.' });
  if (!ups) {
    S.push({ at: 'cf', token: { title: 'service key', meta: made ? 'created' : 'named', pill: 'key', lines: [['key', `'${key}'`]] }, tables: { cf: made ? { rows, fresh: [key] } : { rows, hi: [key] } }, file: 'rc', code: [`"key": "${key}"`],
      cap: made ? 'No service key was specified, so <code>cds bind</code> automatically creates <code>bookshop-db-key</code>.' : `You named the key after a colon, so <code>${key}</code> is used. This example assumes it exists.`,
      simple: made ? 'You didn\'t name a key, so cds bind makes one.' : `It uses the key you named, ${key}.` });
  }
  S.push({ at: 'cf:back', token: { title: 'where to get them', meta: 'no credentials', pill: 'binding', lines: [['type', "'cf'"], ['org', "'your-cf-org'"], ['space', "'your-cf-space'"], ['instance', `'${v.inst}'`], ...(ups ? [] : [['key', `'${key}'`]])] }, tables: { cf: { rows } }, file: 'rc', code: ['"type": "cf"'],
    cap: 'What comes back is where the credentials can be obtained, not the credentials.', simple: 'Only where the password is kept comes back, not the password.' });
  S.push({ at: 'keep', token: { title: '.cdsrc-private.json', meta: `profile ${prof}`, pill: 'save', lines: ['"requires": {', `  "[${prof}]": {`, `    "${svc}": { … } } }`] }, notes: { keep: `Profile ${prof}` }, tables: { cf: { rows } }, file: 'rc', code: [`"[${prof}]"`, '"resolved": false'],
    cap: `The binding is saved to <code>.cdsrc-private.json</code> in profile <code>${prof}</code>.${prof === 'hybrid' ? ' Bindings are assigned to the <code>hybrid</code> profile by default.' : ''}`, simple: `It is written down in .cdsrc-private.json, under the name ${prof}.` });
  if (!run) {
    S.push({ at: 'user:back', token: { title: 'output', meta: '[bind]', pill: 'done', lines: ['Saving bindings to', '.cdsrc-private.json', `in profile ${prof}.`] }, tables: { cf: { rows } }, file: 'log', code: ['Saving bindings'],
      cap: `Done. To use it, run with the same profile: <code>cds watch --profile ${prof}</code>.`, simple: `Done. Start your app with --profile ${prof} to use it.` });
    return { steps: S, outcome: `Done: saved in profile ${prof}`, scene };
  }
  S.push({ at: 'user', route: 'direct', token: { title: `cds watch --profile ${run}`, meta: 'command', pill: 'cds watch', lines: [`$ cds watch --profile ${run}`] }, notes: { keep: `Profile ${prof}` }, tables: { cf: { rows } }, file: 'term', code: [`cds watch --profile ${run}`],
    cap: `Now you run the app locally with profile <code>${run}</code>.`, simple: `Now you start your app with the name ${run}.` });
  if (run !== prof) {
    S.push({ at: 'keep', token: { title: `profile ${run}`, meta: 'no bindings', pill: 'none', lines: [`bindings are in [${prof}]`, `not in [${run}]`] }, notes: { keep: `Only [${prof}]` }, tables: { cf: { rows } }, file: 'rc', code: [`"[${prof}]"`],
      cap: `The binding was created with profile <code>${prof}</code>. You have to use the same profile name for hybrid testing to correctly resolve any bindings you\'ve created with this profile.`, simple: `The connection was saved under ${prof}, so the name ${run} finds nothing.` });
    S.push({ at: 'user:back', token: { title: 'not resolved', meta: `profile ${run}`, pill: 'not used', lines: [`the [${prof}] bindings`, 'are not resolved'] }, tables: { cf: { rows } }, file: 'term', code: [],
      cap: `The bindings in <code>[${prof}]</code> are not resolved, and Cloud Foundry isn't asked. What the app uses instead depends on its other configuration, which this example doesn't model. Run <code>cds watch --profile ${prof}</code> to use them.`, simple: `The cloud connection saved under ${prof} isn't used. Use --profile ${prof}.` });
    return { steps: S, outcome: `Not used: bindings are in profile ${prof}`, scene };
  }
  S.push({ at: 'ask', token: { title: 'binding', meta: `[${prof}]`, pill: prof, lines: [['instance', `'${v.inst}'`], ...(ups ? [] : [['key', `'${key}'`]])] }, tables: { cf: { rows } }, file: 'rc', code: [`"[${prof}]"`],
    cap: `The bindings of profile <code>${prof}</code> say where the credentials are. This requires you to be logged in to the right Cloud Foundry API endpoint.`, simple: 'It reads where the password is kept. You must be logged in to Cloud Foundry.' });
  S.push({ at: 'cf', token: { title: ups ? 'credentials' : 'service key', meta: 'read', pill: ups ? 'ups' : 'key', lines: [ups ? v.inst : key] }, tables: { cf: { rows, hi: [ups ? v.inst : key] } }, file: 'rc', code: [],
    cap: 'The credentials are downloaded from the space that was targeted when <code>cds bind</code> was called.', simple: 'It fetches the password from Cloud Foundry.' });
  S.push({ at: 'cf:back', token: { title: 'credentials', meta: 'downloaded', pill: 'credentials', lines: ups ? ['…'] : [['host', "'bdb9…hanacloud.ondemand.com'"], ['port', "'443'"], ['password', "'abc...xyz'"]] }, tables: { cf: { rows } }, file: 'term', code: [],
    cap: 'The credentials come back, for this run only.', simple: 'The password comes back, just for this run.' });
  S.push({ at: 'user:back', token: { title: 'running', meta: 'localhost', pill: 'running', lines: ['local server', 'with cloud bindings'] }, tables: { cf: { rows } }, file: 'term', code: [],
    cap: 'Your local app runs with the cloud service, and no credentials were stored on your disk.', simple: 'Your app runs on your computer with the real cloud service.' });
  return { steps: S, outcome: 'Done: running with cloud bindings', scene };
}

const BD_DEFAULTS = { service: 'db', inst: 'bookshop-db', key: '', forProf: '', runProf: '' };
const BD_PRESETS = [
  { label: 'Bind db', values: {}, expect: 'Done: saved in profile hybrid', note: 'A key is created, and only where to find the credentials is saved.' },
  { label: 'Leave out db', values: { service: '' }, expect: 'Done: saved in profile hybrid', note: '<code>db</code> is the default for kind <code>hana</code>.' },
  { label: 'Name a key', values: { key: 'my-db-key' }, expect: 'Done: saved in profile hybrid', note: 'A key after a colon: <code>--to bookshop-db:my-db-key</code>.' },
  { label: 'User-provided service', values: { service: 'my', inst: 'bookshop-ups' }, expect: 'Done: saved in profile hybrid', note: 'The name <code>my</code> matches the <code>requires</code> configuration.' },
  { label: 'Bind, then run', values: { runProf: 'hybrid' }, expect: 'Done: running with cloud bindings', note: 'Same profile: the bindings resolve.' },
  { label: 'Profile mismatch', values: { forProf: 'test', runProf: 'hybrid' }, expect: 'Not used: bindings are in profile test', note: 'You have to use the same profile name to resolve the bindings.' },
  { label: '--for test, run test', values: { forProf: 'test', runProf: 'test' }, expect: 'Done: running with cloud bindings', note: 'Same profile name, so it works.' },
];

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
      code.setCode('term', TERM[k] || TERM.managed);
      code.setCode('log', LOG[k === 'ups' ? 'ups' : 'managed']);
      code.setCode('rc', RC);
    },
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Change the service, instance, key and profiles',
      intro: 'Build a <code>cds bind</code> command, optionally run <code>cds watch --profile …</code> after it, and watch what gets saved and whether the bindings resolve.',
      fields: [
        { id: 'service', label: 'Local service name', type: 'text', hint: 'db, or empty; my for the user-provided service' },
        { id: 'inst', label: '<code>--to</code> instance', type: 'select', options: ['bookshop-db', 'bookshop-ups'] },
        { id: 'key', label: 'Service key (after a colon)', type: 'text', hint: 'Empty: cds bind creates one' },
        { id: 'forProf', label: '<code>--for</code> profile', type: 'text', hint: 'Empty: hybrid' },
        { id: 'runProf', label: 'Then run <code>cds watch --profile</code>', type: 'text', hint: 'Empty: don\'t run' },
      ],
      defaults: BD_DEFAULTS,
      presets: BD_PRESETS,
      run: simulateBind,
      labCode(code, r, v) {
        const ups = v.inst === 'bookshop-ups';
        const svc = String(v.service).trim() || 'db';
        code.setCode('term', termFor(v));
        code.setCode('log', LOG[ups ? 'ups' : 'managed'].replace(/profile hybrid/g, `profile ${String(v.forProf).trim() || 'hybrid'}`).replace(/bookshop-db-key/g, String(v.key).trim() || 'bookshop-db-key'));
        code.setCode('rc', rcFor(String(v.forProf).trim() || 'hybrid', svc, v.inst, String(v.key).trim() || 'bookshop-db-key', ups));
      },
      challenges: [
        { id: 'bd-own-key', title: 'Use your own service key',
          task: 'The space already has a service key <code>my-db-key</code> for <code>bookshop-db</code>. Bind <code>db</code> with that key instead of a new one, then run the app with the binding.',
          start: {}, outcome: 'Done: running with cloud bindings',
          check: (v) => (String(v.key).trim() === 'my-db-key' ? true : 'Use the key my-db-key.'),
          hint: 'You can specify a different key after a colon: <code>--to bookshop-db:my-db-key</code>.',
          solution: { key: 'my-db-key', runProf: 'hybrid' },
          done: 'With a key after a colon, no key is created. Running with the same profile, <code>hybrid</code> by default, resolves the binding and downloads the credentials from that key.' },
        { id: 'bd-profile', title: 'Fix the profile mismatch',
          task: 'The binding is stored with <code>--for test</code>, but the app is started with <code>--profile hybrid</code>, so it isn\'t used. Make it resolve, keeping the binding in profile <code>test</code>.',
          start: { forProf: 'test', runProf: 'hybrid' }, outcome: 'Done: running with cloud bindings',
          check: (v) => (String(v.forProf).trim() === 'test' ? true : 'Keep the binding in profile test.'),
          hint: 'Which profile name does <code>cds watch</code> need?',
          solution: { runProf: 'test' },
          done: 'You have to use the same profile name for hybrid testing to correctly resolve any bindings you\'ve created with this profile: <code>cds watch --profile test</code>.' },
        { id: 'bd-ups', title: 'Bind a user-provided service',
          task: 'Bind the user-provided service <code>bookshop-ups</code>. The command can\'t run yet.',
          start: { inst: 'bookshop-ups', service: '' }, outcome: 'Done: saved in profile hybrid',
          check: (v) => (v.inst === 'bookshop-ups' ? true : 'Bind bookshop-ups.'),
          hint: 'The service name has to match the one used in the <code>requires</code> configuration, here <code>my</code>.',
          solution: { service: 'my' },
          done: '<code>cds bind my --to bookshop-ups</code> binds the service <code>my</code> to the user-provided service instance. The service name <code>my</code> has to match the service name used in the CDS <code>requires</code> service configuration.' },
      ],
    },
    quiz: [
      { q: 'What does <code>cds bind</code> write to <code>.cdsrc-private.json</code>?', options: ['The database password', 'Where the credentials can be obtained'], answer: 1,
        why: 'capire: only the information about where the credentials can be obtained is stored on your machine.' },
      { q: 'You run <code>cds bind db --to bookshop-db</code> and name no key. What happens?', options: ['It fails', 'A key bookshop-db-key is created'], answer: 1,
        why: 'If no service key for your service <code>&lt;srv&gt;</code> is specified, a <code>&lt;srv&gt;-key</code> is automatically created.' },
      { q: 'You bound with <code>--for test</code>. Which command uses that binding?', options: ['cds watch --profile hybrid', 'cds watch --profile test'], answer: 1,
        why: 'You have to use the same profile name for hybrid testing to correctly resolve any bindings you\'ve created with this profile.' },
      { q: 'When are the credentials downloaded?', options: ['Once, by cds bind', 'When you run with the profile, for example cds watch --profile hybrid'], answer: 1,
        why: 'Running with the bindings resolves them: the credentials are downloaded from the service key of the targeted org and space.' },
    ],
    quizHref: BD_HREF,
  });
}
