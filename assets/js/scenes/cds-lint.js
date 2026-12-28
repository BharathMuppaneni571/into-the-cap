// Scene: CDS Lint. A developer runs cds add lint, cds lint (optionally with DEBUG=lint), or sees
// reports in VS Code. The @sap/eslint-plugin-cds rules check the project's files and ESLint prints
// a standard report. Rule descriptions, example files (with their messages and severities) and the
// latest-cds-version output follow capire (tools/cds-lint and tools/cds-lint/rules/*).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CL = 'https://cap.cloud.sap/docs/tools/cds-lint/';
const RULES = `${CL}rules/`;

// capire's example files, copied from the rule pages (correct and incorrect variants)
const FILES = {
 "start-entities-uppercase": {
  "file": "db/schema.cds",
  "bad": "namespace sap.capire.bookshop;\n\n// Entity name 'books' should start with an uppercase letter.\nentity books { // [!code warning]\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n}",
  "good": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n}"
 },
 "start-elements-lowercase": {
  "file": "db/schema.cds",
  "bad": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  // Element name 'sap.capire.bookshop.Books.Title' should start\n  // with a lowercase letter.\n  @mandatory Title  : localized String(111); // [!code warning]\n}",
  "good": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n}"
 },
 "auth-no-empty-restrictions": {
  "file": "srv/admin-service.cds",
  "bad": "using { sap.capire.bookshop as my } from '../db/schema';\n\n// No explicit restrictions provided on service `AdminService`\n// at `@requires`.\nservice AdminService @(requires:'') { // [!code error]\n  entity Books as projection on my.Books;\n}",
  "good": "using { sap.capire.bookshop as my } from '../db/schema';\n\nservice AdminService @(requires:'admin') {\n  entity Books as projection on my.Books;\n}"
 },
 "auth-valid-restrict-grant": {
  "file": "srv/cat-service.cds",
  "bad": "using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService {\n  @(restrict: [{ grant: 'REAAD', to: 'Viewer' }])\n  // Invalid item 'REAAD'. Did you mean 'READ'?\n  @readonly entity ListOfBooks as projection on Books excluding { descr }; // [!code warning]\n\n  @readonly entity Books as projection on my.Books { *,\n    author.name as author\n  } excluding { createdBy, modifiedBy };\n}",
  "good": "using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService {\n  @(restrict: [{ grant: 'READ', to: 'Viewer' }])\n  @readonly entity ListOfBooks as projection on Books excluding { descr };\n\n  @readonly entity Books as projection on my.Books { *,\n    author.name as author\n  } excluding { createdBy, modifiedBy };\n}"
 },
 "no-db-keywords": {
  "file": "db/schema.cds",
  "bad": "entity sap.capire.bookshop.Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n}\n\n// Order is a reserved keyword in SQLite.\nentity ORDER { // [!code warning]\n  key ID : Integer;\n}",
  "good": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n}\n\nentity Order {\n  key ID : Integer;\n}"
 },
 "no-dollar-prefixed-names": {
  "file": "db/schema.cds",
  "bad": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n  @mandatory author : Association to Authors;\n  $pages: Integer; // elements should not start with a dollar sign ($) [!code error]\n}\n\nentity Authors {\n  key ID : Integer;\n  @mandatory name   : String(111);\n  books  : Association to many Books on books.author = $self;\n}",
  "good": "namespace sap.capire.bookshop;\n\nentity Books {\n  key ID : Integer;\n  @mandatory title  : localized String(111);\n  @mandatory author : Association to Authors;\n  pages: Integer;\n}\n\nentity Authors {\n  key ID : Integer;\n  @mandatory name   : String(111);\n  books  : Association to many Books on books.author = $self;\n}"
 },
 "sql-null-comparison": {
  "file": "srv/cat-service.cds",
  "bad": "using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService {\n  entity Books as projection on my.Books { * }\n    where title != NULL; // [!code warning]\n}",
  "good": "using { sap.capire.bookshop as my } from '../db/schema';\n\nservice CatalogService {\n  entity Books as projection on my.Books { * }\n    where title IS NOT NULL;\n}"
 },
 "valid-csv-header": {
  "file": "db/data/sap.capire.bookshop-Books.csv",
  "bad": "ID;tile;author_ID\n201;Wuthering Heights;101\n207;Jane Eyre;107",
  "good": "ID;title;author_ID\n201;Wuthering Heights;101\n207;Jane Eyre;107"
 },
 "case-sensitive-well-known-events": {
  "file": "srv/admin-service.js",
  "bad": "const cds = require('@sap/cds')\n\nmodule.exports = class AdminService extends cds.ApplicationService { async init() {\n    this.on('Read', 'Books', () => {}) // [!code error]\n}}",
  "good": "const cds = require('@sap/cds')\n\nmodule.exports = class AdminService extends cds.ApplicationService { async init() {\n    this.on('READ', 'Books', () => {}) // [!code highlight]\n}}"
 },
 "use-cql-select-template-strings": {
  "file": "srv/admin-service.js",
  "bad": "const cds = require('@sap/cds')\nmodule.exports = class AdminService extends cds.ApplicationService { init() {\n  const { Authors } = cds.entities('AdminService')\n\n  this.before (['CREATE', 'UPDATE'], Authors, async (req) => {\n    await SELECT`ID`.from `Authors`.where (`name = ${req.data.name}`) // [!code error]\n  })\n\n  return super.init()\n}}",
  "good": "const cds = require('@sap/cds')\nmodule.exports = class AdminService extends cds.ApplicationService { init() {\n  const { Authors } = cds.entities('AdminService')\n\n  this.before (['CREATE', 'UPDATE'], Authors, async (req) => {\n    await SELECT`ID`.from `Authors`.where `name = ${req.data.name}` // [!code highlight]\n  })\n\n  return super.init()\n}}"
 },
 "no-shared-handler-variable": {
  "file": "srv/admin-service.js",
  "bad": "const cds = require('@sap/cds')\n\nlet lastCreatedBook\nlet lastReadBooks\n\nmodule.exports = class AdminService extends cds.ApplicationService { async init() {\n  this.after('READ', 'Books', async () => {\n    // variable from surrounding scope, state is shared between handler calls\n    lastReadBooks = await cds.run(SELECT.from('Books'))  // [!code error]\n    return lastReadBooks\n  })\n\n  this.on('CREATE', 'Books', newBookHandler)\n  await super.init()\n}}\n\n/** @type {import('@sap/cds').CRUDEventHandler.On} */\nasync function newBookHandler (req) {\n  const { name } = req.data\n  // variable from surrounding scope, state is shared between handler calls\n  lastCreatedBook = await cds.run(INSERT.into('Books').entries({ name }))  // [!code error]\n  return lastCreatedBook\n}",
  "good": "const cds = require('@sap/cds')\n\nmodule.exports = class AdminService extends cds.ApplicationService { async init() {\n  this.after('READ', 'Books', async () => {\n    // local variable only, no state shared between handlers\n    const books = await cds.run(SELECT.from('Books'))  // [!code highlight]\n    return books\n  })\n\n  this.on('CREATE', 'Books', newBookHandler)\n  await super.init()\n}}\n\n/** @type {import('@sap/cds').CRUDEventHandler.On} */\nasync function newBookHandler (req) {\n  const { name } = req.data\n  // local variable only, no state shared between handlers\n  const newBook = await cds.run(INSERT.into('Books').entries({ name }))  // [!code highlight]\n  return newBook\n}"
 }
};

// per rule: category, severity used in capire's example config, the flagged lines, and the
// message where capire's example shows it (null where it doesn't)
const RULE = {
  'start-entities-uppercase': { cat: 'Model Validation', level: 'warning', msgs: ["Entity name 'books' should start with an uppercase letter."],
    d: 'Entity names start with capital letters, to easily distinguish entity names from element names.' },
  'start-elements-lowercase': { cat: 'Model Validation', level: 'warning', msgs: ["Element name 'sap.capire.bookshop.Books.Title' should start with a lowercase letter."],
    d: 'Elements start with a lowercase letter, to easily distinguish entity names from element names.' },
  'auth-no-empty-restrictions': { cat: 'Model Validation', level: 'error', msgs: ['No explicit restrictions provided on service `AdminService` at `@requires`.'],
    d: 'An empty @requires leads to unrestricted access to that service, which is a security risk.' },
  'auth-valid-restrict-grant': { cat: 'Model Validation', level: 'warning', msgs: ["Invalid item 'REAAD'. Did you mean 'READ'?"],
    d: 'Checks for valid values of @restrict.grant.' },
  'no-db-keywords': { cat: 'Model Validation', level: 'warning', msgs: ['Order is a reserved keyword in SQLite.'],
    d: 'Warns you if you use any of the reserved SQL keywords as identifiers.' },
  'no-dollar-prefixed-names': { cat: 'Model Validation', level: 'error', msgs: ['elements should not start with a dollar sign ($)'],
    d: 'Names must not start with $ to avoid possible shadowing of reserved variables.' },
  'sql-null-comparison': { cat: 'Model Validation', level: 'warning', msgs: [null],
    d: 'Finds incorrect SQL comparisons against null in views and proposes IS NULL or IS NOT NULL instead.' },
  'valid-csv-header': { cat: 'Model Validation', level: 'warning', msgs: [null], line: 1, project: true,
    d: 'Ensures that the header of the CSV file matches the column names of the entity definition.' },
  'case-sensitive-well-known-events': { cat: 'JavaScript', level: 'error', msgs: [null],
    d: 'Identifies registrations to events that are likely well-known event names that must be written in all caps.' },
  'use-cql-select-template-strings': { cat: 'JavaScript', level: 'error', msgs: [null],
    d: 'Discourages SELECT(`...`), which allows SQL injection attacks, in favor of SELECT `...`.' },
  'no-shared-handler-variable': { cat: 'JavaScript', level: 'error', msgs: ['variable from surrounding scope, state is shared between handler calls', 'variable from surrounding scope, state is shared between handler calls'],
    d: 'Discourages sharing state between handlers using variables from parent scopes, which can lead to data leakage between tenants.' },
  'latest-cds-version': { cat: 'Environment', level: 'error', msgs: ['A newer CDS version is available!'], env: true,
    d: 'Checks whether the latest @sap/cds version is being used.' },
};

const strip = (s) => s.split('\n').map((l) => l.replace(/\s*\/\/ \[!code (?:error|warning|highlight)\]\s*$/, '').replace(/\s*\/\/ \[!code (?:error|warning|highlight)\] /, ' // ').replace(/ \[!code (?:error|warning|highlight)\]/, '')).join('\n');
const flagged = (s) => s.split('\n').map((l, i) => (/\[!code (error|warning)\]/.test(l) ? i + 1 : 0)).filter(Boolean);

function exampleFor(rule, version) {
  const R = RULE[rule];
  if (R.env) {
    const cur = version === 'incorrect' ? '7.0.0' : '7.8.0';
    return { file: 'npm outdated', code: `$ npm outdated @sap/cds\nPackage   Current  Wanted  Latest\n@sap/cds  ${cur}    7.8.0   7.8.0\n\n// latest available @sap/cds: 7.8.0\n// current version in your environment: ${cur}`, lines: version === 'incorrect' ? [1] : [] };
  }
  const F = FILES[rule];
  const raw = version === 'incorrect' ? F.bad : F.good;
  let lines = version === 'incorrect' ? flagged(raw) : [];
  if (version === 'incorrect' && R.line && !lines.length) lines = [R.line];
  return { file: F.file, code: strip(raw), lines };
}

const PROJECT = ['db/schema.cds', 'db/data/sap.capire.bookshop-Books.csv', 'srv/cat-service.cds', 'srv/admin-service.cds', 'srv/admin-service.js', 'package.json'];

const TERM = `cds add lint
cds lint
DEBUG=lint cds lint`;

const ACTORS = [
  { id: 'dev', kind: 'app', title: 'Developer', sub: 'terminal or VS Code', outCaption: 'Runs a command', inCaption: 'Sees the report', grow: 1, min: 190,
    info: { what: 'You, in your project\'s root folder, running <code>cds lint</code> in a terminal, or editing in VS Code with the ESLint extension.', like: 'A writer asking a careful proofreader to check the draft.',
      capire: 'In your project\'s root folder, execute: <code>cds lint</code>', href: `${CL}#usage-lint-cli` } },
  { id: 'lint', kind: 'service', title: 'CDS Lint', grow: 2.6,
    info: { what: 'The ESLint plugin for CDS, <code>@sap/eslint-plugin-cds</code>, together with the <code>cds lint</code> CLI of <code>@sap/cds-dk</code>.', like: 'A proofreader with a style guide written for CAP.',
      capire: 'This plugin, together with the <code>cds lint</code> CLI of <code>@sap/cds-dk</code>, comprises what we call <strong>CDS Lint</strong>.', href: CL },
    stations: [
      { id: 'run', title: 'runner', code: 'cds lint', does: 'Starts ESLint with preset settings',
        info: { what: 'What starts the linting: the <code>cds lint</code> CLI, which comes with all preconfigured settings, or the ESLint extension in VS Code.', like: 'The person who hands the draft to the proofreader, with the right instructions.',
          capire: 'However, we recommended using the CDS Lint CLI instead as it comes with all preconfigured settings.', href: `${CL}#usage-lint-cli` } },
      { id: 'cfg', title: 'ESLint config', code: 'rules', does: 'Turns on the recommended rules',
        info: { what: 'The ESLint configuration that <code>cds add lint</code> adds. It turns on the recommended rules, and lets you change a rule\'s level or add the <code>show</code> option for the editor.', like: 'The style guide: which rules count, and how strictly.',
          capire: 'Your standard CDS project configuration turns on a subset of these rules by default, namely the <em>recommended</em> rules to ensure basic standards are met.', code: '{\n  "rules": {\n    "@sap/cds/valid-csv-header": ["warn", "show"]\n  }\n}', href: RULES } },
      { id: 'rules', title: 'plugin rules', code: '@sap/cds/…', does: 'Checks model, environment, JavaScript',
        info: { what: 'The rules of <code>@sap/eslint-plugin-cds</code>, grouped in Model Validation, Environment and JavaScript.', like: 'Each line of the style guide, checked one by one.',
          capire: 'The <strong>CDS Lint</strong> rules are a set of generic rules based on CAP best practices.', href: RULES } },
      { id: 'report', title: 'report', code: 'ESLint format', lane: 'out', does: 'Prints problems, or nothing',
        info: { what: 'A standard ESLint report: per file, the line, the level, the message and the rule. With no problems, there is no output.', like: 'The proofreader\'s notes in the margin, or a clean draft back.',
          capire: 'It follows standard ESLint behaviour. If there are no lint errors, there is no output. If there are, a standard ESLint error report will be printed.', href: `${CL}#usage-lint-cli` } },
    ] },
  { id: 'proj', kind: 'db', title: 'Project', sub: 'your CAP project', grow: 1.6, min: 280, inCaption: 'Reads', outCaption: 'Findings',
    info: { what: 'Your project: CDS models, CSV data, JavaScript handlers and the environment, such as the installed <code>@sap/cds</code> version.', like: 'The draft on the desk.' },
    table: { name: 'files', key: 'file', columns: ['file', 'result'], rows: PROJECT.map((f) => ({ file: f, result: '' })),
      info: { what: 'The files the lint run looks at, with what it found in each.', like: 'The pages of the draft, with notes.' } } },
];

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const summary = (e, w) => `${plural(e + w, 'problem')} (${plural(e, 'error')}, ${plural(w, 'warning')})`;

function simulate(o) {
  const S = [];
  const g = { dev: { title: o.command, meta: 'sent' } };
  const rowsOf = (map = {}) => PROJECT.map((f) => ({ file: f, result: map[f] ?? '' }));

  if (o.command === 'cds add lint') {
    const rows = [{ file: 'package.json', result: 'eslint, @sap/eslint-plugin-cds' }, { file: 'ESLint configuration', result: 'added' }, { file: 'VS Code settings', result: 'added' }];
    S.push({ at: 'dev', token: { title: 'cds add lint', meta: 'command', pill: 'cds add lint', lines: ['$ cds add lint'] }, tables: { proj: { rows: [], empty: 'No lint setup yet' } }, file: 'term', code: ['cds add lint'],
      cap: 'The setup command: <code>cds add lint</code>.', simple: 'You ask for the CAP proofreader to be set up.' });
    S.push({ at: 'run', token: { title: 'setup', meta: 'cds add lint', pill: 'add', lines: ['installs ESLint', 'and the CDS plugin'] }, ghosts: g, notes: { run: 'cds add lint' }, tables: { proj: { rows: [], empty: 'No lint setup yet' } }, file: 'term', code: ['cds add lint'],
      cap: 'It automatically installs ESLint and the CDS ESLint plugin. You may be asked to install ESLint as additional dependency in case it is not available in your project yet. Just follow the instructions on screen.', simple: 'It installs the proofreading tools.' });
    S.push({ at: 'cfg', token: { title: 'configuration', meta: 'added', pill: 'config', lines: ['ESLint configuration', 'VS Code settings'] }, ghosts: g, notes: { cfg: 'Added' }, tables: { proj: { rows: [], empty: 'No lint setup yet' } }, file: 'term', code: [],
      cap: 'It adds the ESLint configuration, and VS Code settings, to also be able to lint CDS alongside JavaScript or any other ESLint plugins you may have.', simple: 'It writes down which rules to use, also for your editor.' });
    S.push({ at: 'proj', route: 'direct', token: { title: 'written', meta: 'project', pill: 'files', lines: rows.map((r) => r.file) }, ghosts: g, active: ['cfg'], dim: ['rules'], notes: { rules: 'Not run yet' }, tables: { proj: { rows, fresh: rows.map((r) => r.file) } }, file: 'term', code: [],
      cap: 'Your project now has the dependencies, the ESLint configuration and the VS Code settings. capire doesn\'t name the files, so the picture doesn\'t either.', simple: 'The setup lands in your project.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'ready', meta: 'next: cds lint', pill: 'ready', lines: ['run cds lint, or', 'open VS Code'] }, ghosts: g, dim: ['rules', 'report'], tables: { proj: { rows } }, file: 'term', code: ['cds lint'],
      cap: 'Now run <code>cds lint</code>, or see lint reports in VS Code with the ESLint extension.', simple: 'Ready to check your project.' });
    return { steps: S, outcome: 'ESLint, plugin, config and VS Code settings added', tone: 'ok', ex: null };
  }

  const R = RULE[o.rule];
  if (!R) throw new LabError('Pick one of the listed rules.');
  const ex = exampleFor(o.rule, o.version);
  const bad = o.version === 'incorrect';
  const vscode = o.command === 'VS Code';
  const debug = o.command === 'DEBUG=lint cds lint';

  if (vscode) {
    if (!R.env && !R.project) throw new LabError(`capire marks which rules are Editor default in its generated rules table, which isn't part of the docs source. For ${o.rule} this simulation can't tell whether the editor shows it, so it stops here. It can show the two cases capire spells out: valid-csv-header (a project-based rule) and latest-cds-version (an Environment rule).`);
  }

  const cmdTok = vscode ? { title: 'VS Code', meta: 'ESLint extension', pill: 'edit', lines: [`opens ${ex.file}`] } : { title: o.command, meta: 'command', pill: debug ? 'DEBUG=lint' : 'cds lint', lines: [`$ ${o.command}`] };
  S.push({ at: 'dev', token: cmdTok, tables: { proj: { rows: rowsOf() } }, file: vscode ? 'file' : 'term', code: vscode ? [] : [o.command],
    cap: vscode ? 'With ESLint and the plugin installed via <code>cds add lint</code>, and the ESLint extension in VS Code, CDS Lint seamlessly integrates with it.' : 'In your project\'s root folder, you run <code>cds lint</code>.',
    simple: vscode ? 'You open a file in your editor.' : 'You ask CDS Lint to check your project.' });
  S.push({ at: 'run', token: debug ? { title: 'DEBUG=lint', meta: 'options', pill: 'eslint', lines: ['Linting:', '[lint] - eslint --ext', '  ".cds,.csn,.csv" ...'] } : { title: vscode ? 'ESLint extension' : 'cds lint', meta: vscode ? 'in the editor' : '@sap/cds-dk', pill: 'ESLint', lines: vscode ? ['lints while you edit'] : ['preconfigured settings'] }, ghosts: g, notes: { run: vscode ? 'ESLint extension' : debug ? 'Shows eslint options' : 'cds lint' }, tables: { proj: { rows: rowsOf() } }, file: debug ? 'out' : 'term', code: debug ? ['[lint] - eslint'] : [],
    cap: debug ? 'With <code>DEBUG="lint"</code>, the CDS Lint CLI shows all of the options and flags applied to ESLint, which helps to determine the proper options for the ESLint CLI.' : vscode ? 'Now you can see lint reports also in your editor.' : 'The CDS Lint CLI runs ESLint with all preconfigured settings.',
    simple: debug ? 'It also prints exactly how it called ESLint.' : 'It starts the checker with the right settings.' });
  const cfgLines = [['rules', 'recommended']];
  if (R.project && vscode) cfgLines.push(['valid-csv-header', o.show ? '["warn", "show"]' : 'not in editor']);
  S.push({ at: 'cfg', token: { title: 'rules', meta: 'ESLint config', pill: 'config', lines: cfgLines }, ghosts: g, notes: { cfg: o.show && vscode ? 'show option set' : 'Recommended rules' }, tables: { proj: { rows: rowsOf() } }, file: o.show && vscode ? 'cfg' : 'term', code: o.show && vscode ? ['"show"'] : [],
    cap: vscode && R.project ? (o.show ? 'Project-based rules are not turned on in the editor by default, but can be turned on via the <code>show</code> rule option, here for <code>valid-csv-header</code>.' : 'Rules marked Editor default run in the editor. Project-based rules such as <code>valid-csv-header</code> are not turned on by default.') : 'The standard CDS project configuration turns on the recommended rules.',
    simple: vscode && R.project && !o.show ? 'This rule normally only runs from the terminal.' : 'It looks up which rules to use.' });
  // which rule
  if (vscode && R.env) {
    S.push({ at: 'rules', token: { title: o.rule, meta: 'Environment', pill: 'CLI only', lines: ['runs only via the', 'command line'] }, ghosts: g, notes: { rules: 'Not in the editor' }, tables: { proj: { rows: rowsOf() } }, file: 'file', code: [],
      cap: 'Environment rules run only via the command line and are not available in the editor because they often cannot be pinpointed to any particular file.', simple: 'This check can\'t point to a file, so the editor skips it.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'editor', meta: 'no report', pill: 'none', lines: ['run cds lint', 'to see it'] }, ghosts: g, dim: ['report'], tables: { proj: { rows: rowsOf() } }, file: 'file', code: [],
      cap: 'Nothing shows in the editor for this rule. Run <code>cds lint</code> in the terminal to see it.', simple: 'Use the terminal for this one.' });
    return { steps: S, outcome: 'VS Code: not shown, Environment rules run only via the command line', tone: 'fail', ex };
  }
  if (vscode && R.project && !o.show) {
    S.push({ at: 'rules', token: { title: o.rule, meta: 'project-based', pill: 'off', lines: ['not turned on', 'in the editor'] }, ghosts: g, notes: { rules: 'Off in the editor' }, tables: { proj: { rows: rowsOf() } }, file: 'file', code: [],
      cap: 'Project-based rules usually rely on a series of (project) files for their rule context or include slow or expensive processes. By default they only run with the CLI.', simple: 'This check needs many files, so the editor leaves it out.' });
    S.push({ at: 'dev:back', route: 'direct', token: { title: 'editor', meta: 'no report', pill: 'none', lines: [bad ? 'header problem not shown' : 'nothing to show'] }, ghosts: g, dim: ['report'], tables: { proj: { rows: rowsOf() } }, file: 'file', code: [],
      cap: 'The editor shows no report for <code>valid-csv-header</code>. Add the <code>show</code> option to see it there, or run <code>cds lint</code>.', simple: 'Nothing is shown in the editor.' });
    return { steps: S, outcome: 'VS Code: not shown, project-based rule', tone: 'fail', ex };
  }
  S.push({ at: 'rules', token: { title: `@sap/cds/${o.rule}`, meta: R.cat, pill: o.rule.length > 18 ? `${o.rule.slice(0, 17)}…` : o.rule, lines: [R.d.length > 60 ? `${R.d.slice(0, 58)}…` : R.d] }, ghosts: g, notes: { rules: R.cat }, tables: { proj: { rows: rowsOf() } }, file: 'file', code: [],
    cap: `The rule <code>${o.rule}</code> (${R.cat}): ${R.d}`, simple: 'Each rule checks the project.' });
  const target = ex.file;
  const n = bad ? R.msgs.length : 0;
  const errs = R.level === 'error' ? n : 0, warns = R.level === 'warning' ? n : 0;
  const res = bad ? plural(n, R.level) : 'clean';
  const rowFile = PROJECT.includes(target) ? target : 'package.json';
  S.push({ at: 'proj', token: { title: 'reads', meta: R.env ? 'environment' : 'file', pill: R.env ? '@sap/cds' : 'read', lines: [R.env ? '@sap/cds version' : target] }, ghosts: g, active: ['rules'], tables: { proj: { rows: rowsOf(), hi: [rowFile] } }, file: 'file', code: ex.lines,
    cap: R.env ? `The rule checks whether the latest <code>@sap/cds</code> version is being used. capire's example supposes the latest is 7.8.0; this environment has ${bad ? '7.0.0' : '7.8.0'}.` : `The rule looks at <code>${target}</code>${bad ? `, and line${ex.lines.length > 1 ? 's' : ''} ${ex.lines.join(' and ')} break${ex.lines.length > 1 ? '' : 's'} it` : ', which follows it'}.`,
    simple: bad ? 'It finds something to fix.' : 'Everything follows the rule.' });
  S.push({ at: 'proj:back', token: { title: 'findings', meta: res, pill: bad ? (R.level === 'error' ? 'error' : 'warning') : 'clean', lines: bad ? R.msgs.map((m) => m ?? '(message not shown on capire)').slice(0, 2).map((m) => (m.length > 44 ? `${m.slice(0, 42)}…` : m)) : ['no problems'] }, ghosts: g, active: ['rules'], tables: { proj: { rows: rowsOf({ [rowFile]: res }), cells: bad ? { [rowFile]: ['result'] } : {} } }, file: 'file', code: ex.lines,
    cap: bad ? `${plural(n, R.level)} in <code>${R.env ? '/YOUR_PROJECT_PATH' : target}</code>.` : 'No problems found.', simple: bad ? 'It notes the problem.' : 'Nothing to report.' });
  const where = R.env ? '/YOUR_PROJECT_PATH' : target;
  const outLines = bad ? [where, ...ex.lines.map((ln, i) => `  ${R.env ? '1:1' : ln}  ${R.level === 'warning' ? 'warning' : 'error'}  ${R.msgs[i] ?? '…'}  @sap/cds/${o.rule}`), '', `✖ ${summary(errs, warns)}`] : [];
  const report = [...(debug ? ['Linting:', '[lint] - eslint --ext ".cds,.csn,.csv" ...'] : []), ...(outLines.length ? outLines : ['(no output)'])];
  S.push({ at: 'report', token: { title: vscode ? 'editor report' : 'ESLint report', meta: bad ? summary(errs, warns) : 'no output', pill: bad ? `${errs + warns} problem${errs + warns === 1 ? '' : 's'}` : 'no output', lines: bad ? (vscode ? [`line ${ex.lines[0]}: ${R.level}`] : outLines.slice(1, 3).map((l) => (l.length > 44 ? `${l.slice(0, 42)}…` : l))) : ['(no output)'] }, ghosts: g, tables: { proj: { rows: rowsOf({ [rowFile]: res }) } }, file: vscode ? 'file' : 'out', code: vscode ? ex.lines : bad ? ['@sap/cds/'] : [],
    cap: vscode ? 'The ESLint extension shows the report in the editor, on the line it concerns.' : bad ? 'A standard ESLint error report is printed.' : 'It follows standard ESLint behaviour. If there are no lint errors, there is no output.',
    simple: bad ? 'You get a note that says where and what.' : 'No news is good news.' });
  S.push({ at: 'dev:back', token: { title: vscode ? 'VS Code' : 'terminal', meta: bad ? summary(errs, warns) : 'clean', pill: bad ? 'fix it' : 'clean', lines: vscode ? [bad ? `${R.level} shown at line ${ex.lines[0]}` : 'no reports'] : report.slice(0, 5).map((l) => (l.length > 46 ? `${l.slice(0, 44)}…` : l)) }, ghosts: g, tables: { proj: { rows: rowsOf({ [rowFile]: res }) } }, file: vscode ? 'file' : 'out', code: [],
    cap: bad ? `Fix it as capire's correct example does, then lint again.${R.msgs.includes(null) ? ' capire\'s example doesn\'t show this rule\'s message text, so the picture leaves it out.' : ''}` : 'The project passes the rule.',
    simple: bad ? 'Now you know what to fix.' : 'All good.' });
  const outcome = vscode ? (bad ? `VS Code: ${plural(n, R.level)} shown` : 'VS Code: no reports') : `${debug ? 'eslint options logged, ' : ''}${bad ? summary(errs, warns) : 'no output: no lint errors'}`;
  return { steps: S, outcome, tone: bad ? 'fail' : 'ok', ex, report: report.join('\n') };
}

const DEF = { command: 'cds lint', rule: 'start-entities-uppercase', version: 'incorrect', show: false };
const PRESETS = [
  { label: 'cds add lint', values: { command: 'cds add lint' }, expect: 'ESLint, plugin, config and VS Code settings added', note: 'Installs ESLint, the CDS ESLint plugin, and adds the configuration.' },
  { label: 'Entity starts lowercase', values: {}, expect: '1 problem (0 errors, 1 warning)', note: "Entity name 'books' should start with an uppercase letter." },
  { label: 'The same model, fixed', values: { version: 'correct' }, expect: 'no output: no lint errors', note: 'If there are no lint errors, there is no output.' },
  { label: 'Empty @requires', values: { rule: 'auth-no-empty-restrictions' }, expect: '1 problem (1 error, 0 warnings)', note: 'Unrestricted access is a security risk.' },
  { label: 'State shared between handlers', values: { rule: 'no-shared-handler-variable' }, expect: '2 problems (2 errors, 0 warnings)', note: 'Can lead to data leakage between tenants.' },
  { label: 'Older @sap/cds version', values: { rule: 'latest-cds-version' }, expect: '1 problem (1 error, 0 warnings)', note: 'A newer CDS version is available!' },
  { label: 'DEBUG=lint', values: { command: 'DEBUG=lint cds lint', version: 'correct' }, expect: 'eslint options logged, no output: no lint errors', note: 'Shows all of the options and flags applied.' },
  { label: 'CSV header in VS Code', values: { command: 'VS Code', rule: 'valid-csv-header' }, expect: 'VS Code: not shown, project-based rule', note: 'Project-based rules are not turned on in the editor by default.' },
  { label: 'CSV header, show option', values: { command: 'VS Code', rule: 'valid-csv-header', show: true }, expect: 'VS Code: 1 warning shown', note: 'Turned on via the show rule option.' },
  { label: 'Environment rule in VS Code', values: { command: 'VS Code', rule: 'latest-cds-version' }, expect: 'VS Code: not shown, Environment rules run only via the command line', note: 'Environment rules run only via the command line.' },
];
const SC = {
  add: { ...DEF, command: 'cds add lint' },
  warn: DEF,
  clean: { ...DEF, version: 'correct' },
  shared: { ...DEF, rule: 'no-shared-handler-variable' },
  csv: { ...DEF, command: 'VS Code', rule: 'valid-csv-header', show: true },
  debug: { ...DEF, command: 'DEBUG=lint cds lint', rule: 'auth-no-empty-restrictions' },
};

const CFG = `{
  "rules": {
    "@sap/cds/valid-csv-header": ["warn", "show"]
  }
}`;

export function mountCdsLint(stage) {
  const choices = stage.querySelector('#cl-choices');
  const flow = new Flow(stage.querySelector('#cl-flow'), { actors: ACTORS, label: 'CDS Lint checking a CAP project and printing an ESLint report' });
  const first = exampleFor(DEF.rule, DEF.version);
  const code = codePanel(stage.querySelector('#cl-code'), [
    { id: 'file', label: first.file, lang: 'cds', code: first.code },
    { id: 'term', label: 'terminal', lang: 'text', code: TERM },
    { id: 'cfg', label: 'ESLint rules', lang: 'js', code: CFG },
    { id: 'out', label: 'output', lang: 'text', code: '(no output)' },
  ], { label: 'Example file, commands, rule configuration and output' });
  const fileTab = stage.querySelector('#cl-code [role="tab"]');
  const load = (r) => {
    if (r.ex) {
      code.setCode('file', r.ex.code);
      fileTab.textContent = r.ex.file;
    }
    code.setCode('out', r.report || '(no output)');
  };
  const R = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v)]));
  let steps = R.warn.steps;
  load(R.warn);
  flow.reserve(Object.values(R).flatMap((x) => x.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'term', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'CDS Lint flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const r = R[b.dataset.sc];
    steps = r.steps;
    load(r);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick a rule, the example and where you lint',
    intro: 'Choose one of capire\'s rule examples, the correct or incorrect file, and whether you run <code>cds lint</code> or look in VS Code.',
    fields: [
      { id: 'command', label: 'Where', type: 'select', options: ['cds add lint', 'cds lint', 'DEBUG=lint cds lint', 'VS Code'] },
      { id: 'rule', label: 'Rule', type: 'select', options: Object.keys(RULE).map((k) => [k, `${k} (${RULE[k].cat})`]) },
      { id: 'version', label: 'capire\'s example', type: 'select', options: [['incorrect', 'incorrect example'], ['correct', 'correct example']] },
      { id: 'show', label: 'Add <code>["warn", "show"]</code> for <code>valid-csv-header</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'cl-clean', title: 'Make cds lint quiet',
        task: 'Run <code>cds lint</code> on the <code>auth-no-empty-restrictions</code> example so that it prints nothing.',
        start: { rule: 'auth-no-empty-restrictions' }, outcome: 'no output: no lint errors',
        check: (v) => (v.rule === 'auth-no-empty-restrictions' && v.command === 'cds lint' ? true : 'Keep the rule and the cds lint command.'),
        hint: 'capire\'s correct example gives AdminService the admin role.', solution: { rule: 'auth-no-empty-restrictions', version: 'correct' },
        done: 'If there are no lint errors, there is no output.' },
      { id: 'cl-csv', title: 'See the CSV header in the editor',
        task: 'Make VS Code show the <code>valid-csv-header</code> warning for the incorrect CSV file.',
        start: { command: 'VS Code', rule: 'valid-csv-header' }, outcome: 'VS Code: 1 warning shown',
        hint: 'Project-based rules can be turned on via a rule option.', solution: { command: 'VS Code', rule: 'valid-csv-header', show: true },
        done: 'Project-based rules are not turned on in the editor by default but can be turned on via the <code>show</code> rule option.' },
      { id: 'cl-env', title: 'Catch an old @sap/cds',
        task: 'You are on <code>@sap/cds</code> 7.0.0 and 7.8.0 is out. Get CDS Lint to tell you, starting from VS Code.',
        start: { command: 'VS Code', rule: 'latest-cds-version' }, outcome: '1 problem (1 error, 0 warnings)',
        check: (v) => (v.rule === 'latest-cds-version' ? true : 'Stay with latest-cds-version.'),
        hint: 'Environment rules run only in one place.', solution: { command: 'cds lint', rule: 'latest-cds-version' },
        done: 'Environment rules run only via the command line: <code>A newer CDS version is available!</code>' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(r);
      steps = r.steps;
      flow.reserve([...Object.values(R).flatMap((x) => x.steps), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="warn"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What does <code>cds lint</code> print when there are no lint errors?', options: ['A success message', 'Nothing', 'A list of all rules'], answer: 1,
      why: 'It follows standard ESLint behaviour. If there are no lint errors, there is no output.' },
    { q: 'Which command installs ESLint, the CDS ESLint plugin and the ESLint configuration?', options: ['npm add eslint', 'cds add lint', 'cds lint --init'], answer: 1,
      why: '<code>cds add lint</code> automatically installs ESLint, the CDS ESLint plugin, and adds the ESLint configuration, plus VS Code settings.' },
    { q: 'Why doesn\'t <code>latest-cds-version</code> show in VS Code?', options: ['It is not recommended', 'Environment rules run only via the command line', 'VS Code has no ESLint'], answer: 1,
      why: 'Environment rules run only via the command line and are not available in the editor because they often cannot be pinpointed to any particular file.' },
    { q: 'Why does capire recommend the CDS Lint CLI over the ESLint CLI?', options: ['It is faster', 'It comes with all preconfigured settings', 'The ESLint CLI can\'t load the plugin'], answer: 1,
      why: 'The plugin can also be run with the ESLint CLI, but capire recommends the CDS Lint CLI as it comes with all preconfigured settings. <code>DEBUG=lint cds lint</code> shows the options it applies.' },
  ], { href: CL });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#cl-flow'));
  }
  return { flow, player };
}
