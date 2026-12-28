// Scene: capire's Getting Help page as a flow. A symptom or error message goes to the
// troubleshooting FAQs, is matched to an area and an entry, and comes back with the root cause
// and the solution. Entries, causes and fixes are capire's, get-started/get-help.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const GH = 'https://cap.cloud.sap/docs/get-started/get-help';

const FAQ = [
  { id: 'port', area: 'Node.js', short: 'port 4004 in use', msg: 'EADDRINUSE - port 4004 is already in use by another server process.', re: /EADDRINUSE|port 4004|already in use/i, anchor: 'how-can-i-start-nodejs-apps-on-different-ports',
    cause: 'By default, CAP Node.js servers listen on port 4004, which might be occupied if other CAP servers are running in parallel.',
    fix: 'In this case, <code>cds watch</code> offers to pick a different port. Ports can be explicitly set with the <code>PORT</code> environment variable, the <code>cds.server.port</code> config option, or the <code>--port</code> argument.',
    lang: 'text', code: 'cds watch --port 4005\n# or\nPORT=4005 cds watch\n# or, in package.json:\n# "cds": { "server": { "port": 4005 } }', lines: [1] },
  { id: '431', area: 'Node.js', short: '431, not logged', msg: '431 Request Header Fields Too Large', re: /\b431\b|header fields too large/i, anchor: 'why-are-requests-rejected-with-431-and-not-logged',
    cause: '<code>431</code> occurs when the size of the request headers exceeds the maximum limit configured in the Node.js HTTP server. The Node.js HTTP server rejects the request during the initial parsing phase before it reaches CAP. Therefore, the request is not logged by the application.',
    fix: 'Inspect the request headers and check their size. If large headers are required and cannot be reduced, increase the maximum allowed HTTP header size in Node.js.',
    lang: 'text', code: 'NODE_OPTIONS="--max-http-header-size=65536"', lines: [1] },
  { id: '502', area: 'Node.js', short: '502 on long requests', msg: '502 Bad Gateway', re: /\b502\b|bad gateway/i, anchor: 'why-are-requests-rejected-with-502',
    cause: 'In most cases, this behavior is caused by the server having just closed the TCP connection without waiting for acknowledgement, so that the platform\'s load balancer still considers it open and uses it to forward the request.',
    fix: 'One solution is to increase the server\'s <code>keepAliveTimeout</code> to above that of the respective load balancer.',
    lang: 'js', code: "const cds = require('@sap/cds')\ncds.once('listening', ({ server }) => {\n  server.keepAliveTimeout = 3 * 60 * 1000 // > 3 mins\n})\nmodule.exports = cds.server", lines: [3] },
  { id: '504', area: 'Node.js', short: '504 after 30 seconds', msg: '504 Gateway Timeout', re: /\b504\b|gateway timeout/i, anchor: 'why-are-requests-rejected-with-504',
    cause: 'Most probably, this error is caused by the destination timeout of the App Router.',
    fix: 'Set your own <code>timeout</code> configuration of <code>@sap/approuter</code>.',
    lang: 'text', code: '# @sap/approuter: destinations\n# set your own timeout configuration', lines: [2] },
  { id: 'nosrv', area: 'Node.js', short: 'no service definition', msg: 'no service definition found for <xyz>', re: /no service definition/i, anchor: 'how-to-fix-no-service-definition-found-for-xyz',
    cause: 'Most probably, the service name in the <code>requires</code> section does not match the served service definition.',
    fix: 'Set the <code>.service</code> property in the respective <code>requires</code> entry.',
    lang: 'js', code: '"cds": {\n  "requires": {\n    "xyz": { "service": "<served service name>" }\n  }\n}', lines: [3] },
  { id: 'bindings', area: 'Node.js', short: 'bindings file', msg: 'Error: Could not locate the bindings file. Tried: ...', re: /bindings file/i, anchor: 'how-to-fix-error-could-not-locate-the-bindings-file-tried-',
    cause: 'You probably have <code>ignore-scripts</code> set to <code>true</code> in your npm configuration. It prevents certain libraries, like <code>better-sqlite3</code>, from running a required postinstall script.',
    fix: 'Either temporarily allow scripts and run a reinstall, or manually run the build script for the library in question. For <code>better-sqlite3</code>, run <code>npm run build-release</code> from within the <code>node_modules/better-sqlite3</code> directory.',
    lang: 'text', code: 'cd node_modules/better-sqlite3\nnpm run build-release', lines: [2] },
  { id: 'pool', area: 'Node.js', short: 'HANA pool timeout', msg: 'Pool resource could not be acquired within 1s', re: /pool resource|acquiring client from pool|ResourceRequest timed out/i, anchor: 'why-are-requests-rejected-with-hana-timeout-errors',
    cause: 'Either the SAP HANA database isn\'t accessible in your application\'s environment, or the pool settings don\'t match the application\'s requirements: the maximum number of database clients in the pool is reached, or the creation of a new connection takes too long.',
    fix: 'Verify that SAP HANA is part of or mapped to your Cloud Foundry space or Kyma cluster and the IP addresses are in an allowed range. Otherwise adapt <code>max</code> or <code>acquireTimeoutMillis</code>, and make sure transactions are committed or rolled back.',
    lang: 'text', code: '# pool settings of the database service:\n#   max, acquireTimeoutMillis\n# manual transactions:\nawait tx.commit()   # or await tx.rollback()', lines: [2] },
  { id: 'tar', area: 'Node.js', short: 'tar error on Windows', msg: 'tar: Error is not recoverable: exiting now', re: /tar: error|not recoverable/i, anchor: 'how-to-fix-tar-error-is-not-recoverable-exiting-now',
    cause: 'You get this error, for example, when building MTX resources on Windows.',
    fix: 'Install the tar library for better Windows compatibility. On macOS and Linux, the built-in implementation continues to be used.',
    lang: 'text', code: 'npm add -D tar', lines: [1] },
  { id: 'sqlerror', area: 'Node.js', short: 'invalid table name', msg: 'SqlError: invalid table name: Could not find table/view ...', re: /invalid table name|could not find table/i, anchor: 'how-to-fix-sqlerror-invalid-table-name-could-not-find-tableview-',
    cause: 'On Windows, <code>cds build --production</code> may silently fail to create the <em>resources.tgz</em> in the MTX sidecar build output. The build log will incorrectly report the file as written.',
    fix: 'To fix this on Windows, install the tar library.',
    lang: 'text', code: 'npm add -D tar', lines: [1] },
  { id: 'types', area: 'Node.js', short: 'no @sap/cds types', msg: "Cannot find type definitions for '@sap/cds'", re: /type definitions|cds-types/i, anchor: 'why-are-type-definitions-for-sapcds-not-found-or-incomplete',
    cause: 'The package <code>@cap-js/cds-types</code> is not installed, or its symlink is missing.',
    fix: 'Install the package as a dev dependency. If the symlink is missing, try <code>npm rebuild</code> or add <code>@cap-js/cds-types</code> in your <em>tsconfig.json</em>.',
    lang: 'text', code: 'cds add typescript\n# or\nnpm i -D @cap-js/cds-types', lines: [1, 3] },
  { id: 'draft', area: 'OData', short: 'IsActiveEntity in $filter', msg: 'Request fails with IsActiveEntity in $filter on a draft-enabled entity', re: /IsActiveEntity|draft\.enabled/i, anchor: 'why-do-some-requests-fail-if-i-set-odatadraftenabled-on-my-entity',
    cause: 'The annotation <code>@odata.draft.enabled</code> is very specific to SAP Fiori elements, only some requests are allowed. Active instances and drafts are stored in two different database tables.',
    fix: 'Don\'t freely add <code>IsActiveEntity</code> to <code>$filter</code>, <code>$orderby</code> and other query options: only some special cases are supported.',
    lang: 'text', code: '# forbidden: freely adding IsActiveEntity to\n# $filter, $orderby and other query options', lines: [1] },
  { id: 'version', area: 'SAP HANA', short: 'Version incompatibility', msg: 'Version incompatibility for the ... build plugin', re: /version incompatibility/i, anchor: 'how-do-i-resolve-deployment-errors',
    cause: 'Your project demands a higher version of SAP HANA than what is available in your org/space on SAP BTP, Cloud Foundry environment.',
    fix: 'Lower the version in file <code>db/src/.hdiconfig</code> to the one given in the error message. If you\'re the owner of the SAP HANA installation, ask for an upgrade of the SAP HANA instance.',
    lang: 'text', code: '# db/src/.hdiconfig\n# lower the plugin version to the one in the error message', lines: [2] },
  { id: 'cert', area: 'SAP HANA', short: 'local issuer certificate', msg: 'unable to get local issuer certificate', re: /local issuer certificate/i, anchor: 'root-cert-change',
    cause: 'A change of SAP\'s root certificate from <em>DigiCert Global Root CA</em> to <em>DigiCert TLS RSA4096 Root G5</em> leads to deployment failures because older certificates get rejected by too old SAP HANA driver versions and/or older service bindings in SAP HANA Cloud.',
    fix: 'For Node.js applications, update the <code>hdb</code> driver to the latest version.',
    lang: 'text', code: 'npm update hdb', lines: [1] },
  { id: 'stopped', area: 'SAP HANA', short: 'HANA instance stopped', msg: 'Cannot create SSL engine: Received invalid SSL Record Header', re: /SSL engine|failed to get connection for database|invalid SSL Record/i, anchor: 'how-do-i-resolve-deployment-errors',
    cause: 'Your SAP HANA Cloud instance is stopped. On trial, it is automatically stopped overnight, according to the server region time zone.',
    fix: 'Start your SAP HANA Cloud instance.',
    lang: 'text', code: '# SAP HANA Cloud Central: start the instance', lines: [1] },
  { id: 'migtable', area: 'SAP HANA', short: 'hdbmigrationtable plugin', msg: '... build plugin for file suffix "hdbmigrationtable" [8210015]', re: /hdbmigrationtable/i, anchor: 'missingPlugin',
    cause: 'Your project configuration is missing some configuration in your <em>.hdiconfig</em> file.',
    fix: 'Use <code>cds add hana</code> to add the needed configuration to your project, or maintain the <em>hdbmigrationtable</em> plugin in your <em>.hdiconfig</em> file manually.',
    lang: 'js', code: '"hdbmigrationtable": { "plugin_name": "com.sap.hana.di.table.migration" }', lines: [1] },
  { id: 'extensions', area: 'MTXS', short: 'Extensions exist', msg: "Extensions exist, but extensibility is disabled", re: /extensions exist|extensibility is disabled/i, anchor: 'why-do-i-get-extensions-exist-but-extensibility-is-disabled',
    cause: 'Extensions exist, but the application is not configured for extensibility. To avoid accidental data loss from removing existing extensions from the database, the upgrade is blocked.',
    fix: 'If data loss is acceptable, skip this check in your CDS configuration.',
    lang: 'text', code: "cds.requires.['cds.xt.DeploymentService'].upgrade.skipExtensionCheck = true", lines: [1] },
  { id: 'subaccount', area: 'MTXS', short: 'Subaccount verification failed', msg: 'Subaccount verification failed', re: /subaccount verification/i, anchor: 'why-does-my-subscription-fail-with-subaccount-verification-failed',
    cause: 'When using HANA TMS v2, you are trying to create a tenant container for a HANA tenant that was created in a different subaccount. Most probably, you are using the same <code>hana_tenant_prefix</code> and <code>tenant_id</code> as another application that has been deployed in another subaccount.',
    fix: 'See how to handle HANA tenants with HANA TMS v2 in the Multitenancy guide to avoid this situation.',
    lang: 'text', code: '# use a hana_tenant_prefix / tenant_id not used\n# by an application in another subaccount', lines: [1] },
  { id: 'npmci', area: 'MTA', short: 'npm ci needs package-lock', msg: "The 'npm ci' command can only install with an existing package-lock.json", re: /npm ci/i, anchor: 'why-does-my-mta-build-fail-with-package-lockjson-issues',
    cause: '<code>mbt build</code> fails because a <em>package-lock.json</em> file is missing in your project.',
    fix: 'Create the <em>package-lock.json</em> file with a regular <code>npm update</code> command. If the file was not created, enable it with <code>npm config set package-lock true</code> and repeat. Add it to version control.',
    lang: 'text', code: 'npm update\n# if no file was created:\nnpm config set package-lock true\nnpm update', lines: [1] },
  { id: 'nodev', area: 'Setup', short: 'Node.js version', msg: 'Node.js v1... or higher is required for @sap/cds ...', re: /or higher is required|node\.?js v\d/i, anchor: 'node-version',
    cause: 'Your Node.js is older than the version <code>@sap/cds</code> requires.',
    fix: 'Upgrade to the indicated version at the minimum, or even better, the most recent LTS version. Run the latest LTS version of Node.js (even numbers: 22, 24). For Cloud Foundry, use the <code>engines</code> field in <code>package.json</code>.',
    lang: 'text', code: 'node -v', lines: [1] },
  { id: 'eacces', area: 'Setup', short: 'EACCES on global install', msg: "Error: EACCES: permission denied, mkdir '/usr/local/...'", re: /EACCES|permission denied/i, anchor: 'check-access-permissions-on-macos-or-linux',
    cause: 'You get it when installing a global module like <code>@sap/cds-dk</code> on macOS or Linux.',
    fix: 'Configure <code>npm</code> to use a different directory for global modules, and also add the last line to your user profile, for example, <code>~/.profile</code>.',
    lang: 'text', code: "mkdir ~/.npm-global ; npm set prefix '~/.npm-global'\nexport PATH=~/.npm-global/bin:$PATH", lines: [1, 2] },
  { id: 'cyclic', area: 'SAP HANA', short: 'Cyclic dependencies', msg: 'Deployment fails: Cyclic dependencies found', re: /cyclic|cycle between files/i, anchor: 'how-do-i-resolve-deployment-errors',
    cause: 'This is a known issue with older HDI/HANA versions, which are offered on trial landscapes.',
    fix: 'Apply the workaround of adding <code>--treat-unmodified-as-modified</code> as argument to the <code>hdi-deploy</code> command in <code>db/package.json</code>. If you\'re the owner of the SAP HANA installation, ask for an upgrade of the SAP HANA instance.',
    lang: 'text', code: '# db/package.json, hdi-deploy command:\nhdi-deploy --treat-unmodified-as-modified', lines: [2] },
  { id: '137', area: 'MTXS', short: 'Exit status 137', msg: "MTX sidecar killed with 'Exit status 137'", re: /\b137\b|SIGKILL/i, anchor: 'why-is-my-mtx-sidecar-is-killed-with-exit-status-137',
    cause: 'The process was killed by a <code>SIGKILL</code> signal, typically because it exceeded its resource limits, for example memory or CPU, causing the container platform to terminate it.',
    fix: 'Follow capire\'s algorithm: decrease your model complexity, increase resources (scale up), decrease workers in async MTX operations, increase the number of MTX sidecars (scale out).',
    lang: 'js', code: '"cds": {\n  "requires": {\n    "multitenancy": {\n      "jobs": {\n        "workerSize": 3 // default: 4\n      }\n    }\n  }\n}', lines: [5] },
  { id: 'disk', area: 'Cloud Foundry', short: 'No space left on device', msg: 'Cannot mkdir: No space left on device', re: /no space left/i, anchor: 'why-does-my-app-deployment-fail-with-no-space-left-on-device',
    cause: 'On deployment to Cloud Foundry, a module crashes because it has too little disk space.',
    fix: 'Adjust the space available to that module in the <code>mta.yaml</code> file. Adjust the <code>disk-quota</code> parameter.',
    lang: 'text', code: '    parameters:\n      disk-quota: 512M\n      memory: 256M', lines: [2] },
  { id: 'cannotget', area: 'Cloud Foundry', short: '404 Cannot GET /', msg: '404 Cannot GET /', re: /cannot get/i, anchor: 'why-do-i-get-404-cannot-get-',
    cause: 'For security reasons, the index page is not served in production. If you try to access your backend URL, you will therefore see a <code>404 Cannot GET /</code> error.',
    fix: 'This also means you cannot use the <code>/</code> path as a health status indicator; see the Health Checks guide for the correct paths. Only if absolutely required and you understand the security implications, you can enable this page in your deployment.',
    lang: 'text', code: 'GET /        -> 404 Cannot GET / (production)\nGET /health  -> 200 { status: \'UP\' }', lines: [2] },
  { id: 'route', area: 'Cloud Foundry', short: 'route does not exist', msg: "404 Not Found: Requested route ('<route>') does not exist", re: /route .*does not exist|requested route/i, anchor: 'why-do-i-get-404-not-found-requested-route-does-not-exist',
    cause: 'Two reasons: the route really does not exist or is not bound to an app, or the app (or all app instances, in case of horizontal scale-out) failed the readiness check.',
    fix: 'Check the route in SAP BTP cockpit, in the app details view or in the list of routes in the Cloud Foundry space. Or troubleshoot using the Cloud Foundry CLI.',
    lang: 'text', code: 'cf apps # -> list all apps\ncf app <your app name> # -> get details on your app, incl. state and routes\ncf app <your app name> --guid # -> get your app\'s guid\ncf curl "/v3/processes/<your app guid>/stats"', lines: [2] },
  { id: 'lock', area: 'Kyma / K8s', short: 'lock file out of sync', msg: "package.json and package-lock.json aren't in sync", re: /aren'?t in sync|not in sync/i, anchor: 'why-do-i-get-packagejson-and-package-lockjson-arent-in-sync',
    cause: 'Your <code>package-lock.json</code> doesn\'t match your <code>package.json</code>.',
    fix: 'Run <code>npm i --package-lock-only</code> to update the <code>package-lock.json</code> and re-run <code>cds up</code>.',
    lang: 'text', code: 'npm i --package-lock-only\ncds up', lines: [1, 2] },
];
const AREAS = ['Setup', 'Node.js', 'OData', 'SAP HANA', 'MTXS', 'MTA', 'Cloud Foundry', 'Kyma / K8s'];
const CHANNELS = [
  { area: 'Ask questions', symptom: 'SAP Community' },
  { area: 'Bug reports', symptom: 'SAP Support Portal' },
  { area: 'Feature requests', symptom: 'SAP Influence Portal' },
];

const ACTORS = [
  { id: 'you', kind: 'user', title: 'You', sub: 'something went wrong', outCaption: 'Symptom', inCaption: 'Cause and fix', grow: 1, min: 200,
    info: { what: 'You, with an error message from your terminal, your logs or the browser.',
      like: 'A patient describing what hurts.',
      capire: 'If you encounter issues, check the Troubleshooting FAQs below before posting questions or creating issues in the support channels.', href: GH } },
  { id: 'help', kind: 'service', title: 'Getting Help', sub: 'Troubleshooting FAQs', grow: 2.6,
    info: { what: 'capire\'s Getting Help page: support channels on top, then troubleshooting FAQs grouped by area: Setup, Node.js, OData, SQLite, SAP HANA, MTXS, MTA, Cloud Foundry, Kyma / K8s and more.',
      like: 'A doctor\'s handbook, sorted by body part.',
      capire: 'Support Channels &amp; Troubleshooting FAQs', href: GH },
    stations: [
      { id: 'area', title: 'area', code: 'which section', does: 'Finds the section it belongs to',
        info: { what: 'The FAQs are grouped by area. The message tells you where to look: a port or HTTP status is a Node.js question, a module crash during deployment a Cloud Foundry one.',
          like: 'Deciding whether to see a dentist or an eye doctor.',
          capire: 'Check the Troubleshooting FAQs below before posting questions or creating issues in the support channels.', href: GH } },
      { id: 'cause', title: 'root cause', code: 'why it happens', does: 'Explains why it happens', lane: 'out',
        info: { what: 'Most entries name the root cause first, often in a small table with the rows Root Cause and Solution.',
          like: 'The diagnosis.',
          capire: 'Most probably, the service name in the <code>requires</code> section does not match the served service definition.', href: `${GH}#how-to-fix-no-service-definition-found-for-xyz` } },
      { id: 'fix', title: 'solution', code: 'what to do', does: 'Says what to do about it', lane: 'out',
        info: { what: 'Then the solution: a command, a config option or a code snippet. The yellow line in the code panel is the part that does it.',
          like: 'The prescription.',
          capire: 'Set the <code>.service</code> property in the respective <code>requires</code> entry.', href: `${GH}#how-to-fix-no-service-definition-found-for-xyz` } },
    ] },
  { id: 'faq', kind: 'db', title: 'FAQs', sub: 'get-started/get-help', grow: 1.35, min: 250, inCaption: 'Look up', outCaption: 'Entry found',
    info: { what: 'The entries of the area you are looking in, as listed on capire. The one matching your message lights up. If none matches, capire\'s support channels are where to go next.',
      like: 'The index at the back of the handbook.',
      capire: 'If you encounter issues, check the Troubleshooting FAQs below before posting questions or creating issues in the support channels.', href: GH },
    table: { name: 'entries', key: 'symptom', columns: ['area', 'symptom'], rows: [],
      info: { what: 'A selection of capire\'s troubleshooting entries, by area and a short name for the symptom.', like: 'A few lines of the index.' } } },
];

function find(v) {
  if (v.pick !== 'typed') {
    const e = FAQ.find((x) => x.id === v.pick);
    if (!e) throw new LabError('Pick one of the messages offered.');
    return { e, text: e.msg };
  }
  const text = String(v.msg ?? '').trim();
  if (text.length < 3) throw new LabError('Type at least a few characters of the error message, like EADDRINUSE or 431.');
  return { e: FAQ.find((x) => x.re.test(text)), text };
}

function simulate(v) {
  const { e, text } = find(v);
  const S = [];
  const rowsOf = (area) => FAQ.filter((x) => x.area === area).map((x) => ({ area: x.area, symptom: x.short }));
  const shown = text.length > 34 ? `${text.slice(0, 33)}…` : text;
  S.push({ at: 'you', token: { title: 'symptom', meta: 'error message', pill: 'error', lines: [shown] }, tables: { faq: { rows: [], empty: 'Pick a section first' } }, file: 'fix', code: [],
    cap: `You see this message: <code>${text.replace(/</g, '&lt;').replace(/\.$/, '')}</code>. capire's tip: check the Troubleshooting FAQs before posting questions or creating issues in the support channels.`,
    simple: 'Something went wrong, and you have the error message.' });
  if (!e) {
    S.push({ at: 'area', token: { title: 'area', meta: 'no match', pill: '?', lines: ['none of the', 'areas fits'] }, notes: { area: 'No match' }, tables: { faq: { rows: [], empty: 'Pick a section first' } }, file: 'fix', code: [],
      cap: 'None of the entries shown here matches this message. capire\'s page has more entries than this picture.', simple: 'This message isn\'t in the list here.' });
    S.push({ at: 'faq', token: { title: 'support', meta: 'channels', pill: 'channels', lines: ['not in the FAQs'] }, tables: { faq: { rows: CHANNELS.map((c) => ({ ...c })), fresh: CHANNELS.map((c) => c.symptom) } }, dim: ['cause', 'fix'], file: 'fix', code: [],
      cap: 'Then use the support channels: SAP Community to ask questions, SAP Support Portal for issues and bug reports, SAP Influence Portal for feature requests.',
      simple: 'Ask people for help: the community, support, or the ideas portal.' });
    S.push({ at: 'you:back', route: 'direct', dim: ['cause', 'fix'], token: { title: 'next', meta: 'support', pill: 'ask', lines: ['ask in SAP Community', 'or create an issue'] }, tables: { faq: { rows: CHANNELS.map((c) => ({ ...c })), hi: ['SAP Community'] } }, file: 'fix', code: [],
      cap: 'Post your question with the message and what you tried.', simple: 'Ask the community, and include the error message.' });
    return { steps: S, outcome: 'Not in the FAQs: ask the community', code: '# no snippet: not in the FAQs shown here', lang: 'text' };
  }
  const rows = rowsOf(e.area);
  S.push({ at: 'area', token: { title: 'area', meta: 'section', pill: e.area, lines: [['section', e.area], `${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} here`] }, notes: { area: e.area }, tables: { faq: { rows, empty: '' } }, file: 'fix', code: [],
    cap: `The message belongs to the <strong>${e.area}</strong> section of the FAQs.`, simple: `It's a ${e.area} problem.` });
  S.push({ at: 'faq', token: { title: 'look up', meta: e.area, pill: e.short, lines: [e.short] }, tables: { faq: { rows, hi: [e.short] } }, file: 'fix', code: [],
    cap: `The entry for it: <em>${e.short}</em>.`, simple: 'You find the entry that matches.' });
  S.push({ at: 'faq:back', token: { title: 'entry', meta: e.area, pill: 'entry', lines: [e.short, 'cause and solution'] }, tables: { faq: { rows, hi: [e.short] } }, file: 'fix', code: [],
    cap: 'The entry explains the cause and gives a solution.', simple: 'The entry has the answer.' });
  S.push({ at: 'cause', token: { title: 'root cause', meta: e.area, pill: 'why', html: `<span>${e.cause}</span>` }, tables: { faq: { rows, hi: [e.short] } }, file: 'fix', code: [],
    cap: e.cause, simple: 'First it says why this happens.' });
  S.push({ at: 'fix', token: { title: 'solution', meta: e.area, pill: 'fix', html: `<span>${e.fix}</span>` }, tables: { faq: { rows, hi: [e.short] } }, file: 'fix', code: e.lines,
    cap: e.fix, simple: 'Then it says what to do. The yellow line is the fix.' });
  S.push({ at: 'you:back', token: { title: 'fixed', meta: 'try it', pill: 'done', lines: ['apply the fix,', 'then try again'] }, tables: { faq: { rows, hi: [e.short] } }, file: 'fix', code: e.lines,
    cap: 'Apply the fix and try again. If it persists, the support channels are the next step.', simple: 'You fix it and try again.' });
  return { steps: S, outcome: `Found: ${e.area}, ${e.short}`, code: e.code, lang: e.lang };
}

const DEFAULTS = { pick: 'port', msg: '' };
const SCEN = { port: { pick: 'port' }, cannotget: { pick: 'cannotget' }, k137: { pick: '137' }, lock: { pick: 'lock' }, unknown: { pick: 'typed', msg: 'TypeError: foo is not a function' } };
const PRESETS = [
  { label: 'EADDRINUSE', values: {}, expect: 'Found: Node.js, port 4004 in use', note: 'cds watch offers another port.' },
  { label: 'Typed: 431', values: { pick: 'typed', msg: 'Request failed with 431' }, expect: 'Found: Node.js, 431, not logged', note: 'Rejected before it reaches CAP.' },
  { label: 'Typed: no service definition', values: { pick: 'typed', msg: 'no service definition found for Bupa' }, expect: 'Found: Node.js, no service definition', note: 'Set .service in requires.' },
  { label: 'Exit status 137', values: { pick: '137' }, expect: 'Found: MTXS, Exit status 137', note: 'Killed for exceeding resource limits.' },
  { label: 'No space left on device', values: { pick: 'disk' }, expect: 'Found: Cloud Foundry, No space left on device', note: 'Raise disk-quota in mta.yaml.' },
  { label: '404 Cannot GET /', values: { pick: 'cannotget' }, expect: 'Found: Cloud Foundry, 404 Cannot GET /', note: 'No index page in production.' },
  { label: 'Lock file out of sync', values: { pick: 'lock' }, expect: 'Found: Kyma / K8s, lock file out of sync', note: 'npm i --package-lock-only, then cds up.' },
  { label: 'Typed: Pool resource', values: { pick: 'typed', msg: 'Pool resource could not be acquired within 1s' }, expect: 'Found: Node.js, HANA pool timeout', note: 'Check access to SAP HANA, then the pool settings.' },
  { label: 'Typed: npm ci', values: { pick: 'typed', msg: "The 'npm ci' command can only install with an existing package-lock.json" }, expect: 'Found: MTA, npm ci needs package-lock', note: 'Create package-lock.json with npm update.' },
  { label: 'Something else', values: { pick: 'typed', msg: 'TypeError: foo is not a function' }, expect: 'Not in the FAQs: ask the community', note: 'Support channels.' },
];

export function mountTroubleshooting(stage) {
  const choices = stage.querySelector('#tr-choices');
  const flow = new Flow(stage.querySelector('#tr-flow'), { actors: ACTORS, label: 'An error message through capire\'s troubleshooting FAQs to its cause and fix' });
  const S = Object.fromEntries(Object.entries(SCEN).map(([k, v]) => [k, simulate({ ...DEFAULTS, ...v })]));
  const code = codePanel(stage.querySelector('#tr-code'), [{ id: 'fix', label: 'the fix', lang: 'text', code: S.port.code }], { label: 'The fix from capire' });
  let run = S.port;
  flow.reserve(Object.values(S).flatMap((r) => r.steps));
  async function render(i, { animate, direction, isCurrent }) {
    const st = run.steps[i];
    flow.settle();
    code.show('fix', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => run.steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2800, name: 'Troubleshooting' });
  const load = (r) => { run = r; code.setCode('fix', r.code); flow.state = null; player.setSteps(caps()); if (!reducedMotion()) player.play(); };
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(S[b.dataset.sc]);
  });

  mountLab(stage, {
    summary: 'Choose an error message, or type one, and follow the fix',
    intro: 'Pick one of the messages from capire\'s FAQs, or choose "Type it" and paste part of your own message.',
    fields: [
      { id: 'pick', label: 'Error message', type: 'select', options: [...AREAS.flatMap((a) => FAQ.filter((x) => x.area === a).map((x) => [x.id, `${a}: ${x.short}`])), ['typed', 'Type it below']] },
      { id: 'msg', label: 'Your message', type: 'text', hint: 'Used with "Type it below"', wide: true },
    ],
    defaults: DEFAULTS,
    presets: PRESETS,
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      flow.reserve([...Object.values(S).flatMap((x) => x.steps), ...r.steps]);
      load(r);
    },
    onReset() { choices.querySelector('[data-sc="port"]').click(); },
    challenges: [
      { id: 'tr-137', title: 'Why was the sidecar killed?',
        task: 'Your MTX sidecar keeps dying during tenant upgrades. The log says it ended with exit status 137. Type that into the lab and find the entry.',
        start: { pick: 'typed', msg: '' }, outcome: 'Found: MTXS, Exit status 137',
        check: (v) => (v.pick === 'typed' ? true : 'Type the message instead of picking it.'),
        hint: 'The number alone is enough.', solution: { pick: 'typed', msg: 'Exit status 137' },
        done: 'The process was killed by a SIGKILL signal, typically because it exceeded its resource limits. Decreasing <code>workerSize</code> from its default 4 is one of capire\'s steps.' },
      { id: 'tr-431', title: 'A request that never reaches CAP',
        task: 'Some requests fail with status 431 and nothing shows up in your app\'s log. Type the status and find out why.',
        start: { pick: 'typed', msg: '' }, outcome: 'Found: Node.js, 431, not logged',
        check: (v) => (v.pick === 'typed' ? true : 'Type the message instead of picking it.'),
        hint: 'Type the status code.', solution: { pick: 'typed', msg: 'status 431' },
        done: 'The Node.js HTTP server rejects the request during the initial parsing phase before it reaches CAP, so it isn\'t logged. <code>NODE_OPTIONS="--max-http-header-size=65536"</code> raises the limit.' },
      { id: 'tr-sync', title: 'cds up on Kyma stops',
        task: '<code>cds up</code> on Kyma says <code>package.json</code> and <code>package-lock.json</code> aren\'t in sync. Find capire\'s two commands.',
        start: { pick: 'typed', msg: '' }, outcome: 'Found: Kyma / K8s, lock file out of sync',
        check: (v) => (v.pick === 'typed' ? true : 'Type the message instead of picking it.'),
        hint: 'Paste the end of the message.', solution: { pick: 'typed', msg: "aren't in sync" },
        done: 'Run <code>npm i --package-lock-only</code> to update the <code>package-lock.json</code> and re-run <code>cds up</code>.' },
    ],
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What should you do before posting a question in the support channels?', options: ['Check the Troubleshooting FAQs', 'Reinstall Node.js'], answer: 0,
      why: 'capire\'s tip: if you encounter issues, check the Troubleshooting FAQs before posting questions or creating issues in the support channels.' },
    { q: 'Where do you file a feature request for CAP?', options: ['SAP Community', 'SAP Support Portal', 'SAP Influence Portal'], answer: 2,
      why: 'Ask questions in SAP Community, create issues and bug reports in SAP Support Portal, file feature requests in SAP Influence Portal.' },
    { q: 'Which Node.js versions does capire recommend?', options: ['The latest LTS, even numbers like 22 and 24', 'Any odd version'], answer: 0,
      why: 'Run the latest LTS version of Node.js (even numbers: 22, 24). Avoid odd versions, as some modules with native parts may not install.' },
    { q: 'Why is a request rejected with 431 not in your app\'s log?', options: ['CAP hides it', 'Node.js rejects it before it reaches CAP'], answer: 1,
      why: 'The Node.js HTTP server rejects the request during the initial parsing phase before it reaches CAP. Therefore, the request is not logged by the application.' },
  ], { href: GH });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#tr-flow'));
  }
  return { flow, player };
}
