// Scene: Security concepts and architecture. A request from the public zone passes the platform's
// gateway (TLS), the optional Application Router (login flow, browser session), CAP's pluggable
// security building blocks (Authentication, CAP Users, CAP Authorization) and your business logic,
// which uses platform services such as the persistence and identity services. Zones, building blocks,
// "secure by default", "don't rely on Application Router authentication" and "overrule fully" follow
// capire (guides/security/overview and guides/security/authentication). Node.js only.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const OV = 'https://cap.cloud.sap/docs/guides/security/overview';
const AU = 'https://cap.cloud.sap/docs/guides/security/authentication';

const SERVICES = [
  { key: 'ias', service: 'Identity Authentication', role: 'authenticates the business user' },
  { key: 'xsuaa', service: 'Authorization and Trust Mgmt.', role: 'roles and role collections' },
  { key: 'db', service: 'persistence service', role: 'stores business data' },
  { key: 'conn', service: 'SAP BTP Connectivity', role: 'secure channel to remote services' },
  { key: 'cred', service: 'SAP Credential Store', role: 'stores credentials at runtime' },
  { key: 'mal', service: 'SAP Malware Scanning', role: 'scans documents, no CAP integration' },
];

const MODELS = {
  admin: `using { sap.capire.bookshop as my } from '../db/schema';

service AdminService @(requires:'admin') {
  entity Books as projection on my.Books;
}`,
  any: `using { sap.capire.bookshop as my } from '../db/schema';

service AdminService @(requires:'any') {
  @readonly entity Books @(requires:'any')
    as projection on my.Books;
}`,
  none: `using { sap.capire.bookshop as my } from '../db/schema';

// no @requires: authenticated automatically
service AdminService {
  entity Books as projection on my.Books;
}`,
};

const IMPL = `// srv/admin-service.js: business logic only,
// no security code: decoupled by CAP
module.exports = class AdminService
  extends cds.ApplicationService { init() {
  this.after ('READ', 'Books', books => {...})
  return super.init()
}}`;

const ingressCfg = (on) => (on ? `// Overrule fully: authentication is done
// by the central ingress gateway, so CAP
// authentication is switched off with an
// empty custom implementation.
// The ingress forwards the request token
// in the Authorization header, so standard
// CAP authorization works properly.` : `// Secure by default: no configuration.
// Deployed CAP endpoints are authenticated
// automatically; production uses the
// platform's identity service.`);

const ACTORS = [
  { id: 'client', kind: 'user', title: 'Client', sub: 'public zone', outCaption: 'Sends a request', inCaption: 'Gets the response', grow: 1, min: 190,
    info: { what: 'A browser UI or a technical client. Anyone can be here, including attackers, so nothing on the server may rely on how a client behaves.', like: 'The street outside the shop: anyone walks by.',
      capire: 'Since malicious users have free access to the public zone, you must protect these endpoints carefully.', href: `${OV}#public-zone` } },
  { id: 'pz', kind: 'service', title: 'Platform zone', grow: 1.1,
    info: { what: 'Platform components and services that the application provider configures and maintains: the gateway, extra ingress routers, the database, the identity service.', like: 'The building\'s entrance and utilities, run for the shop.',
      capire: 'The platform zone contains all platform components and services that are <em>configured and maintained</em> by the application provider.', href: `${OV}#platform-zone` },
    stations: [
      { id: 'gw', title: 'gateway', code: 'TLS', does: 'Single entry point, ends TLS',
        info: { what: 'The platform\'s gateway is the only way in from the public zone. It exposes endpoints via TLS, so the CAP application itself can offer a pure HTTP endpoint.', like: 'The front door with the security desk.',
          capire: 'The platform\'s gateway provides a single point of entry for any incoming call and defines the API visible to the public zone.', href: `${OV}#platform-environment` } },
    ] },
  { id: 'az', kind: 'service', title: 'Application zone', sub: 'unit of trust', grow: 3,
    info: { what: 'All microservices that make up your CAP application: the optional Application Router, the CAP application service and an optional sidecar. They are tightly integrated and form a unit of trust.', like: 'The shop itself, run by one owner.',
      capire: 'The application zone comprises all microservices that represent a CAP application. They are tightly integrated and form a <strong>unit of trust</strong>.', href: `${OV}#application-zone` },
    stations: [
      { id: 'ar', title: 'App Router', code: 'optional', does: 'Login flow and browser session',
        info: { what: 'For UI requests, an optional reverse proxy that serves UI content, provides a login flow and manages the session with the browser. It does not shield the backend.', like: 'A host at the door who walks guests in.',
          capire: 'For a UI request, an Application Router instance acts as a proxy to manage the login flow and the browser session.', href: `${OV}#architecture-overview` } },
      { id: 'authn', title: 'Authentication', code: 'automatic', does: 'Checks who is calling',
        info: { what: 'The first building block: verifies who sent the request, integrated with the platform\'s identity service. All endpoints of deployed CAP applications are authenticated automatically.', like: 'Checking the ID card at the till.',
          capire: 'For instance, endpoints of deployed CAP applications are automatically authenticated, providing a secure baseline.', href: `${OV}#key-concept-secure-by-default` } },
      { id: 'users', title: 'CAP Users', code: 'req.user', does: 'Represents the request user',
        info: { what: 'The building block that represents the request user in CAP, with its roles. You can override it to match application-specific requirements.', like: 'A name badge with the person\'s roles on it.',
          capire: 'Likewise, you can override the CAP representation of the request user to match additional, application-specific requirements.', href: `${OV}#key-concept-customizable` } },
      { id: 'authz', title: 'CAP Authorization', code: '@requires', does: 'Checks what they may do',
        info: { what: 'The building block that checks the user\'s roles against the restrictions in your model. It stays within the application service, close to the data.', like: 'The rule that only staff go behind the counter.',
          capire: 'For example, authentication can be delegated to a separate ingress component, while authorization remains within the application service close to the data.', href: `${OV}#key-concept-pluggable` } },
      { id: 'logic', title: 'business logic', code: 'srv/admin-service.js', does: 'Your code, no security code',
        info: { what: 'Your handlers. They contain no security code: security functions are separate components, so your code isn\'t touched by security changes.', like: 'The shop assistant, who just serves.',
          capire: 'As security functions are factorized into independent components, <strong>application code is entirely decoupled</strong> and hence is not subject to change for any security-related adaptations.', href: `${OV}#key-concept-decoupled-coding` } },
    ] },
  { id: 'ps', kind: 'db', title: 'Platform services', sub: 'platform zone', grow: 1.6, min: 280, inCaption: 'Query in', outCaption: 'Rows out',
    info: { what: 'Battle-tested platform services that CAP integrates with, so your app doesn\'t do logins, passwords, sessions or cryptography itself.', like: 'The bank, the lock-maker and the vault the shop uses instead of building its own.',
      capire: 'Instead, <strong>CAP seamlessly integrates with battle-tested platform services</strong> that handle these critical security topics centrally.', href: `${OV}#btp-services` },
    table: { name: 'services', key: 'key', columns: ['service', 'role'], rows: SERVICES,
      info: { what: 'The most important security services of SAP BTP from capire, plus the persistence service. A row lights up when the request uses it.', like: 'The list of utilities the building provides.' } } },
];

const USER = { alice: 'alice' };

function simulate(o) {
  const S = [];
  const T = (extra = {}) => ({ ps: { rows: SERVICES, ...extra } });
  const ui = o.client !== 'tech';
  const viaAR = o.client === 'ar';
  const startAnon = viaAR && !o.login && o.model !== 'any';
  const login = !!o.login || startAnon;
  const ing = !!o.ingress;
  const model = o.model;
  if (ing && viaAR) throw new LabError('capire\'s "Overrule Fully" describes a service mesh where a central ingress gateway authenticates. It doesn\'t combine that with the Application Router\'s login flow, so pick a direct browser or a technical client.');
  if (ing && !login) throw new LabError('With authentication delegated to the ingress gateway, capire doesn\'t say how the ingress answers a request without a token. Tick "Logged in" to follow the request.');
  const who = !login ? 'anonymous' : 'alice';
  const reqTok = { title: ui ? 'GET /odata/v4/admin/Books' : 'GET /odata/v4/admin/Books', meta: ui ? 'browser' : 'technical client', pill: 'GET Books',
    lines: [['from', ui ? 'browser UI' : 'technical client'], ...(viaAR ? [['session', o.login ? 'yes' : 'not yet']] : [['token', login ? 'Authorization: Bearer …' : 'none']])] };
  const g = { client: { title: 'GET Books', meta: 'sent' } };
  S.push({ at: 'client', token: reqTok, tables: T(), file: 'model', code: [`service AdminService`],
    cap: `A request comes from the public zone: ${ui ? 'a browser UI' : 'a technical client'}${viaAR ? ' through the Application Router' : ui ? ' calling the CAP application directly, without the Application Router' : ''}${o.login ? '' : ', without being logged in'}.`,
    simple: o.login ? 'Someone asks the app for the list of books.' : 'Someone who hasn\'t logged in asks for the list of books.' });
  S.push({ at: 'gw', token: { title: 'HTTPS in', meta: 'gateway', pill: 'TLS', lines: ['TLS ends here', 'CAP gets pure HTTP', ...(ing ? ['ingress: authenticates'] : [])] }, ghosts: g, notes: { gw: ing ? 'Authenticates the token' : 'TLS terminated' }, tables: T(ing ? { hi: ['ias'] } : {}), file: ing ? 'cfg' : 'model', code: ing ? ['ingress gateway'] : [],
    cap: ing ? 'In a service mesh, authentication is fully delegated to a central ingress gateway, and the internal communication with the services is protected by a secure channel.' : 'Application and service endpoints are exposed externally by the API gateway via TLS protocol. Hence, the CAP application can offer a pure HTTP endpoint without having to enforce TLS and to deal with certificates.',
    simple: ing ? 'The front door checks who you are.' : 'The front door handles the encryption, so the app doesn\'t have to.' });

  const dimAR = viaAR ? [] : ['ar'];
  const arNote = viaAR ? {} : { ar: ui ? 'Bypassed' : 'Not used' };
  if (viaAR) {
    if (startAnon) {
      S.push({ at: 'ar', token: { title: 'login flow', meta: 'App Router', pill: 'login', lines: ['no session yet:', 'login with the', 'identity service'] }, ghosts: g, notes: { ar: 'Runs the login flow' }, tables: T({ hi: ['ias'] }), file: 'model', code: [],
        cap: 'No browser session yet: the Application Router provides the login flow, with the platform\'s identity service, and then manages the session with the browser.', simple: 'The host at the door asks you to log in first.' });
    }
    S.push({ at: 'ar', token: { title: 'forward', meta: 'App Router', pill: 'session', lines: [['session', login ? 'alice' : 'none'], 'forwards to the', 'CAP application'] }, ghosts: g, notes: { ar: login ? 'Session: alice' : 'No session' }, tables: T(), file: 'model', code: [],
      cap: `The Application Router acts as a reverse proxy wrapping the application service and forwards the request${login ? ' with the user\'s login' : ''}.`, simple: 'Then the host walks you in.' });
  }
  // authentication
  if (ing) {
    S.push({ at: 'authn', token: { title: 'switched off', meta: 'overrule fully', pill: 'off', lines: ['empty custom', 'authentication', 'token forwarded'] }, ghosts: g, notes: { ...arNote, authn: 'Switched off' }, dim: dimAR, tables: T(), file: 'cfg', code: ['empty custom implementation'],
      cap: 'In such architectures, CAP authentication is obsolete and can be deactivated entirely, in CAP Node.js with an empty custom authentication implementation. User propagation is done by forwarding the request token in the <code>Authorization</code> header.',
      simple: 'The app\'s own ID check is turned off, since the front door already did it.' });
  } else if (!login && model !== 'any') {
    S.push({ at: 'authn', token: { title: 'no login', meta: 'anonymous', pill: 'anonymous', lines: ['no token', 'endpoint is authenticated', 'automatically'] }, ghosts: g, notes: { ...arNote, authn: 'Rejects anonymous' }, dim: dimAR, tables: T(), file: 'cfg', code: ['Secure by default'],
      cap: `${viaAR ? '' : ui ? 'The browser bypassed the Application Router: don\'t rely on Application Router authentication, it does not shield the backend. ' : ''}The CAP endpoint is authenticated automatically, so a request without a token is rejected.`,
      simple: 'No ID, no entry: the app checks this itself.' });
    S.push({ at: 'client:back', route: 'direct', token: { title: 'Error response', meta: '401', pill: '401', lines: ['401 Unauthorized'] }, ghosts: g, notes: { ...arNote, authn: 'Rejected' }, dim: [...dimAR, 'users', 'authz', 'logic'], tables: T(), file: 'cfg', code: [],
      cap: 'A request as anonymous user without a token results in a <code>401 Unauthorized</code>. Business logic and data are never reached.', simple: 'You are turned away before anything else happens.' });
    return { steps: S, outcome: '401: missing authentication', tone: 'fail', who };
  } else {
    S.push({ at: 'authn', token: login ? { title: 'token', meta: 'verified', pill: 'verified', lines: [['user', 'alice'], 'verified with the', 'identity service'] } : { title: 'public', meta: "requires: 'any'", pill: 'public', lines: ['no token needed:', "@requires: 'any'"] }, ghosts: g, notes: { ...arNote, authn: login ? 'Verified' : 'Public endpoint' }, dim: dimAR, tables: T(login ? { hi: ['ias'] } : {}), file: login ? 'cfg' : 'model', code: login ? ['identity service'] : ["requires:'any'"],
      cap: login ? 'Authentication is covered by CAP-integration of the platform\'s identity services: the user is verified.' : 'Making endpoints public requires manual configuration in the CAP model: Books is annotated with the pseudo-role <code>any</code>, so it is not authenticated.',
      simple: login ? 'The app checks your ID with the identity service.' : 'This shelf was made public on purpose, so no ID is needed.' });
  }
  // users
  const roles = login ? (o.role ? ['admin'] : ['(none)']) : ['any'];
  S.push({ at: 'users', token: { title: 'req.user', meta: 'cds.User', pill: who, lines: [['id', `'${who}'`], ['roles', roles.join(', ')]] }, ghosts: g, notes: { ...arNote, users: who }, dim: dimAR, tables: T(), file: 'impl', code: [],
    cap: login ? `CAP represents the request user as <code>req.user</code>, here <code>alice</code>${o.role ? ' with the role <code>admin</code>' : ' without the role <code>admin</code>'}.` : 'Without a login, the request user is anonymous.',
    simple: login ? `You get a name badge${o.role ? ' that says admin' : ' with no admin role'}.` : 'You get a visitor badge.' });
  // authorization
  const needAdmin = model === 'admin';
  if (needAdmin && !(login && o.role)) {
    S.push({ at: 'authz', token: { title: 'check', meta: "requires: 'admin'", pill: 'no role', lines: [["needs", "'admin'"], ['user has', roles.join(', ')]] }, ghosts: g, notes: { ...arNote, authz: 'Role missing' }, dim: dimAR, tables: T(), file: 'model', code: ["requires:'admin'"],
      cap: `<code>AdminService</code> requires the role <code>admin</code>, which ${who} doesn't have.${ing ? ' Authorization remains within the application service close to the data, even with authentication delegated.' : ''}`, simple: 'Your badge doesn\'t allow this.' });
    S.push({ at: 'client:back', route: 'direct', token: { title: 'Error response', meta: '403', pill: '403', lines: ['403 Forbidden'] }, ghosts: g, notes: { ...arNote, authz: 'Rejected' }, dim: [...dimAR, 'logic'], tables: T(), file: 'model', code: [],
      cap: 'The request is rejected before your business logic runs. The details of these checks are on the Authentication and authorization page.', simple: 'You are told you may not do this.' });
    return { steps: S, outcome: '403: missing role', tone: 'fail', who };
  }
  S.push({ at: 'authz', token: { title: 'check', meta: model === 'admin' ? "requires: 'admin'" : model === 'any' ? "requires: 'any'" : 'no @requires', pill: 'ok', lines: model === 'admin' ? [['needs', "'admin'"], ['user has', 'admin']] : model === 'any' ? ['public: anyone'] : ['no restriction', 'authenticated user'] }, ghosts: g, notes: { ...arNote, authz: 'Allowed' }, dim: dimAR, tables: T(), file: 'model', code: model === 'admin' ? ["requires:'admin'"] : model === 'any' ? ["requires:'any'"] : ['no @requires'],
    cap: model === 'admin' ? `${who} has the role <code>admin</code> that <code>AdminService</code> requires.${ing ? ' Standard CAP authorization works because the ingress forwarded the token.' : ''}` : model === 'any' ? 'The pseudo-role <code>any</code> lets everyone in.' : 'No <code>@requires</code> on the service: any authenticated user may read it.',
    simple: 'Your badge allows this.' });
  S.push({ at: 'logic', token: { title: 'req', meta: 'cds.Request', pill: 'READ', lines: [['event', "'READ'"], ['target', 'Books']] }, ghosts: g, notes: { ...arNote, logic: 'No security code' }, dim: dimAR, tables: T(), file: 'impl', code: ["this.after ('READ'"],
    cap: 'Your business logic runs. It contains no security code: it is entirely decoupled and not subject to change for security-related adaptations.', simple: 'Now the shop assistant serves you, without worrying about security.' });
  S.push({ at: 'ps', token: { title: 'SELECT', meta: 'persistence', pill: 'SELECT', lines: ['SELECT … FROM Books'] }, ghosts: g, active: ['logic'], dim: dimAR, tables: T({ hi: ['db'] }), file: 'impl', code: [],
    cap: 'The persistence service, a platform service, stores the business data.', simple: 'The books are fetched from the database.' });
  S.push({ at: 'ps:back', token: { title: 'rows', meta: '5 books', pill: '5 rows', lines: ['Wuthering Heights, Jane Eyre,', 'The Raven, Eleonora, …'] }, ghosts: g, active: ['logic'], dim: dimAR, tables: T(), file: 'impl', code: [],
    cap: 'The rows come back to the application.', simple: 'The list comes back.' });
  const out = ing ? '200: authenticated by the ingress' : !login ? '200: public endpoint' : startAnon ? 'login flow, then 200' : '200: rows from the persistence service';
  S.push({ at: 'client:back', token: { title: 'HTTP response', meta: '200 OK', pill: '200 OK', lines: ['value: 5 books'] }, ghosts: g, dim: dimAR, tables: T(), file: 'model', code: [],
    cap: 'The response goes back the same way, encrypted again at the gateway. Every security function on the way was a separate building block.', simple: 'You get the list of books.' });
  return { steps: S, outcome: out, tone: 'ok', who };
}

// a browser via the App Router that is not logged in yet logs in on the way
function run(v) { return simulate(v); }

const DEF = { client: 'ar', login: true, role: true, model: 'admin', ingress: false };
const PRESETS = [
  { label: 'Browser via App Router', values: {}, expect: '200: rows from the persistence service', note: 'Every building block on the way, the persistence service at the end.' },
  { label: 'Browser, not logged in yet', values: { login: false }, expect: 'login flow, then 200', note: 'The Application Router provides the login flow.' },
  { label: 'Technical client with a token', values: { client: 'tech' }, expect: '200: rows from the persistence service', note: 'No Application Router for technical clients.' },
  { label: 'Bypass the App Router, no token', values: { client: 'direct', login: false }, expect: '401: missing authentication', note: 'Don\'t rely on Application Router authentication.' },
  { label: 'Logged in, no admin role', values: { role: false }, expect: '403: missing role', note: 'Authorization stays close to the data.' },
  { label: 'Public endpoint, anonymous', values: { client: 'tech', login: false, model: 'any' }, expect: '200: public endpoint', note: 'Making endpoints public requires manual configuration.' },
  { label: 'Ingress authenticates', values: { client: 'tech', ingress: true }, expect: '200: authenticated by the ingress', note: 'Overrule fully: CAP authentication switched off.' },
];
const SC = {
  ui: DEF,
  login: { ...DEF, login: false },
  tech: { ...DEF, client: 'tech' },
  bypass: { ...DEF, client: 'direct', login: false },
  role: { ...DEF, role: false },
  ingress: { ...DEF, client: 'tech', ingress: true },
};

export function mountSecurityOverview(stage) {
  const choices = stage.querySelector('#so-choices');
  const flow = new Flow(stage.querySelector('#so-flow'), { actors: ACTORS, label: 'A request through the zones and security building blocks of a deployed CAP application' });
  const code = codePanel(stage.querySelector('#so-code'), [
    { id: 'model', label: 'srv/admin-service.cds', lang: 'cds', code: MODELS.admin },
    { id: 'impl', label: 'srv/admin-service.js', lang: 'js', code: IMPL },
    { id: 'cfg', label: 'authentication', lang: 'js', code: ingressCfg(false) },
  ], { label: 'Model, business logic and authentication setup' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, run(v).steps]));
  let steps = S.ui;
  flow.reserve(Object.values(S).flat());
  const load = (v) => { code.setCode('model', MODELS[v.model]); code.setCode('cfg', ingressCfg(v.ingress)); };
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'model', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Security flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    load(SC[b.dataset.sc]);
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the client, the login, the role and the model',
    intro: 'Choose who calls, whether they are logged in and have the <code>admin</code> role, how the service is annotated, and whether an ingress gateway takes over authentication.',
    fields: [
      { id: 'client', label: 'Client', type: 'select', options: [['ar', 'browser, via the App Router'], ['direct', 'browser, straight to the CAP app'], ['tech', 'technical client']] },
      { id: 'model', label: 'AdminService annotation', type: 'select', options: [['admin', "@(requires:'admin')"], ['none', 'none (authenticated by default)'], ['any', "@(requires:'any'), public"]] },
      { id: 'login', label: 'Logged in (session or token)', type: 'toggle' },
      { id: 'role', label: 'User has the role <code>admin</code>', type: 'toggle' },
      { id: 'ingress', label: 'Authentication delegated to an ingress gateway', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'so-public', title: 'Open Books to everyone',
        task: 'A technical client without a token should read Books. Don\'t give it a token.',
        start: { client: 'tech', login: false }, outcome: '200: public endpoint',
        check: (v) => (!v.login ? true : 'Keep the client without a token.'),
        hint: 'Public endpoints need explicit configuration in the model.', solution: { client: 'tech', login: false, model: 'any' },
        done: 'Endpoints that should be public can be explicitly annotated with the pseudo-role <code>any</code>.' },
      { id: 'so-bypass', title: 'Prove the App Router isn\'t a shield',
        task: 'Reach the CAP application without the Application Router and without a login, and show it still turns you away.',
        start: {}, outcome: '401: missing authentication',
        hint: 'Skip the App Router, and drop the login.', solution: { client: 'direct', login: false },
        done: 'The Application Router does not shield the backend; the CAP endpoint is authenticated automatically.' },
      { id: 'so-ingress', title: 'Delegate authentication, keep authorization',
        task: 'Let an ingress gateway do authentication, and show that a user without the <code>admin</code> role is still stopped by CAP.',
        start: { client: 'tech', role: false }, outcome: '403: missing role',
        check: (v) => (v.ingress ? true : 'Delegate authentication to the ingress gateway.'),
        hint: 'One toggle switches CAP authentication off.', solution: { client: 'tech', role: false, ingress: true },
        done: 'Authentication can be delegated to a separate ingress component, while authorization remains within the application service close to the data.' },
    ],
    run: (v) => run(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      load(v);
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="ui"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which of these does CAP <em>not</em> handle itself?', options: ['Authorization checks from the model', 'User login flows, passwords and sessions', 'Authenticating CAP endpoints by default'], answer: 1,
      why: 'CAP does not deal with user login flows, password and credential management, user sessions, or any cryptographic logic. It integrates with platform services instead.' },
    { q: 'Why can a CAP application offer a pure HTTP endpoint?', options: ['HTTP is secure enough', 'The API gateway exposes endpoints externally via TLS', 'The App Router encrypts all traffic'], answer: 1,
      why: 'Application and service endpoints are exposed externally by the API gateway via TLS protocol. Hence, the CAP application can offer a pure HTTP endpoint.' },
    { q: 'An endpoint of a deployed CAP app has no annotations. A request comes without a token. What happens?', options: ['It is served, since nothing restricts it', 'It is rejected: endpoints are authenticated automatically', 'The App Router logs the user in'], answer: 1,
      why: 'Secure by default: endpoints of deployed CAP applications are automatically authenticated. Making endpoints public requires manual configuration.' },
    { q: 'Which components form the application zone\'s unit of trust?', options: ['Browser and gateway', 'App Router, CAP application service, optional sidecar', 'Identity service and database'], answer: 1,
      why: 'The application zone comprises all microservices that represent a CAP application: the optional Application Router, the CAP application service and the optional CAP sidecar.' },
    { q: 'Locally, how should you run with bindings to cloud service instances?', options: ['Copy bindings into default-env.json', 'Use cds bind', 'Hard-code credentials in package.json'], answer: 1,
      why: '<code>cds bind</code> avoids materialization of secrets to local disc, which is inherently dangerous. Don\'t copy bindings manually to <code>default-env.json</code>.' },
  ], { href: OV });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#so-flow'));
  }
  return { flow, player };
}
