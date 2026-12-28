// Scene: your .cds file travels through the cds compiler: CDL is parsed into CSN,
// definition by definition, then compiled to SQL DDL, and the Books table appears
// in the database with one row per column.
// CDL and CSN shapes follow capire (cds/cdl, cds/csn). DDL follows capire's
// "CDL Compilation to Database-Specific DDLs" (dots to underscores, flattened
// structs, foreign keys for managed associations, SQLite type mapping, virtual
// elements not stored, defaults as DEFAULT clauses, reserved words escaped,
// projections become views).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const TYPES = {
  'String(111)': { csn: 'type:"cds.String", length:111', sql: 'NVARCHAR(111)', lit: 'str' },
  'String': { csn: 'type:"cds.String"', sql: 'NVARCHAR(255)', lit: 'str' },
  'Integer': { csn: 'type:"cds.Integer"', sql: 'INTEGER', lit: 'int' },
  'Decimal(10,3)': { csn: 'type:"cds.Decimal", precision:10, scale:3', sql: 'DECIMAL(10,3)', lit: 'num' },
  'UUID': { csn: 'type:"cds.UUID"', sql: 'NVARCHAR(36)', lit: 'str' },
  'Boolean': { csn: 'type:"cds.Boolean"', sql: 'BOOLEAN', lit: 'bool' },
  'Date': { csn: 'type:"cds.Date"', sql: 'DATE_TEXT', lit: null },
  'Timestamp': { csn: 'type:"cds.Timestamp"', sql: 'TIMESTAMP_TEXT', lit: null },
  'LargeString': { csn: 'type:"cds.LargeString"', sql: 'NCLOB', lit: 'str' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const IDENT = /^[$A-Za-z_]\w*$/;
const zw = (s) => s.replace(/_/g, '_\u200b');
const CAP = 'https://cap.cloud.sap/docs/';

// complete config: the stage form sets the first six, the lab sets all
const full = (c) => ({ price: true, author: true, proj: true, def: '', ...c });

// capire's Invalid Names example escapes `group` with double quotes. Other SQL words
// may be reserved on some databases, which this page can't tell, so the lab rejects them.
const UNSURE = new Set(['select', 'from', 'where', 'order', 'by', 'table', 'view', 'insert', 'update', 'delete', 'create', 'drop', 'join', 'on', 'as', 'and', 'or', 'not', 'null', 'in', 'is', 'like', 'between', 'exists', 'case', 'when', 'then', 'else', 'end', 'values', 'set', 'into', 'having', 'limit', 'offset', 'union', 'primary', 'foreign', 'references', 'unique', 'check', 'default', 'index', 'key', 'user', 'all', 'distinct', 'entity', 'type', 'namespace', 'using', 'aspect', 'service', 'context', 'virtual', 'association', 'composition', 'many', 'one', 'to', 'of', 'true', 'false']);
const colName = (n) => (n === 'group' ? '"group"' : n);

function defaultSql(c) {
  return c.def ? ` DEFAULT ${c.def}` : '';
}
function defaultCsn(c) {
  if (!c.def) return '';
  const v = c.def.startsWith("'") ? `'${c.def.slice(1, -1).replace(/''/g, "\\'")}'` : c.def;
  return `, default:{val:${v}}`;
}

function source(c) {
  c = full(c);
  const mods = `${c.key ? 'key ' : ''}${c.virtual ? 'virtual ' : ''}`;
  return [
    ...(c.ns ? [`namespace ${c.ns};`, ''] : []),
    ...(c.price ? ['type Amount {', '  value    : Decimal(10,3);', '  currency : String(3);', '}', ''] : []),
    'entity Books {',
    '  key ID   : Integer;',
    `  ${mods}${c.name} : ${c.type}${c.def ? ` default ${c.def}` : ''}${c.notnull ? ' not null' : ''};`,
    ...(c.price ? ['  price    : Amount;'] : []),
    ...(c.author ? ['  author   : Association to Authors;'] : []),
    '}',
    ...(c.author ? ['', 'entity Authors {', '  key ID : Integer;', '  name   : String(111);', '}'] : []),
    ...(c.proj ? ['', `entity ListOfBooks as projection on Books { ID, ${c.name} };`] : []),
  ].join('\n');
}

function columns(c) {
  c = full(c);
  const el = c.virtual ? null : [colName(c.name), `${TYPES[c.type].sql}${defaultSql(c)}${c.notnull || c.key ? ' NOT NULL' : ''}`];
  const cols = [['ID', 'INTEGER NOT NULL'], ...(el ? [el] : [])];
  if (c.price) cols.push(['price_value', 'DECIMAL(10,3)'], ['price_currency', 'NVARCHAR(3)']);
  if (c.author) cols.push(['author_ID', 'INTEGER']);
  const pk = c.key ? `(ID, ${colName(c.name)})` : '(ID)';
  return { cols, pk };
}

const slug = (c) => (n) => (c.ns ? `${c.ns.replace(/\./g, '_')}_${n}` : n);

function ddl(c) {
  c = full(c);
  const T = slug(c);
  const { cols, pk } = columns(c);
  return [
    `CREATE TABLE ${T('Books')} (`,
    ...cols.map(([n, t]) => `  ${n} ${t},`),
    `  PRIMARY KEY${pk}`,
    ');',
    ...(c.author ? ['', `CREATE TABLE ${T('Authors')} (`, '  ID INTEGER NOT NULL,', '  name NVARCHAR(111),', '  PRIMARY KEY(ID)', ');'] : []),
    ...(c.proj ? ['', `CREATE VIEW ${T('ListOfBooks')} AS SELECT ... FROM ${T('Books')};`] : []),
  ].join('\n');
}

function steps(c) {
  c = full(c);
  const q = (n) => (c.ns ? `${c.ns}.${n}` : n);
  const T = slug(c);
  const el = [TYPES[c.type].csn, c.key && 'key:true', c.virtual && 'virtual:true', c.notnull && 'notNull:true'].filter(Boolean).join(', ') + defaultCsn(c);
  const { cols, pk } = columns(c);
  const defs = [c.price && 'type Amount {…}', 'entity Books {…}', c.author && 'entity Authors {…}', ...(c.proj ? ['entity ListOfBooks', '  as projection on Books'] : [])].filter(Boolean);
  const srcTok = { title: 'db/schema.cds', meta: 'CDL', pill: 'schema.cds', lines: [...(c.ns ? [`namespace ${c.ns};`] : []), ...defs] };
  const ghost = { app: { ...srcTok, title: 'Sent' } };
  const csnTok = (lines, em, meta = 'CSN') => ({ title: 'definitions', meta, pill: 'CSN', lines, em, tree: true });
  const books = [`'${q('Books')}': {`, ' kind:"entity", elements:{', '  ID: {type:"cds.Integer", key:true},', `  ${c.name}: {${el}},`];
  if (c.price) books.push(`  price: {type:"${q('Amount')}"},`);
  if (c.author) books.push('  author: {type:"cds.Association",', `   target:"${q('Authors')}"},`);
  books[books.length - 1] = books[books.length - 1].replace(/,$/, ' }}');
  const empty = { db: { rows: [], empty: 'No table yet' } };
  const keys = c.key ? ['ID', colName(c.name)] : ['ID'];
  const rows = cols.map(([n, t]) => ({ column: zw(n), type: t, key: keys.includes(n) ? 'yes' : '' }));
  const virtualRow = c.virtual ? [{ column: zw(c.name), type: 'not stored', key: '' }] : [];
  const S = [];
  S.push({ at: 'app', token: srcTok, tables: empty, file: 'cds', code: [],
    cap: 'Your model is a <code>.cds</code> file written in CDL. Running <code>cds compile</code> or <code>cds deploy</code> hands it to the compiler.',
    simple: 'Your model is a text file that describes your data. You hand it to the compiler.' });
  S.push({ at: 'csn', token: csnTok(['{ definitions: {', c.ns ? `  '${c.ns}.…'` : '  …', '} }'], [1]), ghosts: ghost, notes: { csn: c.ns ? 'Reads the namespace' : 'No namespace' }, tables: empty, file: 'cds', code: c.ns ? [1] : [],
    cap: c.ns
      ? `<code>namespace ${esc(c.ns)}</code> prefixes the names of all subsequent definitions. It isn't an object of its own: there's no definition for it in CSN.`
      : 'Without a namespace directive, names stay as written. A CSN model is a dictionary of definitions.',
    simple: c.ns
      ? `The namespace is like a family name: every definition gets <code>${esc(c.ns)}.</code> in front of its name.`
      : 'There is no namespace, so every name stays exactly as you wrote it.' });
  if (c.price) {
    S.push({ at: 'csn', token: csnTok([`'${q('Amount')}': {`, ' kind:"type", elements:{', '  value: {type:"cds.Decimal",', '   precision:10, scale:3},', '  currency: {type:"cds.String",', '   length:3} }}'], [2, 3]), ghosts: ghost, notes: { csn: 'type Amount' }, tables: empty, file: 'cds', code: ['type Amount', 'value', 'currency'],
      cap: 'A type definition becomes an entry in <code>definitions</code>. Built-in types are written with their fully qualified names in CSN: <code>Decimal(10,3)</code> becomes <code>cds.Decimal</code> with <code>precision</code> and <code>scale</code>.',
      simple: 'The type <code>Amount</code> is written down as a small object with its two parts, value and currency.' });
  }
  S.push({ at: 'csn', token: csnTok(books, [3]), ghosts: ghost, notes: { csn: 'entity Books' }, tables: empty, file: 'cds', code: ['entity Books', `${c.name} :`],
    cap: `Entities get <code>kind:"entity"</code>. Your element <code>${esc(c.name)} : ${esc(c.type)}${c.def ? ` default ${esc(c.def)}` : ''}</code> compiles to <code>{${esc(el)}}</code>.${c.price ? ' References to custom types use the target\'s full name.' : ''}`,
    simple: `Books is written down as an entity. Your element <code>${esc(c.name)}</code> keeps its type${c.key ? ', is marked as a key' : ''}${c.virtual ? ', is marked as virtual' : ''}${c.notnull ? ', must not be empty' : ''}${c.def ? ' and gets a default value' : ''}.` });
  if (c.author) {
    const i = books.findIndex((l) => l.includes('author:'));
    S.push({ at: 'csn', token: csnTok(books, [i, i + 1]), ghosts: ghost, notes: { csn: 'entity Books' }, tables: empty, file: 'cds', code: ['author'],
      cap: 'An association is like a scalar type with <code>type:"cds.Association"</code> plus a <code>target</code>. Without an explicit cardinality it is to-one.',
      simple: '<code>author</code> is a link to one author. It is written down as a link with a target: Authors.' });
  }
  if (c.author || c.proj) {
    const lines = [];
    if (c.author) lines.push(`'${q('Authors')}': {kind:"entity",…},`);
    if (c.proj) lines.push(`'${q('ListOfBooks')}': {`, ' kind:"entity", projection:{', `  from: {ref:["${q('Books')}"]},`, '  columns: [ {ref:["ID"]},', `   {ref:["${c.name}"]} ] }}`);
    S.push({ at: 'csn', token: csnTok(lines, lines.map((_, j) => j)), ghosts: ghost, notes: { csn: [c.author && 'Authors', c.proj && 'ListOfBooks'].filter(Boolean).join(', ') }, tables: empty, file: 'cds', code: [c.author && 'entity Authors', c.proj && 'projection on'].filter(Boolean),
      cap: `${c.author ? '<code>Authors</code> compiles the same way. ' : ''}${c.proj ? '<code>as projection on</code> is captured in the <code>projection</code> property, with <code>from</code> and <code>columns</code> as in CQN.' : ''}`,
      simple: `${c.author ? 'Authors is written down the same way. ' : ''}${c.proj ? 'ListOfBooks is a view: it remembers which entity it reads from and which elements it shows.' : ''}` });
  }
  const names = ['Amount', 'Books', 'Authors', 'ListOfBooks'].filter((n) => (n === 'Amount' ? c.price : n === 'Authors' ? c.author : n === 'ListOfBooks' ? c.proj : true));
  const csnGhost = { title: 'CSN', meta: `${names.length} definition${names.length === 1 ? '' : 's'}`, lines: names.map((n) => (c.ns ? `….${n}` : n)) };
  const create = ['CREATE TABLE', `  ${zw(T('Books'))} (`, ...cols.map(([n, t]) => `  ${n} ${t},`), `  PRIMARY KEY${pk}`, ');'];
  const elIdx = c.virtual ? -1 : 3;
  S.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'Books', pill: 'DDL', lines: create, em: elIdx >= 0 ? [1, elIdx] : [1] }, ghosts: { ...ghost, csn: csnGhost }, notes: { sql: 'CREATE TABLE' }, tables: empty, file: 'sql', code: ['CREATE TABLE', c.virtual ? 'PRIMARY KEY' : `  ${colName(c.name)} `],
    cap: `Entities become tables. ${c.ns ? `Dots in names are replaced with underscores: <code>${esc(T('Books'))}</code>. ` : ''}${c.virtual ? `<code>${esc(c.name)}</code> is virtual: it isn't represented in the database schema at all.` : `<code>${esc(c.type)}</code> maps to <code>${esc(TYPES[c.type].sql)}</code> on SQLite.${c.def ? ` The default becomes a <code>DEFAULT ${esc(c.def)}</code> clause, one to one.` : ''}${c.name === 'group' ? ' <code>group</code> is a reserved word in SQL, so CAP escapes it with double quotes.' : ''}`}`,
    simple: `Each entity becomes a table${c.ns ? ', and the dots in its name become underscores' : ''}. ${c.virtual ? `<code>${esc(c.name)}</code> is virtual, so it gets no column at all.` : `<code>${esc(c.name)}</code> becomes a column that holds ${esc(TYPES[c.type].sql)} values.`}` });
  const extra = [];
  if (c.price) extra.push(create.findIndex((l) => l.includes('price_value')), create.findIndex((l) => l.includes('price_currency')));
  if (c.author) extra.push(create.findIndex((l) => l.includes('author_ID')));
  if (extra.length) {
    S.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'Books', pill: 'DDL', lines: create, em: extra }, ghosts: { ...ghost, csn: csnGhost }, notes: { sql: c.price ? 'Flattens' : 'Adds a foreign key' }, tables: empty, file: 'sql', code: [c.price && 'price_value', c.price && 'price_currency', c.author && 'author_ID'].filter(Boolean),
      cap: `${c.price ? 'The struct <code>price</code> is flattened into <code>price_value</code> and <code>price_currency</code>. ' : ''}${c.author ? 'The managed association <code>author</code> adds the foreign key column <code>author_ID</code>.' : ''}`,
      simple: `${c.price ? 'The two parts of the price get one column each. ' : ''}${c.author ? 'The link to the author is stored as the author\'s ID in a column called <code>author_ID</code>.' : ''}` });
  }
  const made = [`CREATE TABLE ${zw(T('Books'))} (…)`];
  if (c.author) made.push(`CREATE TABLE ${zw(T('Authors'))} (…)`);
  if (c.proj) made.push(`CREATE VIEW ${zw(T('ListOfBooks'))} …`);
  const nT = 1 + (c.author ? 1 : 0);
  const summary = `${nT} table${nT === 1 ? '' : 's'}${c.proj ? ', 1 view' : ''}`;
  S.push({ at: 'db', token: { title: 'SQL DDL', meta: 'runs', pill: 'CREATE TABLE', lines: made },
    ghosts: { ...ghost, csn: csnGhost, sql: { title: 'SQL DDL', lines: [summary] } }, active: ['sql'],
    tables: { db: { rows: [...rows, ...virtualRow], fresh: rows.map((r) => r.column), struck: virtualRow.map((r) => r.column), empty: 'No table yet' } }, file: 'sql', code: ['CREATE TABLE', 'CREATE VIEW'],
    cap: `The DDL runs on the database. Table <code>${esc(T('Books'))}</code> now exists with ${cols.length} columns and <code>PRIMARY KEY${esc(pk)}</code>${c.virtual ? `, and no column for virtual <code>${esc(c.name)}</code>` : ''}.${c.author ? ' <code>Authors</code> becomes a table' : ''}${c.proj ? `${c.author ? ' and' : ''} <code>ListOfBooks</code> a view` : ''}${c.author || c.proj ? ' the same way.' : ''}`,
    simple: `The database builds the Books table with ${cols.length} columns. Its key is ${c.key ? `ID and ${esc(c.name)} together` : 'ID'}.` });
  return { steps: S, outcome: `OK: ${T('Books')}, ${cols.length} columns`, summary: `${summary}.` };
}

const INFO = {
  app: { what: 'Your model file. It describes your data in CDL, a language made for people to read: a type, two entities and a view.',
    like: 'A recipe written in plain words, before the kitchen turns it into the real dish.',
    capire: 'Sources are commonly provided in files with <code>.cds</code> extensions and get compiled into CSN representations.', href: `${CAP}cds/cdl` },
  srv: { what: 'The cds compiler. It reads your CDL, writes it down as CSN, and from CSN produces SQL for the database you deploy to.',
    like: 'A translator who first writes a clean copy of your recipe, then translates that copy into the kitchen\'s own language.',
    capire: 'CDS compilation to database-specific DDLs is handled by the <code>cds compile</code> command, which is part of the <code>cds</code> CLI.', code: 'cds compile db/schema.cds --to sql', href: `${CAP}guides/databases/cdl-to-ddl#using-cds-compile-` },
  csn: { what: 'The parse step turns each definition into a plain JavaScript object in CSN. Every other output, like SQL or OData, is made from this.',
    like: 'Copying a handwritten note neatly into a form, one box per piece of information.',
    capire: 'CSN (pronounced as "<em>Season</em>") is a notation for compact representations of CDS models', href: `${CAP}cds/csn` },
  sql: { what: 'The SQL step writes <code>CREATE TABLE</code> and <code>CREATE VIEW</code> statements. Names lose their dots, structs are flattened and associations get foreign key columns.',
    like: 'A builder turning a floor plan into a list of walls to put up.',
    capire: 'Declared entities become tables, projected entities become views', code: 'cds compile db/schema.cds --to sql --dialect sqlite', href: `${CAP}guides/databases/cdl-to-ddl#entities--tables--views` },
  db: { what: 'The database the DDL runs on, SQLite here. After deploying, it holds empty tables shaped like your entities.',
    like: 'An empty filing cabinet, built with one drawer per entity.',
    capire: 'Databases are deployed based on the entity definitions in your CDS models.', href: `${CAP}guides/databases/cdl-to-ddl` },
  table: { what: 'Not data rows: each row here is one column of the new Books table, with its SQL type and whether it is part of the primary key.',
    like: 'The labels printed on the drawers before anything is filed in them.',
    capire: 'Elements with structured types are flattened into their parent entities, with the struct name used as a prefix for the contained elements', href: `${CAP}guides/databases/cdl-to-ddl#flattened-structs` },
};

const ACTORS = (c) => [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.15, min: 210, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.3, info: INFO.srv, stations: [
    { id: 'csn', title: 'parse', code: 'CDL to CSN', does: 'Writes each definition down as CSN', info: INFO.csn },
    { id: 'sql', title: 'to sql', code: 'CSN to SQL DDL', does: 'Turns entities into CREATE statements', info: INFO.sql },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.6, min: 270, inCaption: 'DDL in', outCaption: '', info: INFO.db,
    table: { name: c.ns ? `${c.ns.replace(/\./g, '_')}_Books` : 'Books', key: 'column', columns: ['column', 'type', 'key'], rows: [], info: INFO.table } },
];

/* ----- the lab: validate a full config, or say what to change ----- */
function check(v) {
  const ns = String(v.ns).trim();
  if (ns && !ns.split('.').every((p) => IDENT.test(p))) throw new LabError('Write the namespace as identifiers separated by dots, like capire.bookshop, or leave it empty.');
  const name = String(v.name).trim();
  if (!IDENT.test(name)) throw new LabError('Element names have to comply to /^[$A-Za-z_]\\w*$/: a letter, $ or _ first, then letters, digits or _.');
  const taken = ['ID', ...(v.price ? ['price', 'price_value', 'price_currency'] : []), ...(v.author ? ['author', 'author_ID'] : [])];
  if (taken.includes(name)) throw new LabError(`Books already has ${name} in this model (or a column of that name). Pick another name, or switch that part off.`);
  if (name !== 'group' && UNSURE.has(name.toLowerCase())) throw new LabError(`${name} may be a reserved word in CDS or SQL. capire's example only shows how group is escaped, so try group or a plain name like isbn.`);
  if (!TYPES[v.type]) throw new LabError('Pick a type from the list.');
  if (v.key && v.virtual) throw new LabError('capire shows key and virtual separately, never together. Switch one of them off.');
  const def = String(v.def).trim();
  if (def) {
    const kind = TYPES[v.type].lit;
    if (v.virtual) throw new LabError('A virtual element has no column, so a DEFAULT clause has nowhere to go here. Switch virtual off or clear the default.');
    if (v.notnull || v.key) throw new LabError('capire shows DEFAULT and NOT NULL only in separate examples, so this page can\'t tell their order in the DDL. Switch off not null (and key) to try a default.');
    if (!kind) throw new LabError(`Defaults on ${v.type} aren't modelled here: capire's DDL example only shows DateTime default current_timestamp.`);
    const ok = { str: /^'(?:[^']|'')*'$/, int: /^-?\d+$/, num: /^-?\d+(\.\d+)?$/, bool: /^(true|false)$/ }[kind];
    if (!ok.test(def)) throw new LabError({ str: `A ${v.type} default is a string literal in single quotes, like 'n/a'.`, int: 'An Integer default is a whole number, like 1.', num: 'A Decimal default is a number, like 0.0.', bool: 'A Boolean default is true or false.' }[kind]);
  }
  return { ns, name, type: v.type, key: !!v.key, notnull: !!v.notnull, virtual: !!v.virtual, def, price: !!v.price, author: !!v.author, proj: !!v.proj };
}

const LAB_DEFAULTS = { ns: 'capire.bookshop', name: 'title', type: 'String(111)', def: '', key: false, notnull: true, virtual: false, price: true, author: true, proj: true };
const PRESETS = [
  { label: 'As capire\'s bookshop', values: {}, expect: 'OK: capire_bookshop_Books, 5 columns', note: 'ID, title, the two flattened price columns and the foreign key author_ID.' },
  { label: 'Virtual element', values: { name: 'rating', type: 'Integer', notnull: false, virtual: true }, expect: 'OK: capire_bookshop_Books, 4 columns', note: 'Virtual elements are not represented in the database schema at all.' },
  { label: 'Second key', values: { name: 'isbn', type: 'String', key: true, notnull: false }, expect: 'OK: capire_bookshop_Books, 5 columns', note: 'Both keys go into the PRIMARY KEY constraint, which becomes (ID, isbn).' },
  { label: 'No namespace', values: { ns: '' }, expect: 'OK: Books, 5 columns', note: 'Without a namespace there are no dots, so the table is just Books.' },
  { label: 'Default value', values: { name: 'available', type: 'Boolean', notnull: false, def: 'true' }, expect: 'OK: capire_bookshop_Books, 5 columns', note: 'The default becomes DEFAULT true in the DDL, one to one.' },
  { label: 'No struct, no association', values: { price: false, author: false }, expect: 'OK: capire_bookshop_Books, 2 columns', note: 'Without price and author nothing is flattened and no foreign key is added.' },
  { label: 'Element called group', values: { name: 'group', type: 'String', notnull: false }, expect: 'OK: capire_bookshop_Books, 5 columns', note: 'group is reserved in SQL, so the DDL escapes it as "group".' },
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

  const readCfg = () => full({ ns: nsInput.value.trim(), name: elName.value.trim() || 'title', type: elType.value, ...Object.fromEntries(flags.map((b) => [b.value, b.checked])) });

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  // draw a config: rebuild the flow when the table name changes
  function load(c, built, autoplay) {
    const name = slug(c)('Books');
    if (!flow || name !== tableName) {
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new Flow(host, { actors: ACTORS(c), label: 'Your CDL model travelling through the cds compiler to a database table' });
      tableName = name;
    }
    S = built.steps;
    flow.state = null;
    flow.reserve(S);
    const files = [
      { id: 'cds', label: 'db/schema.cds', lang: 'cds', code: source(c) },
      { id: 'sql', label: 'schema.sql', lang: 'sql', code: ddl(c), caption: 'What cds compile --to sql prints, shortened.' },
    ];
    if (!code) code = codePanel(stage.querySelector('#cdl-code'), files, { label: 'CDL source and DDL' });
    else files.forEach((f) => code.setCode(f.id, f.code));
    const caps = S.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2600, name: 'CDL to the database' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  function setup(autoplay) {
    const c = readCfg();
    load(c, steps(c), autoplay);
  }

  let timer;
  function validate() {
    const ns = nsInput.value.trim();
    const nsOk = ns === '' || ns.split('.').every((p) => IDENT.test(p));
    nsInput.setAttribute('aria-invalid', String(!nsOk));
    nsHint.textContent = nsOk ? (ns ? '' : 'Empty: no namespace directive.') : 'Use identifiers separated by dots, like capire.bookshop.';
    const el = elName.value.trim();
    const reserved = ['ID', 'price', 'author', 'price_value', 'price_currency', 'author_ID'].includes(el);
    const elOk = IDENT.test(el) && !reserved && (el === 'group' || !UNSURE.has(el.toLowerCase()));
    elName.setAttribute('aria-invalid', String(!elOk));
    elHint.textContent = elOk ? '' : reserved ? 'Books already has an element with that name.' : IDENT.test(el) ? 'That may be a reserved word. Try another name.' : 'Identifiers have to comply to /^[$A-Za-z_]\\w*$/.';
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

  mountLab(stage, {
    summary: 'Change the element, its modifiers and the model',
    intro: 'Edit the namespace and one element of Books, give it a default, or take parts of the model out. Run it to see the CSN, the DDL and the table the compiler makes.',
    fields: [
      { id: 'ns', label: 'Namespace', type: 'text', hint: 'Empty for none' },
      { id: 'name', label: 'Element name', type: 'text' },
      { id: 'type', label: 'Type', type: 'select', options: Object.keys(TYPES) },
      { id: 'def', label: 'Default value', type: 'text', hint: "Empty for none, or like 'n/a', 1, true" },
      { id: 'key', label: '<code>key</code>', type: 'toggle' },
      { id: 'notnull', label: '<code>not null</code>', type: 'toggle' },
      { id: 'virtual', label: '<code>virtual</code>', type: 'toggle' },
      { id: 'price', label: 'Keep the struct <code>price : Amount</code>', type: 'toggle' },
      { id: 'author', label: 'Keep <code>author : Association to Authors</code>', type: 'toggle' },
      { id: 'proj', label: 'Keep the projection <code>ListOfBooks</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'cdl-ns', title: 'Name the table my_shop_Books',
        task: 'Change the model so that the Books table is called <code>my_shop_Books</code>.',
        start: {}, outcome: 'OK: my_shop_Books, 5 columns',
        hint: 'The table name comes from the fully qualified name of the entity.',
        solution: { ns: 'my.shop' },
        done: 'A <code>namespace</code> prefixes the names of all subsequent definitions, and dots in names become underscores in the database: <code>my.shop.Books</code> becomes <code>my_shop_Books</code>.' },
      { id: 'cdl-virtual', title: 'An element without a column',
        task: 'Keep <code>price</code> and <code>author</code> in the model, but end up with only 4 columns in the table.',
        start: {}, outcome: 'OK: capire_bookshop_Books, 4 columns',
        check: (v) => (v.price && v.author ? true : 'Keep the struct price and the association author.'),
        hint: 'One modifier keeps an element out of persistent artifacts.',
        solution: { virtual: true, notnull: false },
        done: 'capire: the <code>virtual</code> keyword "indicates that this element isn\'t added to persistent artifacts, that is, tables or views in SQL databases."' },
      { id: 'cdl-key', title: 'A two-part primary key',
        task: 'Add an element <code>isbn : String</code> to Books that becomes part of the primary key, next to <code>ID</code>.',
        start: {},
        check: (v, r) => (String(v.name).trim() === 'isbn' && v.key && v.type === 'String' ? (r.steps.some((s) => (s.cap || '').includes('PRIMARY KEY(ID, isbn)')) ? true : 'Not yet.') : 'Name the element isbn, type String, and mark it key.'),
        hint: 'Use the key modifier.',
        solution: { name: 'isbn', type: 'String', key: true, notnull: false },
        done: 'Entities "usually contain one or more designated primary key elements". Both keys go into the table\'s <code>PRIMARY KEY</code>, and a key column is <code>NOT NULL</code>.' },
    ],
    run: (v) => steps(check(v)),
    onRun(r, v) { load(check(v), r, true); },
    onReset() { setup(false); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You add <code>namespace my.shop;</code>. What is the table for <code>Books</code> called?', options: ['<code>Books</code>', '<code>my_shop_Books</code>', '<code>my.shop.Books</code>'], answer: 1,
      why: 'Qualified names get their dots replaced with underscores, which capire calls slugification: <code>my.shop.Books</code> becomes <code>my_shop_Books</code>.' },
    { q: 'An element is declared <code>virtual</code>. Which column does the table get for it?', options: ['A column that is always null', 'No column at all', 'A column marked virtual'], answer: 1,
      why: 'Virtual elements are not represented in the database schema at all. They exist only at the CAP runtime layer.' },
    { q: '<code>price : Amount</code> is a struct with <code>value</code> and <code>currency</code>. What does the table get?', options: ['One column <code>price</code>', 'Columns <code>price_value</code> and <code>price_currency</code>', 'A second table'], answer: 1,
      why: 'Elements with structured types are flattened into their parent entities, with the struct name used as a prefix for the contained elements.' },
    { q: 'Is a <code>namespace</code> a definition of its own in CSN?', options: ['Yes, with kind "namespace"', 'No, it only prefixes the names'], answer: 1,
      why: 'capire: a namespace is not an object of its own. There is no corresponding definition in CSN.' },
    { q: 'A view selects <code>genre : Genre</code> from <code>Books</code>. Where does <code>genre</code> inherit its annotations from?', options: ['From Books:genre', 'From type Genre: the explicit cast cuts off the inheritance from Books'], answer: 1,
      why: 'capire: an explicit cast in the select clause cuts off the inheritance; <code>BooksList.genre</code> would inherit from type <code>Genre</code>.' },
    { q: 'Two projections on <code>my.Books</code> are in one service. How do you tell auto-redirection which one to use?', options: ['<code>@cds.redirection.target: true</code> on the preferred one', '<code>@cds.autoexpose</code> on the preferred one'], answer: 0,
      why: 'The boolean annotation <code>@cds.redirection.target</code> with value <code>true</code> makes an entity a preferred redirection target; <code>false</code> excludes it. <code>redirected to</code> also resolves the ambiguity.' },
    { q: '<code>Foo</code> has <code>@anArray: [3, 4]</code>. What does <code>annotate Foo with @anArray: [1, 2, ...];</code> give?', options: ['<code>[1, 2]</code>: the new value overwrites the array', '<code>[1, 2, 3, 4]</code>: the ellipsis stands for the existing entries', '<code>[3, 4, 1, 2]</code>'], answer: 1,
      why: 'capire: the <em>ellipsis</em> syntax allows to insert new values before or after the existing entries, instead of overwriting the complete array. <code>[1, 2, ...]</code> prepends: <code>[1, 2, 3, 4]</code>.' },
  ], { href: `${CAP}cds/cdl` });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
