// Scene: a test file calls cds.test(), which launches the bookshop server with an in-memory
// SQLite database, sends a GET with the defaults, and checks the result with expect().
// Test code, data and APIs follow capire, node.js/cds-test (Writing Tests, Testing Services,
// Running Tests, .defaults, .expect, Best Practices).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-test';

// the five books capire's test expects
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights' },
  { ID: 207, title: 'Jane Eyre' },
  { ID: 251, title: 'The Raven' },
  { ID: 252, title: 'Eleonora' },
  { ID: 271, title: 'Catweazle' },
];
const ALL = JSON.stringify(BOOKS, null, 1).replace(/\n\s*/g, ' ').replace(/^\[ /, '[\n  ').replace(/ \]$/, '\n]').replace(/\}, \{/g, '},\n  {');

const RUNNERS = { node: 'node --test', vitest: 'npx vitest --silent', jest: 'npx jest --silent', mocha: 'npx mocha --parallel test', cds: 'cds test' };

const ACTORS = [
  { id: 'test', kind: 'app', title: 'Your test', sub: 'test/odata.test.js', outCaption: 'Runs a test', inCaption: 'Pass or fail', grow: 1.1, min: 200,
    info: { what: 'A test file run by the test runner of your choice. It calls <code>cds.test()</code> once, sets some <code>defaults</code>, sends requests and checks the answers with <code>expect</code>.',
      like: 'A mystery shopper with a checklist: visit the shop, ask for something, tick what was right.',
      capire: 'You can run tests with the test runner of your choice, such as:', href: `${CAPIRE}#running-tests` } },
  { id: 'cdst', kind: 'service', title: 'cds.test', sub: '@cap-js/cds-test', grow: 2.75,
    info: { what: 'CAP\'s testing utility. It launches your CAP server for the test file and gives you HTTP helpers and an <code>expect</code> function.',
      like: 'A test kitchen that opens the real shop for one afternoon, with fresh stock, just for the checks.',
      capire: 'Calling the <code>cds.test()</code> function launches a CAP server for the given CAP project.', href: `${CAPIRE}#writing-tests` },
    stations: [
      { id: 'boot', title: 'cds.test()', code: 'beforeAll', does: 'Launches the server in beforeAll()',
        info: { what: 'Starts a CDS server in a <code>beforeAll()</code> hook on an arbitrary port, and shuts it down in <code>afterAll()</code>. If the first argument is not <code>\'serve\'</code>, it is a target folder: a shortcut for <code>cds.test(\'serve\',\'all\',\'--in-memory?\')</code> in that folder.',
          like: 'Unlocking the test kitchen before the first check, and locking it after the last.',
          capire: 'It asynchronously launches a CDS server in a <code>beforeAll()</code> hook with an arbitrary port, with controlled shutdown when all tests have finished in an <code>afterAll()</code> hook.',
          code: "cds.test('serve','all','--in-memory?').in('/cap/samples/bookshop')\ncds.test().in('/cap/samples/bookshop') //> equivalent", href: `${CAPIRE}#test-run-` } },
      { id: 'get', title: 'GET', code: 'HTTP helper', does: 'Sends the request with the defaults',
        info: { what: 'A bound helper that prefixes each request with the started server\'s URL and port, and applies <code>defaults</code> such as <code>auth</code>.',
          like: 'A runner who knows the kitchen\'s address and carries your note there.',
          capire: 'These are bound variants of the <code>test.get/put/post/...</code> methods allowing to write HTTP requests like that:',
          code: "const { GET, POST } = cds.test()\nconst { data } = await GET('/browse/Books')", href: `${CAPIRE}#http-bound` } },
      { id: 'cat', title: 'CatalogService', code: '/odata/v4/browse', does: 'Serves the request for real',
        info: { what: 'Your real service, served by the launched server. Nothing is mocked: the request goes through the protocol adapter and the generic handlers to the database.',
          like: 'The real shop counter, with real staff.',
          capire: 'The more you mock, the less you test the real thing!', href: `${CAPIRE}#dos-and-donts` } },
      { id: 'expect', title: 'expect', code: 'chai-style', lane: 'out', does: 'Compares actual and expected',
        info: { what: 'The <code>expect()</code> function from <code>cds.test</code>. It works across runners and adds <code>containSubset</code> for checking only what matters.',
          like: 'The checklist: is what came back what we expected?',
          capire: 'Returns the <code>expect()</code> function as known from the Chai Assertion Library, preconfigured with the chai-subset and chai-as-promised plugins, which contribute the <code>containSubset</code> and <code>eventually</code> APIs, respectively.', href: `${CAPIRE}#expect` } },
    ] },
  { id: 'db', kind: 'db', title: 'SQLite', sub: "{ url: ':memory:' }", grow: 1.35, min: 250, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'An in-memory SQLite database, filled from the project\'s CSV files when the server starts. Each test file starts from the same data.',
      like: 'A whiteboard wiped clean and refilled before the checks.',
      capire: '<code>[cds] - connect to db > sqlite { url: \':memory:\' }</code>', href: `${CAPIRE}#using-cdstest-in-repl` },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title'], rows: BOOKS, info: { what: 'The bookshop\'s books, loaded from <code>db/data</code> CSV files. Only ID and title are shown.', like: 'The shelf the test reads from.' } } },
];

function parseUrl(url) {
  const m = String(url).trim().match(/^Books(\([^)]*\))?(?:\?(.*))?$/);
  if (!m) throw new LabError('Start the URL with Books, like Books?$select=ID,title. It is relative to defaults.path /odata/v4/browse.');
  if (m[1]) throw new LabError('Read the collection here. A single book\'s response also carries OData annotations like @odata.context, which this simulation doesn\'t model.');
  const opts = {};
  (m[2] || '').split('&').filter(Boolean).forEach((p) => {
    const [k, v] = p.split('=');
    if (k === '$select') opts.select = v.split(',').map((s) => s.trim());
    else if (k === '$top') { if (!/^\d+$/.test(v || '')) throw new LabError('$top takes a whole number, like $top=2.'); opts.top = Number(v); }
    else throw new LabError(`This simulation models $select and $top only, not ${k}.`);
  });
  if (!opts.select) throw new LabError('Add $select=ID,title. Without it, books come with more elements than this simulation models.');
  const bad = opts.select.filter((c) => !['ID', 'title'].includes(c));
  if (bad.length) throw new LabError(`Only ID and title are modelled here, not ${bad.join(', ')}.`);
  return opts;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isSubset = (act, exp) => {
  if (Array.isArray(exp)) return Array.isArray(act) && exp.every((e) => act.some((a) => isSubset(a, e)));
  if (exp && typeof exp === 'object') return act && typeof act === 'object' && Object.keys(exp).every((k) => isSubset(act[k], exp[k]));
  return act === exp;
};

function testCode(o, api) {
  const L = ["const cds = require ('@sap/cds')", "const { GET, expect, defaults } = cds.test ('@capire/bookshop')", "defaults.auth = { username: 'alice' }", "defaults.path = '/odata/v4/browse'", '', "describe ('browse books', ()=>{", ''];
  if (api) {
    L.push("  it ('reads the same books through the service API', async () => {",
      "    const CatalogService = await cds.connect.to ('CatalogService')",
      '    const { Books } = CatalogService.entities',
      '    expect (await SELECT.from(Books))',
      '    .to.eql (await CatalogService.read(Books))', '  })');
  } else {
    const exp = String(o.expected).trim().split('\n').map((l, i) => (i ? `    ${l}` : l)).join('\n');
    L.push("  it ('should allow fetching lists of books', async () => {",
      `    const { data } = await GET \`${o.url}\``,
      `    expect (data.value) .to.${o.assert === 'subset' ? 'containSubset' : 'deep.equal'} (${exp})`, '  })');
  }
  L.push('})');
  return L.join('\n');
}

function simulate(o) {
  const tables = (x = {}) => ({ db: { rows: BOOKS, ...x } });
  const steps = [];
  const api = o.mode === 'api';
  const it = { title: 'it ()', meta: RUNNERS[o.runner], pill: 'test', lines: api ? ["'reads the same books", " through the service API'"] : ["'should allow fetching", " lists of books'"] };
  const g = { test: { ...it, title: 'Running' } };
  steps.push({ at: 'test', token: it, tables: tables(), code: ["it ('"], file: 'impl',
    cap: `<code>${RUNNERS[o.runner]}</code> runs the test file. Accessing <code>cds.test</code> loaded the cds-test module, which makes <code>describe</code>, <code>it</code> and the hooks available.`,
    simple: 'The test runner starts the test file.' });
  steps.push({ at: 'boot', token: { title: 'server', meta: 'arbitrary port', pill: 'boot', lines: ['[cds] - model loaded', "[cds] - connect to db > sqlite { url: ':memory:' }", '  > init from db/data/…Books.csv'] }, ghosts: g, notes: { boot: 'Server running' }, tables: tables({ fresh: BOOKS.map((b) => b.ID) }), code: ["cds.test ('@capire/bookshop')"], file: 'impl',
    cap: '<code>cds.test(\'@capire/bookshop\')</code> launched the CAP server in a <code>beforeAll()</code> hook, on an arbitrary port. As in capire\'s REPL output, the bookshop connects to an in-memory SQLite database filled from its CSV files.',
    simple: 'cds.test opens the real shop for the test, with a fresh in-memory database.' });
  if (api) {
    steps.push({ at: 'cat', route: 'direct', token: { title: 'call', meta: 'no HTTP', pill: 'read', lines: ['CatalogService.read(Books)', 'SELECT.from(Books)'] }, ghosts: g, dim: ['get'], notes: { get: 'Not used: no HTTP', cat: 'Called directly' }, tables: tables(), code: ["cds.connect.to ('CatalogService')", 'CatalogService.read(Books)'], file: 'impl',
      cap: 'Instead of sending HTTP requests, the test uses the runtime\'s service APIs. This tests the service implementation, excluding the protocols layer.', simple: 'This time the test skips the web part and talks to the service directly.' });
  } else {
    const opts = parseUrl(o.url);
    const expected = parseJson(o.expected, 'The expected value');
    if (!Array.isArray(expected)) throw new LabError('data.value is an array of books, so give the expected value as an array, like [ { "ID": 201, "title": "Wuthering Heights" } ].');
    let actual = BOOKS.map((b) => Object.fromEntries(opts.select.map((c) => [c, b[c]])));
    if (opts.top !== undefined) actual = actual.slice(0, opts.top);
    steps.push({ at: 'get', token: { title: 'HTTP request', meta: 'GET', pill: 'GET', lines: [`GET ${o.url}`, ['path', '/odata/v4/browse'], ['auth', "{ username: 'alice' }"]], em: [0] }, ghosts: g, notes: { get: 'Adds the defaults' }, tables: tables(), code: ['const { data } = await GET'], file: 'impl',
      cap: `<code>GET</code> sends the request to the started server, with <code>defaults.path</code> and <code>defaults.auth</code> applied.`, simple: 'The test sends a real web request, as user alice.' });
    steps.push({ at: 'cat', token: { title: 'req', meta: 'READ', pill: 'req', lines: [['event', "'READ'"], ['target', 'CatalogService.Books'], ['columns', opts.select.join(', ')], ...(opts.top !== undefined ? [['limit', String(opts.top)]] : [])] }, ghosts: g, notes: { cat: 'Serves READ' }, tables: tables(), code: [], file: 'impl',
      cap: 'The real <code>CatalogService</code> serves it: the OData adapter turns the URL into a query, and the generic handler reads from the database.', simple: 'The real service answers it, like it would for a browser.' });
    const ids = actual.map((_, i) => BOOKS[i].ID);
    steps.push({ at: 'db', token: { title: 'query', meta: 'to SQLite', pill: 'SELECT', lines: [`SELECT ${opts.select.join(', ')}`, 'FROM Books', ...(opts.top !== undefined ? [`LIMIT ${opts.top}`] : [])] }, ghosts: g, active: ['cat'], tables: tables({ hi: ids }), code: [], file: 'impl',
      cap: `The query runs on the in-memory database. ${actual.length} row${actual.length === 1 ? '' : 's'} match${actual.length === 1 ? 'es' : ''}.`, simple: 'The database finds the books.' });
    steps.push({ at: 'db:back', token: { title: 'data.value', meta: `${actual.length} rows`, pill: 'data', lines: actual.map((r) => JSON.stringify(r).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'")) }, ghosts: g, active: ['cat'], tables: tables(), code: ['const { data } = await GET'], file: 'impl',
      cap: 'The response comes back, and <code>data.value</code> holds the books.', simple: 'The answer comes back to the test.' });
    const pass = o.assert === 'subset' ? isSubset(actual, expected) : same(actual, expected);
    const how = o.assert === 'subset' ? 'containSubset' : 'deep.equal';
    steps.push({ at: 'expect', token: { title: 'expect', meta: how, pill: pass ? 'pass' : 'fail', lines: [`actual: ${actual.length} books`, `expected: ${expected.length} books`, pass ? 'match' : 'no match'], em: [2] }, ghosts: g, notes: { expect: pass ? 'Matches' : 'Does not match' }, tables: tables(), code: ['expect (data.value)'], file: 'impl',
      cap: o.assert === 'subset'
        ? `<code>containSubset</code> checks that every expected entry is found in the actual data, ignoring anything else. ${pass ? 'It is.' : 'At least one isn\'t.'}`
        : `<code>deep.equal</code> needs the same books, the same elements and the same order. ${pass ? 'They match.' : 'They differ.'}`,
      simple: pass ? 'The checklist matches what came back.' : 'Something on the checklist doesn\'t match what came back.' });
    const missing = expected.filter((e) => !actual.some((a) => isSubset(a, e))).length;
    const extra = actual.filter((a) => !expected.some((e) => same(a, e))).length;
    steps.push({ at: 'test:back', token: { title: pass ? 'Passed' : 'Failed', meta: RUNNERS[o.runner], pill: pass ? 'pass' : 'fail', lines: pass ? ['should allow fetching', 'lists of books: passed'] : ['should allow fetching', 'lists of books: failed', `expected ${expected.length}, got ${actual.length}`, ...(missing ? [`${missing} expected not found`] : []), ...(o.assert !== 'subset' && extra ? [`${extra} actual not expected`] : [])], em: pass ? [] : [1] }, ghosts: g, tables: tables(), code: [], file: 'run',
      cap: pass ? 'The test passes. The runner reports it, and <code>afterAll()</code> shuts the server down once all tests have finished.' : 'The assertion throws, so the test fails, and the runner shows what differs. Checking data before the status gives you this rich information.',
      simple: pass ? 'The test passes.' : 'The test fails and shows what was different.' });
    return { steps, outcome: pass ? 'Test passed' : 'Test failed', tone: pass ? 'ok' : 'fail', code: testCode(o, false), run: RUNNERS[o.runner] };
  }
  steps.push({ at: 'db', token: { title: 'query', meta: 'to SQLite', pill: 'SELECT', lines: ['SELECT … FROM Books'] }, ghosts: g, active: ['cat'], tables: tables({ hi: BOOKS.map((b) => b.ID) }), code: ['expect (await SELECT.from(Books))'], file: 'impl',
    cap: 'Both reads end up as queries on the same database.', simple: 'The database is asked the same question twice.' });
  steps.push({ at: 'db:back', token: { title: 'rows', meta: '5 rows', pill: 'rows', lines: BOOKS.map((b) => `{ ID: ${b.ID}, … }`) }, ghosts: g, active: ['cat'], tables: tables(), code: [], file: 'impl',
    cap: 'The same rows come back for both.', simple: 'Both answers come back.' });
  steps.push({ at: 'expect', token: { title: 'expect', meta: 'eql', pill: 'pass', lines: ['SELECT.from(Books)', '.to.eql', 'CatalogService.read(Books)', 'match'], em: [3] }, ghosts: g, notes: { expect: 'Matches' }, tables: tables(), code: ['.to.eql'], file: 'impl',
    cap: '<code>expect(...).to.eql(...)</code> compares the two results: they are the same.', simple: 'Both answers are the same.' });
  steps.push({ at: 'test:back', token: { title: 'Passed', meta: RUNNERS[o.runner], pill: 'pass', lines: ['reads the same books', 'through the service API: passed'] }, ghosts: g, tables: tables(), code: [], file: 'run',
    cap: 'The test passes without any HTTP request.', simple: 'The test passes.' });
  return { steps, outcome: 'Test passed', tone: 'ok', code: testCode(o, true), run: RUNNERS[o.runner] };
}

const FOUR = ALL.replace(/,\n  \{ "ID": 252, "title": "Eleonora" \}/, '');
const LAB_DEFAULTS = { mode: 'http', runner: 'node', url: 'Books?$select=ID,title', assert: 'equal', expected: ALL };
const PRESETS = [
  { label: 'All five books', values: {}, expect: 'Test passed', note: 'capire\'s own test: the five books, in this order.' },
  { label: 'Eleonora missing', values: { expected: FOUR }, expect: 'Test failed', note: 'deep.equal is exact: one book too many in the actual data fails it.' },
  { label: 'Same, with containSubset', values: { expected: FOUR, assert: 'subset' }, expect: 'Test passed', note: 'Every expected book is there; containSubset ignores the extra one.' },
  { label: 'First two with $top', values: { url: 'Books?$select=ID,title&$top=2', expected: '[\n  { "ID": 201, "title": "Wuthering Heights" },\n  { "ID": 207, "title": "Jane Eyre" }\n]' }, expect: 'Test passed', note: 'Only two rows come back.' },
  { label: 'Only IDs selected', values: { url: 'Books?$select=ID' }, expect: 'Test failed', note: 'The books come back without titles, so they no longer equal the expected ones.' },
  { label: 'Same test, run with Vitest', values: { runner: 'vitest' }, expect: 'Test passed', note: 'The test code stays the same: it only uses the common APIs.' },
  { label: 'Service API, no HTTP', values: { mode: 'api' }, expect: 'Test passed', note: 'Tests the service implementation, excluding the protocols layer.' },
];

const SCEN = { pass: { ...LAB_DEFAULTS }, fail: { ...LAB_DEFAULTS, expected: FOUR }, api: { ...LAB_DEFAULTS, mode: 'api' } };

export function mountCdsTest(stage) {
  const choices = stage.querySelector('#ts-choices');
  const flow = new Flow(stage.querySelector('#ts-flow'), { actors: ACTORS, label: 'A test launching the server, sending a request and checking the result' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate(v)]));
  const code = codePanel(stage.querySelector('#ts-code'), [
    { id: 'impl', label: 'test/odata.test.js', lang: 'js', code: S.pass.code },
    { id: 'run', label: 'terminal', lang: 'text', code: `$ ${S.pass.run}` },
  ], { label: 'Test file and command' });
  let run = S.pass;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show(st.file || 'impl', st.file === 'run' ? [1] : st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Test flow' });
  const load = (r) => { run = r; code.setCode('impl', r.code); code.setCode('run', `$ ${r.run}`); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Edit the request, the expected value and the runner',
    intro: 'Change the URL, what you expect and how you compare, then run the test. Pick another runner to see that the test code stays the same.',
    fields: [
      { id: 'mode', label: 'Test through', type: 'select', options: [['http', 'HTTP: GET helper'], ['api', 'Service API, no HTTP']] },
      { id: 'runner', label: 'Test runner', type: 'select', options: Object.entries(RUNNERS).map(([k, v]) => [k, v]) },
      { id: 'url', label: 'GET URL (after defaults.path)', type: 'text', hint: 'Books with $select=ID,title and optionally $top=n' },
      { id: 'assert', label: 'Assertion', type: 'select', options: [['equal', '.to.deep.equal'], ['subset', '.to.containSubset']] },
      { id: 'expected', label: 'Expected data.value (JSON)', type: 'json', rows: 7, wide: true },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ts-fix', title: 'Fix the failing test',
        task: 'The expected list is missing a book, so the test fails. Fix the expectation with <code>deep.equal</code> kept.',
        start: { expected: FOUR }, outcome: 'Test passed',
        check: (v) => (v.assert === 'equal' && v.mode === 'http' ? true : 'Keep deep.equal and the HTTP test.'),
        hint: 'Which book is in the table but not in the list?', solution: { expected: ALL },
        done: 'The test now matches the five books in the database, in order.' },
      { id: 'ts-subset', title: 'Check only what matters',
        task: 'Expect only <code>{ "ID": 201, "title": "Wuthering Heights" }</code> and still pass, while all five books come back.',
        start: { expected: '[\n  { "ID": 201, "title": "Wuthering Heights" }\n]' }, outcome: 'Test passed',
        check: (v) => (v.url.trim() === 'Books?$select=ID,title' ? true : 'Keep the URL Books?$select=ID,title, so all five come back.'),
        hint: 'capire\'s best practice: make minimal assumptions with one of the chai-subset APIs.', solution: { expected: '[\n  { "ID": 201, "title": "Wuthering Heights" }\n]', assert: 'subset' },
        done: '<code>containSubset</code> checks for essential information only, so the test survives extra books or elements.' },
      { id: 'ts-top', title: 'Ask for two books',
        task: 'Keep the expected list of the first two books with <code>deep.equal</code>, and change the request so the test passes.',
        start: { expected: '[\n  { "ID": 201, "title": "Wuthering Heights" },\n  { "ID": 207, "title": "Jane Eyre" }\n]' }, outcome: 'Test passed',
        check: (v) => (v.assert === 'equal' ? true : 'Keep deep.equal.'),
        hint: 'One OData query option limits the number of rows.', solution: { url: 'Books?$select=ID,title&$top=2', expected: '[\n  { "ID": 201, "title": "Wuthering Heights" },\n  { "ID": 207, "title": "Jane Eyre" }\n]' },
        done: '<code>$top=2</code> returns the first two books, which now equal the expected list.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="pass"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'When does <code>cds.test()</code> start the server?', options: ['In a beforeAll() hook', 'Before each test', 'Only when you call GET'], answer: 0,
      why: 'It launches a CDS server in a <code>beforeAll()</code> hook with an arbitrary port, and shuts it down in <code>afterAll()</code>.' },
    { q: 'What should be the first thing a test file does?', options: ['Load cds.env', 'Call cds.test()', 'Call process.chdir()'], answer: 1,
      why: 'capire: don\'t load <code>cds.env</code> before <code>cds.test()</code>, so that it and all plugins are loaded from the test\'s target folder. Prefer <code>cds.test.in()</code> over <code>process.chdir()</code>.' },
    { q: 'Which check does capire recommend over comparing <code>error.message</code>?', options: ['Checking error.code', 'Comparing a snapshot of the whole response'], answer: 0,
      why: 'Error messages might change without breaking the functionality; check for guaranteed stable error codes instead, like <code>expect (error.code) .to.equal (\'READONLY_ENTITY\')</code>.' },
    { q: 'Your tests run with Jest. What does <code>cds.test.expect</code> give you there?', options: ['The original chai.expect', 'A simple emulation of chai.expect with the most common APIs'], answer: 1,
      why: 'With Chai 6, an ESM library, it\'s no longer possible to provide the original <code>chai.expect</code> in Jest. Within Jest runs, <code>cds.test.expect</code> provides a simple emulation that supports the most commonly used Chai APIs, but not all of them.' },
    { q: 'How often should you call <code>cds.test</code> in one test file?', options: ['Once', 'Once per test'], answer: 0,
      why: '<code>@sap/cds</code> relies on server state like <code>cds.model</code>. Running <code>cds.test</code> multiple times within the same file can lead to conflicting state.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ts-flow'));
  }
  return { flow, player };
}
