// Glossary part G: { 'term': { what, capire?, href?, topic? } }
// Batch W1: cds-models, cqn, cxn, cdl-to-ddl, compiler-messages, cdl, aspects, common-types, cql, annotations.
// Every capire quote is verbatim from capire (markdown emphasis and links dropped).
const D = 'https://cap.cloud.sap/docs/';
const CQN = `${D}cds/cqn`;
const CXN = `${D}cds/cxn`;
const DDL = `${D}guides/databases/cdl-to-ddl`;
const CM = `${D}cds/compiler/messages`;
const CDL = `${D}cds/cdl`;

export const G = {
  'cds.parse.expr': {
    what: 'Parses a CXL expression, written as text, into CXN: plain objects like <code>{ref}</code>, <code>{val}</code> and <code>{xpr}</code>.',
    capire: 'Parses a source string in CQL expression syntax and returns it as a parsed expression according to the CQN Expressions spec.',
    href: `${D}node.js/cds-compile#parse-cxl`, topic: 'cxn' },
  'xpr': {
    what: 'An operator expression in CXN: a flat array of operands and operators, with operators as plain strings like <code>\'=\'</code> or <code>\'and\'</code>.',
    capire: 'Operators join one or more expressions into complex ones, represented as <code>{xpr:...}</code>.',
    href: `${CXN}#operators`, topic: 'cxn' },
  '{val:...}': {
    what: 'A literal value in CXN, like <code>{val:11}</code> or <code>{val:\'a string\'}</code>.',
    capire: 'Literal values are represented as <code>{val:...}</code> with property <code>val</code> holding the actual literal value as specified in JSON.',
    href: `${CXN}#literal-values`, topic: 'cxn' },
  '{list:...}': {
    what: 'A list or tuple in CXN, like <code>(1, 2, 3)</code> parsed into <code>{list:[{val:1}, {val:2}, {val:3}]}</code>.',
    capire: 'Lists or tupels are represented as <code>{list:...}</code>, with property <code>list</code> holding an array of the list entries.',
    href: `${CXN}#lists`, topic: 'cxn' },
  'entries': {
    what: 'The <code>INSERT</code> / <code>UPSERT</code> property that takes the data as records with name-value pairs.',
    capire: 'Allows input data to be specified as records with name-value pairs, including deep inserts.',
    href: `${CQN}#entries`, topic: 'cqn' },
  'values': {
    what: 'The <code>INSERT</code> property that takes one row as an array of values, in the order of <code>columns</code>.',
    capire: 'Allows input data to be specified as a single array of values, as in SQL.',
    href: `${CQN}#values`, topic: 'cqn' },
  'rows': {
    what: 'The <code>INSERT</code> property that takes several rows, each an array of values in the order of <code>columns</code>.',
    capire: 'Allows input data for multiple rows to be specified as arrays of values.',
    href: `${CQN}#rows`, topic: 'cqn' },
  'cds compile': {
    what: 'The CLI command that compiles CDS models, for example to SQL DDL with <code>--to sql</code>. <code>cds deploy</code> and <code>cds watch</code> run it for you.',
    capire: 'CDS compilation to database-specific DDLs is handled by the <code>cds compile</code> command, which is part of the <code>cds</code> CLI.',
    href: `${DDL}#using-cds-compile-`, topic: 'cdl-to-ddl' },
  '--dialect': {
    what: 'The <code>cds compile</code> option that picks the database the DDL is generated for: <code>sqlite</code>, <code>h2</code>, <code>hana</code> or <code>postgres</code>.',
    capire: 'Add the <code>--dialect</code> option to generate DDL for specific databases.',
    href: `${DDL}#database-specific-dialects`, topic: 'cdl-to-ddl' },
  'cds deploy --dry': {
    what: 'Prints the DDL that <code>cds deploy</code> would run, including the schema evolution statements, instead of deploying it.',
    capire: 'We can use <code>cds deploy</code> to inspect the generated DDL without actually deploying it, by using the <code>--dry</code> option.',
    href: `${DDL}#using-cds-deploy`, topic: 'cdl-to-ddl' },
  '@cds.persistence.mock': {
    what: 'With <code>false</code>, keeps an entity out of the automatic mocking.',
    capire: '<code>false</code> excludes this entity from automatic mocking',
    href: `${D}cds/annotations#persistence`, topic: 'annotations' },
  '@cds.autoexpose: false': {
    what: 'On a service: entities annotated with <code>@cds.autoexpose</code>, like the code lists, are not auto-exposed in it. Composition targets still are.',
    capire: 'To switch off auto-exposure of entities annotated with <code>@cds.autoexpose</code> in a service, annotate the service with <code>@cds.autoexpose: false</code>:',
    href: `${CDL}#switch-off-auto-exposure`, topic: 'annotations' },
  '@cds.redirection.target': {
    what: 'Picks, or excludes, the projection that associations are auto-redirected to, when two projections on the same entity are in one service.',
    capire: 'Alternatively, you can use the boolean annotation <code>@cds.redirection.target</code> with value <code>true</code> to make an entity a preferred redirection target, or with value <code>false</code> to exclude an entity as target for auto-redirection.',
    href: `${CDL}#using-cdsredirectiontarget-annotations`, topic: 'cdl' },
  'redirected to': {
    what: 'Redirects a projected association to a specific target entity, for example to resolve an ambiguous auto-redirection.',
    capire: 'You can use <code>redirected to</code> to resolve the ambiguity as follows:',
    href: `${CDL}#using-redirected-to-with-projected-associations`, topic: 'cdl' },
  'anno-missing-rewrite': {
    what: 'The compiler error you get when a propagated annotation with an expression can\'t be adapted to its new place. Overwrite the annotation there.',
    capire: 'A propagated annotation containing expressions can\'t be rewritten and would end up with invalid paths.',
    href: `${CM}#anno-missing-rewrite`, topic: 'compiler-messages' },
  'sap.common.CodeList': {
    what: 'The aspect behind the code lists in <code>@sap/cds/common</code>: localized <code>name</code> and <code>descr</code>. Your own code lists can use it too.',
    capire: 'This is the base definition for the code list entities in @sap/cds/common. It can also be used for your own code lists.',
    href: `${D}cds/common#aspect-codelist`, topic: 'common-types' },
  '@sap/cds-common-content': {
    what: 'A package with ready-made data for the common code lists.',
    capire: 'Package @sap/cds-common-content provides prebuilt data for the entities <code>Countries</code>, <code>Currencies</code>, <code>Languages</code>, and <code>Timezones</code>.',
    href: `${D}cds/common#prebuilt-data`, topic: 'common-types' },
  'abstract entity': {
    what: 'An entity meant only as a base for others. Deprecated: capire recommends separate reuse aspects instead.',
    capire: 'If you try to use <code>abstract entity</code> in CDS, you\'ll get a warning that it is deprecated.',
    href: `${D}cds/aspects#max-base-class-approach`, topic: 'aspects' },
};
