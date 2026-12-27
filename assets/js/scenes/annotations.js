// Scene: switch an annotation on or off and watch the effect capire documents for it.
// Behaviour and samples: guides/services/constraints (@mandatory, @readonly, @assert.range, @assert.format),
// guides/domain#managed-data (@cds.on.insert vs default) and guides/databases/cdl-to-ddl (@cds.persistence.*).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear, pulse } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = (s) => `<code>${esc(s)}</code>`;

const RANGES = {
  '[ 0, 3 ]': { lo: 0, hi: 3, loX: false, hiX: false, read: '0 ≤ input ≤ 3' },
  '[(0),100]': { lo: 0, hi: 100, loX: true, hiX: false, read: '0 < input ≤ 100' },
  '[0,(100)]': { lo: 0, hi: 100, loX: false, hiX: true, read: '0 ≤ input < 100' },
  '[(0),_]': { lo: 0, hi: Infinity, loX: true, hiX: false, read: 'positive numbers only, _ means +Infinity here' },
};
const inRange = (v, r) => (r.loX ? v > r.lo : v >= r.lo) && (r.hiX ? v < r.hi : v <= r.hi);

const PERSIST = {
  skip: {
    cds: (on) => `entity Foo {...}\nentity Bar as select from Foo;\n${on ? 'annotate Foo with @cds.persistence.skip;' : '// no annotation'}`,
    ddl: (on) => on
      ? [['CREATE TABLE Foo ( ... );', 'skipped'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'skipped']]
      : [['CREATE TABLE Foo ( ... );', 'generated'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'generated']],
    say: (on) => on
      ? ['<code>Foo</code> is skipped from generated DDL scripts…', '…and no SQL views are generated on top of it: <code>Bar</code> is skipped too.']
      : ['Without the annotation, <code>Foo</code> becomes a table…', '…and <code>Bar</code> a view on top of it.'],
  },
  exists: {
    cds: (on) => `entity Foo {...}\nentity Bar as select from Foo;\n${on ? 'annotate Foo with @cds.persistence.exists;' : '// no annotation'}`,
    ddl: (on) => on
      ? [['CREATE TABLE Foo ( ... );', 'skipped, but expected to exist'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'generated as usual']]
      : [['CREATE TABLE Foo ( ... );', 'generated'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'generated']],
    say: (on) => on
      ? ['<code>Foo</code> is skipped from generated DDL scripts. In contrast to <code>@cds.persistence.skip</code> a database table or view is expected to exist…', '…so SQL views on top are generated: <code>Bar</code> as usual.']
      : ['Without the annotation, <code>Foo</code> becomes a table…', '…and <code>Bar</code> a view on top of it.'],
  },
  table: {
    cds: (on) => `entity Foo { key ID : Integer; tag : String; foo : Timestamp; }\nentity Bar as select from Foo { ID, tag, true as bar : Boolean; };\n${on ? 'annotate Bar with @cds.persistence.table;' : '// no annotation'}`,
    ddl: (on) => on
      ? [['CREATE TABLE Foo ( ID INTEGER, tag NVARCHAR(255), foo TIMESTAMP );', 'generated'], ['CREATE TABLE Bar ( ID INTEGER, tag NVARCHAR(255), bar BOOLEAN );', 'added'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'skipped']]
      : [['CREATE TABLE Foo ( ID INTEGER, tag NVARCHAR(255), foo TIMESTAMP );', 'generated'], ['CREATE VIEW Bar AS SELECT ... FROM Foo;', 'generated']],
    say: (on) => on
      ? ['<code>Foo</code> becomes a table as usual.', 'For the view entity <code>Bar</code>, a table with the effective signature of the view definition is created instead of an SQL view.']
      : ['<code>Foo</code> becomes a table…', '…and <code>Bar</code> an SQL view.'],
  },
};

export function mountAnnotations(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#an-pick');
  const onBox = stage.querySelector('#an-on');
  const onLabel = stage.querySelector('#an-on-label');
  const valField = stage.querySelector('#an-val-field');
  const valLabel = stage.querySelector('#an-val-l');
  const valInput = stage.querySelector('#an-val');
  const valHint = stage.querySelector('#an-val-hint');
  const varField = stage.querySelector('#an-var-field');
  const varSeg = stage.querySelector('#an-var');
  let panel, player, steps, sc;

  const DEFAULTS = { mandatory: '', readonly: '11', range: '5', format: 'bear', oninsert: '2020-01-01T00:00:00Z' };
  const LABELS = { mandatory: 'title in the request', readonly: 'stock in the request', range: 'bar in the request', format: 'bar in the request', oninsert: 'Timestamp sent by the client' };
  const VARIANTS = { range: Object.keys(RANGES), persist: ['skip', 'exists', 'table'] };
  const ANNO = { mandatory: '@mandatory', readonly: '@readonly', range: '@assert.range', format: '@assert.format', oninsert: '@cds.on.insert', persist: '@cds.persistence' };

  // ---------- scenario definitions: model, request, steps
  function scenario(id, on, v, variant) {
    const now = new Date(); now.setMilliseconds(0);
    const nowIso = now.toISOString();
    if (id === 'mandatory' || id === 'readonly') {
      const isM = id === 'mandatory';
      const model = isM
        ? `service Sue {\n  entity Books {\n    key ID : UUID;\n    title  : String${on ? ' @mandatory' : ''};\n  }\n}`
        : `service Sue {\n  entity Books {\n    key ID : UUID;\n    title  : String;\n    stock  : Integer${on ? ' @readonly' : ''};\n  }\n}`;
      const payload = isM ? [['title', JSON.stringify(v)]] : [['title', '"Wuthering Heights"'], ['stock', v]];
      const req = `POST /Books\n{ ${payload.map(([k, x]) => `"${k}": ${x}`).join(', ')} }`;
      const meta = on ? `<Annotations Target="Sue.Books/${isM ? 'title' : 'stock'}">\n  <Annotation Term="Common.FieldControl" EnumMember="Common.FieldControlType/${isM ? 'Mandatory' : 'ReadOnly'}"/>\n</Annotations>` : '<!-- no FieldControl annotation -->';
      const fail = isM && on && v === '';
      const cols = isM ? ['ID', 'title'] : ['ID', 'title', 'stock'];
      const row = fail ? null : isM ? { ID: '<UUID>', title: v } : { ID: '<UUID>', title: 'Wuthering Heights', stock: on ? null : v };
      const el = isM ? 'title' : 'stock';
      const S = [
        { code: ['model', [isM ? 4 : 5]], caption: on
          ? (isM ? 'Elements marked with <code>@mandatory</code> are checked for missing and empty input and respective requests are rejected.' : 'Elements annotated with <code>@readonly</code> are protected against write operations.')
          : `Without <code>${ANNO[id]}</code>, <code>${el}</code> is a plain element.`, set: { anno: on ? ANNO[id] : '' } },
        { code: ['req', [1, 2]], caption: `A client sends <code>POST /Books</code> with ${isM ? (v === '' ? 'an empty <code>title</code>' : `<code>title</code> set to ${code(JSON.stringify(v))}`) : `<code>stock: ${esc(v)}</code>`}.`, set: { payload }, fly: ['req', 'payload'] },
        isM
          ? { code: ['model', [4]], caption: on ? (fail ? 'The input is empty, so the request is rejected and the transaction rolled back.' : 'The input is neither missing nor empty, so the check passes.') : 'No check runs for <code>title</code>.',
            set: { check: on ? 'missing or empty input?' : 'no check', verdict: on ? (fail ? 'err' : 'ok') : 'none', verdictText: on ? (fail ? 'Request rejected' : 'Passed') : 'Accepted' } }
          : { code: ['model', [5]], caption: on ? 'If a CREATE or UPDATE operation specifies values for such fields, these values are <strong>silently ignored</strong>: no error, <code>stock</code> is dropped.' : 'Without the annotation, the value for <code>stock</code> is accepted.',
            set: { check: on ? 'protected against writes' : 'no check', verdict: on ? 'ignored' : 'none', verdictText: on ? 'stock ignored' : 'Accepted', struck: on ? ['stock'] : [] } },
        { code: ['req', [2]], caption: row ? (isM ? 'The row is written.' : `The row is written${on ? ' without a value for <code>stock</code>' : ` with <code>stock = ${esc(v)}</code>`}.`) : 'Nothing is written to the database.',
          set: { row, cols, rowActive: isM ? ['title'] : ['stock'] }, fly: ['runtime', row ? 'row' : null] },
        { code: ['meta', on ? [2] : [1]], caption: on
          ? `Static <code>${ANNO[id]}</code> annotations also add <code>Common.FieldControl</code> with <code>${isM ? 'Mandatory' : 'ReadOnly'}</code> to the EDMX, so OData and Fiori clients ${isM ? 'enforce a valid entry, avoiding unnecessary request roundtrips' : 'show the field as read-only'}.`
          : 'No <code>Common.FieldControl</code> annotation is added to the EDMX.', set: { meta: on ? `FieldControlType/${isM ? 'Mandatory' : 'ReadOnly'}` : 'none' } },
      ];
      return { mode: 'flow', files: [
        { id: 'model', label: 'srv/sue.cds', lang: 'cds', code: model },
        { id: 'req', label: 'request', lang: 'http', code: req },
        { id: 'meta', label: '$metadata', lang: 'text', code: meta },
      ], reqLabel: 'POST /Books', steps: S };
    }
    if (id === 'range' || id === 'format') {
      const isR = id === 'range';
      const anno = isR ? `@assert.range: ${variant}` : "@assert.format: '[a-z]ear'";
      const model = isR ? `entity Foo {\n  bar : Integer${on ? '  ' + anno : ''};\n}` : `entity Foo {\n  bar : String${on ? ' ' + anno : ''};\n}`;
      const lit = isR ? v : JSON.stringify(v);
      const req = `POST /Foo\n{ "bar": ${lit} }`;
      let ok = true, why = '';
      if (isR) { const r = RANGES[variant]; ok = inRange(Number(v), r); why = `${esc(variant)} reads as ${esc(r.read)}`; }
      else { ok = new RegExp('[a-z]ear').test(v); why = "the input has to match the regular expression <code>[a-z]ear</code>"; }
      const fail = on && !ok;
      const S = [
        { code: ['model', [2]], caption: on
          ? (isR ? 'Allows you to specify <code>[ min, max ]</code> ranges for elements with ordinal types, that is, numeric or date/time types. By default the intervals are closed; values in parentheses are excluded.' : 'Allows you to specify a regular expression string (ECMA 262 in CAP Node.js, java.util.regex.Pattern in CAP Java) that all string input must match.')
          : `Without <code>${isR ? '@assert.range' : '@assert.format'}</code>, any ${isR ? 'Integer' : 'String'} is accepted.`, set: { anno: on ? anno : '' } },
        { code: ['req', [1, 2]], caption: `A client sends <code>POST /Foo</code> with <code>bar: ${esc(lit)}</code>.`, set: { payload: [['bar', lit]] }, fly: ['req', 'payload'] },
        { code: ['model', [2]], caption: on ? `${why}. ${ok ? 'The input passes.' : 'The input fails, so the request is rejected and the transaction rolled back.'}` : 'No check runs.',
          set: { check: on ? (isR ? RANGES[variant].read : "matches '[a-z]ear'?") : 'no check', verdict: on ? (ok ? 'ok' : 'err') : 'none', verdictText: on ? (ok ? 'Passed' : 'Request rejected') : 'Accepted' } },
        { code: ['req', [2]], caption: fail ? 'Nothing is written to the database.' : 'The row is written.', set: { row: fail ? null : { bar: isR ? v : v }, cols: ['bar'], rowActive: ['bar'] }, fly: ['runtime', fail ? null : 'row'] },
      ];
      return { mode: 'flow', files: [
        { id: 'model', label: 'db/schema.cds', lang: 'cds', code: model },
        { id: 'req', label: 'request', lang: 'http', code: req },
      ], reqLabel: 'POST /Foo', steps: S };
    }
    if (id === 'oninsert') {
      const model = `entity Foo { //...\n  managed   : Timestamp${on ? ' @cds.on.insert: $now' : ''};\n  defaulted : Timestamp default $now;\n}`;
      const req = `POST /Foo\n{ "managed": "${v}", "defaulted": "${v}" }`;
      const S = [
        { code: ['model', [2, 3]], caption: on
          ? 'Use <code>@cds.on.insert</code> to signify elements to be auto-filled by the generic handlers upon insert. Note the difference to <code>defaulted</code>, which has a default.'
          : 'Without the annotation, <code>managed</code> is a plain Timestamp; <code>defaulted</code> has a default.', set: { anno: on ? '@cds.on.insert: $now' : '' } },
        { code: ['req', [1, 2]], caption: 'A client sends a CREATE request with values for both elements.', set: { payload: [['managed', `"${v}"`], ['defaulted', `"${v}"`]] }, fly: ['req', 'payload'] },
        { code: ['model', [2]], caption: on ? 'Data cannot be filled in from external clients: payloads are cleansed. The value for <code>managed</code> is ignored.' : 'Nothing is cleansed.',
          set: { check: on ? 'payload cleansed' : 'no check', verdict: on ? 'ignored' : 'none', verdictText: on ? 'managed ignored' : 'Accepted', struck: on ? ['managed'] : [] } },
        { code: ['model', on ? [2] : [3]], caption: on ? `<code>$now</code> fills <code>managed</code> with the current server time (in UTC); the provided value for <code>defaulted</code> is written to the database.` : 'Both provided values are written to the database.',
          set: { row: { managed: on ? nowIso : v, defaulted: v }, cols: ['managed', 'defaulted'], rowActive: on ? ['managed', 'defaulted'] : ['managed', 'defaulted'] }, fly: ['runtime', 'row'] },
      ];
      return { mode: 'flow', files: [
        { id: 'model', label: 'db/schema.cds', lang: 'cds', code: model },
        { id: 'req', label: 'request', lang: 'http', code: req },
      ], reqLabel: 'POST /Foo', steps: S };
    }
    // persistence
    const P = PERSIST[variant];
    const ddl = P.ddl(on);
    const say = P.say(on);
    const S = [
      { code: ['model', [1]], caption: variant === 'table' ? '<code>Foo</code> is an entity with three elements.' : '<code>Foo</code> is an entity…', set: {} },
      { code: ['model', [2]], caption: '…and <code>Bar</code> a view entity on top of it.', set: {} },
      { code: ['model', [3]], caption: on ? `The annotation <code>@cds.persistence.${variant}</code> is added with <code>annotate</code>.` : 'No persistence annotation is added.', set: { anno: on ? `@cds.persistence.${variant}` : '' } },
      { code: ['ddl', [1]], caption: say[0], set: { ddl: 1 } },
      { code: ['ddl', ddl.slice(1).map((_, k) => k + 2)], caption: say[1], set: { ddl: ddl.length } },
    ];
    return { mode: 'ddl', ddl, files: [
      { id: 'model', label: 'CDS source', lang: 'cds', code: P.cds(on) },
      { id: 'ddl', label: 'generated DDL', lang: 'sql', code: ddl.map(([t, s]) => `${t} -- ${s}`).join('\n') },
    ], steps: S };
  }

  // ---------- drawing
  function build() {
    const body = visual.querySelector('.an-body');
    if (sc.mode === 'ddl') {
      body.innerHTML = `
        <div class="card an-runtime"><div class="card-title"><code>cds compile --to sql</code><span class="an-anno"></span></div>
          <ol class="an-ddl">${sc.ddl.map(([t, s], k) => `<li data-k="${k}" data-s="${s.split(',')[0].split(' ')[0]}"><code>${esc(t)}</code><span class="an-status">${esc(s)}</span></li>`).join('')}</ol>
        </div>`;
      return;
    }
    body.innerHTML = `
      <div class="an-flow">
        <div class="ghost-card an-client">
          <div class="an-label">Client</div>
          <span class="chip an-req">${esc(sc.reqLabel)}</span>
          <div class="an-payload"></div>
        </div>
        <div class="card an-runtime">
          <div class="card-title"><code>Generic service provider</code><span class="an-anno"></span></div>
          <div class="an-check"></div>
          <div class="an-verdict"></div>
        </div>
      </div>
      <div class="an-out">
        <div class="an-db"><div class="an-label">Database row</div><div class="an-table"></div></div>
        ${sc.files.some((f) => f.id === 'meta') ? '<div class="an-meta"><div class="an-label">$metadata</div><div class="chip an-meta-chip"></div></div>' : ''}
      </div>`;
  }

  function replay(i) {
    const s = { anno: '', payload: null, struck: [], check: '', verdict: null, verdictText: '', row: undefined, cols: [], rowActive: [], meta: null, ddl: 0 };
    for (let j = 0; j <= i; j++) Object.assign(s, steps[j].set);
    return s;
  }

  function draw(i, active = true) {
    const s = replay(i);
    const cur = steps[i].set;
    const a = visual.querySelector('.an-anno');
    a.textContent = s.anno;
    a.classList.toggle('is-active', active && 'anno' in cur && !!s.anno);
    if (sc.mode === 'ddl') {
      visual.querySelectorAll('.an-ddl li').forEach((li, k) => {
        li.classList.toggle('is-pending', k >= s.ddl);
        li.classList.toggle('is-active', active && 'ddl' in cur && k < s.ddl && (cur.ddl === 1 ? k === 0 : k >= 1));
      });
      return;
    }
    visual.querySelector('.an-req').classList.toggle('is-active', active && !!cur.payload);
    visual.querySelector('.an-payload').innerHTML = s.payload
      ? `<span class="chip${active && cur.payload ? ' is-active' : ''}">{ ${s.payload.map(([k, x]) => `<span class="${s.struck.includes(k) ? 'struck' : ''}">"${esc(k)}": ${esc(x)}</span>`).join(', ')} }</span>`
      : '<span class="an-idle">No request yet</span>';
    visual.querySelector('.an-check').innerHTML = s.check ? `<span class="chip${active && 'check' in cur ? ' is-active' : ''}">${esc(s.check)}</span>` : '<span class="an-idle">Waiting for a request</span>';
    visual.querySelector('.an-verdict').innerHTML = s.verdict
      ? `<span class="outcome ${s.verdict === 'err' ? 'err' : s.verdict === 'ok' ? 'ok' : ''}">${esc(s.verdictText)}</span>` : '';
    const t = visual.querySelector('.an-table');
    if (s.row === undefined) t.innerHTML = '<span class="an-idle">Nothing written yet</span>';
    else if (s.row === null) t.innerHTML = '<span class="an-idle an-none">No row written</span>';
    else {
      t.innerHTML = `<table><thead><tr>${s.cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody><tr>${s.cols.map((c) => {
        const val = s.row[c];
        return `<td class="${active && 'row' in cur && s.rowActive.includes(c) ? 'is-active' : ''}">${val === null || val === undefined ? '<em>null</em>' : esc(val)}</td>`;
      }).join('')}</tr></tbody></table>`;
    }
    const m = visual.querySelector('.an-meta-chip');
    if (m) {
      m.textContent = s.meta === null ? 'not looked at yet' : s.meta === 'none' ? 'no FieldControl' : `Common.FieldControl: ${s.meta}`;
      m.classList.toggle('is-active', active && 'meta' in cur && s.meta !== 'none');
      m.classList.toggle('is-dim', s.meta === null || s.meta === 'none');
    }
  }

  const spot = (k) => ({
    req: visual.querySelector('.an-req'),
    payload: visual.querySelector('.an-payload'),
    runtime: visual.querySelector('.an-runtime .card-title'),
    row: visual.querySelector('.an-table'),
  }[k]);

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    panel.show(st.code[0], st.code[1]);
    if (animate && direction === 1 && i > 0 && st.fly && st.fly[1]) {
      draw(i - 1, false);
      const from = spot(st.fly[0]), to = spot(st.fly[1]);
      const label = st.fly[0] === 'req' ? sc.reqLabel : st.fly[0] === 'runtime' ? 'INSERT' : '';
      await travel(layer, from, to, esc(label), { duration: 640 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) {
      visual.querySelectorAll('.an-ddl li.is-active, .an-table td.is-active').forEach((el) => appear(el, { from: 'translateY(-6px)' }));
      pulse(visual.querySelector('.an-verdict .outcome'));
    }
  }

  function current() {
    const id = seg.querySelector('[aria-pressed="true"]').dataset.a;
    const variant = varSeg.querySelector('[aria-pressed="true"]')?.dataset.v;
    return { id, variant };
  }

  function configureControls(id) {
    onLabel.textContent = id === 'persist' ? 'annotation applied' : `${ANNO[id]} applied`;
    if (id in DEFAULTS) {
      valField.hidden = false;
      valLabel.textContent = LABELS[id];
      valInput.value = DEFAULTS[id];
      valInput.inputMode = id === 'range' || id === 'readonly' ? 'numeric' : 'text';
      valInput.setAttribute('aria-invalid', 'false');
      valHint.textContent = id === 'mandatory' ? 'Leave it empty to see the check fail.' : '';
    } else valField.hidden = true;
    if (VARIANTS[id]) {
      varField.hidden = false;
      varSeg.innerHTML = VARIANTS[id].map((x, k) => `<button type="button" data-v="${x}" aria-pressed="${k === 0}">${id === 'persist' ? '.' + x : esc(x)}</button>`).join('');
    } else { varField.hidden = true; varSeg.innerHTML = ''; }
  }

  function valid(id, v) {
    if (id === 'range' || id === 'readonly') return /^-?\d{1,7}$/.test(v) ? '' : 'Enter a whole number.';
    if (id === 'oninsert') return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? '' : 'Use the form 2020-01-01T00:00:00Z.';
    if (v.length > 40) return 'Up to 40 characters.';
    return '';
  }

  function setup() {
    const { id, variant } = current();
    sc = scenario(id, onBox.checked, valInput.value, variant);
    steps = sc.steps;
    build();
    if (panel) stage.querySelector('#an-code').innerHTML = '';
    panel = codePanel(stage.querySelector('#an-code'), sc.files, { label: 'Model and effect' });
    if (!player) player = new Player(stage, { steps, render, name: 'Annotation effect', hold: 1700 });
    else player.setSteps(steps);
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    configureControls(b.dataset.a);
    setup();
  });
  varSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    varSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  });
  onBox.addEventListener('change', setup);
  let timer;
  valInput.addEventListener('input', () => {
    const { id } = current();
    const err = valid(id, valInput.value);
    valInput.setAttribute('aria-invalid', String(!!err));
    valHint.textContent = err || (id === 'mandatory' ? 'Leave it empty to see the check fail.' : '');
    clearTimeout(timer);
    if (!err) timer = setTimeout(setup, 350);
  });
  configureControls(current().id);
  setup();
}
