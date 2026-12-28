// Scene: your code uses the cds facade object. A submodule like cds.ql is lazy-loaded on
// first access, properties like cds.entities and cds.db return what bootstrapping set up,
// cds.requires overlays cds.env.requires, and cds.exit() emits 'shutdown' to cds.on handlers.
// Everything shown is from capire (node.js/cds-facade); the property values are the ones
// capire gives, such as the lines the built-in server.js uses to initialize them.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAP = 'https://cap.cloud.sap/docs/node.js/cds-facade';

const INFO = {
  app: { what: 'Your JavaScript, for example a <code>server.js</code>, a handler or <code>cds repl</code>. It gets everything through one object: <code>const cds = require(\'@sap/cds\')</code>.',
    like: 'Walking up to one reception desk that can send you to every department in the building.',
    capire: 'The <code>cds</code> facade object provides access to all CAP Node.js APIs.', code: "const cds = require('@sap/cds')\nlet csn = cds.compile(`entity Foo {}`)", href: CAP },
  srv: { what: 'The <code>cds</code> facade: the single entry point to CAP\'s Node.js APIs. Some properties are references to submodules, others hold what bootstrapping set up, and it is an event emitter for lifecycle events.',
    like: 'A reception desk with a directory, a key board and a loudspeaker.',
    capire: 'Import classes and functions through the facade object only.', href: `${CAP}#refs-to-submodules` },
  sub: { what: 'Properties such as <code>cds.ql</code>, <code>cds.log</code> or <code>cds.env</code> point to submodules. A submodule is only loaded the first time you touch it.',
    like: 'A department that only switches its lights on when the first visitor arrives.',
    capire: 'Many properties of cds are references to submodules, which are lazy-loaded on first access to minimize bootstrapping time and memory consumption.', href: `${CAP}#refs-to-submodules` },
  prop: { what: 'Properties that aren\'t submodules, like <code>cds.model</code>, <code>cds.db</code>, <code>cds.entities</code> or <code>cds.requires</code>. Most are filled in while the server bootstraps.',
    like: 'The key board behind the desk: the keys were hung there when the building opened.',
    capire: 'Following are properties which are not references to submodules.', href: `${CAP}#properties` },
  emit: { what: 'The facade is a Node.js EventEmitter. The framework emits lifecycle events like <code>served</code> or <code>shutdown</code>, and runs the handlers you registered with <code>cds.on()</code>.',
    like: 'The loudspeaker: when it announces closing time, everyone who signed up for it hears it, in order.',
    capire: 'As we\'re using Node\'s standard EventEmitter, event handlers execute synchronously in the order they are registered, with <code>served</code> and <code>shutdown</code> events as the only exceptions.', href: `${CAP}#lifecycle-events` },
  boot: { what: 'What a running bookshop has on the facade after the built-in <code>server.js</code> bootstrapped it.', like: 'The building, opened and ready.' },
  table: { what: 'One row per facade property, with a short form of what capire says sets it, for example <code>cds.db = await cds.connect.to(\'db\')</code> in the built-in <code>server.js</code>.', like: 'A labelled key board.' },
};

const ROWS = [
  { property: 'cds.model', value: 'loaded at bootstrap' },
  { property: 'cds.entities', value: 'from cds.model' },
  { property: 'cds.db', value: "connect.to('db')" },
  { property: 'cds.app', value: 'the express app' },
  { property: 'cds.services', value: 'CatalogService, db' },
  { property: 'cds.requires', value: 'on cds.env.requires' },
];

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'server.js', outCaption: 'Uses cds', inCaption: 'Gets the value', grow: 1, min: 190, info: INFO.app },
  { id: 'srv', kind: 'service', title: 'cds', sub: 'the facade object', grow: 2.6, info: INFO.srv, stations: [
    { id: 'sub', title: 'submodule', code: 'cds.ql, cds.log, …', does: 'Lazy-loads it on first access', info: INFO.sub },
    { id: 'prop', title: 'property', code: 'cds.model, cds.db, …', does: 'Returns what bootstrapping set up', info: INFO.prop },
    { id: 'emit', title: 'cds.on', code: "'shutdown', …", does: 'Runs lifecycle event handlers', info: INFO.emit },
  ] },
  { id: 'boot', kind: 'db', title: 'Bootstrapped', sub: 'built-in server.js', grow: 2.0, min: 250, inCaption: 'Looked up', outCaption: 'Value', info: INFO.boot,
    table: { name: 'cds', key: 'property', columns: ['property', 'value'], rows: ROWS, info: INFO.table } },
];

const IMPL = `const cds = require('@sap/cds')

// a property: entity definitions from cds.model
const { Books, Authors } = cds.entities

// cds.db is the primary database
let books = await SELECT.from(Books) // is a shortcut for:
books = await cds.db.run ( SELECT.from(Books) )

// cds.requires knows services by definition name too
cds.requires.ReviewsService      //> same as cds.requires.reviews

// a submodule, lazy-loaded on first access
const LOG = cds.log('bookshop')

// lifecycle events
cds.on('shutdown', ()=> console.log('shutdown'))
cds.exit() //> runs the handler before stopping the server`;

const CONFIG = `{ "cds": {
  "requires": {
    "db": "sqlite",
    "reviews" : {                  // lookup name
      "service": "ReviewsService"  // service definition's name
    }
  }
}}`;

const T = { db: (extra = {}) => ({ boot: { rows: ROWS, ...extra } }) };
const sent = (t) => ({ ...t, title: 'Sent' });

function scenarios() {
  const S = {};
  {
    const tok = { title: 'cds.entities', meta: 'property', pill: 'cds.entities', lines: ['const { Books, Authors }', '  = cds.entities'] };
    const g = { app: sent(tok) };
    S.entities = [
      { at: 'app', token: tok, tables: T.db(), code: ['const { Books, Authors } = cds.entities'], cap: 'Your code destructures <code>Books</code> and <code>Authors</code> from <code>cds.entities</code>.', simple: 'Your code asks CAP for the Books and Authors definitions.' },
      { at: 'sub', token: tok, ghosts: g, notes: { sub: 'Not a submodule, skipped' }, tables: T.db(), code: ['const { Books, Authors } = cds.entities'], cap: '<code>cds.entities</code> isn\'t a reference to a submodule, so nothing is loaded.', simple: 'This one isn\'t a separate part of CAP, so nothing needs loading.' },
      { at: 'prop', token: { ...tok, lines: ['shortcut to', 'cds.model.entities'] }, ghosts: g, notes: { prop: 'Shortcut to cds.model.entities' }, tables: T.db(), code: [], cap: '<code>cds.entities</code> is a convenience shortcut to <code>cds.model.entities</code>.', simple: 'It is a shortcut to the entities of the loaded model.' },
      { at: 'boot', token: { title: 'cds.model', meta: 'effective model', pill: 'cds.model', lines: ['entities in the model'] }, ghosts: g, active: ['prop'], tables: T.db({ hi: ['cds.model', 'cds.entities'] }), code: [], cap: '<code>cds.model</code> is the effective CDS model loaded during bootstrapping, with all service and entity definitions.', simple: 'CAP looks at the model it loaded when the server started.' },
      { at: 'boot:back', token: { title: 'entities', meta: 'iterable dictionary', pill: 'entities', lines: ['Books   linked CSN definition', 'Authors linked CSN definition'] }, ghosts: g, active: ['prop'], tables: T.db(), code: [], cap: 'It returns an iterable dictionary of entity definitions in the model.', simple: 'Out come the two entity definitions.' },
      { at: 'app:back', token: { title: 'Books, Authors', meta: 'linked CSN', pill: 'Books, Authors', lines: ['Books, Authors', '//> linked CSN definitions'] }, ghosts: g, tables: T.db(), code: ['const { Books, Authors } = cds.entities'], cap: '<code>Books</code> and <code>Authors</code> are linked CSN definitions of entities. You can also iterate all entities with <code>for (let each of cds.entities)</code>.', simple: 'Your code now has Books and Authors.' },
    ];
  }
  {
    const tok = { title: 'SELECT.from(Books)', meta: 'cds.ql', pill: 'SELECT', lines: ['await SELECT.from(Books)'] };
    const g = { app: sent(tok) };
    S.db = [
      { at: 'app', token: tok, tables: T.db(), code: ['let books = await SELECT.from(Books)'], cap: 'Your code awaits a <code>SELECT</code> without naming a database.', simple: 'Your code asks for all books, without saying which database.' },
      { at: 'sub', token: { ...tok, lines: ['SELECT comes from cds.ql'] }, ghosts: g, notes: { sub: 'cds.ql' }, tables: T.db(), code: ['let books = await SELECT.from(Books)'], cap: '<code>SELECT</code> is one of the global <code>cds.ql</code> statement objects, from the <code>cds.ql</code> submodule.', simple: 'The SELECT comes from the query part of CAP.' },
      { at: 'prop', token: { ...tok, lines: ['cds.db.run (', '  SELECT.from(Books) )'] }, ghosts: g, notes: { prop: 'Uses cds.db' }, tables: T.db(), code: ['books = await cds.db.run'], cap: 'Awaiting it is a shortcut for <code>cds.db.run ( SELECT.from(Books) )</code>: <code>cds.db</code> is a shortcut to <code>cds.services.db</code>, the primary database.', simple: 'Running it is the same as handing it to the main database.' },
      { at: 'boot', token: { title: 'cds.db', meta: 'primary database', pill: 'cds.db', lines: ["cds.db = await cds.connect.to('db')"] }, ghosts: g, active: ['prop'], tables: T.db({ hi: ['cds.db'] }), code: [], cap: 'The built-in <code>server.js</code> initialized it during bootstrapping like so: <code>cds.db = await cds.connect.to(\'db\')</code>.', simple: 'The main database was connected when the server started.' },
      { at: 'boot:back', token: { title: 'books', meta: 'result', pill: 'books', lines: ['the Books rows'] }, ghosts: g, active: ['prop'], tables: T.db(), code: [], cap: 'The primary database runs the query and returns the result.', simple: 'The books come back.' },
      { at: 'app:back', token: { title: 'books', meta: 'result', pill: 'books', lines: ['let books = [ … ]'] }, ghosts: g, tables: T.db(), code: ['let books = await SELECT.from(Books)'], cap: 'Many framework operations use <code>cds.db</code> to address and interact with the primary database.', simple: 'Your code has the books.' },
    ];
  }
  {
    const tok = { title: 'cds.requires', meta: 'property', pill: 'requires', lines: ['cds.requires', '  .ReviewsService'] };
    const g = { app: sent(tok) };
    S.requires = [
      { at: 'app', token: tok, tables: T.db(), code: ['cds.requires.ReviewsService'], cap: 'Your code looks up a required service by its service definition\'s name, <code>ReviewsService</code>.', simple: 'Your code asks for the settings of the reviews service, using its real name.' },
      { at: 'sub', token: tok, ghosts: g, notes: { sub: 'Not a submodule, skipped' }, tables: T.db(), code: [], cap: '<code>cds.requires</code> isn\'t a submodule reference.', simple: 'Nothing needs loading here.' },
      { at: 'prop', token: { ...tok, lines: ['overlay on cds.env.requires', 'ReviewsService', '  -> reviews'] }, ghosts: g, notes: { prop: 'Maps ReviewsService to reviews' }, tables: T.db(), code: ['cds.requires.ReviewsService'], file: 'impl', cap: '<code>cds.requires</code> is an overlay to <code>cds.env.requires</code>, with additional entries for services with names different from the service definition\'s name. Here <code>reviews</code> has <code>service: "ReviewsService"</code>.', simple: 'The configuration calls it reviews, but says its real name is ReviewsService, so CAP adds that name too.' },
      { at: 'boot', token: { title: 'cds.env.requires', meta: 'effective config', pill: 'reviews', lines: ['reviews: {', '  service: ReviewsService }'] }, ghosts: g, active: ['prop'], tables: T.db({ hi: ['cds.requires'] }), code: [], cap: 'The lookup finds the effective config for <code>reviews</code>. <code>cds.env.requires.ReviewsService</code> by itself would be <code>undefined</code>.', simple: 'CAP finds the reviews settings.' },
      { at: 'boot:back', token: { title: 'config', meta: 'reviews', pill: 'config', lines: ['same as cds.requires.reviews'] }, ghosts: g, active: ['prop'], tables: T.db(), code: [], cap: 'It returns the same as <code>cds.requires.reviews</code>.', simple: 'The settings come back.' },
      { at: 'app:back', token: { title: 'config', meta: 'reviews', pill: 'config', lines: ['//> same as', '//> cds.requires.reviews'] }, ghosts: g, tables: T.db(), code: ['cds.requires.ReviewsService'], cap: 'This is useful for code that needs to securely access the service by cds definition name.', simple: 'Your code has the settings, found by the service\'s real name.' },
    ];
  }
  {
    const tok = { title: "cds.log('bookshop')", meta: 'submodule', pill: 'cds.log', lines: ["const LOG = cds.log('bookshop')"] };
    const g = { app: sent(tok) };
    S.lazy = [
      { at: 'app', token: tok, tables: T.db(), code: ["const LOG = cds.log('bookshop')"], cap: 'Your code touches <code>cds.log</code> for the first time.', simple: 'Your code uses the logging part of CAP for the first time.' },
      { at: 'sub', token: { ...tok, lines: ['first access:', 'loads the cds.log module'] }, ghosts: g, notes: { sub: 'Loads cds.log now' }, tables: T.db(), code: ["const LOG = cds.log('bookshop')"], cap: '<code>cds.log</code> is a reference to a submodule. Submodules are lazy-loaded on first access, to minimize bootstrapping time and memory consumption.', simple: 'That part of CAP is only loaded now, the first time someone needs it. This keeps start-up fast.' },
      { at: 'prop', token: tok, ghosts: g, notes: { prop: 'Not needed, skipped' }, tables: T.db(), code: [], cap: 'No bootstrapped property is involved.', simple: 'Nothing else is needed.' },
      { at: 'boot', token: { title: 'cds.log', meta: 'now loaded', pill: 'cds.log', lines: ['documented in its own page'] }, ghosts: g, active: ['sub'], tables: { boot: { rows: [...ROWS, { property: 'cds.log', value: 'loaded on first use' }], fresh: ['cds.log'] } }, code: [], cap: 'From now on, <code>cds.log</code> is loaded. The submodules are documented in separate documents.', simple: 'The logging part is now ready.' },
      { at: 'boot:back', token: { title: 'LOG', meta: 'logger', pill: 'LOG', lines: ["a logger for 'bookshop'"] }, ghosts: g, active: ['sub'], tables: { boot: { rows: [...ROWS, { property: 'cds.log', value: 'loaded on first use' }] } }, code: [], cap: '<code>cds.log(\'bookshop\')</code> returns a logger.', simple: 'Out comes a logger.' },
      { at: 'app:back', token: { title: 'LOG', meta: 'logger', pill: 'LOG', lines: ['LOG.info(…), LOG.debug(…)'] }, ghosts: g, tables: { boot: { rows: [...ROWS, { property: 'cds.log', value: 'loaded on first use' }] } }, code: ["const LOG = cds.log('bookshop')"], cap: 'Your code has the logger. See <a href="../cds-log/">cds.log()</a> for what it can do.', simple: 'Your code can now write log messages.' },
    ];
  }
  {
    const tok = { title: 'cds.exit()', meta: 'method', pill: 'cds.exit()', lines: ['cds.exit()'] };
    const g = { app: sent(tok) };
    S.exit = [
      { at: 'app', token: tok, tables: T.db(), code: ["cds.on('shutdown'", 'cds.exit()'], cap: 'Your code registered a <code>shutdown</code> handler with <code>cds.on()</code>, and now calls <code>cds.exit()</code>.', simple: 'Your code asks the server to stop, after saying what should happen at closing time.' },
      { at: 'sub', token: tok, ghosts: g, notes: { sub: 'Not a submodule, skipped' }, tables: T.db(), code: [], cap: '<code>cds.exit()</code> is a method of the facade itself.', simple: 'Nothing needs loading.' },
      { at: 'prop', token: tok, ghosts: g, notes: { prop: 'Not a property, skipped' }, tables: T.db(), code: [], cap: 'No property is read.', simple: 'Nothing is looked up.' },
      { at: 'emit', token: { title: "emit('shutdown')", meta: 'lifecycle event', pill: 'shutdown', lines: ["cds.emit('shutdown')", "> console.log('shutdown')"], em: [1] }, ghosts: g, notes: { emit: "Emits 'shutdown'" }, tables: T.db(), code: ["cds.on('shutdown'"], cap: '<code>cds.exit()</code> provides a graceful shutdown for running servers, by first emitting <code>cds.emit(\'shutdown\')</code>, with handlers allowed to be <code>async</code> functions.', simple: 'CAP announces closing time, and your handler runs.' },
      { at: 'boot', token: { title: 'server', meta: 'stopping', pill: 'stop', lines: ['the server stops'] }, ghosts: g, active: ['emit'], tables: T.db(), code: [], cap: 'After the handlers ran, the server stops. If not running in a server, <code>cds.exit()</code> calls <code>process.exit()</code>.', simple: 'Then the server closes.' },
      { at: 'app:back', route: 'direct', token: { title: 'stopped', meta: 'done', pill: 'stopped', lines: ['handlers ran, server stopped'] }, ghosts: g, tables: T.db(), code: ['cds.exit()'], cap: 'The <code>shutdown</code> handler ran before the server stopped.', simple: 'Everything is closed, and your closing-time handler ran first.' },
    ];
  }
  return S;
}

/* ----- the lab: look up a property on the facade ----- */
const LAB_DEFAULTS = { expr: 'cds.cli.command', started: 'cds watch', mapped: true };
const CMDS = ['cds watch', 'cds serve', 'cds build', 'cds compile', 'cds deploy', 'cds add', 'cds import', 'cds init'];

function evaluate(v) {
  const e = String(v.expr).trim().replace(/;$/, '').replace(/\s+/g, ' ');
  const cfgLine = v.mapped ? "reviews: { service: 'ReviewsService' }" : 'reviews: { }';
  const P = {
    'cds.version': { via: 'prop', row: null, value: 'the @sap/cds version string', cap: '<code>cds.version</code> returns the version of the <code>@sap/cds</code> package from which the current instance of the <code>cds</code> facade module was loaded, as a string. For example, use that to write version specific code: <code>cds.version.split(\'.\').map(Number)</code>.' },
    'cds.home': { via: 'prop', value: "'~/.npm/lib/node_modules/@sap/cds'", cap: '<code>cds.home</code> returns the pathname of the <code>@sap/cds</code> installation folder; the value is capire\'s example.' },
    'cds.root': { via: 'prop', value: 'process.cwd()', cap: '<code>cds.root</code> is the project root used by all CAP runtime file access. By default this is <code>process.cwd()</code>, but can be set to a different root folder.' },
    'cds.cli.command': { via: 'prop', value: `'${v.started === 'cds watch' ? 'serve' : v.started.split(' ')[1]}'`, cap: `<code>cds.cli.command</code> is <code>'${v.started === 'cds watch' ? 'serve' : v.started.split(' ')[1]}'</code> for <code>${v.started}</code>.${v.started === 'cds watch' ? ' <code>cds watch</code> is normalized to <code>serve</code>.' : ''}` },
    'cds.entities': { via: 'prop', row: 'cds.entities', value: '{ Books, Authors, … }', cap: 'A convenience shortcut to <code>cds.model.entities</code>: an iterable dictionary of entity definitions.' },
    'cds.model': { via: 'prop', row: 'cds.model', value: 'the effective CDS model', cap: 'The effective CDS model loaded during bootstrapping.' },
    'cds.db': { via: 'prop', row: 'cds.db', value: 'cds.services.db', cap: 'A shortcut to <code>cds.services.db</code>, the primary database connected to during bootstrapping.' },
    'cds.app': { via: 'prop', row: 'cds.app', value: 'the express app', cap: 'The express.js Application object, initialized by the built-in <code>server.js</code> as <code>require(\'express\')()</code>.' },
    'cds.ql': { via: 'sub', value: 'the cds.ql module', cap: '<code>cds.ql</code> is a reference to a submodule, lazy-loaded on first access.' },
    'cds.log': { via: 'sub', value: 'the cds.log function', cap: '<code>cds.log</code> is a reference to a submodule, lazy-loaded on first access.' },
    'cds.env': { via: 'sub', value: 'the effective configuration', cap: '<code>cds.env</code> provides access to the effective configuration of the current process, from sources including <code>package.json</code> or <code>.cdsrc.json</code>, service bindings and process environments.' },
    'cds.env.requires.db': { via: 'sub', value: 'the effective config for db', cap: 'The effective config for <code>db</code>.' },
    'cds.env.requires.reviews': { via: 'sub', value: 'the effective config for reviews', cap: 'The effective config for <code>reviews</code>.' },
    'cds.env.requires.ReviewsService': { via: 'sub', value: 'undefined', cap: '<code>cds.env.requires</code> only has entries under the lookup names, so <code>ReviewsService</code> is <code>undefined</code>.' },
    'cds.requires.db': { via: 'prop', row: 'cds.requires', value: 'the effective config for db', cap: '<code>cds.requires</code> inherits all properties from <code>cds.env.requires</code> via prototype chain.' },
    'cds.requires.reviews': { via: 'prop', row: 'cds.requires', value: 'the effective config for reviews', cap: '<code>cds.requires</code> inherits all properties from <code>cds.env.requires</code> via prototype chain.' },
    'cds.requires.ReviewsService': v.mapped
      ? { via: 'prop', row: 'cds.requires', value: 'same as cds.requires.reviews', cap: 'With <code>service: "ReviewsService"</code> on <code>reviews</code>, <code>cds.requires</code> has an additional entry under the service definition\'s name.' }
      : null,
    'Object.keys(cds.env.requires)': { via: 'sub', value: "[ 'db', 'reviews' ]", cap: 'Own keys of <code>cds.env.requires</code> are the lookup names.' },
    'Object.keys(cds.requires)': v.mapped
      ? { via: 'prop', row: 'cds.requires', value: "[ 'ReviewsService' ]", cap: 'As <code>cds.requires</code> is an overlay, operations that only look at own properties, like <code>Object.keys()</code>, behave differently: its own key is <code>ReviewsService</code>.' }
      : null,
  };
  if (!(e in P)) throw new LabError(`This lab only models the lookups capire's page describes: ${Object.keys(P).join(', ')}.`);
  if (P[e] === null) throw new LabError('capire describes this lookup only for a reviews entry with service: "ReviewsService". Switch the mapping on.');
  const r = P[e];
  const tok = { title: e.length > 24 ? 'expression' : e, meta: r.via === 'sub' ? 'submodule' : 'property', pill: e.split('.').slice(0, 2).join('.').replace(/^Object\.keys\(/, 'keys('), lines: [e] };
  const g = { app: sent(tok) };
  const rows = ROWS;
  const steps = [];
  steps.push({ at: 'app', token: tok, tables: T.db(), cap: `Your code evaluates <code>${e}</code>${/requires/.test(e) ? `, with <code>${cfgLine}</code> in the configuration` : ''}.`, simple: 'Your code asks the facade for one value.' });
  steps.push({ at: 'sub', token: tok, ghosts: g, notes: { sub: r.via === 'sub' ? 'Loads on first access' : 'Not a submodule, skipped' }, tables: T.db(),
    cap: r.via === 'sub' ? `<code>${e.replace(/^Object\.keys\((.*)\)$/, '$1').split('.').slice(0, 2).join('.')}</code> is a reference to a submodule, lazy-loaded on first access.` : 'This isn\'t a reference to a submodule.',
    simple: r.via === 'sub' ? 'That part of CAP is loaded the first time it is used.' : 'Nothing needs loading.' });
  steps.push({ at: 'prop', token: tok, ghosts: g, notes: { prop: r.via === 'prop' ? 'Reads it' : 'Not needed, skipped' }, tables: T.db(),
    cap: r.via === 'prop' ? 'It is one of the properties which are not references to submodules.' : 'No other property is needed.', simple: r.via === 'prop' ? 'CAP reads the value it keeps.' : 'Nothing else is needed.' });
  steps.push({ at: 'boot', token: { ...tok, lines: [r.value] }, ghosts: g, active: [r.via], tables: T.db(r.row ? { hi: [r.row] } : {}), cap: r.cap, simple: r.value === 'undefined' ? 'There is nothing under that name.' : 'CAP finds the value.' });
  steps.push({ at: 'app:back', token: { title: 'value', meta: e.length > 22 ? '' : e, pill: 'value', lines: [`//> ${r.value}`] }, ghosts: g, tables: { boot: { rows } }, cap: `<code>${e}</code> is <code>${r.value}</code>.`, simple: 'Your code has the value.' });
  return { steps, outcome: `${e} = ${r.value}` };
}

const PRESETS = [
  { label: '<code>cds.cli.command</code> under cds watch', values: {}, expect: "cds.cli.command = 'serve'", note: '<code>cds watch</code> is normalized to <code>serve</code>.' },
  { label: 'under cds build', values: { started: 'cds build' }, expect: "cds.cli.command = 'build'", note: 'Known values are add, build, compile, deploy, import, init, serve.' },
  { label: '<code>cds.requires.ReviewsService</code>', values: { expr: 'cds.requires.ReviewsService' }, expect: 'cds.requires.ReviewsService = same as cds.requires.reviews', note: 'An additional entry under the service definition\'s name.' },
  { label: '<code>cds.env.requires.ReviewsService</code>', values: { expr: 'cds.env.requires.ReviewsService' }, expect: 'cds.env.requires.ReviewsService = undefined', note: '<code>cds.env.requires</code> has the lookup names only.' },
  { label: 'Own keys of cds.requires', values: { expr: 'Object.keys(cds.requires)' }, expect: "Object.keys(cds.requires) = [ 'ReviewsService' ]", note: 'Inherited entries don\'t count as own keys.' },
  { label: 'Own keys of cds.env.requires', values: { expr: 'Object.keys(cds.env.requires)' }, expect: "Object.keys(cds.env.requires) = [ 'db', 'reviews' ]" },
  { label: '<code>cds.db</code>', values: { expr: 'cds.db' }, expect: 'cds.db = cds.services.db' },
  { label: '<code>cds.root</code>', values: { expr: 'cds.root' }, expect: 'cds.root = process.cwd()', note: 'The default; it can be set to a different root folder.' },
];

export function mountCdsFacade(stage) {
  const choices = stage.querySelector('#fa-choices');
  const flow = new Flow(stage.querySelector('#fa-flow'), { actors: ACTORS, label: 'Your code using the cds facade' });
  const code = codePanel(stage.querySelector('#fa-code'), [
    { id: 'impl', label: 'server.js', lang: 'js', code: IMPL },
    { id: 'cfg', label: 'package.json', lang: 'js', code: CONFIG, caption: 'The configuration from capire\'s cds.requires example.' },
  ], { label: 'Your code' });
  const S = scenarios();
  let steps = S.entities;
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    if (st.lab) code.show('impl', []); else code.show('impl', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Facade flow' });

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Look up any facade property',
    intro: 'Type a facade expression from capire\'s page, pick the command the server was started with, and switch the <code>reviews</code> mapping on or off. Then run it.',
    fields: [
      { id: 'expr', label: 'Expression', type: 'text', hint: 'For example cds.root, cds.requires.reviews, Object.keys(cds.requires)' },
      { id: 'started', label: 'Started with', type: 'select', options: CMDS, hint: 'Sets cds.cli.command' },
      { id: 'mapped', label: '<code>reviews</code> has <code>service: "ReviewsService"</code>', type: 'toggle' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'fa-serve', title: 'serve, without cds serve',
        task: 'Make <code>cds.cli.command</code> come out as <code>\'serve\'</code> with a command other than <code>cds serve</code>.',
        start: { started: 'cds build' }, outcome: "cds.cli.command = 'serve'",
        check: (v) => (v.started !== 'cds serve' ? true : 'Use a different command than cds serve.'),
        hint: 'One command is normalized to <code>serve</code>.', solution: { started: 'cds watch' },
        done: '<code>cds watch</code> is normalized to <code>serve</code>.' },
      { id: 'fa-own', title: 'Find the undefined lookup',
        task: 'With the mapping on, find an expression that looks up <code>ReviewsService</code> and returns <code>undefined</code>.',
        start: { expr: 'cds.requires.ReviewsService' },
        check: (v, r) => (/ReviewsService/.test(v.expr) && / = undefined$/.test(r.outcome) && v.mapped ? true : 'Keep the mapping on and look up ReviewsService where it isn\'t found.'),
        hint: 'The additional entries live in <code>cds.requires</code> only. What is it an overlay of?', solution: { expr: 'cds.env.requires.ReviewsService' },
        done: '<code>cds.requires</code> is an overlay to <code>cds.env.requires</code>: the extra entry for the service definition\'s name lives only in the overlay.' },
      { id: 'fa-keys', title: 'One own key',
        task: 'Get an <code>Object.keys()</code> result with exactly one entry.',
        start: { expr: 'Object.keys(cds.env.requires)' },
        check: (v, r) => (/^Object\.keys/.test(v.expr.trim()) && /\[ '[^']+' \]$/.test(r.outcome) ? true : 'Use Object.keys(...) and get one entry.'),
        hint: 'Inherited properties aren\'t own properties.', solution: { expr: 'Object.keys(cds.requires)', mapped: true },
        done: 'As <code>cds.requires</code> inherits from <code>cds.env.requires</code> via prototype chain, only <code>ReviewsService</code> is its own key.' },
    ],
    run: (v) => evaluate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      r.steps.forEach((s) => { s.lab = true; });
      steps = r.steps;
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="entities"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'When is a submodule like <code>cds.ql</code> loaded?', options: ['When @sap/cds is required', 'On first access'], answer: 1,
      why: 'Many properties of cds are references to submodules, which are lazy-loaded on first access to minimize bootstrapping time and memory consumption.' },
    { q: 'What is <code>await SELECT.from(Books)</code> a shortcut for?', options: ['cds.db.run ( SELECT.from(Books) )', 'cds.services.CatalogService.run(…)'], answer: 0,
      why: '<code>cds.db</code> is the primary database, and the global <code>cds.ql</code> statement objects run against it.' },
    { q: 'How should you import <code>Request</code>?', options: ["require('@sap/cds/lib/.../Request')", "const { Request } = require('@sap/cds')"], answer: 1,
      why: 'Import classes and functions through the facade object only. Never code against paths inside <code>@sap/cds/</code>.' },
    { q: 'You started the server with <code>cds watch</code>. What is <code>cds.cli.command</code>?', options: ["'watch'", "'serve'"], answer: 1,
      why: '<code>cds watch</code> is normalized to <code>serve</code>.' },
  ], { href: CAP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#fa-flow'));
  }
  return { flow, player };
}
