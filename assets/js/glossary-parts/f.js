// Glossary part F: { 'term': { what, capire?, href?, topic? } }
// Batch F: attachments, audit-logging, change-tracking, notifications, telemetry.
// Every capire quote is verbatim from capire (markdown emphasis dropped).
const PLUG = 'https://cap.cloud.sap/docs/plugins/';
const AL = 'https://cap.cloud.sap/docs/guides/security/dpp-audit-logging';
const ANN = 'https://cap.cloud.sap/docs/guides/security/dpp-annotations';

export const F = {
  'Attachments': {
    what: 'The predefined aspect from <code>@cap-js/attachments</code>. Add a composition of it to an entity, and the plugin handles uploads, downloads and malware scanning of the files.',
    capire: 'To use the Attachments plugin, simply add a composition of the predefined aspect <code>Attachments</code> like so:',
    href: `${PLUG}#attachments`, topic: 'attachments' },
  '@cap-js/attachments': {
    what: 'The Node.js plugin package for file attachments. It stores files in the database by default, or in an object store with a binding.',
    capire: 'To integrate with cloud storage solutions such as <code>AWS S3</code>, <code>Azure Blob Storage</code>, or <code>Google Cloud Storage</code> through SAP BTP\'s Object Store service, use the <code>cds-feature-attachments-oss</code> package for Java or the <code>@cap-js/attachments</code> package for Node.js.',
    href: `${PLUG}#attachments`, topic: 'attachments' },
  '@cap-js/audit-logging': {
    what: 'The plugin package that writes audit logs automatically for changes to personal data and reads of sensitive data, based on your <code>@PersonalData</code> annotations.',
    capire: 'The <code>@cap-js/audit-logging</code> plugin provides out-of-the box support for automatic audit logging of data privacy-related events, in particular changes to personal data and reads of sensitive data.',
    href: AL, topic: 'audit-logging' },
  'cds.requires.audit-log: true': {
    what: 'The configuration that the audit logging plugin sets for you. It switches on the plugin\'s preset: log to the console in development, to SAP Audit Log Service in production, through the outbox.',
    capire: 'Which in turn activates the effective <code>audit-log</code> configuration via presets:',
    href: `${AL}#setup`, topic: 'audit-logging' },
  '@PersonalData': {
    what: 'Annotations that mark which entities and elements hold personal data. Audit logging and data privacy features read them.',
    capire: 'In order to automate audit logging, personal data management, and data retention management as much as possible, the first and frequently only task to do as an application developer is to identify entities and elements (potentially) holding personal data using <code>@PersonalData</code> annotations.',
    href: ANN, topic: 'audit-logging' },
  '@PersonalData.IsPotentiallyPersonal': {
    what: 'Marks an element as personal data, like a name or an email. Changes to it are audit-logged.',
    capire: '<code>@PersonalData.IsPotentiallyPersonal</code> tags which fields are personal and, for example, require audit logs if modified.',
    href: ANN, topic: 'audit-logging' },
  '@PersonalData.IsPotentiallySensitive': {
    what: 'Marks an element as sensitive data, like a credit card number. Reading it is audit-logged.',
    capire: '<code>@PersonalData.IsPotentiallySensitive</code> tags which fields are sensitive and, for example, require audit logs in case of access.',
    href: ANN, topic: 'audit-logging' },
  'SensitiveDataRead': {
    what: 'The audit log event for a read of sensitive data. It names the data subject, the object and the attributes that were read, not their values.',
    capire: 'The <code>@cap-js/audit-logging</code> plugin provides out-of-the box support for automatic audit logging of data privacy-related events, in particular changes to personal data and reads of sensitive data.',
    href: `${AL}#sensitive-data-read`, topic: 'audit-logging' },
  'PersonalDataModified': {
    what: 'The audit log event for a change to personal data. It lists each changed attribute with its old and new value.',
    capire: 'The <code>@cap-js/audit-logging</code> plugin provides out-of-the box support for automatic audit logging of data privacy-related events, in particular changes to personal data and reads of sensitive data.',
    href: `${AL}#personal-data-modified`, topic: 'audit-logging' },
  'AuditLogService': {
    what: 'The CAP service class behind audit logging. Extend it to write your own implementation, for example to log to another store.',
    capire: 'The Audit Log Service API is implemented as a CAP service, with the service API defined in CDS as shown in the next section.',
    href: `${AL}#custom-implementation`, topic: 'audit-logging' },
  'cds.outbox.Messages': {
    what: 'The database table of CAP\'s persistent queue. Messages wait here, in the same transaction as your change, until they are delivered.',
    capire: 'The persistent queue is enabled by default, which means messages are stored in the <code>cds.outbox.Messages</code> table within the current transaction.',
    href: 'https://cap.cloud.sap/docs/guides/events/event-queues', topic: 'audit-logging' },
  '@cap-js/data-privacy': {
    what: 'A Node.js plugin (Beta) that connects your app to SAP Data Privacy Integration, to show and block or delete personal data.',
    capire: 'The Node.js plugin <code>@cap-js/data-privacy</code> provides out-of-the-box integration for CAP applications with the SAP Data Privacy Integration (DPI) service.',
    href: `${PLUG}#data-privacy`, topic: 'audit-logging' },
  '@ILM': {
    what: 'Information lifecycle management annotations. With <code>@PersonalData</code>, the data privacy plugin uses them for retention, blocking and deletion.',
    capire: 'Based on <code>@PersonalData</code> and <code>@ILM</code> annotations in your data model, the plugin automatically exposes two endpoints that SAP DPI consumes:',
    href: `${PLUG}#data-privacy`, topic: 'audit-logging' },
  '@changelog': {
    what: 'The annotation that tells the Change Tracking plugin which entities and elements to track. A path list after it adds readable IDs or labels.',
    capire: 'All we need is to add @changelog annotations to your models to indicate which entities and elements should be change-tracked.',
    href: `${PLUG}#change-tracking`, topic: 'change-tracking' },
  'cds-plugin': {
    what: 'The way CAP plugins for Node.js are built: an npm package that brings its own code and default configuration, so adding it is usually all you do.',
    capire: 'For Node.js, all these plugins are implemented using the <code>cds-plugin</code> technique, which features minimalistic setup and plug &amp; play experience.',
    href: `${PLUG}#as-cds-plugins-for-node-js`, topic: 'change-tracking' },
  '@notification': {
    what: 'The annotation on an event that defines a notification type: its title, subtitle and more. The plugin then sends a notification whenever the event is emitted.',
    capire: 'Define notification types declaratively via <code>@notification</code> CDS annotations or JSON config — the plugin intercepts annotated events and forwards them automatically:',
    href: `${PLUG}#notifications`, topic: 'notifications' },
  '@notifications': {
    what: 'An annotation on an entity that sends notifications when its data is read, created or updated, without handler code.',
    capire: 'Alternatively, for both Java and Node you can use declarative <code>@notifications</code> on entities to trigger notifications automatically without writing handler code:',
    href: `${PLUG}#notifications`, topic: 'notifications' },
  'notification-types.json': {
    what: 'The file of notification types. <code>cds build</code> writes it from your <code>@notification</code> annotations, merged with any JSON types you wrote yourself.',
    capire: 'Notification types defined via CDS <code>@notification</code> annotations — <code>cds build</code> compiles them to <code>notification-types.json</code>',
    href: `${PLUG}#notifications`, topic: 'notifications' },
};
