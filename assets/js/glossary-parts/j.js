// Glossary part J: { 'term': { what, capire?, href?, topic? } }
// Batch W4: hana, postgres, cap-level-dbs, localized-data, i18n, data-federation,
// vector-embeddings, database-service. Every capire quote is verbatim from capire
// (markdown emphasis and links dropped).
const D = 'https://cap.cloud.sap/docs/';
const H = `${D}guides/databases/hana`;
const HN = `${D}guides/databases/hana-native`;
const PG = `${D}guides/databases/postgres`;
const LD = `${D}guides/uis/localized-data`;
const I18 = `${D}guides/uis/i18n`;
const NI = `${D}node.js/cds-i18n`;
const EM = `${D}guides/ai/embeddings`;

export const J = {
  '@cds.persistence.journal': {
    what: 'Marks an entity so that <code>cds build</code> generates an <code>.hdbmigrationtable</code> for it on SAP HANA, with explicit migration versions, instead of an <code>.hdbtable</code>.',
    capire: 'By default, all entities are still compiled to .hdbtable and you only selectively choose the entities for which you want to build .hdbmigrationtable by annotating them with <code>@cds.persistence.journal</code>.',
    href: `${H}#enabling-hdbmigrationtable-generation`, topic: 'hana' },
  '.hdbmigrationtable': {
    what: 'The HDI migration table artifact: the table plus numbered migration steps, so large tables change without a table copy.',
    capire: '<code>cds build</code> generates .hdbmigrationtable source files for annotated entities as well as a last-dev/csn.json source file representing the CDS model state of the last build.',
    href: `${H}#enabling-hdbmigrationtable-generation`, topic: 'hana' },
  '@cds.persistence.calcview': {
    what: 'A hint next to <code>@cds.persistence.exists</code>: the facade entity stands for an SAP HANA calculation view, so parameters are passed as placeholders.',
    capire: '<code>@cds.persistence.calcview</code> to specify that the facade entity represents a calculation view',
    href: `${HN}#calculated-views-and-user-defined-functions`, topic: 'hana' },
  '@cds.persistence.udf': {
    what: 'A hint next to <code>@cds.persistence.exists</code>: the facade entity stands for a user-defined function, always called with a parameter list.',
    capire: '<code>@cds.persistence.udf</code> to specify that the facade entity represents a user-defined function',
    href: `${HN}#calculated-views-and-user-defined-functions`, topic: 'hana' },
  '@cap-js/hana': {
    what: 'The Node.js database service package for SAP HANA Cloud.',
    capire: 'Package <code>@cap-js/hana</code> uses the <code>hdb</code> driver by default.',
    href: `${H}#setup--configuration`, topic: 'hana' },
  'undeploy.json': {
    what: 'The HDI allowlist of generated artifacts that may be removed on deployment, like views and indexes. Never tables.',
    capire: 'Never have entries for tables in undeploy.json, as this leads to data loss for all tables that are not part of the deploy set.',
    href: `${H}#undeploying-artifacts`, topic: 'hana' },
  '@cap-js/postgres': {
    what: 'The Node.js database service package for PostgreSQL. It configures itself as a plugin.',
    capire: 'The <code>@cap-js/postgres</code> package uses <code>cds-plugin</code> technique to auto-configure your application and use a PostgreSQL database for production.',
    href: `${PG}#auto-wired-configuration-in-nodejs`, topic: 'postgres' },
  'cds_model': {
    what: 'The table where <code>cds deploy</code> keeps the model of the last deployment on PostgreSQL, to calculate the next delta.',
    capire: 'Read a CSN of a former deployment from table <code>cds_model</code>.',
    href: `${PG}#schema-evolution`, topic: 'postgres' },
  'cds-deploy': {
    what: 'The start script of the generated PostgreSQL deployer app: <code>cds deploy</code> without the CLI.',
    capire: 'Note the dash in <code>cds-deploy</code>, which is required as we don\'t use <code>@cds-dk</code> for deployment and runtime, so the <code>cds</code> CLI executable isn\'t available.',
    href: `${PG}#with-a-deployer-app`, topic: 'postgres' },
  'cds.requires.db.schema_evolution = false': {
    what: 'Switches off automatic schema evolution on PostgreSQL.',
    capire: 'You can disable automatic schema evolution, if necessary, by setting <code>cds.requires.db.schema_evolution = false</code>.',
    href: `${PG}#schema-evolution`, topic: 'postgres' },
  '!=': {
    what: 'CQL\'s not-equal with two-valued logic: <code>x != null</code> is false if <code>x</code> is null, otherwise true.',
    capire: 'CQL supports <code>==</code> and <code>!=</code> operators as bivalent logic variants for SQL\'s three-valued logic <code>=</code> and <code>&lt;&gt;</code>.',
    href: `${D}guides/databases/cap-level-dbs#bivalent--and--operators`, topic: 'cap-level-dbs' },
  'localized': {
    what: 'The modifier for elements that need translated texts. CAP adds a <code>.texts</code> entity and reads the user\'s language with fallback.',
    capire: 'Use the <code>localized</code> modifier to mark entity elements that require translated texts.',
    href: `${LD}#declaring-localized-data`, topic: 'localized-data' },
  '$user.locale': {
    what: 'The pseudo variable for the user\'s preferred locale, used to join the matching translations.',
    capire: 'Finally, the normalized locale is propagated to underlying databases using session variables, that is, <code>$user.locale</code> translates to <code>session_context(\'locale\')</code> in native SQL of SAP HANA and most databases.',
    href: `${LD}#propagating-of-user-locale`, topic: 'localized-data' },
  'req.locale': {
    what: 'The user\'s normalized locale in a Node.js event handler.',
    capire: 'The resulting normalized locale is available programmatically, in your event handlers.',
    href: `${LD}#programmatic-access-to-userlocale`, topic: 'localized-data' },
  'sap.common.TextsAspect': {
    what: 'The aspect every generated <code>.texts</code> entity includes; extend it to add elements to all of them.',
    capire: 'It\'s possible to collectively extend all generated .texts entities by extending the aspect <code>sap.common.TextsAspect</code>, which is defined in common.cds.',
    href: `${LD}#extending-texts-entities`, topic: 'localized-data' },
  '@cds.localized: false': {
    what: 'Reads an exposed entity from its base table, without translations.',
    capire: 'The <code>@cds.localized: false</code> annotation can be used to explicitly switch off the automatic redirection to the localized views.',
    href: `${LD}#read-operations`, topic: 'localized-data' },
  'cds.i18n': {
    what: 'The Node.js module for text bundles: labels for UIs, messages for errors, and your own bundles.',
    capire: 'This is a global object acting as the facade to the i18n features as outlined in the following.',
    href: `${NI}#cdsi18n`, topic: 'i18n' },
  'cds.i18n.labels': {
    what: 'The bundle for UI labels, read from <code>i18n*.properties</code> files.',
    capire: '<code>cds.i18n.labels</code> are used for generating localized UIs.',
    href: `${NI}#labels`, topic: 'i18n' },
  'cds.i18n.messages': {
    what: 'The bundle for runtime messages, read from <code>messages*.properties</code> files.',
    capire: '<code>cds.i18n.messages</code> are used for error messages generated at runtime.',
    href: `${NI}#messages`, topic: 'i18n' },
  'cds.i18n.default_language': {
    what: 'The language used as first-level fallback for texts. Default <code>en</code>.',
    capire: 'The locale used for default translations.',
    href: `${NI}#config`, topic: 'i18n' },
  'cds.i18n.folders': {
    what: 'The folder names searched for text bundles. Default <code>["_i18n","i18n"]</code>.',
    capire: 'An array of (relative) folder names that will be appended to the source directories in a cross-product fashion of the default <code>cds.model</code> when fetching for existing i18n folders.',
    href: `${NI}#config`, topic: 'i18n' },
  'cds.i18n.preserved_locales': {
    what: 'The list of locales CAP Node.js keeps as is instead of narrowing them to the main language.',
    capire: 'For CAP Node.js, the list of preserved locales is configurable, for example in the package.json file, using the configuration option <code>cds.i18n.preserved_locales</code> as follows:',
    href: `${I18}#configuring-normalized-locales`, topic: 'i18n' },
  '@federated': {
    what: 'Marks a consumption view whose remote data should be in close access locally, without saying how.',
    capire: 'Tag consumption views with the <code>@federated</code> annotation, to express your intent to have that data federated, that is, in close access locally.',
    href: `${D}guides/integration/data-federation#federated-consumption-views`, topic: 'data-federation' },
  'vector_embedding': {
    what: 'The vector function that turns a text into an embedding with a given model.',
    capire: 'Creates a vector embedding of the given <code>text</code> using the <code>embedding_model</code>.',
    href: `${EM}#vector_embedding`, topic: 'vector-embeddings' },
  'l2distance': {
    what: 'The Euclidean distance between two vectors: the closer to 0, the more similar.',
    capire: 'Computes the Euclidean distance (L2 norm) between <code>vector1</code> and <code>vector2</code>.',
    href: `${EM}#l2distance`, topic: 'vector-embeddings' },
  '@cap-js/ai': {
    what: 'The AI plugin: UI field recommendations, SAP AI Core as a CAP service, and local semantic embeddings on SQLite.',
    capire: 'In CAP Node.js, the <code>@cap-js/ai</code> plugin makes the standard <code>sqlite</code> database generate semantic embeddings locally, without any external service.',
    href: `${EM}#with-sqlite-or-h2`, topic: 'vector-embeddings' },
  'InsertResult': {
    what: 'What a database service returns for an INSERT: an iterator over the new keys, with <code>affectedRows</code>.',
    capire: 'On INSERT, DatabaseServices return an instance of <code>InsertResult</code> defined as follows:',
    href: `${D}node.js/databases#insertresult-beta`, topic: 'database-service' },
};
