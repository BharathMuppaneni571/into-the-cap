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

// Scene: Telemetry. A request runs through the protocol adapter, ProcessorService and the db
// service; @cap-js/telemetry wraps these functions in spans; when the request has finished, the
// elapsed times are printed to the console (telemetry-to-console, the default) or exported.
// Console output from capire (plugins#telemetry); kinds and options from the plugin's README.

const OUT = `[odata] - GET /odata/v4/processor/Incidents
[telemetry] - elapsed times:
  0.00 → 2.85 = 2.85 ms  GET /odata/v4/processor/Incidents
  0.47 → 1.24 = 0.76 ms    ProcessorService - READ ProcessorService.Incidents
  0.78 → 1.17 = 0.38 ms      db - READ ProcessorService.Incidents
  0.97 → 1.06 = 0.09 ms        @cap-js/sqlite - prepare SELECT json_object('ID',ID,'createdAt',createdAt,'creat…
  1.10 → 1.13 = 0.03 ms        @cap-js/sqlite - stmt.all SELECT json_object('ID',ID,'createdAt',createdAt,'crea…
  1.27 → 1.88 = 0.61 ms    ProcessorService - READ ProcessorService.Incidents.drafts
  1.54 → 1.86 = 0.32 ms      db - READ ProcessorService.Incidents.drafts
  1.74 → 1.78 = 0.04 ms        @cap-js/sqlite - prepare SELECT json_object('ID',ID,'DraftAdministrativeData_Dra…
  1.81 → 1.85 = 0.04 ms        @cap-js/sqlite - stmt.all SELECT json_object('ID',ID,'DraftAdministrativeData_Dr…`;

const METRICS = `[telemetry] - host metrics:
  Process Cpu time in seconds: { user: 1691.832, system: 218.223 }
  Process Cpu usage time 0-1: { user: 82.07801878654074, system: 10.586932682237526 }
  Process Memory usage in bytes: 141049856

[telemetry] - db.pool:
     size | available | pending
      1/1 |       1/1 |       0`;

const CONF = {
  console: `npm add @cap-js/telemetry
cds watch`,
  jaeger: `{
  "cds": {
    "requires": {
      "telemetry": {
        "kind": "to-jaeger"
      }
    }
  }
}

npm add @opentelemetry/exporter-trace-otlp-proto`,
  cloud: `{
  "cds": {
    "requires": {
      "telemetry": {
        "kind": "to-cloud-logging"
      }
    }
  }
}

npm add @grpc/grpc-js
npm add @opentelemetry/exporter-trace-otlp-grpc
npm add @opentelemetry/exporter-metrics-otlp-grpc`,
  off: `NO_TELEMETRY=true cds watch`,
  metrics: `npm add @cap-js/telemetry
npm add @opentelemetry/instrumentation-host-metrics
cds watch`,
};

// spans of the first five lines of capire's output
const SP = [
  { n: 1, line: '0.00 → 2.85 = 2.85 ms  GET /odata/v4/processor/Incidents', span: 'GET /odata/v4/processor/Incidents', ms: '2.85 ms' },
  { n: 2, line: '0.47 → 1.24 = 0.76 ms    ProcessorService - READ ProcessorService.Incidents', span: 'ProcessorService - READ', ms: '0.76 ms' },
  { n: 3, line: '0.78 → 1.17 = 0.38 ms      db - READ ProcessorService.Incidents', span: 'db - READ', ms: '0.38 ms' },
  { n: 4, line: '0.97 → 1.06 = 0.09 ms        @cap-js/sqlite - prepare SELECT …', span: '@cap-js/sqlite - prepare', ms: '0.09 ms' },
  { n: 5, line: '1.10 → 1.13 = 0.03 ms        @cap-js/sqlite - stmt.all SELECT …', span: '@cap-js/sqlite - stmt.all', ms: '0.03 ms' },
];

const ENDS = {
  console: { icon: 'terminal', title: 'Console', sub: 'telemetry-to-console', name: 'console', columns: ['output'] },
  off: { icon: 'terminal', title: 'Console', sub: 'NO_TELEMETRY', name: 'console', columns: ['output'] },
  metrics: { icon: 'terminal', title: 'Console', sub: 'telemetry-to-console', name: 'console', columns: ['output'] },
  jaeger: { icon: 'cloud', title: 'Jaeger', sub: 'telemetry-to-jaeger', name: 'traces', columns: ['span', 'duration'] },
  cloud: { icon: 'cloud', title: 'SAP Cloud Logging', sub: 'telemetry-to-cloud-logging', name: 'traces and metrics', columns: ['span', 'duration'] },
};

function actors(k) {
  const e = ENDS[k];
  const start = k === 'metrics'
    ? { id: 'user', kind: 'app', title: 'Your app', sub: 'running', outCaption: 'Runs', inCaption: '', grow: 0.85, min: 160 }
    : { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.85, min: 160 };
  return [start,
    { id: 'srv', kind: 'service', title: 'cds.Service', sub: 'wrapped by @cap-js/telemetry', grow: 3, stations: [
      { id: 'http', title: 'GET', code: 'protocol adapter' },
      { id: 'app', title: 'ProcessorService', code: 'READ Incidents' },
      { id: 'db', title: 'db', code: '@cap-js/sqlite' },
    ] },
    { id: 'out', kind: 'db', icon: e.icon, plain: true, noBack: true, title: e.title, sub: e.sub, inCaption: k === 'console' || k === 'off' || k === 'metrics' ? 'Printed' : 'Exported', outCaption: '', grow: k === 'jaeger' || k === 'cloud' ? 1.6 : 2, min: 260,
      table: { name: e.name, key: 'n', columns: e.columns, rows: [] } }];
}

function steps(k) {
  const S = [];
  const exp = k === 'jaeger' || k === 'cloud';
  const empty = { out: { rows: [], empty: exp ? 'Nothing exported yet' : 'Nothing printed yet' } };
  const off = k === 'off';
  const file = 'conf';

  if (k === 'metrics') {
    const rows = [
      { n: 1, output: '[telemetry] - host metrics:' }, { n: 2, output: '  Process Memory usage in bytes: 141049856' },
      { n: 3, output: '[telemetry] - db.pool:' }, { n: 4, output: '     size | available | pending' }, { n: 5, output: '      1/1 |       1/1 |       0' },
    ];
    S.push({ at: 'user', token: { title: 'metrics', meta: 'at runtime', pill: 'metrics', lines: ['measurements captured', 'at runtime'] }, tables: empty, file: 'conf', code: ['instrumentation-host-metrics'],
      cap: 'Metrics are measurements captured at runtime. Host metrics come from <code>@opentelemetry/instrumentation-host-metrics</code>, if that package is in your dependencies.' });
    S.push({ at: 'db', token: { title: 'db.pool', meta: 'generic-pool', pill: 'db.pool', lines: [['size', '1/1'], ['available', '1/1'], ['pending', '0']] }, dim: ['http', 'app'], notes: { db: 'Pool info' }, tables: empty, file: 'out', code: ['[telemetry] - db.pool:'],
      cap: 'The plugin also observes the database pool: the pool info statistics of <code>generic-pool</code>. Persistent queue metrics are collected too, with <code>@sap/cds</code> 9 or later.' });
    S.push({ at: 'out', token: { title: 'printed', meta: 'metrics', pill: 'console', lines: ['host metrics', 'db.pool'] }, dim: ['http', 'app'], tables: { out: { rows: rows.slice(0, 2), fresh: [1, 2] } }, file: 'out', code: ['[telemetry] - host metrics:', 'Process Memory usage'],
      cap: 'To avoid spamming the console, only <code>process.*</code> host metrics are printed by default.' });
    S.push({ at: 'out', token: { title: 'printed', meta: 'metrics', pill: 'console', lines: ['db.pool', 'size | available | pending'] }, dim: ['http', 'app'], tables: { out: { rows, fresh: [3, 4, 5] } }, file: 'out', code: ['[telemetry] - db.pool:', 'size | available', '1/1 |'],
      cap: 'The <code>db.pool</code> metrics follow. Set <code>cds.requires.telemetry.metrics._db_pool</code> to <code>false</code> to switch them off; the README calls that option beta.' });
    return S;
  }

  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'GET', pill: 'GET', lines: ['GET /odata/v4/processor/Incidents'] }, tables: empty, file, code: [off ? 'NO_TELEMETRY' : exp ? '"kind"' : 'npm add @cap-js/telemetry'],
    cap: off ? 'The plugin is installed, but the environment variable <code>NO_TELEMETRY</code> is set to something truthy, which disables it.'
      : exp ? `With <code>kind</code> set to <code>${k === 'jaeger' ? 'to-jaeger' : 'to-cloud-logging'}</code>, telemetry is exported instead of printed. You bring the exporter packages yourself.`
        : 'By enabling the plugin in your project, various kinds of telemetry data are collected automatically. A user reads incidents.' });
  const note = (i) => (off ? undefined : SP[i].ms);
  const tok = (i, title, lines) => ({ title, meta: off ? 'no span' : `span ${SP[i].ms}`, pill: title, lines });
  S.push({ at: 'http', token: tok(0, 'GET', ['/odata/v4/processor/Incidents']), notes: off ? {} : { http: 'Span opened' }, tables: empty, file: 'out', code: off ? [] : ['[odata] - GET /odata/v4/processor/Incidents'],
    cap: off ? 'The request is served as always, without spans.' : 'The protocol adapter receives the request. The plugin opens the root span of a trace for it.' });
  S.push({ at: 'app', token: tok(1, 'READ', ['ProcessorService.Incidents']), notes: off ? {} : { http: 'Span open', app: 'Span opened' }, tables: empty, file: 'out', code: off ? [] : ['ProcessorService - READ ProcessorService.Incidents'],
    cap: off ? '<code>ProcessorService</code> handles the READ.' : 'The plugin wraps all essential functions of <code>cds.Service</code> and its derivates, so the READ on <code>ProcessorService</code> gets a child span.' });
  S.push({ at: 'db', token: tok(2, 'READ', ['db - READ', 'prepare SELECT …', 'stmt.all SELECT …']), notes: off ? {} : { http: 'Span open', app: 'Span open', db: 'Spans opened' }, tables: empty, file: 'out', code: off ? [] : ['db - READ ProcessorService.Incidents', '@cap-js/sqlite - prepare', '@cap-js/sqlite - stmt.all'],
    cap: off ? 'The database reads the rows.' : 'The db service gets a span too. For <code>@cap-js</code> databases this includes <code>prepare()</code> and the following <code>stmt.all()</code>. Database tracing is limited to <code>@cap-js/cds-dbs</code>-based databases.' });
  const done = off ? {} : { http: note(0), app: note(1), db: `${note(2)}, ${note(3)}, ${note(4)}` };
  S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['{ value: [ …Incidents ] }'] }, notes: done, tables: empty, file: 'out', code: off ? [] : ['0.00 → 2.85 = 2.85 ms'],
    cap: off ? 'The user gets the incidents back.' : 'The response goes back, and every span is closed with its elapsed time: 2.85 ms for the whole request.' });
  if (off) {
    S.push({ at: 'out', route: 'direct', token: { title: 'no telemetry', meta: 'disabled', pill: 'nothing', lines: ['no spans', 'nothing printed'] }, tables: { out: { rows: [], empty: 'Nothing printed' } }, file, code: ['NO_TELEMETRY'],
      cap: 'Nothing reaches the console. Remove <code>NO_TELEMETRY</code> to switch the plugin on again.' });
    return S;
  }
  if (exp) {
    const rows = SP.map((s) => ({ n: s.n, span: s.span, duration: s.ms }));
    S.push({ at: 'out', route: 'direct', token: { title: 'trace', meta: '5 spans', pill: 'export', lines: SP.slice(0, 3).map((s) => [s.ms, s.span]) }, notes: done, tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file, code: ['"kind"', 'npm add @opentelemetry'],
      cap: k === 'jaeger' ? 'The trace is exported to Jaeger. Jaeger doesn\'t support metrics, so only a trace exporter is needed. Run Jaeger locally and open <code>localhost:16686</code> to see the traces.'
        : 'Traces and metrics are exported to SAP Cloud Logging. The app must be bound to a SAP Cloud Logging instance created with <code>ingest_otlp</code> enabled.' });
    return S;
  }
  const rows = [{ n: 0, output: '[telemetry] - elapsed times:' }, ...SP.map((s) => ({ n: s.n, output: s.line }))];
  S.push({ at: 'out', route: 'direct', token: { title: 'elapsed times', meta: 'console', pill: 'console', lines: SP.slice(0, 3).map((s) => [s.ms, s.span]) }, notes: done, tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file: 'out', code: ['[telemetry] - elapsed times:', '0.00 → 2.85', '0.47 → 1.24', '0.78 → 1.17', '0.97 → 1.06', '1.10 → 1.13'],
    cap: '<code>telemetry-to-console</code>, the default kind in development and production, prints the trace as elapsed times, indented by span. No additional dependencies are needed.' });
  return S;
}

export function mountTelemetry(stage) {
  mountScene(stage, {
    flow: '#tm-flow', code: '#tm-code', choices: '#tm-choices', initial: 'console',
    label: 'A request leaving spans in each layer, then printed or exported', name: 'Telemetry',
    codeLabel: 'Setup and console output',
    files: [
      { id: 'conf', label: 'setup', lang: 'text', code: CONF.console },
      { id: 'out', label: 'console output', lang: 'text', code: OUT },
    ],
    setCode(code, k) {
      code.setCode('conf', CONF[k]);
      code.setCode('out', k === 'metrics' ? METRICS : OUT);
    },
    actors, steps,
  });
}
