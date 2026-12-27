// Scene: time slices of Alice's work assignments; as-of-now, time-travel and time-period queries pick the valid ones.
// Model, DDL, requests, $valid values and results from capire guides/domain/temporal-data.
// The slice dates come from capire's samples (validFrom values of the transitive example); validTo is the next
// slice's validFrom, as closed-open, non-overlapping periods require.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const OPEN = '9999-12-31'; // internal only: drawn as an open end, never shown as a value

const SLICES = [
  { k: 's1', ID: 'WA1', validFrom: '2014-01-01', validTo: '2017-01-01', role: 'Developer', dept: 'App Development' },
  { k: 's2', ID: 'WA1', validFrom: '2017-01-01', validTo: '2017-04-01', role: 'Developer', dept: 'Core Development' },
  { k: 's3', ID: 'WA1', validFrom: '2017-04-01', validTo: '2018-09-15', role: 'Senior Developer', dept: 'Core Development' },
  { k: 's4', ID: 'WA1', validFrom: '2018-09-15', validTo: OPEN, role: 'Architect', dept: 'Core Development' },
  { k: 's5', ID: 'WA2', validFrom: '2017-01-01', validTo: OPEN, role: 'Consultant', dept: 'App Development' },
];
const T0 = Date.UTC(2013, 6, 1), T1 = Date.UTC(2020, 6, 1);
const YEARS = [2014, 2015, 2016, 2017, 2018, 2019, 2020];
const pct = (d) => {
  if (d === OPEN) return 100;
  const t = Date.parse(d.length === 10 ? d + 'T00:00:00Z' : d);
  return Math.max(0, Math.min(100, ((t - T0) / (T1 - T0)) * 100));
};
const monthToDate = (m) => { const y = 2013 + Math.floor((6 + m) / 12), mo = (6 + m) % 12; return `${y}-${String(mo + 1).padStart(2, '0')}-01`; };
const dateToMonth = (d) => (+d.slice(0, 4) - 2013) * 12 + (+d.slice(5, 7) - 1) - 6;

const MODEL = `using { temporal } from '@sap/cds/common';
namespace com.acme.hr;

entity WorkAssignments : temporal {
  key ID  : UUID;
  role    : String(111);
  empl    : Association to Employees;
  dept    : Association to Departments;
}
// Employees and Departments as in capire's timeless model`;
const COMMON = `aspect temporal {
  validFrom : Timestamp @cds.valid.from;
  validTo   : Timestamp @cds.valid.to;
}`;
const SQL = `CREATE TABLE com_acme_hr_WorkAssignments (
  ID : nvarchar(36),
  validFrom : timestamp,
  validTo : timestamp,
  -- ...
  PRIMARY KEY ( ID, validFrom )
)`;

export function mountTemporalData(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const qBtns = [...stage.querySelectorAll('#td-query button')];
  const dateField = stage.querySelector('#td-date-f');
  const range = stage.querySelector('#td-date');
  const out = stage.querySelector('#td-date-out');
  const dateLabel = stage.querySelector('#td-date-l');
  let o, steps, code, player;
  const q = (sel) => visual.querySelector(sel);
  const dates = { at: '2017-01-01', from: '2016-01-01' };

  const read = () => {
    const mode = qBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.q;
    return { mode, date: mode === 'now' ? null : dates[mode] };
  };

  function nowIso() { const d = new Date(); d.setMilliseconds(0); return d.toISOString().replace('.000Z', 'Z'); }
  function plus1ms(iso) { return iso.replace(/(:\d\d)(\.\d+)?Z$/, '$1.001Z'); }

  function validWindow() {
    if (o.mode === 'now') { const f = nowIso(); return { from: f, to: plus1ms(f) }; }
    if (o.mode === 'at') { const f = `${o.date}T00:00:00Z`; return { from: f, to: plus1ms(f) }; }
    return { from: `${o.date}T00:00:00Z`, to: null };
  }
  // closed-open periods: a slice overlaps the window when validFrom < $valid.to and validTo > $valid.from
  function valid(s, w) {
    const t = (d) => Date.parse(d.length === 10 ? d + 'T00:00:00Z' : d);
    const from = t(s.validFrom), to = s.validTo === OPEN ? Infinity : t(s.validTo);
    const wFrom = t(w.from), wTo = w.to ? t(w.to) : Infinity;
    return from < wTo && to > wFrom;
  }

  function request() {
    if (o.mode === 'now') return 'GET Employees?\n$expand=jobs($select=role&$expand=dept($select=name))';
    if (o.mode === 'at') return `GET Employees?sap-valid-at=date'${o.date}'\n$expand=jobs($select=role&$expand=dept($select=name))`;
    return `GET Employees?sap-valid-from=date'${o.date}'\n$expand=jobs($select=validFrom,role,dept/name)`;
  }
  function resultJson(hits) {
    const job = (s) => (o.mode === 'from'
      ? `    { "validFrom": "${s.validFrom}", "role": "${s.role}", "dept": {"name": "${s.dept}"}}`
      : `    { "role": "${s.role}", "dept": {"name": "${s.dept}"}}`);
    return ['[', '  { "ID": "E1", "name": "Alice", "jobs": [', hits.map(job).join(',\n'), '  ]}, ...', ']'].filter((l) => l !== '').join('\n');
  }

  function files() {
    return [
      { id: 'cds', label: 'temporal-model.cds', lang: 'cds', code: MODEL },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON, caption: 'The aspect temporal, as capire shows it.' },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: SQL, caption: 'The DDL as capire prints it under Primary Keys of Time Slices.' },
      { id: 'req', label: 'request', lang: 'http', code: request(), caption: 'Time-travel and time-period queries aren\'t supported on SQLite, which lacks session_context variables.' },
    ];
  }

  // ---------- DOM
  function build() {
    visual.querySelector('.td-body').innerHTML = `
      <div class="td-top">
        <div class="ghost-card td-client">
          <div class="td-label">Client</div>
          <span class="chip td-req" data-h="req">${esc(request())}</span>
        </div>
        <div class="card td-valid">
          <div class="card-title"><code>$valid</code><span>session variables</span></div>
          <dl class="td-kv">
            <div data-h="vfrom"><dt>$valid.from</dt><dd class="td-vf"></dd></div>
            <div data-h="vto"><dt>$valid.to</dt><dd class="td-vt"></dd></div>
          </dl>
        </div>
      </div>
      <div class="td-slices">
        <div class="td-slices-head">
          <span>Table <code>com_acme_hr_WorkAssignments</code>, Alice's time slices</span>
          <span class="td-hits"></span>
        </div>
        <div class="td-rows" role="table" aria-label="Time slices">
          <div class="td-row td-hrow" role="row">
            <div class="td-meta" role="columnheader"><span data-h="th:ID">ID</span><span data-h="th:validFrom">validFrom</span><span>validTo</span><span>role, dept</span></div>
            <div class="td-track td-axis" aria-hidden="true">${YEARS.map((y) => `<span class="td-year${y % 2 ? ' is-odd' : ''}" style="left:${pct(`${y}-01-01`)}%">${y}</span>`).join('')}<span class="td-mark"><span class="td-cursor-label"></span></span></div>
          </div>
          ${SLICES.map((s) => `
            <div class="td-row" role="row" data-row="${s.k}">
              <div class="td-meta" role="cell">
                <span class="td-id" data-h="${s.k}:ID">${s.ID}</span>
                <span data-h="${s.k}:from">${s.validFrom}</span>
                <span class="${s.validTo === OPEN ? 'td-open' : ''}">${s.validTo === OPEN ? 'open' : s.validTo}</span>
                <span class="td-rd"><b>${s.role}</b> ${s.dept}</span>
              </div>
              <div class="td-track" role="cell" aria-hidden="true">
                <span class="td-bar${s.validTo === OPEN ? ' is-open' : ''}" data-h="${s.k}:bar" style="left:${pct(s.validFrom)}%;width:${pct(s.validTo) - pct(s.validFrom)}%"></span>
                <span class="td-mark"></span>
              </div>
            </div>`).join('')}
        </div>
      </div>
      <div class="card td-result">
        <div class="card-title"><code>result</code><span class="td-result-n"></span></div>
        <pre class="td-json" data-h="result"></pre>
      </div>`;
  }

  // ---------- Steps
  function buildSteps() {
    const S = [];
    const w = validWindow();
    const hits = SLICES.filter((s) => valid(s, w));
    let cur = { vals: false, cursor: false, eval: false, result: false, hi: [] };
    const add = (caption, file, lines, patch, anim) => { cur = { ...cur, hi: [], ...patch }; S.push({ caption, file, lines, st: cur, anim }); };

    add('<code>WorkAssignments : temporal</code> adds <code>validFrom</code> and <code>validTo</code>. Their annotations <code>@cds.valid.from/to</code> trigger the built-in mechanisms for serving temporal data.',
      'cds', ['entity WorkAssignments : temporal'], { hi: SLICES.map((s) => `${s.k}:bar`) });
    add('Each change is recorded as an individual time slice. Time slices are identified by the conceptual key plus <code>validFrom</code>: <code>PRIMARY KEY ( ID, validFrom )</code>.',
      'sql', ['PRIMARY KEY'], { hi: ['th:ID', 'th:validFrom', ...SLICES.flatMap((s) => [`${s.k}:ID`, `${s.k}:from`])] });
    add({
      now: 'A READ request without any temporal query parameter.',
      at: `A time-travel query: <code>sap-valid-at=date'${o.date}'</code> reads a snapshot as valid on that date.`,
      from: `A time-period query: <code>sap-valid-from=date'${o.date}'</code> reads all history of data valid since that date.`,
    }[o.mode], 'req', ['GET'], { hi: ['req'] });
    add(o.mode === 'from'
      ? `<code>$valid.from</code> is set to the start of the period, so all slices valid since then qualify.`
      : `The values of <code>$valid</code>, and so the respective session variables, are set to a 1 ms window${o.mode === 'now' ? ' at the current time' : ''}.`,
    'req', ['GET'], { vals: true, cursor: true, hi: o.mode === 'from' ? ['vfrom'] : ['vfrom', 'vto'] },
    () => travel(layer, q('[data-h="req"]'), q('.td-kv'), o.mode === 'from' ? `$valid.from = ${w.from}` : `$valid.from = ${w.from}`));
    add('Validity periods are non-overlapping and closed-open: a slice is valid from <code>validFrom</code> up to, but not including, <code>validTo</code>. '
      + (o.mode === 'at' && SLICES.some((s) => s.validTo === o.date) ? `The slice ending on ${o.date} doesn't qualify; the one starting then does.` : `${hits.length} of ${SLICES.length} slices qualify.`),
    'common', ['validFrom', 'validTo'], { eval: true, hi: hits.map((s) => `${s.k}:bar`) });
    add(o.mode === 'now'
      ? 'The result: Alice\'s work assignments valid as of now.'
      : o.mode === 'at' ? `The result: the snapshot as valid on ${o.date}.` : `The result: all time slices valid since ${o.date}, with <code>validFrom</code> selected.`,
    'req', ['$expand'], { result: true, hi: ['result', ...hits.map((s) => `${s.k}:bar`)] });
    return { S, w, hits };
  }

  // ---------- Draw
  let W, HITS;
  function draw(st) {
    q('.td-vf').textContent = st.vals ? W.from : '';
    q('.td-vt').textContent = st.vals ? (W.to || 'not printed in capire for period queries') : '';
    q('.td-vt').classList.toggle('td-open', !!st.vals && !W.to);
    SLICES.forEach((s) => {
      const on = HITS.includes(s);
      const row = q(`[data-row="${s.k}"]`);
      row.classList.toggle('is-dim', !!st.eval && !on);
      row.classList.toggle('is-hit', !!st.eval && on);
    });
    q('.td-hits').textContent = st.eval ? `${HITS.length} of ${SLICES.length} valid` : `${SLICES.length} time slices`;
    const rows = q('.td-rows');
    rows.classList.toggle('has-cursor', !!st.cursor);
    rows.style.setProperty('--p', o.mode === 'now' ? 100 : pct(o.date));
    rows.classList.toggle('is-period', o.mode === 'from');
    rows.classList.toggle('is-now', o.mode === 'now');
    const pp = o.mode === 'now' ? 100 : pct(o.date);
    rows.classList.toggle('edge-left', pp < 18);
    rows.classList.toggle('edge-right', pp > 78);
    q('.td-cursor-label').textContent = o.mode === 'now' ? 'now' : o.mode === 'at' ? `valid at ${o.date}` : `valid from ${o.date}`;
    q('.td-json').textContent = st.result ? resultJson(HITS) : 'Waiting for the query';
    q('.td-json').classList.toggle('is-idle', !st.result);
    q('.td-result-n').textContent = st.result ? `${HITS.length} job${HITS.length === 1 ? '' : 's'} for Alice` : '';
    visual.querySelectorAll('[data-h]').forEach((el) => el.classList.toggle('is-active', st.hi.includes(el.dataset.h)));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && i > 0 && step.anim) {
      draw({ ...steps[i - 1].st, hi: step.st.hi });
      code.show(step.file, step.lines);
      await step.anim();
      if (!isCurrent()) return;
    }
    const prev = i > 0 ? steps[i - 1].st : null;
    draw(step.st);
    code.show(step.file, step.lines);
    if (animate && prev) {
      if (step.st.cursor && !prev.cursor) visual.querySelectorAll('.td-mark').forEach((m) => appear(m, { from: 'translateY(-6px)' }));
      if (step.st.eval && !prev.eval) HITS.forEach((s, k) => pulse(q(`[data-h="${s.k}:bar"]`)));
      if (step.st.result && !prev.result) appear(q('.td-json'), { from: 'translateY(6px)' });
    }
  }

  function syncDateUi() {
    dateField.hidden = o.mode === 'now';
    if (o.mode === 'now') return;
    dateLabel.textContent = o.mode === 'at' ? "sap-valid-at date" : "sap-valid-from date";
    range.value = dateToMonth(o.date);
    out.textContent = o.date;
    range.setAttribute('aria-valuetext', o.date);
  }

  function setup(toEnd = false) {
    o = read();
    syncDateUi();
    build();
    const r = buildSteps();
    steps = r.S; W = r.w; HITS = r.hits;
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#td-code'), f, { label: 'Model, SQL and request' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Temporal query' });
    else player.setSteps(steps);
    if (toEnd) player.go(steps.length - 1);
  }

  qBtns.forEach((b) => b.addEventListener('click', () => {
    qBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  }));
  range.addEventListener('keydown', (e) => e.stopPropagation()); // arrow keys move the date, not the player
  range.addEventListener('input', () => {
    dates[o.mode] = monthToDate(+range.value);
    setup(true);
  });
  setup();
}
