// Scene: your module's LOG calls travel to the 'foo' logger, its level lets some of them
// through, the default plain formatter formats them, and the lines land in the console.
// Levels, configuration and the default plain formatter follow capire, node.js/cds-log.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const LEVELS = ['silent', 'error', 'warn', 'info', 'debug', 'trace'];

const MODULE = `const LOG = cds.log('foo')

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
  default: { label: 'default level', lang: 'js', code: () => `const LOG = cds.log('foo') // using default log level 'info'`, line: 1 },
  pkg: { label: 'package.json', lang: 'js', code: (l) => `{
  "cds": {
    "log": {
      "levels": {
        "foo": "${l}"
      }
    }
  }
}`, line: 5 },
  prog: { label: 'some-controller-module.js', lang: 'js', code: (l) => `cds.log('foo','${l}') // switches the 'foo' logger to '${l}' level`, line: 1 },
  debug: { label: 'terminal', lang: 'text', code: () => 'DEBUG=foo cds watch', line: 1 },
};

const enabled = (level, m) => {
  const L = LEVELS.indexOf(level), M = LEVELS.indexOf(m);
  if (m === 'trace' && level === 'debug') return true; // "(and trace when using default logger implementation)"
  return M <= L && L > 0;
};

const TERMINAL = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="3"/><path d="M9 13l4 3-4 3M16 20h7"/></svg>';

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'some-module.js', outCaption: 'Calls LOG', inCaption: '', grow: 1.25, min: 220 },
  { id: 'srv', kind: 'service', title: "cds.log('foo')", sub: 'logger', grow: 2.2, stations: [
    { id: 'level', title: 'level', code: 'which calls log' },
    { id: 'format', title: 'format', code: 'plain formatter' },
  ] },
  { id: 'db', kind: 'db', title: 'Console', sub: 'terminal', grow: 1.75, min: 260, inCaption: 'Lines in', outCaption: '',
    table: { name: 'printed', key: 'n', columns: ['output'], rows: [] } },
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
    { id: 'set', label: SETTERS.default.label, lang: 'js', code: SETTERS.default.code() },
    { id: 'mod', label: 'some-module.js', lang: 'js', code: MODULE, caption: 'Sample calls. Output uses the default plain formatter: [id] - message.' },
  ], { label: 'Logging code' });
  const setTab = stage.querySelector('#lg-code [role="tab"]');

  const level = () => (opts.how === 'default' ? 'info' : opts.how === 'debug' ? 'debug' : opts.level);

  function buildSteps() {
    const lv = level();
    const empty = { db: { rows: [], empty: 'Nothing logged yet' } };
    const on = CALLS.map((c) => enabled(lv, c.m));
    const printed = CALLS.filter((_, i) => on[i]);
    const callLines = CALLS.map((c) => `${c.guard ? '_debug && ' : ''}LOG.${c.m} (…)`);
    const steps = [];
    const capSet = {
      default: "Nothing configured: <code>cds.log('foo')</code> uses the default log level <code>'info'</code>.",
      pkg: `<code>cds.log.levels</code> in <code>package.json</code> sets the initial level of the logger with id <code>foo</code> to <code>'${lv}'</code>.`,
      prog: `<code>cds.log('foo','${lv}')</code> switches the cached and shared <code>foo</code> logger to <code>'${lv}'</code>, for every module that uses it.`,
      debug: 'The env variable <code>DEBUG=foo</code> switches on debug output for <code>foo</code> from the command line.',
    }[opts.how];
    const lvTok = { title: 'level', meta: opts.how === 'default' ? 'default' : SETTERS[opts.how].label, pill: lv, lines: [['foo', `'${lv}'`], ...['error', 'warn', 'info', 'debug'].map((m) => [`LOG._${m}`, String(enabled(lv, m))])], em: [0] };
    steps.push({ at: 'level', token: lvTok, notes: { level: `Set to '${lv}'` }, tables: empty, file: 'set', code: [SETTERS[opts.how].line], cap: capSet });
    const lvGhost = { title: 'level', lines: [['foo', `'${lv}'`]] };
    steps.push({ at: 'app', token: { title: 'LOG calls', meta: `${CALLS.length} calls`, pill: 'LOG calls', lines: callLines }, ghosts: { level: lvGhost }, tables: empty, file: 'mod', code: CALLS.map((c) => c.line), instant: true,
      cap: 'Your module gets the logger with <code>cds.log(\'foo\')</code> and calls it like <code>console</code>: one call per level, from error to trace.' });
    const g = { app: { title: 'Called', lines: callLines } };
    const verdict = CALLS.map((c, i) => [`LOG.${c.m}`, on[i] ? 'logs' : 'off']);
    const plainCalls = verdict.slice(0, 5);
    steps.push({ at: 'level', token: { title: 'LOG calls', meta: `level '${lv}'`, pill: 'LOG calls', lines: plainCalls, em: plainCalls.map((_, i) => (on[i] ? i : -1)).filter((i) => i >= 0) }, ghosts: g,
      notes: { level: `'${lv}' lets ${on.slice(0, 5).filter(Boolean).length} of 5 through` }, tables: empty, file: 'mod', code: CALLS.slice(0, 5).filter((_, i) => on[i]).map((c) => c.line),
      cap: lv === 'silent'
        ? '<code>silent</code> switches off all log output: none of the calls is logged.'
        : `Calls at or below <code>${lv}</code> are logged, the others aren't.${lv === 'debug' ? ' At <code>debug</code>, the default logger implementation logs trace output too.' : ''}` });
    const gi = CALLS.length - 1;
    steps.push({ at: 'level', token: { title: 'LOG._debug', meta: String(on[gi]), pill: '_debug', lines: [['LOG._debug', String(on[gi])], on[gi] ? 'message is built' : 'arguments not even evaluated'], em: [0] }, ghosts: g,
      notes: { level: `LOG._debug is ${on[gi]}` }, tables: empty, file: 'mod', code: [CALLS[gi].line],
      cap: on[gi]
        ? '<code>LOG._debug</code> is true if debug is enabled, so the guarded message is built and logged.'
        : '<code>LOG._debug</code> is false, so the guarded call\'s arguments aren\'t even evaluated. capire recommends this to further minimize overhead.' });
    if (!printed.length) {
      steps.push({ at: 'level', token: { title: 'LOG calls', meta: 'none logged', pill: 'none', lines: ['nothing to format'] }, ghosts: g, dim: ['format'], notes: { level: 'All off', format: 'Nothing to do' }, tables: empty, file: 'set', code: [SETTERS[opts.how].line],
        cap: 'Nothing reaches the formatter or the console. Pick another level and play again.' });
      return steps;
    }
    const lines = printed.map((c) => `[foo] - ${c.out}`);
    const passed = { title: 'passed', lines: [`${printed.length} of ${CALLS.length}`] };
    steps.push({ at: 'format', token: { title: 'formatted', meta: 'plain', pill: `${printed.length} lines`, lines, em: lines.map((_, i) => i) }, ghosts: { ...g, level: passed },
      notes: { format: '[id] - message' }, tables: empty, file: 'mod', code: printed.map((c) => c.line),
      cap: 'The default plain formatter writes each logged call as <code>[foo] - message</code>.' });
    const rows = printed.map((c, i) => ({ n: i + 1, output: `[foo] - ${c.out}` }));
    steps.push({ at: 'db', token: { title: 'formatted', meta: 'printed', pill: `${printed.length} lines`, lines: [`${printed.length} line${printed.length === 1 ? '' : 's'}`] }, ghosts: { ...g, level: passed, format: { title: 'formatted', lines: ['[foo] - …'] } }, active: ['format'],
      tables: { db: { rows, fresh: rows.map((r) => r.n) } }, file: 'mod', code: [],
      cap: `${printed.length} of ${CALLS.length} calls printed at level <code>${lv}</code>. Change the level and play again.` });
    return steps;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1 && !st.instant, isCurrent });
  }

  function update(autoplay) {
    stage.querySelectorAll('.seg[data-lg] button').forEach((b) => b.setAttribute('aria-pressed', String(opts[b.closest('.seg').dataset.lg] === b.dataset.v)));
    const pick = stage.querySelector('[data-lg-field="level"]');
    pick.hidden = !(opts.how === 'pkg' || opts.how === 'prog');
    const s = SETTERS[opts.how];
    code.setCode('set', s.code(level()));
    setTab.textContent = s.label;
    S = buildSteps();
    flow.state = null;
    flow.reserve(S);
    const caps = S.map((x) => ({ caption: x.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, name: 'Logging', hold: 2300 });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  update(false);
  stage.querySelectorAll('.seg[data-lg]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts[seg.dataset.lg] = b.dataset.v;
    update(true);
  }));

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
