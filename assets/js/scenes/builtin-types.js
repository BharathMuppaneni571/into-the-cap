// Scene: one built-in type travels from your model through the cds compiler (CSN, EDMX,
// SQL DDL) into a database table column, for the database you pick.
// All mappings are copied from capire: cds/types (remarks, ANSI SQL),
// guides/databases/cdl-to-ddl#types-native-types (per database) and guides/protocols/odata#type-mapping.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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

function edmx(cc) {
  const t = cc.t;
  if (t.v4 === 'not supported') return '<!-- cds.Vector must not appear in an OData service -->';
  if (cc.name === 'Map') return '<!-- represented as an empty, open complex type -->';
  const prec = cc.name === 'Timestamp' ? ' Precision="7"' : '';
  return `<Property Name="bar" Type="${t.v4.split(' ')[0]}"${prec}/>`;
}

function files(cc) {
  const dbt = cc.dbMap[cc.db] || '/* not listed */';
  return [
    { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: `entity Foo {\n  bar : ${cc.cdl};\n}` },
    { id: 'csn', label: 'csn', lang: 'js', code: `({definitions:{\n  'Foo': {kind:"entity", elements:{\n    'bar': {${cc.csn}}\n  }}\n}})` },
    { id: 'edmx', label: '$metadata', lang: 'text', code: `<EntityType Name="Foo">\n  ${edmx(cc)}\n</EntityType>`, caption: 'Only the type is shown; the generated EDMX adds more, such as keys and facets.' },
    { id: 'sql', label: `${DBS.find(([k]) => k === cc.db)[1]}.sql`, lang: 'sql', code: `CREATE TABLE Foo (\n  bar ${dbt}\n);`, caption: 'Types as in capire\'s table of database-specific mappings.' },
  ];
}

function steps(cc) {
  const t = cc.t;
  const dbName = DBS.find(([k]) => k === cc.db)[1];
  const dbt = cc.dbMap[cc.db];
  const S = [];
  const empty = { db: { rows: [], empty: 'No table yet' } };
  const src = { title: 'db/schema.cds', meta: 'CDL', pill: 'schema.cds', lines: ['entity Foo {', `  bar : ${cc.cdl};`, '}'], em: [1] };
  const g = { app: { ...src, title: 'Sent', em: [] } };
  let cap = `The element <code>bar</code> is declared with the built-in type <code>${esc(cc.cdl)}</code>. capire's remark: ${esc(t.remark)}.`;
  if (t.params === 'len' && cc.omit) cap += ` The length is omitted, so the default length is used, configurable through <code>cds.cdsc.default${cc.name === 'String' ? 'String' : 'Binary'}Length</code>.`;
  if (cc.name === 'Vector') cap = `<code>${esc(cc.cdl)}</code> stores vector embeddings. It requires SAP HANA Cloud QRC 1/2024, or later, <code>@sap/cds</code> v9.9+, and CAP Java v4.9+ to use with H2 or SQLite.`;
  S.push({ at: 'app', token: src, tables: empty, file: 'cds', code: [2], cap });

  const csnTok = { title: 'CSN', meta: 'definitions', pill: 'CSN', lines: ["'Foo': {kind:\"entity\",", ' elements:{', `  'bar': {${cc.csn}}`, '}}'], em: [2], tree: true };
  S.push({ at: 'csn', token: csnTok, ghosts: g, notes: { csn: `cds.${cc.name}` }, tables: empty, file: 'csn', code: [3],
    cap: cc.name === 'Vector'
      ? 'In CSN, built-in types are specified with their fully qualified names: <code>cds.Vector</code>. capire doesn\'t say which CSN property holds the dimension, so it\'s left out here.'
      : `In CDS sources you can refer to built-in types without prefix; in CSN they always have their fully qualified names: <code>{${esc(cc.csn)}}</code>.` });
  const g2 = { ...g, csn: { title: 'CSN', lines: [`bar: cds.${cc.name}`] } };

  const v4 = t.v4 === 'not supported' ? 'not supported' : t.v4;
  const odLines = [['OData V4', v4], ['OData V2', t.v2 || 'as in V4']];
  S.push({ at: 'edmx', token: { title: '$metadata', meta: 'EDM type', pill: 'EDMX', lines: odLines, em: [0] }, ghosts: g2, notes: { edmx: 'OData V4' }, tables: empty, file: 'edmx', code: [2],
    cap: t.v4 === 'not supported'
      ? 'OData V4: not supported. Type <code>cds.Vector</code> must not appear in an OData service.'
      : `For OData clients, it maps to <code>${esc(t.v4)}</code> in OData V4.${t.v4note ? ' ' + esc(t.v4note) : ''}` });
  S.push({ at: 'edmx', token: { title: '$metadata', meta: 'EDM type', pill: 'EDMX', lines: odLines, em: [1] }, ghosts: g2, notes: { edmx: 'OData V2' }, tables: empty, file: 'edmx', code: [2],
    cap: t.v2 ? `OData V2 differs: <code>${esc(t.v2)}</code>.` : 'OData V2 has no difference listed for this type.' });
  const g3 = { ...g2, edmx: { title: '$metadata', lines: [t.v4 === 'not supported' ? 'not supported' : t.v4.split(' ')[0]] } };

  const sqlLines = [['ANSI SQL', cc.ansi], [dbName, dbt || 'not listed']];
  S.push({ at: 'sql', token: { title: 'SQL type', meta: 'column', pill: 'DDL', lines: sqlLines, em: [0] }, ghosts: g3, notes: { sql: 'ANSI SQL' }, tables: empty, file: 'sql', code: [],
    cap: `Deployed to a relational database, the most common mapping to ANSI SQL is <code>${esc(cc.ansi)}</code>. Concrete mappings to specific databases may differ.` });
  S.push({ at: 'sql', token: { title: 'SQL type', meta: 'column', pill: 'DDL', lines: sqlLines, em: [1] }, ghosts: g3, notes: { sql: dbName }, tables: empty, file: 'sql', code: [2],
    cap: dbt
      ? `For ${dbName}, the target database dialect maps it to <code>${esc(dbt)}</code>.${cc.name === 'String' && cc.omit ? ' Default length: 255; on HANA: 5000.' : ''}`
      : `capire's table lists no type for ${dbName}; it lists <code>REAL_VECTOR</code> for SAP HANA only.` });
  S.push({ at: 'db', token: { title: 'SQL DDL', meta: dbt ? 'runs' : 'nothing to run', pill: dbt ? 'CREATE TABLE' : 'DDL', lines: dbt ? ['CREATE TABLE Foo (', `  bar ${dbt}`, ');'] : ['no column type', `listed for ${dbName}`] },
    ghosts: { ...g3, sql: { title: 'SQL type', lines: [dbt || 'not listed'] } }, active: ['sql'],
    tables: dbt ? { db: { rows: [{ column: 'bar', type: dbt }], fresh: ['bar'] } } : empty, file: 'sql', code: [1, 2, 3],
    cap: dbt
      ? `On ${dbName}, table <code>Foo</code> gets a column <code>bar</code> of type <code>${esc(dbt)}</code>.`
      : `There's no listed column type for ${dbName}, so no table is drawn here.` });
  return S;
}

const ACTORS = (db) => [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.05, min: 190 },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.6, stations: [
    { id: 'csn', title: 'parse', code: 'to CSN' },
    { id: 'edmx', title: 'to edmx', code: 'for OData' },
    { id: 'sql', title: 'to sql', code: 'for the database' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: db, grow: 1.35, min: 240, inCaption: 'DDL in', outCaption: '',
    table: { name: 'Foo', key: 'column', columns: ['column', 'type'], rows: [] } },
];

export function mountBuiltinTypes(stage) {
  const host = stage.querySelector('#bt-flow');
  const sel = stage.querySelector('#bt-type');
  const paramsHost = stage.querySelector('#bt-params');
  const dbSeg = stage.querySelector('#bt-db');
  let flow, flowDb, code, player, S;

  function renderParams(name) {
    const t = TYPES[name];
    const num = (id, label, val, min, max) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="bt-num" type="text" inputmode="numeric" value="${val}" data-min="${min}" data-max="${max}" spellcheck="false" autocomplete="off"><div class="hint"></div></div>`;
    const omit = '<label class="toggle bt-omit"><input type="checkbox" id="bt-omit"><span class="box"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 6.5l2.2 2.2 4.8-5"/></svg></span>omit</label>';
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
    let cdl = name, csn = `type:"cds.${name}"`, dbMap = t.db;
    if (t.params === 'len' && !omit) { const n = v('bt-len'); cdl = `${name}(${n})`; csn += `, length:${n}`; dbMap = t.dbP(n); }
    if (t.params === 'ps' && !omit) { const p = v('bt-p'), s = v('bt-s'); cdl = `${name}(${p},${s})`; csn += `, precision:${p}, scale:${s}`; dbMap = t.dbP(p, s); }
    if (t.params === 'dim') { cdl = `${name}(${v('bt-dim')})`; csn += ', …'; }
    return { name, t, cdl, csn, dbMap, ansi: t.ansi, db, omit };
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay) {
    const c = readCfg();
    const dbName = DBS.find(([k]) => k === c.db)[1];
    if (!flow || flowDb !== dbName) {
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new Flow(host, { actors: ACTORS(dbName), label: 'A built-in type travelling through the cds compiler to a database column' });
      flowDb = dbName;
    }
    S = steps(c);
    flow.state = null;
    flow.reserve(S);
    const f = files(c);
    if (code) stage.querySelector('#bt-code').innerHTML = '';
    code = codePanel(stage.querySelector('#bt-code'), f, { label: 'Model, CSN, metadata and SQL' });
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, name: 'Type mapping', hold: 2300 });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  let timer;
  function onParam(e) {
    const inp = e.target;
    if (inp.type !== 'checkbox') {
      const n = Number(inp.value), ok = /^\d+$/.test(inp.value) && n >= Number(inp.dataset.min) && n <= Number(inp.dataset.max);
      inp.setAttribute('aria-invalid', String(!ok));
      inp.parentElement.querySelector('.hint').textContent = ok ? '' : `${inp.dataset.min} to ${inp.dataset.max}`;
      clearTimeout(timer);
      if (ok) timer = setTimeout(() => setup(false), 300);
      return;
    }
    paramsHost.querySelectorAll('.bt-num').forEach((n) => { n.disabled = inp.checked; });
    setup(true);
  }
  sel.addEventListener('change', () => { renderParams(sel.value); setup(true); });
  dbSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-db]');
    if (!b) return;
    dbSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup(true);
  });
  renderParams(sel.value);
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
