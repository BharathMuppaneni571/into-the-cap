// Scene: deploying a CAP Node.js project to SAP BTP Kyma Runtime, as capire's "Deploy to Kyma"
// guide describes it: cds add kyma adds the CAP Helm chart, cds up -2 k8s builds with
// cds build --production, creates container images with Cloud Native Buildpacks (pack build) and
// installs the chart with helm upgrade --install. Follows capire, guides/deploy/to-kyma.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const KY = 'https://cap.cloud.sap/docs/guides/deploy/to-kyma';

const TERMINAL = `cds init bookshop --nodejs --add sample && cd bookshop
cds add hana,xsuaa

cds add kyma

cds up -2 k8s [ -n <your-namespace> ]`;

const UP = `cds add kyma # if not already done

# If package-lock.json doesn't exist
npm i --package-lock-only

# Build tasks
cds build --production

# Buildpack commands
pack build bookshop-srv:latest --path gen/srv --builder builder-jammy-base --env BP_NODE_RUN_SCRIPTS=""

# Final assembly and deployment, e.g.
helm upgrade --install bookshop ./gen/chart --namespace bookshop --wait --wait-for-jobs --timeout=10m
kubectl rollout status deployment bookshop-srv --timeout=8m`;

function valuesYaml(v) {
  const ff = v.ffValues ? `
${v.ffName}:
  serviceOfferingName: feature-flags
  servicePlanName: lite
` : '';
  const bind = v.ffBind ? `
  bindings:
    ${v.ffName}:
      serviceInstanceName: ${v.ffName}` : '';
  return `# Secret name to access container registry, only for private registries
imagePullSecret:
  name: <docker-secret>

# Kubernetes cluster ingress domain (used for application URLs)
domain: <cluster-domain>

# Container image registry where to pull the image from
image:
  registry: <registry-server>
${ff}
srv:${bind}
  # Map of additional env variables
  env:
    MY_ENV_VAR: ${v.env}`;
}
function chartYaml(v) {
  return `dependencies:
  ...${v.ffDep ? `
  - name: service-instance
    alias: feature-flags
    version: 0.1.0` : ''}`;
}

const ACTORS = [
  { id: 'term', kind: 'app', title: 'Your terminal', sub: 'bookshop project', outCaption: 'Runs a command', inCaption: 'Log output', grow: 0.9, min: 190,
    info: { what: 'Your project and the terminal where you run <code>cds add kyma</code> once and <code>cds up -2 k8s</code> for each deployment. Docker, <code>kubectl</code>, <code>pack</code> and <code>helm</code> are installed, and your cluster\'s Kubernetes configuration is in <code>$HOME/.kube/config</code>.',
      like: 'Your workshop, where you pack the parts and write the assembly plan.',
      capire: 'Download the Kubernetes configuration from SAP BTP and move it to <em>$HOME/.kube/config</em>.', href: `${KY}#prerequisites` } },
  { id: 'tools', kind: 'service', title: 'CAP and K8s tools', sub: '@sap/cds-dk, pack, helm', grow: 3.2,
    info: { what: 'The tools <code>cds up -2 k8s</code> runs for you: <code>cds build</code>, Cloud Native Buildpacks via <code>pack</code>, and <code>helm</code>.',
      like: 'The packing line: cut the parts, box them, then ship them with the plan.',
      capire: 'Deploying apps on the SAP BTP Kyma Runtime requires two main artifact types: Container Images and Kubernetes Resources.', href: `${KY}#overview` },
    stations: [
      { id: 'add', title: 'cds add kyma', code: 'writes chart/', does: 'Adds the CAP Helm chart',
        info: { what: 'Adds CAP\'s configurable Helm chart to a <code>chart</code> folder. You are asked for a Kyma cluster domain and your container registry name.',
          like: 'Fitting the shipping crate and writing the assembly plan once.',
          capire: 'CAP provides a configurable Helm chart for Node.js and Java applications, which can be added like so:', code: 'cds add kyma', href: `${KY}#add-cap-helm-charts` } },
      { id: 'build', title: 'cds build', code: 'writes gen/', does: 'Builds gen/srv and gen/chart',
        info: { what: 'Builds the app for production into <code>gen/srv</code>, and copies the chart to <code>gen/chart</code> with the templates for Kubernetes resources.',
          like: 'Cutting and labelling the parts.',
          capire: 'Files from the <em>chart</em> folder are copied to <em>gen/chart</em>.', code: 'cds build --production', href: `${KY}#add-cap-helm-charts` } },
      { id: 'pack', title: 'pack build', code: 'container images', does: 'Packs the app into container images',
        info: { what: 'Creates container images with Cloud Native Buildpacks, which go to your container registry. Checksums detect changes in your code: only then are images rebuilt, and the checksums show up in the image tags.',
          like: 'Boxing the parts, with a seal that shows whether anything inside changed.',
          capire: 'This command uses checksums to detect changes in your code. If any modifications are found, it automatically triggers a rebuild. The checksums are reflected in the Docker image tags.', href: `${KY}#build-and-deploy` } },
      { id: 'helm', title: 'helm upgrade', code: '--install gen/chart', does: 'Installs the chart in your namespace',
        info: { what: 'Installs or upgrades the chart in your namespace: it creates the service instances and the workloads, whose pods pull the images from the registry.',
          like: 'Shipping the plan: the crew at the site sets everything up from it.',
          capire: 'You can change the configuration of CAP Helm charts by editing the <em>chart/values.yaml</em> file.', code: 'helm upgrade --install bookshop ./gen/chart --namespace bookshop --wait --wait-for-jobs --timeout=10m', href: `${KY}#configure-helm-chart` } },
    ] },
  { id: 'k8s', kind: 'db', title: 'Kyma cluster', sub: 'your namespace', grow: 1.6, min: 270, inCaption: 'Helm release', outCaption: 'Rollout',
    info: { what: 'Your namespace in the SAP BTP Kyma Runtime. The Helm release creates service instances of SAP BTP services and the workloads, whose pods pull the previously created images.',
      like: 'The building site where the parts are put together.',
      capire: 'You can run your CAP application in the SAP BTP Kyma Runtime, the SAP-managed offering for the Kyma project.', href: KY },
    table: { name: 'Release bookshop', key: 'name', columns: ['name', 'kind', 'detail'], rows: [],
      info: { what: 'What the release holds: the <code>srv</code> workload with its image and environment, the <code>hana-deployer</code>, and the service instances from <code>values.yaml</code>.', like: 'The list of what has been built on site.' } } },
];

const BASE = (v, tag) => [
  { name: 'srv', kind: 'workload', detail: `${tag}, MY_ENV_VAR=${v.env}` },
  { name: 'hana-deployer', kind: 'workload', detail: 'HDI content' },
  { name: 'xsuaa', kind: 'service instance', detail: 'built-in' },
  { name: 'hana', kind: 'service instance', detail: 'built-in' },
];

function simulate(v) {
  if (!['add', 'up'].includes(v.command)) throw new LabError('Pick one of the commands offered.');
  const S = [];
  const files = { title: 'chart/', lines: ['values.yaml', 'Chart.yaml', 'values.schema.json'] };
  if (v.command === 'add') {
    S.push({ at: 'term', token: { title: 'cds add kyma', meta: 'once', pill: 'cds add kyma', lines: ['cds add kyma'] }, tables: { k8s: { rows: [], empty: 'Nothing deployed yet' } }, dim: ['build', 'pack', 'helm'], file: 'term', code: [4],
      cap: 'The project already uses SAP HANA and XSUAA (<code>cds add hana,xsuaa</code>). Now you add CAP\'s configurable Helm chart.', simple: 'You add the deployment plan for Kyma to the project.' });
    S.push({ at: 'add', token: { title: 'prompts', meta: 'asked once', pill: 'questions', lines: [['domain', '<cluster-domain>'], ['registry', '<registry-server>']] }, tables: { k8s: { rows: [], empty: 'Nothing deployed yet' } }, dim: ['build', 'pack', 'helm'], notes: { add: 'Asks you' }, file: 'values', code: ['domain:', 'registry:'],
      cap: 'You will be asked to provide a Kyma cluster domain and your container registry name.', simple: 'It asks where your cluster lives and where your images go.' });
    S.push({ at: 'add', token: { ...files, meta: 'written', pill: 'chart/', em: [0, 1] }, tables: { k8s: { rows: [], empty: 'Nothing deployed yet' } }, dim: ['build', 'pack', 'helm'], notes: { add: 'chart/ written' }, file: 'values', code: [],
      cap: 'The chart folder gets <code>values.yaml</code>, the default configuration of the chart, <code>Chart.yaml</code>, the chart metadata, and <code>values.schema.json</code>, the JSON Schema for <code>values.yaml</code>.', simple: 'Three files describe how the app runs on Kyma.' });
    S.push({ at: 'term:back', route: 'direct', ghosts: { add: files }, dim: ['build', 'pack', 'helm'], token: { title: 'done', meta: 'cds add kyma', pill: 'ready', lines: ['next: cds up -2 k8s'] }, tables: { k8s: { rows: [], empty: 'Nothing deployed yet' } }, file: 'term', code: [6],
      cap: 'Running <code>cds build</code> now creates a <code>gen/chart</code> folder. Edits you make to <code>chart/values.yaml</code> and <code>chart/Chart.yaml</code> are kept if you run <code>cds add kyma</code> again.', simple: 'Ready. Next, you deploy.' });
    return { steps: S, outcome: 'Chart added: values.yaml, Chart.yaml, values.schema.json', values: valuesYaml(v), chart: chartYaml(v) };
  }
  if (!v.docker) throw new LabError('First, ensure the Docker daemon is running, for example by starting Docker Desktop. That\'s capire\'s first step before cds up -2 k8s.');
  const ff = v.ffDep || v.ffValues || v.ffBind;
  if (ff) {
    const name = String(v.ffName || '').trim();
    if (!(v.ffDep && v.ffValues && v.ffBind)) throw new LabError('To create and bind an arbitrary service, capire has two steps: an entry in the dependencies array of chart/Chart.yaml, and the service configuration and binding in chart/values.yaml. Switch on all three, or none.');
    if (name !== 'feature-flags') throw new LabError('The alias property in dependencies must match the property added in the root of chart/values.yaml and the value of serviceInstanceName in the binding. The alias here is feature-flags.');
  }
  const first = v.deploy === 'first';
  const rebuild = first || v.code;
  const g = { add: files };
  const oldTag = 'bookshop-srv:<checksum 1>';
  const tag = rebuild && !first ? 'bookshop-srv:<checksum 2>' : oldTag;
  const before = first ? [] : BASE({ env: v.oldEnv ?? '1' }, oldTag);
  const t0 = first ? { k8s: { rows: [], empty: 'Nothing deployed yet' } } : { k8s: { rows: before } };
  S.push({ at: 'term', ghosts: g, dim: ['add'], token: { title: 'cds up', meta: 'to k8s', pill: 'cds up -2 k8s', lines: ['cds up -2 k8s', ['docker', 'running']] }, tables: t0, file: 'term', code: [6],
    cap: first ? 'With the Docker daemon running, you deploy with <code>cds up -2 k8s</code>. It installs app dependencies and runs the build tasks.' : 'You deploy again with the same command.',
    simple: first ? 'You send the app to Kyma with one command.' : 'You send the app to Kyma again.' });
  S.push({ at: 'build', ghosts: g, dim: ['add'], notes: { add: 'Done before' }, token: { title: 'gen/', meta: 'build tasks', pill: 'gen/', lines: ['gen/srv', 'gen/chart', '  templates/', '  NOTES.txt'] }, tables: t0, file: 'up', code: ['cds build --production'],
    cap: '<code>cds build --production</code> writes the app to <code>gen/srv</code> and the chart to <code>gen/chart</code>, adding the templates for Kubernetes resources and <code>NOTES.txt</code>, the message printed after the Helm upgrade.',
    simple: 'The app and its plan are made ready in the gen folder.' });
  if (rebuild) {
    S.push({ at: 'pack', ghosts: g, dim: ['add'], notes: { pack: first ? 'First build' : 'Code changed' }, token: { title: 'pack build', meta: 'buildpacks', pill: 'image', lines: ['bookshop-srv image', ['tag', tag.split(':')[1]], 'to your registry'], em: [1] }, tables: t0, file: 'up', code: ['pack build'],
      cap: first ? 'Cloud Native Buildpacks create the container image from <code>gen/srv</code>, and it goes to your container registry.' : 'The checksums show a change in your code, so a rebuild is triggered automatically. The new checksum is reflected in the image tag.',
      simple: first ? 'The app is packed into a container image and stored in your registry.' : 'Your code changed, so a new image is made.' });
  } else {
    S.push({ at: 'pack', ghosts: g, dim: ['add', 'pack'], notes: { pack: 'No code change' }, token: { title: 'checksums', meta: 'unchanged', pill: 'skip', lines: ['no code change:', 'no rebuild', ['tag', oldTag.split(':')[1]]] }, tables: t0, file: 'up', code: ['pack build'],
      cap: 'This command uses checksums to detect changes in your code. Only <code>values.yaml</code> changed, so no rebuild is triggered and the image tag stays the same.',
      simple: 'Your code didn\'t change, so the old image is reused.' });
  }
  if (!v.secret) {
    S.push({ at: 'helm', ghosts: g, dim: ['add'], notes: { helm: 'Asks for secret' }, token: { title: 'pull secret', meta: 'missing', pill: 'prompt', lines: ['no pull secret in', 'your namespace:', 'set it up now'], em: [2] }, tables: t0, file: 'values', code: ['imagePullSecret:', 'name: <docker-secret>'],
      cap: 'If a pull secret does not exist for your namespace when deploying your application, the CLI will prompt you to set up the pull secret interactively. Use a technical user with read-only permissions for it.',
      simple: 'Kyma needs a key to fetch your private image. The tool asks you for one.' });
  }
  const rows = [...BASE(v, tag), ...(ff ? [{ name: 'feature-flags', kind: 'service instance', detail: 'lite, bound to srv' }] : [])];
  const changed = [];
  const cells = {}, old = {};
  if (!first) {
    const o = before[0].detail, n = rows[0].detail;
    if (o !== n) { cells.srv = ['detail']; old.srv = { detail: o }; changed.push('srv'); }
  }
  const fresh = first ? rows.map((r) => r.name) : (ff ? ['feature-flags'] : []);
  S.push({ at: 'k8s', ghosts: g, dim: ['add'], token: { title: 'helm upgrade', meta: '--install', pill: 'release', lines: ['helm upgrade --install', '  bookshop ./gen/chart', ...(ff ? [['+ service', 'feature-flags']] : []), ...(first ? [] : [['env', `MY_ENV_VAR: ${v.env}`]])] }, tables: { k8s: { rows, fresh, cells, old, hi: changed } }, file: ff ? 'chart' : 'values', code: ff ? ['- name: service-instance', 'alias: feature-flags'] : [`MY_ENV_VAR: ${v.env}`],
    cap: first ? 'Helm installs the chart in your namespace: service instances of SAP BTP services are created, and the pods pull the images from the registry.' : `Helm upgrades the release from <code>values.yaml</code>${ff ? ', and the new <code>service-instance</code> dependency creates <code>feature-flags</code> and binds it to <code>srv</code>' : ''}.`,
    simple: first ? 'Kyma sets everything up from the plan.' : 'Kyma updates what is already there.' });
  S.push({ at: 'k8s:back', ghosts: g, dim: ['add'], token: { title: 'rollout', meta: 'kubectl', pill: 'rolled out', lines: ['rollout status', 'deployment bookshop-srv'] }, tables: { k8s: { rows, hi: ['srv'] } }, file: 'up', code: ['kubectl rollout status'],
    cap: '<code>cds up</code> waits for the rollout of the deployments.', simple: 'It waits until the app is running.' });
  S.push({ at: 'term:back', ghosts: g, dim: ['add'], token: { title: 'log', meta: 'NOTES.txt', pill: 'available', lines: ['Your services are available at:', '  [workload] - https://bookshop-', '  [workload]-[namespace]', '  .[configured-domain]'] }, tables: { k8s: { rows } }, file: 'term', code: [6],
    cap: 'The log says where your services are available. You can use this URL to access the approuter as the entry point of your application.', simple: 'The log shows the web address of your app.' });
  const outcome = `Deployed: ${rebuild ? 'image built' : 'no rebuild'}${ff ? ', feature-flags bound' : ''}${v.secret ? '' : ', pull secret set up'}`;
  return { steps: S, outcome, values: valuesYaml(v), chart: chartYaml(v) };
}

const DEFAULTS = { command: 'up', deploy: 'first', docker: true, secret: true, code: false, env: '1', ffDep: false, ffValues: false, ffBind: false, ffName: 'feature-flags' };
const SCEN = {
  add: { ...DEFAULTS, command: 'add' },
  first: { ...DEFAULTS },
  env: { ...DEFAULTS, deploy: 'again', env: '2' },
  code: { ...DEFAULTS, deploy: 'again', code: true },
  ff: { ...DEFAULTS, deploy: 'again', ffDep: true, ffValues: true, ffBind: true },
};
const PRESETS = [
  { label: 'cds add kyma', values: { command: 'add' }, expect: 'Chart added: values.yaml, Chart.yaml, values.schema.json', note: 'Asks for the cluster domain and registry.' },
  { label: 'First cds up -2 k8s', values: {}, expect: 'Deployed: image built', note: 'Build, pack, helm upgrade --install.' },
  { label: 'Only values.yaml changed', values: { deploy: 'again', env: '2' }, expect: 'Deployed: no rebuild', note: 'Checksums: no code change, no rebuild.' },
  { label: 'Code changed', values: { deploy: 'again', code: true }, expect: 'Deployed: image built', note: 'A rebuild is triggered automatically.' },
  { label: 'Bind feature-flags', values: { deploy: 'again', ffDep: true, ffValues: true, ffBind: true }, expect: 'Deployed: no rebuild, feature-flags bound', note: 'Chart.yaml dependency plus values.yaml.' },
  { label: 'No pull secret yet', values: { secret: false }, expect: 'Deployed: image built, pull secret set up', note: 'The CLI prompts you.' },
];

export function mountToKyma(stage) {
  const choices = stage.querySelector('#ky-choices');
  const flow = new Flow(stage.querySelector('#ky-flow'), { actors: ACTORS, label: 'From your terminal through cds build, pack and helm into your Kyma namespace' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ky-code'), [
    { id: 'term', label: 'terminal', lang: 'text', code: TERMINAL },
    { id: 'up', label: 'what cds up runs', lang: 'text', code: UP },
    { id: 'values', label: 'chart/values.yaml', lang: 'text', code: S.first.values },
    { id: 'chart', label: 'chart/Chart.yaml', lang: 'text', code: S.first.chart },
  ], { label: 'Commands and the CAP Helm chart' });
  let run = S.first;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2700, name: 'Deploy to Kyma' });
  const load = (r) => { run = r; code.setCode('values', r.values); code.setCode('chart', r.chart); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Change values.yaml and Chart.yaml, then deploy',
    intro: 'Pick a command, change <code>MY_ENV_VAR</code>, add capire\'s <code>feature-flags</code> service, or change the code. The code panel shows the chart files as you set them; the table shows what changes in the release.',
    fields: [
      { id: 'command', label: 'Command', type: 'select', options: [['add', 'cds add kyma'], ['up', 'cds up -2 k8s']] },
      { id: 'deploy', label: 'Deployment', type: 'select', options: [['first', 'First deployment'], ['again', 'Deploy again']] },
      { id: 'env', label: '<code>srv.env.MY_ENV_VAR</code>', type: 'text', hint: 'Deployed before with 1' },
      { id: 'code', label: 'Code changed since last time', type: 'toggle' },
      { id: 'ffDep', label: 'Chart.yaml: <code>service-instance</code> dependency', type: 'toggle' },
      { id: 'ffValues', label: 'values.yaml: service configuration', type: 'toggle' },
      { id: 'ffBind', label: 'values.yaml: <code>srv.bindings</code>', type: 'toggle' },
      { id: 'ffName', label: 'Name in values.yaml', type: 'text', hint: 'Must match the alias' },
      { id: 'docker', label: 'Docker daemon running', type: 'toggle' },
      { id: 'secret', label: 'Pull secret exists', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="first"]').click(); },
    challenges: [
      { id: 'ky-env', title: 'Change config without a rebuild',
        task: 'The app is deployed. Set <code>MY_ENV_VAR</code> to <code>42</code> and deploy again, without building a new image.',
        start: { deploy: 'again', code: true }, outcome: 'Deployed: no rebuild',
        check: (v) => (String(v.env).trim() === '42' ? true : 'Set MY_ENV_VAR to 42.'),
        hint: 'cds up rebuilds only when the checksums show a change in your code.', solution: { deploy: 'again', code: false, env: '42' },
        done: 'Edit <code>chart/values.yaml</code>; with no code change, the checksums trigger no rebuild, and Helm upgrades the release with the new value.' },
      { id: 'ky-ff', title: 'Bind the feature toggle service',
        task: 'Create and bind capire\'s <code>feature-flags</code> service to <code>srv</code>. The name in <code>values.yaml</code> is wrong too.',
        start: { deploy: 'again', ffDep: true, ffName: 'flags' }, outcome: 'Deployed: no rebuild, feature-flags bound',
        hint: 'Two files, and the alias must match.', solution: { deploy: 'again', ffDep: true, ffValues: true, ffBind: true, ffName: 'feature-flags' },
        done: 'Add the <code>service-instance</code> dependency with <code>alias: feature-flags</code> in <code>Chart.yaml</code>, then the service configuration and binding in <code>values.yaml</code>. The alias must match the property in the root of <code>values.yaml</code> and <code>serviceInstanceName</code>.' },
      { id: 'ky-docker', title: 'Get cds up going',
        task: 'This deployment doesn\'t start. Fix what\'s missing.',
        start: { docker: false }, outcome: 'Deployed: image built',
        hint: 'What does capire ask you to ensure first?', solution: { docker: true },
        done: 'First, ensure the Docker daemon is running, for example by starting Docker Desktop. Then <code>cds up -2 k8s</code> builds and deploys.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which two artifact types does a deployment to Kyma need?', options: ['Container images and Kubernetes resources', 'An MTA archive and mta.yaml'], answer: 0,
      why: 'Deploying apps on the SAP BTP Kyma Runtime requires two main artifact types: container images and Kubernetes resources.' },
    { q: 'Does SAP BTP provide a container image registry?', options: ['Yes', 'No, you choose one'], answer: 1,
      why: 'SAP BTP doesn\'t provide a container image registry, but you can choose from offerings of hosted open source and private container image registries.' },
    { q: 'You only changed <code>values.yaml</code>. Does <code>cds up -2 k8s</code> rebuild the images?', options: ['Yes, always', 'No, checksums detect code changes'], answer: 1,
      why: 'This command uses checksums to detect changes in your code. If any modifications are found, it automatically triggers a rebuild.' },
    { q: 'You run <code>cds add kyma</code> again. What happens to your edits in <code>chart/values.yaml</code>?', options: ['They are overwritten', 'They are kept; only new or missing properties are added'], answer: 1,
      why: 'Your changes of <code>chart/values.yaml</code> and <code>chart/Chart.yaml</code> will not be modified. Only new or missing properties will be added by <code>cds add kyma</code>.' },
  ], { href: KY });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ky-flow'));
  }
  return { flow, player };
}
