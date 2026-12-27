// Scene: GitHub Actions workflows created by cds add github-actions. A push to main starts a
// Staging deployment; publishing a release starts a Production deployment with the variables of
// the Production environment. Variables and secrets come from the org (defaults) or the repository.
// Follows capire, guides/deploy/cicd.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CI = 'https://cap.cloud.sap/docs/guides/deploy/cicd';

const TERM = `cds add github-actions
# or the shortcut
cds add gha

git push            # to main: Staging deployment

# Releases → Draft a new release → tag v1.0.0
# Publish release   # Production deployment`;

const VARS_CF = `# Settings → Secrets and variables → Actions
# Cloud Foundry
Variable  CF_API       https://api.cf.example.com
Variable  CF_USERNAME  user@example.com
Variable  CF_ORG       my-org
Variable  CF_SPACE     my-space
Secret    CF_PASSWORD  ********`;
const VARS_KYMA = `# Settings → Secrets and variables → Actions
# Kyma
Secret    KUBE_CONFIG  Base64-encoded Kubernetes config`;
const KUBE = `apiVersion: v1
kind: Config
clusters:
  - name: default-cluster
    cluster:
      certificate-authority-data: ...
      server: https://api.<server ID>.stage.kyma.ondemand.com
users:
  - name: ci-user
    user:
      token: ...
contexts:
  - name: ci-context
    context:
      cluster: default-cluster
      namespace: ci
      user: ci-user
current-context: ci-context`;

const REQ = { cf: ['CF_API', 'CF_USERNAME', 'CF_ORG', 'CF_SPACE', 'CF_PASSWORD'], kyma: ['KUBE_CONFIG'] };
const SECRET = new Set(['CF_PASSWORD', 'KUBE_CONFIG']);

const ACTORS = [
  { id: 'dev', kind: 'user', title: 'You', sub: 'git push, Publish release', outCaption: 'Pushes or releases', inCaption: 'Sees the deployment', grow: 1, min: 200,
    info: { what: 'You push to the <code>main</code> branch, usually by merging a pull request, or you publish a GitHub release.',
      like: 'Handing your finished work to the delivery service.',
      capire: 'You can now simply push any CAP project that was set up using <code>cds add github-actions</code> to your org.', href: `${CI}#you-re-set` } },
  { id: 'gh', kind: 'service', title: 'GitHub Actions', sub: 'cds add github-actions', grow: 2.7,
    info: { what: 'The default set of workflows that <code>cds add github-actions</code> adds to your project. In capire\'s samples, simple workflows test, deploy and release new versions.',
      like: 'A delivery service with a fixed route.',
      capire: 'GitHub offers continuous integration using GitHub Actions. In our samples, we use simple workflows to test, deploy and release new versions.', href: `${CI}#github-actions` },
    stations: [
      { id: 'wf', title: 'workflow', code: 'on push or release', does: 'Starts for main or a release',
        info: { what: 'The created workflows start for pushes on the <code>main</code> branch, and for a published release.',
          like: 'The van leaves only for the main depot, or for a special delivery.',
          capire: 'The created workflows do a <em>Staging</em> deployment for pushes on the <code>main</code> branch, usually after merging pull requests.', href: `${CI}#deploy-to-staging` } },
      { id: 'env', title: 'environment', code: 'Staging or Production', does: 'Picks where to deploy',
        info: { what: 'A push deploys to Staging; a release deploys to the Production environment you created in the repository settings.',
          like: 'The address label: test house or the customer\'s house.',
          capire: 'Go to <strong>Settings</strong> → <strong>Environments</strong> → <strong>New environment</strong> → enter "Production".', href: `${CI}#create-a-github-release` } },
      { id: 'vars', title: 'variables', code: 'and secrets', does: 'Supplies where and how to log in',
        info: { what: 'The variables and secrets the deployment needs. Org-wide ones are defaults for new projects; repository-local ones overwrite them, and the Production environment overrides some for the release.',
          like: 'The keys and the address book the driver needs.',
          capire: 'Organization variables and secrets allow you to provide defaults for new projects without prior setup.', href: `${CI}#btp-prerequisites` } },
    ] },
  { id: 'dep', kind: 'db', title: 'Deployments', sub: 'repository front page', grow: 1.35, min: 250, inCaption: 'Deploy', outCaption: 'Entry shown',
    info: { what: 'The Deployments section on your repository front page. After some time a new entry shows up for each deployment.',
      like: 'The delivery log: what went where.',
      capire: 'When merging PRs or pushing to your main branch, the deployment workflow will start and after some time a new entry will show up in the Deployments section on your repository front page.', href: `${CI}#you-re-set` },
    table: { name: 'Deployments', key: 'environment', columns: ['environment', 'target'], rows: [],
      info: { what: 'One entry per environment, with the org and space (or namespace) it deployed to.', like: 'Two lines in the delivery log: test house and customer.' } } },
];

function simulate(v) {
  if (!['cf', 'kyma'].includes(v.target)) throw new LabError('Pick Cloud Foundry or Kyma.');
  if (!['main', 'branch', 'release'].includes(v.event)) throw new LabError('Pick an event.');
  const kyma = v.target === 'kyma';
  const S = [];
  const staging = { environment: 'Staging', target: kyma ? 'namespace ci' : 'my-org / my-space' };
  const prodRow = { environment: 'Production', target: kyma ? 'Production KUBE_CONFIG' : 'prod org / prod space' };
  const start = v.staged ? [staging] : [];
  const t = (rows, x = {}) => ({ dep: { rows, empty: 'No deployments yet', ...x } });
  const vfile = kyma ? 'vkyma' : 'vcf';
  const ev = { main: ['git push', 'branch main'], branch: ['git push', 'branch feature-x'], release: ['Publish release', 'tag v1.0.0'] }[v.event];
  S.push({ at: 'dev', token: { title: v.event === 'release' ? 'release' : 'push', meta: ev[1], pill: ev[0], lines: [ev[0], ['to', ev[1]]] }, tables: t(start), file: 'term', code: [v.event === 'release' ? 8 : 5],
    cap: { main: 'You merge a pull request: a push on the <code>main</code> branch.', branch: 'You push to a feature branch, <code>feature-x</code>.', release: 'On your repository front page you go to Releases, draft a new release, enter the tag <code>v1.0.0</code>, and hit Publish release.' }[v.event],
    simple: { main: 'You put your finished work on the main branch.', branch: 'You save work on a side branch.', release: 'You publish version 1.0.0.' }[v.event] });
  if (v.event === 'branch') {
    S.push({ at: 'wf', token: { title: 'workflow', meta: 'feature-x', pill: 'no deploy', lines: ['Staging deployment:', 'pushes on main only'] }, notes: { wf: 'No deployment' }, dim: ['env', 'vars'], tables: t(start), file: 'term', code: [5],
      cap: 'The created workflows do a Staging deployment for pushes on the <code>main</code> branch. This push isn\'t on <code>main</code>, so no deployment starts.', simple: 'Only the main branch gets deployed.' });
    S.push({ at: 'dev:back', route: 'direct', dim: ['env', 'vars'], token: { title: 'result', meta: 'feature-x', pill: 'nothing', lines: ['no new deployment'] }, tables: t(start), file: 'term', code: [],
      cap: 'Nothing new shows up under Deployments. Merge a pull request into <code>main</code> to deploy.', simple: 'Nothing is delivered yet.' });
    return { steps: S, outcome: 'No deployment: not main', vars: kyma ? VARS_KYMA : VARS_CF };
  }
  const prod = v.event === 'release';
  if (prod && !v.prodEnv) throw new LabError('capire prepares a release by creating a Production environment (Settings → Environments → New environment) that overrides org-wide sandbox variables. Releasing without it isn\'t described, so switch it on.');
  S.push({ at: 'wf', token: { title: 'workflow', meta: prod ? 'release' : 'main', pill: 'starts', lines: [prod ? 'release published' : 'push on main', 'deployment starts'] }, notes: { wf: 'Started' }, tables: t(start), file: 'term', code: [prod ? 8 : 5],
    cap: prod ? 'Publishing the release starts a deployment to your production environment.' : 'A push on <code>main</code> starts the Staging deployment.', simple: 'The delivery starts.' });
  S.push({ at: 'env', token: { title: 'environment', meta: prod ? 'Production' : 'Staging', pill: prod ? 'Production' : 'Staging', lines: [prod ? 'Production' : 'Staging', prod ? (kyma ? 'own KUBE_CONFIG' : 'overrides CF_ORG, CF_SPACE') : 'org-wide defaults'], em: [1] }, notes: { env: prod ? 'Production' : 'Staging' }, tables: t(start), file: vfile, code: prod && !kyma ? ['CF_ORG', 'CF_SPACE'] : [],
    cap: prod ? `For the actual release, the Production environment overrides org-wide sandbox variables${kyma ? '' : ' (for example <code>CF_ORG</code> and <code>CF_SPACE</code>)'} to use a dedicated subaccount you created for the release deployment.` : 'Staging uses the variables and secrets from your org, or from the repository where it overwrites them.',
    simple: prod ? 'The real customer\'s address is used.' : 'The test address is used.' });
  const have = v.org || v.repo;
  const missing = !have ? REQ[v.target] : (v.missing && REQ[v.target].includes(v.missing) ? [v.missing] : []);
  if (v.missing && v.missing !== 'none' && !REQ[v.target].includes(v.missing)) throw new LabError(`${v.missing} isn't one of the variables for ${kyma ? 'Kyma' : 'Cloud Foundry'}. For ${kyma ? 'Kyma' : 'Cloud Foundry'}, capire lists ${REQ[v.target].join(', ')}.`);
  if (missing.length) {
    S.push({ at: 'vars', token: { title: 'variables', meta: 'incomplete', pill: 'missing', lines: [...missing.slice(0, 3).map((m) => [SECRET.has(m) ? 'secret' : 'variable', `${m} missing`]), ...(missing.length > 3 ? [`+ ${missing.length - 3} more`] : [])], em: [0] }, notes: { vars: 'Missing' }, tables: t(start), file: vfile, code: missing.slice(0, 1),
      cap: `If no defaults are maintained in your GitHub org, a set of variables and secrets has to be provided. For a minimal deployment setup, ${missing.length > 1 ? 'these are' : `<code>${missing[0]}</code> is`} required${missing.length > 1 ? `: ${missing.map((m) => `<code>${m}</code>`).join(', ')}` : ''}.`,
      simple: 'A key the delivery needs is missing.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'stopped', meta: prod ? 'Production' : 'Staging', pill: 'stopped', lines: ['deployment can\'t run:', `${missing[0]}${missing.length > 1 ? ' and more' : ''} missing`], em: [1] }, tables: t(start), file: vfile, code: missing.slice(0, 1),
      cap: 'Open the repository and maintain them under <code>Settings</code> → <code>Secrets and variables</code> → <code>Actions</code>, or set org-wide defaults.', simple: 'Add the missing key in the repository settings, then try again.' });
    return { steps: S, outcome: `Stopped: ${missing.length > 1 ? 'variables and secrets' : missing[0]} missing`, vars: kyma ? VARS_KYMA : VARS_CF };
  }
  S.push({ at: 'vars', token: { title: 'variables', meta: v.repo ? 'repository-local' : 'org-wide', pill: 'complete', lines: REQ[v.target].slice(0, 4).map((m) => [SECRET.has(m) ? 'secret' : 'variable', m]) }, notes: { vars: v.repo ? 'Repository' : 'Org defaults' }, tables: t(start), file: vfile, code: kyma ? [3] : [3, 4, 5, 6, 7],
    cap: v.repo ? 'The repository-local variables and secrets overwrite the org-wide ones.' : 'The org-wide variables and secrets provide the defaults, without prior setup in this repository.',
    simple: 'Everything needed to log in and deploy is there.' });
  const row = prod ? prodRow : staging;
  const rows = prod ? [...start, prodRow] : [staging];
  const fresh = prod || !v.staged ? [row.environment] : [];
  S.push({ at: 'dep', token: { title: 'deploy', meta: row.environment, pill: row.environment, lines: [['to', row.target]] }, tables: t(rows, { fresh, hi: [row.environment] }), file: kyma ? 'kube' : vfile, code: kyma ? ['namespace: ci'] : (prod ? ['CF_ORG', 'CF_SPACE'] : ['CF_ORG', 'CF_SPACE']),
    cap: prod ? 'A deployment to your production environment is started. Once finished, a Production entry shows up next to Staging.' : `After some time a new entry shows up in the Deployments section on your repository front page.${v.staged ? ' Staging is updated.' : ''}`,
    simple: prod ? 'The app goes to the real place, and the log shows Production.' : 'The app goes to the test place, and the log shows Staging.' });
  S.push({ at: 'dev:back', token: { title: 'done', meta: row.environment, pill: 'shown', lines: [`${row.environment} entry`, 'on the front page'] }, tables: t(rows, { hi: [row.environment] }), file: 'term', code: [],
    cap: prod ? 'The release shows up in your Releases page, and Production sits next to Staging.' : 'You see Staging under Deployments.', simple: 'You can see it on the repository\'s front page.' });
  return { steps: S, outcome: `Deployed: ${row.environment}`, vars: kyma ? VARS_KYMA : VARS_CF };
}

const DEFAULTS = { target: 'cf', event: 'main', org: true, repo: false, missing: 'none', prodEnv: true, staged: false };
const SCEN = {
  main: { ...DEFAULTS },
  branch: { ...DEFAULTS, event: 'branch', staged: true },
  release: { ...DEFAULTS, event: 'release', staged: true },
  missing: { ...DEFAULTS, org: false, repo: true, missing: 'CF_PASSWORD' },
  kyma: { ...DEFAULTS, target: 'kyma' },
};
const PRESETS = [
  { label: 'Push to main', values: {}, expect: 'Deployed: Staging', note: 'A Staging deployment for pushes on main.' },
  { label: 'Push to a feature branch', values: { event: 'branch' }, expect: 'No deployment: not main', note: 'Staging is for pushes on main.' },
  { label: 'Publish a release', values: { event: 'release', staged: true }, expect: 'Deployed: Production', note: 'Production with overridden CF_ORG and CF_SPACE.' },
  { label: 'No org defaults, nothing set', values: { org: false }, expect: 'Stopped: variables and secrets missing', note: 'A set of variables and secrets has to be provided.' },
  { label: 'Repository without CF_PASSWORD', values: { org: false, repo: true, missing: 'CF_PASSWORD' }, expect: 'Stopped: CF_PASSWORD missing', note: 'A required secret.' },
  { label: 'Kyma with KUBE_CONFIG', values: { target: 'kyma' }, expect: 'Deployed: Staging', note: 'One secret: the Base64-encoded Kubernetes config.' },
];

export function mountCicd(stage) {
  const choices = stage.querySelector('#ci-choices');
  const flow = new Flow(stage.querySelector('#ci-flow'), { actors: ACTORS, label: 'A push or release through the GitHub Actions workflows to Staging or Production' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ci-code'), [
    { id: 'term', label: 'terminal and GitHub', lang: 'text', code: TERM },
    { id: 'vcf', label: 'Cloud Foundry variables', lang: 'text', code: VARS_CF },
    { id: 'vkyma', label: 'Kyma secret', lang: 'text', code: VARS_KYMA },
    { id: 'kube', label: 'KUBE_CONFIG, decoded', lang: 'text', code: KUBE },
  ], { label: 'Commands, variables and secrets' });
  let run = S.main;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'CI/CD pipeline' });
  const load = (r) => { run = r; flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Break a stage and see where it stops',
    intro: 'Pick the target and the event, then take away a variable or secret, or the org-wide defaults, and see where the deployment stops.',
    fields: [
      { id: 'target', label: 'Target', type: 'select', options: [['cf', 'Cloud Foundry'], ['kyma', 'Kyma']] },
      { id: 'event', label: 'Event', type: 'select', options: [['main', 'git push to main'], ['branch', 'git push to feature-x'], ['release', 'Publish release v1.0.0']] },
      { id: 'org', label: 'Org-wide variables and secrets', type: 'toggle' },
      { id: 'repo', label: 'Repository-local variables and secrets', type: 'toggle' },
      { id: 'missing', label: 'Missing in the repository', type: 'select', options: ['none', ...REQ.cf, ...REQ.kyma], hint: 'Only when the org has no defaults' },
      { id: 'prodEnv', label: '"Production" environment created', type: 'toggle' },
      { id: 'staged', label: 'Staging already deployed', type: 'toggle' },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate({ ...v, missing: v.org ? 'none' : v.missing }),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="main"]').click(); },
    challenges: [
      { id: 'ci-secret', title: 'Unblock the Staging deployment',
        task: 'This repository\'s org has no defaults, and the Staging deployment stops. Fix it without adding org-wide defaults.',
        start: { org: false, repo: true, missing: 'CF_PASSWORD' }, outcome: 'Deployed: Staging',
        check: (v) => (v.org ? 'Leave the org-wide defaults off: fix it in the repository.' : true),
        hint: 'Which secret is missing in the repository?', solution: { org: false, repo: true, missing: 'none' },
        done: 'For a minimal Cloud Foundry setup, <code>CF_API</code>, <code>CF_USERNAME</code>, <code>CF_ORG</code>, <code>CF_SPACE</code> and the secret <code>CF_PASSWORD</code> are required, under <code>Settings</code> → <code>Secrets and variables</code> → <code>Actions</code>.' },
      { id: 'ci-staging', title: 'Get it to Staging',
        task: 'You pushed to <code>feature-x</code> and nothing was deployed. Deploy to Staging.',
        start: { event: 'branch' }, outcome: 'Deployed: Staging',
        hint: 'Which branch do the created workflows deploy from?', solution: { event: 'main' },
        done: 'The created workflows do a Staging deployment for pushes on the <code>main</code> branch, usually after merging pull requests.' },
      { id: 'ci-prod', title: 'Ship to Production',
        task: 'Staging is fine. Deploy to Production.',
        start: { staged: true }, outcome: 'Deployed: Production',
        hint: 'Production deployments start from GitHub\'s Releases page.', solution: { staged: true, event: 'release', prodEnv: true },
        done: 'Create a Production environment that overrides <code>CF_ORG</code> and <code>CF_SPACE</code>, then draft and publish a release with a tag such as <code>v1.0.0</code>. A Production entry shows up next to Staging.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds add gha</code> do?', options: ['Adds a default set of GitHub Actions workflows', 'Adds an MTA descriptor'], answer: 0,
      why: '<code>cds add github-actions</code> adds a default set of workflows to your project; <code>cds add gha</code> is a shortcut.' },
    { q: 'When do the created workflows do a Staging deployment?', options: ['For every push to any branch', 'For pushes on the main branch'], answer: 1,
      why: 'The created workflows do a Staging deployment for pushes on the <code>main</code> branch, usually after merging pull requests.' },
    { q: 'Which secret does a Kyma deployment need?', options: ['CF_PASSWORD', 'KUBE_CONFIG'], answer: 1,
      why: 'For Kyma, capire lists one secret: <code>KUBE_CONFIG</code>, a Base64-encoded Kubernetes config with a token for your technical user.' },
    { q: 'Which offering has a ready-to-use pipeline for CAP without hosting your own Jenkins?', options: ['SAP Continuous Integration and Delivery', 'Project Piper'], answer: 0,
      why: 'SAP Continuous Integration and Delivery has a ready-to-use pipeline for CAP and does not require you to host your own Jenkins instance. Piper offers more flexibility.' },
  ], { href: CI });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ci-flow'));
  }
  return { flow, player };
}
