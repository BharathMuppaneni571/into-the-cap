// Scene: ORD (Open Resource Discovery) with @cap-js/ord. A consumer calls the app's single entry
// point, the plugin checks the configured authentication and returns the ORD document that
// cds.compile.to.ord builds from the model: API resources per service and entity types from
// @EntityRelationship.entityType. Model: capire plugins (#ord-open-resource-discovery), the Sep 2026
// release notes (ORD 1.5) and the plugin's README and docs/ord.md that capire points to.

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


const CAP = 'https://cap.cloud.sap/docs/plugins/#ord-open-resource-discovery';
const RM = 'https://github.com/cap-js/ord#readme';

const MODEL = `annotate AdminService with @ORD.Extensions: {
    title: 'This is Admin Service title'
};

@ObjectModel.compositionRoot: true
@EntityRelationship.entityType: 'customer.sample:Order'
@ODM.entityName: 'Order'
entity Orders {
    key ID: UUID;
    items: Composition of many OrderItems on items.order = $self;
}

@EntityRelationship.entityType: 'customer.sample:OrderItem'
entity OrderItems {
    key ID: UUID;
    order: Association to Orders;
}`;

function config(o) {
  const ord = { namespace: o.namespace };
  if (o.internal) ord.internalNamespace = o.internal;
  if (o.policy === 'sap') ord.policyLevels = ['sap:core:v1'];
  if (o.vis !== 'none') ord.defaultVisibility = o.vis;
  if (o.agg === 'off') ord.entityTypes = { generateAggregates: false };
  if (o.agg === 'root') ord.entityTypes = { generateAggregates: true, includeRootEntities: true };
  const auth = {};
  if (o.auth === 'basic' || o.auth === 'both') auth.basic = { credentials: { admin: '$2y$05$...' } };
  if (o.auth === 'mtls' || o.auth === 'both') auth.cfMtls = true;
  if (Object.keys(auth).length) ord.authentication = auth;
  return JSON.stringify({ cds: { ord } }, null, 2).replace('"$2y$05$..."', '"$2y$05$..."');
}

const CALLS = `// Programmatic API
const cds = require("@sap/cds");
require("@cap-js/ord");
const csn = cds.context?.model || cds.model;
const ord = cds.compile.to.ord(csn);

// Endpoints while running cds watch
GET /.well-known/open-resource-discovery
GET /ord/v1/documents/ord-document`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'Consumer', sub: 'catalog or inspection tool', outCaption: 'Asks', inCaption: 'Gets the document', grow: 1, min: 180,
    info: { what: 'Whoever wants to know what your app offers: a tool that builds a static metadata catalog, or one that inspects running system landscapes.',
      like: 'A visitor who reads the directory board in a building\'s lobby.',
      capire: 'You can use this information to construct a static metadata catalog or to perform a detailed runtime inspection of your actual system landscapes.', href: CAP } },
  { id: 'srv', kind: 'service', title: 'Your CAP app', sub: 'with @cap-js/ord', grow: 2.6,
    info: { what: 'Your application with the ORD plugin installed. The plugin adds the ORD endpoints and builds the ORD document from your CDS model.',
      like: 'The building that puts up its own directory board.',
      capire: 'This plugin enables generation of Open Resource Discovery (ORD) documents for CAP based applications.', href: CAP },
    stations: [
      { id: 'auth', title: 'access', code: 'open or secure', does: 'Lets the caller in, or not',
        info: { what: 'Open is the default: no check. As soon as a secure method (basic, CF mTLS, DwC mTLS) is configured, open is disabled. With several methods, the plugin tries each one in order until one succeeds.',
          like: 'A door that is open, or needs a key card, a code, or either.', href: CAP } },
      { id: 'wk', title: 'entry point', code: '/.well-known/…', does: 'Says where the ORD document is',
        info: { what: 'The single entry point of your app, known as the Service Provider Interface. It leads to the ORD document at <code>/ord/v1/documents/ord-document</code>.',
          like: 'The sign in the lobby: "Directory: second door on the left".',
          capire: 'When you adopt ORD, your application gains a single entry point, known as the Service Provider Interface.', href: CAP } },
      { id: 'doc', title: 'compile', code: 'to.ord', does: 'Builds the document from the model',
        info: { what: 'The plugin compiles your model to an ORD document: one API resource per service, entity types for entities annotated with <code>@EntityRelationship.entityType</code>, and values from <code>@ORD.Extensions</code> and the <code>ord</code> config.',
          like: 'Writing the directory board from the building plans.', code: 'const ord = cds.compile.to.ord(csn);', href: CAP } },
    ] },
  { id: 'db', kind: 'db', title: 'ORD document', sub: 'what the consumer reads', icon: 'docs', grow: 1.7, min: 250, inCaption: 'Built', outCaption: 'Returned',
    info: { what: 'The machine-readable description of your app. The README\'s <code>cds build --for ord</code> writes it to <code>gen/ord/ord-document.json</code>, with resource files such as <code>AdminService.edmx</code> and <code>AdminService.oas3.json</code>.',
      like: 'The directory board itself.', href: CAP },
    table: { name: 'resources', key: 'ordId', columns: ['ordId', 'details'], rows: [], empty: 'Not built yet',
      info: { what: 'The resources in the document, with their ORD IDs. API resource IDs have the form <code>namespace:apiResource:Service:v1</code>; entity type IDs <code>namespace:entityType:Name:v1</code>.', like: 'The lines on the directory board.' } } },
];

const SVC = 'AdminService';

function resources(o) {
  let svc = SVC;
  const full = o.cdsns ? `${o.cdsns}.${SVC}` : SVC;
  svc = full;
  if (o.cdsns && full.startsWith(`${o.namespace}.`)) throw new LabError('A service name that already starts with the ord namespace isn\'t modelled here: the docs say that prefix takes priority, but don\'t show the resulting ID. Use a different CDS namespace.');
  if (o.internal && full.startsWith(`${o.internal}.`) && !full.startsWith(`${o.namespace}.`)) svc = full.slice(o.internal.length + 1);
  const api = { ordId: `${o.namespace}:apiResource:${svc}:v1`, details: `files: ${SVC}.edmx, ${SVC}.oas3.json` };
  const vis = o.vis !== 'none' ? o.vis : o.policy === 'sap' ? 'internal' : 'public';
  const et = (name, level) => ({ ordId: `customer.sample:entityType:${name}:v1`, details: `level: ${level}, ${vis}` });
  const ets = o.agg === 'off' ? [et('Order', 'root-entity'), et('OrderItem', 'sub-entity')]
    : o.agg === 'root' ? [et('Order', 'aggregate'), et('OrderRoot', 'root-entity'), et('OrderItem', 'sub-entity')]
      : [et('Order', 'aggregate'), et('OrderItem', 'sub-entity')];
  return [api, ...ets];
}

const AUTH = { open: 'open', basic: 'basic', mtls: 'CF mTLS', both: 'basic or CF mTLS' };

function simulate(o) {
  const ns = String(o.namespace ?? '').trim();
  if (!ns) throw new LabError('Give the ord namespace, for example sap.sample.');
  if (!/^[a-z0-9]+(\.[a-z0-9]+)*$/.test(ns)) throw new LabError('This simulation only takes a lower-case dotted namespace like sap.sample. capire and the README don\'t list the exact rules, so other values aren\'t modelled here.');
  const v = { ...o, namespace: ns, internal: String(o.internal ?? '').trim(), cdsns: String(o.cdsns ?? '').trim() };
  const files = { cfg: config(v) };
  const steps = [];
  const g = { user: { title: 'GET /.well-known/…' } };
  const who = { none: 'no credentials', basic: 'Basic auth header', cert: 'mTLS certificate headers' }[v.sends];
  steps.push({ at: 'user', token: { title: 'GET', meta: 'entry point', pill: 'GET', lines: ['GET /.well-known/…', `${who}`], em: [1] }, tables: { db: { rows: [] } }, file: 'calls', code: ['GET /.well-known'],
    cap: `A consumer calls your app's single entry point, sending ${who}.`, simple: 'A visitor asks the app: what do you offer?' });
  const secure = v.auth !== 'open';
  const okBasic = (v.auth === 'basic' || v.auth === 'both') && v.sends === 'basic';
  const okCert = (v.auth === 'mtls' || v.auth === 'both') && v.sends === 'cert';
  const pass = !secure || okBasic || okCert;
  const authCap = !secure ? 'No authentication is configured, so the <code>open</code> strategy is used and the metadata is publicly accessible.'
    : pass ? `The plugin tries each configured strategy in order; ${okBasic ? 'the Basic auth header matches the configured credentials' : 'the certificate is trusted'}.`
      : `${AUTH[v.auth]} is configured, so open authentication is disabled. The request ${v.sends === 'none' ? 'carries no credentials' : `brings ${who}, which no configured strategy accepts`}.${v.auth === 'mtls' && v.sends === 'none' ? ' For CF mTLS, missing certificate headers give 401 Unauthorized.' : ''}`;
  steps.push({ at: 'auth', token: { title: 'authentication', meta: AUTH[v.auth], pill: pass ? 'ok' : 'denied', lines: [['configured', AUTH[v.auth]], ['request', who], pass ? 'let in' : 'not authenticated'], em: [2] }, ghosts: g, notes: { auth: pass ? 'Let in' : 'Rejected' }, tables: { db: { rows: [] } }, file: 'cfg', code: secure ? [v.auth === 'mtls' ? '"cfMtls"' : '"basic"'] : ['"namespace"'],
    cap: authCap, simple: pass ? 'The door lets the visitor in.' : 'The door stays shut: the visitor has no matching key.' });
  if (!pass) {
    steps.push({ at: 'user:back', token: { title: 'rejected', meta: 'no metadata', pill: 'rejected', lines: ['Rejected: not authenticated'], em: [0] }, ghosts: g, tables: { db: { rows: [] } }, file: 'cfg', code: [],
      cap: 'No ORD information is returned. Only clients that pass one of the configured strategies can read the metadata.', simple: 'The visitor gets nothing.' });
    return { steps, outcome: 'Rejected: not authenticated', files };
  }
  if (v.agg === 'root-only') throw new LabError('includeRootEntities requires generateAggregates: true.');
  steps.push({ at: 'wk', token: { title: 'entry point', meta: 'Service Provider Interface', pill: 'SPI', lines: ['ORD document at', '/ord/v1/documents/ord-document'] }, ghosts: g, notes: { auth: 'Let in', wk: 'Points to the document' }, tables: { db: { rows: [] } }, file: 'calls', code: ['GET /ord/v1/documents'],
    cap: 'The entry point, known as the Service Provider Interface, leads the consumer to the ORD document.', simple: 'The lobby sign says where the directory is.' });
  const rows = resources(v);
  steps.push({ at: 'doc', token: { title: 'compile', meta: 'cds.compile.to.ord', pill: 'compile', lines: ['cds.compile.to.ord(csn)', `namespace: ${ns}`, v.agg === 'off' ? 'generateAggregates: false' : v.agg === 'root' ? 'includeRootEntities: true' : 'aggregates: default'] }, ghosts: g, notes: { auth: 'Let in', wk: 'Done', doc: 'Building' }, tables: { db: { rows: [] } }, file: 'calls', code: ['cds.compile.to.ord'],
    cap: 'The plugin compiles the model to ORD. Override priority: <code>customOrdContent</code> > <code>@ORD.Extensions</code> annotations > CAP annotations > plugin defaults.', simple: 'The directory is written from the building plans.' });
  steps.push({ at: 'db', token: { title: 'ORD document', meta: `${rows.length} resources`, pill: 'document', lines: rows.map((r) => r.ordId), em: [0] }, ghosts: g, active: ['doc'], tables: { db: { rows, fresh: rows.map((r) => r.ordId) } }, file: 'model', code: ['@EntityRelationship.entityType: \'customer.sample:Order\''],
    cap: `One API resource for ${SVC}${v.internal && rows[0].ordId.includes(`:${SVC}:`) && v.cdsns ? ', with the internal namespace stripped' : ''}, and entity types from <code>@EntityRelationship.entityType</code>: ${v.agg === 'off' ? 'without aggregates, the composition root is a root-entity and the rest sub-entities' : v.agg === 'root' ? 'the aggregate, an extra OrderRoot root-entity, and the sub-entity' : 'the composition root is the aggregate and OrderItem, reachable through the composition, is part of it'}. Visibility: ${v.vis !== 'none' ? `defaultVisibility ${v.vis}` : v.policy === 'sap' ? 'internal under SAP policy levels' : 'public'}.`,
    simple: 'The directory lists the app\'s service and its main business objects.' });
  steps.push({ at: 'user:back', token: { title: '200 OK', meta: 'ORD document', pill: 'document', lines: [`${rows.length} resources`, `accessStrategies: ${AUTH[v.auth]}`] }, ghosts: g, tables: { db: { rows } }, file: 'cfg', code: ['"namespace"'],
    cap: `The consumer gets the ORD document. Its access strategies reflect all active authentication methods${v.auth === 'mtls' || v.auth === 'both' ? '; CF mTLS adds <code>sap:cmp-mtls:v1</code>' : ''}.`, simple: 'The visitor gets the directory.' });
  return { steps, outcome: `Served: ${rows.length} resources`, files, summary: rows.map((r) => r.ordId).join(', ') };
}

const DEF = { namespace: 'sap.sample', cdsns: '', internal: '', policy: 'none', vis: 'none', agg: 'default', auth: 'open', sends: 'none' };
const run = (x) => { const r = simulate({ ...DEF, ...x }); r.steps.forEach((st) => { st.files = r.files; }); return r.steps; };
const SCEN = {
  open: run({}),
  basic: run({ auth: 'basic', sends: 'basic' }),
  denied: run({ auth: 'basic', sends: 'none' }),
  roots: run({ agg: 'root', policy: 'sap' }),
};

export function mountOrd(stage) {
  return mountScene(stage, 'od', {
    actors: ACTORS,
    label: 'A consumer reads the ORD document',
    files: [{ id: 'cfg', label: '.cdsrc.json', lang: 'js', code: config(DEF) }, { id: 'model', label: 'srv/model.cds', lang: 'cds', code: MODEL }, { id: 'calls', label: 'API and endpoints', lang: 'js', code: CALLS }],
    codeLabel: 'ORD config, model and endpoints',
    scenarios: SCEN,
    lab: {
      summary: 'Change config and annotations, see the resources',
      intro: 'Set the <code>ord</code> config and the caller\'s credentials, then run it and see which resources the document lists, or whether the caller gets in at all.',
      fields: [
        { id: 'namespace', label: 'ord.namespace', type: 'text' },
        { id: 'cdsns', label: 'CDS namespace of AdminService (empty: none)', type: 'text' },
        { id: 'internal', label: 'ord.internalNamespace (empty: not set)', type: 'text' },
        { id: 'policy', label: 'ord.policyLevels', type: 'select', options: [['none', 'not set'], ['sap', "['sap:core:v1']"]] },
        { id: 'vis', label: 'ord.defaultVisibility', type: 'select', options: [['none', 'not set'], ['public', 'public'], ['internal', 'internal'], ['private', 'private']] },
        { id: 'agg', label: 'ord.entityTypes', type: 'select', options: [['default', 'not set (aggregates on)'], ['off', 'generateAggregates: false'], ['root', 'generateAggregates + includeRootEntities'], ['root-only', 'includeRootEntities only, aggregates off']] },
        { id: 'auth', label: 'ord.authentication', type: 'select', options: [['open', 'none (open)'], ['basic', 'basic'], ['mtls', 'cfMtls'], ['both', 'basic and cfMtls']] },
        { id: 'sends', label: 'The consumer sends', type: 'select', options: [['none', 'no credentials'], ['basic', 'a valid Basic auth header'], ['cert', 'a trusted certificate']] },
      ],
      defaults: DEF,
      presets: [
        { label: 'Defaults: open', values: {}, expect: 'Served: 3 resources', note: 'Without authentication config, metadata is publicly accessible.' },
        { label: 'Basic auth, with credentials', values: { auth: 'basic', sends: 'basic' }, expect: 'Served: 3 resources' },
        { label: 'Basic auth, no credentials', values: { auth: 'basic' }, expect: 'Rejected: not authenticated', note: 'A secure method disables open authentication.' },
        { label: 'Both methods, certificate', values: { auth: 'both', sends: 'cert' }, expect: 'Served: 3 resources', note: 'The first strategy that succeeds is used.' },
        { label: 'No aggregates', values: { agg: 'off' }, expect: 'Served: 3 resources', note: 'root-entity and sub-entity, no relationships.' },
        { label: 'Extra root entity', values: { agg: 'root' }, expect: 'Served: 4 resources', note: 'OrderRoot is added next to the aggregate.' },
        { label: 'Strip the internal namespace', values: { cdsns: 'com.sap.sourcing.api.v1', internal: 'com.sap.sourcing.api.v1' }, expect: 'Served: 3 resources' },
      ],
      challenges: [
        { id: 'od-lock', title: 'Lock the metadata',
          task: 'Make sure a consumer without credentials no longer gets the ORD document.',
          start: {}, outcome: 'Rejected: not authenticated',
          hint: 'Configure any secure authentication method.', solution: { auth: 'basic' },
          done: 'When any secure authentication method is configured, open authentication is automatically disabled.' },
        { id: 'od-short', title: 'Shorter ORD IDs',
          task: 'AdminService lives in the CDS namespace <code>com.sap.sourcing.api.v1</code>. Make its API resource ID <code>sap.sample:apiResource:AdminService:v1</code> without changing the CDS namespace.',
          start: { cdsns: 'com.sap.sourcing.api.v1' }, outcome: 'Served: 3 resources',
          check: (v, r) => (r.summary?.startsWith('sap.sample:apiResource:AdminService:v1') ? true : 'The API resource ID still carries the CDS namespace.'),
          hint: 'The plugin can strip a prefix from fully-qualified service names.', solution: { cdsns: 'com.sap.sourcing.api.v1', internal: 'com.sap.sourcing.api.v1' },
          done: 'internalNamespace strips the CDS namespace prefix from ORD IDs.' },
        { id: 'od-root', title: 'Add the root entity entry',
          task: 'A consumer needs a <code>root-entity</code> entry in addition to the aggregate. Get 4 resources.',
          start: {}, outcome: 'Served: 4 resources',
          hint: 'This option requires generateAggregates: true.', solution: { agg: 'root' },
          done: 'For each aggregate root, an additional root-entity entry is generated alongside it, its ID ending in Root.' },
      ],
      run: (v) => simulate({ ...DEF, ...v }),
    },
    quiz: [
      { q: 'You install <code>@cap-js/ord</code> and configure nothing else. Who can read your app\'s metadata?', options: ['Nobody until you configure authentication', 'Anyone: it is openly accessible'], answer: 1,
        why: 'By installing the plugin, the metadata is made openly accessible. Configure basic authentication (or mTLS) to secure it.' },
      { q: 'Where does a consumer start?', options: ['/.well-known/open-resource-discovery', '/odata/v4/ord'], answer: 0,
        why: 'The single entry point, the Service Provider Interface, is at /.well-known/open-resource-discovery; the document itself at /ord/v1/documents/ord-document.' },
      { q: 'Which annotation makes an entity show up as an ORD entity type?', options: ['@ORD.Extensions.title', '@EntityRelationship.entityType'], answer: 1,
        why: 'Each entity annotated with @EntityRelationship.entityType generates one entity type ORD resource.' },
      { q: 'Since @cap-js/ord 1.5, which protocols get ORD resource definitions?', options: ['OData only', 'OData, REST, GraphQL, MCP and INA'], answer: 1,
        why: 'The September 2026 release notes: the plugin now supports generating ORD resource definitions for OData, REST, GraphQL, MCP and INA protocols.' },
    ],
    quizHref: CAP,
  });
}
