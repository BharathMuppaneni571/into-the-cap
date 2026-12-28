// Glossary part I: { 'term': { what, capire?, href?, topic? } }
// Batch W3: cds-build, cds-compile, cds-add-plugins, cds-test, typescript, inner-loops,
// initial-data, cds-cli, cds-typer, editors-ides.
// Every capire quote is verbatim from capire (markdown emphasis and link syntax dropped).
const D = 'https://cap.cloud.sap/docs/';
const N = `${D}node.js/`;
const T = `${N}cds-test`;
const C = `${N}cds-compile`;

export const I = {
  'cds.test': {
    what: 'CAP\'s testing utility, from the <code>@cap-js/cds-test</code> package. Accessing it loads the module and makes <code>describe</code>, <code>test</code>, <code>it</code> and the hooks available in test scope.',
    capire: 'By accessing cds.test the cds-test module is loaded, which ensures that...',
    href: `${T}#writing-tests`, topic: 'cds-test' },
  'cds.test()': {
    what: 'Launches a CAP server for the given project in a <code>beforeAll()</code> hook, on an arbitrary port, and shuts it down in <code>afterAll()</code>. Call it once per test file, first thing.',
    capire: 'This method is the most convenient way to start a test server.',
    href: `${T}#cdstest`, topic: 'cds-test' },
  '@cap-js/cds-test': {
    what: 'The package behind <code>cds.test</code>. Add it as a dev dependency to your project.',
    capire: 'Add @cap-js/cds-test as a dev dependency to your project:',
    href: `${T}#project-setup`, topic: 'cds-test' },
  'cds.test.expect': {
    what: 'The <code>expect()</code> function from <code>cds.test</code>: Chai\'s <code>expect</code> with the chai-subset and chai-as-promised plugins. Under Jest it is a simple emulation.',
    capire: 'Returns the expect() function as known from the Chai Assertion Library, preconfigured with the chai-subset and chai-as-promised plugins, which contribute the containSubset and eventually APIs, respectively.',
    href: `${T}#expect`, topic: 'cds-test' },
  'cds.test.in()': {
    what: 'Switches <code>cds.root</code> to a target folder, with or without starting a server. Use it instead of <code>process.chdir()</code>.',
    capire: 'Safely switches cds.root to the specified target folder.',
    href: `${T}#test-in-folder-`, topic: 'cds-test' },
  'CDS_TEST_ENV_CHECK': {
    what: 'An environment variable that makes <code>test.in()</code> detect when <code>cds.env</code> was loaded from another folder before <code>cds.test()</code> ran.',
    capire: 'We recommended to switch on CDS_TEST_ENV_CHECK in all your tests to detect such errors.',
    href: `${T}#cds_test_env_check`, topic: 'cds-test' },
  'containSubset': {
    what: 'A Chai assertion from the chai-subset plugin: it checks that the expected properties are there and ignores the rest. capire recommends it over comparing whole responses.',
    capire: 'Instead, check for essential information only, for example with containSubset:',
    href: `${T}#dont-test-snapshots`, topic: 'cds-test' },
  'cds.compile': {
    what: 'The central function to compile CDS models, from files or from strings in memory, to CSN.',
    capire: 'This is the central function to compile models from files or in-memory sources to CSN.',
    href: `${C}#cds-compile-`, topic: 'cds-compile' },
  'cds.compile.to': {
    what: 'The model processors that take a CSN and render it for a target: SQL DDL, EDMX, YAML, CDL, HANA artifacts.',
    capire: 'Following are a collection of model processors which take a CSN as input and compile it to a target output.',
    href: `${C}#cds-compile-to-`, topic: 'cds-compile' },
  "flavor:'parsed'": {
    what: 'An option of <code>cds.compile</code> that only parses the models: extensions are not applied, and views and projections are not inferred.',
    capire: 'Specify \'parsed\' to only have single models parsed.',
    href: `${C}#additional-options`, topic: 'cds-compile' },
  'cds.minify()': {
    what: 'Removes definitions nothing uses from a CSN model: unused types and aspects, and entities tagged <code>@cds.persistence.skip:\'if-unused\'</code>.',
    capire: 'Minifies a given CSN model by removing all unused types and aspects, as well as all entities tagged with @cds.persistence.skip:\'if-unused\'.',
    href: `${C}#cds-minify`, topic: 'cds-compile' },
  'cds.resolve': {
    what: 'Finds the model files for given paths: <code>.cds</code> or <code>.csn</code> files, folders with an index file, and models of required services.',
    capire: 'Resolves the given source paths by fetching matching model source files, that is .cds or .csn files, including models for required services.',
    href: `${C}#cds-resolve`, topic: 'cds-compile' },
  'cds.parse.cdl()': {
    what: 'Parses a CDL source string into a parsed CSN model. Works as a plain function or a tagged template.',
    capire: 'Parses a source string in CDL syntax and returns it as a parsed model according to the CSN spec.',
    href: `${C}#parse-cdl`, topic: 'cds-compile' },
  'cds.parse.cql()': {
    what: 'Parses a CQL query string into a CQN object.',
    capire: 'Parses a source string in CQL syntax and returns it as a parsed query according to the CQN spec.',
    href: `${C}#parse-cql`, topic: 'cds-compile' },
  'baseModel()': {
    what: 'A build plugin method that returns the compiled CSN model without toggled features.',
    capire: 'To get a CSN model without features, use the method baseModel() instead.',
    href: `${D}tools/apis/cds-build#add-build-logic`, topic: 'cds-build' },
  '--ws-pack': {
    what: 'A <code>cds build</code> option (beta in capire) that packs npm workspace dependencies with a <code>*</code> version as tarballs into <code>gen/srv</code>.',
    capire: 'Use CLI option --ws-pack to enable tarball based deployment of npm workspace dependencies.',
    href: `${D}guides/deploy/build#build-ws`, topic: 'cds-build' },
  'cds.folders.db': {
    what: 'The configured name of the database folder, <code>db</code> by default. Database-related build plugins use it as their default <code>src</code>.',
    capire: 'The default folder names can be changed with the cds.folders.db, cds.folders.srv, cds.folders.app configuration.',
    href: `${D}guides/deploy/build#build-target-folder`, topic: 'cds-build' },
  'cds add lint': {
    what: 'Sets up CDS Lint: installs ESLint and the CDS ESLint plugin, adds the ESLint configuration and VS Code settings.',
    capire: 'The following command automatically installs ESLint, the CDS ESLint plugin, and adds the ESLint configuration.',
    href: `${D}tools/cds-lint/#cds-add-lint`, topic: 'cds-cli' },
  'cds add postgres': {
    what: 'capire\'s example of a <code>cds add</code> plugin: it adds a Docker file for a local PostgreSQL and merges its parts into <em>mta.yaml</em> and Kyma\'s <em>values.yaml</em>.',
    capire: 'In the following, we show you how to implement a cds add plugin for PostgreSQL support.',
    href: `${D}tools/apis/cds-add#example-cds-add-postgres`, topic: 'cds-add-plugins' },
  'cds-tsx': {
    what: 'A CLI command to use instead of <code>cds</code> in TypeScript projects. It runs your files with the tsx engine, for development only.',
    capire: 'Alternatively, you can use the cds-tsx CLI command instead of cds for automatic TypeScript transpilation:',
    href: `${N}typescript#cds-tsx`, topic: 'typescript' },
  'cds-ts': {
    what: 'Like <code>cds-tsx</code>, but runs your TypeScript files with the ts-node engine.',
    capire: 'It uses the ts-node engine under the hood.',
    href: `${N}typescript#cds-ts`, topic: 'typescript' },
  'ts-jest': {
    what: 'A Jest preset that runs TypeScript tests without precompiling them. CAP needs <code>CDS_TYPESCRIPT</code> set to look for <code>.ts</code> files.',
    capire: 'Run your Jest tests with preset ts-jest without precompiling TypeScript files.',
    href: `${N}typescript#testing-with-ts-jest`, topic: 'typescript' },
  'cds-typer': {
    what: 'The package that generates TypeScript definitions from your CDS model, for code completion and type safety in service implementations.',
    capire: 'The cds-typer package offers a way to derive TypeScript definitions from a CDS model to give you enhanced code completion and a certain degree of type safety when implementing services.',
    href: `${N}typescript#generating-model-types-automatically`, topic: 'typescript' },
  'cds mock': {
    what: 'Serves an imported service API as a mock in its own process, so your app connects to it like to a real service.',
    capire: 'We can also use cds mock to mock remote services in separate processes, which brings us closer to the target setup:',
    href: `${D}guides/integration/inner-loops#cds-mock`, topic: 'inner-loops' },
  'checkJs: true': {
    what: 'A <em>jsconfig.json</em> or <em>tsconfig.json</em> setting that turns on strict property checks for the generated types in JavaScript projects.',
    capire: 'This will consider referencing properties in generated types that are not explicitly defined as error.',
    href: `${D}tools/cds-typer#strict-property-checks-in-javascript-projects`, topic: 'cds-typer' },
};
