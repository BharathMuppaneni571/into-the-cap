// Scene: type a payload and watch which declarative constraint rejects it.
// Annotations, examples and the @assert.target response are copied from capire, guides/services/constraints.
// Default message texts for @mandatory, @assert.range and @assert.format come from the message bundle
// shipped with @sap/cds 10.2 (capire's page doesn't print them); the checks mirror its documented semantics.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const AUTHORS = [
  { ID: '1b2e4c5d-0f1a-4b6c-9d7e-2a3b4c5d6e7f', name: 'Emily Brontë' },
  { ID: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', name: 'Edgar Allan Poe' },
];
const MISSING = '796e274a-c3de-4584-9de2-3ffd7d42d646';

const RANGES = {
  closed: { label: '[ 0, 3 ]', lo: 0, hi: 3, loOpen: false, hiOpen: false },
  openMin: { label: '[(0),100]', lo: 0, hi: 100, loOpen: true, hiOpen: false },
  openMax: { label: '[0,(100)]', lo: 0, hi: 100, loOpen: false, hiOpen: true },
  openBoth: { label: '[(0),(100)]', lo: 0, hi: 100, loOpen: true, hiOpen: true },
  positive: { label: '[(0),_]', lo: 0, hi: Infinity, loOpen: true, hiOpen: false, inf: true },
};

const CASES = {
  mandatory: {
    anno: '@mandatory', entity: 'Books', url: 'POST .../Books', el: 'title', kind: 'string',
    presets: [['Wuthering Heights', 'Wuthering Heights'], ['empty', ''], ['spaces', '   ']],
    model: () => `service Sue {\n  entity Books {\n    key ID : UUID;\n    title  : String @mandatory;\n  }\n}`,
    line: '@mandatory',
  },
  range: {
    anno: '@assert.range', entity: 'Foo', url: 'POST .../Foo', el: 'bar', kind: 'number',
    presets: [['2', '2'], ['3', '3'], ['0', '0'], ['5', '5'], ['-1', '-1']],
    model: (r) => `entity Foo {\n  bar : Integer  @assert.range: ${RANGES[r].label};\n}`,
    line: '@assert.range',
  },
  format: {
    anno: '@assert.format', entity: 'Foo', url: 'POST .../Foo', el: 'bar', kind: 'string',
    presets: [['bear', 'bear'], ['Bear', 'Bear'], ['spear', 'spear'], ['ear', 'ear']],
    model: () => `entity Foo {\n  bar : String @assert.format: '[a-z]ear';\n}`,
    line: '@assert.format',
  },
  target: {
    anno: '@assert.target', entity: 'Books', url: 'POST Books', el: 'author_ID', kind: 'string',
    presets: [['Emily Brontë\'s ID', AUTHORS[0].ID], ['capire\'s sample ID', MISSING]],
    model: () => `entity Books {\n  key ID : UUID;\n  title  : String;\n  author : Association to Authors @assert.target;\n}\n\nentity Authors {\n  key ID : UUID;\n  name   : String;\n  books  : Association to many Books on books.author = $self;\n}`,
    line: '@assert.target',
  },
  assert: {
    anno: '@assert: (case ...)', entity: 'Travels', url: 'POST .../Travels', el: 'Description', kind: 'string',
    presets: [['Grand Tour', 'Grand Tour'], ['Hi', 'Hi'], ['empty', ''], ['null', null]],
    model: () => `annotate TravelService.Travels with {\n\n  Description @assert: (case\n    when Description is null then 'Description must be specified'\n    when trim(Description) = '' then 'Description must not be empty'\n    when length(Description) < 3 then 'Description too short'\n  end);\n\n}`,
    line: 'Description @assert',
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cell = (v) => (UUID.test(v) ? `<span title="${v}">${v.slice(0, 8)}...</span>` : esc(v));
const fmtNum = (n) => (n === Infinity ? 'Infinity' : String(n));

export function mountConstraints(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#cn-case');
  const input = stage.querySelector('#cn-value');
  const inputLabel = stage.querySelector('#cn-value-l');
  const presetsBox = stage.querySelector('#cn-presets');
  const rangeField = stage.querySelector('#cn-range-field');
  const rangeSeg = stage.querySelector('#cn-range');
  const hint = stage.querySelector('#cn-hint');
  let kase = 'range', range = 'closed', value = '5', isNull = false, steps, code, player, els;

  // ---------- evaluate the constraint on the current input
  function evaluate() {
    const c = CASES[kase];
    if (kase === 'mandatory') {
      const ok = value.trim() !== '';
      return { ok, check: ok ? `"${value}" is neither missing nor empty` : 'missing or empty input', msg: 'Provide the missing value.', code: 'ASSERT_MANDATORY' };
    }
    if (kase === 'range') {
      const r = RANGES[range];
      const n = Number(value);
      const lo = r.loOpen ? n > r.lo : n >= r.lo;
      const hi = r.inf ? true : r.hiOpen ? n < r.hi : n <= r.hi;
      const ok = lo && hi;
      const expr = `${r.lo} ${r.loOpen ? '<' : '≤'} ${n} ${r.inf ? '' : `${r.hiOpen ? '<' : '≤'} ${fmtNum(r.hi)}`}`.trim();
      const a1 = r.loOpen ? `>${r.lo}` : `${r.lo}`;
      const a2 = r.inf ? 'Infinity' : r.hiOpen ? `<${r.hi}` : `${r.hi}`;
      return { ok, check: `${expr}: ${ok ? 'true' : 'false'}`, msg: `Enter a value between ${a1} and ${a2}.`, code: 'ASSERT_RANGE' };
    }
    if (kase === 'format') {
      const ok = new RegExp('[a-z]ear', 'u').test(value);
      const m = value.match(/[a-z]ear/u);
      return { ok, check: ok ? `matches at "${m[0]}"` : `no match for [a-z]ear`, msg: 'Enter a value matching the pattern [a-z]ear.', code: 'ASSERT_FORMAT' };
    }
    if (kase === 'target') {
      const hit = AUTHORS.find((a) => a.ID === value.trim());
      return { ok: !!hit, check: hit ? `Authors has ${hit.ID.slice(0, 8)}...` : 'no Authors row with this key', msg: 'Value doesn\'t exist', code: '400', hit };
    }
    // assert: SQL case semantics, evaluated in the database
    let msg = null;
    if (isNull) msg = 'Description must be specified';
    else if (value.trim() === '') msg = 'Description must not be empty';
    else if ([...value].length < 3) msg = 'Description too short';
    return { ok: !msg, check: msg ? `case returns '${msg}'` : 'case returns null', msg, branch: msg };
  }

  function payloadText() {
    const c = CASES[kase];
    if (kase === 'assert' && isNull) return '{}';
    const v = c.kind === 'number' ? (value.trim() === '' ? 'null' : value.trim()) : JSON.stringify(value);
    return `{"${c.el}": ${v}}`;
  }

  function responseFile(r) {
    if (r.ok) return kase === 'assert'
      ? `-- validation query result\n${CASES[kase].el}: null\n\n-- transaction commits`
      : `-- no constraint violated\n-- the row is written`;
    if (kase === 'target') return `HTTP/1.1 400 Bad Request\nodata-version: 4.0\ncontent-type: application/json;odata.metadata=minimal\n\n{"error": {\n  "@Common.numericSeverity": 4,\n  "code": "400",\n  "message": "Value doesn't exist",\n  "target": "author_ID"\n}}`;
    return `HTTP/1.1 400 Bad Request\n\nmessage: ${r.msg}\ntarget:  ${CASES[kase].el}`;
  }

  // ---------- DOM
  function build() {
    const c = CASES[kase];
    const cols = kase === 'mandatory' ? ['ID', 'title'] : kase === 'target' ? ['ID', 'title', 'author_ID'] : [c.el];
    visual.querySelector('.cn-body').innerHTML = `
      <div class="cn-top">
        <div class="ghost-card cn-client">
          <div class="cn-label">Client</div>
          <span class="chip cn-req">${esc(c.url)}</span>
          <span class="chip cn-payload"></span>
          <div class="cn-res" aria-live="polite"></div>
        </div>
        <div class="card cn-runtime">
          <div class="card-title"><code>${kase === 'assert' ? 'TravelService.Travels' : kase === 'mandatory' ? 'Sue.Books' : c.entity}</code><span>generic input validation</span></div>
          <span class="chip cn-anno"></span>
          <div class="cn-where"></div>
          <div class="cn-check"><span class="cn-in"></span><span class="cn-out"></span></div>
        </div>
      </div>
      <div class="cn-dbs">
        <div class="cn-db">
          <div class="cn-db-label"><span>Table <code>${c.entity}</code></span><span class="cn-tx"></span></div>
          <div class="cn-scroll" tabindex="0" role="region" aria-label="Table ${c.entity}, scrollable">
            <table class="cn-table"><thead><tr>${cols.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody></tbody></table>
          </div>
        </div>
        ${kase === 'target' ? `
        <div class="cn-db cn-authors">
          <div class="cn-db-label"><span>Table <code>Authors</code></span><span>sample rows</span></div>
          <div class="cn-scroll" tabindex="0" role="region" aria-label="Table Authors, scrollable">
            <table class="cn-table"><thead><tr><th scope="col">ID</th><th scope="col">name</th></tr></thead>
            <tbody>${AUTHORS.map((a) => `<tr data-id="${a.ID}"><td>${cell(a.ID)}</td><td>${esc(a.name)}</td></tr>`).join('')}</tbody></table>
          </div>
        </div>` : ''}
      </div>`;
    els = {
      req: visual.querySelector('.cn-req'),
      payload: visual.querySelector('.cn-payload'),
      res: visual.querySelector('.cn-res'),
      runtime: visual.querySelector('.cn-runtime'),
      anno: visual.querySelector('.cn-anno'),
      where: visual.querySelector('.cn-where'),
      check: visual.querySelector('.cn-check'),
      inn: visual.querySelector('.cn-in'),
      out: visual.querySelector('.cn-out'),
      tbody: visual.querySelector('.cn-db tbody'),
      tx: visual.querySelector('.cn-tx'),
      authors: visual.querySelector('.cn-authors tbody'),
      cols,
    };
  }

  function newRow() {
    const c = CASES[kase];
    if (kase === 'mandatory') return { ID: '<generated UUID>', title: value };
    if (kase === 'target') return { ID: '<generated UUID>', title: null, author_ID: value.trim() };
    if (kase === 'range') return { bar: value.trim() };
    if (kase === 'assert') return { Description: isNull ? null : value };
    return { [c.el]: value };
  }

  // ---------- Steps. st: { sent, checking, row: null|'pending'|'stored'|'rolled', verdict, active }
  function buildSteps() {
    const c = CASES[kase];
    const r = evaluate();
    const S = [];
    S.push({
      caption: `The client sends <code>${esc(c.url)}</code> with <code>${esc(payloadText())}</code>.`,
      file: 'req', lines: [1, 2], st: { sent: true }, anim: null,
    });
    if (kase !== 'assert') {
      const where = kase === 'target'
        ? 'The <code>@assert.target</code> check runs on the application service layer, before the custom application handlers are called, and looks for the referenced <code>Authors</code> row.'
        : kase === 'mandatory'
          ? 'Static <code>@mandatory</code> checks are validated directly on the input data: elements marked with it are checked for missing and empty input.'
          : kase === 'range'
            ? `<code>@assert.range: ${RANGES[range].label}</code>: values in parentheses read as excluding that value, and <code>_</code> means Infinity. The check is validated on the input data.`
            : '<code>@assert.format</code>: all string input must match the regular expression. In CAP Node.js, an ECMA 262 regular expression.';
      S.push({ caption: where, file: 'model', lines: [c.line], st: { sent: true, checking: true }, anim: 'check' });
      S.push({
        caption: r.ok ? `Check passes: ${esc(r.check)}.` : `Check fails: ${esc(r.check)}.`,
        file: 'model', lines: [c.line], st: { sent: true, checking: true, verdict: r.ok ? 'ok' : 'fail', hitAuthor: r.hit?.ID },
      });
      S.push(r.ok
        ? { caption: `No constraint violated: the row is written to <code>${c.entity}</code>.`, file: 'res', lines: [1, 2], st: { sent: true, checking: true, verdict: 'ok', row: 'stored', res: 'written' }, anim: 'write' }
        : { caption: `The request is rejected with <code>400</code>: ${kase === 'target' ? 'capire\'s response says <code>Value doesn\'t exist</code>' : `<code>${esc(r.msg)}</code>`}, targeted at <code>${c.el}</code>. Nothing is written.`,
          file: 'res', lines: kase === 'target' ? [1, 8, 9] : [1, 3, 4], st: { sent: true, checking: true, verdict: 'fail', res: 'rejected', msg: r.msg }, anim: 'back' });
    } else {
      S.push({
        caption: 'Constraints specified with <code>@assert: (...)</code> are pushed down to the database: first the <code>INSERT</code> is sent to the database.',
        file: 'model', lines: ['Description @assert'], st: { sent: true, row: 'pending' }, anim: 'write',
      });
      S.push({
        caption: r.ok ? 'Then the validation query runs. No <code>when</code> branch matches, so the <code>case</code> returns null.' : `Then the validation query runs. The first matching <code>when</code> branch returns <code>'${esc(r.msg)}'</code>.`,
        file: 'model', lines: r.ok ? ['end);'] : [r.msg], st: { sent: true, row: 'pending', checking: true, verdict: r.ok ? 'ok' : 'fail' }, anim: 'check',
      });
      S.push(r.ok
        ? { caption: 'No failures: the transaction commits and the row stays.', file: 'res', lines: [1, 2, 4], st: { sent: true, row: 'stored', checking: true, verdict: 'ok', res: 'written' } }
        : { caption: `The request is rejected and the transaction rolled back: the row is gone, and the client gets <code>${esc(r.msg)}</code> for <code>Description</code>.`, file: 'res', lines: [1, 3, 4], st: { sent: true, row: 'rolled', checking: true, verdict: 'fail', res: 'rejected', msg: r.msg }, anim: 'back' });
    }
    return S;
  }

  function draw(i) {
    const st = steps[i].st;
    const c = CASES[kase];
    const r = evaluate();
    els.req.classList.toggle('is-active', i === 0);
    els.payload.textContent = payloadText();
    els.payload.classList.toggle('is-active', i === 0);
    els.anno.textContent = kase === 'range' ? `${c.el} @assert.range: ${RANGES[range].label}` : kase === 'format' ? `${c.el} @assert.format: '[a-z]ear'` : kase === 'target' ? 'author @assert.target' : kase === 'mandatory' ? 'title @mandatory' : 'Description @assert: (case ... end)';
    els.anno.classList.toggle('is-active', !!st.checking && !st.verdict);
    els.where.textContent = kase === 'assert' ? 'checked in the database, after the INSERT' : kase === 'target' ? 'checked on the service layer, with a lookup' : 'checked on the input data';
    els.inn.textContent = st.checking ? `${c.el} = ${kase === 'assert' && isNull ? 'null' : JSON.stringify(c.kind === 'number' ? Number(value) : value)}` : '';
    els.out.textContent = st.verdict ? r.check : '';
    els.check.classList.toggle('is-ok', st.verdict === 'ok');
    els.check.classList.toggle('is-fail', st.verdict === 'fail');
    els.check.classList.toggle('is-active', !!st.verdict && !st.res);
    const rows = [];
    const sample = kase === 'mandatory' ? { ID: '<existing UUID>', title: 'Jane Eyre' } : kase === 'target' ? { ID: '<existing UUID>', title: 'Jane Eyre', author_ID: AUTHORS[0].ID } : null;
    if (sample) rows.push({ d: sample, cls: '' });
    if (st.row) rows.push({ d: newRow(), cls: `is-${st.row}${(i === steps.length - 1 || st.row === 'pending') && st.row !== 'rolled' ? ' is-active' : ''}` });
    els.tbody.innerHTML = rows.map(({ d, cls }) => `<tr class="${cls}">${els.cols.map((k) => `<td class="${d[k] == null ? 'is-null' : ''}">${d[k] == null ? 'null' : cell(d[k])}</td>`).join('')}</tr>`).join('')
      || `<tr class="cn-empty"><td colspan="${els.cols.length}">No rows</td></tr>`;
    els.tx.textContent = st.row === 'pending' ? 'INSERT sent, not committed' : st.row === 'rolled' ? 'rolled back' : st.row === 'stored' ? 'committed' : '';
    els.authors?.querySelectorAll('tr').forEach((tr) => tr.classList.toggle('is-active', tr.dataset.id === st.hitAuthor));
    els.res.innerHTML = st.res === 'rejected'
      ? `<span class="outcome err">400</span><span class="cn-msg">${esc(st.msg)}</span><span class="cn-target">target: ${esc(c.el)}</span>`
      : st.res === 'written' ? '<span class="outcome ok">written</span>' : '';
    code.show(steps[i].file, steps[i].lines);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const step = steps[i];
    if (animate && direction === 1 && step.anim && i > 0) {
      draw(i - 1);
      code.show(step.file, step.lines);
      if (step.anim === 'check') await travel(layer, els.payload, kase === 'assert' ? els.check : els.anno, esc(payloadText()));
      if (step.anim === 'write') await travel(layer, kase === 'assert' ? els.payload : els.check, els.tbody, kase === 'assert' ? 'INSERT' : 'INSERT');
      if (step.anim === 'back') await travel(layer, els.check, els.res, '400');
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && step.st.verdict && !steps[i - 1]?.st.verdict) pulse(els.check);
    if (animate && step.st.res) appear(els.res);
  }

  // ---------- form
  function renderPresets() {
    const c = CASES[kase];
    presetsBox.innerHTML = c.presets.map(([label, v], k) => `<button type="button" data-k="${k}">${esc(label)}</button>`).join('');
    inputLabel.textContent = `Value for ${c.el}`;
    rangeField.hidden = kase !== 'range';
  }
  function syncPresets() {
    const c = CASES[kase];
    presetsBox.querySelectorAll('button').forEach((b) => {
      const v = c.presets[+b.dataset.k][1];
      b.setAttribute('aria-pressed', String(v === null ? isNull : !isNull && v === value));
    });
    const want = isNull ? '' : value;
    if (input.value !== want) input.value = want;
    input.placeholder = isNull ? 'null (element omitted)' : '';
  }
  function validInput() {
    if (CASES[kase].kind === 'number' && !/^-?\d{1,6}(\.\d{1,3})?$/.test(value.trim())) {
      input.setAttribute('aria-invalid', 'true');
      hint.textContent = 'bar is an Integer: type a number.';
      return false;
    }
    input.setAttribute('aria-invalid', 'false');
    hint.textContent = '';
    return true;
  }

  function setup() {
    build();
    steps = buildSteps();
    const r = evaluate();
    const f = [
      { id: 'model', label: 'model', lang: 'cds', code: CASES[kase].model(range), caption: 'Annotation examples from capire\'s Declarative Constraints guide.' },
      { id: 'req', label: 'request', lang: 'http', code: `${CASES[kase].url}\n${payloadText()}`, caption: 'Your payload.' },
      { id: 'res', label: 'response', lang: 'http', code: responseFile(r), caption: '@assert.target response as capire shows it. Other messages are the defaults shipped with @sap/cds 10.2, or your @assert text.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#cn-code'), f, { label: 'Model, request and response' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    if (!player) player = new Player(stage, { steps, render, name: 'Input validation' });
    else player.setSteps(steps);
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-case]'); if (!b) return;
    kase = b.dataset.case;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const p = CASES[kase].presets;
    const pick = p[p.length > 2 ? p.length - 1 : 1];
    isNull = pick[1] === null; value = isNull ? '' : pick[1];
    if (kase === 'range') { value = '5'; }
    renderPresets(); syncPresets(); validInput(); setup();
  });
  presetsBox.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const v = CASES[kase].presets[+b.dataset.k][1];
    isNull = v === null; value = isNull ? '' : v;
    syncPresets(); validInput(); setup();
  });
  rangeSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-range]'); if (!b) return;
    range = b.dataset.range;
    rangeSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  });
  let timer;
  input.addEventListener('input', () => {
    isNull = false; value = input.value;
    syncPresets();
    clearTimeout(timer);
    if (validInput()) timer = setTimeout(setup, 300);
  });
  renderPresets(); syncPresets(); setup();
}
