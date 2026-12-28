// Scene: customer-managed provisioning of Joule, from the SAP Help Portal (Integrating Joule with
// SAP Solutions: Customer-Managed Provisioning, Prerequisites, Configure Trust, Configure User
// Attributes, Run the Joule Booster, Assign Roles). An administrator goes from entitlements to
// trust, user attributes, the seven booster screens and the Joule formation, then assigns roles.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const G = 'https://help.sap.com/docs/joule/integrating-joule-with-sap/';
const CMP = `${G}initial-setup`;
const PRE = `${G}prerequisites`;
const TRUST = `${G}configure-trust-to-identity-authentication-tenant`;
const ATTR = `${G}configure-user-attributes-from-identity-directory`;
const BOOST = `${G}run-booster`;
const ROLES = `${G}assign-roles`;

const SOL = { sf: 'SAP SuccessFactors', s4pce: 'SAP S/4HANA Cloud Private Edition', s4pub: 'SAP S/4HANA Cloud Public Edition' };

const PROC = `# Customer-Managed Provisioning, procedure

1. Configure Trust to the Identity Authentication Tenant
2. Configure User Attributes for Joule from the Identity Directory
3. Run the Joule Booster
# Caution: complete the configuration steps
# before you run the Joule booster.

# Booster "Setting Up Joule" (or "Setting Up Joule - Preview")
1 Check Prerequisites
2 Set up Subaccount
3 Select Integrations
4 Select Capabilities
5 Set Up Integrations
6 Validation
7 Review   # Finish triggers provisioning

# Assign Roles
extensibility_developer
end_user`;

const ATTRS = `# SAML assertion attributes, Self-defined Attributes
# (administration console, SAP Cloud Identity Services)

email          : Email
Email_verified : Email Verified
family_name    : Last Name
given_name     : First Name
groups         : Groups
user_uuid      : Global User Id`;

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'global account admin', outCaption: 'Sets up', inCaption: 'Joule ready', grow: 1, min: 180,
    info: { what: 'The administrator. With customer-managed provisioning, you as a customer are responsible for the setup, with full control over subaccounts, entitlements and system integrations.',
      like: 'Doing the wiring yourself instead of calling the electrician.',
      capire: 'You provision and configure Joule yourself using SAP BTP, with full control over subaccounts, entitlements, and system integrations.', href: CMP } },
  { id: 'btp', kind: 'service', title: 'SAP BTP cockpit', sub: 'global account', grow: 1.6,
    info: { what: 'Joule is an SAP BTP based application. You need an enterprise global account on SAP BTP, and you work in its cockpit.',
      like: 'The building\'s control room.',
      capire: 'You have an enterprise global account on SAP BTP as Joule is an SAP BTP based application and relies on SAP BTP services.', href: PRE },
    stations: [
      { id: 'ent', title: 'Entitlements', code: 'das-application', does: 'Joule, identity, Work Zone',
        info: { what: 'The entitlements the booster checks: Joule (das-application, plan Foundation, quota 1), Cloud Identity Services, and SAP Build Work Zone. Joule Preview uses das-application-preview.',
          like: 'The licences on the wall before the work starts.',
          capire: 'Customer-managed provisioning requires an SAP BTP enterprise account, Cloud Identity Services, and specific entitlements for Joule.', href: PRE } },
      { id: 'trust', title: 'Trust Configuration', code: 'Establish Trust', does: 'Trusts your IAS tenant',
        info: { what: 'In your subaccount, Security, Trust Configuration, Establish Trust: pick the Identity Authentication tenant and its domain. This creates the application das-ias in SAP Cloud Identity Services.',
          like: 'Telling the building which ID cards it may accept.',
          capire: 'Use your SAP Cloud Identity Services - Identity Authentication tenant as an Identity Provider or a proxy to your own Identity Provider hosting your business users.', href: TRUST } },
      { id: 'roles', title: 'Role Collections', code: 'end_user', does: 'Gives people access', lane: 'out',
        info: { what: 'Roles are grouped in role collections that you assign to users. Joule has extensibility_developer and end_user.',
          like: 'Handing out the right keys once the building is ready.',
          capire: 'In SAP BTP, application roles are grouped in role collections that can be assigned to application users.', href: ROLES } },
    ] },
  { id: 'ias', kind: 'service', title: 'Cloud Identity', sub: 'Identity Authentication', grow: 1,
    info: { what: 'SAP Cloud Identity Services. Joule uses Identity Authentication for user login and Identity Provisioning for identities and their authorizations. Joule and every SAP product in the formation must use the same tenant.',
      like: 'The ID card office that every connected building uses.',
      capire: 'Joule and all SAP products integrated with Joule must use the same SAP Cloud Identity Services tenant. Across all integrated applications, users must be represented consistently using the same identity (Global User ID).', href: PRE },
    stations: [
      { id: 'app', title: 'das-ias application', code: 'SAML attributes', does: 'Sends user attributes',
        info: { what: 'The application created when you established trust. Its Trust tab, Single Sign-On, Attributes must carry six SAML assertion attributes, among them user_uuid for the Global User ID.',
          like: 'What the ID card shows about you: name, email, groups, and one ID that stays the same everywhere.',
          capire: 'Make sure that the following SAML assertion attributes are present: email, Email_verified, family_name, given_name, groups, user_uuid.', href: ATTR } },
    ] },
  { id: 'boost', kind: 'service', title: 'Joule booster', sub: 'Setting Up Joule', grow: 2.6,
    info: { what: 'A guided booster in the global account. Production uses "Setting Up Joule", the preview landscape "Setting Up Joule - Preview". The steps are the same.',
      like: 'An installation wizard with seven screens.',
      capire: 'Log in as global account administrator, go to Boosters, search for "Setting up Joule" or "Setting Up Joule - Preview", and start it.', href: BOOST },
    stations: [
      { id: 'check', title: 'Check Prerequisites', code: 'screen 1', does: 'Role, entitlements, IAS',
        info: { what: 'The backend validates the global account administrator role, the service entitlements in the global account, and the Identity Authentication tenant used to log in to the integrated product.',
          like: 'The wizard checks your keys before it starts.', capire: 'Check Prerequisites: backend validates Global account administrator role; Service entitlements in the global account; Identity Authentication tenant to login to the integrated product.', href: BOOST } },
      { id: 'sub', title: 'Set up Subaccount', code: 'screen 2', does: 'Where Joule is provisioned',
        info: { what: 'Pick the subaccount for Joule provisioning and configurations. The preview landscape works only in data centers EU10 and EU30; elsewhere this screen shows an error.',
          like: 'Choosing the room the assistant moves into.', capire: 'Preview Landscape is available for data centers EU10 and EU30.', href: BOOST } },
      { id: 'select', title: 'Integrations, Capabilities', code: 'screens 3 and 4', does: 'Icon, capability packages',
        info: { what: 'Screen 3 picks the SAP solutions where the Joule icon should be enabled, for testing or productive use. Screen 4 picks whose capability packages Joule gets, and whether Joule logs conversation data for your tenant.',
          like: 'Which shops get the assistant\'s bell on the counter, and what the assistant learns.', capire: 'The Select Integrations step is used to configure technical integrations only. The Select Capabilities step is where Joule features are enabled for supported business systems.', href: BOOST } },
      { id: 'integ', title: 'Set Up Integrations', code: 'screen 5', does: 'Names the formation, picks systems',
        info: { what: 'A unique name for the Joule formation, the systems for the solutions from screens 3 and 4, and the SAP Cloud Identity Services system configured in the Joule subaccount.',
          like: 'Writing down exactly which shops and which ID office belong together.', capire: 'Enter a unique name for the Joule formation; select systems for the solutions chosen in screens 3 and 4; select the SAP Cloud Identity Services System configured in the Joule subaccount.', href: BOOST } },
      { id: 'review', title: 'Validation, Review', code: 'screens 6 and 7', does: 'Checks, then Finish',
        info: { what: 'Product-specific validation; if it fails, go back to screen 4 for a different system or screen 3 for a different subaccount. Review, then Finish triggers provisioning.',
          like: 'The final walk-through before the doors open.', capire: 'Review: Finish triggers provisioning.', href: BOOST } },
    ] },
  { id: 'db', kind: 'db', title: 'System Landscape', sub: 'Joule formation', grow: 1.5, min: 270, inCaption: 'Creates', outCaption: 'Formation',
    info: { what: 'After provisioning, a Joule formation exists in the System Landscape of your global account. One subscription integrates with one tenant per SAP product.',
      like: 'The list of everything wired together.',
      capire: 'After a successful provisioning, a confirmation message is displayed. A Joule formation is created in the System Landscape that includes the Joule system and the selected integration systems.', href: BOOST },
    table: { name: 'formation', key: 'system', columns: ['system', 'part'], rows: [],
      info: { what: 'One row per system in the Joule formation.', like: 'The guest list.' } } },
];

function formation(o) {
  return [
    { system: o.landscape === 'preview' ? 'Joule Preview' : 'Joule', part: 'Joule system' },
    { system: SOL[o.solution], part: 'integration system' },
    { system: 'SAP Build Work Zone', part: 'navigation service' },
    { system: 'SAP Cloud Identity Services', part: 'identity' },
  ];
}

function simulate(o) {
  if (!o.trust || !o.attrs) throw new LabError(`Make sure you have completed the configuration steps before you run the Joule booster. Missing: ${[!o.trust && 'Configure Trust to the Identity Authentication Tenant', !o.attrs && 'Configure User Attributes'].filter(Boolean).join(' and ')}.`);
  if (o.solution === 'both') throw new LabError('This product combination is not supported: SAP S/4HANA Cloud Public Edition and SAP S/4HANA Cloud Private Edition.');
  const prev = o.landscape === 'preview';
  const booster = prev ? 'Setting Up Joule - Preview' : 'Setting Up Joule';
  const steps = [];
  const E = { db: { rows: [], empty: 'No formation yet' } };
  const done = (n) => Object.fromEntries(['check', 'sub', 'select', 'integ', 'review'].slice(0, n).map((k) => [k, 'Done']));
  steps.push({ at: 'user', token: { title: 'customer-managed', meta: booster, pill: 'setup', lines: ['you set up Joule', 'on SAP BTP yourself'] }, tables: E, file: 'proc', code: ['# Customer-Managed'],
    cap: 'With customer-managed provisioning you complete the prerequisites, configure trust, and run the Joule booster yourself.', simple: 'You set up the assistant yourself.' });
  steps.push({ at: 'ent', token: { title: 'entitlements', meta: 'prerequisites', pill: 'entitle', lines: [prev ? 'das-application-preview' : 'das-application', 'Foundation, quota 1', 'Cloud Identity, Work Zone'] }, notes: { ent: 'Entitled' }, tables: E, file: 'proc', code: ['# Customer-Managed'],
    cap: `Your global account is entitled to ${prev ? 'Joule Preview (das-application-preview)' : 'Joule (das-application)'}, plan Foundation, quota 1, plus Cloud Identity Services and SAP Build Work Zone.`, simple: 'You make sure you have the licences.' });
  steps.push({ at: 'trust', token: { title: 'trust', meta: 'Establish Trust', pill: 'trust', lines: ['IAS tenant + domain', 'creates das-ias'] }, notes: { ent: 'Entitled', trust: 'Trusted' }, tables: E, file: 'proc', code: ['1. Configure Trust'],
    cap: 'In the subaccount, Security, Trust Configuration, Establish Trust: you pick the Identity Authentication tenant and its domain. The application das-ias is created in SAP Cloud Identity Services.', simple: 'The building learns which ID cards to accept.' });
  steps.push({ at: 'app', token: { title: 'attributes', meta: 'SAML assertion', pill: 'attrs', lines: ['email, Email_verified,', 'family_name, given_name,', 'groups, user_uuid'] }, notes: { ent: 'Entitled', trust: 'Trusted', app: '6 attributes' }, tables: E, file: 'attrs', code: ['email', 'Email_verified', 'family_name', 'given_name', 'groups', 'user_uuid'],
    cap: 'In the das-ias application, Trust, Single Sign-On, Attributes, the six SAML assertion attributes are present. user_uuid carries the Global User ID.', simple: 'The ID card shows name, email, groups and one ID that\'s the same everywhere.' });
  const pre = { ent: 'Entitled', trust: 'Trusted', app: '6 attributes' };
  steps.push({ at: 'check', route: 'direct', token: { title: 'screen 1', meta: booster, pill: 'check', lines: ['admin role, entitlements,', 'IAS tenant: checked'] }, notes: { ...pre, ...done(0), check: 'Checking' }, tables: E, file: 'proc', code: ['1 Check Prerequisites'],
    cap: `You start the booster "${booster}". Screen 1 validates your global account administrator role, the service entitlements and the Identity Authentication tenant.`, simple: 'The wizard checks your keys.' });
  if (prev && o.dc === 'other') {
    steps.push({ at: 'sub', token: { title: 'screen 2', meta: 'Set up Subaccount', pill: 'subaccount', lines: ['subaccount outside', 'EU10 and EU30'] }, notes: { ...pre, ...done(1), sub: 'Error' }, tables: E, file: 'proc', code: ['2 Set up Subaccount'],
      cap: 'The preview landscape is available only for data centers EU10 and EU30.', simple: 'The preview version only lives in two European data centers.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'error', meta: 'See Missing Entitlements', pill: 'error', lines: ['Preview needs', 'EU10 or EU30'] }, notes: { ...pre, ...done(1), sub: 'Error' }, tables: E, file: 'proc', code: ['2 Set up Subaccount'],
      cap: 'Screen 2 shows an error with the link See Missing Entitlements.', simple: 'The wizard stops at the room choice.' });
    return { steps, outcome: 'booster error: Preview needs EU10 or EU30', tone: 'err' };
  }
  steps.push({ at: 'sub', token: { title: 'screen 2', meta: 'Set up Subaccount', pill: 'subaccount', lines: ['the subaccount for', 'Joule provisioning', ...(prev ? [`data center ${o.dc}`] : [])] }, notes: { ...pre, ...done(1), sub: 'Picked' }, tables: E, file: 'proc', code: ['2 Set up Subaccount'],
    cap: 'Screen 2: you select the subaccount for Joule provisioning and configurations.', simple: 'You pick the room where the assistant lives.' });
  const pce = o.solution === 's4pce';
  steps.push({ at: 'select', token: { title: 'screens 3, 4', meta: SOL[o.solution], pill: 'select', lines: pce
    ? ['not listed under', 'Select Integrations:', 'pick it in Select Capabilities']
    : ['Joule icon in the product,', `${prev ? 'testing' : 'testing or productive'} purpose,`, 'capability packages'] }, notes: { ...pre, ...done(2), select: 'Picked' }, tables: E, file: 'proc', code: ['3 Select Integrations', '4 Select Capabilities'],
    cap: pce
      ? 'SAP S/4HANA Cloud Private Edition does not appear under Select Integrations by design. You select the system in the Select Capabilities step. There you also choose whether Joule logs conversation data for your tenant.'
      : `Screen 3: the SAP solutions where the Joule icon is enabled, for ${prev ? 'testing (the preview landscape must be Testing)' : 'testing or productive purposes'}. Screen 4: whose capability packages Joule gets, and whether Joule logs conversation data for your tenant.`,
    simple: 'You pick where Joule shows up and what it can do.' });
  steps.push({ at: 'integ', token: { title: 'screen 5', meta: 'Set Up Integrations', pill: 'systems', lines: ['unique formation name,', 'the systems, and the', 'Cloud Identity system'] }, notes: { ...pre, ...done(3), integ: 'Named' }, tables: E, file: 'proc', code: ['5 Set Up Integrations'],
    cap: 'Screen 5: a unique name for the Joule formation, the systems for the solutions you picked (some services require SAP Build Work Zone), and the SAP Cloud Identity Services system configured in the Joule subaccount.', simple: 'You write down which systems belong together.' });
  if (o.existing) {
    steps.push({ at: 'review', token: { title: 'screens 6, 7', meta: 'Finish', pill: 'finish', lines: ['provisioning starts'] }, notes: { ...pre, ...done(4), review: 'Finish' }, tables: E, file: 'proc', code: ['7 Review'],
      cap: 'You review and choose Finish, which triggers provisioning.', simple: 'You press Finish.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'error', meta: 'das-application-ias', pill: 'error', lines: ['can be part of only one', 'formation of type', 'Integration with Joule'] }, notes: { ...pre, ...done(4), review: 'Error' }, tables: E, file: 'proc', code: ['3. Run the Joule Booster'],
      cap: 'If a Joule instance is already set up and running, you cannot run the booster again: "Could not include system das-application-ias to the formation". Add the relevant systems manually to the existing formation instead.', simple: 'Joule is already set up, so the wizard can\'t run twice.' });
    return { steps, outcome: 'booster error: das-application-ias is already in a formation', tone: 'err' };
  }
  steps.push({ at: 'review', token: { title: 'screens 6, 7', meta: 'Validation, Review', pill: 'finish', lines: ['product-specific validation,', 'review, Finish'] }, notes: { ...pre, ...done(5) }, tables: E, file: 'proc', code: ['6 Validation', '7 Review'],
    cap: 'Screen 6 runs a product-specific validation. Screen 7 is the review; Finish triggers provisioning.', simple: 'A last check, then Finish.' });
  const rows = formation(o);
  const keys = rows.map((r) => r.system);
  steps.push({ at: 'db', token: { title: 'formation', meta: prev ? 'Integration with Joule Preview' : 'Integration with Joule', pill: 'formation', lines: ['created in the', 'System Landscape'] }, notes: { ...pre, ...done(5) }, tables: { db: { rows, fresh: keys } }, file: 'proc', code: ['Finish triggers provisioning'],
    cap: 'After successful provisioning, a Joule formation is created in the System Landscape that includes the Joule system and the selected integration systems.', simple: 'Everything is wired together and written down.' });
  steps.push({ at: 'db:back', token: { title: 'Ready', meta: 'formation state', pill: 'ready', lines: ['include or exclude', 'systems later here'] }, notes: { ...pre, ...done(5) }, tables: { db: { rows } }, file: 'proc', code: ['Finish triggers provisioning'],
    cap: 'A formation in Ready state lets you include more systems later, or exclude one. Deleting the formation removes the Joule icon from the product UI, but not the Joule subscription.', simple: 'You can add or remove systems later.' });
  steps.push({ at: 'roles', token: { title: 'role collection', meta: 'Security, Role Collections', pill: 'roles', lines: ['end_user,', 'extensibility_developer'] }, notes: { ...pre, ...done(5), roles: 'Assigned' }, tables: { db: { rows } }, file: 'proc', code: ['extensibility_developer', 'end_user'],
    cap: 'You create a role collection, add the Joule role (end_user for business users, extensibility_developer for developers), and assign the collection to users or user groups.', simple: 'You give people the keys.' });
  steps.push({ at: 'user:back', token: { title: 'Joule', meta: SOL[o.solution], pill: 'Joule', lines: ['the Joule icon in', 'the integrated product'] }, notes: { ...pre, ...done(5), roles: 'Assigned' }, tables: { db: { rows } }, file: 'proc', code: [],
    cap: `Joule is provisioned${prev ? ' in the preview landscape' : ''} and integrated with ${SOL[o.solution]}.`, simple: 'People can now open Joule in their app.' });
  return { steps, outcome: `formation created: ${prev ? 'Joule Preview' : 'Joule'} + ${SOL[o.solution]}`, tone: 'ok' };
}

const DEF = { landscape: 'prod', dc: 'EU10', trust: true, attrs: true, existing: false, solution: 'sf' };
const SC = { prod: DEF, preview: { ...DEF, landscape: 'preview' }, pce: { ...DEF, solution: 's4pce' }, again: { ...DEF, existing: true } };
const PRESETS = [
  { label: 'Production with SuccessFactors', values: {}, expect: 'formation created: Joule + SAP SuccessFactors', note: 'The booster "Setting Up Joule".' },
  { label: 'Preview in EU10', values: SC.preview, expect: 'formation created: Joule Preview + SAP SuccessFactors', note: 'The booster "Setting Up Joule - Preview".' },
  { label: 'Preview elsewhere', values: { ...SC.preview, dc: 'other' }, expect: 'booster error: Preview needs EU10 or EU30', note: 'Screen 2 shows an error.' },
  { label: 'S/4HANA Cloud Private Edition', values: SC.pce, expect: 'formation created: Joule + SAP S/4HANA Cloud Private Edition', note: 'Picked in Select Capabilities, not Select Integrations.' },
  { label: 'Joule already running', values: SC.again, expect: 'booster error: das-application-ias is already in a formation', note: 'Add systems to the existing formation instead.' },
];

export function mountJouleSetup(stage) {
  const choices = stage.querySelector('#js-choices');
  const flow = new Flow(stage.querySelector('#js-flow'), { actors: ACTORS, label: 'Setting up Joule with customer-managed provisioning' });
  const code = codePanel(stage.querySelector('#js-code'), [
    { id: 'proc', label: 'Procedure', lang: 'yaml', code: PROC },
    { id: 'attrs', label: 'User attributes', lang: 'yaml', code: ATTRS },
  ], { label: 'The setup steps, as the SAP Help Portal lists them' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.prod;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'proc', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2600, name: 'Joule setup flow' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Change the landscape and what is done',
    intro: 'Pick the landscape, the data center and the SAP solution, and say which steps are done. The flow runs the booster as the SAP Help Portal describes it.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not touch SAP BTP.',
    fields: [
      { id: 'landscape', label: 'Landscape', type: 'select', options: [['prod', 'Production: Setting Up Joule'], ['preview', 'Preview: Setting Up Joule - Preview']] },
      { id: 'dc', label: 'Subaccount data center', type: 'select', options: [['EU10', 'EU10'], ['EU30', 'EU30'], ['other', 'another data center']] },
      { id: 'solution', label: 'SAP solution', type: 'select', options: [['sf', SOL.sf], ['s4pce', SOL.s4pce], ['s4pub', SOL.s4pub], ['both', 'S/4HANA Cloud Public and Private together']] },
      { id: 'trust', label: 'Trust to the Identity Authentication tenant is configured', type: 'toggle' },
      { id: 'attrs', label: 'User attributes are configured', type: 'toggle' },
      { id: 'existing', label: 'A Joule instance is already set up and running', type: 'toggle' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'js-eu', title: 'Fix the preview',
        task: 'The preview booster stops at Set up Subaccount. Make it run through.',
        start: { landscape: 'preview', dc: 'other' }, outcome: 'formation created: Joule Preview + SAP SuccessFactors',
        hint: 'The preview landscape lives in two data centers only.', solution: { dc: 'EU30' },
        done: 'Preview Landscape is available for data centers EU10 and EU30.' },
      { id: 'js-pce', title: 'Bring in S/4HANA Cloud Private Edition',
        task: 'Provision Joule for SAP S/4HANA Cloud Private Edition. Watch where you pick it.',
        start: {}, outcome: 'formation created: Joule + SAP S/4HANA Cloud Private Edition',
        hint: 'Change the SAP solution.', solution: { solution: 's4pce' },
        done: 'SAP S/4HANA PCE does not appear under Select Integrations by design; you select it in the Select Capabilities step.' },
    ],
    run: (v) => simulate(v),
    onRun(r) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="prod"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'What must be done before you run the Joule booster?', options: ['Nothing, the booster does everything', 'Configure trust to the Identity Authentication tenant and the user attributes', 'Assign the end_user role'], answer: 1,
      why: 'The procedure is: configure trust, configure user attributes, then run the booster. Make sure you have completed the configuration steps before you run it.' },
    { q: 'Which SAML attribute carries the Global User ID?', options: ['groups', 'email', 'user_uuid'], answer: 2,
      why: 'user_uuid maps to Global User Id. Users must be represented with the same identity across all integrated applications.' },
    { q: 'Where is the preview landscape available?', options: ['In every data center', 'In data centers EU10 and EU30', 'Only on premise'], answer: 1,
      why: 'Preview Landscape is available for data centers EU10 and EU30; elsewhere the booster shows an error.' },
    { q: 'You delete the Joule formation. What happens to the Joule subscription?', options: ['It is deleted too', 'It is not deleted', 'It moves to another subaccount'], answer: 1,
      why: 'The Joule subscription is not deleted upon the deletion of the formation. Delete the formation before you unsubscribe from Joule.' },
    { q: 'Which role lets a business user use the Joule web client?', options: ['end_user', 'extensibility_developer', 'Global account administrator'], answer: 0,
      why: 'An end user is typically a business user who uses the Joule web client to access information through natural language.' },
  ], { href: CMP });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#js-flow'));
  }
  return { flow, player };
}
