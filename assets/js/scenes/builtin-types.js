// Scene: one built-in type travels from your model through the cds compiler (CSN, EDMX,
// SQL DDL) into a database table column, for the database you pick.
// All mappings are copied from capire: cds/types (remarks, ANSI SQL, default lengths),
// guides/databases/cdl-to-ddl#types-native-types (per database) and
// guides/protocols/odata#type-mapping (EDM types, @odata.Type overrides).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const DBS = [['hana', 'SAP HANA'], ['sqlite', 'SQLite'], ['h2', 'H2'], ['pg', 'PostgreSQL']];
const same = (t) => ({ hana: t, sqlite: t, h2: t, pg: t });
const CAP = 'https://cap.cloud.sap/docs/';

export const TYPES = {
  UUID: { remark: 'RFC 4122-compliant UUIDs', ansi: 'NVARCHAR(36)', db: same('NVARCHAR(36)'), v4: 'Edm.Guid', v4note: 'Mapping can be changed with, for example, @odata.Type=\'Edm.String\'.' },
  Boolean: { remark: 'Values: true, false, null, 0, 1', ansi: 'BOOLEAN', db: same('BOOLEAN'), v4: 'Edm.Boolean' },
  Integer: { remark: 'Same as Int32', ansi: 'INTEGER', db: same('INTEGER'), v4: 'Edm.Int32' },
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

// valid OData V4 primitive types offered for @odata.Type; Edm.Foo stands for an unknown type
const EDM_VALID = ['Edm.String', 'Edm.Guid', 'Edm.Int64', 'Edm.Decimal'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const edmOf = (cc) => (cc.t.v4 === 'not supported' ? 'not supported' : cc.override || cc.t.v4.split(' ')[0]);

function edmx(cc) {
  const t = cc.t;
  if (t.v4 === 'not supported') return '<!-- cds.Vector must not appear in an OData service -->';
  if (cc.name === 'Map') return '<!-- represented as an empty, open complex type -->';
  const prec = cc.name === 'Timestamp' && !cc.override ? ' Precision="7"' : '';
  return `<Property Name="bar" Type="${edmOf(cc)}"${prec}/>`;
}

function files(cc) {
  const dbt = cc.dbMap[cc.db] || '/* not listed */';
  const anno = cc.odata ? ` @odata.Type:'${cc.odata}'` : '';
  const conf = cc.defLen && cc.defLen !== 255 ? [{ id: 'env', label: 'package.json', lang: 'js', code: `{ "cds": { "cdsc": {\n  "default${cc.name}Length": ${cc.defLen}\n} } }`, caption: 'The config option capire names for the default length.' }] : [];
  return [
    { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: `entity Foo {\n  bar : ${cc.cdl}${anno};\n}` },
    { id: 'csn', label: 'csn', lang: 'js', code: `({definitions:{\n  'Foo': {kind:"entity", elements:{\n    'bar': {${cc.csn}${cc.odata ? `, '@odata.Type':'${cc.odata}'` : ''}}\n  }}\n}})` },
    { id: 'edmx', label: '$metadata', lang: 'text', code: `<EntityType Name="Foo">\n  ${edmx(cc)}\n</EntityType>`, caption: 'Only the type is shown; the generated EDMX adds more, such as keys and facets.' },
    { id: 'sql', label: `${DBS.find(([k]) => k === cc.db)[1]}.sql`, lang: 'sql', code: `CREATE TABLE Foo (\n  bar ${dbt}\n);`, caption: 'Types as in capire\'s table of database-specific mappings.' },
    ...conf,
  ];
}

function steps(cc) {
  const t = cc.t;
  const dbName = DBS.find(([k]) => k === cc.db)[1];
  const dbt = cc.dbMap[cc.db];
  const S = [];
  const empty = { db: { rows: [], empty: 'No table yet' } };
  const src = { title: 'db/schema.cds', meta: 'CDL', pill: 'schema.cds', lines: ['entity Foo {', `  bar : ${cc.cdl}${cc.odata ? ` @odata.Type:'${cc.odata}'` : ''};`, '}'], em: [1] };
  const g = { app: { ...src, title: 'Sent', em: [] } };
  let cap = `The element <code>bar</code> is declared with the built-in type <code>${esc(cc.cdl)}</code>. capire's remark: ${esc(t.remark)}.`;
  let simple = `<code>bar</code> is a box for one value, and its type <code>${esc(cc.name)}</code> says what may go in.`;
  if (t.params === 'len' && cc.omit) {
    cap += ` The length is omitted, so the default length is used, configurable through <code>cds.cdsc.default${cc.name}Length</code>${cc.defLen !== 255 ? `, set to ${cc.defLen} here` : ''}.`;
    simple += ` No length is given, so a default length is used${cc.defLen !== 255 ? `: ${cc.defLen}, from your config` : ''}.`;
  }
  if (cc.name === 'Vector') {
    cap = `<code>${esc(cc.cdl)}</code> stores vector embeddings. It requires SAP HANA Cloud QRC 1/2024, or later, <code>@sap/cds</code> v9.9+, and CAP Java v4.9+ to use with H2 or SQLite.`;
    simple = '<code>bar</code> holds a vector: a long list of numbers that AI uses to compare meanings.';
  }
  S.push({ at: 'app', token: src, tables: empty, file: 'cds', code: [2], cap, simple });

  const csnTok = { title: 'CSN', meta: 'definitions', pill: 'CSN', lines: ["'Foo': {kind:\"entity\",", ' elements:{', `  'bar': {${cc.csn}${cc.odata ? ',' : ''}`, ...(cc.odata ? [`   '@odata.Type':'${cc.odata}'`] : []), '}}}'], em: cc.odata ? [2, 3] : [2], tree: true };
  S.push({ at: 'csn', token: csnTok, ghosts: g, notes: { csn: `cds.${cc.name}` }, tables: empty, file: 'csn', code: [3],
    cap: cc.name === 'Vector'
      ? 'In CSN, built-in types are specified with their fully qualified names: <code>cds.Vector</code>. capire doesn\'t say which CSN property holds the dimension, so it\'s left out here.'
      : `In CDS sources you can refer to built-in types without prefix; in CSN they always have their fully qualified names: <code>{${esc(cc.csn)}}</code>.${cc.odata ? ' The annotation becomes a property prefixed with <code>@</code>.' : ''}`,
    simple: `The compiler writes the type with its full name, <code>cds.${esc(cc.name)}</code>${cc.odata ? ', and keeps the annotation next to it' : ''}.` });
  const g2 = { ...g, csn: { title: 'CSN', lines: [`bar: cds.${cc.name}`] } };

  const v4 = edmOf(cc) === 'not supported' ? 'not supported' : cc.override ? cc.override : t.v4;
  const odLines = [['OData V4', v4], ['OData V2', cc.odata ? 'not modelled here' : (t.v2 || 'as in V4')]];
  let v4cap;
  if (t.v4 === 'not supported') v4cap = 'OData V4: not supported. Type <code>cds.Vector</code> must not appear in an OData service.';
  else if (cc.odata && cc.override) v4cap = `<code>@odata.Type</code> overrides the standard mapping: OData clients see <code>${esc(cc.override)}</code> instead of <code>${esc(t.v4.split(' ')[0])}</code>. This affects the client-side facing API only.`;
  else if (cc.odata) v4cap = `<code>${esc(cc.odata)}</code> isn't a valid EDM primitive type. Unknown types are silently ignored, so it stays <code>${esc(t.v4)}</code>.`;
  else v4cap = `For OData clients, it maps to <code>${esc(t.v4)}</code> in OData V4.${t.v4note ? ' ' + esc(t.v4note) : ''}`;
  S.push({ at: 'edmx', token: { title: '$metadata', meta: 'EDM type', pill: 'EDMX', lines: odLines, em: [0] }, ghosts: g2, notes: { edmx: cc.odata ? '@odata.Type' : 'OData V4' }, tables: empty, file: 'edmx', code: [2],
    cap: v4cap,
    simple: t.v4 === 'not supported' ? 'Vectors can\'t be shown to OData clients at all.' : `Apps that talk OData are told the value is <code>${esc(v4.split(' ')[0])}</code>${cc.odata && !cc.override ? ': the unknown override is ignored' : ''}.` });
  S.push({ at: 'edmx', token: { title: '$metadata', meta: 'EDM type', pill: 'EDMX', lines: odLines, em: [1] }, ghosts: g2, notes: { edmx: 'OData V2' }, tables: empty, file: 'edmx', code: [2],
    cap: cc.odata ? 'For OData V2 with <code>@odata.Type</code>, capire says the value must be valid for the specified protocol version; this page doesn\'t model V2 here.' : t.v2 ? `OData V2 differs: <code>${esc(t.v2)}</code>.` : 'OData V2 has no difference listed for this type.',
    simple: cc.odata ? 'The older OData V2 isn\'t worked out for an override here.' : t.v2 ? 'The older OData V2 uses a different name for it.' : 'The older OData V2 uses the same name.' });
  const g3 = { ...g2, edmx: { title: '$metadata', lines: [v4 === 'not supported' ? 'not supported' : v4.split(' ')[0]] } };

  const sqlLines = [['ANSI SQL', cc.ansi], [dbName, dbt || 'not listed']];
  S.push({ at: 'sql', token: { title: 'SQL type', meta: 'column', pill: 'DDL', lines: sqlLines, em: [0] }, ghosts: g3, notes: { sql: 'ANSI SQL' }, tables: empty, file: 'sql', code: [],
    cap: `Deployed to a relational database, the most common mapping to ANSI SQL is <code>${esc(cc.ansi)}</code>. Concrete mappings to specific databases may differ.${cc.odata ? ' <code>@odata.Type</code> changes nothing here.' : ''}`,
    simple: `In general SQL this is a <code>${esc(cc.ansi)}</code>, but each database may use its own name.` });
  S.push({ at: 'sql', token: { title: 'SQL type', meta: 'column', pill: 'DDL', lines: sqlLines, em: [1] }, ghosts: g3, notes: { sql: dbName }, tables: empty, file: 'sql', code: [2],
    cap: dbt
      ? `For ${dbName}, the target database dialect maps it to <code>${esc(dbt)}</code>.${cc.name === 'String' && cc.omit && cc.defLen === 255 ? ' Default length: 255; on HANA: 5000.' : ''}`
      : `capire's table lists no type for ${dbName}; it lists <code>REAL_VECTOR</code> for SAP HANA only. ${['sqlite', 'h2'].includes(cc.db) ? 'The types page says vectors can be used with H2 or SQLite from <code>@sap/cds</code> v9.9, but names no column type, so none is drawn.' : ''}`,
    simple: dbt ? `${dbName} calls it <code>${esc(dbt)}</code>.` : `${dbName} has no type listed for it.` });
  S.push({ at: 'db', token: { title: 'SQL DDL', meta: dbt ? 'runs' : 'nothing to run', pill: dbt ? 'CREATE TABLE' : 'DDL', lines: dbt ? ['CREATE TABLE Foo (', `  bar ${dbt}`, ');'] : ['no column type', `listed for ${dbName}`] },
    ghosts: { ...g3, sql: { title: 'SQL type', lines: [dbt || 'not listed'] } }, active: ['sql'],
    tables: dbt ? { db: { rows: [{ column: 'bar', type: dbt }], fresh: ['bar'] } } : empty, file: 'sql', code: [1, 2, 3],
    cap: dbt
      ? `On ${dbName}, table <code>Foo</code> gets a column <code>bar</code> of type <code>${esc(dbt)}</code>.`
      : `There's no listed column type for ${dbName}, so no table is drawn here.`,
    simple: dbt ? `The table Foo now has a column <code>bar</code> of that type.` : 'No column can be made here, so the table stays empty.' });
  const outcome = dbt ? `OK: ${dbt}, ${edmOf(cc) === 'not supported' ? 'not in OData' : edmOf(cc)}` : `No ${dbName} type listed`;
  return { steps: S, outcome };
}

const INFO = {
  app: { what: 'Your model declares one element, <code>bar</code>, with a built-in type. That one word decides what the database, OData clients and CAP do with the value.',
    like: 'Labelling a jar "sugar" or "salt": everyone who uses it later knows what belongs inside.',
    capire: 'The following table lists the built-in types in CDS, and their most common mapping to ANSI SQL types, when deployed to a relational database (concrete mappings to specific databases may differ):', href: `${CAP}cds/types` },
  srv: { what: 'The cds compiler. From the same type it produces CSN, the OData metadata and the SQL column type for the database you pick.',
    like: 'One translator writing the same word in three languages.',
    capire: 'Databases are deployed based on the entity definitions in your CDS models.', href: `${CAP}guides/databases/cdl-to-ddl` },
  csn: { what: 'In CSN the type is always written with its full name, like <code>cds.String</code>, plus any parameters such as <code>length</code>.',
    like: 'Writing someone\'s full name on an official form, not just their nickname.',
    capire: 'Scalar types always have property <code>type</code> specified, plus optional type-specific parameter properties.', href: `${CAP}cds/csn#scalar-types` },
  edmx: { what: 'The OData metadata tells clients the EDM type of each property. <code>@odata.Type</code> can override it for clients only.',
    like: 'The menu description guests read, which can differ from the label on the kitchen shelf.',
    capire: 'This annotation affects the client-side facing API only.', href: `${CAP}guides/protocols/odata#type-mapping` },
  sql: { what: 'The SQL step picks the column type for the database dialect: the same CDS type can have a different name on SAP HANA, SQLite, H2 or PostgreSQL.',
    like: 'A word that is spelled differently in each country, but means the same thing.',
    capire: 'CDS types are mapped to database-specific SQL types based on the target database dialect, as outlined in the table below:', href: `${CAP}guides/databases/cdl-to-ddl#types-native-types` },
  db: { what: 'The database where the table is created. Pick it with the buttons above or in the lab.', like: 'The kitchen the jar finally goes into.' },
  table: { what: 'One row per column of table <code>Foo</code>: here just <code>bar</code> and its SQL type.', like: 'The label printed on the jar.' },
};

const ACTORS = (db) => [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.05, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.6, info: INFO.srv, stations: [
    { id: 'csn', title: 'parse', code: 'to CSN', does: 'Writes the type with its full name', info: INFO.csn },
    { id: 'edmx', title: 'to edmx', code: 'for OData', does: 'Maps the type to an EDM type', info: INFO.edmx },
    { id: 'sql', title: 'to sql', code: 'for the database', does: 'Maps the type for the database dialect', info: INFO.sql },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: db, grow: 1.35, min: 240, inCaption: 'DDL in', outCaption: '', info: INFO.db,
    table: { name: 'Foo', key: 'column', columns: ['column', 'type'], rows: [], info: INFO.table } },
];

/* ----- the lab: parse a type expression like String(111) ----- */
function cfgFrom(name, args, db, odata, defLen) {
  const t = TYPES[name];
  let cdl = name, csn = `type:"cds.${name}"`, dbMap = t.db;
  const omit = !args.length;
  if (t.params === 'len' && !omit) { cdl = `${name}(${args[0]})`; csn += `, length:${args[0]}`; dbMap = t.dbP(args[0]); }
  if (t.params === 'len' && omit && defLen !== 255) dbMap = { ...t.db, sqlite: t.dbP(defLen).sqlite, h2: t.dbP(defLen).h2, pg: t.dbP(defLen).pg };
  if (t.params === 'ps' && !omit) { cdl = `${name}(${args[0]},${args[1]})`; csn += `, precision:${args[0]}, scale:${args[1]}`; dbMap = t.dbP(args[0], args[1]); }
  if (t.params === 'dim') { cdl = `${name}(${args[0]})`; csn += ', …'; }
  const override = odata && EDM_VALID.includes(odata) ? odata : '';
  return { name, t, cdl, csn, dbMap, ansi: t.ansi, db, omit, odata, override, defLen };
}

function check(v) {
  const m = String(v.type).trim().match(/^([A-Za-z]\w*)\s*(?:\(\s*([^)]*)\))?$/);
  if (!m) throw new LabError('Write a type like String, String(111) or Decimal(10,3).');
  const name = m[1];
  const t = TYPES[name];
  if (!t) throw new LabError(`${name} isn't one of capire's built-in types. Try ${Object.keys(TYPES).slice(0, 6).join(', ')}, …`);
  const args = m[2] === undefined ? [] : m[2].split(',').map((x) => x.trim());
  if (args.some((x) => !/^\d+$/.test(x))) throw new LabError('Type arguments are whole numbers, like String(111) or Decimal(10,3).');
  const n = args.map(Number);
  if (!t.params && n.length) throw new LabError(`${name} takes no arguments. Write just ${name}.`);
  if (t.params === 'len') {
    if (n.length > 1) throw new LabError(`${name} takes one argument, the length.`);
    if (n.length && (n[0] < 1 || n[0] > 5000)) throw new LabError('This page models lengths from 1 to 5000.');
  }
  if (t.params === 'ps') {
    if (n.length === 1) throw new LabError('capire\'s table shows Decimal and Decimal(p,s). Give both precision and scale, or none.');
    if (n.length > 2) throw new LabError('Decimal takes precision and scale: Decimal(p,s).');
    if (n.length && (n[0] < 1 || n[0] > 38 || n[1] > n[0])) throw new LabError('This page models precision 1 to 38, with a scale no bigger than the precision.');
  }
  if (t.params === 'dim' && (n.length !== 1 || n[0] < 1 || n[0] > 65000)) throw new LabError('Give Vector one dimension, like Vector(1536). This page models dimensions from 1 to 65000.');
  if (!DBS.some(([k]) => k === v.db)) throw new LabError('Pick a database from the list.');
  const odata = v.odata === 'none' ? '' : v.odata;
  if (odata && ['Map', 'Vector'].includes(name)) throw new LabError(`@odata.Type is effective on scalar CDS types only, and ${name} has no ordinary EDM type to override here.`);
  const defLen = Number(v.defLen);
  if (!Number.isInteger(defLen) || defLen < 1 || defLen > 5000) throw new LabError('Give the default length as a whole number from 1 to 5000. capire\'s default is 255.');
  if (defLen !== 255) {
    if (!(t.params === 'len' && !n.length)) throw new LabError(`The default length only applies to String or Binary written without a length. Write just String, or set the default back to 255.`);
    if (name === 'Binary') throw new LabError('capire\'s database table lists 5e3 for Binary without a length, so this page can\'t tell what a changed default does. Try String.');
    if (v.db === 'hana') throw new LabError('capire gives 5000 as the default length on HANA and doesn\'t say how the config option changes that. Pick another database.');
  }
  return cfgFrom(name, n, v.db, odata, defLen);
}

const LAB_DEFAULTS = { type: 'String(111)', db: 'hana', odata: 'none', defLen: 255 };
const PRESETS = [
  { label: 'String(111) on HANA', values: {}, expect: 'OK: NVARCHAR(111), Edm.String', note: 'An explicit length is used on every database.' },
  { label: 'String, no length', values: { type: 'String' }, expect: 'OK: NVARCHAR(5e3), Edm.String', note: 'Default length: 255; on HANA: 5000, which capire\'s table writes as 5e3.' },
  { label: 'Change the default length', values: { type: 'String', db: 'sqlite', defLen: 100 }, expect: 'OK: NVARCHAR(100), Edm.String', note: 'cds.cdsc.defaultStringLength sets the length for String without one.' },
  { label: 'Decimal on SQLite', values: { type: 'Decimal(10,3)', db: 'sqlite' }, expect: 'OK: REAL_DECIMAL(10,3), Edm.Decimal', note: 'SQLite uses its own type name for decimals.' },
  { label: 'UInt8 on H2', values: { type: 'UInt8', db: 'h2' }, expect: 'OK: SMALLINT, Edm.Byte', note: 'capire\'s table maps UInt8 to SMALLINT on H2 and PostgreSQL, TINYINT elsewhere.' },
  { label: 'UUID as Edm.String', values: { type: 'UUID', db: 'pg', odata: 'Edm.String' }, expect: 'OK: NVARCHAR(36), Edm.String', note: 'capire\'s own example: @odata.Type changes what clients see, not the column.' },
  { label: 'Unknown @odata.Type', values: { type: 'UUID', odata: 'Edm.Foo' }, expect: 'OK: NVARCHAR(36), Edm.Guid', note: 'Unknown types are silently ignored, so it stays Edm.Guid.' },
  { label: 'Vector on SQLite', values: { type: 'Vector(1536)', db: 'sqlite' }, expect: 'No SQLite type listed', note: 'capire\'s table lists REAL_VECTOR for SAP HANA only.' },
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
    let args = [];
    if (t.params === 'len' && !omit) args = [v('bt-len')];
    if (t.params === 'ps' && !omit) args = [v('bt-p'), v('bt-s')];
    if (t.params === 'dim') args = [v('bt-dim')];
    return cfgFrom(name, args, db, '', 255);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function load(c, built, autoplay) {
    const dbName = DBS.find(([k]) => k === c.db)[1];
    if (!flow || flowDb !== dbName) {
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new Flow(host, { actors: ACTORS(dbName), label: 'A built-in type travelling through the cds compiler to a database column' });
      flowDb = dbName;
    }
    S = built.steps;
    flow.state = null;
    flow.reserve(S);
    const f = files(c);
    if (code) stage.querySelector('#bt-code').innerHTML = '';
    code = codePanel(stage.querySelector('#bt-code'), f, { label: 'Model, CSN, metadata and SQL' });
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, name: 'Type mapping', hold: 2300 });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  function setup(autoplay) {
    const c = readCfg();
    load(c, steps(c), autoplay);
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

  mountLab(stage, {
    summary: 'Type a type, pick a database, override the OData type',
    intro: 'Write any built-in type with its arguments, pick the database, try <code>@odata.Type</code>, or change the default String length. Run it to see CSN, $metadata and the column.',
    fields: [
      { id: 'type', label: 'Type of bar', type: 'text', hint: 'Like String(111), Decimal(10,3), UUID' },
      { id: 'db', label: 'Database', type: 'select', options: DBS },
      { id: 'odata', label: '<code>@odata.Type</code>', type: 'select', options: [['none', 'none'], ...EDM_VALID.map((x) => [x, x]), ['Edm.Foo', 'Edm.Foo (unknown)']] },
      { id: 'defLen', label: '<code>cds.cdsc.defaultStringLength</code>', type: 'number', hint: 'capire\'s default: 255' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'bt-guid-string', title: 'A UUID that clients see as a string',
        task: 'Keep <code>bar</code> a <code>UUID</code> on PostgreSQL, but make OData clients see it as <code>Edm.String</code>.',
        start: { type: 'UUID', db: 'pg' }, outcome: 'OK: NVARCHAR(36), Edm.String',
        check: (v) => (/^UUID$/i.test(String(v.type).trim()) ? true : 'Keep the type UUID.'),
        hint: 'One annotation overrides the standard OData type mapping.',
        solution: { type: 'UUID', db: 'pg', odata: 'Edm.String' },
        done: 'capire: <code>@odata.Type</code> overrides the standard type mapping, and "This annotation affects the client-side facing API only." The column stays <code>NVARCHAR(36)</code>.' },
      { id: 'bt-default-len', title: 'Shorter strings without lengths',
        task: 'On SQLite, make a <code>String</code> without a length come out as <code>NVARCHAR(80)</code>, without writing a length in the model.',
        start: { db: 'sqlite' }, outcome: 'OK: NVARCHAR(80), Edm.String',
        check: (v) => (String(v.type).trim() === 'String' ? true : 'Write just String, with no length.'),
        hint: 'capire names a config option for the default string length.',
        solution: { type: 'String', db: 'sqlite', defLen: 80 },
        done: 'Lengths can be omitted, in which case default lengths are used, configurable through <code>cds.cdsc.defaultStringLength</code>. capire still advises explicit lengths for productive apps.' },
      { id: 'bt-decimal-h2', title: 'DECFLOAT on H2',
        task: 'Pick a type and a database so that the column comes out as <code>DECFLOAT</code>.',
        start: {}, check: (v, r) => (/^OK: DECFLOAT,/.test(r.outcome) ? true : 'The column is not DECFLOAT yet.'),
        hint: 'Look at the Decimal rows of capire\'s table of database-specific types.',
        solution: { type: 'Decimal', db: 'h2' },
        done: 'In capire\'s table, <code>Decimal</code> without precision and scale maps to <code>DECFLOAT</code> on H2, and to <code>DECIMAL</code> on SAP HANA and PostgreSQL.' },
    ],
    run: (v) => steps(check(v)),
    onRun(r, v) { load(check(v), r, true); },
    onReset() { setup(false); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You write <code>title : String;</code> without a length and deploy to SQLite. What is the column type?', options: ['<code>NVARCHAR(255)</code>', '<code>NVARCHAR(5000)</code>', '<code>NCLOB</code>'], answer: 0,
      why: 'Default length: 255; on HANA: 5000. capire adds that productive apps should always use explicitly defined lengths.' },
    { q: 'You annotate <code>key ID : UUID @odata.Type:\'Edm.String\'</code>. What changes in the database?', options: ['The column becomes NVARCHAR(255)', 'Nothing: only the OData API changes'], answer: 1,
      why: 'capire: this annotation affects the client-side facing API only. No automatic data modification occurs behind the scenes.' },
    { q: 'Which CDS type is mapped to <code>Edm.Guid</code> in OData V4?', options: ['<code>String(36)</code>', '<code>UUID</code>', '<code>Binary</code>'], answer: 1,
      why: 'capire\'s OData type mapping: <code>UUID</code> maps to <code>Edm.Guid</code>; the mapping can be changed with <code>@odata.Type</code>.' },
    { q: 'Can <code>cds.Vector</code> appear in an OData service?', options: ['Yes, as Edm.Binary', 'No'], answer: 1,
      why: 'capire: type <code>cds.Vector</code> must not appear in an OData service.' },
  ], { href: `${CAP}cds/types` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
