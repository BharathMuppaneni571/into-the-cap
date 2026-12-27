// Scene for Schema Notation (CSN) (capire, cds/csn).
// The developer's terminal compiles a small CDL model; the compiler parses it into CSN, whose
// definitions (or, for a parsed-only model, extensions) land in a table; then the model is
// printed as JSON or YAML. The CSN shown in plain JavaScript notation is copied from the
// examples on capire's CSN page; the CDL is the equivalent source of each example.

import { mountFlowStage, TERMINAL, DOC } from './in-a-nutshell.js';

/* ----- the six examples ----- */
const EX = {
  types: {
    label: 'Type definitions',
    cdl: `type scalar.type : String(3);
type struct.type {
  foo : Integer;
}
type arrayed.type : many Integer;
type Rating : Decimal enum {
  low = 0; medium = 50; high = 100;
}`,
    js: `({definitions: {
  'scalar.type': {type:"cds.String", length:3 },
  'struct.type': {elements:{'foo': {type:"cds.Integer"}}},
  'arrayed.type': {items:{type:"cds.Integer"}},
  'Rating': {type:"cds.Decimal", enum:{
    'low': {val:0},
    'medium': {val:50},
    'high': {val:100}
  }}
}})`,
    csn: { definitions: {
      'scalar.type': { type: 'cds.String', length: 3 },
      'struct.type': { elements: { foo: { type: 'cds.Integer' } } },
      'arrayed.type': { items: { type: 'cds.Integer' } },
      Rating: { type: 'cds.Decimal', enum: { low: { val: 0 }, medium: { val: 50 }, high: { val: 100 } } },
    } },
    rows: [['definitions', 'scalar.type', 'type', 'type, length'], ['definitions', 'struct.type', 'type', 'elements'], ['definitions', 'arrayed.type', 'type', 'items'], ['definitions', 'Rating', 'type', 'type, enum']],
    parse: ['scalar.type', 'struct.type', 'arrayed.type', 'Rating'],
    cap: 'Each entry in <code>definitions</code> is essentially a type definition. Scalar types have <code>type</code>; structured types are signified by <code>elements</code>, arrayed types by <code>items</code>, enumeration types by <code>enum</code>.',
    extra: { hi: ['struct.type', 'arrayed.type'], code: ["'struct.type'", "'arrayed.type'"], cap: 'There is no property saying "structured" or "arrayed": the presence of <code>elements</code> or <code>items</code> is the signal. <code>kind:"type"</code> is optional for types.' },
  },
  entity: {
    label: 'Entity definitions',
    cdl: `type Currency : String(3);
type Amount {
  value    : Decimal(11,3);
  currency : Currency;
}
entity Products {
  key ID  : Integer;
  title   : String not null;
  virtual price : Amount;
}`,
    js: `({definitions:{
  'Currency': {type:"cds.String", length:3},
  'Amount': {elements:{
    'value': {type:"cds.Decimal", precision:11, scale:3},
    'currency': {type:"Currency"},
  }},
  'Products': {kind:"entity", elements:{
    'ID': {type:"cds.Integer", key:true},
    'title': {type:"cds.String", notNull:true},
    'price': {type:"Amount", virtual:true},
  }}
}})`,
    csn: { definitions: {
      Currency: { type: 'cds.String', length: 3 },
      Amount: { elements: { value: { type: 'cds.Decimal', precision: 11, scale: 3 }, currency: { type: 'Currency' } } },
      Products: { kind: 'entity', elements: { ID: { type: 'cds.Integer', key: true }, title: { type: 'cds.String', notNull: true }, price: { type: 'Amount', virtual: true } } },
    } },
    rows: [['definitions', 'Currency', 'type', 'type, length'], ['definitions', 'Amount', 'type', 'elements'], ['definitions', 'Products', 'entity', 'elements']],
    parse: ['Currency', 'Amount', 'Products'],
    cap: 'Entities are structured types with <code>kind:"entity"</code>. <code>Products</code> refers to the custom type <code>Amount</code> by its name, exactly as it is cased.',
    extra: { hi: ['Products'], code: ["key:true", 'notNull:true', 'virtual:true'], cap: 'Elements of entities can carry the boolean properties <code>key</code> (part of the primary key), <code>notNull</code> (as in SQL) and <code>virtual</code> (ignored in generic persistence mapping).' },
  },
  assoc: {
    label: 'Associations',
    cdl: `entity Books {
  key ID : Integer;
  author : Association to Authors;
}
entity Authors {
  key ID : Integer;
  books  : Association to many Books
           on books.author = $self;
}`,
    js: `({definitions:{
  'Books': { kind:"entity", elements:{
    'author': { type:"cds.Association", target:"Authors" },
  }},
  'Authors': { kind:"entity", elements:{
    'books': { type:"cds.Association", target:"Books", cardinality:{max:"*"},
      on: [{ref:['books', 'author']}, '=', {ref:['$self']}]
    },
  }}
}})`,
    csn: { definitions: {
      Books: { kind: 'entity', elements: { ID: { type: 'cds.Integer', key: true }, author: { type: 'cds.Association', target: 'Authors' } } },
      Authors: { kind: 'entity', elements: { ID: { type: 'cds.Integer', key: true }, books: { type: 'cds.Association', target: 'Books', cardinality: { max: '*' }, on: [{ ref: ['books', 'author'] }, '=', { ref: ['$self'] }] } } },
    } },
    rows: [['definitions', 'Books', 'entity', 'author: target'], ['definitions', 'Authors', 'entity', 'books: target, cardinality, on']],
    parse: ['Books', 'Authors'],
    cap: 'Associations are like scalar type definitions, with <code>type</code> <code>cds.Association</code> or <code>cds.Composition</code> and a <code>target</code>. <code>author</code> is a basic to-one association.',
    extra: { hi: ['Authors'], code: ['cardinality:{max:"*"}', "on: [{ref:['books', 'author']}"], cap: '<code>to many</code> becomes <code>cardinality:{max:"*"}</code>. The <code>on</code> condition makes it an unmanaged association; it\'s stored as an expression of refs and operators.' },
  },
  annot: {
    label: 'Annotations',
    cdl: `@title:'Mitarbeiter' @readonly
entity Employees {
  firstname : String @title:'Vorname';
  surname   : String @title:'Nachname';
}`,
    js: `({definitions:{
  'Employees': {kind:"entity",
    '@title':"Mitarbeiter",
    '@readonly':true,
    elements:{
      'firstname': {type:"cds.String", '@title':"Vorname"},
      'surname': {type:"cds.String", '@title':"Nachname"},
    }
  },
}})`,
    csn: { definitions: {
      Employees: { kind: 'entity', '@title': 'Mitarbeiter', '@readonly': true, elements: { firstname: { type: 'cds.String', '@title': 'Vorname' }, surname: { type: 'cds.String', '@title': 'Nachname' } } },
    } },
    rows: [['definitions', 'Employees', 'entity', '@title, @readonly, elements']],
    parse: ['Employees'],
    cap: 'Annotations are represented as properties, prefixed with <code>@</code>: <code>\'@title\'</code> and <code>\'@readonly\'</code> sit right next to <code>kind</code>.',
    extra: { hi: ['Employees'], code: ["'firstname'", "'surname'"], cap: 'Element annotations go on the elements the same way. <code>@readonly</code> without a value becomes <code>true</code>.' },
  },
  view: {
    label: 'Views and projections',
    cdl: `entity Bar {
  key ID : Integer;
  title  : String;
  price  : Decimal;
}
entity Foo as select from Bar { title, price };
entity Baz as projection on Bar { * };`,
    js: `({definitions:{
  'Foo': { kind:"entity", query: {
    SELECT:{
      from: {ref:['Bar']},
      columns: [ {ref:['title']}, {ref:['price']} ]
    }
  }},
  'Baz': { kind: "entity",
    projection: {
      from: { ref: ['Bar'] },
      columns: [ '*' ]
    }
  }
}})`,
    csn: { definitions: {
      Bar: { kind: 'entity', elements: { ID: { type: 'cds.Integer', key: true }, title: { type: 'cds.String' }, price: { type: 'cds.Decimal' } } },
      Foo: { kind: 'entity', query: { SELECT: { from: { ref: ['Bar'] }, columns: [{ ref: ['title'] }, { ref: ['price'] }] } } },
      Baz: { kind: 'entity', projection: { from: { ref: ['Bar'] }, columns: ['*'] } },
    } },
    rows: [['definitions', 'Bar', 'entity', 'elements'], ['definitions', 'Foo', 'entity', 'query'], ['definitions', 'Baz', 'entity', 'projection']],
    parse: ['Bar', 'Foo', 'Baz'],
    cap: 'Views are entities defined as projections on underlying entities. <code>Foo</code> keeps its query in <code>query</code>, parsed into CQN.',
    extra: { hi: ['Baz'], code: ['projection: {', "columns: [ '*' ]"], cap: 'Use <code>projection</code> if you don\'t need the full power of SQL: it\'s equivalent to <code>query.SELECT</code>. In both, <code>elements</code> is optional: omitted and inferred.' },
  },
  extend: {
    label: 'Extensions',
    cdl: `extend Foo with @foo {
  bar : String @bar;
}
annotate Foo with @foo;`,
    js: `csn = { extensions:[
  // extend Foo with @foo { ..., bar: String; }
  {
    extend: "Foo",
    '@foo': true,
    elements: {
      // adds a new element 'bar'
      bar: { type: "cds.String", '@bar': true },
    }
  },
  // annotate Foo with @foo;
  { annotate:"Foo", '@foo':true },
]}`,
    csn: { extensions: [
      { extend: 'Foo', '@foo': true, elements: { bar: { type: 'cds.String', '@bar': true } } },
      { annotate: 'Foo', '@foo': true },
    ] },
    rows: [['extensions', 'Foo', 'extend', '@foo, elements'], ['extensions', 'Foo', 'annotate', '@foo']],
    parse: ['extend Foo', 'annotate Foo'],
    cap: 'In parsed-only models, the top-level property <code>extensions</code> holds an array of unapplied extensions or annotations. They have no names, so they don\'t go into <code>definitions</code>.',
    extra: { hi: ['Foo:extend'], code: ['extend: "Foo"', "bar: { type:"], cap: '<code>{ extend:&lt;target&gt;, … }</code> adds elements to an existing definition; <code>{ annotate:&lt;target&gt;, … }</code> adds or overrides annotations of the target.' },
  },
};

/* ----- printing a CSN object as JSON or YAML ----- */
function flat(v) {
  if (Array.isArray(v)) return `[${v.map(flat).join(', ')}]`;
  if (v && typeof v === 'object') { const e = Object.entries(v); return e.length ? `{ ${e.map(([k, x]) => `"${k}": ${flat(x)}`).join(', ')} }` : '{}'; }
  return JSON.stringify(v);
}
function json(v, ind = '') {
  const f = flat(v);
  if (f.length <= 52 || v === null || typeof v !== 'object') return f;
  const ni = `${ind}  `;
  if (Array.isArray(v)) return `[\n${v.map((x) => ni + json(x, ni)).join(',\n')}\n${ind}]`;
  return `{\n${Object.entries(v).map(([k, x]) => `${ni}"${k}": ${json(x, ni)}`).join(',\n')}\n${ind}}`;
}
const yq = (s) => (typeof s === 'string' && !/^[A-Za-z_$][\w.$-]*$/.test(s) ? `'${s}'` : String(s));
function yflow(v) {
  if (Array.isArray(v)) return `[${v.map(yflow).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${yq(k)}: ${yflow(x)}`).join(', ')}}`;
  return yq(v);
}
function yaml(v, ind = '') {
  const out = [];
  if (Array.isArray(v)) {
    v.forEach((x) => {
      const inner = yaml(x, `${ind}  `).split('\n');
      out.push(`${ind}- ${inner[0].trimStart()}`, ...inner.slice(1));
    });
    return out.join('\n');
  }
  Object.entries(v).forEach(([k, x]) => {
    const f = yflow(x);
    if (typeof x !== 'object' || x === null || f.length + k.length + ind.length <= 50) out.push(`${ind}${yq(k)}: ${f}`);
    else out.push(`${ind}${yq(k)}:`, yaml(x, `${ind}  `));
  });
  return out.join('\n');
}
const print = (ex, fmt) => (fmt === 'yaml' ? yaml(ex.csn) : json(ex.csn));

/* ----- the flow ----- */
const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Your terminal', sub: 'cds compile', outCaption: 'Compiles a model', inCaption: 'Prints the CSN', grow: 1.15, min: 220 },
  { id: 'cds', kind: 'service', title: 'cds compiler', sub: 'CDL in, CSN out', grow: 1.25, stations: [
    { id: 'parse', title: 'parse', code: 'CDL to CSN' },
    { id: 'print', title: 'print', code: '--to json | yaml', lane: 'out' },
  ] },
  { id: 'csn', kind: 'db', title: 'CSN model', sub: 'plain objects', grow: 2.4, min: 300, inCaption: 'Definitions in', outCaption: 'Serialized',
    table: { name: 'csn', key: 'k', columns: ['in', 'name', 'kind', 'signified by'], rows: [] } },
];

// a compact view of the CSN for the travelling card: each entry with its property names
const outline = (ex) => (ex.csn.definitions
  ? Object.entries(ex.csn.definitions).map(([n, d]) => `'${n}': {${Object.keys(d).join(', ')}}`)
  : ex.csn.extensions.map((e) => `{${Object.entries(e).map(([p, v]) => (typeof v === 'string' ? `${p}:"${v}"` : p)).join(', ')}}`));
const firstLines = (s, n = 9) => { const l = s.split('\n'); return l.length > n ? [...l.slice(0, n - 1), '…'] : l; };

function steps(k, fmt) {
  const ex = EX[k];
  const rows = ex.rows.map(([inn, name, kind, by]) => ({ k: k === 'extend' ? `${name}:${kind}` : name, in: inn, name, kind, 'signified by': by }));
  const keys = rows.map((r) => r.k);
  const T = (x = {}) => ({ csn: { rows, ...x } });
  const none = { csn: { rows: [], empty: 'No model yet' } };
  const out = print(ex, fmt);
  const cmd = `cds compile model.cds --to ${fmt}`;
  const S = [];
  S.push({ at: 'dev', token: { title: 'model.cds', meta: 'CDL', pill: 'model.cds', lines: firstLines(ex.cdl, 7) }, tables: none, file: 'cdl', code: [1],
    cap: `You compile a small CDL model, ${ex.label.toLowerCase()}, with <code>${cmd}</code>.` });
  const g = { dev: { title: 'Ran', meta: 'terminal', lines: [cmd] } };
  S.push({ at: 'parse', token: { title: 'parsed', meta: k === 'extend' ? 'extensions' : 'definitions', pill: 'parse', lines: ex.parse }, ghosts: g, tables: none, file: 'cdl', code: ex.cdl.split('\n').map((_, i) => i + 1).filter((i) => !/^\s*[}]?\s*$/.test(ex.cdl.split('\n')[i - 1])),
    cap: 'The compiler parses the CDL source. CSN, pronounced "Season", is a notation for compact representations of CDS models: plain objects, a perfect source to generate target models from.' });
  S.push({ at: 'csn', token: { title: k === 'extend' ? 'extensions' : 'definitions', meta: 'CSN', pill: 'CSN', lines: outline(ex) }, ghosts: g, tables: T({ fresh: keys }), file: 'js', code: [2],
    cap: `${ex.cap} The card lists each entry with its properties; the CSN tab has it in full.` });
  S.push({ at: 'csn', token: { title: k === 'extend' ? 'extensions' : 'definitions', meta: 'CSN', pill: 'CSN', lines: outline(ex) }, ghosts: g, tables: T({ hi: ex.extra.hi }), file: 'js', code: ex.extra.code,
    cap: ex.extra.cap });
  S.push({ at: 'print', token: { title: fmt === 'yaml' ? 'YAML' : 'JSON', meta: `--to ${fmt}`, pill: fmt === 'yaml' ? 'YAML' : 'JSON', lines: firstLines(out, 7) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} ${k === 'extend' ? 'extensions' : 'definitions'}`] } }, tables: T(), file: 'out', code: [],
    cap: fmt === 'yaml' ? 'The same model can be written in YAML. Literals are as in JSON: numbers, strings, <code>true</code>, <code>false</code>, <code>null</code>.' : 'The same model, serialized as JSON. Standard literals are represented as in JSON.' });
  S.push({ at: 'dev:back', token: { title: 'terminal', meta: fmt, pill: 'printed', lines: firstLines(out, 10) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} ${k === 'extend' ? 'extensions' : 'definitions'}`] } }, tables: T(), file: 'out', code: [],
    cap: 'The terminal prints the CSN. All references, in <code>type</code> or <code>target</code>, use exactly the same casing as the names they refer to. Switch the format or the example to compare.' });
  return S;
}

export function mountCsn(stage) {
  let fmt = 'json';
  let k = 'types';
  const fmtGroup = stage.querySelector('#csn-fmt');
  const outFile = () => ({ id: 'out', label: fmt === 'yaml' ? 'output (YAML)' : 'output (JSON)', lang: 'js', code: print(EX[k], fmt) });
  const ctl = mountFlowStage(stage, {
    flow: '#csn-flow', choices: '#csn-choices', code: '#csn-code', codeLabel: 'Model source, CSN and output',
    files: [
      { id: 'cdl', label: 'model.cds', lang: 'cds', code: EX[k].cdl },
      { id: 'js', label: 'CSN', lang: 'js', code: EX[k].js, caption: "As on capire's CSN page, in plain JavaScript notation." },
      outFile(),
    ],
    actors: () => ACTORS, steps: (x) => steps(x, fmt), keys: Object.keys(EX), start: k,
    reserve: (x) => [...steps(x, 'json'), ...steps(x, 'yaml')],
    skins: { dev: { icon: TERMINAL }, csn: { icon: DOC, cls: 'gs-box' } }, scroll: true,
    onChoose: (key, code) => {
      k = key;
      code.setCode('cdl', EX[k].cdl);
      code.setCode('js', EX[k].js);
      code.setCode('out', print(EX[k], fmt));
    },
    label: 'Your CDL model travelling through the compiler into CSN and out as JSON or YAML', name: 'CSN flow',
  });
  const outTab = stage.querySelector('#csn-code [role="tab"]:last-of-type');
  const syncTab = () => { if (outTab) outTab.textContent = fmt === 'yaml' ? 'output (YAML)' : 'output (JSON)'; };
  fmtGroup?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    fmtGroup.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fmt = b.dataset.v;
    syncTab();
    ctl.code.setCode('out', print(EX[k], fmt));
    ctl.choose(k);
  });
  return ctl;
}
