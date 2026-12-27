// Scene: cds.connect.to('ReviewsService') as an actor flow. Your code asks for a service by
// name; cds.connect looks up its entry in cds.requires, fills in credentials (from
// .cdsrc-private.json, process.env or .env), follows the kind to an implementation and
// constructs the instance, cached in cds.services. Your code then reads Reviews through that
// client proxy from the remote service. Code and configuration are capire's (node.js/cds-connect).
// One simulate(cfg) drives the scenario buttons and the lab.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-connect';
const REVIEWS_URL = 'http://localhost:4005/reviews';

const REQUIRES_JSON = `{
  "db": {
    "kind": "sqlite",
    "credentials": { "url": "db.sqlite" }
  },
  "ReviewsService": {
    "kind": "odata", "model": "@capire/reviews"
  },
  "OrdersService": {
    "kind": "odata", "model": "@capire/orders"
  }
}`;
const pkgFor = (text) => `{"cds":{\n  "requires": ${text.trim().split('\n').join('\n  ')}\n}}`;

const KINDS = `"cds": { "requires": {
  "sqlite": { "impl": "[...]/sqlite/service" },
  "odata": { "impl": "[...]/odata/service" },
}}`;
const KIND_IMPL = { sqlite: '[...]/sqlite/service', odata: '[...]/odata/service' };

// what each source provides, from capire's samples (ReviewsService and db only)
const SOURCES = {
  private: { label: '.cdsrc-private.json', lang: 'js', line: '"url"', provides: { ReviewsService: { url: REVIEWS_URL }, db: { url: 'db.sqlite' } }, code: `{
  "requires": {
    "ReviewsService": {
      "credentials": {
        "url": "http://localhost:4005/reviews"
      }
    },
    "db": {
      "credentials": {
        "url": "db.sqlite"
      }
    }
  }
}`, cap: 'through a <code>.cdsrc-private.json</code> file for hybrid testing. Make sure it is not checked into your project.' },
  env: { label: 'shell', meta: 'process.env', lang: 'text', line: 'export cds_requires_', env: true, provides: { ReviewsService: { url: REVIEWS_URL }, db: { database: 'sqlite.db' } }, code: `export cds_requires_ReviewsService_credentials_url=http://localhost:4005/reviews
export cds_requires_db_credentials_database=sqlite.db
cds watch fiori`, cap: 'through process environment variables, for example in ad-hoc tests from the command line.' },
  dotenv: { label: '.env', lang: 'text', line: 'cds.requires.', env: true, provides: { ReviewsService: { url: REVIEWS_URL }, db: { database: 'sqlite.db' } }, code: `cds.requires.ReviewsService.credentials = { "url": "http://localhost:4005/reviews" }
cds.requires.db.credentials.database = sqlite.db`, cap: 'in a <code>.env</code> file for repeated local tests. Never check in or deploy such files.' },
  none: { label: 'no binding', lang: 'text', line: '', provides: {}, code: '# no .cdsrc-private.json, no env variables, no .env file', cap: '' },
};

const REVIEWS = [
  { ID: 1, subject: '201', rating: 5 },
  { ID: 2, subject: '251', rating: 4 },
  { ID: 3, subject: '271', rating: 3 },
];

const SVC_ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="4"/><path d="M4 12h24"/><path d="M10 18h4M10 22h8" stroke-linecap="round"/></svg>';

const ACTORS = [
  { id: 'code', kind: 'app', title: 'Your code', sub: 'srv/cat-service.js', outCaption: 'Asks for a service', inCaption: 'Gets the result', grow: 1.15, min: 210,
    info: { what: 'Your service implementation. It needs data from another service, so it asks <code>cds.connect.to</code> for that service by name.',
      like: 'Picking up the phone and asking the switchboard to put you through to "Reviews".',
      capire: 'Use <code>cds.connect.to()</code> to connect to services configured in a project\'s <code>cds.requires</code> configuration.',
      code: "const ReviewsService = await cds.connect.to('ReviewsService')", href: `${CAPIRE}#cds-connect-to` } },
  { id: 'connect', kind: 'service', title: 'cds.connect.to', sub: '@sap/cds', grow: 2.7,
    info: { what: 'Finds the configuration for the name, fills in how to reach the service, builds a client for it and remembers it.',
      like: 'A switchboard: it looks up the number, dials it, and keeps the line for the next call.',
      capire: 'Services frequently consume other services, which could be <strong>local</strong> services served by the same process, or <strong>external</strong> services, for example consumed through OData.', href: CAPIRE },
    stations: [
      { id: 'lookup', title: 'cds.requires', code: 'look up by name', does: 'Finds the entry for the name',
        info: { what: 'The name is looked up in the <code>cds.requires</code> section of your configuration. The entry says what kind of service it is and which model describes it.',
          like: 'The address book. No entry, no number to call.',
          capire: 'Argument <code>name</code> is used to look up connect options from configured services, which are defined in the <code>cds.requires</code> section of your <em>package.json</em> or <em>.cdsrc.json</em> or <em>.yaml</em> files.',
          code: '"ReviewsService": {\n  "kind": "odata", "model": "@capire/reviews"\n}', href: `${CAPIRE}#cds-env-requires` } },
      { id: 'creds', title: 'credentials', code: 'filled in', does: 'Fills in how to reach the service',
        info: { what: 'The service binding: how to reach the service, most of all its <code>url</code>. It comes from a private file, environment variables or a <code>.env</code> file, never from <code>package.json</code>.',
          like: 'The phone number and door code, kept on a private note rather than printed in the public address book.',
          capire: 'General rule of thumb: <code>.credentials</code> are always filled (and overridden) from process environment on process start.', href: `${CAPIRE}#service-bindings` } },
      { id: 'make', title: 'kind', code: 'impl, instance', does: 'Builds the client and caches it',
        info: { what: 'The <code>kind</code> leads to a default configuration with an <code>impl</code>, the module that implements the client. The instance is built and kept in <code>cds.services</code>.',
          like: 'Choosing the right kind of phone for the line, an OData phone or a database phone, then keeping it on the desk.',
          capire: 'When connecting to a service using <code>cds.connect.to()</code>, the service instance is cached in <code>cds.services</code> under the service name.',
          code: KINDS, href: `${CAPIRE}#cds-connect-caching` } },
      { id: 'proxy', title: 'ReviewsService', code: 'client proxy', lane: 'out', does: 'Hands the result back to your code',
        info: { what: 'The instance your code gets. You call <code>read</code>, <code>run</code> and friends on it as if the service were local; it talks to the remote service for you.',
          like: 'A phone handset: you talk into it as if the other person were in the room.',
          capire: 'The method returns a <em>Promise</em> resolving to a <em>Service</em> instance which acts as a client proxy to the service\'s API, allowing you to call its methods and access its data using common <code>cds.Service</code> methods, for example:',
          code: "let reviews = await ReviewsService.read ('Reviews')", href: `${CAPIRE}#cds-connect-to` } },
    ] },
  { id: 'remote', kind: 'db', title: 'ReviewsService', sub: 'remote, localhost:4005', grow: 1.35, min: 250, inCaption: 'Request in', outCaption: 'Data out',
    info: { what: 'The other service, running in its own process at capire\'s sample URL <code>http://localhost:4005/reviews</code>. Your app does not serve it.',
      like: 'The other shop across town that you phone for reviews.' },
    table: { name: 'Reviews', key: 'ID', columns: ['ID', 'subject', 'rating'], rows: REVIEWS,
      info: { what: 'Sample reviews held by the remote service. Rows light up when your read reaches them.', like: 'The other shop\'s notebook of customer ratings.' } } },
];

const DEF = { name: 'ReviewsService', requires: REQUIRES_JSON, source: 'private', again: false, adhoc: false };
const CASES = { private: { ...DEF }, env: { ...DEF, source: 'env' }, dotenv: { ...DEF, source: 'dotenv' }, again: { ...DEF, again: true } };

function simulate(c) {
  const name = String(c.name ?? '').trim();
  if (!/^[A-Za-z][\w.-]*$/.test(name)) throw new LabError('Give a service name like ReviewsService.');
  const req = parseJson(c.requires, 'The cds.requires section');
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new LabError('cds.requires must be one JSON object with an entry per service, like { "ReviewsService": { "kind": "odata" } }.');
  const entry = req[name];
  if (!entry) throw new LabError(`There's no entry "${name}" in cds.requires. The name is used to look up connect options there: add an entry, or use a name that has one. What happens without one isn't modelled.`);
  if (entry === true) throw new LabError(`Since August 2025, capire's release notes let you configure a remote service without kind, even as "${name}": true, with the best protocol chosen automatically. That isn't modelled here: give an object with kind odata or sqlite, or an impl.`);
  if (typeof entry !== 'object' || Array.isArray(entry)) throw new LabError(`The entry "${name}" must be an object, like { "kind": "odata" }.`);
  const known = ['kind', 'impl', 'model', 'service', 'credentials'];
  const extra = Object.keys(entry).filter((k) => !known.includes(k));
  if (extra.length) throw new LabError(`This simulation knows the entry options ${known.join(', ')}, not ${extra.join(', ')}.`);
  if (entry.impl !== undefined && typeof entry.impl !== 'string') throw new LabError('impl must be a module path string, like "./srv/reviews-mock.js".');
  if (entry.impl === undefined && entry.kind === undefined) throw new LabError('An entry without kind lets CAP pick the protocol automatically (capire release notes, August 2025). That isn\'t modelled here: give kind odata or sqlite, or an impl.');
  if (entry.impl === undefined && !KIND_IMPL[entry.kind]) throw new LabError(`capire's sample default configurations are for kinds sqlite and odata, not ${entry.kind}. Use one of them, or give an impl.`);
  if (entry.credentials !== undefined && (typeof entry.credentials !== 'object' || Array.isArray(entry.credentials) || entry.credentials === null)) throw new LabError('credentials must be an object, like { "url": "http://localhost:4005/reviews" }.');
  const src = SOURCES[c.source];
  const impl = entry.impl ?? KIND_IMPL[entry.kind];
  const custom = entry.impl !== undefined;
  const cached = c.again && !c.adhoc;

  // credentials: the source fills in (and, for process env, overrides) what the entry has
  const fromSrc = src.provides[name];
  let creds = entry.credentials, credFrom = entry.credentials ? 'package.json' : null;
  if (fromSrc) {
    if (entry.credentials && !src.env) throw new LabError('Credentials in both package.json and .cdsrc-private.json: their order isn\'t described on this page, so it isn\'t modelled. Remove one.');
    creds = { ...(entry.credentials || {}), ...fromSrc };
    credFrom = src.meta ?? src.label;
  }
  if (!creds && !custom) throw new LabError(`No credentials for ${name}: such entries expect a service binding at runtime. Pick a source that has one (the samples cover ReviewsService and db), or add credentials. What happens without one isn't modelled.`);
  const url = creds?.url;
  const reads = name === 'ReviewsService' && !custom && entry.kind === 'odata' && url === REVIEWS_URL;

  const T = (x = {}) => ({ remote: { rows: REVIEWS, ...x } });
  const opt = c.adhoc ? `, { kind: '${entry.kind ?? 'odata'}' }` : '';
  const callCode = `cds.connect.to('${name}'${opt})`;
  const call = { title: 'cds.connect.to', meta: c.again ? 'again' : 'by name', pill: `to('${name}')`, lines: ['cds.connect.to (', `  '${name}'${c.adhoc ? ',' : ')'}`, ...(c.adhoc ? [`  { kind: '${entry.kind ?? 'odata'}' })`] : [])] };
  const g = { code: { ...call, title: c.again ? 'Asked again' : 'Asked' } };
  const S = [];
  S.push({ at: 'code', token: call, tables: T(), file: 'code', code: [callCode],
    cap: c.again ? `Somewhere else in your app, code asks for <code>'${name}'</code> once more${c.adhoc ? ', again with ad-hoc options' : ''}.`
      : `Your code asks for a service by name${c.adhoc ? ', and passes ad-hoc options too' : ''}. The method returns a promise resolving to a Service instance which acts as a client proxy to the service's API.`,
    simple: c.again ? `Your code asks for ${name} a second time.` : `Your code asks to be put through to ${name}.` });
  if (cached) {
    S.push({ at: 'lookup', token: { title: 'cds.services', meta: 'cached', pill: 'cached', lines: [name, '  already connected'] }, ghosts: g, notes: { lookup: 'Found in cds.services' }, tables: T(), file: 'code', code: [callCode],
      cap: 'The service instance is cached in <code>cds.services</code> under the service name. Subsequent calls with the same service name will all return the same instance.',
      simple: 'It remembers this one from last time, so it doesn\'t look anything up.' });
    S.push({ at: 'make', token: { title: 'same instance', meta: 'from cache', pill: 'same instance', lines: ['nothing to construct'] }, ghosts: g, dim: ['creds'], notes: { creds: 'Not needed again', make: 'Same instance' }, tables: T(), file: 'code', code: [callCode],
      cap: 'No new lookup of credentials, no new instance: you get the one from the first call. With ad-hoc options, by contrast, the instance is not cached.',
      simple: 'You get the very same connection as before; nothing new is built.' });
  } else {
    const shown = Object.entries(entry).filter(([k]) => k !== 'credentials').map(([k, v]) => [k, JSON.stringify(v).replace(/"/g, "'")]);
    S.push({ at: 'lookup', token: { title: `requires.${name}`, meta: 'config', pill: 'cds.requires', lines: shown.length ? shown : ['{}'] }, ghosts: g, notes: { lookup: 'Entry found' }, tables: T(), file: 'requires', code: [`"${name}"`],
      cap: 'The name is used to look up connect options from configured services, in the <code>cds.requires</code> section of your configuration. Such an entry also tells the service loader not to serve that service as part of your application.',
      simple: `It finds ${name} in the address book of your configuration.` });
    const credLines = creds ? Object.entries(creds).map(([k, v]) => [k, String(v)]) : ['none needed by', `  ${impl}?`];
    const credCap = !creds ? `There are no credentials. With an <code>impl</code> of your own, what it needs is up to that module.`
      : credFrom === 'package.json' ? 'Credentials come straight from the entry in <code>package.json</code>. That works, but never add secrets or passwords to <code>package.json</code> or <code>.cdsrc.json</code>.'
        : `Credentials are filled in: ${src.cap}${entry.credentials && src.env ? ' They override the ones in <code>package.json</code>: <code>.credentials</code> are always filled (and overridden) from process environment on process start.' : ''} Never add secrets or passwords to <code>package.json</code> or <code>.cdsrc.json</code>.`;
    S.push({ at: 'creds', token: { title: 'credentials', meta: credFrom ?? 'none', pill: 'credentials', lines: credLines }, ghosts: g, notes: { creds: credFrom ? `From ${credFrom}` : 'None' }, tables: T(), file: credFrom === 'package.json' || !creds ? 'requires' : 'creds', code: credFrom === 'package.json' || !creds ? [`"${name}"`] : [src.line],
      cap: credCap, simple: creds ? `It adds the address to reach it, taken from ${credFrom}.` : 'There is no address to add here.' });
    S.push({ at: 'make', token: { title: 'instance', meta: custom ? 'impl' : `kind '${entry.kind}'`, pill: 'new instance', lines: [...(custom ? [] : [['kind', `'${entry.kind}'`]]), ['impl', `'${impl}'`], c.adhoc ? 'not cached' : 'cached in cds.services'], em: [custom ? 0 : 1] }, ghosts: g, notes: { make: c.adhoc ? 'Constructs, not cached' : 'Constructs, caches' }, tables: T(), file: custom ? 'requires' : 'kinds', code: custom ? ['"impl"'] : [`"${entry.kind}": { "impl"`],
      cap: (custom ? `The entry's <code>impl</code> is loaded: <code>cds.connect.to('${name}')</code> would load the specific service implementation from <code>${impl}</code>.`
        : `Service configurations inherit from each other along kind chains: <code>${entry.kind}</code> leads to an <code>impl</code>, the module that implements the client.`)
        + (c.adhoc ? ' The instance is constructed, but because ad-hoc options are provided, it is not cached.' : ' The instance is constructed and cached in <code>cds.services</code>.'),
      simple: c.adhoc ? 'It builds a new connection, but because you passed extra options it doesn\'t keep it for next time.' : 'It builds the connection and keeps it, so the next ask gets the same one.' });
  }
  const outcome = cached ? 'OK: same instance from cds.services'
    : custom ? `OK: new instance from ${impl}${c.adhoc ? ', not cached' : ''}`
      : `OK: new instance${c.adhoc ? ', not cached' : ''}, credentials from ${credFrom}`;
  if (!reads) {
    S.push({ at: 'code:back', token: { title: name, meta: 'instance', pill: 'instance', lines: [`${name}`, '  a Service instance'] }, ghosts: g, tables: T(), file: 'code', code: [callCode],
      cap: `The promise resolves to the <code>${name}</code> instance.${name === 'ReviewsService' && url !== REVIEWS_URL && !custom ? ' The stage\'s remote service runs at capire\'s sample URL, so reading from another URL isn\'t shown.' : ''}`,
      simple: `Your code gets the connection to ${name}.` });
    return { steps: S, outcome, code: { name, callCode, read: false, src: c.source, requires: c.requires } };
  }
  const read = { title: 'read', meta: 'via the proxy', pill: "read('Reviews')", lines: ['ReviewsService.read (', "  'Reviews')"] };
  S.push({ at: 'make', token: read, ghosts: g, notes: { make: cached ? 'Same instance' : 'Instance ready' }, tables: T(), file: 'code', code: ["ReviewsService.read ('Reviews')"],
    cap: 'The promise resolves to the instance, and your code reads <code>Reviews</code> through it, as if the service were local.', simple: 'Your code asks the connection for all reviews.' });
  S.push({ at: 'remote', token: { title: 'request', meta: 'to the URL', pill: 'GET Reviews', lines: ['http://localhost', '  :4005/reviews', '  /Reviews'] }, ghosts: g, active: ['make'], tables: T({ hi: [1, 2, 3] }), file: cached || credFrom === 'package.json' ? 'code' : 'creds', code: cached || credFrom === 'package.json' ? ["ReviewsService.read ('Reviews')"] : [src.line],
    cap: 'The client sends the request to the remote service at the URL from the credentials. All three reviews match.', simple: 'The request travels to the other service\'s address, and it finds three reviews.' });
  S.push({ at: 'remote:back', token: { title: 'data', meta: '3 rows', pill: '3 rows', lines: REVIEWS.map((r) => `${r.ID}  ${r.subject}  ${r.rating}`) }, ghosts: g, tables: T(), file: 'code', code: ["ReviewsService.read ('Reviews')"],
    cap: 'The remote service answers with the data.', simple: 'The other service sends the reviews back.' });
  S.push({ at: 'proxy', token: { title: 'reviews', meta: 'array', pill: 'reviews', lines: REVIEWS.map((r) => `{ ID: ${r.ID}, rating: ${r.rating} }`) }, ghosts: g, notes: { proxy: 'Hands back the result' }, tables: T(), file: 'code', code: ['let reviews'],
    cap: 'The client proxy hands the result back to your code. capire doesn\'t describe how it converts the response, so the rows are shortened.', simple: 'The connection hands the answer back to your code.' });
  S.push({ at: 'code:back', token: { title: 'reviews', meta: '3 rows', pill: '3 rows', lines: ['[', ...REVIEWS.map((r) => `  { ID: ${r.ID}, … },`), ']'] }, ghosts: g, tables: T(), file: 'code', code: ['let reviews'],
    cap: '<code>await ReviewsService.read(\'Reviews\')</code> resolves: <code>reviews</code> holds the three rows.', simple: 'Your code has the three reviews.' });
  return { steps: S, outcome, code: { name, callCode, read: true, src: c.source, requires: c.requires } };
}

const codeFor = (k) => `const ${k.name.replace(/[^\w]/g, '_')} = await ${k.callCode}${k.read ? `\nlet reviews = await ${k.name}.read ('Reviews')` : ''}`;

const PRESETS = [
  { label: 'From .cdsrc-private.json', values: {}, expect: 'OK: new instance, credentials from .cdsrc-private.json', note: 'The entry has kind and model; the private file adds the URL.' },
  { label: 'From process.env', values: { source: 'env' }, expect: 'OK: new instance, credentials from process.env', note: '<code>cds_requires_ReviewsService_credentials_url</code> fills in the URL.' },
  { label: 'Connect a second time', values: { again: true }, expect: 'OK: same instance from cds.services', note: 'Subsequent calls with the same service name all return the same instance.' },
  { label: 'Again, with ad-hoc options', values: { again: true, adhoc: true }, expect: 'OK: new instance, not cached, credentials from .cdsrc-private.json', note: 'If ad-hoc options are provided, the instance is not cached, so a new one is built.' },
  { label: 'URL in package.json', values: { source: 'none', requires: '{\n  "ReviewsService": {\n    "kind": "odata",\n    "credentials": {\n      "url": "http://localhost:4005/reviews"\n    }\n  }\n}' }, expect: 'OK: new instance, credentials from package.json', note: 'It works, but capire warns: never add secrets or passwords to package.json.' },
  { label: 'package.json, overridden by .env', values: { source: 'dotenv', requires: '{\n  "ReviewsService": {\n    "kind": "odata",\n    "credentials": {\n      "url": "http://localhost:4004/old"\n    }\n  }\n}' }, expect: 'OK: new instance, credentials from .env', note: '<code>.credentials</code> are always filled (and overridden) from process environment on process start.' },
  { label: 'Connect to db', values: { name: 'db', source: 'none' }, expect: 'OK: new instance, credentials from package.json', note: 'Kind <code>sqlite</code> leads to the SQLite implementation. No read is shown for it.' },
  { label: 'impl of your own', values: { source: 'none', requires: '{\n  "ReviewsService": { "impl": "./srv/reviews-mock.js" }\n}' }, expect: 'OK: new instance from ./srv/reviews-mock.js', note: 'Prefix the module path in <code>impl</code> with <code>./</code> to refer to a file relative to your project root.' },
];

export function mountConnect(stage) {
  const choices = stage.querySelector('#cc-choices');
  const host = stage.querySelector('#cc-flow');
  const flow = new Flow(host, { actors: ACTORS, label: 'cds.connect.to resolving a required service, then a read through it' });
  host.querySelector('[data-actor="remote"] .fl-icon').innerHTML = SVC_ICON;
  let k = 'private';
  const first = simulate(CASES[k]);
  const code = codePanel(stage.querySelector('#cc-code'), [
    { id: 'code', label: 'your code', lang: 'js', code: codeFor(first.code) },
    { id: 'requires', label: 'package.json', lang: 'js', code: pkgFor(REQUIRES_JSON) },
    { id: 'creds', label: SOURCES[k].label, lang: SOURCES[k].lang, code: SOURCES[k].code },
    { id: 'kinds', label: 'kinds', lang: 'js', code: KINDS },
  ], { label: 'Code, configuration and credentials' });
  const S = Object.fromEntries(Object.entries(CASES).map(([x, c]) => [x, simulate(c).steps]));
  let steps = S[k];
  flow.reserve(Object.values(S).flat());

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Connecting to a service' });
  function setFiles(kc) {
    const src = SOURCES[kc.src];
    code.setCode('code', codeFor(kc));
    code.setCode('requires', pkgFor(kc.requires));
    code.setCode('creds', src.code);
    const tab = stage.querySelector('#cc-code-tab-creds');
    if (tab) tab.textContent = src.label;
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    k = b.dataset.sc;
    steps = S[k];
    setFiles(simulate(CASES[k]).code);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the name, the configuration and the credentials',
    intro: 'Edit the <code>cds.requires</code> section, pick the service name and where its credentials come from, then connect. Connect a second time, with or without ad-hoc options, to see the cache at work.',
    fields: [
      { id: 'name', label: 'cds.connect.to(name)', type: 'text', hint: 'An entry in cds.requires' },
      { id: 'source', label: 'Credentials from', type: 'select', options: [['private', '.cdsrc-private.json'], ['env', 'process.env'], ['dotenv', '.env file'], ['none', 'none of these']] },
      { id: 'requires', label: 'cds.requires in package.json (JSON)', type: 'json', rows: 9, wide: true, hint: 'Entries with kind (odata, sqlite) or impl, model, service, credentials' },
      { id: 'again', label: 'This is the second call with this name', type: 'toggle' },
      { id: 'adhoc', label: 'Pass ad-hoc options <code>{ kind }</code>', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'cc-fresh', title: 'A fresh instance on the second call',
        task: 'This is the second <code>cds.connect.to(\'ReviewsService\')</code> in your app, so it gets the cached instance. Make it construct a new one instead, still as the second call.',
        start: { again: true }, outcome: 'OK: new instance, not cached, credentials from .cdsrc-private.json',
        check: (v) => (v.again ? true : 'Keep it the second call.'),
        hint: 'When does capire say an instance is not cached?', solution: { again: true, adhoc: true },
        done: 'If ad-hoc options are provided, the instance is not cached, so even a second call with the same name constructs a new one.' },
      { id: 'cc-no-binding', title: 'Connect with no binding source',
        task: 'There is no private file, no environment variable and no <code>.env</code> file. Connect to <code>ReviewsService</code> anyway, by changing <code>cds.requires</code>.',
        start: { source: 'none' }, outcome: 'OK: new instance, credentials from package.json',
        check: (v) => (String(v.name).trim() !== 'ReviewsService' ? 'Connect to ReviewsService.' : v.source !== 'none' ? 'Keep "none of these" as the source.' : true),
        hint: 'Credentials can sit in the entry itself, though capire warns against secrets there.', solution: { source: 'none', requires: '{\n  "ReviewsService": {\n    "kind": "odata",\n    "credentials": { "url": "http://localhost:4005/reviews" }\n  }\n}' },
        done: 'The entry\'s own <code>credentials</code> are used. It works, but never add secrets or passwords to <code>package.json</code> or <code>.cdsrc.json</code>.' },
      { id: 'cc-env-wins', title: 'Let the environment win',
        task: 'The entry in <code>package.json</code> has an old URL in its credentials. Keep it there, and make the credentials come from the process environment instead.',
        start: { source: 'none', requires: '{\n  "ReviewsService": {\n    "kind": "odata",\n    "credentials": {\n      "url": "http://localhost:4004/old"\n    }\n  }\n}' }, outcome: 'OK: new instance, credentials from process.env',
        check: (v) => { try { return JSON.parse(v.requires).ReviewsService?.credentials ? true : 'Keep the credentials in the package.json entry.'; } catch { return 'Keep cds.requires valid JSON.'; } },
        hint: 'Which source does capire say always fills and overrides <code>.credentials</code>?', solution: { source: 'env', requires: '{\n  "ReviewsService": {\n    "kind": "odata",\n    "credentials": {\n      "url": "http://localhost:4004/old"\n    }\n  }\n}' },
        done: '<code>.credentials</code> are always filled (and overridden) from process environment on process start, so <code>cds_requires_ReviewsService_credentials_url</code> wins over the entry.' },
    ],
    run: simulate,
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      setFiles(r.code);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="private"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Two modules both call <code>cds.connect.to(\'ReviewsService\')</code>. What do they get?', options: ['Two separate instances', 'The same instance'], answer: 1,
      why: 'The service instance is cached in <code>cds.services</code> under the service name, so subsequent calls with the same name all return the same instance.' },
    { q: 'When is the connected instance <em>not</em> cached?', options: ['When ad-hoc options are provided', 'When the service is remote', 'Never'], answer: 0,
      why: 'capire: if ad-hoc options are provided, the instance is not cached.' },
    { q: 'Where should the URL and secrets of a required service <em>not</em> go?', options: ['A .env file for local tests', 'package.json or .cdsrc.json', 'Process environment variables'], answer: 1,
      why: 'Never add secrets or passwords to <em>package.json</em> or <em>.cdsrc.json</em>. Credentials are filled from the process environment, a private file or service bindings.' },
    { q: 'What does an entry for <code>ReviewsService</code> in <code>cds.requires</code> tell the service loader?', options: ['To serve it in your app', 'Not to serve it, and to expect a service binding'], answer: 1,
      why: 'Such entries tell the service loader to not serve that service as part of your application, but expect a service binding at runtime to connect to the external provider.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
