// The learning path: every topic in a suggested order, from the basics to deployment.
// Used by the Learn page, the "next topic" card, the shortcuts and the progress badges.

export const PATH = [
  { id: 'start', title: 'Start here', topics: [
    ['key-features', 'Introduction to CAP'],
    ['core-concepts', 'Core concepts'],
    ['in-a-nutshell', 'Getting started in a nutshell'],
    ['bookshop', 'The bookshop sample'],
  ] },
  { id: 'model', title: 'Model your domain', topics: [
    ['cdl', 'CDL'],
    ['builtin-types', 'Built-in types'],
    ['common-types', 'Common types and aspects'],
    ['domain-entities', 'Domain entities'],
    ['associations', 'Associations and compositions'],
    ['aspects', 'Aspects'],
    ['annotations', 'Common annotations'],
    ['constraints', 'Declarative constraints'],
    ['temporal-data', 'Temporal data'],
    ['csn', 'CSN'],
    ['cql', 'CQL'],
    ['cxl', 'CXL'],
  ] },
  { id: 'services', title: 'Provide services', topics: [
    ['providing-services', 'Define provided services'],
    ['served-ootb', 'Generic service providers'],
    ['protocols', 'Service protocols'],
    ['actions-functions', 'Actions and functions'],
    ['event-handlers', 'srv.on, before, after'],
    ['application-service', 'cds.ApplicationService'],
  ] },
  { id: 'node', title: 'Code in Node.js', topics: [
    ['cds-serve', 'cds.serve()'],
    ['cds-connect', 'cds.connect()'],
    ['cds-ql', 'Querying in JavaScript'],
    ['database-service', 'cds.DatabaseService'],
    ['transactions', 'Transactions'],
    ['cds-log', 'cds.log()'],
    ['cds-spawn', 'cds.spawn()'],
    ['cds-queued', 'cds.queued'],
  ] },
  { id: 'data', title: 'Data and events', topics: [
    ['databases', 'Database integration'],
    ['messaging', 'Events and messaging'],
  ] },
  { id: 'ship', title: 'Secure and ship', topics: [
    ['security', 'Authentication and authorization'],
    ['multitenancy', 'Multitenancy'],
    ['deployment', 'Deployment'],
  ] },
  { id: 'tools', title: 'Plugins and tools', topics: [
    ['cds-cli', 'CDS command line'],
    ['cds-bind', 'Hybrid testing'],
    ['editors-ides', 'Editors and IDEs'],
    ['cds-typer', 'CDS Typer'],
    ['odata-v2-adapter', 'OData V2 adapter'],
    ['attachments', 'Attachments'],
    ['audit-logging', 'Audit logging'],
    ['change-tracking', 'Change tracking'],
    ['notifications', 'Notifications'],
    ['telemetry', 'Telemetry'],
  ] },
];

export const FLAT = PATH.flatMap((s) => s.topics.map(([slug, title]) => ({ slug, title, stage: s.id, stageTitle: s.title })));

export function neighbours(slug) {
  const i = FLAT.findIndex((t) => t.slug === slug);
  return { prev: i > 0 ? FLAT[i - 1] : null, next: i >= 0 && i < FLAT.length - 1 ? FLAT[i + 1] : null, index: i };
}

export function currentSlug() {
  const m = location.pathname.match(/\/topics\/([^/]+)\/?/);
  return m ? m[1] : null;
}
