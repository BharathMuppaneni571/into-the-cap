// Glossary part L: { 'term': { what, capire?, href?, topic? } }
// Batch W6: cap-users, product-security, remote-authentication, data-privacy, data-inspector,
// health-checks, best-practices, troubleshooting, security, key-features.
// Every capire quote is verbatim from capire (markdown emphasis and links dropped).
const D = 'https://cap.cloud.sap/docs/';
const CU = `${D}guides/security/cap-users`;
const AUTH = `${D}node.js/authentication`;
const RA = `${D}guides/security/remote-authentication`;
const PS = `${D}guides/security/data-protection`;
const ANN = `${D}guides/security/dpp-annotations`;
const PDM = `${D}guides/security/dpp-pdm`;
const BP = `${D}node.js/best-practices`;
const GH = `${D}get-started/get-help`;

export const L = {
  'req.tenant': {
    what: 'The identifier of the tenant of the current request, next to <code>req.user</code>.',
    capire: 'Similarly, the identifier of the user\'s tenant is available from <code>req.tenant</code>.',
    href: `${CU}#reflection`, topic: 'cap-users' },
  'cds.User.default': {
    what: 'The user CAP falls back to when a request couldn\'t be authenticated. By default it is the anonymous user.',
    capire: 'By default, <code>cds.User.default</code> points to <code>cds.User.Anonymous</code>.',
    href: `${AUTH}#default-user`, topic: 'cap-users' },
  'cds.User.privileged': {
    what: 'A ready-to-use privileged user that bypasses authorization checks while consuming a local service.',
    capire: 'Alternatively, you can also use the ready-to-use instance <code>cds.User.privileged</code> directly, that is, <code>const user = cds.User.privileged</code>.',
    href: `${AUTH}#privileged-user`, topic: 'cap-users' },
  'cds.context.user.authInfo': {
    what: 'Authentication information kept by the IAS and XSUAA middlewares: an <code>@sap/xssec</code> SecurityContext. CAP does not guarantee its content.',
    capire: 'For <code>@sap/xssec</code>-based authentication strategies (<code>ias</code>, <code>jwt</code>, and <code>xsuaa</code>), <code>cds.context.user.authInfo</code> is an instance of <code>@sap/xssec</code>\'s <code>SecurityContext</code>.',
    href: `${AUTH}#user-auth-info`, topic: 'cap-users' },
  'cds add ams': {
    what: 'Adds the configuration and dependencies for role assignment with the Authorization Management Service, and IAS if needed.',
    capire: 'This automatically adds required configuration for AMS, taking into account the concrete application context (tenant mode and runtime environment etc.).',
    href: `${CU}#adding-ams-support-1`, topic: 'cap-users' },
  '@sap/ams': {
    what: 'The AMS plugin for CAP Node.js. It turns the AMS policies assigned to a user into CAP roles at request time.',
    capire: 'Based on the user\'s assigned policies, the user\'s roles are determined to decorate the user.is function with additional roles.',
    href: `${CU}#adding-ams-support-1`, topic: 'cap-users' },
  'cds add xsuaa': {
    what: 'Generates <code>xs-security.json</code> with scopes, attributes and role templates derived from the CDS model.',
    capire: 'For every role name in the CDS model, one scope and one role template are generated with the exact name of the CDS role.',
    href: `${CU}#generate-security-descriptor`, topic: 'cap-users' },
  'xs-security.json': {
    what: 'The security descriptor of the application\'s XSUAA instance: scopes, attributes and role templates.',
    capire: 'If you modify the xs-security.json manually, make sure that the scope names in the file exactly match the role names in the CDS model, as these scope names will be checked at runtime.',
    href: `${CU}#generate-security-descriptor`, topic: 'cap-users' },
  'any': {
    what: 'The pseudo role that applies to all users, logged in or not. Use it to make endpoints public.',
    capire: 'Note that the <code>any</code> pseudo-role applies for all users and is the default if no value is provided.',
    href: `${D}guides/security/authorization#restrict-annotation`, topic: 'security' },
  'mocked': {
    what: 'The authentication strategy used during development: basic authentication with pre-defined mock users.',
    capire: 'This authentication strategy uses basic authentication with pre-defined mock users during development.',
    href: `${AUTH}#mocked`, topic: 'security' },
  'dummy': {
    what: 'An authentication strategy whose user passes all authorization checks. For development only.',
    capire: 'This strategy creates a user that passes all authorization checks.',
    href: `${AUTH}#dummy`, topic: 'security' },
  'cds.requires.auth.restrict_all_services: false': {
    what: 'The feature flag that switches off the default authentication of all service endpoints in production.',
    capire: 'This can be disabled via feature flag cds.requires.auth.restrict_all_services: false, or by using mocked authentication explicitly in production.',
    href: `${AUTH}#enforced-by-default`, topic: 'security' },
  'forwardAuthToken: true': {
    what: 'Remote service credentials option for co-located services: the incoming JWT is forwarded to the provider as is.',
    capire: 'For co-located services sharing the same identity instance, <code>forwardAuthToken: true</code> forwards the incoming JWT directly to the provider - no token exchange needed since the token is already valid.',
    href: `${RA}#co-located-consumer`, topic: 'remote-authentication' },
  'provided-apis': {
    what: 'A list in the provider\'s IAS instance configuration. Each entry is an API that consumers can depend on, and that becomes a CAP role.',
    capire: 'The API identifiers exposed by the IAS instance in list <code>provided-apis</code> are granted as CAP roles after successful authentication and can be used in <code>@requires</code> annotations.',
    href: `${RA}#ias-app-2-app`, topic: 'remote-authentication' },
  'tokenService.body.resource': {
    what: 'The additional destination property that triggers the IAS App-2-App token exchange for a named IAS dependency.',
    capire: 'The key is <code>tokenService.body.resource</code> which passes the <code>resource</code> parameter to IAS, triggering App-2-App token scoping and adding the <code>ias_apis</code> claim.',
    href: `${RA}#consumer`, topic: 'remote-authentication' },
  'OAuth2JWTBearer': {
    what: 'The destination authentication type for IAS App-2-App calls with user propagation.',
    capire: 'OAuth2JWTBearer: For user propagation (requires user token from authorization_code flow)',
    href: `${RA}#consumer`, topic: 'remote-authentication' },
  'OAuth2ClientCredentials': {
    what: 'The destination authentication type for IAS App-2-App calls as a technical user.',
    capire: 'OAuth2ClientCredentials: For technical user scenarios (no user context)',
    href: `${RA}#consumer`, topic: 'remote-authentication' },
  'DataSubjectID': {
    what: 'The <code>@PersonalData.FieldSemantics</code> value that marks the data subject\'s key, or a reference to it.',
    capire: 'Each <code>@PersonalData</code> entity needs to identify a <code>DataSubjectID</code> element.',
    href: `${ANN}#fieldsemantics-datasubjectid`, topic: 'data-privacy' },
  'DataSubject': {
    what: 'The <code>EntitySemantics</code> value for entities that describe an identifiable natural person, such as Customers.',
    capire: 'The entities of this set describe a data subject (an identified or identifiable natural person), for example, Customer or Vendor.',
    href: `${ANN}#entitysemantics`, topic: 'data-privacy' },
  'PersonalDataManagerUser': {
    what: 'The role that protects the dedicated <code>PDMService</code>. SAP Personal Data Manager calls the service with it granted.',
    capire: 'Calling the <code>PDMservice</code> externally without the corresponding permission is forbidden.',
    href: `${PDM}#restrict-access-using-the-requires-annotation`, topic: 'data-privacy' },
  '@cap-js/data-inspector': {
    what: 'The Node.js plugin that lets you inspect data of database entities and services, through the CAP service level.',
    capire: 'The Node.js plugin <code>@cap-js/data-inspector</code> allows you to inspect data from database entities and service definitions in a CAP application in local and production environments.',
    href: `${D}plugins/#data-inspector`, topic: 'data-inspector' },
  '/health': {
    what: 'CAP Node.js\'s out-of-the-box endpoint for liveness and readiness checks.',
    capire: 'Requests that reach this public endpoint are answered with the status code 200 and the body <code>{ status: \'UP\' }</code>.',
    href: `${D}guides/deploy/health-checks`, topic: 'health-checks' },
  'cds.odata.batch_limit': {
    what: 'The setting that limits the number of requests per OData <code>$batch</code> request in Node.js.',
    capire: 'Also, the maximum amount of requests per <code>$batch</code> request need to be configured with cds.odata.batch_limit = &lt;max_requests&gt;',
    href: `${PS}#dos-attacks`, topic: 'product-security' },
  'mtcallback': {
    what: 'A technical role, for example of the SaaS provisioning callbacks. Never part of business roles.',
    capire: 'Ensure that technical roles such as <code>cds.Subscriber</code>, <code>mtcallback</code>, or <code>emcallback</code> are never included in business roles.',
    href: `${PS}#cap-endpoints`, topic: 'product-security' },
  'helmet': {
    what: 'A popular express middleware for security headers. CAP doesn\'t mount it; you add it during bootstrapping.',
    capire: 'To keep builds as small as possible, the Node.js runtime doesn\'t bring any potentially unnecessary dependencies and, hence, doesn\'t automatically mount any express middlewares, such as the popular <code>helmet</code>.',
    href: `${BP}#securing-your-application`, topic: 'best-practices' },
  'keepAliveTimeout': {
    what: 'The <code>http.Server</code> setting to raise above the load balancer\'s, against intermittent 502 errors.',
    capire: 'One solution is to increase the server\'s <code>keepAliveTimeout</code> to above that of the respective load balancer.',
    href: `${GH}#why-are-requests-rejected-with-502`, topic: 'troubleshooting' },
  'npm add -D tar': {
    what: 'The fix for tar errors and missing MTX resources on Windows.',
    capire: 'If you get this error (for example, when building MTX resources), install the tar library for better Windows compatibility:',
    href: `${GH}#how-to-fix-tar-error-is-not-recoverable-exiting-now`, topic: 'troubleshooting' },
  'npm i --package-lock-only': {
    what: 'Updates <code>package-lock.json</code> when <code>cds up</code> on Kyma says it is out of sync.',
    capire: 'Run <code>npm i --package-lock-only</code> to update the package-lock.json and re-run <code>cds up</code>.',
    href: `${GH}#why-do-i-get-packagejson-and-package-lockjson-arent-in-sync`, topic: 'troubleshooting' },
};
