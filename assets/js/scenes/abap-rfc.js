// Scene: ABAP RFC (@sap/cds-rfc). Your handler connects to the RFC service that cds import
// --from rfc created, calls the function module as an action, and the plugin calls the ABAP
// system with the credentials from .env (local) or the destination (production). Model: capire
// plugins (#abap-rfc), the December 2025 release notes (multitenancy), and the plugin's npm page
// that capire links to.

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


const CAP = 'https://cap.cloud.sap/docs/plugins/#abap-rfc';
const NPM = 'https://www.npmjs.com/package/@sap/cds-rfc';

function handler(o) {
  const call = o.style === 'send'
    ? `await sys.send('${o.fm}', { USERNAME: req.data... })`
    : `await sys.${o.fm}({ USERNAME: req.data... })`;
  return `const cds = require('@sap/cds')
class MyService extends cds.ApplicationService { init() {
   this.on('whateverEvent', async (req) => {

      const sys = await cds.connect.to('SYS') // matches the \`requires...\` entry in package.json
      const userData = ${call}

   })
   return super.init()
}}
module.exports = MyService`;
}

const PKG = `{
  "requires": {
    "SYS": {
      "kind": "rfc",
      "model": "srv/external/SYS",
      "[production]": {
        "credentials": {
          "destination": "SYS"
        }
      }
    }
  }
}`;

const ENV = `# .env (git-ignore it)
cds.requires.SYS.credentials.ashost=
cds.requires.SYS.credentials.client=
cds.requires.SYS.credentials.sysnr=00
cds.requires.SYS.credentials.user=
cds.requires.SYS.credentials.passwd=

# import first:
# cds import --from rfc --as cds --name BAPI_USER_GET_DETAIL --destination SYS`;

const ACTORS = [
  { id: 'user', kind: 'app', title: 'Your code', sub: 'srv/my-service.js', outCaption: 'Calls', inCaption: 'Gets userData', grow: 1, min: 180,
    info: { what: 'A handler in your own service. It connects to the RFC service and calls the action that stands for the function module.',
      like: 'Someone in the new office who needs a file from the old archive.', code: "const sys = await cds.connect.to('SYS')", href: CAP } },
  { id: 'srv', kind: 'service', title: 'SYS', sub: 'kind: rfc, from cds import', grow: 2.3,
    info: { what: 'The remote service that <code>cds import --from rfc</code> set up: a CDS model in <code>srv/external/SYS</code> where the function module is a CDS action, and a <code>requires</code> entry of kind <code>rfc</code> in <code>package.json</code>.',
      like: 'A phone line to the old archive, with the archive\'s forms already printed.',
      capire: 'The @sap/cds-rfc plugin allows you to import the API of RFC-enabled function modules from ABAP systems and to call these functions in your custom code.', href: CAP },
    stations: [
      { id: 'action', title: 'action', code: 'BAPI_USER_GET_DETAIL', does: 'The function module as a CDS action',
        info: { what: 'Typed API: <code>sys.BAPI_USER_GET_DETAIL()</code>. Function modules with ABAP namespaces, like <code>/FOO/BAR</code>, need the generic <code>send</code> API. Prefer named parameters over positional ones.',
          like: 'Filling in the archive\'s request form by field name.', code: "await sys.send('/FOO/BAR', { ... })", href: CAP } },
      { id: 'creds', title: 'credentials', code: '.env or destination', does: 'Finds how to reach the system',
        info: { what: 'Locally, the connection details can come from an <code>.env</code> file (<code>ashost</code>, <code>client</code>, <code>sysnr</code>, <code>user</code>, <code>passwd</code>). In the <code>production</code> profile, the destination <code>SYS</code>, which you create in the BTP cockpit.',
          like: 'The archive\'s phone number: on a sticky note at home, or in the company directory.', href: CAP } },
    ] },
  { id: 'db', kind: 'db', title: 'ABAP system', sub: 'RFC-enabled function modules', icon: 'server', grow: 1.6, min: 260, inCaption: 'RFC call', outCaption: 'Result',
    info: { what: 'Your ABAP system. The plugin calls general RFC-callable function modules and BAPIs there, using the <code>@sap-rfc/node-rfc-library</code> package for the low-level RFC communication.',
      like: 'The old archive that still holds the files.', href: CAP },
    table: { name: 'RFC calls', key: 'n', columns: ['n', 'function', 'via'], rows: [], empty: 'No calls yet',
      info: { what: 'The calls that reach the system in this run, and how the plugin got there.', like: 'The archive\'s visitor log.' } } },
];

function simulate(o) {
  const fm = String(o.fm ?? '').trim().toUpperCase();
  if (!fm) throw new LabError('Name the function module, for example BAPI_USER_GET_DETAIL.');
  const ns = fm.startsWith('/');
  const imported = ['BAPI_USER_GET_DETAIL', '/FOO/BAR'];
  if (!imported.includes(fm)) throw new LabError(`Only imported function modules are in the SYS model here (BAPI_USER_GET_DETAIL and /FOO/BAR). Import ${fm} first with cds import --from rfc --as cds --name ${fm} --destination SYS; what happens with a module that wasn't imported isn't described, so it isn't modelled.`);
  if (o.params === 'positional') throw new LabError('The README says: prefer named parameters over positional ones (sys.FOO_BAR(val1, val2, ...) is "too confusing"). How positional values map to parameters isn\'t described, so this simulation only runs named parameters.');
  if (o.profile === 'development' && !o.env) throw new LabError('Without .env credentials and without a destination, the plugin has no system connection details. What exactly happens then isn\'t described, so it isn\'t modelled. Fill in the .env, or use the production profile.');
  const v = { ...o, fm };
  const files = { js: handler(v) };
  const steps = [];
  const g = { user: { title: ns || v.style === 'send' ? `sys.send('${fm}')` : `sys.${fm}()` } };
  const T = (rows = [], x = {}) => ({ tables: { db: { rows, ...x } } });
  steps.push({ at: 'user', token: { title: 'call', meta: v.style === 'send' ? 'send API' : 'typed API', pill: v.style === 'send' ? 'send' : fm, lines: [v.style === 'send' ? `sys.send('${fm}',` : `sys.${fm}(`, "  { USERNAME: req.data... })"] }, ...T(), file: 'js', code: [v.style === 'send' ? 'sys.send' : `sys.${fm}`],
    cap: `Your handler connects to <code>SYS</code> and calls the function module ${esc(fm)} ${v.style === 'send' ? 'with the generic <code>send</code> API' : 'through the typed API'}, with named parameters.`, simple: 'Your code asks the old system for a user\'s details.' });
  if (ns && v.style === 'typed') {
    steps.push({ at: 'action', token: { title: 'action', meta: 'namespace', pill: 'needs send', lines: [`${fm}`, 'ABAP namespace: use send'], em: [1] }, ghosts: g, notes: { action: 'Use send' }, ...T(), file: 'js', code: [`sys.${fm}`],
      cap: 'Function modules with ABAP namespaces (like <code>/FOO/BAR</code>) need to be called using the generic <code>send</code> API; a name with slashes doesn\'t work as a typed method name.', simple: 'This form has slashes in its name, so it must be sent the other way.' });
    steps.push({ at: 'user:back', token: { title: 'fix', meta: 'send', pill: 'send', lines: [`await sys.send('${fm}', { ... })`] }, ghosts: g, ...T(), file: 'js', code: [`sys.${fm}`],
      cap: 'Switch to <code>sys.send(\'/FOO/BAR\', { ... })</code>.', simple: 'Use send for this one.' });
    return { steps, outcome: 'Needs send', files };
  }
  steps.push({ at: 'action', token: { title: 'action', meta: 'SYS model', pill: fm, lines: [`action ${fm}`, 'from srv/external/SYS'] }, ghosts: g, notes: { action: 'Found' }, ...T(), file: 'pkg', code: ['"model": "srv/external/SYS"'],
    cap: `The function module is represented as a CDS action in the imported model <code>srv/external/SYS</code>.`, simple: 'The form for this request is on file.' });
  const prod = o.profile === 'production';
  steps.push({ at: 'creds', token: { title: 'credentials', meta: prod ? 'destination' : '.env', pill: prod ? 'SYS' : '.env', lines: prod ? ['[production]', 'destination: SYS'] : ['ashost, client, sysnr=00,', 'user, passwd'] }, ghosts: g, notes: { action: 'Found', creds: prod ? 'Destination SYS' : 'From .env' }, ...T(), file: prod ? 'pkg' : 'env', code: prod ? ['"destination": "SYS"'] : ['credentials.ashost'],
    cap: prod ? 'In the production profile, the credentials come from the destination <code>SYS</code>, created in the BTP cockpit with the system details.' : 'Locally, when the system is reachable from your network, the connection details come from <code>.env</code>, so no destination is needed. Keep that file out of git.',
    simple: prod ? 'The phone number comes from the company directory.' : 'The phone number is on a sticky note on your desk.' });
  const row = { n: 1, function: fm, via: prod ? 'destination SYS' : '.env credentials' };
  steps.push({ at: 'db', token: { title: 'RFC', meta: 'ABAP', pill: 'RFC', lines: [`${fm}`, 'USERNAME: …'] }, ghosts: g, active: ['creds'], ...T([row], { fresh: [1] }), file: 'js', code: [v.style === 'send' ? 'sys.send' : `sys.${fm}`],
    cap: 'The plugin calls the function module in the ABAP system over RFC.', simple: 'The call reaches the old system.' });
  steps.push({ at: 'user:back', token: { title: 'userData', meta: 'result', pill: 'result', lines: ['{ …export parameters… }'] }, ghosts: g, ...T([row]), file: 'js', code: ['const userData'],
    cap: 'The result comes back to your handler as <code>userData</code>.', simple: 'The user\'s details come back.' });
  return { steps, outcome: prod ? 'Called via destination' : 'Called via .env', files };
}

const DEF = { fm: 'BAPI_USER_GET_DETAIL', style: 'typed', params: 'named', profile: 'development', env: true };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  local: run({}),
  prod: run({ profile: 'production' }),
  ns: run({ fm: '/FOO/BAR', style: 'send' }),
  nstyped: run({ fm: '/FOO/BAR' }),
};

export function mountAbapRfc(stage) {
  return mountScene(stage, 'rf', {
    actors: ACTORS,
    label: 'Calling an ABAP function module from CAP',
    files: [{ id: 'js', label: 'srv/my-service.js', lang: 'js', code: handler(DEF) }, { id: 'pkg', label: 'package.json', lang: 'js', code: PKG }, { id: 'env', label: '.env', lang: 'text', code: ENV }],
    codeLabel: 'Handler, service configuration and credentials',
    scenarios: SCEN,
    lab: {
      summary: 'Change the call and the profile, see how it goes out',
      intro: 'BAPI_USER_GET_DETAIL and /FOO/BAR are imported into SYS. Choose the module, how you call it and where the credentials come from.',
      fields: [
        { id: 'fm', label: 'Function module', type: 'text' },
        { id: 'style', label: 'Call style', type: 'select', options: [['typed', 'typed: sys.NAME({ ... })'], ['send', "generic: sys.send('NAME', { ... })"]] },
        { id: 'params', label: 'Parameters', type: 'select', options: [['named', 'named { USERNAME: ... }'], ['positional', 'positional (val1, val2, ...)']] },
        { id: 'profile', label: 'Profile', type: 'select', options: ['development', 'production'] },
        { id: 'env', label: '.env holds the system credentials', type: 'toggle' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Local, typed call', values: {}, expect: 'Called via .env' },
        { label: 'Production', values: { profile: 'production' }, expect: 'Called via destination', note: 'The destination SYS is created in the BTP cockpit.' },
        { label: 'Namespaced, send', values: { fm: '/FOO/BAR', style: 'send' }, expect: 'Called via .env' },
        { label: 'Namespaced, typed', values: { fm: '/FOO/BAR' }, expect: 'Needs send' },
        { label: 'Generic send for a BAPI', values: { style: 'send' }, expect: 'Called via .env', note: 'send works for any module.' },
      ],
      challenges: [
        { id: 'rf-ns', title: 'Call a namespaced module',
          task: 'Call <code>/FOO/BAR</code> so that it reaches the ABAP system.',
          start: { fm: '/FOO/BAR' }, outcome: 'Called via .env',
          hint: 'A name with slashes can\'t be a method name.', solution: { fm: '/FOO/BAR', style: 'send' },
          done: 'Function modules with ABAP namespaces need to be called using the generic send API.' },
        { id: 'rf-prod', title: 'No passwords in files',
          task: 'Call BAPI_USER_GET_DETAIL without any credentials in .env.',
          start: {}, outcome: 'Called via destination',
          check: (v) => (!v.env ? true : 'Turn off the .env credentials.'),
          hint: 'Which profile uses the destination?', solution: { env: false, profile: 'production' },
          done: 'The destination name is configured for cloud deployments with the production profile.' },
        { id: 'rf-send', title: 'The generic way for a BAPI',
          task: 'Call BAPI_USER_GET_DETAIL locally, not through its typed method but through the generic API.',
          start: {}, outcome: 'Called via .env',
          check: (v) => (v.style === 'send' && String(v.fm).trim().toUpperCase() === 'BAPI_USER_GET_DETAIL' ? true : 'Keep BAPI_USER_GET_DETAIL and use the generic call style.'),
          hint: 'The README shows a second call style next to the typed API.', solution: { style: 'send' },
          done: 'The typed API <code>sys.BAPI_USER_GET_DETAIL()</code> is the convenient one; <code>sys.send(name, { ... })</code> is the generic API, required for modules with ABAP namespaces.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'How is an imported function module represented in CDS?', options: ['As an entity', 'As a CDS action', 'As an event'], answer: 1,
        why: 'cds import writes srv/external/SYS/SYS.cds, where the function module itself is represented as a CDS action that your code calls at runtime.' },
      { q: 'How do you call <code>/FOO/BAR</code>?', options: ['sys./FOO/BAR()', "sys.send('/FOO/BAR', { ... })"], answer: 1,
        why: 'Function modules with ABAP namespaces need to be called using the generic send API.' },
      { q: 'Where do the credentials come from in production?', options: ['The .env file', 'The destination SYS'], answer: 1,
        why: 'The import adds a [production] credentials entry with destination SYS; you create that destination in the BTP cockpit.' },
      { q: 'Can @sap/cds-rfc be used in multitenant apps?', options: ['Yes, since the December 2025 release', 'No'], answer: 0,
        why: 'December 2025 release notes: the Node.js plugin @sap/cds-rfc now supports multitenancy.' },
    ],
    quizHref: CAP,
  });
}
