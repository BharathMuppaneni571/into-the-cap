// Search index. Every entry links to a topic page (and anchor) here, and to its capire page.
// kind: Topic, Aspect, Type, Entity, Annotation, Pseudo variable, API, Concept, Option
// soon: true marks entries whose topic page is not built yet (they link to capire only).

const C = 'https://cap.cloud.sap/docs/';

export const INDEX = [
  // ---- Common Types and Aspects (built)
  { t: 'Common Types and Aspects', k: 'Topic', topic: 'CDS', href: 'topics/common-types/', capire: C + 'cds/common', d: '@sap/cds/common: reuse aspects, types and code lists', a: '@sap/cds/common common reuse types' },
  { t: 'cuid', k: 'Aspect', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-cuid', capire: C + 'cds/common#aspect-cuid', d: 'key ID : UUID, filled with auto-generated UUIDs', a: 'uuid primary key canonical id' },
  { t: 'managed', k: 'Aspect', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common#aspect-managed', d: 'createdAt, createdBy, modifiedAt, modifiedBy', a: 'audit created modified timestamps' },
  { t: 'temporal', k: 'Aspect', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-temporal', capire: C + 'cds/common#aspect-temporal', d: 'validFrom and validTo for temporal data', a: 'time slices time travel validity' },
  { t: 'ID', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-cuid', capire: C + 'cds/common#aspect-cuid', d: 'key ID : UUID, from aspect cuid', a: 'key uuid' },
  { t: 'createdAt', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common#aspect-managed', d: 'Timestamp @cds.on.insert : $now', a: 'managed' },
  { t: 'createdBy', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common#aspect-managed', d: 'User @cds.on.insert : $user', a: 'managed' },
  { t: 'modifiedAt', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common#aspect-managed', d: 'Timestamp @cds.on.insert : $now @cds.on.update : $now', a: 'managed changedAt' },
  { t: 'modifiedBy', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common#aspect-managed', d: 'User @cds.on.insert : $user @cds.on.update : $user', a: 'managed changedBy' },
  { t: 'validFrom', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-temporal', capire: C + 'cds/common#aspect-temporal', d: 'Timestamp @cds.valid.from, from aspect temporal', a: 'temporal' },
  { t: 'validTo', k: 'Element', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-temporal', capire: C + 'cds/common#aspect-temporal', d: 'Timestamp @cds.valid.to, from aspect temporal', a: 'temporal' },
  { t: '@cds.on.insert', k: 'Annotation', topic: 'Common Types and Aspects', href: 'topics/common-types/#managed-data', capire: C + 'guides/domain/#managed-data', d: 'Auto-fill an element upon insert', a: 'managed data cds.on.insert' },
  { t: '@cds.on.update', k: 'Annotation', topic: 'Common Types and Aspects', href: 'topics/common-types/#managed-data', capire: C + 'guides/domain/#managed-data', d: 'Auto-fill an element upon update', a: 'managed data cds.on.update' },
  { t: '@cds.valid.from', k: 'Annotation', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-temporal', capire: C + 'guides/domain/temporal-data', d: 'Marks the start of a time slice', a: 'temporal' },
  { t: '@cds.valid.to', k: 'Annotation', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-temporal', capire: C + 'guides/domain/temporal-data', d: 'Marks the end of a time slice', a: 'temporal' },
  { t: '$now', k: 'Pseudo variable', topic: 'Common Types and Aspects', href: 'topics/common-types/#pseudo-variables', capire: C + 'guides/domain/#pseudo-variables', d: 'Replaced by the current server time (in UTC)', a: 'now timestamp' },
  { t: '$user', k: 'Pseudo variable', topic: 'Common Types and Aspects', href: 'topics/common-types/#pseudo-variables', capire: C + 'guides/domain/#pseudo-variables', d: "The current user's ID from the authentication middleware", a: 'user id' },
  { t: '$uuid', k: 'Pseudo variable', topic: 'Common Types and Aspects', href: 'topics/common-types/#pseudo-variables', capire: C + 'guides/domain/#pseudo-variables', d: 'Replaced by a version 4 UUID', a: 'uuid' },
  { t: 'User', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-managed', capire: C + 'cds/common', d: 'Type of createdBy and modifiedBy', a: 'user type' },
  { t: 'Country', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#type-country', capire: C + 'cds/common#type-country', d: 'Association to sap.common.Countries', a: 'country_code iso 3166' },
  { t: 'Currency', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#type-currency', capire: C + 'cds/common#type-currency', d: 'Association to sap.common.Currencies', a: 'currency_code iso 4217' },
  { t: 'Language', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#type-language', capire: C + 'cds/common#type-language', d: 'Association to sap.common.Languages', a: 'language locale' },
  { t: 'Timezone', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#type-timezone', capire: C + 'cds/common#type-timezone', d: 'Association to sap.common.Timezones', a: 'iana time zone' },
  { t: 'CodeList', k: 'Aspect', topic: 'Common Types and Aspects', href: 'topics/common-types/#aspect-codelist', capire: C + 'cds/common#aspect-codelist', d: 'Base for code lists: localized name and descr', a: 'code list value help' },
  { t: 'sap.common.Countries', k: 'Entity', topic: 'Common Types and Aspects', href: 'topics/common-types/#entity-countries', capire: C + 'cds/common#entity-countries', d: 'Code list keyed by ISO 3166-1 codes', a: 'countries' },
  { t: 'sap.common.Currencies', k: 'Entity', topic: 'Common Types and Aspects', href: 'topics/common-types/#entity-currencies', capire: C + 'cds/common#entity-currencies', d: 'Code list keyed by ISO 4217 codes, with symbol and minorUnit', a: 'currencies symbol minorUnit' },
  { t: 'sap.common.Languages', k: 'Entity', topic: 'Common Types and Aspects', href: 'topics/common-types/#entity-languages', capire: C + 'cds/common#entity-languages', d: 'Code list keyed by POSIX locales', a: 'languages locale' },
  { t: 'sap.common.Timezones', k: 'Entity', topic: 'Common Types and Aspects', href: 'topics/common-types/#entity-timezones', capire: C + 'cds/common#entity-timezones', d: 'Code list keyed by IANA time zone names', a: 'timezones' },
  { t: 'Locale', k: 'Type', topic: 'Common Types and Aspects', href: 'topics/common-types/#entity-languages', capire: C + 'cds/common', d: 'type sap.common.Locale : String(14)', a: 'locale language code' },

  // ---- Event handlers (built)
  { t: 'Event handlers', k: 'Topic', topic: 'Node.js', href: 'topics/event-handlers/', capire: C + 'node.js/core-services#srv-on-before-after', d: 'srv.before, srv.on, srv.after and the request phases', a: 'hooks phases handlers interceptor' },
  { t: 'srv.before()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#srv-before-request', capire: C + 'node.js/core-services#srv-before-request', d: 'Runs before the .on handlers, frequently to validate input', a: 'before handler validate' },
  { t: 'srv.on()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#srv-on-request', capire: C + 'node.js/core-services#srv-on-request', d: 'Handlers that fulfill requests, as an interceptor stack with next()', a: 'on handler next interceptor' },
  { t: 'srv.after()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#srv-after-request', capire: C + 'node.js/core-services#srv-after-request', d: 'Runs after the .on handlers and receives their results', a: 'after handler results each' },
  { t: 'srv.handle()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#srv-handle-event', capire: C + 'node.js/core-services#srv-handle-event', d: 'Runs the before, on and after phases for an event', a: 'handle phases' },
  { t: 'srv.prepend()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#srv-on-request', capire: C + 'node.js/core-services#srv-prepend', d: 'Register a handler that runs before the existing ones', a: 'prepend' },
  { t: 'next()', k: 'Concept', topic: 'Event handlers', href: 'topics/event-handlers/#srv-on-request', capire: C + 'node.js/core-services#srv-on-request', d: 'Passes control down the interceptor stack of .on handlers', a: 'interceptor stack' },
  { t: "'each'", k: 'Concept', topic: 'Event handlers', href: 'topics/event-handlers/#srv-after-request', capire: C + 'node.js/core-services#srv-after-request', d: 'After-handlers called once per entry of READ results', a: 'each after read' },
  { t: 'cds.Request', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#cds-request', d: 'req: data, params, target, query, user, reply, reject, error', a: 'req request object' },
  { t: 'req.data', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#cds-event', d: 'Contains the event data', a: 'payload' },
  { t: 'req.error()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#cds-request', d: 'Constructs and records an error with the given arguments', a: 'errors validation' },
  { t: 'req.reject()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#req-reject', d: 'Constructs and throws an error sent back in an error response', a: 'reject forbidden' },
  { t: 'req.reply()', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#cds-request', d: 'Stores the given argument in req.results', a: 'reply results' },
  { t: 'req.user', k: 'API', topic: 'Event handlers', href: 'topics/event-handlers/#req', capire: C + 'node.js/events#cds-event-context', d: 'The current user, an instance of cds.User', a: 'user' },

  // ---- cds.ql (built)
  { t: 'Querying with cds.ql', k: 'Topic', topic: 'Node.js', href: 'topics/cds-ql/', capire: C + 'node.js/cds-ql', d: 'Construct queries in CQN with SELECT, INSERT, UPSERT, UPDATE, DELETE', a: 'cds.ql query cqn cql' },
  { t: 'SELECT', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select', d: 'SELECT.from(...).columns(...).where(...)', a: 'select read query' },
  { t: 'SELECT.one', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select-one', d: 'Read a single row', a: 'one single' },
  { t: '.where()', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select-where', d: 'Query by example, tagged template or expression lists', a: 'qbe filter' },
  { t: '.columns()', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select-columns', d: 'Specify the projection', a: 'projection' },
  { t: '.orderBy()', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select-order-by', d: 'Sort the result', a: 'sort' },
  { t: '.limit()', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#select', capire: C + 'node.js/cds-ql#select-limit', d: 'limit(rows, offset)', a: 'paging' },
  { t: 'INSERT', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#insert', capire: C + 'node.js/cds-ql#insert', d: 'INSERT.into(...).entries(...)', a: 'insert create' },
  { t: 'UPSERT', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#upsert', capire: C + 'node.js/cds-ql#upsert', d: 'UPSERT.into(...).entries(...)', a: 'upsert' },
  { t: 'UPDATE', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#update', capire: C + 'node.js/cds-ql#update', d: 'UPDATE(...).with(...) where .set and .with are aliases', a: 'update set with' },
  { t: 'DELETE', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#delete', capire: C + 'node.js/cds-ql#delete', d: 'DELETE.from(...).where(...)', a: 'delete remove' },
  { t: 'CQN', k: 'Concept', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#cqn', capire: C + 'cds/cqn', d: 'Core Query Notation: queries as plain objects', a: 'query notation' },
  { t: 'cds.db.run()', k: 'API', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#executing-queries', capire: C + 'node.js/cds-ql', d: 'Execute a query with the primary database', a: 'run await execute' },
  { t: 'Avoiding SQL injection', k: 'Concept', topic: 'Querying with cds.ql', href: 'topics/cds-ql/#avoiding-sql-injection', capire: C + 'node.js/cds-ql', d: 'Binding parameters from {val} entries in CQN', a: 'injection security binding parameters' },

  // ---- Providing services (built)
  { t: 'Define Provided Services', k: 'Topic', topic: 'Guides', href: 'topics/providing-services/', capire: C + 'guides/services/providing-services', d: 'Services as facades: projections on domain entities', a: 'service projection expose' },
  { t: 'projection on', k: 'Concept', topic: 'Define Provided Services', href: 'topics/providing-services/#services-as-facades', capire: C + 'guides/services/providing-services', d: 'entity Books as projection on my.Books', a: 'projection view facade' },
  { t: 'excluding', k: 'Concept', topic: 'Define Provided Services', href: 'topics/providing-services/#denormalized-views', capire: C + 'guides/services/providing-services', d: 'Hide elements from a projection', a: 'exclude hide' },
  { t: '@readonly', k: 'Annotation', topic: 'Define Provided Services', href: 'topics/providing-services/#use-case-oriented-services', capire: C + 'guides/services/providing-services', d: 'Read-only entities for end users', a: 'read only' },
  { t: '@insertonly', k: 'Annotation', topic: 'Define Provided Services', href: 'topics/providing-services/#use-case-oriented-services', capire: C + 'guides/services/providing-services', d: 'End users can create but not change entries', a: 'insert only' },
  { t: '@cds.autoexpose', k: 'Annotation', topic: 'Define Provided Services', href: 'topics/providing-services/#auto-exposed-entities', capire: C + 'guides/services/providing-services', d: 'Auto-expose targets of associations, such as code lists', a: 'autoexpose' },
  { t: '@path', k: 'Annotation', topic: 'Define Provided Services', href: 'topics/providing-services/#serving', capire: C + 'node.js/cds-serve', d: 'Configures the path at which a service is served', a: 'path endpoint' },
  { t: '@protocol', k: 'Annotation', topic: 'Define Provided Services', href: 'topics/providing-services/#serving', capire: C + 'node.js/cds-serve', d: 'Configures at which protocol(s) a service is served', a: 'odata rest graphql' },

  // ---- Placeholder: cds.spawn (separate page)
  { t: 'cds.spawn()', k: 'API', topic: 'Node.js', href: 'topics/cds-spawn/', capire: C + 'node.js/cds-tx', d: 'Run background jobs', a: 'background jobs scheduler spawn every' },

  // ---- Not built yet: link to capire
  { t: 'Definition Language (CDL)', k: 'Topic', topic: 'CDS', capire: C + 'cds/cdl', d: 'Entities, types, associations, aspects', soon: true, a: 'cdl' },
  { t: 'Schema Notation (CSN)', k: 'Topic', topic: 'CDS', capire: C + 'cds/csn', d: 'Models as plain JSON objects', soon: true, a: 'csn' },
  { t: 'Query Language (CQL)', k: 'Topic', topic: 'CDS', capire: C + 'cds/cql', d: 'SQL-like queries with path expressions', soon: true, a: 'cql' },
  { t: 'Expression Language (CXL)', k: 'Topic', topic: 'CDS', capire: C + 'cds/cxl', d: 'Expressions in CDS', soon: true, a: 'cxl expressions' },
  { t: 'Core / Built-in Types', k: 'Topic', topic: 'CDS', capire: C + 'cds/types', d: 'UUID, String, Timestamp and the other built-in types', soon: true, a: 'types uuid string' },
  { t: 'Common Annotations', k: 'Topic', topic: 'CDS', capire: C + 'cds/annotations', d: 'Annotations used across CAP', soon: true, a: 'annotations' },
  { t: 'Temporal Data', k: 'Topic', topic: 'Guides', capire: C + 'guides/domain/temporal-data', d: 'Time slices and time travel', soon: true, a: 'temporal' },
  { t: 'Served Out-of-the-Box', k: 'Topic', topic: 'Guides', capire: C + 'guides/services/served-ootb', d: 'Generic CRUD handlers, deep reads and writes, pagination', soon: true, a: 'generic handlers crud' },
  { t: 'Transactions', k: 'Topic', topic: 'Node.js', capire: C + 'node.js/cds-tx', d: 'cds.tx and transaction contexts', soon: true, a: 'cds.tx transaction' },
  { t: 'Event Queues', k: 'Topic', topic: 'Node.js', capire: C + 'node.js/event-queues', d: 'cds.queued and persistent queues', soon: true, a: 'cds.queued outbox queue' },
];
