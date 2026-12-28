// Scene: one CDS model in four representations (a plain object in code, a CDL string parsed
// at runtime, a .cds file, a .json file) becomes the same CSN, which is then printed as YAML
// or JSON, or compiled to SQL DDL, a 'reflection' with less information.
// Model and code are capire's (cds/models). Every output was recorded from @sap/cds 10.2.3.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/cds/models';
const DATA = {"object":{"yaml":"definitions:\n  Products:\n    kind: entity\n    elements:\n      ID:\n        type: Integer\n        key: true\n      title:\n        type: String\n        length: 11\n        localized: true\n      description:\n        type: String\n        localized: true\n  Orders:\n    kind: entity\n    elements:\n      product:\n        type: Association\n        target: Products\n      quantity:\n        type: Integer\n","json":"{\n  \"definitions\": {\n    \"Products\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"ID\": {\n          \"type\": \"Integer\",\n          \"key\": true\n        },\n        \"title\": {\n          \"type\": \"String\",\n          \"length\": 11,\n          \"localized\": true\n        },\n        \"description\": {\n          \"type\": \"String\",\n          \"localized\": true\n        }\n      }\n    },\n    \"Orders\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"product\": {\n          \"type\": \"Association\",\n          \"target\": \"Products\"\n        },\n        \"quantity\": {\n          \"type\": \"Integer\"\n        }\n      }\n    }\n  }\n}"},"parsed":{"yaml":"definitions:\n  Products:\n    kind: entity\n    elements:\n      ID:\n        key: true\n        type: cds.Integer\n      title:\n        localized: true\n        type: cds.String\n        length: 11\n      description:\n        localized: true\n        type: cds.String\n  Orders:\n    kind: entity\n    elements:\n      product:\n        type: cds.Association\n        target: Products\n      quantity:\n        type: cds.Integer\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: parsed\n  flavor: parsed\n$version: \"2.0\"\n","json":"{\n  \"definitions\": {\n    \"Products\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"ID\": {\n          \"key\": true,\n          \"type\": \"cds.Integer\"\n        },\n        \"title\": {\n          \"localized\": true,\n          \"type\": \"cds.String\",\n          \"length\": 11\n        },\n        \"description\": {\n          \"localized\": true,\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Orders\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"product\": {\n          \"type\": \"cds.Association\",\n          \"target\": \"Products\"\n        },\n        \"quantity\": {\n          \"type\": \"cds.Integer\"\n        }\n      }\n    }\n  },\n  \"meta\": {\n    \"creator\": \"CDS Compiler v7.2.1\",\n    \"compilerCsnFlavor\": \"parsed\",\n    \"flavor\": \"parsed\"\n  },\n  \"$version\": \"2.0\"\n}","sql":["CREATE TABLE Products (\n  ID INTEGER NOT NULL,\n  title NVARCHAR(11),\n  description NVARCHAR(255),\n  PRIMARY KEY(ID)\n);","CREATE TABLE Orders (\n  product_ID INTEGER,\n  quantity INTEGER\n);","CREATE TABLE Products_texts (\n  locale NVARCHAR(14) NOT NULL,\n  ID INTEGER NOT NULL,\n  title NVARCHAR(11),\n  description NVARCHAR(255),\n  PRIMARY KEY(locale, ID)\n);","CREATE VIEW localized_Products AS SELECT\n  L_0.ID,\n  coalesce(localized_1.title, L_0.title) AS title,\n  coalesce(localized_1.description, L_0.description) AS description\nFROM (Products AS L_0 LEFT JOIN Products_texts AS localized_1 ON localized_1.ID = L_0.ID AND localized_1.locale = session_context( '$user.locale' ));"]},"cdsfile":{"yaml":"definitions:\n  Products:\n    kind: entity\n    elements:\n      ID:\n        key: true\n        type: cds.Integer\n      title:\n        localized: true\n        type: cds.String\n        length: 11\n      description:\n        localized: true\n        type: cds.String\n  Orders:\n    kind: entity\n    elements:\n      product:\n        type: cds.Association\n        target: Products\n      quantity:\n        type: cds.Integer\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: parsed\n  flavor: parsed\n$version: \"2.0\"\n","json":"{\n  \"definitions\": {\n    \"Products\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"ID\": {\n          \"key\": true,\n          \"type\": \"cds.Integer\"\n        },\n        \"title\": {\n          \"localized\": true,\n          \"type\": \"cds.String\",\n          \"length\": 11\n        },\n        \"description\": {\n          \"localized\": true,\n          \"type\": \"cds.String\"\n        }\n      }\n    },\n    \"Orders\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"product\": {\n          \"type\": \"cds.Association\",\n          \"target\": \"Products\"\n        },\n        \"quantity\": {\n          \"type\": \"cds.Integer\"\n        }\n      }\n    }\n  },\n  \"meta\": {\n    \"creator\": \"CDS Compiler v7.2.1\",\n    \"compilerCsnFlavor\": \"parsed\",\n    \"flavor\": \"parsed\"\n  },\n  \"$version\": \"2.0\"\n}","sql":["CREATE TABLE Products (\n  ID INTEGER NOT NULL,\n  title NVARCHAR(11),\n  description NVARCHAR(255),\n  PRIMARY KEY(ID)\n);","CREATE TABLE Orders (\n  product_ID INTEGER,\n  quantity INTEGER\n);","CREATE TABLE Products_texts (\n  locale NVARCHAR(14) NOT NULL,\n  ID INTEGER NOT NULL,\n  title NVARCHAR(11),\n  description NVARCHAR(255),\n  PRIMARY KEY(locale, ID)\n);","CREATE VIEW localized_Products AS SELECT\n  L_0.ID,\n  coalesce(localized_1.title, L_0.title) AS title,\n  coalesce(localized_1.description, L_0.description) AS description\nFROM (Products AS L_0 LEFT JOIN Products_texts AS localized_1 ON localized_1.ID = L_0.ID AND localized_1.locale = session_context( '$user.locale' ));"]},"jsonfile":{"yaml":"definitions:\n  Products:\n    kind: entity\n    elements:\n      ID:\n        key: true\n        type: Integer\n      title:\n        localized: true\n        type: String\n        length: 11\n      description:\n        localized: true\n        type: String\n  Orders:\n    kind: entity\n    elements:\n      product:\n        type: Association\n        target: Products\n      quantity:\n        type: Integer\nmeta:\n  creator: CDS Compiler v7.2.1\n  compilerCsnFlavor: parsed\n  flavor: parsed\n$version: \"2.0\"\n","json":"{\n  \"definitions\": {\n    \"Products\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"ID\": {\n          \"key\": true,\n          \"type\": \"Integer\"\n        },\n        \"title\": {\n          \"localized\": true,\n          \"type\": \"String\",\n          \"length\": 11\n        },\n        \"description\": {\n          \"localized\": true,\n          \"type\": \"String\"\n        }\n      }\n    },\n    \"Orders\": {\n      \"kind\": \"entity\",\n      \"elements\": {\n        \"product\": {\n          \"type\": \"Association\",\n          \"target\": \"Products\"\n        },\n        \"quantity\": {\n          \"type\": \"Integer\"\n        }\n      }\n    }\n  },\n  \"meta\": {\n    \"creator\": \"CDS Compiler v7.2.1\",\n    \"compilerCsnFlavor\": \"parsed\",\n    \"flavor\": \"parsed\"\n  },\n  \"$version\": \"2.0\"\n}"}};

const SRC = {
  object: { label: 'Plain coding at runtime', file: 'some.js', lang: 'js', code: `const cds = require('@sap/cds')

// define the model
var model = {definitions:{
    Products: {kind:'entity', elements:{
        ID: {type:'Integer', key:true},
        title: {type:'String', length:11, localized:true},
        description: {type:'String', localized:true},
    }},
    Orders: {kind:'entity', elements:{
        product: {type:'Association', target:'Products'},
        quantity: {type:'Integer'},
    }},
}}

// do something with it
console.log (cds.compile.to.yaml (model))` },
  parsed: { label: 'Parsed at runtime', file: 'some.js', lang: 'js', code: `const cds = require('@sap/cds')

// define the model
var model = cds.parse (\`
    entity Products {
        key ID: Integer;
        title: localized String(11);
        description: localized String;
    }
    entity Orders {
        product: Association to Products;
        quantity: Integer;
    }
\`)

// do something with it
console.log (cds.compile.to.yaml (model))` },
  cdsfile: { label: 'From a .cds file', file: 'some.cds', lang: 'cds', code: `// some.cds source file
entity Products {
    key ID: Integer;
    title: localized String(11);
    description: localized String;
}
entity Orders {
    product: Association to Products;
    quantity: Integer;
}

// read it, and do something with it:
// cds.get('./some.cds') .then (cds.compile.to.yaml) .then (console.log)` },
  jsonfile: { label: 'From a .json file', file: 'some.json', lang: 'js', code: `{"definitions": {
    "Products": {
        "kind": "entity",
        "elements": {
            "ID": { "type": "Integer", "key": true },
            "title": { "type": "String", "length": 11, "localized": true },
            "description": { "type": "String", "localized": true }
        }
    },
    "Orders": {
        "kind": "entity",
        "elements": {
            "product": { "type": "Association", "target": "Products" },
            "quantity": { "type": "Integer" }
        }
    }
}}
// cds.get('./some.json') .then (cds.compile.to.yaml) .then (console.log)` },
};

const INFO = {
  app: { what: 'Where the model comes from: a JavaScript object, a CDL string, a <code>.cds</code> file or a <code>.json</code> file. Four representations, one model.',
    like: 'The same recipe, handwritten, typed, or saved as a file: it is still the same recipe.',
    capire: 'Models in <code>cds</code> are plain JavaScript objects conforming to the Core Schema Notation (CSN). They can be parsed from .cds sources, read from .json or .yaml files or dynamically created in code at runtime.', href: `${CAP}#what-is-a-cds-model` },
  srv: { what: 'CAP\'s model processing. Whatever the source, it works on plain CSN objects.',
    like: 'A kitchen that only cares about the recipe, not about the paper it was written on.',
    capire: 'All model processing and compilation steps, which can be applied subsequently just work on the basis of plain CSN objects. There\'s no assumption about and no lock-in to a specific source format.', href: `${CAP}#processing-models` },
  parse: { what: 'CDL is the human-readable syntax. Parsing turns it into CSN, the machine-readable object notation. A model written as an object, or as JSON, is CSN already.',
    like: 'Typing up a handwritten recipe. A typed one needs no typing up.',
    capire: 'We use the CDL syntax for human-readable representations of CDS models, while CSN is an object notation, that is a special form of syntax, used for machine-readable representations of CDS models.', href: `${CAP}#representations` },
  process: { what: 'A processor renders the CSN: as YAML or JSON, another representation of the same model, or as SQL DDL, a reflection that keeps only part of the information.',
    like: 'Printing the recipe in another language, or printing only the shopping list.',
    capire: 'CDS models can be compiled to other languages, that play in the same fields, yet not covering the same information, but rather with some loss of information — we call these \'reflections\'.', href: `${CAP}#reflections` },
  db: { what: 'What the processor printed: one row per definition or statement. The full text is in the output tab.', like: 'The printout.' },
  table: { what: 'The definitions in the printed model, or the statements of the SQL DDL.', like: 'The contents page of the printout.' },
};

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Model source', sub: 'code, .cds or .json', outCaption: 'The model', inCaption: 'Printed', grow: 1, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds', sub: 'model processing', grow: 2.0, info: INFO.srv, stations: [
    { id: 'parse', title: 'parse', code: 'CDL to CSN', does: 'Turns CDL into the CSN object', info: INFO.parse },
    { id: 'process', title: 'compile.to', code: '.yaml .json .sql', does: 'Renders or reflects the model', info: INFO.process },
  ] },
  { id: 'db', kind: 'db', title: 'Output', sub: 'console.log', grow: 1.8, min: 250, inCaption: 'Printed', outCaption: 'Shown', info: INFO.db,
    table: { name: 'output', key: 'name', columns: ['name', 'what'], rows: [], info: INFO.table } },
];

const DEFS = [{ name: 'Products', what: 'entity: ID, title, description' }, { name: 'Orders', what: 'entity: product, quantity' }];

function simulate(v) {
  const s = SRC[v.source];
  if (!s) throw new LabError('Pick a source.');
  const R = DATA[v.source][v.out];
  if (R === undefined) throw new LabError('On capire\'s page the object and JSON representations are printed with cds.compile.to.yaml. This lab compiles to SQL from the CDL sources only.');
  const isCdl = v.source === 'parsed' || v.source === 'cdsfile';
  const text = Array.isArray(R) ? R.join('\n\n') : R;
  const rows = v.out === 'sql' ? R.map((x) => { const m = x.match(/^CREATE (TABLE|VIEW) (\S+)/); return { name: m[2], what: `CREATE ${m[1]}` }; }) : DEFS;
  const outcome = v.out === 'sql' ? `SQL: ${rows.length} statements` : `${v.out.toUpperCase()}: Products, Orders`;
  const how = { object: 'a plain JavaScript object, created in code at runtime', parsed: 'a CDL string, parsed at runtime with <code>cds.parse</code>', cdsfile: 'a <code>.cds</code> source file, read with <code>cds.get</code>', jsonfile: 'a <code>.json</code> file, read with <code>cds.get</code>' }[v.source];
  const tok = { title: s.file, meta: isCdl ? 'CDL' : v.source === 'object' ? 'JS object' : 'JSON', pill: s.file, lines: isCdl ? ['entity Products {…}', 'entity Orders {…}'] : ['{definitions:{', '  Products: {…},', '  Orders: {…} }}'] };
  const g = { app: { ...tok, title: 'Source' } };
  const csn = { title: 'CSN', meta: 'plain object', pill: 'CSN', lines: ['Products  entity', '  ID, title, description', 'Orders  entity', '  product, quantity'] };
  const call = v.out === 'sql' ? 'cds.compile.to.sql' : `cds.compile.to.${v.out}`;
  const steps = [
    { at: 'app', token: tok, tables: { db: { rows: [], empty: 'Nothing printed yet' } }, cap: `The model is ${how}.`, simple: 'Here is the model, written down in one of several ways.' },
    isCdl
      ? { at: 'parse', token: csn, ghosts: g, notes: { parse: 'Parses CDL' }, tables: { db: { rows: [], empty: 'Nothing printed yet' } }, cap: 'CDL is the syntax for human-readable representations. Parsing it gives the CSN object, the machine-readable representation.', simple: 'CAP reads the text and builds the model as an object.' }
      : { at: 'parse', token: csn, ghosts: g, notes: { parse: v.source === 'object' ? 'Already CSN, skipped' : 'JSON is CSN, skipped' }, tables: { db: { rows: [], empty: 'Nothing printed yet' } }, cap: v.source === 'object' ? 'The object already conforms to CSN, so there is nothing to parse: in a Node.js process at runtime, CSN representations are just native in-memory JavaScript objects.' : 'When shared, CSN is serialized to JSON format; reading the file gives the CSN object back.', simple: 'This one is already a model object, so there is nothing to translate.' },
    { at: 'process', token: { title: call, meta: v.out === 'sql' ? 'a reflection' : 'a representation', pill: v.out, lines: v.out === 'sql' ? ['only flat tables and views'] : [`the model as ${v.out.toUpperCase()}`] }, ghosts: g, notes: { process: v.out === 'sql' ? 'Reflects it as SQL DDL' : `Prints ${v.out.toUpperCase()}` }, tables: { db: { rows: [], empty: 'Nothing printed yet' } },
      cap: v.out === 'sql' ? 'Compiled to SQL, the model is reflected: SQL DDL covers the persistence model interface only, so only flat tables and views. The association becomes a plain <code>product_ID</code> column.' : `<code>${call}</code> prints the same CSN in another representation; CSN can be translated to YAML, and so forth.`,
      simple: v.out === 'sql' ? 'CAP writes database commands. They only keep what a database needs: flat tables.' : 'CAP prints the model in another format. Nothing is lost.' },
    { at: 'db', token: { title: 'printed', meta: outcome, pill: v.out, lines: rows.map((r) => `${r.name}  ${r.what}`.slice(0, 34)) }, ghosts: g, active: ['process'], tables: { db: { rows, fresh: rows.map((r) => r.name) } }, file: 'output',
      cap: v.out === 'sql' ? `${rows.length} statements: tables for <code>Products</code> and <code>Orders</code>, and, for the <code>localized</code> elements, a <code>Products_texts</code> table and a <code>localized_Products</code> view.` : 'The printed model has the two entities, <code>Products</code> and <code>Orders</code>, whichever representation it came from.',
      simple: v.out === 'sql' ? 'Four commands come out.' : 'The same two entities come out.' },
    { at: 'app:back', route: 'direct', token: { title: 'console', meta: outcome, pill: 'printed', lines: [outcome] }, ghosts: g, tables: { db: { rows } }, file: 'output', cap: `Printed: ${outcome}. The full text is in the output tab.`, simple: 'It is printed on the screen.' },
  ];
  return { steps, outcome, out: text, lang: v.out === 'sql' ? 'sql' : v.out === 'json' ? 'js' : 'text', src: s };
}

const BASE = { source: 'object', out: 'yaml' };
const SCEN = { object: BASE, parsed: { source: 'parsed', out: 'yaml' }, cdsfile: { source: 'cdsfile', out: 'yaml' }, jsonfile: { source: 'jsonfile', out: 'yaml' }, reflect: { source: 'parsed', out: 'sql' } };

export function mountCdsModels(stage) {
  const choices = stage.querySelector('#md-choices');
  const flow = new Flow(stage.querySelector('#md-flow'), { actors: ACTORS, label: 'One model, many representations' });
  const first = simulate(BASE);
  const code = codePanel(stage.querySelector('#md-code'), [
    { id: 'src', label: 'source', lang: 'js', code: first.src.code },
    { id: 'output', label: 'output', lang: 'text', code: first.out, caption: 'Printed by @sap/cds 10.2.3.' },
  ], { label: 'Source and output' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  let run = S.object, steps = run.steps;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  function load(r) { run = r; steps = r.steps; code.setCode('src', r.src.code); code.setCode('output', r.out); }
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.file === 'output') code.show('output', []); else code.show('src', st.at === 'app' ? [run.src.lang === 'cds' ? 'entity Products' : run.src.code.includes('cds.parse') ? 'var model = cds.parse' : run.src.code.includes('var model') ? 'var model = ' : '{"definitions"'] : [run.src.code.includes('compile.to') ? 'compile.to.yaml' : 'cds.get']);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Model flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Swap the source, swap the output',
    intro: 'Pick how the model is written and what to print. Every output was recorded from <code>@sap/cds</code> 10.2.3.',
    simulated: 'The outputs were recorded from @sap/cds 10.2.3 and are replayed in your browser. CAP does not run here.',
    fields: [
      { id: 'source', label: 'Model written as', type: 'select', options: Object.entries(SRC).map(([k, s]) => [k, s.label]) },
      { id: 'out', label: 'Print with', type: 'select', options: [['yaml', 'cds.compile.to.yaml'], ['json', 'cds.compile.to.json'], ['sql', 'cds.compile.to.sql']] },
    ],
    defaults: BASE,
    presets: [
      { label: 'Object to YAML', values: {}, expect: 'YAML: Products, Orders' },
      { label: 'CDL to YAML', values: { source: 'parsed' }, expect: 'YAML: Products, Orders' },
      { label: '.cds file to YAML', values: { source: 'cdsfile' }, expect: 'YAML: Products, Orders' },
      { label: '.json file to JSON', values: { source: 'jsonfile', out: 'json' }, expect: 'JSON: Products, Orders' },
      { label: 'CDL to SQL', values: { source: 'parsed', out: 'sql' }, expect: 'SQL: 4 statements', note: 'A reflection: flat tables and views only.' },
    ],
    challenges: [
      { id: 'md-reflect', title: 'Reflect a file',
        task: 'Start from a file, not from code, and get the SQL DDL reflection of the model.', start: { source: 'jsonfile' }, outcome: 'SQL: 4 statements',
        check: (v) => (v.source === 'cdsfile' || v.source === 'jsonfile' ? true : 'Start from one of the files.'),
        hint: 'This lab compiles SQL from CDL sources. Which file is CDL?', solution: { source: 'cdsfile', out: 'sql' },
        done: 'SQL DDL covers the persistence model interface only: flat tables and views.' },
      { id: 'md-json', title: 'JSON from code',
        task: 'Print the model that is written as CDL in code as JSON.', start: { source: 'parsed' }, outcome: 'JSON: Products, Orders',
        check: (v) => (v.source === 'parsed' ? true : 'Keep the model parsed at runtime.'),
        hint: 'Change only what it is printed with.', solution: { source: 'parsed', out: 'json' },
        done: 'When shared, CSN is serialized to JSON format. The model doesn\'t change, only its representation.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(r);
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="object"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What is a CDS model in <code>cds</code>?', options: ['A .cds file', 'A plain JavaScript object conforming to CSN'], answer: 1,
      why: 'Models in cds are plain JavaScript objects conforming to the Core Schema Notation (CSN). They can be parsed from .cds sources, read from .json or .yaml files or created in code.' },
    { q: 'CDL and CSN are…', options: ['Two different models', 'Two representations of the same model'], answer: 1,
      why: 'CDL is the syntax for human-readable representations of CDS models, CSN the object notation for machine-readable representations.' },
    { q: 'Compiled to SQL DDL, what does a model keep?', options: ['Everything', 'Only flat tables and views'], answer: 1,
      why: 'SQL DDL is a reflection: it covers the persistence model interface only, so only flat tables and views.' },
    { q: 'CXL is to CXN as CQL is to…', options: ['CSN', 'CQN'], answer: 1,
      why: 'The same principles apply to queries: CQL is a syntax for human-readable representations, CQN an object notation for machine-readable ones.' },
    { q: 'Which CLI call is equivalent to <code>cds.get(\'./some.cds\') .then (cds.compile.to.yaml) .then (console.log)</code>?', options: ['<code>cds ./some.cds -2 yaml</code>', '<code>cds deploy ./some.cds</code>'], answer: 0,
      why: 'capire: Which is equivalent to: cds ./some.cds -2 yaml using the CLI.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#md-flow'));
  }
  return { flow, player };
}
