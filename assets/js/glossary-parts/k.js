// Glossary part K: { 'term': { what, capire?, href?, topic? } }
// Batch W5 (round 2): fiori-drafts, status-flows, odata, graphql, openapi, asyncapi, media-data.
// Every capire quote is verbatim from capire (markdown emphasis and link syntax dropped).
const FI = 'https://cap.cloud.sap/docs/guides/uis/fiori';
const SF = 'https://cap.cloud.sap/docs/guides/services/status-flows';
const OD = 'https://cap.cloud.sap/docs/guides/protocols/odata';
const AA = 'https://cap.cloud.sap/docs/guides/protocols/asyncapi';
const MD = 'https://cap.cloud.sap/docs/guides/services/media-data';

export const K = {
  '@odata.draft.enabled': {
    what: 'Turns on SAP Fiori draft support for an entity. CAP adds a <code>.drafts</code> shadow entity and serves the whole draft choreography.',
    capire: 'All you need to do to serve an entity with draft support enabled is to annotate it with <code>@odata.draft.enabled</code>.',
    href: `${FI}#draft-enabled-entities`, topic: 'fiori-drafts' },
  'IsActiveEntity=false': {
    what: 'The key parameter that addresses the draft copy of an entity instead of the active one.',
    capire: 'The key parameter <code>IsActiveEntity=false</code> addresses draft data, with the exception of the empty POST and <code>draftEdit</code> for semantic reasons.',
    href: `${FI}#requests-to-drafts`, topic: 'fiori-drafts' },
  'IsActiveEntity=true': {
    what: 'The key parameter that addresses active data directly, without going through a draft. Draft locks still apply.',
    capire: 'Add <code>IsActiveEntity=true</code> as a key parameter to your requests to address active data directly, bypassing potentially existing drafts (draft locks still apply), for example:',
    href: `${FI}#requests-to-active-data`, topic: 'fiori-drafts' },
  'draftNew': {
    what: 'The collection-bound action that creates a new draft when <code>cds.fiori.draft_new_action</code> is on.',
    capire: 'The previously used <code>POST /Foo</code> requests without an <code>IsActiveEntity</code> parameter to create new drafts is now replaced by the collection bound action <code>draftNew</code> to resolve the ambiguities with requests to active data.',
    href: `${FI}#draft-agnostic-requests`, topic: 'fiori-drafts' },
  'cds.fiori.bypass_draft: false': {
    what: 'Switches off direct requests to active data of draft-enabled entities for CREATE and UPDATE, which CAP Node.js allows by default since v10.',
    capire: 'Can be disabled with cds.fiori.bypass_draft: false, which prevents bypassing the draft flow for CREATE and UPDATE operations entirely.',
    href: `${FI}#requests-to-active-data`, topic: 'fiori-drafts' },
  'cds.fiori.draft_new_action: true': {
    what: 'Makes requests without <code>IsActiveEntity</code> address active data; new drafts are then created with <code>draftNew</code>.',
    capire: 'Taking this further, through cds.fiori.draft_new_action: true <code>IsActiveEntity=true</code> is assumed by default, so clients that are unaware of drafts or don\'t need to handle them can ignore all draft-specific requests and parameters:',
    href: `${FI}#draft-agnostic-requests`, topic: 'fiori-drafts' },
  '@fiori.draft.enabled': {
    what: 'Lets drafts cover localized data too: the compiler adds a technical key <code>ID_texts</code> to the <code>.texts</code> entity.',
    capire: 'Annotate the underlying base entity in the base model with <code>@fiori.draft.enabled</code> to also support drafts for localized data:',
    href: `${FI}#draft-for-localized-data`, topic: 'fiori-drafts' },
  '@flow.status': {
    what: 'Names the status element of an entity whose transitions are flow-controlled.',
    capire: 'Annotation <code>@flow.status</code> is an entity-level annotation that identifies the status element for which to establish a status-transition flow.',
    href: `${SF}#flowstatus-element`, topic: 'status-flows' },
  '@from': {
    what: 'Lists the states a bound action may be called from. Otherwise the request gets 409 Conflict.',
    capire: 'In an entity with a designated <code>@flow.status</code> element, add the <code>@from</code> annotation to a bound action of that entity to define the valid entry states for that action, either as a single value or an array of values:',
    href: `${SF}#from-entry-state`, topic: 'status-flows' },
  '@to': {
    what: 'The state a bound action moves the entity to after it ran.',
    capire: 'Add the <code>@to</code> annotation to a bound action of a flow-controlled entity to define the target state for that action, either as a single value or the special value <code>$flow.previous</code>:',
    href: `${SF}#to-target-state`, topic: 'status-flows' },
  '$flow.previous': {
    what: 'A special target state that goes back to the state the entity came from.',
    capire: 'Use the target state <code>$flow.previous</code> to return a previous state from a current state that can be reached via different routes.',
    href: `${SF}#to-flowprevious`, topic: 'status-flows' },
  '@odata.singleton': {
    what: 'Serves an entity as an OData V4 singleton, addressed by its name without keys.',
    capire: 'Annotate an entity with <code>@odata.singleton</code> or <code>@odata.singleton.nullable</code> to use it as a singleton within a service, for example:',
    href: `${OD}#singletons`, topic: 'odata' },
  '@open': {
    what: 'Declares an entity or complex type as open, so clients may add properties dynamically.',
    capire: 'To indicate that the entity or complex type is open, annotate the corresponding type with <code>@open</code>:',
    href: `${OD}#open-types`, topic: 'odata' },
  '$apply': {
    what: 'The OData query option for data aggregation: a pipeline of transformations such as filter, groupby and aggregate.',
    capire: 'Data aggregation in OData V4 is leveraged by the <code>$apply</code> system query option, which defines a pipeline of transformations that is applied to the input set specified by the URI.',
    href: `${OD}#data-aggregation`, topic: 'odata' },
  '@cds.api.ignore': {
    what: 'Leaves an element out of the OData or OpenAPI API, for example a foreign key.',
    capire: 'Add annotation <code>@cds.api.ignore</code> to suppress unwanted entity fields (for example, foreign key fields) in APIs exposed from the CDS model, that is, OData or OpenAPI.',
    href: `${OD}#omitting-elements-from-apis`, topic: 'odata' },
  'cds.odata.contextAbsoluteUrl': {
    what: 'Node.js configuration for an absolute <code>@odata.context</code> URL in responses.',
    capire: 'In the Node.js runtime, you can achieve this through configuration <code>cds.odata.contextAbsoluteUrl</code>.',
    href: `${OD}#absolute-context-url`, topic: 'odata' },
  '@graphql': {
    what: 'Serves a service via the GraphQL adapter, at <code>/graphql</code>.',
    capire: 'All you need to do is to add the <code>@graphql</code> annotation to your service definitions like so:',
    href: 'https://cap.cloud.sap/docs/plugins/#graphql-adapter', topic: 'graphql' },
  '@cap-js/graphql': {
    what: 'The open source GraphQL protocol adapter for CAP Node.js.',
    capire: 'The framework provides adapters for OData V4 and REST out of the box. In addition, GraphQL can be served by using our open source package <code>@cap-js/graphql</code>.',
    href: 'https://cap.cloud.sap/docs/node.js/cds-serve#cds-protocols', topic: 'graphql' },
  'cds-swagger-ui-express': {
    what: 'A package that serves Swagger UI for your services in a Node.js app, at <code>$api-docs/...</code>.',
    capire: 'In Node.js apps, the standard Swagger UI can be served with the help of the <code>cds-swagger-ui-express</code> package:',
    href: 'https://cap.cloud.sap/docs/guides/protocols/openapi#swagger-ui', topic: 'openapi' },
  '--asyncapi:merged': {
    what: 'Generates one AsyncAPI document for all services instead of one per service.',
    capire: 'If you want to generate one AsyncAPI document for all the services, you can use <code>--asyncapi:merged</code> flag:',
    href: `${AA}#cli`, topic: 'asyncapi' },
  '@AsyncAPI.Extensions': {
    what: 'Adds arbitrary <code>x-</code> extensions to the AsyncAPI document, on a service or an event. Leave the <code>x-</code> prefix out; the compiler adds it.',
    capire: '<code>@AsyncAPI.Extensions</code> can be used to provide arbitrary extensions.',
    href: `${AA}#extensions`, topic: 'asyncapi' },
  '@Core.IsMediaType': {
    what: 'Marks the element that holds the MIME type of a media element.',
    capire: 'Indicates that the element contains a MIME type. The <code>@Core.MediaType</code> annotation of another element can reference this element.',
    href: `${MD}#annotating-media-elements`, topic: 'media-data' },
  '@Core.ContentDisposition.Filename': {
    what: 'Points to the element with the file name, so the media is downloaded as an attachment with that name.',
    capire: 'Indicates that the element is expected to be displayed as an attachment, that is downloaded and saved locally.',
    href: `${MD}#annotating-media-elements`, topic: 'media-data' },
  '@Core.ContentDisposition.Type': {
    what: 'With <code>\'inline\'</code>, the browser displays the media inline even when a file name is set.',
    capire: 'Can be used to instruct the browser to display the element inline, even if <code>@Core.ContentDisposition.Filename</code> is specified, by setting to <code>inline</code> (see the fifth example).',
    href: `${MD}#annotating-media-elements`, topic: 'media-data' },
};
