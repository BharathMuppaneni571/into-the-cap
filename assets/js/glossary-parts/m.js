// Glossary part M: { 'term': { what, capire?, href?, topic? } }
// Batch W7: remote-services, reuse-and-compose, s4-events, message-brokers, abap-rfc, ord, n8n,
// process-automation, document-management, cds-queued.
// Every capire quote is verbatim from capire (markdown emphasis and links dropped).
const CALESI = 'https://cap.cloud.sap/docs/guides/integration/calesi';
const REMOTE = 'https://cap.cloud.sap/docs/node.js/remote-services';
const IMPORT = 'https://cap.cloud.sap/docs/tools/apis/cds-import';
const RC = 'https://cap.cloud.sap/docs/guides/integration/reuse-and-compose';
const MSG = 'https://cap.cloud.sap/docs/node.js/messaging';
const EM = 'https://cap.cloud.sap/docs/guides/events/event-mesh';
const EH = 'https://cap.cloud.sap/docs/guides/events/event-hub';
const NQ = 'https://cap.cloud.sap/docs/node.js/event-queues';
const GQ = 'https://cap.cloud.sap/docs/guides/events/event-queues';
const PLUG = 'https://cap.cloud.sap/docs/plugins/';

export const M = {
  'cds.RemoteService': {
    what: 'The class of the proxy that <code>cds.connect.to</code> returns for a remote service. It translates your queries and requests into protocol requests, like OData, and sends them.',
    capire: 'Class <code>cds.RemoteService</code> is a service proxy class to consume remote services via different protocols, like OData or plain REST.',
    href: REMOTE, topic: 'remote-services' },
  'cds import': {
    what: 'The command that imports an API from a non-CAP source, like an OData EDMX file, into your project as a CDS model in <code>srv/external</code>.',
    capire: 'On the consumer side, like @capire/xtravels in our sample scenario, we import packaged APIs from CAP and non-CAP sources using <code>npm add</code> and <code>cds import</code> respectively.',
    href: `${CALESI}#importing-apis`, topic: 'remote-services' },
  'cds.import': {
    what: 'The JavaScript API behind <code>cds import</code>: it converts an OData, OpenAPI or AsyncAPI file to CSN.',
    capire: 'As an application developer, you have the option to convert OData specification (EDMX / XML), OpenAPI specification (JSON) or AsyncAPI specification (JSON) files to CSN from JavaScript API as an alternative to the <code>cds import</code> command.',
    href: IMPORT, topic: 'remote-services' },
  'cds.remote.native_fetch': {
    what: 'The switch between the two HTTP clients for remote calls. Set, it decides; not set, CAP uses native fetch unless the SAP Cloud SDK HTTP client is installed.',
    capire: 'Explicit configuration - set cds.remote.native_fetch to <code>true</code> or <code>false</code>, CAP uses that setting.',
    href: `${REMOTE}#native-fetch`, topic: 'remote-services' },
  'requestTimeout': {
    what: 'How long a remote service call waits for a response, in milliseconds. It goes into the service\'s <code>credentials</code>.',
    capire: 'The <code>requestTimeout</code> setting in the <code>cds.RemoteService</code> configuration specifies the maximum duration, in milliseconds (default: 60000), to wait for a response from the remote service before timing out.',
    href: `${REMOTE}#timeout-handling`, topic: 'remote-services' },
  'csrf: true': {
    what: 'Switches on CSRF-token handling for one remote service. <code>csrfInBatch: true</code> does the same for requests inside batches.',
    capire: 'In this example, CSRF handling is enabled for the <code>API_BUSINESS_PARTNER</code> service, for regular requests (<code>csrf: true</code>) and requests made within batch operations (<code>csrfInBatch: true</code>).',
    href: `${REMOTE}#csrf-token-handling`, topic: 'remote-services' },
  'cds.outboxed(srv)': {
    what: 'The older name of <code>cds.queued(srv)</code>: it returns a proxy whose calls are stored in the outbox and sent after commit.',
    capire: 'For backward compatibility, <code>cds.outboxed(srv)</code> works as a synonym.',
    href: `${NQ}#queueing-a-service`, topic: 'cds-queued' },
  'cds.requires.messaging.outboxed': {
    what: 'The <code>outboxed</code> flag on a required service\'s configuration: every call to that service is queued. Messaging services have it on by default.',
    capire: 'To outbox a required service centrally, without touching handler code, set a flag on its configuration. Every call from your handlers is then queued automatically.',
    href: `${GQ}#by-configuration`, topic: 'cds-queued' },
  'cds.requires.queue': {
    what: 'The configuration of the persistent event queue, with options such as <code>maxAttempts</code> and <code>timeout</code>. Set it to <code>false</code> to disable event queues.',
    capire: '<code>cds.requires.queue</code> resolves to its default config automatically via <code>cds.env</code>.',
    href: `${NQ}#configuration`, topic: 'cds-queued' },
  'maxAttempts': {
    what: 'How many times the queue tries a message before it becomes a dead letter. The default is 10.',
    capire: 'Maximum retries before a message becomes a dead letter',
    href: `${NQ}#configuration`, topic: 'cds-queued' },
  'index.cds': {
    what: 'The public entry point of a reuse package, in its root folder. <code>using from \'package\'</code> loads it.',
    capire: 'Instead, it\'s good and proven practice to add an index.cds in the root folder of reuse packages, similar to the use of index.js files in Node.',
    href: `${RC}#entry-points`, topic: 'reuse-and-compose' },
  '~/.cds-services.json': {
    what: 'The file through which locally started CAP servers find each other: <code>cds watch</code> writes the provided services there and reads the required ones from it.',
    capire: 'For all provided services, corresponding entries are written to ~/.cds-services.json with respective <code>credentials</code>, namely the <code>url</code>.',
    href: `${RC}#bindings-via-cds-watch`, topic: 'reuse-and-compose' },
  '@impl': {
    what: 'The annotation that names the implementation module of a service. A reuse package uses it with the fully qualified module path.',
    capire: 'In a reuse package, you have to use the <code>@impl</code> annotation to make it explicit which custom handler to use.',
    href: `${RC}#provide-custom-handlers`, topic: 'reuse-and-compose' },
  'enterprise-messaging': {
    what: 'The <code>kind</code> for SAP Event Mesh, transferring messages through HTTP, with a webhook for incoming messages.',
    capire: 'This is the same as <code>enterprise-messaging-shared</code> except that messages are transferred through HTTP.',
    href: `${MSG}#sap-event-mesh`, topic: 'message-brokers' },
  'enterprise-messaging-shared': {
    what: 'The <code>kind</code> for SAP Event Mesh over AMQP, for single-tenant usage. capire uses it for hybrid tests.',
    capire: 'The <code>enterprise-messaging-shared</code> variant is for single-tenant usage and uses AMQP by default.',
    href: `${EM}#run-tests-in-hybrid-setup`, topic: 'message-brokers' },
  'event-broker': {
    what: 'The <code>kind</code> for SAP Cloud Application Event Hub, provided by the plugin <code>@cap-js/event-broker</code>.',
    capire: 'Use this if you want to communicate using SAP Cloud Application Event Hub.',
    href: `${MSG}#event-broker`, topic: 'message-brokers' },
  'local-messaging': {
    what: 'The <code>kind</code> for messaging inside one Node.js process, without a broker. capire recommends it for local tests with Event Hub.',
    capire: 'You can use local messaging to communicate inside one Node.js process.',
    href: `${MSG}#local-messaging`, topic: 'message-brokers' },
  'publishPrefix': {
    what: 'A string CAP puts in front of every topic it publishes to. Its counterpart for subscriptions is <code>subscribePrefix</code>.',
    capire: 'If you want the topics to start with a certain string, you can set a publish and/or a subscribe prefix in your message broker.',
    href: `${MSG}#topic-prefixes`, topic: 'message-brokers' },
  '$namespace': {
    what: 'A variable in prefixes and queue names that stands for the namespace configured on your SAP Event Mesh instance.',
    capire: 'The variable <code>$namespace</code> is resolved from your SAP Event Mesh service instance\'s configured <code>namespace</code> property.',
    href: `${EM}#optional-add-namespace-prefixing-rules`, topic: 'message-brokers' },
  '@topic': {
    what: 'Sets the broker topic of a modeled event. Without it, the topic is the fully qualified event name.',
    capire: 'You can specify topics to modeled events using the <code>@topic</code> annotation.',
    href: `${MSG}#custom-topics-with-declared-events`, topic: 'message-brokers' },
  "format: 'cloudevents'": {
    what: 'The broker option that makes CAP fill in the CloudEvents header fields. For SAP Event Mesh it also sets default prefixes.',
    capire: 'To enable this, you need to set the option <code>format: \'cloudevents\'</code> in your message broker.',
    href: `${MSG}#cloudevents-protocol`, topic: 'message-brokers' },
  '@sap/cds-rfc': {
    what: 'The plugin that imports RFC-enabled function modules from an ABAP system as CDS actions and calls them from Node.js.',
    capire: 'The <code>@sap/cds-rfc</code> plugin allows you to import the API of RFC-enabled function modules from ABAP systems and to call these functions in your custom code.',
    href: `${PLUG}#abap-rfc`, topic: 'abap-rfc' },
  '@cap-js/ord': {
    what: 'The Node.js plugin that generates Open Resource Discovery documents from your CDS model and serves them at the ORD endpoints.',
    capire: 'This plugin enables generation of Open Resource Discovery (ORD) documents for CAP based applications.',
    href: `${PLUG}#ord-open-resource-discovery`, topic: 'ord' },
  '@cap-js/n8n': {
    what: 'The Node.js plugin that triggers n8n workflows, through <code>@n8n.process.start</code> annotations or the <code>n8n</code> service.',
    capire: 'The n8n plugin lets you trigger and automate n8n workflows from CAP applications.',
    href: `${PLUG}#n8n`, topic: 'n8n' },
  '@n8n.process.start': {
    what: 'The annotation that triggers an n8n workflow, by webhook <code>path</code>, on the events named in <code>on</code>.',
    capire: 'You can trigger workflows declaratively through annotations or programmatically through the n8n service.',
    href: `${PLUG}#n8n`, topic: 'n8n' },
  '@cap-js/sdm': {
    what: 'The Node.js plugin that stores attachments in an SAP Document Management service repository, through the <code>Attachments</code> aspect.',
    capire: 'The SAP Document Management Service plugin lets you easily store attachments (documents) in an SAP Document Management service Repository.',
    href: `${PLUG}#@cap-js/sdm`, topic: 'document-management' },
  '@cap-js/process': {
    what: 'The Node.js plugin for SAP Build Process Automation: start, cancel, suspend and resume processes with <code>@bpm.process.*</code> annotations or the process service.',
    capire: 'The Node.js plugin @cap-js/process is released as a first beta release.',
    href: 'https://cap.cloud.sap/docs/releases/2026/apr26', topic: 'process-automation' },
};
