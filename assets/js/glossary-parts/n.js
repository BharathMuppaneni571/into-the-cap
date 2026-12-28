// Glossary part N: { 'term': { what, capire?, href?, topic? } }
// Batch W8: extending-saas, feature-toggles, mtxs, microservices, cicd, cap-operator, to-kyma,
// cap-agents, cap-mcp, multitenancy.
// Every capire quote is verbatim from capire (markdown emphasis and links dropped).
const EX = 'https://cap.cloud.sap/docs/guides/extensibility/customization';
const FT = 'https://cap.cloud.sap/docs/guides/extensibility/feature-toggles';
const MTXS = 'https://cap.cloud.sap/docs/guides/multitenancy/mtxs';
const MT = 'https://cap.cloud.sap/docs/guides/multitenancy/';
const CI = 'https://cap.cloud.sap/docs/guides/deploy/cicd';
const KY = 'https://cap.cloud.sap/docs/guides/deploy/to-kyma';
const AG = 'https://cap.cloud.sap/docs/guides/ai/cap-agents';
const MCP = 'https://cap.cloud.sap/docs/guides/ai/cap-mcp';

export const N = {
  'cds push': {
    what: 'Sends your extension project to the SaaS app, which activates it for your tenant. It builds the project first.',
    capire: '<code>cds push</code> runs a <code>cds build</code> on your extension project automatically.',
    href: `${EX}#push-extension`, topic: 'extending-saas' },
  'cds pull': {
    what: 'Downloads the subscribed app\'s base model into the <code>.base</code> folder of your extension project.',
    capire: 'This downloads the base model as an npm workspace package into the <code>.base</code> folder (the folder name is taken from the <code>workspaces</code> configuration) and prepares the extension package.json to reference it.',
    href: `${EX}#pull-base`, topic: 'extending-saas' },
  'cds add extension': {
    what: 'Turns a new CAP project into an extension project for a SaaS app.',
    capire: '<code>cds add extension</code> scaffolds the extension project structure: it adds <code>extends</code> and <code>workspaces: [ ".base" ]</code> to your package.json and prepares the <code>.base/</code> folder to hold the pulled base model.',
    href: `${EX}#templates`, topic: 'extending-saas' },
  'cds login': {
    what: 'Logs you in to a SaaS app once, so later pulls and pushes need no passcode, URL or subdomain.',
    capire: 'Logging in allows you to re-run <code>cds pull</code> and <code>cds push</code> against the app without repeating the same options over and over again – and you can avoid generating a passcode every time.',
    href: `${EX}#cds-login`, topic: 'extending-saas' },
  'cds logout': {
    what: 'Removes the authentication data that <code>cds login</code> saved.',
    capire: 'To remove locally saved authentication data and optionally, the project settings, run <code>cds logout</code> inside your extension project folder.',
    href: `${EX}#cleaning-up`, topic: 'extending-saas' },
  'cds.ExtensionDeveloper': {
    what: 'The role an extension developer needs on their own tenant to pull the base model and push extensions.',
    capire: 'The <code>cds.ExtensionDeveloper</code> role is what authorizes <code>cds pull</code> and <code>cds push</code>.',
    href: `${MTXS}#roles`, topic: 'extending-saas' },
  'extension-allowlist': {
    what: 'The provider\'s list of what customers may extend, and how much: new fields per entity, new entities per service.',
    capire: 'If an <code>extension-allowlist</code> is defined, only extensions in that list are allowed.',
    href: `${MTXS}#extension-restrictions`, topic: 'extending-saas' },
  'element-prefix': {
    what: 'A prefix that every new field of an extension must start with, like <code>x_</code>.',
    capire: '<code>element-prefix</code> — restrict field names to prefix',
    href: `${MTXS}#extensibility-config`, topic: 'extending-saas' },
  'new-fields': {
    what: 'In an allowlist entry: the maximum number of new fields an extension may add.',
    capire: '<code>new-fields</code> specifies the maximum number of fields that can be added.',
    href: `${MTXS}#extensibility-config`, topic: 'extending-saas' },
  'cds.xt.Extensions': {
    what: 'Where the MTX services store each tenant\'s extensions.',
    capire: 'Each extension is stored under a <code>tag</code> in <code>cds.xt.Extensions</code> with its full CSN.',
    href: `${MTXS}#additive`, topic: 'mtxs' },
  'cds.context.features': {
    what: 'The features toggled on for the current request, to check in your handlers.',
    capire: 'Within your service implementations, you can react on feature toggles by inspecting <code>cds.context.features</code> like so:',
    href: `${FT}#feature-toggled-custom-logic`, topic: 'feature-toggles' },
  'req.features': {
    what: 'A property you set on the plain HTTP request in a middleware, to toggle features per request.',
    capire: 'In principle, features can be toggled per request using the <code>req.features</code> property (<code>req</code> being the standard HTTP req object here, not the CAP runtimes <code>req</code> object).',
    href: `${FT}#feature-vector-providers-in-nodejs`, topic: 'feature-toggles' },
  'getCsn(tenant, toggles)': {
    what: 'The ModelProviderService operation that returns the model for a tenant and a set of toggled features.',
    capire: 'Returns the application\'s effective CSN document for the given tenant + feature toggles vector. CAP runtimes call that method to obtain the effective models to serve.',
    href: `${MTXS}#modelproviderservice`, topic: 'mtxs' },
  'cds.Subscriber': {
    what: 'A technical role for calling subscribe, upgrade and unsubscribe directly, mostly in local tests.',
    capire: 'Never include technical roles such as <code>cds.Subscriber</code> (or callback roles like <code>mtcallback</code>) in a business role collection.',
    href: `${MTXS}#roles`, topic: 'mtxs' },
  'mtcallback': {
    what: 'The role SAP BTP\'s SaaS Provisioning service presents when it calls your app during onboarding and offboarding.',
    capire: '<code>mtcallback</code>: the role the SAP BTP SaaS Provisioning service presents when it calls the SaasProvisioningService callback during tenant onboarding and offboarding.',
    href: `${MTXS}#technical-and-pseudo-roles`, topic: 'mtxs' },
  't0': {
    what: 'A technical tenant of the MTX services that holds their own metadata, not your domain model.',
    capire: '<code>t0</code> is a technical tenant used by <code>@sap/cds-mtxs</code>. It is a dedicated database container that stores operational metadata.',
    href: `${MTXS}#about-technical-tenant-t0`, topic: 'mtxs' },
  'subscriptionDependency': {
    what: 'Names where in a service\'s credentials the <code>xsappname</code> sits, so the service is registered as a SaaS dependency.',
    capire: 'The <code>subscriptionDependency</code> specifies the property name of the credentials value with the desired <code>xsappname</code>, starting from <code>cds.requires[\'my-service\'].credentials</code>.',
    href: `${MT}#additional-services`, topic: 'multitenancy' },
  'cds add github-actions': {
    what: 'Adds a default set of GitHub Actions workflows that test, deploy and release your project.',
    capire: 'Add a default set of workflows to your project like so:',
    href: `${CI}#github-actions`, topic: 'cicd' },
  'cds add kyma': {
    what: 'Adds CAP\'s Helm chart to your project, for deployments to Kyma.',
    capire: 'CAP provides a configurable Helm chart for Node.js and Java applications, which can be added like so:',
    href: `${KY}#add-cap-helm-charts`, topic: 'to-kyma' },
  'cds add cap-operator': {
    what: 'With the CAP Operator plugin installed, adds a Helm chart for the CAP Operator to your project.',
    capire: 'This is where the CAP Operator plugin is very useful, as it provides an easy way to generate such a helm chart, which can be easily modified.',
    href: 'https://cap.cloud.sap/docs/plugins/#cap-operator-plugin', topic: 'cap-operator' },
  '@agent': {
    what: 'Turns a CAP service into an agent, served over the A2A protocol.',
    capire: 'Simply add the <code>@agent</code> annotation to a service definition to create an agent.',
    href: `${AG}#using-agent-annotation`, topic: 'cap-agents' },
  '@agent.hitl': {
    what: 'Makes an agent ask a human for approval before it runs this action.',
    capire: 'Annotate a CDS action with <code>@agent.hitl</code> to require human approval before the agent may execute it.',
    href: `${AG}#using-agenthitl`, topic: 'cap-agents' },
  'cds.requires.llm': {
    what: 'Configures which LLM an agent uses: <code>aicore</code>, <code>auto</code> or <code>mock</code>.',
    capire: 'The LLM used by an agent is configured via <code>cds.requires.llm</code>.',
    href: `${AG}#cdsrequiresllm`, topic: 'cap-agents' },
  'cds.agents.quotas': {
    what: 'Rate limits and resource quotas for agents, like concurrent tasks per user or the maximum message length.',
    capire: 'A record of the quotas configurations, specifying limits on resource usage such as API calls, execution time, and memory consumption.',
    href: `${AG}#cdsagentsquotas`, topic: 'cap-agents' },
  '@mcp.instructions': {
    what: 'Custom hints for MCP clients on a service, entity or action.',
    capire: 'Use the <code>@mcp.instructions</code> annotation on service level, entity level, or action level to specify such custom instructions.',
    href: `${MCP}#custom-mcpinstructions`, topic: 'cap-mcp' },
  'cds.mcp.autowire': {
    what: 'Switches off, or sets the mock credentials for, the automatic registration of MCP endpoints with local clients.',
    capire: 'You can opt out of autowired MCP clients in development by setting the cds.mcp.autowire: false, like so in your <code>package.json</code>:',
    href: `${MCP}#cdsmcpautowire`, topic: 'cap-mcp' },
  'cds.mcp.per_action_tool': {
    what: 'Gives each action its own MCP tool, instead of the one shared <code>call</code> tool.',
    capire: 'Set cds.mcp.per_action_tool: true to configure that each action gets its own dedicated tool.',
    href: `${MCP}#cdsmcpper_action_tool`, topic: 'cap-mcp' },
};
