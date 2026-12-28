// Scene: CAP Operator plugin (@cap-js/cap-operator-plugin). The developer adds a helm chart for
// the CAP Operator with cds add cap-operator, cds build completes it with the predefined
// templates, the plugin generates runtime-values.yaml, and helm deploys the CAP Operator
// resources to the cluster. Model: capire plugins (#cap-operator-plugin) and the plugin's README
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


const CAP = 'https://cap.cloud.sap/docs/plugins/#cap-operator-plugin';
const RM = 'https://github.com/cap-js/cap-operator-plugin#readme';
const TPL = ['_helpers.tpl', 'domain.yaml', 'cap-operator-cros.yaml', 'service-binding.yaml', 'service-instance.yaml'];
const OPT = { basic: '', templates: ' --with-templates', configurable: ' --with-configurable-templates', service: ' --with-service-only' };

function cli(o) {
  return `npm add @cap-js/cap-operator-plugin -D
cds add cap-operator${OPT[o.opt]}${o.force ? ' --force' : ''}
${o.opt === 'basic' || o.opt === 'service' ? 'cds build' : '# templates already in chart/: cds build can be skipped'}
npx cap-op-plugin generate-runtime-values --with-input-yaml input.yaml
helm upgrade -i -n <namespace> <release-name> <project-path>/gen/chart -f <project-path>/chart/runtime-values.yaml`;
}

function input(o) {
  return `appName: ${o.appName}
capOperatorSubdomain: cap-op
clusterDomain: ${o.clusterDomain}
providerSubaccountId: da37c8e0-74d4-abcd-b5e2-sd8f7d8f7d8f
hanaInstanceId: 46e285d9-abcd-4c7d-8ebb-502sd8f7d8f7d
imagePullSecret: regcred`;
}

const ACTORS = [
  { id: 'user', kind: 'app', icon: 'terminal', title: 'Developer', sub: 'terminal', outCaption: 'Runs', inCaption: 'Deployed', grow: 1, min: 180,
    info: { what: 'You, in your project folder. The plugin needs <code>@sap/cds-dk</code> 9 or higher.', like: 'A builder with the plans, about to order the scaffolding.', href: RM } },
  { id: 'srv', kind: 'service', title: 'cap-operator-plugin', sub: '@cap-js/cap-operator-plugin', grow: 2.4,
    info: { what: 'The plugin generates the helm chart with the CAP Operator resources for your application, which you would otherwise have to write by hand.',
      like: 'A kit that turns your plans into the forms the site manager needs.',
      capire: 'This is where the CAP Operator plugin is very useful, as it provides an easy way to generate such a helm chart, which can be easily modified.', href: CAP },
    stations: [
      { id: 'add', title: 'cds add', code: 'chart/', does: 'Adds the chart folder',
        info: { what: 'Creates a <code>chart</code> folder with <code>Chart.yaml</code>, <code>values.schema.json</code> and <code>values.yaml</code>. The <code>templates</code> folder is missing on purpose, unless you add <code>--with-templates</code> or <code>--with-configurable-templates</code>.',
          like: 'Filling in the order form, without the standard drawings yet.', href: RM } },
      { id: 'build', title: 'cds build', code: 'gen/chart', does: 'Adds the predefined templates',
        info: { what: 'During <code>cds build</code>, the plugin generates the final helm chart in <code>gen</code>, including the predefined <code>templates</code> folder. Files of yours in <code>chart/templates</code> with the same names are used instead.',
          like: 'Attaching the standard drawings to the order.', href: RM } },
      { id: 'rt', title: 'runtime values', code: 'cap-op-plugin', does: 'Writes runtime-values.yaml',
        info: { what: 'Environment-specific values for deployment. <code>appName</code>, <code>capOperatorSubdomain</code>, <code>clusterDomain</code> and <code>providerSubaccountId</code> are mandatory; <code>appName</code> may only use lower-case letters, digits and hyphens.',
          like: 'Writing the site address and permit number on the order.', href: RM } },
    ] },
  { id: 'db', kind: 'db', icon: 'cluster', title: 'Project and cluster', sub: 'chart files, then K8s', grow: 1.7, min: 250, inCaption: 'helm upgrade', outCaption: 'Running',
    info: { what: 'The chart files in your project, and, after <code>helm upgrade</code>, the CAP Operator resources in your Kubernetes cluster. From there, the CAP Operator runs the application.',
      like: 'The paperwork in your folder, and the scaffolding on site.',
      capire: 'The CAP Operator manages and automates the lifecycle operations involved in running multitenant CAP applications on Kubernetes (K8s) clusters.', href: CAP },
    table: { name: 'chart files', key: 'file', columns: ['file', 'from'], rows: [], empty: 'No chart yet',
      info: { what: 'What the plugin writes into your project: the chart folder, the final chart in gen, and runtime-values.yaml.', like: 'The paperwork folder.' } } },
];
const SECOND = { actor: 'db', name: 'cluster', key: 'resource', columns: ['resource', 'from'], rows: [], empty: 'Nothing deployed',
  info: { what: 'CAP Operator custom resources such as CAPApplication and CAPApplicationVersion, defined in templates/cap-operator-cros.yaml.', like: 'The scaffolding on site.' } };

function simulate(o) {
  const files = { cli: cli(o), input: input(o) };
  const steps = [];
  if (o.exists && !o.force) throw new LabError('The chart folder already exists. The README documents --force to overwrite it; what happens without it isn\'t described, so it isn\'t modelled. Turn on --force.');
  const app = String(o.appName ?? '').trim();
  const dom = String(o.clusterDomain ?? '').trim();
  const g = { user: { title: `cds add cap-operator${OPT[o.opt]}` } };
  const base = [{ file: 'chart/Chart.yaml', from: 'cds add' }, { file: 'chart/values.schema.json', from: 'cds add' }, { file: 'chart/values.yaml', from: 'cds add' }];
  const withTpl = o.opt === 'templates' ? TPL.map((t) => ({ file: `chart/templates/${t}`, from: 'cds add' }))
    : o.opt === 'configurable' ? [{ file: 'chart/templates/cap-operator-cros.yaml', from: 'cds add' }] : [];
  const added = [...base, ...withTpl];
  const T = (rows, x = {}, c = [], y = {}) => ({ tables: { db: { rows, ...x } }, tables2: { rows: c, ...y } });
  steps.push({ at: 'user', token: { title: 'terminal', meta: 'cds add', pill: 'cds add', lines: ['npm add @cap-js/cap-operator-plugin -D', `cds add cap-operator${OPT[o.opt]}${o.force ? ' --force' : ''}`], em: [1] }, ...T([]), file: 'cli', code: ['cds add cap-operator'],
    cap: `You add the plugin as a dev dependency and run <code>cds add cap-operator${OPT[o.opt]}</code>${o.force ? '; <code>--force</code> overwrites the existing chart folder' : ''}.`, simple: 'You ask the kit to prepare the deployment papers.' });
  const addCap = { basic: 'A <code>chart</code> folder with three files. The templates folder is missing on purpose: push only these three files to your repository.', templates: 'With <code>--with-templates</code>, the templates folder is added right away, so you can modify the predefined templates for more complex scenarios.', configurable: 'With <code>--with-configurable-templates</code>, all CAP Operator resource configurations are in <code>templates/cap-operator-cros.yaml</code>, so you can use template functions there.', service: 'With <code>--with-service-only</code>, the chart supports a tenant-independent, service-only application, with only service-related configuration.' }[o.opt];
  steps.push({ at: 'add', token: { title: 'chart', meta: o.opt, pill: `${added.length} files`, lines: added.slice(0, 4).map((f) => f.file).concat(added.length > 4 ? [`… ${added.length - 4} more`] : []) }, ghosts: g, notes: { add: 'Chart added' }, ...T(added, { fresh: added.map((f) => f.file) }), file: 'cli', code: ['cds add cap-operator'],
    cap: addCap, simple: 'The order form is in your folder.' });
  const needsBuild = o.opt === 'basic' || o.opt === 'service';
  const gen = needsBuild ? [{ file: 'gen/chart/templates/…', from: 'cds build' }] : [];
  const afterBuild = [...added, ...gen];
  steps.push({ at: 'build', token: { title: 'cds build', meta: needsBuild ? 'gen/chart' : 'skipped', pill: needsBuild ? 'build' : 'skip', lines: needsBuild ? ['gen/chart', '+ predefined templates/'] : ['templates already in chart/', 'cds build can be skipped'] }, ghosts: g, notes: { add: 'Chart added', build: needsBuild ? 'Templates added' : 'Not needed' }, ...T(afterBuild, { fresh: gen.map((f) => f.file) }), file: 'cli', code: [needsBuild ? 'cds build' : '# templates already'],
    cap: needsBuild ? 'During <code>cds build</code>, the plugin generates the final helm chart in <code>gen</code>, including the predefined templates folder.' : 'The chart already contains the templates folder, so the <code>cds build</code> step can be skipped.',
    simple: needsBuild ? 'The standard drawings are attached.' : 'The drawings are already there.' });
  if (!app || !dom) {
    steps.push({ at: 'rt', token: { title: 'runtime values', meta: 'input.yaml', pill: 'error', lines: [!app ? 'appName missing' : 'clusterDomain missing', 'mandatory'], em: [0] }, ghosts: g, notes: { add: 'Chart added', build: needsBuild ? 'Templates added' : 'Not needed', rt: 'Error' }, ...T(afterBuild), file: 'input', code: [!app ? 'appName:' : 'clusterDomain:'],
      cap: '<code>appName</code>, <code>capOperatorSubdomain</code>, <code>clusterDomain</code> and <code>providerSubaccountId</code> are mandatory. The plugin throws an error if they\'re not provided in the input YAML.', simple: 'A required box on the form is empty.' });
    steps.push({ at: 'user:back', token: { title: 'error', meta: 'runtime values', pill: 'error', lines: ['Error: missing runtime value'], em: [0] }, ghosts: g, ...T(afterBuild), file: 'input', code: [],
      cap: 'No runtime-values.yaml, so nothing is deployed.', simple: 'Nothing is deployed yet.' });
    return { steps, outcome: 'Error: missing runtime value', files };
  }
  if (!/^[a-z0-9-]+$/.test(app)) throw new LabError(`appName must consist of lowercase alphanumeric characters and hyphens only (^[a-z0-9-]+$), because it is used as xsappname in the saas-registry. "${app}" doesn't match; how the plugin reports that isn't described, so it isn't modelled.`);
  const rtRows = [...afterBuild, { file: 'chart/runtime-values.yaml', from: 'cap-op-plugin' }];
  steps.push({ at: 'rt', token: { title: 'runtime values', meta: 'input.yaml', pill: 'values', lines: [['appName', app], ['clusterDomain', dom], ['capOperatorSubdomain', 'cap-op']] }, ghosts: g, notes: { add: 'Chart added', build: needsBuild ? 'Templates added' : 'Not needed', rt: 'Written' }, ...T(rtRows, { fresh: ['chart/runtime-values.yaml'] }), file: 'input', code: ['appName:'],
    cap: 'The plugin generates <code>runtime-values.yaml</code> in the chart folder from the input YAML; environment variables from <code>values.yaml</code> are copied over automatically.', simple: 'The site address goes on the order.' });
  const res = o.opt === 'service' ? [{ resource: 'service-only resources', from: 'chart' }] : [{ resource: 'CAPApplication', from: 'cap-operator-cros.yaml' }, { resource: 'CAPApplicationVersion', from: 'cap-operator-cros.yaml' }];
  steps.push({ at: 'db', token: { title: 'helm upgrade', meta: 'cluster', pill: 'helm', lines: ['helm upgrade -i -n <namespace>', '  <release-name> …/gen/chart', '  -f …/chart/runtime-values.yaml'] }, ghosts: g, active: ['rt'], ...T(rtRows, {}, res, { fresh: res.map((r) => r.resource) }), file: 'cli', code: ['helm upgrade'],
    cap: o.opt === 'service' ? 'helm deploys the chart. Service-only applications are tenant-independent; see the CAP Operator docs on services workloads.' : 'helm deploys the chart, and the CAP Operator resources appear in the cluster. By default, CAPApplicationVersion uses the helm release revision as its version.',
    simple: 'The scaffolding goes up on site.' });
  const outcome = { basic: 'Deployed: basic chart', templates: 'Deployed: chart with templates', configurable: 'Deployed: configurable templates', service: 'Deployed: service only' }[o.opt];
  steps.push({ at: 'user:back', token: { title: 'deployed', meta: app, pill: 'running', lines: [outcome.replace('Deployed: ', ''), 'CAP Operator takes over'] }, ghosts: g, ...T(rtRows, {}, res), file: 'cli', code: [],
    cap: 'From here, the CAP Operator manages and automates the lifecycle operations of the multitenant application in the cluster.', simple: 'The app runs, and the operator looks after it.' });
  return { steps, outcome, files };
}

const DEF = { opt: 'basic', exists: false, force: false, appName: 'incidentapp', clusterDomain: 'abc.com' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  basic: run({}),
  templates: run({ opt: 'templates' }),
  configurable: run({ opt: 'configurable' }),
  missing: run({ clusterDomain: '' }),
};

export function mountCapOperator(stage) {
  return mountScene(stage, 'co', {
    actors: ACTORS,
    second: SECOND,
    label: 'From cds add cap-operator to the cluster',
    files: [{ id: 'cli', label: 'terminal', lang: 'text', code: cli(DEF) }, { id: 'input', label: 'input.yaml', lang: 'text', code: input(DEF) }],
    codeLabel: 'Commands and runtime input',
    scenarios: SCEN,
    lab: {
      summary: 'Pick chart options and runtime values, deploy',
      intro: 'Choose how the chart is added and fill the runtime values, then run it and watch the files and the cluster.',
      fields: [
        { id: 'opt', label: 'cds add cap-operator', type: 'select', options: [['basic', '(no option)'], ['templates', '--with-templates'], ['configurable', '--with-configurable-templates'], ['service', '--with-service-only']] },
        { id: 'exists', label: 'A chart folder already exists', type: 'toggle' },
        { id: 'force', label: '--force', type: 'toggle' },
        { id: 'appName', label: 'appName', type: 'text' },
        { id: 'clusterDomain', label: 'clusterDomain', type: 'text' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Basic chart', values: {}, expect: 'Deployed: basic chart', note: 'Templates come in during cds build.' },
        { label: 'With templates', values: { opt: 'templates' }, expect: 'Deployed: chart with templates' },
        { label: 'Configurable templates', values: { opt: 'configurable' }, expect: 'Deployed: configurable templates' },
        { label: 'Service only', values: { opt: 'service' }, expect: 'Deployed: service only' },
        { label: 'Overwrite with --force', values: { exists: true, force: true }, expect: 'Deployed: basic chart' },
        { label: 'Missing clusterDomain', values: { clusterDomain: '' }, expect: 'Error: missing runtime value' },
      ],
      challenges: [
        { id: 'co-tpl', title: 'Edit the templates yourself',
          task: 'You need to change the predefined template files. Add the chart so the templates folder is there from the start.',
          start: {}, outcome: 'Deployed: chart with templates',
          hint: 'There is an option that adds the templates folder initially.', solution: { opt: 'templates' },
          done: 'With --with-templates, the plugin adds the templates folder initially, and you can skip cds build.' },
        { id: 'co-rt', title: 'Complete the runtime values',
          task: 'The deployment stops at the runtime values. Fix the input so it deploys.',
          start: { clusterDomain: '' }, outcome: 'Deployed: basic chart',
          hint: 'clusterDomain is mandatory: the shoot domain of your cluster.', solution: { clusterDomain: 'abc.com' },
          done: 'appName, capOperatorSubdomain, clusterDomain and providerSubaccountId are mandatory.' },
        { id: 'co-force', title: 'Re-create an existing chart',
          task: 'Your project already has a chart folder. Add a fresh basic chart over it and deploy.',
          start: { exists: true }, outcome: 'Deployed: basic chart',
          check: (v) => (v.exists ? true : 'Keep the existing chart folder: overwrite it.'),
          hint: 'The README documents an option that overwrites the existing chart folder.', solution: { exists: true, force: true },
          done: '<code>--force</code> allows you to overwrite the existing chart folder.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'After a plain <code>cds add cap-operator</code>, the templates folder is missing. Why?', options: ['Something went wrong', 'On purpose: cds build adds the predefined templates into gen'], answer: 1,
        why: 'Push only the three chart files to your repository; during cds build, the plugin generates the final helm chart in gen, including the templates folder.' },
      { q: 'Which values are environment-specific and given at deploy time?', options: ['Runtime values in runtime-values.yaml', 'Design-time values in values.yaml'], answer: 0,
        why: 'Design-time values describe services and workloads; runtime values such as domains and the provider subaccount are provided separately at deploy time.' },
      { q: 'What does the CAP Operator itself do?', options: ['Generates the helm chart', 'Manages and automates the lifecycle of multitenant CAP apps on Kubernetes'], answer: 1,
        why: 'The CAP Operator manages the lifecycle; the plugin provides an easy way to generate the helm chart it needs.' },
    ],
    quizHref: CAP,
  });
}
