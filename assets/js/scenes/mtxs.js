// Scene: the MTX services. Requests to the SaasProvisioningService (subscribe, upgrade,
// unsubscribe) are handed to the DeploymentService, which creates, re-deploys or frees a tenant's
// database; the ModelProviderService returns a tenant's effective CSN for a toggles vector.
// Technical roles gate the endpoints.
// Model: capire guides/multitenancy/mtxs (MTX Services Reference).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const MTXS = 'https://cap.cloud.sap/docs/guides/multitenancy/mtxs';

const dbName = (t, kind) => (kind === 'hana' ? `HDI container ${t}` : `db-${t}.sqlite`);
const tenantsFor = (kind) => [
  { tenant: 't1', status: 'SUBSCRIBED', database: dbName('t1', kind) },
  { tenant: 't3', status: 'UNSUBSCRIPTION_FAILED', database: dbName('t3', kind) },
];

const CONF = `{
  "cds": {
    "requires": {
      "multitenancy": true,
      "extensibility": true,
      "toggles": true
    }
  }
}`;
const HOOKS = `const cds = require('@sap/cds')
cds.on('served', ()=>{
  const { 'cds.xt.ModelProviderService': mps } = cds.services
  const { 'cds.xt.DeploymentService': ds } = cds.services
  ds.before ('upgrade', (req) => { ... })
  ds.after ('subscribe', (_,req) => { ... })
  mps.after ('getCsn', (csn) => { ... })
})`;

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Caller', sub: 'SaaS registry, CLI or REST', outCaption: 'Sends a request', inCaption: 'Gets the result', grow: 1.1, min: 210,
    info: { what: 'Whoever calls the MTX services: SAP BTP\'s SaaS Provisioning service during onboarding and offboarding, your terminal during local tests, or your own app, which gets its models from the ModelProviderService.',
      like: 'The landlord\'s agency sending a new tenancy contract, or the house itself asking for its floor plan.' } },
  { id: 'mtx', kind: 'service', title: 'MTX services', sub: '@sap/cds-mtxs', grow: 3.1,
    info: { what: 'Standard CAP services from <code>@sap/cds-mtxs</code>. They run in the same Node.js server as your app or in a sidecar, and can all be consumed via REST APIs.',
      like: 'The building management: reception, caretaker and the archive of floor plans.',
      capire: 'The <code>@sap/cds-mtxs</code> package provides a set of CAP services which implement <em><strong>multitenancy</strong></em>, <em>features toggles</em> and <em>extensibility</em> (<em>\'MTX\'</em> stands for these three functionalities).', href: `${MTXS}#introduction--overview` },
    stations: [
      { id: 'saas', title: 'SaasProvisioning\u200bService', code: '/-/cds/saas-provisioning', does: 'Takes SaaS registry calls, hands them on',
        info: { what: 'A façade for the DeploymentService, shaped like the API the SAP BTP SaaS Provisioning service expects. It runs subscribe, upgrade and unsubscribe as jobs.',
          like: 'The reception desk that takes the contract in the agency\'s format.',
          capire: 'The <em>SaasProvisioningService</em> is a façade for the <em>DeploymentService</em> to adapt to the API expected by SAP BTP\'s SaaS Provisioning service, hence providing out-of-the-box integration.', href: `${MTXS}#saasprovisioningservice` } },
      { id: 'deploy', title: 'DeploymentService', code: '/-/cds/deployment', does: 'Creates, upgrades or frees tenant databases',
        info: { what: 'Handles <code>subscribe</code>, <code>upgrade</code> and <code>unsubscribe</code> for single tenants. Plugins do the actual work for SAP HANA and SQLite.',
          like: 'The caretaker who sets up, refits or clears out a flat.',
          capire: 'The <em>DeploymentService</em> handles <code>subscribe</code>, <code>unsubscribe</code>, and <code>upgrade</code> events for single tenants and single apps or micro services.', href: `${MTXS}#deploymentservice` } },
      { id: 'mps', title: 'ModelProvider\u200bService', code: '/-/cds/model-provider', does: 'Serves a tenant\'s model variant',
        info: { what: 'Returns the effective CSN (or EDMX) for a tenant and a toggles vector, with tenant extensions and toggled features.',
          like: 'The archive that hands out the floor plan of one flat, with its custom changes.',
          capire: 'The <em>ModelProviderService</em> serves model variants, which may include tenant-specific extensions and/or feature-toggled aspects.', href: `${MTXS}#modelproviderservice` } },
    ] },
  { id: 'db', kind: 'db', title: 'Tenant databases', sub: 'one per tenant', grow: 1.6, min: 280, inCaption: 'Work in', outCaption: 'Result out',
    info: { what: 'One database per tenant: tenant-specific HDI containers on SAP HANA, or tenant-specific databases on SQLite.', like: 'One flat per family.' },
    table: { name: 'Tenants', key: 'tenant', columns: ['tenant', 'status', 'database'], rows: tenantsFor('sqlite'),
      info: { what: 'Each tenant with its status, as <code>GET tenant</code> reports it, and its database.', like: 'The list of flats and who lives where.' } } },
];

const ROLES_OK = ['cds.Subscriber', 'internal-user', 'mtcallback'];

function reqFile(op, t, toggles) {
  if (op === 'subscribe') return `PUT /-/cds/saas-provisioning/tenant/${t} HTTP/1.1
Content-Type: application/json

{
  "subscribedTenantId": "${t}",
  "eventType": "CREATE"
}`;
  if (op === 'upgrade') return `POST /-/cds/saas-provisioning/upgrade HTTP/1.1
Content-Type: application/json

{
  "tenants": ["*"]
}`;
  if (op === 'unsubscribe') return `DELETE /-/cds/saas-provisioning/tenant/${t} HTTP/1.1`;
  return `POST /-/cds/model-provider/getCsn HTTP/1.1
Content-Type: application/json

{
  "tenant": "${t}",
  "toggles": ${JSON.stringify(toggles)}
}`;
}

function simulate(o) {
  const kind = o.db;
  const rows0 = tenantsFor(kind);
  const t = String(o.tenant ?? '').trim();
  if (o.op !== 'upgrade' && !/^[a-z][\w-]{0,15}$/.test(t)) throw new LabError('Give a tenant ID like t2: lowercase letters, digits and dashes.');
  const tg = String(o.toggles ?? '').trim();
  const toggles = tg === '*' ? ['*'] : tg ? tg.split(',').map((s) => s.trim()).filter(Boolean) : [];
  if (toggles.some((x) => !/^[\w*-]+$/.test(x))) throw new LabError('Write toggles as feature names separated by commas, or * for all features.');
  if (o.op === 'getCsn' && o.role !== 'internal-user') throw new LabError('capire\'s role table doesn\'t list a role for calling the ModelProviderService directly. This simulation models getCsn only as internal communication, with internal-user.');
  const files = { req: reqFile(o.op, t, toggles.length ? toggles : ['*']), conf: CONF, hooks: HOOKS };
  const known = rows0.find((r) => r.tenant === t);
  const T = (x = {}) => ({ db: { rows: rows0, ...x } });
  const steps = [];
  const path = { subscribe: `PUT …/tenant/${t}`, upgrade: 'POST …/upgrade', unsubscribe: `DELETE …/tenant/${t}`, getCsn: 'POST …/getCsn' }[o.op];
  const req = { title: 'HTTP request', meta: o.op, pill: o.op, lines: [path, o.op === 'upgrade' ? 'tenants: ["*"]' : o.op === 'getCsn' ? `tenant ${t}, toggles ${JSON.stringify(toggles.length ? toggles : ['*'])}` : o.op === 'subscribe' ? 'eventType: CREATE' : '', `role: ${o.role}`].filter(Boolean), em: [0] };
  const g = { app: { ...req, title: 'Sent' } };
  steps.push({ at: 'app', token: req, tables: T(), file: 'req', code: [o.op === 'upgrade' ? '/upgrade' : o.op === 'getCsn' ? 'getCsn' : 'tenant/'],
    cap: { subscribe: `A subscription for tenant <code>${t}</code> arrives at the SaasProvisioningService, as the SaaS registry sends it.`, upgrade: 'An upgrade for all tenants: <code>"tenants": ["*"]</code>.', unsubscribe: `Tenant <code>${t}</code> is deleted.`, getCsn: `Your app asks for tenant <code>${t}</code>'s effective model.` }[o.op] + ` The caller presents the role <code>${o.role}</code>.`,
    simple: { subscribe: 'A new family signs a contract.', upgrade: 'All flats get the new floor plan.', unsubscribe: 'A family moves out.', getCsn: 'The house asks for one family\'s floor plan.' }[o.op] });

  if (o.op === 'getCsn') {
    steps.push({ at: 'mps', token: { title: 'getCsn', meta: 'ModelProviderService', pill: 'CSN', lines: [`tenant: '${t}'`, `toggles: ${JSON.stringify(toggles.length ? toggles : ['*'])}`, 'base model', '+ tenant extensions', toggles.length && toggles[0] !== '*' ? `+ features ${toggles.join(', ')}` : '+ all features'] }, ghosts: g, dim: ['saas', 'deploy'], notes: { saas: 'Not involved', deploy: 'Not involved', mps: 'Builds the CSN' }, tables: T(), file: 'hooks', code: ["mps.after ('getCsn'"],
      cap: `<code>getCsn</code> returns the application's effective CSN document for the given tenant and feature toggles vector; <code>['*']</code> stands for all features. CAP runtimes call it to obtain the models to serve. An <code>after</code> handler on <code>getCsn</code> could adjust it.`,
      simple: 'The archive puts together the floor plan of this flat, with its extras.' });
    steps.push({ at: 'app:back', route: 'direct', token: { title: 'response', meta: 'CSN', pill: 'CSN', lines: ['{ definitions: { … } }', 'CSN in JSON'] }, ghosts: g, tables: T(), file: 'req', code: [],
      cap: 'The response is a CSN in JSON representation. No tenant database was touched.', simple: 'The plan comes back. No flat was changed.' });
    return { steps, outcome: 'CSN returned', files, tone: 'ok' };
  }
  if (!ROLES_OK.includes(o.role)) {
    steps.push({ at: 'saas', token: { title: 'check', meta: 'technical roles', pill: 'Forbidden', lines: [`role: ${o.role}`, 'needs cds.Subscriber,', 'internal-user or mtcallback'] }, ghosts: g, notes: { saas: 'Rejects' }, tables: T(), file: 'req', code: [],
      cap: o.role === 'cds.ExtensionDeveloper' ? '<code>cds.ExtensionDeveloper</code> unlocks the ExtensibilityService, not tenant lifecycle. Subscribe, upgrade and unsubscribe are gated by technical roles.' : 'Without a technical role, the tenant lifecycle endpoints stay closed. capire warns never to bundle such roles into business roles.',
      simple: 'Only the building management may sign tenants in or out.' });
    steps.push({ at: 'app:back', route: 'direct', token: { title: 'Error', meta: 'Forbidden', pill: 'Forbidden', lines: ['Forbidden'] }, ghosts: g, dim: ['deploy', 'mps'], notes: { deploy: 'Not run', mps: 'Not run' }, tables: T(), file: 'req', code: [],
      cap: 'The request is rejected; no tenant changes.', simple: 'Nothing changes.' });
    return { steps, outcome: 'Forbidden', files, tone: 'fail' };
  }
  const roleCap = { 'cds.Subscriber': '<code>cds.Subscriber</code> authorizes direct calls to these endpoints, mostly a local-testing affordance.', 'internal-user': '<code>internal-user</code> is how these endpoints are reached from inside the application zone in a deployed app.', mtcallback: '<code>mtcallback</code> is the role SAP BTP\'s SaaS Provisioning service presents when it calls during onboarding and offboarding.' }[o.role];

  if (o.op === 'subscribe') {
    const again = !!known;
    steps.push({ at: 'saas', token: { title: 'job', meta: 'SaasProvisioningService', pill: `tenant ${t}`, lines: [`subscribedTenantId: ${t}`, '→ DeploymentService', 'subscribe (tenant)'] }, ghosts: g, notes: { saas: 'Hands on to DeploymentService' }, tables: T(), file: 'req', code: ['"eventType": "CREATE"'],
      cap: `${roleCap} The SaasProvisioningService adapts the request and passes it to the DeploymentService.`, simple: 'Reception accepts the contract and calls the caretaker.' });
    steps.push({ at: 'deploy', token: { title: 'subscribe', meta: kind === 'hana' ? 'SAP HANA' : 'SQLite', pill: 'subscribe', lines: [`subscribe ('${t}')`, kind === 'hana' ? 'create + init HDI container' : `create ${dbName(t, kind)}`, ...(again ? ['already subscribed: again'] : [])] }, ghosts: g, notes: { saas: 'Handed on', deploy: again ? 'Subscribes again' : `Creates ${t}` }, tables: T(), file: 'hooks', code: ["ds.after ('subscribe'"],
      cap: again ? `<code>${t}</code> is already subscribed. In SAP BTP scenarios the SaaS registry uses the same endpoint for initial subscription and later updates, so <code>subscribe</code> can be triggered multiple times, and custom handlers for it must be idempotent.` : `The implementations create and initialize required resources: ${kind === 'hana' ? 'a tenant-specific HDI container' : 'a tenant-specific SQLite database'}. An <code>after('subscribe')</code> handler could add work here.`,
      simple: again ? 'The family was already here; the caretaker checks the flat again.' : 'The caretaker sets up a new flat.' });
    const rows = again ? rows0 : [...rows0, { tenant: t, status: 'SUBSCRIBED', database: dbName(t, kind) }];
    steps.push({ at: 'db', token: { title: 'tenant database', meta: t, pill: 'ready', lines: [dbName(t, kind), 'model deployed'] }, ghosts: g, active: ['deploy'], tables: { db: { rows, ...(again ? { hi: [t] } : { fresh: [t] }) } }, file: 'hooks', code: [],
      cap: `Tenant <code>${t}</code> has its own database with the current model deployed.`, simple: 'The flat is ready.' });
    steps.push({ at: 'app:back', token: { title: 'result', meta: 'subscribed', pill: 'done', lines: [`tenant ${t}`, 'status SUBSCRIBED'] }, ghosts: g, tables: { db: { rows } }, file: 'req', code: [],
      cap: 'The subscription is done.', simple: 'The family can move in.' });
    return { steps, outcome: again ? `Subscribed ${t} again` : `Subscribed ${t}`, files, tone: 'ok' };
  }
  if (o.op === 'upgrade') {
    const ok = rows0.filter((r) => r.status === 'SUBSCRIBED');
    steps.push({ at: 'saas', token: { title: 'job', meta: 'upgrade', pill: '"*"', lines: ['tenants: ["*"]', `→ ${ok.map((r) => r.tenant).join(', ')}`, 't3 skipped: UNSUBSCRIPTION_FAILED'], em: [2] }, ghosts: g, notes: { saas: `Upgrades ${ok.length}, skips 1` }, tables: T({ hi: ok.map((r) => r.tenant) }), file: 'req', code: ['"tenants": ["*"]'],
      cap: `${roleCap} When upgrading all tenants with <code>"tenants": ["*"]</code>, only tenants with status <code>SUBSCRIBED</code> are included. Tenants with failed unsubscriptions are skipped, here <code>t3</code>.`, simple: 'Every lived-in flat gets the refit; the half-cleared one is left alone.' });
    steps.push({ at: 'deploy', token: { title: 'upgrade', meta: kind === 'hana' ? 'SAP HANA' : 'SQLite', pill: 'upgrade', lines: [`upgrade ('t1')`, kind === 'hana' ? 'delta: CREATE TABLE, ALTER TABLE…' : 'drop and create database', kind === 'hana' ? 'no data loss' : 'all data is lost'], em: [2] }, ghosts: g, notes: { saas: 'Handed on', deploy: kind === 'hana' ? 'Evolves the schema' : 'Drop-creates' }, tables: T(), file: 'hooks', code: ["ds.before ('upgrade'"],
      cap: `Implementations read the latest models and content of the latest deployed version and re-deploy them to the tenant's database. ${kind === 'hana' ? 'On SAP HANA, the delta to the former layout is determined, and CREATE TABLE, DROP-CREATE VIEW and ALTER TABLE statements are executed without any data loss.' : 'On SQLite, especially in-memory, an upgrade simply drops and creates a new tenant-specific database. Which means all data is lost.'}`,
      simple: kind === 'hana' ? 'The caretaker refits the flat around the furniture.' : 'The caretaker empties the flat and rebuilds it from scratch.' });
    steps.push({ at: 'db', token: { title: 'tenant database', meta: 't1', pill: 'upgraded', lines: [dbName('t1', kind), 'latest model'] }, ghosts: g, active: ['deploy'], tables: T({ cells: { t1: ['database'] } }), file: 'hooks', code: [],
      cap: 'Tenant <code>t1</code> now runs the latest model. <code>t3</code> is untouched.', simple: 'Flat t1 is refitted.' });
    steps.push({ at: 'app:back', token: { title: 'result', meta: 'upgrade', pill: 'done', lines: ['upgraded: t1', 'skipped: t3'] }, ghosts: g, tables: T(), file: 'req', code: [],
      cap: 'The upgrade job is done.', simple: 'The refit is finished.' });
    return { steps, outcome: 'Upgraded t1, skipped t3', files, tone: 'ok' };
  }
  // unsubscribe
  if (!known) throw new LabError(`Tenant ${t} isn't subscribed here. Pick t1 or t3.`);
  steps.push({ at: 'saas', token: { title: 'job', meta: 'unsubscribe', pill: `tenant ${t}`, lines: [`DELETE tenant/${t}`, '→ DeploymentService', 'unsubscribe (tenant)'] }, ghosts: g, notes: { saas: 'Hands on to DeploymentService' }, tables: T(), file: 'req', code: ['DELETE'],
    cap: `${roleCap} The SaasProvisioningService passes the deletion to the DeploymentService. While it runs, the tenant's status is <code>UNSUBSCRIBING</code>.`, simple: 'Reception takes the notice and calls the caretaker.' });
  steps.push({ at: 'deploy', token: { title: 'unsubscribe', meta: kind === 'hana' ? 'SAP HANA' : 'SQLite', pill: 'unsubscribe', lines: [`unsubscribe ('${t}')`, kind === 'hana' ? 'dispose HDI container' : `delete ${dbName(t, kind)}`] }, ghosts: g, notes: { saas: 'Handed on', deploy: `Frees ${t}` }, tables: T(), file: 'hooks', code: [],
    cap: `The implementations free required resources: ${kind === 'hana' ? 'they dispose the tenant-specific HDI container' : 'they dispose the tenant-specific SQLite database'}.`, simple: 'The caretaker clears out the flat.' });
  steps.push({ at: 'db', token: { title: 'tenant database', meta: t, pill: 'freed', lines: [dbName(t, kind), 'disposed'] }, ghosts: g, active: ['deploy'], tables: T({ struck: [t] }), file: 'hooks', code: [],
    cap: `Tenant <code>${t}</code>'s ${kind === 'hana' ? 'HDI container' : 'database'} is disposed.`, simple: 'The flat is empty.' });
  steps.push({ at: 'app:back', token: { title: 'result', meta: 'unsubscribed', pill: 'done', lines: [`tenant ${t} removed`] }, ghosts: g, tables: { db: { rows: rows0.filter((r) => r.tenant !== t) } }, file: 'req', code: [],
    cap: 'The tenant is unsubscribed.', simple: 'The family has moved out.' });
  return { steps, outcome: `Unsubscribed ${t}`, files, tone: 'ok' };
}

const DEF = { op: 'subscribe', tenant: 't2', role: 'mtcallback', db: 'sqlite', toggles: '*' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  subscribe: run({}),
  upgrade: run({ op: 'upgrade', role: 'internal-user', db: 'hana' }),
  getCsn: run({ op: 'getCsn', tenant: 't1', role: 'internal-user' }),
  unsubscribe: run({ op: 'unsubscribe', tenant: 't1' }),
  forbidden: run({ role: 'cds.ExtensionDeveloper' }),
};

export function mountMtxs(stage) {
  return mountScene(stage, 'mx', {
    actors: ACTORS,
    label: 'Requests through the MTX services',
    files: [{ id: 'req', label: 'request', lang: 'http', code: reqFile('subscribe', 't2') }, { id: 'hooks', label: 'server.js', lang: 'js', code: HOOKS }, { id: 'conf', label: 'package.json', lang: 'js', code: CONF }],
    codeLabel: 'Request, lifecycle hooks and configuration',
    scenarios: SCEN,
    lab: {
      summary: 'Subscribe, upgrade, unsubscribe or get a model',
      intro: 'Pick an operation, the tenant, the caller\'s role and the database, then run it. t1 is subscribed; t3\'s last unsubscription failed.',
      fields: [
        { id: 'op', label: 'Operation', type: 'select', options: [['subscribe', 'subscribe (PUT tenant)'], ['upgrade', 'upgrade all tenants'], ['unsubscribe', 'unsubscribe (DELETE tenant)'], ['getCsn', 'getCsn']] },
        { id: 'tenant', label: 'Tenant', type: 'text', hint: 'For subscribe, unsubscribe and getCsn' },
        { id: 'role', label: 'Caller\'s role', type: 'select', options: ['mtcallback', 'internal-user', 'cds.Subscriber', 'cds.ExtensionDeveloper', ['none', 'no technical role']] },
        { id: 'db', label: 'Database', type: 'select', options: [['sqlite', 'SQLite'], ['hana', 'SAP HANA']] },
        { id: 'toggles', label: 'Toggles for getCsn', type: 'text', hint: '* for all, or feature names' },
      ],
      defaults: DEF,
      presets: [
        { label: 'Subscribe t2', values: {}, expect: 'Subscribed t2', note: 'A new tenant database is created.' },
        { label: 'Subscribe t1 again', values: { tenant: 't1' }, expect: 'Subscribed t1 again', note: 'Subscribe can be triggered multiple times: keep handlers idempotent.' },
        { label: 'Upgrade all', values: { op: 'upgrade', role: 'internal-user' }, expect: 'Upgraded t1, skipped t3', note: 'Only <code>SUBSCRIBED</code> tenants are included.' },
        { label: 'Unsubscribe t1', values: { op: 'unsubscribe', tenant: 't1', db: 'hana' }, expect: 'Unsubscribed t1', note: 'The HDI container is disposed.' },
        { label: 'getCsn', values: { op: 'getCsn', tenant: 't1', role: 'internal-user', toggles: 'isbn' }, expect: 'CSN returned', note: 'No database work.' },
        { label: 'Extension developer subscribes', values: { role: 'cds.ExtensionDeveloper' }, expect: 'Forbidden', note: 'That role unlocks the ExtensibilityService only.' },
        { label: 'Local test with cds.Subscriber', values: { role: 'cds.Subscriber' }, expect: 'Subscribed t2', note: 'Mostly a local-testing affordance.' },
      ],
      challenges: [
        { id: 'mx-keep', title: 'Upgrade without losing data',
          task: 'Upgrade all tenants so that the tenant data survives.',
          start: { op: 'upgrade', role: 'internal-user', db: 'sqlite' }, outcome: 'Upgraded t1, skipped t3',
          check: (v, r) => (r.steps.some((s) => (s.token?.lines || []).includes('no data loss')) ? true : 'The upgrade still drops the database.'),
          hint: 'Which database evolves the schema instead of drop-creating it?', solution: { op: 'upgrade', role: 'internal-user', db: 'hana' },
          done: 'On SAP HANA, the delta to the former layout is deployed without any data loss. On SQLite, an upgrade drops and creates the tenant database.' },
        { id: 'mx-role', title: 'Let the subscription through',
          task: 'Subscribing t2 is forbidden. Fix it by changing only the caller\'s role.',
          start: { role: 'none' }, outcome: 'Subscribed t2',
          check: (v) => (v.op === 'subscribe' && v.tenant.trim() === 't2' ? true : 'Keep subscribing t2.'),
          hint: 'Which role does the SaaS Provisioning service present when it calls back?', solution: { role: 'mtcallback' },
          done: 'Onboarding arrives via <code>mtcallback</code>; in a deployed app, internal calls come as <code>internal-user</code>.' },
      ],
      run: (v) => simulate(v),
    },
    quiz: [
      { q: 'Which shortcut serves the SaasProvisioningService and DeploymentService?', options: ['multitenancy', 'extensibility', 'toggles'], answer: 0,
        why: 'Only <code>cds.requires.multitenancy</code> enables them. The ModelProviderService is enabled by all three shortcuts.' },
      { q: 'An upgrade with <code>"tenants": ["*"]</code>: which tenants are included?', options: ['All tenants', 'Only tenants with status SUBSCRIBED'], answer: 1,
        why: 'Only tenants with status <code>SUBSCRIBED</code> are included. Tenants with failed unsubscriptions are skipped.' },
      { q: 'Why must custom <code>subscribe</code> handlers be idempotent?', options: ['subscribe can be triggered multiple times for the same tenant', 'They run in parallel with upgrade'], answer: 0,
        why: 'The SaaS registry uses the same endpoint for initial subscription and later updates.' },
      { q: 'May <code>cds.Subscriber</code> be part of a business role collection?', options: ['Yes', 'Never'], answer: 1,
        why: 'Never include technical roles in a business role collection. Doing so would hand tenant lifecycle control to ordinary users.' },
    ],
    quizHref: MTXS,
  });
}

/* ----- mount: flow, player, code panel, scenario buttons, lab, quiz ----- */
function mountScene(stage, p, cfg) {
  const choices = stage.querySelector(`#${p}-choices`);
  const flow = new Flow(stage.querySelector(`#${p}-flow`), { actors: cfg.actors, label: cfg.label });
  const code = codePanel(stage.querySelector(`#${p}-code`), cfg.files, { label: cfg.codeLabel ?? 'Code' });
  const S = cfg.scenarios;
  const first = Object.keys(S)[0];
  let steps = S[first];
  flow.reserve(Object.values(S).flat());
  cfg.afterFlow?.(flow);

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
    io.observe(stage.querySelector(`#${p}-flow`));
  }
  return { flow, player, code, choose: (k) => choices.querySelector(`[data-sc="${k}"]`)?.click() };
}
