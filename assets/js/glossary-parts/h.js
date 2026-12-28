// Glossary part H: { 'term': { what, capire?, href?, topic? } }
// Batch W2: cds-facade, cds-reflect, cds-request, cds-service, cds-server, cds-env, cds-utils, cds-plugins.
// Every capire quote is verbatim from capire (markdown emphasis and link syntax dropped).
const N = 'https://cap.cloud.sap/docs/node.js/';

export const H = {
  'cds.root': {
    what: 'The project root folder CAP uses for all file access. By default the folder you started in.',
    capire: 'Returns the project root that is used by all CAP runtime file access as the root directory.',
    href: `${N}cds-facade#cds-root`, topic: 'cds-facade' },
  'cds.version': {
    what: 'The version of <code>@sap/cds</code> your code runs with, as a string.',
    capire: 'Returns the version of the <code>@sap/cds</code> package from which the current instance of the <code>cds</code> facade module was loaded.',
    href: `${N}cds-facade#cds-version`, topic: 'cds-facade' },
  'cds.home': {
    what: 'The folder where the <code>@sap/cds</code> package in use is installed.',
    capire: 'Returns the pathname of the <code>@sap/cds</code> installation folder from which the current instance of the <code>cds</code> facade module was loaded.',
    href: `${N}cds-facade#cds-home`, topic: 'cds-facade' },
  'cds.cli': {
    what: 'The cds command and arguments the process was started with. <code>cds watch</code> shows up as <code>serve</code>.',
    capire: 'Provides access to the parsed effective <code>cds</code> cli command and arguments.',
    href: `${N}cds-facade#cds-cli`, topic: 'cds-facade' },
  'cds.entities': {
    what: 'The entity definitions of the loaded model, ready to destructure: <code>const { Books } = cds.entities</code>.',
    capire: 'Convenience shortcut to <code>cds.model.entities</code>.',
    href: `${N}cds-facade#cds-entities`, topic: 'cds-facade' },
  'cds.model': {
    what: 'The compiled model the server loaded at start-up.',
    capire: 'The effective CDS model loaded during bootstrapping, which contains all service and entity definitions, including required services.',
    href: `${N}cds-facade#cds-model`, topic: 'cds-facade' },
  'cds.db': {
    what: 'The primary database service. A plain <code>await SELECT.from(Books)</code> runs against it.',
    capire: 'A shortcut to <code>cds.services.db</code>, the primary database connected to during bootstrapping.',
    href: `${N}cds-facade#cds-db`, topic: 'cds-facade' },
  'cds.env': {
    what: 'The effective configuration, merged from defaults, project files, private files and the environment.',
    capire: 'Provides access to the effective configuration of the current process, transparently from various sources, including the local package.json or .cdsrc.json, service bindings and process environments.',
    href: `${N}cds-facade#cds-env`, topic: 'cds-env' },
  'cds.error': {
    what: 'A helper to build an error. Called without <code>new</code>, it throws right away.',
    capire: 'This is a helper to construct new errors in various ways:',
    href: `${N}cds-facade#cds-error`, topic: 'cds-facade' },
  'cds.exit()': {
    what: 'Stops a running server gracefully, after the <code>shutdown</code> handlers ran.',
    capire: 'Provides a graceful shutdown for running servers, by first emitting <code>cds.emit(\'shutdown\')</code> with handlers allowed to be <code>async</code> functions.',
    href: `${N}cds-facade#cds-exit`, topic: 'cds-facade' },
  'cds.linked': {
    what: 'Turns a parsed model into a linked model, whose definitions can answer questions about themselves.',
    capire: 'Method <code>cds.linked</code> (or <code>cds.reflect</code> which is an alias to the same method) turns a given parsed model into an instance of class <code>LinkedCSN</code>, and all definitions within into instances of class <code>LinkedDefinition</code>, recursively.',
    href: `${N}cds-reflect#cds-linked`, topic: 'cds-reflect' },
  'LinkedCSN': {
    what: 'The class of a linked model, with shortcuts like <code>.entities</code>, <code>.services</code> and <code>each()</code>.',
    capire: 'Models passed through <code>cds.linked</code> become instances of this class.',
    href: `${N}cds-reflect#linked-csn`, topic: 'cds-reflect' },
  'LinkedDefinitions': {
    what: 'A collection of definitions you can destructure like an object or loop over like an array.',
    capire: 'All objects of a linked model containing CSN definitions are instances of this class.',
    href: `${N}cds-reflect#iterable`, topic: 'cds-reflect' },
  '._target': {
    what: 'On a linked association: the definition it points to, not just its name.',
    capire: 'A reference to the association\'s resolved linked target definition.',
    href: `${N}cds-reflect#-_target`, topic: 'cds-reflect' },
  'cds.builtin.types': {
    what: 'The prototypes of the built-in classes and the linked definitions of types like <code>UUID</code> or <code>String</code>.',
    capire: 'This property gives you access to all prototypes of the builtin classes as well as to all linked definitions of the builtin pre-defined types.',
    href: `${N}cds-reflect#cds-builtin-types`, topic: 'cds-reflect' },
  'cds.linked.classes': {
    what: 'The classes every linked definition becomes an instance of: <code>entity</code>, <code>service</code>, <code>Association</code> and so on.',
    capire: 'This property gives you access to the very roots of <code>cds</code>\'s type system.',
    href: `${N}cds-reflect#cds-linked-classes`, topic: 'cds-reflect' },
  'cds.EventContext': {
    what: 'The context of a request or event: user, tenant, locale and more. <code>cds.Event</code> and <code>cds.Request</code> inherit from it.',
    capire: 'Instances of this class represent the invocation context of incoming requests and event messages, such as <code>tenant</code>, <code>user</code>, and <code>locale</code>.',
    href: `${N}events#cds-event-context`, topic: 'cds-request' },
  'cds.Event': {
    what: 'An asynchronous event message, with a name, data and headers. The base class of <code>cds.Request</code>.',
    capire: 'Class <code>cds.Event</code> represents event messages in asynchronous messaging, providing access to the event name, payload data, and optional headers.',
    href: `${N}events#cds-event`, topic: 'cds-request' },
  'req.subject': {
    what: 'A reference to exactly the row a request addresses, usable in <code>SELECT.from(req.subject)</code>.',
    capire: 'Acts as a pointer to the instances targeted by the request.',
    href: `${N}events#-subject`, topic: 'cds-request' },
  'req.reply(results)': {
    what: 'Sets what goes back to the client. Returning a value from an <code>on</code> handler does the same.',
    capire: 'Stores the given argument in <code>req.results</code>, which is subsequently sent back to the client, rendered in a protocol-specific way.',
    href: `${N}events#req-reply-results`, topic: 'cds-request' },
  'req.errors': {
    what: 'The errors recorded with <code>req.error()</code>. If there are any after a phase, the request is rejected.',
    capire: 'All errors are collected in property <code>req.errors</code>, which is initially <code>undefined</code>, and initialized as an array on the first call.',
    href: `${N}events#req-error`, topic: 'cds-request' },
  'cds.Service': {
    what: 'The base class of every service: you register handlers with it and send it queries, requests and events.',
    capire: 'Every active thing in CAP is a service, and class <code>cds.Service</code> is the base class for all of which.',
    href: `${N}core-services#cdsservice`, topic: 'cds-service' },
  'srv.send()': {
    what: 'Sends a synchronous request with a method and path, or an action name, to a service.',
    capire: 'Use this method to send synchronous requests to a service for execution.',
    href: `${N}core-services#srv-send-request`, topic: 'cds-service' },
  'srv.emit()': {
    what: 'Sends an asynchronous event message. All listeners run, and nothing is returned.',
    capire: 'Use this method to emit asynchronous event messages to a service, for example:',
    href: `${N}core-services#srv-emit-event`, topic: 'cds-service' },
  'srv.dispatch()': {
    what: 'The method every request and event goes through: it ensures a transaction and a target, then calls <code>srv.handle()</code>.',
    capire: 'This is the central method handling all requests or event messages sent to a service.',
    href: `${N}core-services#srv-dispatch-event`, topic: 'cds-service' },
  'srv.handle()': {
    what: 'Runs the matching before, on and after handlers for one request or event.',
    capire: 'This is the internal method called by <code>this.dispatch()</code> to actually process requests or events by executing registered event handlers.',
    href: `${N}core-services#srv-handle-event`, topic: 'cds-service' },
  'srv.init()': {
    what: 'The method you override to register your handlers. Call <code>super.init()</code> in it.',
    capire: 'Override this method in subclasses to register custom event handlers.',
    href: `${N}core-services#srv-init`, topic: 'cds-service' },
  'cds.server': {
    what: 'The built-in <code>server.js</code> implementation, for a custom <code>server.js</code> to delegate to.',
    capire: 'This is essentially a shortcut getter to <code>require(\'@sap/cds/server\')</code>, that is, it loads and returns the built-in <code>server.js</code> implementation.',
    href: `${N}cds-server#cds-server`, topic: 'cds-server' },
  'cds-serve': {
    what: 'The binary from <code>@sap/cds</code> that starts a server in deployments where the <code>cds</code> CLI isn\'t installed.',
    capire: 'For deployment, when the <code>@sap/cds-dk</code> package providing the <code>cds</code> CLI executable is not available, use the <code>cds-serve</code> binary provided by the <code>@sap/cds</code> package:',
    href: `${N}cds-server#cli-command-cds-serve`, topic: 'cds-server' },
  'cds.plugins': {
    what: 'The machinery that finds installed plugin packages, adds their settings to <code>cds.env</code> and loads their <code>cds-plugin.js</code>.',
    capire: 'This property refers to a module that implements the plugin machinery in cds, by fetching and loading installed plugins along these lines:',
    href: `${N}cds-plugins#cds-plugins`, topic: 'cds-plugins' },
  'cds.utils': {
    what: 'A module of small helpers: UUIDs, time spans, safe URI decoding and file helpers relative to <code>cds.root</code>.',
    capire: 'Module <code>cds.utils</code> provides a set of utility functions, which can be used like that:',
    href: `${N}cds-utils#module-cdsutils`, topic: 'cds-utils' },
  'CDS_CONFIG': {
    what: 'An environment variable that adds settings to <code>cds.env</code> from a JSON string, a JSON file or a directory.',
    capire: 'You can use the <code>CDS_CONFIG</code> env variable in three different ways to add settings to the CDS environment:',
    href: `${N}cds-env#env-cds-config`, topic: 'cds-env' },
  '.cdsrc.json': {
    what: 'A file in the project root for static project settings, as an alternative to the <code>cds</code> section of <code>package.json</code>.',
    capire: 'Alternatively, you can put static settings in .cdsrc.json file in your project root:',
    href: `${N}cds-env#in-_cdsrcjson_`, topic: 'cds-env' },
};
