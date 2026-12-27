// Scene: one built-in type, followed from CDL to CSN, SQL and OData.
// All mappings are copied from capire: cds/types (remarks, ANSI SQL),
// guides/databases/cdl-to-ddl#types-native-types (per database) and guides/protocols/odata#type-mapping.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, pulse } from '../motion.js';

const DBS = [['hana', 'SAP HANA'], ['sqlite', 'SQLite'], ['h2', 'H2'], ['pg', 'PostgreSQL']];
const same = (t) => ({ hana: t, sqlite: t, h2: t, pg: t });

export const TYPES = {
  UUID: { remark: 'RFC 4122-compliant UUIDs', ansi: 'NVARCHAR(36)', db: same('NVARCHAR(36)'), v4: 'Edm.Guid', v4note: 'Mapping can be changed with, for example, @odata.Type=\'Edm.String\'.' },
  Boolean: { remark: 'Values: true, false, null, 0, 1', ansi: 'BOOLEAN', db: same('BOOLEAN'), v4: 'Edm.Boolean' },
  Integer: { remark: 'Same as Int32 by default', ansi: 'INTEGER', db: same('INTEGER'), v4: 'Edm.Int32' },
  Int16: { remark: 'Signed 16-bit integer, range [ -2^15 ... +2^15 )', ansi: 'SMALLINT', db: same('SMALLINT'), v4: 'Edm.Int16' },
  Int32: { remark: 'Signed 32-bit integer, range [ -2^31 ... +2^31 )', ansi: 'INTEGER', db: same('INTEGER'), v4: 'Edm.Int32' },
  Int64: { remark: 'Signed 64-bit integer, range [ -2^63 ... +2^63 )', ansi: 'BIGINT', db: same('BIGINT'), v4: 'Edm.Int64' },
  UInt8: { remark: 'Unsigned 8-bit integer, range [ 0 ... 255 ]', ansi: 'TINYINT', db: { hana: 'TINYINT', sqlite: 'TINYINT', h2: 'SMALLINT', pg: 'SMALLINT' }, v4: 'Edm.Byte' },
  Decimal: { remark: 'Decimal with precision p and scale s', ansi: 'DECIMAL', params: 'ps', v4: 'Edm.Decimal',
    db: { hana: 'DECIMAL', sqlite: 'REAL_DECIMAL', h2: 'DECFLOAT', pg: 'DECIMAL' },
    dbP: (p, s) => ({ hana: `DECIMAL(${p},${s})`, sqlite: `REAL_DECIMAL(${p},${s})`, h2: `DECIMAL(${p},${s})`, pg: `DECIMAL(${p},${s})` }) },
  Double: { remark: 'Floating point with binary mantissa', ansi: 'DOUBLE', db: { hana: 'DOUBLE', sqlite: 'DOUBLE', h2: 'DOUBLE', pg: 'FLOAT8' }, v4: 'Edm.Double' },
  Date: { remark: 'for example, 2022-12-31', ansi: 'DATE', db: { hana: 'DATE', sqlite: 'DATE_TEXT', h2: 'DATE', pg: 'DATE' }, v4: 'Edm.Date', v2: 'Edm.DateTime with sap:display-format="Date"' },
  Time: { remark: 'for example, 23:59:59', ansi: 'TIME', db: { hana: 'TIME', sqlite: 'TIME_TEXT', h2: 'TIME', pg: 'TIME' }, v4: 'Edm.TimeOfDay', v2: 'Edm.Time' },
  DateTime: { remark: 'sec precision', ansi: 'TIMESTAMP', db: { hana: 'SECONDDATE', sqlite: 'DATETIME_TEXT', h2: 'TIMESTAMP(0)', pg: 'TIMESTAMP' }, v4: 'Edm.DateTimeOffset' },
  Timestamp: { remark: 'µs precision, with up to 7 fractional digits', ansi: 'TIMESTAMP', db: { hana: 'TIMESTAMP', sqlite: 'TIMESTAMP_TEXT', h2: 'TIMESTAMP(7)', pg: 'TIMESTAMP' }, v4: 'Edm.DateTimeOffset with Precision="7"' },
  String: { remark: 'Default length: 255; on HANA: 5000', ansi: 'NVARCHAR', params: 'len', v4: 'Edm.String',
    db: { hana: 'NVARCHAR(5e3)', sqlite: 'NVARCHAR(255)', h2: 'NVARCHAR(255)', pg: 'NVARCHAR(255)' },
    dbP: (n) => same(`NVARCHAR(${n})`) },
  Binary: { remark: 'Default length: 255; on HANA: 5000', ansi: 'VARBINARY', params: 'len', v4: 'Edm.Binary',
    db: { hana: 'VARBINARY(5e3)', sqlite: 'BINARY_BLOB(5e3)', h2: 'VARBINARY(5e3)', pg: 'BYTEA' },
    dbP: (n) => ({ hana: `VARBINARY(${n})`, sqlite: `BINARY_BLOB(${n})`, h2: `VARBINARY(${n})`, pg: 'BYTEA' }) },
  Vector: { remark: 'for Vector Embeddings', ansi: '(DB-specific)', params: 'dim', v4: 'not supported', v4note: 'Type cds.Vector must not appear in an OData service.',
    db: { hana: 'REAL_VECTOR', sqlite: null, h2: null, pg: null } },
  LargeBinary: { remark: 'Unlimited binary data, usually streamed at runtime', ansi: 'BLOB', db: { hana: 'BLOB', sqlite: 'BLOB', h2: 'BIN. LARGE OBJ.', pg: 'BYTEA' }, v4: 'Edm.Binary' },
  LargeString: { remark: 'Unlimited textual data, usually streamed at runtime', ansi: 'NCLOB', db: { hana: 'NCLOB', sqlite: 'NCLOB', h2: 'NCLOB', pg: 'TEXT' }, v4: 'Edm.String' },
  Map: { remark: 'Mapped to NCLOB for HANA.', ansi: 'JSON type', db: { hana: 'NCLOB', sqlite: 'JSON_TEXT', h2: 'JSON', pg: 'JSONB' }, v4: 'represented as an empty, open complex type', v2: 'not supported' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mountBuiltinTypes(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const sel = stage.querySelector('#bt-type');
  const paramsHost = stage.querySelector('#bt-params');
  const dbSeg = stage.querySelector('#bt-db');
  let code, player, steps, c;

  function renderParams(name) {
    const t = TYPES[name];
    const num = (id, label, val, min, max) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="bt-num" type="text" inputmode="numeric" value="${val}" data-min="${min}" data-max="${max}" spellcheck="false" autocomplete="off"><div class="hint"></div></div>`;
    const omit = `<label class="toggle bt-omit"><input type="checkbox" id="bt-omit"><span class="box"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 6.5l2.2 2.2 4.8-5"/></svg></span>omit</label>`;
    if (t.params === 'len') paramsHost.innerHTML = num('bt-len', 'Length', 111, 1, 5000) + `<div class="field"><span class="legend">Default length</span>${omit}<div class="hint"></div></div>`;
    else if (t.params === 'ps') paramsHost.innerHTML = num('bt-p', 'Precision', 10, 1, 38) + num('bt-s', 'Scale', 3, 0, 38) + `<div class="field"><span class="legend">No precision</span>${omit}<div class="hint"></div></div>`;
    else if (t.params === 'dim') paramsHost.innerHTML = num('bt-dim', 'Dimension', 1536, 1, 65000);
    else paramsHost.innerHTML = '';
    paramsHost.querySelectorAll('input').forEach((i) => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', onParam));
  }

  function readCfg() {
    const name = sel.value;
    const t = TYPES[name];
    const v = (id) => Number(paramsHost.querySelector('#' + id)?.value);
    const omit = !!paramsHost.querySelector('#bt-omit')?.checked;
    const db = dbSeg.querySelector('[aria-pressed="true"]').dataset.db;
    let cdl = name, csn = `type:"cds.${name}"`, dbMap = t.db, ansi = t.ansi;
    if (t.params === 'len' && !omit) { const n = v('bt-len'); cdl = `${name}(${n})`; csn += `, length:${n}`; dbMap = t.dbP(n); }
    if (t.params === 'ps' && !omit) { const p = v('bt-p'), s = v('bt-s'); cdl = `${name}(${p},${s})`; csn += `, precision:${p}, scale:${s}`; dbMap = t.dbP(p, s); }
    if (t.params === 'dim') { cdl = `${name}(${v('bt-dim')})`; csn += ', …'; }
    return { name, t, cdl, csn, dbMap, ansi, db, omit };
  }

  function edmx(cc) {
    const t = cc.t;
    if (t.v4 === 'not supported') return '<!-- cds.Vector must not appear in an OData service -->';
    if (cc.name === 'Map') return '<!-- represented as an empty, open complex type -->';
    const prec = cc.name === 'Timestamp' ? ' Precision="7"' : '';
    return `<Property Name="bar" Type="${t.v4.split(' ')[0]}"${prec}/>`;
  }

  function build(cc) {
    const t = cc.t;
    visual.querySelector('.bt-body').innerHTML = `
      <div class="bt-grid">
        <div class="card bt-card" data-st="cdl"><div class="card-title"><code>CDL</code><span>db/schema.cds</span></div>
          <span class="chip bt-chip">bar : ${esc(cc.cdl)};</span>
          <p class="bt-remark">${esc(t.remark)}</p></div>
        <div class="card bt-card" data-st="csn"><div class="card-title"><code>CSN</code><span>fully qualified</span></div>
          <span class="chip bt-chip">'bar': {${esc(cc.csn)}}</span></div>
        <div class="card bt-card" data-st="sql"><div class="card-title"><code>SQL</code><span>column type</span></div>
          <ul class="bt-rows">
            <li data-row="ansi"><span>ANSI SQL</span><code>${esc(cc.ansi)}</code></li>
            ${DBS.map(([k, l]) => `<li data-row="${k}"><span>${l}</span><code>${cc.dbMap[k] ? esc(cc.dbMap[k]) : '<em>not listed</em>'}</code></li>`).join('')}
          </ul></div>
        <div class="card bt-card" data-st="odata"><div class="card-title"><code>OData</code><span>EDM type</span></div>
          <ul class="bt-rows">
            <li data-row="v4"><span>OData V4</span><code>${esc(t.v4)}</code></li>
            <li data-row="v2"><span>OData V2</span><code>${t.v2 ? esc(t.v2) : '<em>as in V4</em>'}</code></li>
          </ul></div>
      </div>`;
  }

  function buildSteps(cc) {
    const t = cc.t;
    const dbName = DBS.find(([k]) => k === cc.db)[1];
    const S = [];
    let cap = `The element <code>bar</code> is declared with the built-in type <code>${esc(cc.cdl)}</code>. capire's remark: ${esc(t.remark)}.`;
    if (t.params === 'len' && cc.omit) cap += ' The length is omitted, so the default length is used, configurable through <code>cds.cdsc.default' + (cc.name === 'String' ? 'String' : 'Binary') + 'Length</code>.';
    if (cc.name === 'Vector') cap = `<code>${esc(cc.cdl)}</code> stores vector embeddings. It requires SAP HANA Cloud QRC 1/2024, or later, <code>@sap/cds</code> v9.9+, and CAP Java v4.9+ to use with H2 or SQLite.`;
    S.push({ st: 'cdl', code: ['cds', [2]], caption: cap });
    S.push({ st: 'csn', code: ['csn', [3]], caption: cc.name === 'Vector'
      ? 'In CSN, built-in types are specified with their fully qualified names: <code>cds.Vector</code>. capire doesn\'t say which CSN property holds the dimension, so it\'s left out here.'
      : `In CDS sources you can refer to built-in types without prefix; in CSN they always have their fully qualified names: <code>{${esc(cc.csn)}}</code>.` });
    S.push({ st: 'sql', rows: ['ansi'], code: ['sql', [2]], caption: `Deployed to a relational database, the most common mapping to ANSI SQL is <code>${esc(cc.ansi)}</code>. Concrete mappings to specific databases may differ.` });
    const dbt = cc.dbMap[cc.db];
    S.push({ st: 'sql', rows: [cc.db], code: ['sql', [2]], caption: dbt
      ? `For ${dbName}, the target database dialect maps it to <code>${esc(dbt)}</code>.${cc.name === 'String' && cc.omit ? ' Default length: 255; on HANA: 5000.' : ''}`
      : `capire's table lists no type for ${dbName}; it lists <code>REAL_VECTOR</code> for SAP HANA only.` });
    S.push({ st: 'odata', rows: ['v4'], code: ['edmx', [2]], caption: t.v4 === 'not supported'
      ? 'OData V4: not supported. Type <code>cds.Vector</code> must not appear in an OData service.'
      : `In OData V4 it maps to <code>${esc(t.v4)}</code>.${t.v4note ? ' ' + esc(t.v4note) : ''}` });
    S.push({ st: 'odata', rows: ['v2'], code: ['edmx', [2]], caption: t.v2
      ? `OData V2 differs: <code>${esc(t.v2)}</code>.`
      : 'OData V2 has no difference listed for this type.' });
    return S;
  }

  function files(cc) {
    const dbt = cc.dbMap[cc.db] || '/* not listed */';
    return [
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: `entity Foo {\n  bar : ${cc.cdl};\n}` },
      { id: 'csn', label: 'csn', lang: 'js', code: `({definitions:{\n  'Foo': {kind:"entity", elements:{\n    'bar': {${cc.csn}}\n  }}\n}})` },
      { id: 'sql', label: `${DBS.find(([k]) => k === cc.db)[1]}.sql`, lang: 'sql', code: `CREATE TABLE Foo (\n  bar ${dbt}\n);`, caption: 'Types as in capire\'s table of database-specific mappings.' },
      { id: 'edmx', label: '$metadata', lang: 'text', code: `<EntityType Name="Foo">\n  ${edmx(cc)}\n</EntityType>`, caption: 'Only the type is shown; the generated EDMX adds more, such as keys and facets.' },
    ];
  }

  function draw(i, active = true) {
    const order = ['cdl', 'csn', 'sql', 'odata'];
    const reached = order.indexOf(steps[i].st);
    visual.querySelectorAll('.bt-card').forEach((cEl) => {
      const k = order.indexOf(cEl.dataset.st);
      cEl.classList.toggle('is-pending', k > reached);
      cEl.classList.toggle('is-current', active && k === reached);
    });
    visual.querySelectorAll('.bt-card .chip').forEach((ch) => ch.classList.toggle('is-active', active && !steps[i].rows && ch.closest('.bt-card').dataset.st === steps[i].st));
    const shownRows = new Set(); steps.slice(0, i + 1).forEach((s) => (s.rows || []).forEach((r) => shownRows.add(r)));
    visual.querySelectorAll('.bt-rows li').forEach((li) => {
      li.classList.toggle('is-active', active && (steps[i].rows || []).includes(li.dataset.row));
      li.classList.toggle('is-db', li.dataset.row === c.db);
      li.classList.toggle('is-seen', shownRows.has(li.dataset.row));
    });
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    code.show(st.code[0], st.code[1]);
    if (animate && direction === 1 && i > 0) {
      draw(i - 1, false);
      const prev = steps[i - 1];
      const fromSel = prev.rows ? `.bt-rows li[data-row="${prev.rows[0]}"] code` : `.bt-card[data-st="${prev.st}"] .chip`;
      const toSel = st.rows ? `.bt-rows li[data-row="${st.rows[0]}"] code` : `.bt-card[data-st="${st.st}"] .chip`;
      const from = visual.querySelector(fromSel), to = visual.querySelector(toSel);
      await travel(layer, from, to, esc((from?.textContent || '').slice(0, 40)), { duration: 640 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) pulse(visual.querySelector('.bt-rows li.is-active, .bt-card .chip.is-active'));
  }

  function setup() {
    c = readCfg();
    build(c);
    steps = buildSteps(c);
    const f = files(c);
    if (code) stage.querySelector('#bt-code').innerHTML = '';
    code = codePanel(stage.querySelector('#bt-code'), f, { label: 'Model, CSN, SQL and metadata' });
    if (!player) player = new Player(stage, { steps, render, name: 'Type mapping', hold: 1600 });
    else player.setSteps(steps);
  }

  let timer;
  function onParam(e) {
    const inp = e.target;
    if (inp.type !== 'checkbox') {
      const n = Number(inp.value), ok = /^\d+$/.test(inp.value) && n >= Number(inp.dataset.min) && n <= Number(inp.dataset.max);
      inp.setAttribute('aria-invalid', String(!ok));
      inp.parentElement.querySelector('.hint').textContent = ok ? '' : `${inp.dataset.min} to ${inp.dataset.max}`;
      clearTimeout(timer);
      if (ok) timer = setTimeout(setup, 300);
      return;
    }
    paramsHost.querySelectorAll('.bt-num').forEach((n) => { n.disabled = inp.checked; });
    setup();
  }
  sel.addEventListener('change', () => { renderParams(sel.value); setup(); });
  dbSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-db]');
    if (!b) return;
    dbSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  });
  renderParams(sel.value);
  setup();
}
