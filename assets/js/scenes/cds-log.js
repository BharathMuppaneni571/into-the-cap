// Scene: your module's LOG calls travel to the 'foo' logger, its level lets some of them
// through, the default plain formatter formats them, and the lines land in the console.
// Levels, configuration, DEBUG matching and the default plain formatter follow capire,
// node.js/cds-log. One buildSteps(cfg) drives the level buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-log';
const LEVELS = ['silent', 'error', 'warn', 'info', 'debug', 'trace'];
const ALIAS = { silly: 'trace', verbose: 'trace' };

const moduleFor = (c) => `const LOG = cds.log('${c.id}'${c.label ? `, { label: '${c.label}' }` : ''})

LOG.error ('could not reach', 'ReviewsService')
LOG.warn ('stock is low for', 'Wuthering Heights')
LOG.info ('whatever', 'you', 'like...')
LOG.debug ('Expected', 'arg', 'to be a string, but got', 42)
LOG.trace ('most detailed', 'output')
LOG._debug && LOG.debug ('only computed if debug is on')`;

const CALLS = [
  { line: 3, m: 'error', out: 'could not reach ReviewsService' },
  { line: 4, m: 'warn', out: 'stock is low for Wuthering Heights' },
  { line: 5, m: 'info', out: 'whatever you like...' },
  { line: 6, m: 'debug', out: 'Expected arg to be a string, but got 42' },
  { line: 7, m: 'trace', out: 'most detailed output' },
  { line: 8, m: 'debug', out: 'only computed if debug is on', guard: true },
];

const SETTERS = {
  default: { label: 'default level', lang: 'js', code: (c) => `const LOG = cds.log('${c.id}') // using default log level 'info'`, line: 1 },
  pkg: { label: 'package.json', lang: 'js', code: (c) => `{\n  "cds": {\n    "log": ${String(c.config).trim().split('\n').join('\n    ')}\n  }\n}`, line: '"levels"' },
  prog: { label: 'some-controller-module.js', lang: 'js', code: (c, lv) => `cds.log('${c.uid}','${lv}') // switches the '${c.uid}' logger to '${lv}' level`, line: 1 },
  debug: { label: 'terminal', lang: 'text', code: (c) => `DEBUG=${c.debug} cds watch`, line: 1 },
};

const enabled = (level, m) => {
  const L = LEVELS.indexOf(level), M = LEVELS.indexOf(m);
  if (m === 'trace' && level === 'debug') return true; // "(and trace when using default logger implementation)"
  return M <= L && L > 0;
};

const TERMINAL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'some-module.js', outCaption: 'Calls LOG', inCaption: '', grow: 1.25, min: 220,
    info: { what: 'Your module. It gets a logger with <code>cds.log(\'foo\')</code> and calls it once per level, just like <code>console</code>.',
      like: 'A ship\'s crew calling out messages: some urgent, some just chatter.',
      capire: 'Loggers returned by <code>cds.log()</code> look and behave very much like JavaScript\'s standard <code>console</code> object a log method for each log level:',
      code: 'cds.log() → {\n  trace(...), _trace,\n  debug(...), _debug,\n  info(...),  _info, log(...), // alias for info()\n  warn(...),  _warn,\n  error(...), _error,\n}', href: `${CAPIRE}#logger-api` } },
  { id: 'srv', kind: 'service', title: "cds.log('foo')", sub: 'logger', grow: 2.2,
    info: { what: 'The logger for one id, <code>foo</code> in the sample. Every module that asks for the same id gets this same logger, so a level set anywhere counts everywhere.',
      like: 'One shared radio channel: whoever turns the volume knob changes it for everyone listening.',
      capire: 'The loggers constructed by <code>cds.log()</code> are cached internally, and the same instances are returned on subsequent invocations of <code>cds.log()</code> with the same <code>id</code>.',
      code: "const LOG1 = cds.log('foo')\nconst LOG2 = cds.log('foo')\nconsole.log (LOG1 === LOG2) //> true", href: `${CAPIRE}#logger-id` },
    stations: [
      { id: 'level', title: 'level', code: 'which calls log', does: 'Lets calls at or below its level through',
        info: { what: 'The logger\'s level decides which calls are logged: those at or below it. The <code>LOG._debug</code>-style flags tell your code which levels are on.',
          like: 'A volume knob: at "warn" you only hear warnings and errors; at "debug" you hear almost everything.',
          capire: 'In addition, there is a boolean indicator to check which levels are active through corresponding underscored property, for example, <code>LOG._debug</code> is true if debug is enabled.',
          code: "cds.log.levels = {\n  SILENT: 0, ERROR: 1, WARN: 2,\n  INFO: 3, DEBUG: 4, TRACE: 5\n}", href: `${CAPIRE}#log-levels` } },
      { id: 'format', title: 'format', code: 'plain formatter', does: 'Puts [id] - in front of each line',
        info: { what: 'The formatter turns each logged call into the line that is printed. The default plain formatter puts <code>[id] -</code> in front, or the label if you gave one.',
          like: 'A stamp that puts the sender\'s name on every message.',
          capire: 'By default, each log output is prefixed with <code>[&lt;id&gt;] -</code>, for example, as in <code>[cds] - server listening</code>.',
          code: "// the current default:\ncds.log.format = (id, level, ...args) => [ `[${id}]`, '-', ...args ]", href: `${CAPIRE}#cds-log-format` } },
    ] },
  { id: 'db', kind: 'db', title: 'Console', sub: 'terminal', grow: 1.75, min: 260, inCaption: 'Lines in', outCaption: '',
    info: { what: 'Where the lines end up: the terminal running your app. The default logger implementation writes through <code>console</code>.',
      like: 'The loudspeaker at the end of the radio channel.',
      capire: 'The default implementation maps each method to the equivalent methods of <code>console</code>.', href: `${CAPIRE}#cds-log-logger` },
    table: { name: 'printed', key: 'n', columns: ['output'], rows: [],
      info: { what: 'Each line that was printed, in order. Calls that were switched off never get here.', like: 'The ship\'s log book: only what was actually said gets written down.' } } },
];

// work out the effective level and how it came about
function resolve(c) {
  const id = String(c.id ?? '').trim();
  if (!/^[A-Za-z][\w-]*(\|[A-Za-z][\w-]*)*$/.test(id)) throw new LabError('Give the logger an id like foo, or alternates like db|sql.');
  const ids = id.split('|');
  const uid = ids[0];
  const label = String(c.label ?? '').trim();
  if (label && !/^[\w-]+$/.test(label)) throw new LabError('Use a simple label like bar.');
  if (c.how !== 'pkg') parseJson(c.config, 'The cds.log configuration');
  const r = { id, ids, uid, label, prefix: `[${label || uid}] -`, how: c.how, config: c.config, debug: c.debug };
  if (c.how === 'default') return { ...r, lv: 'info', why: `Nothing configured: <code>cds.log('${id}')</code> uses the default log level <code>'info'</code>.`, whySimple: 'Nothing is set, so the logger uses its normal volume: info.' };
  if (c.how === 'prog') {
    if (!LEVELS.includes(c.level)) throw new LabError('Pick a level from silent to trace.');
    return { ...r, lv: c.level, why: `<code>cds.log('${uid}','${c.level}')</code> switches the cached and shared <code>${uid}</code> logger to <code>'${c.level}'</code>, for every module that uses it.`, whySimple: `Another module turns the shared ${uid} logger to ${c.level}, for everyone.` };
  }
  if (c.how === 'pkg') {
    const cfg = parseJson(c.config, 'The cds.log configuration');
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new LabError('The cds.log section must be an object, like { "levels": { "foo": "warn" } }.');
    const extra = Object.keys(cfg).filter((k) => !['levels', 'user', 'sanitize_values'].includes(k));
    if (extra.length) throw new LabError(`capire lists the options levels, user and sanitize_values, not ${extra.join(', ')}.`);
    const levels = cfg.levels ?? {};
    if (typeof levels !== 'object' || Array.isArray(levels)) throw new LabError('levels must be an object: keys are logger ids, values are level names.');
    for (const [k, v] of Object.entries(levels)) {
      if (typeof v !== 'string') throw new LabError(`The level for ${k} must be a string like "warn".`);
      if (v !== v.toLowerCase()) throw new LabError(`capire: the values are lower-case names of log levels. Write "${v.toLowerCase()}", not "${v}".`);
      if (!LEVELS.includes(v) && !ALIAS[v]) throw new LabError(`"${v}" isn't a log level. Use silent, error, warn, info, debug or trace.`);
    }
    if (!(uid in levels) && ids.slice(1).some((x) => x in levels)) throw new LabError(`capire doesn't say whether levels keys match alternate ids like ${ids.slice(1).join(', ')}. Use the logger id ${uid} as the key.`);
    if (uid in levels) {
      const lv = ALIAS[levels[uid]] ?? levels[uid];
      return { ...r, lv, why: `<code>cds.log.levels</code> in <code>package.json</code> sets the initial level of the logger with id <code>${uid}</code> to <code>'${levels[uid]}'</code>${ALIAS[levels[uid]] ? ', an alias for trace' : ''}.`, whySimple: `The project settings turn the ${uid} logger to ${lv}.` };
    }
    return { ...r, lv: 'info', why: `<code>cds.log.levels</code> has no entry for <code>${uid}</code>: the keys refer to the loggers' id. So <code>${uid}</code> keeps the default <code>'info'</code>.`, whySimple: `The settings name other loggers, not ${uid}, so it stays at info.` };
  }
  if (c.how === 'debug') {
    const d = String(c.debug ?? '').trim();
    if (!d) throw new LabError('Give DEBUG a value: a comma-separated list of logger ids, or all.');
    const list = d.split(',').map((x) => x.trim());
    if (list.some((x) => !/^[A-Za-z][\w-]*$/.test(x))) throw new LabError('DEBUG takes a comma-separated list of logger ids, like app,sql, or the value all.');
    const hit = list.includes('all') ? 'all' : list.find((x) => ids.includes(x));
    if (hit) return { ...r, lv: 'debug', why: hit === 'all' ? '<code>DEBUG=all</code> switches on all debug output.' : `<code>DEBUG=${d}</code> switches on debug output for <code>${uid}</code>${hit !== uid ? `: the alternate id <code>${hit}</code> after <code>|</code> is matched against <code>DEBUG</code>` : ''}.`, whySimple: `DEBUG names ${hit === 'all' ? 'all loggers' : hit}, so the ${uid} logger is turned up to debug.` };
    return { ...r, lv: 'info', why: `<code>DEBUG=${d}</code> doesn't name <code>${ids.join('</code> or <code>')}</code>, so this logger keeps the default <code>'info'</code>.`, whySimple: `DEBUG names other loggers, so ${uid} stays at info.` };
  }
  throw new LabError('Pick how the level is set.');
}

function buildSteps(R) {
  const lv = R.lv;
  const empty = { db: { rows: [], empty: 'Nothing logged yet' } };
  const on = CALLS.map((c) => enabled(lv, c.m));
  const printed = CALLS.filter((_, i) => on[i]);
  const callLines = CALLS.map((c) => `${c.guard ? '_debug && ' : ''}LOG.${c.m} (…)`);
  const steps = [];
  const setter = SETTERS[R.how];
  const lvTok = { title: 'level', meta: R.how === 'default' ? 'default' : setter.label, pill: lv, lines: [[R.uid, `'${lv}'`], ...['error', 'warn', 'info', 'debug'].map((m) => [`LOG._${m}`, String(enabled(lv, m))])], em: [0] };
  steps.push({ at: 'level', token: lvTok, notes: { level: `Set to '${lv}'` }, tables: empty, file: 'set', code: [setter.line], cap: R.why, simple: R.whySimple });
  const lvGhost = { title: 'level', lines: [[R.uid, `'${lv}'`]] };
  steps.push({ at: 'app', token: { title: 'LOG calls', meta: `${CALLS.length} calls`, pill: 'LOG calls', lines: callLines }, ghosts: { level: lvGhost }, tables: empty, file: 'mod', code: CALLS.map((c) => c.line), instant: true,
    cap: `Your module gets the logger with <code>cds.log('${R.id}')</code> and calls it like <code>console</code>: one call per level, from error to trace.`,
    simple: 'Your code calls out six messages, from the most urgent to the least.' });
  const g = { app: { title: 'Called', lines: callLines } };
  const verdict = CALLS.map((c, i) => [`LOG.${c.m}`, on[i] ? 'logs' : 'off']);
  const plainCalls = verdict.slice(0, 5);
  const n5 = on.slice(0, 5).filter(Boolean).length;
  steps.push({ at: 'level', token: { title: 'LOG calls', meta: `level '${lv}'`, pill: 'LOG calls', lines: plainCalls, em: plainCalls.map((_, i) => (on[i] ? i : -1)).filter((i) => i >= 0) }, ghosts: g,
    notes: { level: `'${lv}' lets ${n5} of 5 through` }, tables: empty, file: 'mod', code: CALLS.slice(0, 5).filter((_, i) => on[i]).map((c) => c.line),
    cap: lv === 'silent'
      ? '<code>silent</code> switches off all log output: none of the calls is logged.'
      : `Calls at or below <code>${lv}</code> are logged, the others aren't.${lv === 'debug' ? ' At <code>debug</code>, the default logger implementation logs trace output too.' : ''}`,
    simple: lv === 'silent' ? 'The volume is at zero: nothing gets through.' : `At ${lv}, ${n5} of the 5 plain messages get through.` });
  const gi = CALLS.length - 1;
  steps.push({ at: 'level', token: { title: 'LOG._debug', meta: String(on[gi]), pill: '_debug', lines: [['LOG._debug', String(on[gi])], on[gi] ? 'message is built' : 'arguments not even evaluated'], em: [0] }, ghosts: g,
    notes: { level: `LOG._debug is ${on[gi]}` }, tables: empty, file: 'mod', code: [CALLS[gi].line],
    cap: on[gi]
      ? '<code>LOG._debug</code> is true if debug is enabled, so the guarded message is built and logged.'
      : '<code>LOG._debug</code> is false, so the guarded call\'s arguments aren\'t even evaluated. capire recommends this to further minimize overhead.',
    simple: on[gi] ? 'The last message first checks if debug is on. It is, so the message is made.' : 'The last message first checks if debug is on. It isn\'t, so the message is never even made: no wasted work.' });
  if (!printed.length) {
    steps.push({ at: 'level', token: { title: 'LOG calls', meta: 'none logged', pill: 'none', lines: ['nothing to format'] }, ghosts: g, dim: ['format'], notes: { level: 'All off', format: 'Nothing to do' }, tables: empty, file: 'set', code: [setter.line],
      cap: 'Nothing reaches the formatter or the console.', simple: 'Nothing reaches the screen.' });
    return { steps, outcome: `Done: 0 of ${CALLS.length} calls printed` };
  }
  const lines = printed.map((c) => `${R.prefix} ${c.out}`);
  const passed = { title: 'passed', lines: [`${printed.length} of ${CALLS.length}`] };
  steps.push({ at: 'format', token: { title: 'formatted', meta: 'plain', pill: `${printed.length} lines`, lines, em: lines.map((_, i) => i) }, ghosts: { ...g, level: passed },
    notes: { format: R.label ? `[${R.label}] - message` : '[id] - message' }, tables: empty, file: 'mod', code: printed.map((c) => c.line),
    cap: R.label ? `The default plain formatter writes each logged call with the label: <code>${R.prefix}</code> message.` : `The default plain formatter writes each logged call as <code>${R.prefix}</code> message${R.ids.length > 1 ? `: the logger's id is <code>${R.uid}</code>, the alternates only match <code>DEBUG</code>` : ''}.`,
    simple: `Each message gets "${R.prefix}" stamped in front.` });
  const rows = printed.map((c, i) => ({ n: i + 1, output: `${R.prefix} ${c.out}` }));
  steps.push({ at: 'db', token: { title: 'formatted', meta: 'printed', pill: `${printed.length} lines`, lines: [`${printed.length} line${printed.length === 1 ? '' : 's'}`] }, ghosts: { ...g, level: passed, format: { title: 'formatted', lines: [`${R.prefix} …`] } }, active: ['format'],
    tables: { db: { rows, fresh: rows.map((r) => r.n) } }, file: 'mod', code: [],
    cap: `${printed.length} of ${CALLS.length} calls printed at level <code>${lv}</code>.`, simple: `${printed.length} of the 6 messages show up on the screen.` });
  return { steps, outcome: `Done: ${printed.length} of ${CALLS.length} calls printed` };
}

const DEF = { how: 'default', id: 'foo', label: '', config: '{\n  "levels": {\n    "foo": "warn"\n  }\n}', level: 'warn', debug: 'foo' };
const PRESETS = [
  { label: 'Nothing set', values: {}, expect: 'Done: 3 of 6 calls printed', note: 'The default level is info: error, warn and info are logged.' },
  { label: 'levels: foo warn', values: { how: 'pkg' }, expect: 'Done: 2 of 6 calls printed', note: 'Only errors and warnings at <code>warn</code>.' },
  { label: 'levels for another id', values: { how: 'pkg', config: '{\n  "levels": {\n    "sql": "debug"\n  }\n}' }, expect: 'Done: 3 of 6 calls printed', note: 'The keys refer to the loggers\' id; <code>sql</code> isn\'t <code>foo</code>, so foo stays at info.' },
  { label: "cds.log('foo','silent')", values: { how: 'prog', level: 'silent' }, expect: 'Done: 0 of 6 calls printed', note: '<code>silent</code>: all log output switched off.' },
  { label: 'DEBUG=foo', values: { how: 'debug' }, expect: 'Done: 6 of 6 calls printed', note: 'Debug, plus trace with the default logger implementation, plus the guarded call.' },
  { label: "'db|sql' with DEBUG=sql", values: { how: 'debug', id: 'db|sql', debug: 'sql' }, expect: 'Done: 6 of 6 calls printed', note: 'Alternate ids are matched against <code>DEBUG</code>, but the logger\'s id stays <code>db</code>: lines start with <code>[db] -</code>.' },
  { label: 'DEBUG=app,sql', values: { how: 'debug', debug: 'app,sql' }, expect: 'Done: 3 of 6 calls printed', note: 'Neither id is <code>foo</code>, so foo keeps the default info.' },
  { label: "label: 'bar'", values: { label: 'bar' }, expect: 'Done: 3 of 6 calls printed', note: 'The label replaces the id in the prefix: <code>[bar] -</code>.' },
];

export function mountLog(stage) {
  const host = stage.querySelector('#lg-flow');
  const flow = new Flow(host, { actors: ACTORS, label: 'LOG calls passing the foo logger\'s level and formatter into the console' });
  // the console is not a database: plain box and a terminal icon
  host.querySelector('.fl-db .fl-icon').innerHTML = TERMINAL;
  host.querySelector('.fl-db').classList.add('lg-console');
  const opts = { how: 'default', level: 'warn' };
  let S, player;

  const code = codePanel(stage.querySelector('#lg-code'), [
    { id: 'set', label: SETTERS.default.label, lang: 'js', code: SETTERS.default.code(DEF) },
    { id: 'mod', label: 'some-module.js', lang: 'js', code: moduleFor(DEF), caption: 'Sample calls. Output uses the default plain formatter: [id] - message.' },
  ], { label: 'Logging code' });
  const setTab = stage.querySelector('#lg-code [role="tab"]');

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1 && !st.instant, isCurrent });
  }

  function load(R, steps, autoplay) {
    const s = SETTERS[R.how];
    code.setCode('set', s.code({ ...R, config: R.config }, R.lv));
    code.setCode('mod', moduleFor(R));
    setTab.textContent = s.label;
    // the logger actor shows the id actually used
    const t = host.querySelector('[data-actor="srv"] .fl-name strong');
    if (t) t.textContent = `cds.log('${R.id}')`;
    if (flow.info?.srv) flow.info.srv.title = `cds.log('${R.id}')`;
    S = steps;
    flow.state = null;
    flow.reserve(S);
    const caps = S.map((x) => ({ caption: x.cap, simple: x.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, name: 'Logging', hold: 2300 });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  function update(autoplay) {
    stage.querySelectorAll('.seg[data-lg] button').forEach((b) => b.setAttribute('aria-pressed', String(opts[b.closest('.seg').dataset.lg] === b.dataset.v)));
    const pick = stage.querySelector('[data-lg-field="level"]');
    pick.hidden = !(opts.how === 'pkg' || opts.how === 'prog');
    const R = resolve({ ...DEF, how: opts.how, level: opts.level, config: `{\n  "levels": {\n    "foo": "${opts.level}"\n  }\n}` });
    load(R, buildSteps(R).steps, autoplay);
  }

  update(false);
  stage.querySelectorAll('.seg[data-lg]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts[seg.dataset.lg] = b.dataset.v;
    update(true);
  }));

  mountLab(stage, {
    summary: 'Change the logger id, the configuration and DEBUG',
    intro: 'Name the logger, give it a label, then set its level one of capire\'s ways: edit <code>cds.log</code> in <code>package.json</code>, call <code>cds.log(id, level)</code>, or set <code>DEBUG</code>. Run it to see which calls print.',
    fields: [
      { id: 'how', label: 'Set the level with', type: 'select', options: [['default', 'nothing (default)'], ['pkg', 'cds.log in package.json'], ['prog', 'cds.log(id, level)'], ['debug', 'DEBUG env variable']] },
      { id: 'id', label: 'Logger id in cds.log(…)', type: 'text', hint: 'Like foo, or db|sql for alternates' },
      { id: 'label', label: 'Label (optional)', type: 'text', hint: 'Replaces the id in [id] -' },
      { id: 'level', label: 'Level for cds.log(id, level)', type: 'select', options: LEVELS },
      { id: 'debug', label: 'DEBUG=', type: 'text', hint: 'Comma-separated ids, or all' },
      { id: 'config', label: 'cds.log in package.json (JSON)', type: 'json', rows: 5, wide: true, hint: 'Keys of levels are logger ids, values lower-case level names' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'log-errors', title: 'Errors only, from package.json',
        task: 'Configure <code>cds.log</code> in <code>package.json</code> so that the <code>foo</code> logger prints errors and nothing else.',
        start: { how: 'pkg' },
        outcome: 'Done: 1 of 6 calls printed',
        check: (v) => (v.how === 'pkg' ? true : 'Set the level in package.json this time.'),
        hint: 'Change the value for <code>foo</code> under <code>levels</code>. Values are lower-case level names.',
        solution: { config: '{\n  "levels": {\n    "foo": "error"\n  }\n}' },
        done: 'capire: <code>ERROR: 1</code> logs errors only. In <code>levels</code>, the keys refer to the loggers\' <code>id</code>, the values are lower-case names of log levels.' },
      { id: 'log-alt', title: 'Debug by the alternate id',
        task: 'The module uses <code>cds.log(\'db|sql\')</code>. Switch on all its output with <code>DEBUG</code>, naming neither <code>db</code> nor <code>all</code>.',
        start: { how: 'debug', id: 'db|sql', debug: 'app' },
        outcome: 'Done: 6 of 6 calls printed',
        check: (v) => {
          if (v.how !== 'debug' || String(v.id).trim() !== 'db|sql') return 'Keep the DEBUG variable and the id db|sql.';
          const l = String(v.debug).split(',').map((x) => x.trim());
          return l.includes('db') || l.includes('all') ? 'Don\'t use db or all: use the alternate id.' : true;
        },
        hint: 'Ids after <code>|</code> are matched against <code>DEBUG</code> too.',
        solution: { debug: 'sql' },
        done: 'capire: the logger will be debug-enabled by both <code>DEBUG=db</code> and <code>DEBUG=sql</code>, but its id stays <code>\'db\'</code>, so the lines start with <code>[db] -</code>.' },
      { id: 'log-label', title: 'A different prefix',
        task: 'Keep the logger id <code>foo</code>, but make every line start with <code>[bar] -</code>, and switch the logger to <code>warn</code> from code.',
        start: { how: 'prog', level: 'info' },
        outcome: 'Done: 2 of 6 calls printed',
        check: (v) => (String(v.id).trim() !== 'foo' ? 'Keep the id foo.' : String(v.label).trim() !== 'bar' ? 'Give it the label bar.' : v.how !== 'prog' ? 'Set the level with cds.log(id, level).' : true),
        hint: 'Option <code>label</code> changes the prefix; <code>cds.log(\'foo\',\'warn\')</code> changes the level.',
        solution: { label: 'bar', level: 'warn' },
        done: 'capire: by default each log output is prefixed with <code>[&lt;id&gt;] -</code>; use option <code>label</code> to change it. At <code>warn</code>, errors and warnings are logged.' },
    ],
    run: (v) => { const R = resolve(v); const b = buildSteps(R); return { ...b, R, summary: `Level '${R.lv}'.` }; },
    onRun(r) {
      stage.querySelectorAll('.seg[data-lg] button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      load(r.R, r.steps, true);
    },
    onReset() { opts.how = 'default'; update(false); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Nothing is configured. Which of <code>LOG.error</code>, <code>LOG.info</code> and <code>LOG.debug</code> print?', options: ['All three', 'error and info', 'Only error'], answer: 1,
      why: 'The default log level is <code>\'info\'</code>, which logs errors, warnings and general infos, but not debug.' },
    { q: 'Why write <code>LOG._debug &amp;&amp; LOG.debug(…)</code>?', options: ['To print it twice', 'So the arguments aren\'t even built when debug is off'], answer: 1,
      why: 'capire recommends checking levels explicitly with the boolean <code>Logger._&lt;level&gt;</code> properties to further minimize overhead.' },
    { q: 'One module calls <code>cds.log(\'foo\',\'debug\')</code>. What about other modules using <code>cds.log(\'foo\')</code>?', options: ['They keep their own level', 'Their logger is switched to debug too'], answer: 1,
      why: 'Loggers are cached and shared by id. Called again with a different level, the cached and shared logger\'s level is changed dynamically.' },
    { q: 'A module uses <code>cds.log(\'db|sql\')</code>. Does <code>DEBUG=sql</code> switch it to debug, and what prefix does it print?', options: ['No; [sql] -', 'Yes; [db] -', 'Yes; [sql] -'], answer: 1,
      why: 'Alternate ids after <code>|</code> are matched against <code>DEBUG</code>, but have no impact on the unique logger id, which is <code>db</code>.' },
    { q: 'Something off the happy trail happened, but it can be handled. Which level does the CAP Node.js runtime use for that?', options: ['error', 'warn', 'info'], answer: 1,
      why: 'capire\'s guidelines: <code>warn</code> is for an expected error; <code>error</code> is for an unexpected error, where it\'s unclear what to do.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
