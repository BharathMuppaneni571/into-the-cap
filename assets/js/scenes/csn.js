// Scene for Schema Notation (CSN) (capire, cds/csn).
// The developer's terminal compiles a small CDL model; the compiler parses it into CSN, whose
// definitions (or, for a parsed-only model, extensions) land in a table; then the model is
// printed as JSON or YAML. The CSN shown in plain JavaScript notation is copied from the
// examples on capire's CSN page; the CDL is the equivalent source of each example.

import { mountFlowStage, TERMINAL, DOC } from './in-a-nutshell.js';
import { LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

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
const CSN = 'https://cap.cloud.sap/docs/cds/csn';
const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Your terminal', sub: 'cds compile', outCaption: 'Compiles a model', inCaption: 'Prints the CSN', grow: 1.15, min: 220,
    info: { what: 'Where you run <code>cds compile</code> on a small CDL model and see the CSN it produces.',
      like: 'Handing a hand-written recipe to someone who types it up in a fixed format.', href: CSN } },
  { id: 'cds', kind: 'service', title: 'cds compiler', sub: 'CDL in, CSN out', grow: 1.25,
    info: { what: 'The CDS compiler. It reads models written in CDL and produces CSN, the same model as plain objects.',
      like: 'A translator from a language people write easily into a form machines read easily.',
      capire: 'CSN (pronounced as "<em>Season</em>") is a notation for compact representations of CDS models …', href: CSN },
    stations: [
      { id: 'parse', title: 'parse', code: 'CDL to CSN', does: 'Turns the CDL into CSN definitions',
        info: { what: 'The CDL source is parsed. Each named thing becomes an entry in <code>definitions</code>; unapplied <code>extend</code> and <code>annotate</code> go into <code>extensions</code>.',
          like: 'Sorting a pile of notes into labelled folders.', capire: 'Each entry in the <code>definitions</code> dictionary is essentially a type definition.', href: `${CSN}#definitions` } },
      { id: 'print', title: 'print', code: '--to json | yaml', lane: 'out', does: 'Writes the CSN out as JSON or YAML',
        info: { what: 'The CSN object is written out as JSON or as YAML. Both hold exactly the same model.',
          like: 'The same story printed in two different fonts.', capire: 'Standard literals are represented as in JSON:', href: `${CSN}#literals` } },
    ] },
  { id: 'csn', kind: 'db', title: 'CSN model', sub: 'plain objects', grow: 2.4, min: 300, inCaption: 'Definitions in', outCaption: 'Serialized',
    info: { what: 'The compiled model: plain JavaScript objects with the properties <code>definitions</code> and <code>extensions</code>, among others.',
      like: 'A filing cabinet with one card per definition.', capire: 'All properties are optional', href: `${CSN}#anatomy` },
    table: { name: 'csn', key: 'k', columns: ['in', 'name', 'kind', 'signified by'], rows: [],
      info: { what: 'One row per entry: where it lives, its name, its kind, and the properties that tell what it is, like <code>elements</code> for a structured type.',
        like: 'Labels on each card that say what kind of thing it is.', capire: 'Structured types are signified by the presence of an <code>elements</code> property.', href: `${CSN}#structured-types` } } },
];

// a compact view of the CSN for the travelling card: each entry with its property names
const outline = (ex) => (ex.csn.definitions
  ? Object.entries(ex.csn.definitions).map(([n, d]) => `'${n}': {${Object.keys(d).join(', ')}}`)
  : ex.csn.extensions.map((e) => `{${Object.entries(e).map(([p, v]) => (typeof v === 'string' ? `${p}:"${v}"` : p)).join(', ')}}`));
const firstLines = (s, n = 9) => { const l = s.split('\n'); return l.length > n ? [...l.slice(0, n - 1), '…'] : l; };


const EX_SIMPLE = {
  types: ['Each type becomes an entry. Its properties say what it is: plain, a group of fields, a list, or a fixed set of choices.', 'Nothing says "this is a group" or "this is a list": having elements or items is the sign.'],
  entity: ['Products is an entity: a structured type marked with kind "entity". It uses the Amount type by its exact name.', 'Fields can be marked as key, not null, or virtual.'],
  assoc: ['A link to another entity is written as a type with a target.', '"to many" becomes a cardinality, and the on condition is stored as a small expression.'],
  annot: ['Annotations become properties that start with @, right next to the others.', 'Field annotations work the same way. An annotation without a value becomes true.'],
  view: ['A view keeps its query as an object, under query.', 'A projection is the simpler form, kept under projection.'],
  extend: ['Extensions have no names of their own, so they go into a list, not into definitions.', 'extend adds fields to something; annotate adds notes to it.'],
};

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
    cap: `You compile a small CDL model, ${ex.label.toLowerCase()}, with <code>${cmd}</code>.`, simple: 'You ask the compiler to turn your small model into CSN.' });
  const g = { dev: { title: 'Ran', meta: 'terminal', lines: [cmd] } };
  S.push({ at: 'parse', token: { title: 'parsed', meta: k === 'extend' ? 'extensions' : 'definitions', pill: 'parse', lines: ex.parse }, ghosts: g, tables: none, file: 'cdl', code: ex.cdl.split('\n').map((_, i) => i + 1).filter((i) => !/^\s*[}]?\s*$/.test(ex.cdl.split('\n')[i - 1])),
    cap: 'The compiler parses the CDL source. CSN, pronounced "Season", is a notation for compact representations of CDS models: plain objects, a perfect source to generate target models from.', simple: 'The compiler reads your model and turns it into plain data objects.' });
  S.push({ at: 'csn', token: { title: k === 'extend' ? 'extensions' : 'definitions', meta: 'CSN', pill: 'CSN', lines: outline(ex) }, ghosts: g, tables: T({ fresh: keys }), file: 'js', code: [2],
    cap: `${ex.cap} The card lists each entry with its properties; the CSN tab has it in full.`, simple: EX_SIMPLE[k][0] });
  S.push({ at: 'csn', token: { title: k === 'extend' ? 'extensions' : 'definitions', meta: 'CSN', pill: 'CSN', lines: outline(ex) }, ghosts: g, tables: T({ hi: ex.extra.hi }), file: 'js', code: ex.extra.code,
    cap: ex.extra.cap, simple: EX_SIMPLE[k][1] });
  S.push({ at: 'print', token: { title: fmt === 'yaml' ? 'YAML' : 'JSON', meta: `--to ${fmt}`, pill: fmt === 'yaml' ? 'YAML' : 'JSON', lines: firstLines(out, 7) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} ${k === 'extend' ? 'extensions' : 'definitions'}`] } }, tables: T(), file: 'out', code: [],
    cap: fmt === 'yaml' ? 'The same model can be written in YAML. Literals are as in JSON: numbers, strings, <code>true</code>, <code>false</code>, <code>null</code>.' : 'The same model, serialized as JSON. Standard literals are represented as in JSON.', simple: fmt === 'yaml' ? 'The same model is written out as YAML, a format with fewer brackets.' : 'The same model is written out as JSON.' });
  S.push({ at: 'dev:back', token: { title: 'terminal', meta: fmt, pill: 'printed', lines: firstLines(out, 10) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} ${k === 'extend' ? 'extensions' : 'definitions'}`] } }, tables: T(), file: 'out', code: [],
    cap: 'The terminal prints the CSN. All references, in <code>type</code> or <code>target</code>, use exactly the same casing as the names they refer to. Switch the format or the example to compare.', simple: 'The terminal shows the result. Names must be written with exactly the same capital letters everywhere.' });
  return S;
}

/* ----- lab: write CSN yourself, the rules of capire's CSN page check it ----- */
const BUILTIN = ['UUID', 'Boolean', 'Integer', 'Int16', 'Int32', 'Int64', 'UInt8', 'Decimal', 'Double', 'Date', 'Time', 'DateTime', 'Timestamp', 'String', 'Binary', 'Vector', 'LargeBinary', 'LargeString', 'Map', 'Association', 'Composition'];
const DEF_PROPS = ['kind', 'type', 'length', 'precision', 'scale', 'elements', 'items', 'enum', 'target', 'cardinality', 'on', 'keys', 'query', 'projection', 'includes', 'default', 'localized', 'doc'];
const EL_PROPS = ['kind', 'type', 'length', 'precision', 'scale', 'elements', 'items', 'enum', 'target', 'cardinality', 'on', 'keys', 'key', 'notNull', 'virtual', 'default', 'localized', 'doc'];
const KINDS = ['context', 'service', 'entity', 'type', 'action', 'function', 'annotation'];
class Invalid extends Error {}
const wrapWords = (t, n = 28) => t.split(' ').reduce((ls, w) => { const l = ls[ls.length - 1]; if (l !== undefined && (`${l} ${w}`).length <= n) ls[ls.length - 1] = `${l} ${w}`; else ls.push(w); return ls; }, []);
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

function nameProblem(n) {
  if (!n) return 'is empty';
  if (/^(\.|::)|(\.|::)$/.test(n)) return 'starts or ends with . or ::';
  if (n.includes('..') || n.includes(':::')) return 'contains .. or :::';
  if (n.split('::').length > 2) return 'contains :: more than once';
  return null;
}

function checkCsn(csn) {
  if (!isObj(csn)) throw new LabError('The CSN must be one JSON object, like { "definitions": { … } }.');
  const top = Object.keys(csn).filter((x) => !['definitions', 'extensions'].includes(x));
  if (top.length) throw new LabError(`This lab models definitions and extensions only, not ${top.join(', ')}.`);
  const defs = csn.definitions ?? {};
  const exts = csn.extensions ?? [];
  if (!isObj(defs)) throw new LabError('definitions must be an object whose keys are the names.');
  if (!Array.isArray(exts)) throw new LabError('extensions must be an array.');
  if (!Object.keys(defs).length && !exts.length) throw new LabError('Add at least one definition or extension.');
  const names = Object.keys(defs);
  const ref = (r, where) => {
    if (typeof r !== 'string') throw new LabError(`${where}: a reference must be a string, like "cds.Integer".`);
    if (r.startsWith('cds.')) {
      if (BUILTIN.includes(r.slice(4))) return;
      const ci = BUILTIN.find((b) => b.toLowerCase() === r.slice(4).toLowerCase());
      if (ci) throw new Invalid(`reference casing differs (${r}, cds.${ci})`);
      throw new LabError(`${where}: ${r} isn't one of the built-in types this lab knows.`);
    }
    if (names.includes(r)) return;
    const ci = names.find((n) => n.toLowerCase() === r.toLowerCase());
    if (ci) throw new Invalid(`reference casing differs (${r}, ${ci})`);
    if (BUILTIN.includes(r)) throw new Invalid(`built-in types need fully qualified names (${r} → cds.${r})`);
    throw new LabError(`${where}: ${r} isn't defined in this model. Imports with requires aren't modelled here.`);
  };
  const checkType = (d, where, isEl) => {
    const allowed = isEl ? EL_PROPS : DEF_PROPS;
    const extra = Object.keys(d).filter((p) => !p.startsWith('@') && !allowed.includes(p));
    if (extra.length) throw new LabError(`${where}: the property ${extra.join(', ')} isn't modelled here.`);
    if (isEl && 'kind' in d) throw new Invalid('kind is always omitted for elements');
    if ('type' in d) ref(d.type, where);
    if (['cds.Association', 'cds.Composition'].includes(d.type)) {
      if (!('target' in d)) throw new LabError(`${where}: an association needs a target.`);
      ref(d.target, where);
    } else if ('target' in d) throw new LabError(`${where}: target only goes with cds.Association or cds.Composition.`);
    if ('elements' in d) {
      if (!isObj(d.elements)) throw new LabError(`${where}: elements must be an object.`);
      Object.entries(d.elements).forEach(([n, e]) => {
        if (!isObj(e)) throw new LabError(`${where}.${n} must be an object, like { "type": "cds.String" }.`);
        checkType(e, `${where}.${n}`, true);
      });
    }
    if ('items' in d) { if (!isObj(d.items)) throw new LabError(`${where}: items must be a type definition object.`); checkType(d.items, `${where} items`, true); }
    if ('enum' in d && !isObj(d.enum)) throw new LabError(`${where}: enum must be an object of members.`);
  };
  const rows = [];
  names.forEach((n) => {
    const np = nameProblem(n);
    if (np) throw new Invalid(`name '${n}' ${np}`);
  });
  names.forEach((n) => {
    const d = defs[n];
    if (!isObj(d)) throw new LabError(`${n} must be an object.`);
    if ('kind' in d && !KINDS.includes(d.kind)) throw new Invalid(`kind '${d.kind}' isn't one of ${KINDS.join(', ')}`);
    const kind = d.kind ?? 'type';
    if (['action', 'function', 'annotation', 'context', 'service'].includes(kind)) throw new LabError(`kind ${kind} is valid CSN, but this lab only models types and entities.`);
    checkType(d, n, false);
    let by;
    if (kind === 'entity') {
      const shape = ['elements', 'query', 'projection'].filter((p) => p in d);
      if (!shape.length) throw new LabError(`${n}: give the entity elements, a query or a projection.`);
      if (d.query && !isObj(d.query.SELECT)) throw new LabError(`${n}: query holds a CQN query, like { "SELECT": { "from": { "ref": ["Bar"] } } }.`);
      if (d.projection && !isObj(d.projection)) throw new LabError(`${n}: projection must be an object, like { "from": { "ref": ["Bar"] } }.`);
      [d.query?.SELECT?.from, d.projection?.from].filter(Boolean).forEach((f) => { if (!Array.isArray(f.ref) || f.ref.length !== 1) throw new LabError(`${n}: from needs { "ref": ["SomeEntity"] }.`); ref(f.ref[0], n); });
      by = shape.join(', ');
    } else {
      const shape = ['type', 'length', 'precision', 'scale', 'elements', 'items', 'enum', 'target'].filter((p) => p in d);
      if (!['type', 'elements', 'items', 'enum'].some((p) => p in d)) throw new LabError(`${n}: a type needs type, elements, items or enum.`);
      by = shape.join(', ');
    }
    const ann = Object.keys(d).filter((p) => p.startsWith('@'));
    rows.push(['definitions', n, kind, [...ann, by].join(', ')]);
  });
  exts.forEach((e, i) => {
    if (!isObj(e)) throw new LabError(`Extension ${i + 1} must be an object.`);
    const mode = 'extend' in e ? 'extend' : 'annotate' in e ? 'annotate' : null;
    if (!mode || ('extend' in e && 'annotate' in e)) throw new LabError(`Extension ${i + 1} needs either extend or annotate with the target's name.`);
    if (typeof e[mode] !== 'string') throw new LabError(`Extension ${i + 1}: ${mode} holds the target's name as a string.`);
    const extra = Object.keys(e).filter((p) => !p.startsWith('@') && ![mode, 'elements'].includes(p));
    if (extra.length) throw new LabError(`Extension ${i + 1}: ${extra.join(', ')} isn't modelled here.`);
    if (mode === 'annotate' && 'elements' in e) throw new LabError('In capire\'s CSN, annotate with elements annotates existing elements. This lab only models annotate with annotations on the target itself; use extend to add elements.');
    if (e.elements) Object.entries(e.elements).forEach(([n, x]) => { if (!isObj(x)) throw new LabError(`Extension ${i + 1}: element ${n} must be an object.`); checkType(x, `${e[mode]}.${n}`, true); });
    rows.push(['extensions', e[mode], mode, Object.keys(e).filter((p) => p !== mode).join(', ') || '(nothing)']);
  });
  const caseTwins = names.filter((n, i) => names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) !== i);
  return { rows, nDefs: names.length, nExt: exts.length, caseTwins };
}

function labSteps(text, fmt) {
  const csn = parseJson(text, 'The CSN');
  const firstIn = firstLines([
    ...(isObj(csn?.definitions) ? Object.keys(csn.definitions).map((n) => `'${n}': {…}`) : []),
    ...(Array.isArray(csn?.extensions) ? csn.extensions.map((e) => (isObj(e) ? `{ ${e.extend ? 'extend' : 'annotate'}: '${e.extend ?? e.annotate}' }` : '…')) : []),
  ].join('\n') || '{ }', 7);
  const g = { dev: { title: 'Wrote', meta: 'CSN', lines: ['model.json'] } };
  const none = { csn: { rows: [], empty: 'No model yet' } };
  const S = [{ at: 'dev', token: { title: 'model.json', meta: 'CSN', pill: 'CSN', lines: firstIn }, tables: none, file: 'js', code: [1],
    cap: 'You write the CSN yourself, as JSON. The checks below are the rules of capire\'s CSN page.', simple: 'You write the model directly as CSN data.' }];
  let res;
  try { res = checkCsn(csn); } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    S.push({ at: 'parse', token: { title: 'check', meta: 'CSN rules', pill: 'not valid', lines: wrapWords(e.message) }, ghosts: g, notes: { parse: 'Breaks a rule' }, tables: none, file: 'js', code: [],
      cap: { name: 'capire: names must be nonempty strings, neither start nor end with <code>.</code> or <code>::</code>, not contain <code>..</code> or <code>:::</code>, and not contain <code>::</code> more than once.',
        casing: 'capire: all references in properties like <code>type</code> or <code>target</code> use exactly the same notation regarding casing as their targets\' names.',
        builtin: 'capire: in CDS sources you can refer to built-in types without prefix, but in CSN they always have to be specified with their fully qualified names, like <code>cds.Integer</code>.',
        kind: 'capire: <code>kind</code> is one of <code>context</code>, <code>service</code>, <code>entity</code>, <code>type</code>, <code>action</code>, <code>function</code> or <code>annotation</code>, and it is always omitted for elements.' }[/^name/.test(e.message) ? 'name' : /casing/.test(e.message) ? 'casing' : /built-in/.test(e.message) ? 'builtin' : 'kind'],
      simple: /^name/.test(e.message) ? 'One of the names is written in a way CSN doesn\'t allow.' : /casing/.test(e.message) ? 'A name is used with different capital letters than where it was defined.' : /built-in/.test(e.message) ? 'Built-in types need their full name in CSN, starting with cds.' : 'The kind property is used where it isn\'t allowed.' });
    S.push({ at: 'dev:back', token: { title: 'not valid', meta: 'CSN', pill: 'not valid', lines: wrapWords(e.message) }, ghosts: g, tables: none, file: 'js', code: [],
      cap: 'Fix the CSN and run it again.', simple: 'Fix it and try again.' });
    return { steps: S, outcome: `Not valid: ${e.message}` };
  }
  const rows = res.rows.map(([inn, name, kind, by], i) => ({ k: inn === 'extensions' ? `${name}:${kind}:${i}` : name, in: inn, name, kind, 'signified by': by }));
  const T = (x = {}) => ({ csn: { rows, ...x } });
  const ex = { csn };
  const out = print(ex, fmt);
  const outline = rows.map((r) => `${r.name}: ${r['signified by']}`);
  S.push({ at: 'parse', token: { title: 'check', meta: 'CSN rules', pill: 'valid', lines: ['names ok', 'kinds ok', 'references ok'] }, ghosts: g, notes: { parse: 'Follows the rules' }, tables: none, file: 'js', code: [],
    cap: 'Names, kinds and references follow capire\'s rules: built-in types are fully qualified, and every reference matches its target\'s casing.', simple: 'Every name and reference follows the rules.' });
  S.push({ at: 'csn', token: { title: 'model', meta: 'CSN', pill: 'CSN', lines: outline }, ghosts: g, tables: T({ fresh: rows.map((r) => r.k) }), file: 'js', code: [],
    cap: `Each entry is classified by what it has: <code>elements</code> signifies a structured type, <code>items</code> an arrayed type, <code>enum</code> an enumeration, <code>query</code> or <code>projection</code> a view.${res.caseTwins.length ? ` capire advises against names that only differ in casing, like <code>${res.caseTwins[0]}</code> here.` : ''}`,
    simple: 'Each entry is sorted by what it contains: fields, a list, choices or a query.' });
  S.push({ at: 'print', token: { title: fmt === 'yaml' ? 'YAML' : 'JSON', meta: `--to ${fmt}`, pill: fmt === 'yaml' ? 'YAML' : 'JSON', lines: firstLines(out, 7) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} entries`] } }, tables: T(), file: 'out', code: [],
    cap: `The same model, written as ${fmt === 'yaml' ? 'YAML' : 'JSON'}.`, simple: `The same model is written out as ${fmt === 'yaml' ? 'YAML' : 'JSON'}.` });
  S.push({ at: 'dev:back', token: { title: 'output', meta: fmt, pill: 'printed', lines: firstLines(out, 10) }, ghosts: { ...g, csn: { title: 'Kept', meta: 'CSN', lines: [`${rows.length} entries`] } }, tables: T(), file: 'out', code: [],
    cap: 'The model is printed. Change a name\'s casing or a type to see the rules at work.', simple: 'The result is shown.' });
  return { steps: S, outcome: `OK: ${res.nDefs} definition${res.nDefs === 1 ? '' : 's'}${res.nExt ? `, ${res.nExt} extension${res.nExt === 1 ? '' : 's'}` : ''}`, out };
}

const J = (o) => JSON.stringify(o, null, 2);
const LAB_DEFAULTS = { csn: J(EX.entity.csn), fmt: 'json' };
const LAB_PRESETS = [
  { label: 'capire\'s type definitions', values: { csn: J(EX.types.csn) }, expect: 'OK: 4 definitions', note: 'Scalar, structured, arrayed and enum types, each signified by its own property.' },
  { label: 'Entity with a custom type', values: {}, expect: 'OK: 3 definitions', note: '<code>Products</code> refers to <code>Amount</code> with exactly its casing.' },
  { label: 'Wrong casing in a type', values: { csn: J(EX.entity.csn).replace('"type": "Amount"', '"type": "amount"') }, expect: 'Not valid: reference casing differs (amount, Amount)', note: 'References are case-sensitive.' },
  { label: 'Integer without cds.', values: { csn: J({ definitions: { Foo: { type: 'Integer' } } }) }, expect: 'Not valid: built-in types need fully qualified names (Integer → cds.Integer)', note: 'In CSN, built-in types always have their fully qualified names.' },
  { label: 'Name ending with a dot', values: { csn: J({ definitions: { 'my.type.': { type: 'cds.String' } } }) }, expect: "Not valid: name 'my.type.' starts or ends with . or ::", note: 'One of the rules for names.' },
  { label: 'kind on an element', values: { csn: J({ definitions: { Foo: { kind: 'entity', elements: { bar: { kind: 'type', type: 'cds.String' } } } } }) }, expect: 'Not valid: kind is always omitted for elements', note: 'Only definitions carry <code>kind</code>.' },
  { label: 'enum without a type', values: { csn: J({ definitions: { SortOrder: { enum: { asc: {}, desc: {} } } } }), fmt: 'yaml' }, expect: 'OK: 1 definition', note: 'An enum can omit <code>type</code>; it is inferred, or String by default.' },
  { label: 'Extensions only', values: { csn: J(EX.extend.csn) }, expect: 'OK: 0 definitions, 2 extensions', note: 'A parsed-only model can hold just <code>extensions</code>: all properties are optional.' },
];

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
      const cap = [...stage.querySelectorAll('#csn-code .code-caption')].find((c) => /capire|lab/.test(c.textContent));
      if (cap) cap.textContent = "As on capire's CSN page, in plain JavaScript notation.";
      code.setCode('cdl', EX[k].cdl);
      code.setCode('js', EX[k].js);
      code.setCode('out', print(EX[k], fmt));
    },
    label: 'Your CDL model travelling through the compiler into CSN and out as JSON or YAML', name: 'CSN flow',
    lab: {
      summary: 'Write CSN yourself and check it against capire\'s rules',
      intro: 'Edit the CSN as JSON, pick the output format, then run it. The rules for names, kinds and references come from capire\'s CSN page.',
      fields: [
        { id: 'csn', label: 'CSN (JSON)', type: 'json', rows: 9, wide: true, hint: 'definitions and extensions; built-in types as cds.String, cds.Integer…' },
        { id: 'fmt', label: 'Print as', type: 'select', options: [['json', 'JSON'], ['yaml', 'YAML']] },
      ],
      defaults: LAB_DEFAULTS, presets: LAB_PRESETS,
      challenges: [
        { id: 'csn-case', title: 'Fix a broken reference', task: 'This CSN doesn\'t pass. Make it valid without renaming the type <code>Amount</code>.',
          start: { csn: J(EX.entity.csn).replace('"type": "Amount"', '"type": "amount"') }, outcome: 'OK: 3 definitions',
          check: (v) => /"Amount"\s*:/.test(v.csn) || 'Keep the type definition named Amount.',
          hint: 'Compare how the type is named with how <code>Products</code> refers to it, letter by letter.',
          solution: { csn: J(EX.entity.csn) },
          done: 'All references in properties like <code>type</code> or <code>target</code> use exactly the same notation regarding casing as their targets\' names.' },
        { id: 'csn-builtin', title: 'A built-in type in CSN', task: 'Make this one-line type definition valid CSN, still based on the built-in Integer.',
          start: { csn: J({ definitions: { Foo: { type: 'Integer' } } }) }, outcome: 'OK: 1 definition',
          check: (v) => /cds\.Integer/.test(v.csn) || 'Foo should still be an Integer.',
          hint: 'CDL lets you write <code>Integer</code>. CSN is stricter.',
          solution: { csn: J({ definitions: { Foo: { type: 'cds.Integer' } } }) },
          done: 'While in CDS sources you can refer to built-in types without prefix, they always have to be specified with their fully qualified names in CSN.' },
        { id: 'csn-enum', title: 'An enum with values', task: 'Write a definition <code>Rating</code> as an enumeration type with three members, each with its own number value.',
          start: { csn: J({ definitions: { Rating: { type: 'cds.Decimal' } } }) },
          check: (v, r) => {
            if (!/^OK/.test(r.outcome)) return 'The CSN isn\'t valid yet.';
            let d; try { d = JSON.parse(v.csn).definitions?.Rating; } catch { return 'Write valid JSON.'; }
            const m = d && d.enum && typeof d.enum === 'object' ? Object.values(d.enum) : [];
            return (m.length === 3 && m.every((x) => x && typeof x.val === 'number')) || 'Rating needs an enum with three members, each with a number val.';
          },
          hint: 'The <code>enum</code> property is a dictionary of members; a member can give a constant <code>val</code>.',
          solution: { csn: J({ definitions: { Rating: { type: 'cds.Decimal', enum: { low: { val: 0 }, medium: { val: 50 }, high: { val: 100 } } } } }) },
          done: 'The <code>enum</code> property is a dictionary of enum member elements with the name being the enum symbol; the literal expression optionally specifies a constant <code>val</code>.' },
      ],
      run: (v) => labSteps(v.csn, v.fmt),
      onLab: (r, v, code) => {
        code.setCode('cdl', '// no CDL source: you wrote the CSN directly');
        code.setCode('js', String(v.csn));
        const cap = [...stage.querySelectorAll('#csn-code .code-caption')].find((c) => /capire|lab/.test(c.textContent));
        if (cap) cap.textContent = 'Your CSN from the lab, as JSON.';
        if (r.out) code.setCode('out', r.out);
        if (outTab) outTab.textContent = v.fmt === 'yaml' ? 'output (YAML)' : 'output (JSON)';
      },
      onReset: (code) => {
        const cap = [...stage.querySelectorAll('#csn-code .code-caption')].find((c) => /capire|lab/.test(c.textContent));
        if (cap) cap.textContent = "As on capire's CSN page, in plain JavaScript notation.";
        code.setCode('cdl', EX[k].cdl); code.setCode('js', EX[k].js); code.setCode('out', print(EX[k], fmt)); syncTab(); },
    },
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
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'How does CSN show that a type is structured?', options: ['kind:"struct"', 'It has an elements property', 'Its name ends in .type'], answer: 1,
      why: 'capire: structured types are signified by the presence of an <code>elements</code> property; arrayed types by <code>items</code>.' },
    { q: 'In CSN, how do you write the built-in Integer type?', options: ['Integer', 'cds.Integer', 'Either'], answer: 1,
      why: 'In CDL you can write <code>Integer</code>, but in CSN built-in types always have their fully qualified names, like <code>cds.Integer</code>.' },
    { q: 'A type is defined as <code>Amount</code>. An element says <code>type:"amount"</code>. Is that fine?', options: ['Yes, CSN ignores case', 'No, references are case-sensitive'], answer: 1,
      why: 'All references in <code>type</code> or <code>target</code> use exactly the same casing as their targets\' names.' },
    { q: 'Where does <code>annotate Foo with @foo;</code> go in a parsed-only model?', options: ['definitions', 'extensions'], answer: 1,
      why: 'Unapplied extensions and annotations have no names of their own, so they go into the <code>extensions</code> array.' },
  ], { href: CSN });
  return ctl;
}
