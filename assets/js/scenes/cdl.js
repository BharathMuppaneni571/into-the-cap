// Scene: your .cds file travels through the cds compiler: CDL is parsed into CSN,
// definition by definition, then compiled to SQL DDL, and the Books table appears
// in the database with one row per column.
// CDL and CSN shapes follow capire (cds/cdl, cds/csn). DDL follows capire's
// "CDL Compilation to Database-Specific DDLs" (dots to underscores, flattened
// structs, foreign keys for managed associations, SQLite type mapping, virtual
// elements not stored, projections become views).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const TYPES = {
  'String(111)': { csn: 'type:"cds.String", length:111', sql: 'NVARCHAR(111)' },
  'String': { csn: 'type:"cds.String"', sql: 'NVARCHAR(255)' },
  'Integer': { csn: 'type:"cds.Integer"', sql: 'INTEGER' },
  'Decimal(10,3)': { csn: 'type:"cds.Decimal", precision:10, scale:3', sql: 'DECIMAL(10,3)' },
  'UUID': { csn: 'type:"cds.UUID"', sql: 'NVARCHAR(36)' },
  'Boolean': { csn: 'type:"cds.Boolean"', sql: 'BOOLEAN' },
  'Date': { csn: 'type:"cds.Date"', sql: 'DATE_TEXT' },
  'Timestamp': { csn: 'type:"cds.Timestamp"', sql: 'TIMESTAMP_TEXT' },
  'LargeString': { csn: 'type:"cds.LargeString"', sql: 'NCLOB' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const IDENT = /^[$A-Za-z_]\w*$/;
const zw = (s) => s.replace(/_/g, '_\u200b');

function source(c) {
  const mods = `${c.key ? 'key ' : ''}${c.virtual ? 'virtual ' : ''}`;
  return [
    ...(c.ns ? [`namespace ${c.ns};`, ''] : []),
    'type Amount {',
    '  value    : Decimal(10,3);',
    '  currency : String(3);',
    '}',
    '',
    'entity Books {',
    '  key ID   : Integer;',
    `  ${mods}${c.name} : ${c.type}${c.notnull ? ' not null' : ''};`,
    '  price    : Amount;',
    '  author   : Association to Authors;',
    '}',
    '',
    'entity Authors {',
    '  key ID : Integer;',
    '  name   : String(111);',
    '}',
    '',
    `entity ListOfBooks as projection on Books { ID, ${c.name} };`,
  ].join('\n');
}

function columns(c) {
  const el = c.virtual ? null : [c.name, `${TYPES[c.type].sql}${c.notnull || c.key ? ' NOT NULL' : ''}`];
  const cols = [['ID', 'INTEGER NOT NULL'], ...(el ? [el] : []), ['price_value', 'DECIMAL(10,3)'], ['price_currency', 'NVARCHAR(3)'], ['author_ID', 'INTEGER']];
  const pk = c.key ? `(ID, ${c.name})` : '(ID)';
  return { cols, pk };
}

function ddl(c) {
  const T = (n) => (c.ns ? `${c.ns.replace(/\./g, '_')}_${n}` : n);
  const { cols, pk } = columns(c);
  return [
    `CREATE TABLE ${T('Books')} (`,
    ...cols.map(([n, t]) => `  ${n} ${t},`),
    `  PRIMARY KEY${pk}`,
    ');',
    '',
    `CREATE TABLE ${T('Authors')} (`,
    '  ID INTEGER NOT NULL,',
    '  name NVARCHAR(111),',
    '  PRIMARY KEY(ID)',
    ');',
    '',
    `CREATE VIEW ${T('ListOfBooks')} AS SELECT ... FROM ${T('Books')};`,
  ].join('\n');
}

function steps(c) {
  const q = (n) => (c.ns ? `${c.ns}.${n}` : n);
  const T = (n) => (c.ns ? `${c.ns.replace(/\./g, '_')}_${n}` : n);
  const el = [TYPES[c.type].csn, c.key && 'key:true', c.virtual && 'virtual:true', c.notnull && 'notNull:true'].filter(Boolean).join(', ');
  const { cols, pk } = columns(c);
  const srcTok = { title: 'db/schema.cds', meta: 'CDL', pill: 'schema.cds', lines: [...(c.ns ? [`namespace ${c.ns};`] : []), 'type Amount {…}', 'entity Books {…}', 'entity Authors {…}', 'entity ListOfBooks', '  as projection on Books'] };
  const ghost = { app: { ...srcTok, title: 'Sent' } };
  const csnTok = (lines, em, meta = 'CSN') => ({ title: 'definitions', meta, pill: 'CSN', lines, em, tree: true });
  const books = [`'${q('Books')}': {`, ' kind:"entity", elements:{', '  ID: {type:"cds.Integer", key:true},', `  ${c.name}: {${el}},`, `  price: {type:"${q('Amount')}"},`, '  author: {type:"cds.Association",', `   target:"${q('Authors')}"} }}`];
  const empty = { db: { rows: [], empty: 'No table yet' } };
  const keys = c.key ? ['ID', c.name] : ['ID'];
  const rows = cols.map(([n, t]) => ({ column: zw(n), type: t, key: keys.includes(n) ? 'yes' : '' }));
  const virtualRow = c.virtual ? [{ column: zw(c.name), type: 'not stored', key: '' }] : [];
  const S = [];
  S.push({ at: 'app', token: srcTok, tables: empty, file: 'cds', code: [],
    cap: 'Your model is a <code>.cds</code> file written in CDL. Running <code>cds compile</code> or <code>cds deploy</code> hands it to the compiler.' });
  S.push({ at: 'csn', token: csnTok(['{ definitions: {', c.ns ? `  '${c.ns}.…'` : '  …', '} }'], [1]), ghosts: ghost, notes: { csn: 'Reads the namespace' }, tables: empty, file: 'cds', code: c.ns ? [1] : [],
    cap: c.ns
      ? `<code>namespace ${esc(c.ns)}</code> prefixes the names of all subsequent definitions. It isn't an object of its own: there's no definition for it in CSN.`
      : 'Without a namespace directive, names stay as written. A CSN model is a dictionary of definitions.' });
  S.push({ at: 'csn', token: csnTok([`'${q('Amount')}': {`, ' kind:"type", elements:{', '  value: {type:"cds.Decimal",', '   precision:10, scale:3},', '  currency: {type:"cds.String",', '   length:3} }}'], [2, 3]), ghosts: ghost, notes: { csn: 'type Amount' }, tables: empty, file: 'cds', code: ['type Amount', 'value', 'currency'],
    cap: 'A type definition becomes an entry in <code>definitions</code>. Built-in types are written with their fully qualified names in CSN: <code>Decimal(10,3)</code> becomes <code>cds.Decimal</code> with <code>precision</code> and <code>scale</code>.' });
  S.push({ at: 'csn', token: csnTok(books, [3]), ghosts: ghost, notes: { csn: 'entity Books' }, tables: empty, file: 'cds', code: ['entity Books', `${c.name} :`],
    cap: `Entities get <code>kind:"entity"</code>. Your element <code>${esc(c.name)} : ${esc(c.type)}</code> compiles to <code>{${esc(el)}}</code>. References to custom types use the target's full name.` });
  S.push({ at: 'csn', token: csnTok(books, [5, 6]), ghosts: ghost, notes: { csn: 'entity Books' }, tables: empty, file: 'cds', code: ['author'],
    cap: 'An association is like a scalar type with <code>type:"cds.Association"</code> plus a <code>target</code>. Without an explicit cardinality it is to-one.' });
  S.push({ at: 'csn', token: csnTok([`'${q('Authors')}': {kind:"entity",…},`, `'${q('ListOfBooks')}': {`, ' kind:"entity", projection:{', `  from: {ref:["${q('Books')}"]},`, '  columns: [ {ref:["ID"]},', `   {ref:["${c.name}"]} ] }}`], [1, 2, 3, 4, 5]), ghosts: ghost, notes: { csn: 'Authors, ListOfBooks' }, tables: empty, file: 'cds', code: ['entity Authors', 'projection on'],
    cap: '<code>Authors</code> compiles the same way. <code>as projection on</code> is captured in the <code>projection</code> property, with <code>from</code> and <code>columns</code> as in CQN.' });
  const csnGhost = { title: 'CSN', meta: '4 definitions', lines: ['Amount', 'Books', 'Authors', 'ListOfBooks'].map((n) => (c.ns ? `….${n}` : n)) };
  const create = [`CREATE TABLE`, `  ${zw(T('Books'))} (`, ...cols.map(([n, t]) => `  ${n} ${t},`), `  PRIMARY KEY${pk}`, ');'];
  const elIdx = c.virtual ? -1 : 3;
  S.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'Books', pill: 'DDL', lines: create, em: elIdx >= 0 ? [1, elIdx] : [1] }, ghosts: { ...ghost, csn: csnGhost }, notes: { sql: 'CREATE TABLE' }, tables: empty, file: 'sql', code: ['CREATE TABLE', c.virtual ? 'PRIMARY KEY' : `  ${c.name} `],
    cap: `Entities become tables. Dots in names are replaced with underscores: <code>${esc(T('Books'))}</code>. ${c.virtual ? `<code>${esc(c.name)}</code> is virtual: it isn't represented in the database schema at all.` : `<code>${esc(c.type)}</code> maps to <code>${esc(TYPES[c.type].sql)}</code> on SQLite.`}` });
  S.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'Books', pill: 'DDL', lines: create, em: [create.length - 5, create.length - 4, create.length - 3] }, ghosts: { ...ghost, csn: csnGhost }, notes: { sql: 'Flattens' }, tables: empty, file: 'sql', code: ['price_value', 'price_currency', 'author_ID'],
    cap: 'The struct <code>price</code> is flattened into <code>price_value</code> and <code>price_currency</code>. The managed association <code>author</code> adds the foreign key column <code>author_ID</code>.' });
  S.push({ at: 'db', token: { title: 'SQL DDL', meta: 'runs', pill: 'CREATE TABLE', lines: [`CREATE TABLE ${zw(T('Books'))} (…)`, `CREATE TABLE ${zw(T('Authors'))} (…)`, `CREATE VIEW ${zw(T('ListOfBooks'))} …`] },
    ghosts: { ...ghost, csn: csnGhost, sql: { title: 'SQL DDL', lines: ['2 tables, 1 view'] } }, active: ['sql'],
    tables: { db: { rows: [...rows, ...virtualRow], fresh: rows.map((r) => r.column), struck: virtualRow.map((r) => r.column), empty: 'No table yet' } }, file: 'sql', code: ['CREATE TABLE', 'CREATE VIEW'],
    cap: `The DDL runs on the database. Table <code>${esc(T('Books'))}</code> now exists with ${cols.length} columns and <code>PRIMARY KEY${esc(pk)}</code>${c.virtual ? `, and no column for virtual <code>${esc(c.name)}</code>` : ''}. <code>Authors</code> becomes a table and <code>ListOfBooks</code> a view the same way.` });
  return S;
}

const ACTORS = (c) => [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.15, min: 210 },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.3, stations: [
    { id: 'csn', title: 'parse', code: 'CDL to CSN' },
    { id: 'sql', title: 'to sql', code: 'CSN to SQL DDL' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.6, min: 270, inCaption: 'DDL in', outCaption: '',
    table: { name: c.ns ? `${c.ns.replace(/\./g, '_')}_Books` : 'Books', key: 'column', columns: ['column', 'type', 'key'], rows: [] } },
];

export function mountCdl(stage) {
  const host = stage.querySelector('#cdl-flow');
  const nsInput = stage.querySelector('#cdl-ns');
  const nsHint = stage.querySelector('#cdl-ns-hint');
  const elName = stage.querySelector('#cdl-el');
  const elHint = stage.querySelector('#cdl-el-hint');
  const elType = stage.querySelector('#cdl-type');
  const flags = [...stage.querySelectorAll('input[name="cdl-flag"]')];
  let flow, code, player, S, tableName;

  const readCfg = () => ({ ns: nsInput.value.trim(), name: elName.value.trim() || 'title', type: elType.value, ...Object.fromEntries(flags.map((b) => [b.value, b.checked])) });

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay) {
    const c = readCfg();
    const name = c.ns ? `${c.ns.replace(/\./g, '_')}_Books` : 'Books';
    if (!flow || name !== tableName) {
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new Flow(host, { actors: ACTORS(c), label: 'Your CDL model travelling through the cds compiler to a database table' });
      tableName = name;
    }
    S = steps(c);
    flow.state = null;
    flow.reserve(S);
    const files = [
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: source(c) },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: ddl(c), caption: 'What cds compile --to sql prints, shortened.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#cdl-code'), files, { label: 'CDL source and DDL' });
    else files.forEach((f) => code.setCode(f.id, f.code));
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'CDL to the database' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  let timer;
  function validate() {
    const ns = nsInput.value.trim();
    const nsOk = ns === '' || ns.split('.').every((p) => IDENT.test(p));
    nsInput.setAttribute('aria-invalid', String(!nsOk));
    nsHint.textContent = nsOk ? (ns ? '' : 'Empty: no namespace directive.') : 'Use identifiers separated by dots, like capire.bookshop.';
    const el = elName.value.trim();
    const reserved = ['ID', 'price', 'author'].includes(el);
    const elOk = IDENT.test(el) && !reserved;
    elName.setAttribute('aria-invalid', String(!elOk));
    elHint.textContent = elOk ? '' : reserved ? 'Books already has an element with that name.' : 'Identifiers have to comply to /^[$A-Za-z_]\\w*$/.';
    return nsOk && elOk;
  }
  [nsInput, elName].forEach((inp) => inp.addEventListener('input', () => {
    clearTimeout(timer);
    if (validate()) timer = setTimeout(() => setup(false), 350);
  }));
  elType.addEventListener('change', () => setup(true));
  flags.forEach((b) => b.addEventListener('change', () => {
    // key and virtual are kept apart here: capire shows them separately
    if (b.checked && b.value === 'key') flags.find((x) => x.value === 'virtual').checked = false;
    if (b.checked && b.value === 'virtual') flags.find((x) => x.value === 'key').checked = false;
    setup(true);
  }));
  validate();
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
