// Scene: a logger's level decides which LOG calls print.
// Levels, configuration and the default plain formatter follow capire, node.js/cds-log.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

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
  default: { label: 'some-module.js', lang: 'js', code: () => `const LOG = cds.log('foo') // using default log level 'info'`, line: 1 },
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

export function mountLog(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const opts = { how: 'default', level: 'warn' };
  let steps, player;

  const code = codePanel(stage.querySelector('#lg-code'), [
    { id: 'set', label: SETTERS.default.label, lang: 'js', code: SETTERS.default.code() },
    { id: 'mod', label: 'some-module.js', lang: 'js', code: MODULE, caption: 'Sample calls. Output uses the default plain formatter: [id] - message.' },
  ], { label: 'Logging code' });
  const setTab = stage.querySelector('#lg-code [role="tab"]');

  const level = () => (opts.how === 'default' ? 'info' : opts.how === 'debug' ? 'debug' : opts.level);

  function buildSteps() {
    const lv = level();
    const S = [];
    const capSet = {
      default: "Nothing configured: <code>cds.log('foo')</code> uses the default log level <code>'info'</code>.",
      pkg: `<code>cds.log.levels</code> in <code>package.json</code> sets the initial level of the logger with id <code>foo</code> to <code>'${lv}'</code>.`,
      prog: `<code>cds.log('foo','${lv}')</code> switches the cached and shared <code>foo</code> logger to <code>'${lv}'</code>, for every module that uses it.`,
      debug: 'The env variable <code>DEBUG=foo</code> switches on debug output for <code>foo</code> from the command line.',
    }[opts.how];
    S.push({ lv, at: -1, out: [], hot: ['lvl-' + lv], code: ['set', [SETTERS[opts.how].line]], cap: capSet });
    const out = [];
    CALLS.forEach((c, i) => {
      const on = enabled(lv, c.m);
      out.push({ ...c, on });
      let cap;
      if (c.guard) cap = on ? '<code>LOG._debug</code> is true if debug is enabled, so the message is built and logged.' : '<code>LOG._debug</code> is false, so the arguments aren\'t even evaluated. capire recommends this to further minimize overhead.';
      else if (c.m === 'trace' && lv === 'debug') cap = 'At <code>debug</code>, the default logger implementation logs trace output too, as the comment in <code>cds.log.levels</code> says.';
      else cap = on ? `<code>LOG.${c.m}</code> is at or below <code>${lv}</code>, so it prints.` : `<code>LOG.${c.m}</code> is above <code>${lv}</code>${lv === 'silent' ? ': all log output is switched off' : ''}, so nothing is logged.`;
      S.push({ lv, at: i, out: out.map((o) => ({ ...o })), hot: [on ? 'out-' + i : 'skip-' + i, 'lvl-' + c.m], code: ['mod', [c.line]], fly: on ? ['call', 'out-' + i] : null, cap });
    });
    const n = out.filter((o) => o.on).length;
    S.push({ lv, at: CALLS.length, out: out.map((o) => ({ ...o })), hot: [], code: ['mod', []], done: true,
      cap: `${n} of ${CALLS.length} calls printed at level <code>${lv}</code>. Change the level and play again.` });
    return S;
  }

  visual.querySelector('.lg-body').innerHTML = `
    <div class="lg-grid">
      <div class="lg-col lg-levels">
        <div class="lg-h"><code>cds.log('foo')</code> level</div>
        <ol class="lg-ladder">${LEVELS.map((l, i) => `<li data-k="lvl-${l}" data-l="${l}"><span>${l.toUpperCase()}</span><em>${i}</em></li>`).join('')}</ol>
        <dl class="lg-flags"></dl>
      </div>
      <div class="lg-col lg-console">
        <div class="lg-h">Console output</div>
        <span class="lg-call" data-k="call" aria-hidden="true"></span>
        <ol class="lg-out" aria-live="off"></ol>
      </div>
    </div>`;

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);

  function draw(i) {
    const st = steps[i];
    const L = LEVELS.indexOf(st.lv);
    visual.querySelectorAll('.lg-ladder li').forEach((li) => {
      const j = LEVELS.indexOf(li.dataset.l);
      li.classList.toggle('is-level', j === L);
      li.classList.toggle('is-on', (j > 0 && j <= L) || (li.dataset.l === 'trace' && st.lv === 'debug'));
    });
    q('.lg-flags').innerHTML = ['error', 'warn', 'info', 'debug'].map((m) => `<div><dt>LOG._${m}</dt><dd>${enabled(st.lv, m)}</dd></div>`).join('');
    q('.lg-out').innerHTML = st.out.length
      ? st.out.map((o, j) => o.on
        ? `<li data-k="out-${j}" class="lg-${o.m}"><b>[foo]</b> - ${o.out}</li>`
        : `<li data-k="skip-${j}" class="lg-skip">LOG.${o.m} not logged</li>`).join('')
      : '<li class="lg-none">Nothing logged yet</li>';
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    code.show(st.code[0], st.code[1]);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    draw(i);
    if (animate && direction === 1 && st.fly) {
      const target = K(st.fly[1]);
      target.style.opacity = '0';
      const from = code.show && stage.querySelector('#lg-code .code-file:not([hidden]) .l.is-active');
      await travel(layer, from || q('.lg-console'), target, `LOG.${CALLS[st.at].m}`, { duration: 600 });
      target.style.opacity = '';
      if (!isCurrent()) return;
      appear(target, { from: 'translateX(-6px)' });
    }
  }

  function update() {
    stage.querySelectorAll('.seg[data-lg] button').forEach((b) => b.setAttribute('aria-pressed', String(opts[b.closest('.seg').dataset.lg] === b.dataset.v)));
    const pick = stage.querySelector('[data-lg-field="level"]');
    pick.hidden = !(opts.how === 'pkg' || opts.how === 'prog');
    const s = SETTERS[opts.how];
    code.setCode('set', s.code(level()));
    setTab.textContent = s.label;
    steps = buildSteps();
    if (player) player.setSteps(steps.map((x) => ({ caption: x.cap })));
  }

  update();
  player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Logging', hold: 1300 });
  stage.querySelectorAll('.seg[data-lg]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts[seg.dataset.lg] = b.dataset.v;
    update();
  }));
}
