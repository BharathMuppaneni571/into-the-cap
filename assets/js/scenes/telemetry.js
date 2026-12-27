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

// Scene: Telemetry. A request runs through the HTTP layer, ProcessorService and the db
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

const TM_HREF = 'https://cap.cloud.sap/docs/plugins/#telemetry';
const TM_SAYS = 'The Telemetry plugin provides observability features such as tracing and metrics, including automatic OpenTelemetry instrumentation.';
const TM_EXPORT = 'Telemetry data can be exported to SAP Cloud Logging and Dynatrace. Node.js additionally supports Jaeger.';
const ENDS = {
  console: { icon: 'terminal', title: 'Console', sub: 'telemetry-to-console', name: 'console', columns: ['output'] },
  off: { icon: 'terminal', title: 'Console', sub: 'NO_TELEMETRY', name: 'console', columns: ['output'] },
  metrics: { icon: 'terminal', title: 'Console', sub: 'telemetry-to-console', name: 'console', columns: ['output'] },
  jaeger: { icon: 'cloud', title: 'Jaeger', sub: 'telemetry-to-jaeger', name: 'traces', columns: ['span', 'duration'] },
  cloud: { icon: 'cloud', title: 'SAP Cloud Logging', sub: 'telemetry-to-cloud-logging', name: 'traces and metrics', columns: ['span', 'duration'] },
  dynatrace: { icon: 'cloud', title: 'Dynatrace', sub: 'telemetry-to-dynatrace', name: 'traces and metrics', columns: ['span', 'duration'] },
};
const END_INFO = {
  terminal: { what: 'The terminal your app runs in. With the default kind <code>telemetry-to-console</code>, the plugin prints traces and metrics here; no extra packages are needed.',
    like: 'A stopwatch read-out pinned to the kitchen wall: after each order you see how long every cook took.', capire: TM_SAYS, href: TM_HREF },
  cloud: { what: 'A tool outside your app that collects telemetry. The plugin exports the spans (and, except for Jaeger, metrics) to it, using exporter packages you add yourself.',
    like: 'Sending the stopwatch times to head office, where someone charts them over weeks.', capire: TM_EXPORT, href: TM_HREF },
};

// a scene key is a scenario ('console', 'metrics', …) or, from the lab, 'trace:<end>' / 'metrics:<end>'
function actors(k) {
  const [base, endKey] = k.split(':');
  const ek = endKey || base;
  const e = ENDS[ek];
  const metrics = base === 'metrics';
  const printed = ek === 'console' || ek === 'off' || ek === 'metrics';
  const start = metrics
    ? { id: 'user', kind: 'app', title: 'Your app', sub: 'running', outCaption: 'Runs', inCaption: '', grow: 0.85, min: 160,
      info: { what: 'Your CAP app while it runs. Metrics are measurements captured at runtime, like memory use or how busy the database pool is.', like: 'A car on the road: the dashboard keeps showing speed and fuel while you drive.' } }
    : { id: 'user', kind: 'user', title: 'User', sub: 'browser', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 0.85, min: 160,
      info: { what: 'Someone reading incidents in a browser. The request itself is ordinary: the plugin measures it without changing it.', like: 'A customer ordering at a restaurant who never sees the kitchen stopwatch.' } };
  return [start,
    { id: 'srv', kind: 'service', title: 'cds.Service', sub: 'wrapped by @cap-js/telemetry', grow: 3,
      info: { what: 'Your app\'s services with the plugin added. The plugin wraps the essential functions of <code>cds.Service</code> and its derivates, so each layer a request passes through gets a span: a named piece of work with a start and an end.',
        like: 'A kitchen where a stopwatch starts when each cook picks up an order and stops when they hand it on.', capire: TM_SAYS, href: TM_HREF },
      stations: [
        { id: 'http', title: 'GET', code: 'HTTP request', does: 'Outermost span: the whole request',
          info: { what: 'The incoming HTTP request. In capire\'s output, <code>GET /odata/v4/processor/Incidents</code> is the outermost span: it lasts for the whole request, and the other spans are indented under it. The README lists <code>@opentelemetry/instrumentation-http</code> among the default instrumentations.', like: 'The waiter\'s stopwatch: it runs from taking the order until the plate is served.', href: TM_HREF } },
        { id: 'app', title: 'ProcessorService', code: 'READ Incidents', does: 'Its READ gets a child span',
          info: { what: 'Your service handling the READ. It gets a child span inside the request\'s span.', like: 'The head cook\'s stopwatch, running inside the waiter\'s.', href: TM_HREF } },
        { id: 'db', title: 'db', code: '@cap-js/sqlite', does: 'Spans for the query, prepare and run',
          info: { what: 'The database service. It gets a span too, and with <code>@cap-js</code> databases also spans for preparing and running the SQL statement. The README limits database tracing to <code>@cap-js/cds-dbs</code>-based databases.',
            like: 'The storeroom\'s stopwatch: how long it took to find the ingredients.', href: TM_HREF } },
      ] },
    { id: 'out', kind: 'db', icon: e.icon, plain: true, noBack: true, title: e.title, sub: e.sub, inCaption: printed ? 'Printed' : 'Exported', outCaption: '', grow: ek === 'console' || ek === 'off' || ek === 'metrics' ? 2 : 1.6, min: 260,
      info: END_INFO[e.icon],
      table: { name: e.name, key: 'n', columns: e.columns, rows: [],
        info: printed ? { what: 'The lines the plugin printed. For a trace: each span\'s start, end and elapsed time in milliseconds, indented under its parent.', like: 'The stopwatch read-out, one line per cook.' }
          : { what: 'The spans that arrived at the tool, each with its duration.', like: 'Head office\'s list of timings.' } } }];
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
    cap: off ? 'The request is served as always, without spans.' : 'The HTTP request arrives. In the trace, its span is the outermost one, lasting for the whole request.' });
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

/* ----- simple words: one plain sentence per step ----- */
const SIMPLE = {
  console: [
    'The telemetry plugin is switched on, and a user asks for the list of incidents.',
    'The request arrives, and a stopwatch starts for the whole request.',
    'The service starts working on it, and its own stopwatch starts inside the first one.',
    'The database part gets its own stopwatches too, for preparing and running the query.',
    'The answer goes back to the user, and every stopwatch stops. The whole request took 2.85 ms.',
    'The times are printed in the terminal, one line per stopwatch, indented to show what ran inside what.',
  ],
  jaeger: [
    'The plugin is set to send its times to Jaeger, a tool for looking at traces. A user asks for the incidents.',
    'The request arrives, and a stopwatch starts for the whole request.',
    'The service starts working on it, and its own stopwatch starts inside the first one.',
    'The database part gets its own stopwatches too.',
    'The answer goes back to the user, and every stopwatch stops.',
    'The times are sent to Jaeger instead of being printed. Jaeger only takes traces, not metrics.',
  ],
  cloud: [
    'The plugin is set to send its times to SAP Cloud Logging. A user asks for the incidents.',
    'The request arrives, and a stopwatch starts for the whole request.',
    'The service starts working on it, and its own stopwatch starts inside the first one.',
    'The database part gets its own stopwatches too.',
    'The answer goes back to the user, and every stopwatch stops.',
    'The times, and the other measurements, are sent to SAP Cloud Logging.',
  ],
  metrics: [
    'While the app runs, the plugin keeps measuring things, like how much memory it uses.',
    'It also watches the pool of database connections: how many there are and how many are free.',
    'Only the memory and CPU numbers of the app itself are printed, so the terminal doesn\'t get flooded.',
    'Then the database pool numbers are printed too.',
  ],
  off: [
    'The plugin is installed, but a setting called <code>NO_TELEMETRY</code> switches it off.',
    'The request arrives as always. No stopwatch starts.',
    'The service handles it as always.',
    'The database reads the incidents as always.',
    'The user gets the incidents back.',
    'Nothing is printed, because the plugin is off.',
  ],
};

/* ----- the lab: change the kind, the packages, the environment and the request ----- */
const KINDS = {
  'to-console': { end: 'console', pkgs: [] },
  'to-jaeger': { end: 'jaeger', pkgs: ['@opentelemetry/exporter-trace-otlp-proto'] },
  'to-cloud-logging': { end: 'cloud', pkgs: ['@grpc/grpc-js', '@opentelemetry/exporter-trace-otlp-grpc', '@opentelemetry/exporter-metrics-otlp-grpc'] },
  'to-dynatrace': { end: 'dynatrace', pkgs: ['@opentelemetry/exporter-trace-otlp-proto', '@opentelemetry/exporter-metrics-otlp-proto'] },
};
const DONE = { console: 'Done: printed to the console', jaeger: 'Done: exported to Jaeger', cloud: 'Done: exported to SAP Cloud Logging', dynatrace: 'Done: exported to Dynatrace' };
const TRACE_PATH = '/odata/v4/processor/Incidents';

function confFor(v) {
  const k = KINDS[v.kind];
  const L = [];
  if (v.kind !== 'to-console') L.push(`{\n  "cds": {\n    "requires": {\n      "telemetry": {\n        "kind": "${v.kind}"${v.dbPool ? '' : ',\n        "metrics": { "_db_pool": false }'}\n      }\n    }\n  }\n}`);
  else if (!v.dbPool) L.push('{\n  "cds": {\n    "requires": {\n      "telemetry": {\n        "metrics": { "_db_pool": false }\n      }\n    }\n  }\n}');
  L.push('npm add @cap-js/telemetry');
  if (v.exporters) k.pkgs.forEach((x) => L.push(`npm add ${x}`));
  if (v.hostMetrics) L.push('npm add @opentelemetry/instrumentation-host-metrics');
  const env = String(v.noTel).trim();
  L.push(env ? `NO_TELEMETRY=${env} cds watch` : 'cds watch');
  return L.join('\n');
}

function simulateTM(v) {
  const kind = KINDS[v.kind];
  const env = String(v.noTel).trim();
  let off = false;
  if (env) {
    if (/^(true|1|yes)$/i.test(env)) off = true;
    else if (/^(false|0|no|off)$/i.test(env)) throw new LabError(`The README only says that NO_TELEMETRY set to something truthy disables the plugin. Whether "${env}" counts isn't stated: use true, or leave it empty.`);
    else throw new LabError('Set NO_TELEMETRY to true to disable the plugin, or leave it empty.');
  }
  if (!off && kind.pkgs.length && !v.exporters) throw new LabError(`The README lists ${kind.pkgs.join(', ')} as required for ${v.kind}. Switch on "exporter packages installed": what happens without them isn't modelled.`);
  const ek = kind.end;
  const exp = ek !== 'console';
  const S = [];
  const empty = { out: { rows: [], empty: exp ? 'Nothing exported yet' : 'Nothing printed yet' } };

  if (v.mode === 'metrics') {
    if (off) {
      S.push({ at: 'user', token: { title: 'no metrics', meta: 'disabled', pill: 'off', lines: ['NO_TELEMETRY=' + env] }, tables: empty, file: 'conf', code: ['NO_TELEMETRY'],
        cap: '<code>NO_TELEMETRY</code> is set to something truthy, which disables the plugin.', simple: 'The plugin is switched off, so nothing is measured.' });
      S.push({ at: 'out', route: 'direct', token: { title: 'nothing', meta: 'disabled', pill: 'nothing', lines: ['nothing printed'] }, dim: ['http', 'app', 'db'], tables: { out: { rows: [], empty: 'Nothing' } }, file: 'conf', code: ['NO_TELEMETRY'],
        cap: 'No metrics reach the console.', simple: 'Nothing is printed.' });
      return { steps: S, outcome: 'Done: plugin disabled', scene: 'metrics:off' };
    }
    if (ek === 'jaeger') throw new LabError('Jaeger does not support metrics, so to-jaeger only needs a trace exporter. Pick "Trace a request", or another kind, to see metrics.');
    if (!v.hostMetrics && !v.dbPool) throw new LabError('With neither host metrics nor db.pool metrics, only queue metrics would be left, which this simulation doesn\'t model. Switch one of them on.');
    const rows = [];
    if (v.hostMetrics) rows.push({ n: 1, output: '[telemetry] - host metrics:' }, { n: 2, output: '  Process Memory usage in bytes: 141049856' });
    if (v.dbPool) rows.push({ n: 3, output: '[telemetry] - db.pool:' }, { n: 4, output: '     size | available | pending' }, { n: 5, output: '      1/1 |       1/1 |       0' });
    S.push({ at: 'user', token: { title: 'metrics', meta: 'at runtime', pill: 'metrics', lines: ['measurements captured', 'at runtime'] }, tables: empty, file: 'conf', code: v.hostMetrics ? ['instrumentation-host-metrics'] : [],
      cap: v.hostMetrics ? 'Metrics are measurements captured at runtime. Host metrics come from <code>@opentelemetry/instrumentation-host-metrics</code>, as the package is in your dependencies.' : 'Metrics are measurements captured at runtime. <code>@opentelemetry/instrumentation-host-metrics</code> isn\'t in your dependencies, so there are no host metrics.',
      simple: v.hostMetrics ? 'While the app runs, the plugin measures things like memory use.' : 'While the app runs, the plugin measures things, but not memory use: that needs an extra package.' });
    S.push({ at: 'db', token: v.dbPool ? { title: 'db.pool', meta: 'generic-pool', pill: 'db.pool', lines: [['size', '1/1'], ['available', '1/1'], ['pending', '0']] } : { title: 'db.pool', meta: 'switched off', pill: 'off', lines: ['_db_pool: false'] }, dim: ['http', 'app'], notes: { db: v.dbPool ? 'Pool info' : 'Not collected' }, tables: empty, file: v.dbPool ? 'out' : 'conf', code: v.dbPool ? ['[telemetry] - db.pool:'] : ['"_db_pool": false'],
      cap: v.dbPool ? 'The plugin observes the database pool: the pool info statistics of <code>generic-pool</code>.' : 'With <code>cds.requires.telemetry.metrics._db_pool</code> set to <code>false</code>, the <code>db.pool</code> metrics are not collected.',
      simple: v.dbPool ? 'It also watches the database connections: how many there are and how many are free.' : 'Watching the database connections is switched off.' });
    if (exp) {
      S.push({ at: 'out', token: { title: 'metrics', meta: 'exported', pill: 'export', lines: rows.filter((r) => /\[telemetry\]/.test(r.output)).map((r) => r.output.replace(/^\[telemetry\] - |:$/g, '')) }, dim: ['http', 'app'], tables: { out: { rows: rows.filter((r) => /\[telemetry\]/.test(r.output)).map((r) => ({ n: r.n, span: r.output.replace(/^\[telemetry\] - |:$/g, ''), duration: 'metric' })), fresh: rows.map((r) => r.n) } }, file: 'conf', code: ['"kind"'],
        cap: `With <code>${v.kind}</code>, traces and metrics are exported to ${ENDS[ek].title} instead of being printed.`, simple: `The measurements are sent to ${ENDS[ek].title}.` });
      return { steps: S, outcome: DONE[ek], scene: `metrics:${ek}` };
    }
    S.push({ at: 'out', token: { title: 'printed', meta: 'metrics', pill: 'console', lines: rows.filter((r) => /\[telemetry\]/.test(r.output)).map((r) => r.output) }, dim: ['http', 'app'], tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file: 'out', code: [v.hostMetrics ? '[telemetry] - host metrics:' : '[telemetry] - db.pool:'],
      cap: `${v.hostMetrics ? 'To avoid spamming the console, only <code>process.*</code> host metrics are printed. ' : ''}${v.dbPool ? 'The <code>db.pool</code> metrics are printed as a table.' : ''}`,
      simple: `${v.hostMetrics ? 'The app\'s own memory and CPU numbers are printed. ' : ''}${v.dbPool ? 'The database connection numbers are printed.' : ''}`.trim() });
    return { steps: S, outcome: DONE.console, scene: 'metrics:metrics' };
  }

  const path = String(v.path).trim();
  if (path !== TRACE_PATH && path !== '/health') throw new LabError(`This example has two paths: ${TRACE_PATH}, or /health.`);
  const health = path === '/health';
  const scene = off ? 'trace:off' : `trace:${ek}`;
  S.push({ at: 'user', token: { title: 'HTTP request', meta: 'GET', pill: 'GET', lines: [`GET ${path}`] }, tables: empty, file: 'conf', code: [off ? 'NO_TELEMETRY' : 'npm add @cap-js/telemetry'],
    cap: off ? 'The plugin is installed, but <code>NO_TELEMETRY</code> is set to something truthy, which disables it.' : `A user sends <code>GET ${path}</code>.${exp ? ` The kind is <code>${v.kind}</code>, so telemetry is exported.` : ''}`,
    simple: off ? 'The plugin is switched off. A user sends a request.' : `A user sends a request to ${health ? 'the health check' : 'read incidents'}.` });
  if (!off && health) {
    S.push({ at: 'http', token: { title: 'GET', meta: 'ignored', pill: 'GET', lines: ['/health', 'ignoreIncomingPaths'] }, notes: { http: 'Not sampled' }, dim: ['app', 'db'], tables: empty, file: 'conf', code: [],
      cap: 'The default sampler is a <code>ParentBasedSampler</code> with <code>ignoreIncomingPaths: ["/health"]</code>, so no trace is recorded for this request.', simple: 'Health checks are on the ignore list, so no stopwatch starts.' });
    S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'health', pill: 'response', lines: ['health check answered'] }, dim: ['app', 'db'], tables: empty, file: 'conf', code: [],
      cap: 'The health check is answered as usual.', simple: 'The health check gets its answer.' });
    S.push({ at: 'out', route: 'direct', token: { title: 'nothing', meta: 'not sampled', pill: 'nothing', lines: ['no spans for /health'] }, dim: ['app', 'db'], tables: { out: { rows: [], empty: exp ? 'Nothing exported' : 'Nothing printed' } }, file: 'conf', code: [],
      cap: 'No spans, so nothing is printed or exported for it.', simple: 'Nothing is printed for it.' });
    return { steps: S, outcome: 'Done: not traced', scene };
  }
  const tok = (i, title, lines) => ({ title, meta: off ? 'no span' : `span ${SP[i].ms}`, pill: title, lines });
  S.push({ at: 'http', token: tok(0, 'GET', [TRACE_PATH]), notes: off ? {} : { http: 'Span opened' }, tables: empty, file: 'out', code: off ? [] : ['[odata] - GET /odata/v4/processor/Incidents'],
    cap: off ? 'The request is served as always, without spans.' : 'The HTTP request arrives. Its span is the outermost one in the trace.', simple: off ? 'The request arrives. No stopwatch starts.' : 'The request arrives, and a stopwatch starts for the whole request.' });
  S.push({ at: 'app', token: tok(1, 'READ', ['ProcessorService.Incidents']), notes: off ? {} : { http: 'Span open', app: 'Span opened' }, tables: empty, file: 'out', code: off ? [] : ['ProcessorService - READ ProcessorService.Incidents'],
    cap: off ? '<code>ProcessorService</code> handles the READ.' : 'The READ on <code>ProcessorService</code> gets a child span.', simple: off ? 'The service handles it.' : 'The service\'s own stopwatch starts inside the first one.' });
  S.push({ at: 'db', token: tok(2, 'READ', ['db - READ', 'prepare SELECT …', 'stmt.all SELECT …']), notes: off ? {} : { http: 'Span open', app: 'Span open', db: 'Spans opened' }, tables: empty, file: 'out', code: off ? [] : ['db - READ ProcessorService.Incidents'],
    cap: off ? 'The database reads the rows.' : 'The db service gets a span, and <code>@cap-js/sqlite</code> adds spans for <code>prepare</code> and <code>stmt.all</code>.', simple: off ? 'The database reads the incidents.' : 'The database part gets its own stopwatches.' });
  const done = off ? {} : { http: SP[0].ms, app: SP[1].ms, db: `${SP[2].ms}, ${SP[3].ms}, ${SP[4].ms}` };
  S.push({ at: 'user:back', route: 'direct', token: { title: 'HTTP response', meta: 'incidents', pill: 'response', lines: ['{ value: [ …Incidents ] }'] }, notes: done, tables: empty, file: 'out', code: off ? [] : ['0.00 → 2.85 = 2.85 ms'],
    cap: off ? 'The user gets the incidents back.' : 'The response goes back, and every span is closed with its elapsed time.', simple: off ? 'The user gets the incidents back.' : 'The answer goes back, and every stopwatch stops.' });
  if (off) {
    S.push({ at: 'out', route: 'direct', token: { title: 'no telemetry', meta: 'disabled', pill: 'nothing', lines: ['no spans', 'nothing printed'] }, tables: { out: { rows: [], empty: 'Nothing printed' } }, file: 'conf', code: ['NO_TELEMETRY'],
      cap: 'Nothing is printed or exported.', simple: 'Nothing is printed, because the plugin is off.' });
    return { steps: S, outcome: 'Done: plugin disabled', scene };
  }
  if (exp) {
    const rows = SP.map((s) => ({ n: s.n, span: s.span, duration: s.ms }));
    S.push({ at: 'out', route: 'direct', token: { title: 'trace', meta: '5 spans', pill: 'export', lines: SP.slice(0, 3).map((s) => [s.ms, s.span]) }, notes: done, tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file: 'conf', code: ['"kind"'],
      cap: { jaeger: 'The trace is exported to Jaeger, which supports traces only.', cloud: 'The trace is exported to SAP Cloud Logging. The app must be bound to a SAP Cloud Logging instance created with <code>ingest_otlp</code> enabled.', dynatrace: 'The trace is exported to Dynatrace. The app must be bound to a Dynatrace instance, with a token that has the ingest scopes.' }[ek],
      simple: `The times are sent to ${ENDS[ek].title} instead of being printed.` });
    return { steps: S, outcome: DONE[ek], scene };
  }
  const rows = [{ n: 0, output: '[telemetry] - elapsed times:' }, ...SP.map((s) => ({ n: s.n, output: s.line }))];
  S.push({ at: 'out', route: 'direct', token: { title: 'elapsed times', meta: 'console', pill: 'console', lines: SP.slice(0, 3).map((s) => [s.ms, s.span]) }, notes: done, tables: { out: { rows, fresh: rows.map((r) => r.n) } }, file: 'out', code: ['[telemetry] - elapsed times:'],
    cap: '<code>telemetry-to-console</code> prints the trace as elapsed times, indented by span.', simple: 'The times are printed in the terminal, one line per stopwatch.' });
  return { steps: S, outcome: DONE.console, scene };
}

const TM_DEFAULTS = { mode: 'trace', path: TRACE_PATH, kind: 'to-console', exporters: true, noTel: '', hostMetrics: true, dbPool: true };
const TM_PRESETS = [
  { label: 'Trace a request', values: {}, expect: 'Done: printed to the console', note: 'The default kind prints elapsed times.' },
  { label: 'Health check', values: { path: '/health' }, expect: 'Done: not traced', note: 'The default sampler ignores incoming <code>/health</code> requests.' },
  { label: 'NO_TELEMETRY=true', values: { noTel: 'true' }, expect: 'Done: plugin disabled', note: 'Something truthy disables the plugin.' },
  { label: 'Export to Jaeger', values: { kind: 'to-jaeger' }, expect: 'Done: exported to Jaeger', note: 'Needs only a trace exporter.' },
  { label: 'Cloud Logging metrics', values: { mode: 'metrics', kind: 'to-cloud-logging' }, expect: 'Done: exported to SAP Cloud Logging', note: 'This kind exports traces and metrics.' },
  { label: 'Metrics, no db.pool', values: { mode: 'metrics', dbPool: false }, expect: 'Done: printed to the console', note: '<code>_db_pool: false</code> switches the pool metrics off; host metrics remain.' },
  { label: 'Dynatrace', values: { kind: 'to-dynatrace' }, expect: 'Done: exported to Dynatrace', note: 'Needs the two OTLP proto exporters and a binding to Dynatrace.' },
];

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
      const base = k.split(':')[0];
      code.setCode('conf', CONF[base] || CONF.console);
      code.setCode('out', base === 'metrics' ? METRICS : OUT);
    },
    actors, steps, simple: SIMPLE,
    lab: {
      summary: 'Change the kind, the packages and the request',
      intro: 'Pick what the plugin does, which packages are installed and whether <code>NO_TELEMETRY</code> is set, then run it. The setup panel shows the commands for what you chose.',
      fields: [
        { id: 'mode', label: 'Watch', type: 'select', options: [['trace', 'Trace a request'], ['metrics', 'Metrics while running']] },
        { id: 'kind', label: '<code>telemetry.kind</code>', type: 'select', options: Object.keys(KINDS) },
        { id: 'path', label: 'Request path', type: 'text', hint: '/odata/v4/processor/Incidents or /health' },
        { id: 'noTel', label: '<code>NO_TELEMETRY</code> value', type: 'text', hint: 'Empty, or true' },
        { id: 'exporters', label: 'Exporter packages for this kind installed', type: 'toggle' },
        { id: 'hostMetrics', label: '<code>instrumentation-host-metrics</code> installed', type: 'toggle' },
        { id: 'dbPool', label: 'Collect <code>db.pool</code> metrics', type: 'toggle' },
      ],
      defaults: TM_DEFAULTS,
      presets: TM_PRESETS,
      run: simulateTM,
      challenges: [
        { id: 'tm-jaeger', title: 'Traces to Jaeger',
          task: 'The kind is <code>to-jaeger</code>, but the run is refused. Get the request\'s trace exported to Jaeger.',
          start: { kind: 'to-jaeger', exporters: false },
          outcome: 'Done: exported to Jaeger',
          check: (v) => (v.kind === 'to-jaeger' ? true : 'Keep the kind to-jaeger.'),
          hint: 'Each kind except the console one needs exporter packages that you add yourself.',
          solution: { exporters: true },
          done: '<code>telemetry-to-jaeger</code> exports traces to Jaeger. As Jaeger does not support metrics, the only additional dependency is the trace exporter <code>@opentelemetry/exporter-trace-otlp-proto</code>.' },
        { id: 'tm-off', title: 'Switch it off',
          task: 'Stop all telemetry output for the request, without uninstalling the plugin or changing the kind.',
          start: {},
          outcome: 'Done: plugin disabled',
          check: (v) => (v.kind === 'to-console' ? true : 'Keep the default kind.'),
          hint: 'An environment variable disables the plugin.',
          solution: { noTel: 'true' },
          done: 'The plugin can be disabled by setting the environment variable <code>NO_TELEMETRY</code> to something truthy.' },
        { id: 'tm-pool', title: 'Metrics without host metrics',
          task: '<code>@opentelemetry/instrumentation-host-metrics</code> isn\'t installed, and the run is refused. Get metrics printed to the console without installing it.',
          start: { mode: 'metrics', hostMetrics: false, dbPool: false },
          outcome: 'Done: printed to the console',
          check: (v) => (v.hostMetrics ? 'Leave the host metrics package uninstalled.' : v.mode === 'metrics' ? true : 'Keep watching metrics.'),
          hint: 'Host metrics need that package. Which other metrics does the plugin observe out of the box?',
          solution: { dbPool: true },
          done: 'Besides host metrics, which need the package in your dependencies, the plugin observes the database pool (<code>db.pool</code>) and CAP\'s persistent queue. <code>metrics._db_pool: false</code> would switch the pool metrics off.' },
      ],
      labCode(code, r, v) { code.setCode('conf', confFor(v)); },
    },
    quiz: [
      { q: 'You add <code>@cap-js/telemetry</code> and change nothing else. Where does the trace go?', options: ['To the console', 'To SAP Cloud Logging', 'Nowhere until you configure it'], answer: 0,
        why: 'capire shows the console output you get by enabling the plugin; the README names <code>telemetry-to-console</code> the default kind in development and production.' },
      { q: 'Why does <code>db - READ</code> appear indented under <code>ProcessorService - READ</code>?', options: ['It ran inside it, as a child span', 'It ran after it'], answer: 0,
        why: 'Each line is a span; the indentation shows nesting. The db call happens while the service READ is still running (0.78 → 1.17 inside 0.47 → 1.24 in capire\'s output).' },
      { q: 'Which kind exports traces but no metrics?', options: ['to-jaeger', 'to-cloud-logging', 'to-dynatrace'], answer: 0,
        why: 'Jaeger does not support metrics, so only a trace exporter is needed. capire: Node.js additionally supports Jaeger.' },
      { q: 'How do you switch the plugin off without uninstalling it?', options: ['Set NO_TELEMETRY to something truthy', 'Delete the console output'], answer: 0,
        why: 'The README: the plugin can be disabled by setting the environment variable <code>NO_TELEMETRY</code> to something truthy.' },
    ],
    quizHref: TM_HREF,
  });
}
