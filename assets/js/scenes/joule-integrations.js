// Scene: integrating Joule with an SAP solution, from the SAP Help Portal (Integrating Joule with
// SAP Solutions: Integrating Your SAP Solution, and the integration pages for SAP S/4HANA Cloud
// Public Edition, SAP S/4HANA Cloud Private Edition and SAP SuccessFactors). The token walks the
// integration steps in the order SAP lists them, to the place each step is done.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const G = 'https://help.sap.com/docs/joule/integrating-joule-with-sap/';
const OV = `${G}integrating-your-sap-solution`;
const PUB = `${G}integration-with-sap-s-4hana-cloud-public-edition`;
const PCE = `${G}integration-with-sap-s-4hana-cloud-private-edition`;
const SF = `${G}integration-with-sap-successfactors`;

const NAME = { pub: 'SAP S/4HANA Cloud Public Edition', pce: 'SAP S/4HANA Cloud Private Edition', sf: 'SAP SuccessFactors' };
const HREF = { pub: PUB, pce: PCE, sf: SF };

// [step as SAP lists it, where it is done (station)]
const STEPS = {
  pub: [
    ['Expose the SAP Fiori Launchpad Content to SAP BTP', 'content'],
    ['Configure Trust to the Identity Authentication Tenant', 'sec'],
    ['Configure User Attributes for Joule from the Identity Directory', 'auth'],
    ['Register the SAP S/4HANA Cloud Public Edition System', 'sys'],
    ['Create SAP Build Work Zone Application and Instance', 'wz'],
    ['Run the Joule Booster', 'boost'],
    ['Configure Identity Provisioning Service', 'prov'],
    ['Configure Trusted Domain in SAP BTP', 'sec'],
    ['Configure Trusted Domains in Identity Authentication', 'auth'],
    ['Maintain Custom Content Security Policy', 'prod'],
    ['Enable the Joule Icon on SAP Fiori Launchpad', 'access'],
    ['Set Up Document Grounding', 'ground'],
  ],
  pce: [
    ['Configure Trust to the Identity Authentication Tenant', 'sec'],
    ['Configure Trusted Domain in SAP BTP', 'sec'],
    ['Configure User Attributes for Joule from the Identity Directory', 'auth'],
    ['Configure Trusted Domains in Identity Authentication', 'auth'],
    ['Set Up SAP S/4HANA Cloud Private Edition as a Content Provider', 'content'],
    ['Expose SAP Fiori Launchpad Content to SAP BTP', 'content'],
    ['SAP Build Work Zone and SAP Start', 'wz'],
    ['Run the Joule Booster', 'boost'],
    ['Configure Destinations', 'dest'],
    ['Configure Identity Provisioning Service', 'prov'],
    ['Configure and Activate Joule Plug-In in a Target Mapping', 'prod'],
  ],
  sf: [
    ['Register an SAP SuccessFactors System in a Global Account in SAP BTP', 'sys'],
    ['Run the Joule Booster', 'boost'],
    ['Integrating SAP SuccessFactors Work Zone with SAP SuccessFactors Using Unified Customer Landscape', 'wz'],
    ['Configure Identity Provisioning Service', 'prov'],
    ['Setting Up Joule in SAP SuccessFactors Mobile', 'prod'],
    ['Grant Permission to Users', 'access'],
  ],
};

const listing = (k) => `# Integration with ${NAME[k]}
# SAP Help Portal, Integrating Joule with SAP Solutions

${STEPS[k].map(([s], i) => `${String(i + 1).padStart(2)}. ${s}`).join('\n')}`;

const ALL_ST = ['content', 'prod', 'access', 'sec', 'sys', 'wz', 'boost', 'dest', 'ground', 'auth', 'prov'];

const ACTORS = [
  { id: 'user', kind: 'user', title: 'You', sub: 'administrator', outCaption: 'Integrates', inCaption: 'Joule in the product', grow: 1, min: 180,
    info: { what: 'The administrator who provisions and configures Joule before users can access it.',
      like: 'The person who connects a new appliance to every room that needs it.',
      capire: 'As an administrator, you must provision and configure Joule before your users can access it.', href: SF } },
  { id: 'sol', kind: 'service', title: 'Your SAP solution', sub: 'the product', grow: 2.4,
    info: { what: 'The SAP product Joule is integrated with. Some steps are done in the product itself.',
      like: 'The room the appliance goes into.',
      capire: 'These steps comprise the Joule-specific and product-specific prerequisites and depend on your initial system setup.', href: PUB },
    stations: [
      { id: 'content', title: 'Launchpad content', code: 'content provider', does: 'Exposes apps to SAP BTP',
        info: { what: 'The product exposes its SAP Fiori launchpad content to SAP BTP, so SAP Build Work Zone can consume it for navigation.',
          like: 'Handing over the floor plan.',
          capire: 'The content needs to be exposed by the SAP product (source system) and consumed by SAP Build Work Zone (target system).', href: `${G}prerequisites` } },
      { id: 'prod', title: 'Product settings', code: 'CSP, plug-in, mobile', does: 'Product-specific setup',
        info: { what: 'Product-specific steps: a custom content security policy in S/4HANA Cloud Public Edition, the Joule plug-in in a target mapping in Private Edition, Joule in SAP SuccessFactors Mobile.',
          like: 'Fitting the socket in each room.',
          capire: 'This section describes the steps to enable the Joule Communication Scenario on your SAP S/4HANA Cloud Private Edition instance and integrate Joule Web Client plugin in your SAP Fiori Launchpad, allowing your users to interact with Joule.', href: PCE } },
      { id: 'access', title: 'Joule for users', code: 'icon, permissions', does: 'Users can open Joule',
        info: { what: 'The last product step: the Joule icon on the SAP Fiori launchpad, or permissions for users in SAP SuccessFactors.',
          like: 'Switching the light on and handing out keys.',
          capire: 'Enable the Joule Icon on SAP Fiori Launchpad. Grant Permission to Users.', href: OV } },
    ] },
  { id: 'btp', kind: 'service', title: 'SAP BTP', sub: 'global account, subaccount', grow: 3,
    info: { what: 'Your SAP BTP global account and the Joule subaccount, where trust, systems, SAP Build Work Zone and the booster live.',
      like: 'The building\'s control room.',
      capire: 'You must first set up the technical environment, such as the SAP BTP with the entitlements for Joule and SAP Build Work Zone, standard edition (foundation/standard plan).', href: PUB },
    stations: [
      { id: 'sec', title: 'Trust and domains', code: 'Security', does: 'Trust, trusted domain',
        info: { what: 'Trust to the Identity Authentication tenant, and the trusted domain in SAP BTP.',
          like: 'Which ID cards and which addresses the building accepts.',
          capire: 'For single-sign on to work, the domain of the Identity Authentication tenant must be same as the corresponding SAP system trust setup.', href: `${G}configure-trust-to-identity-authentication-tenant` } },
      { id: 'sys', title: 'System Landscape', code: 'register system', does: 'Makes the product visible',
        info: { what: 'Registering the product as a system. The booster shows only SAP solutions that are registered as systems.',
          like: 'Putting the room on the building map.',
          capire: 'The SAP Solutions which are registered as Systems are visible in the Booster for selection.', href: `${G}run-booster` } },
      { id: 'wz', title: 'SAP Build Work Zone', code: 'navigation', does: 'Navigation for Joule',
        info: { what: 'Joule uses the navigation service of SAP Build Work Zone to resolve intent-based navigation targets. It can interact with one Work Zone instance.',
          like: 'The building directory.',
          capire: 'Joule uses the navigation service component of SAP Build Work Zone, standard edition to resolve intent based navigation targets and configure additional content providers.', href: `${G}prerequisites` } },
      { id: 'boost', title: 'Joule booster', code: 'Setting Up Joule', does: 'Provisions, creates formation',
        info: { what: 'The booster provisions Joule and creates the Joule formation. For S/4HANA Cloud Public Edition it also enables the communication scenario SAP_COM_0882 in the background.',
          like: 'The installation wizard.',
          capire: 'You run the Joule booster that - among other settings - enables the Joule Integration communication scenario SAP_COM_0882 in the background.', href: PUB } },
      { id: 'dest', title: 'Destinations', code: 'Connectivity', does: 'Connections to the product',
        info: { what: 'For S/4HANA Cloud Private Edition you configure destinations. With a single system you can map its custom name to the destination S4HANA_PCE_SSO in the Joule Admin Center.',
          like: 'The phone numbers of the rooms.',
          capire: 'For System Type sap.s4pce select Custom Destination, then the destination S4HANA_PCE_SSO.', href: PCE } },
      { id: 'ground', title: 'Document grounding', code: 'informational', does: 'Your documents for search',
        info: { what: 'The last step for S/4HANA Cloud Public Edition. With it, conversational search can use documents uploaded to the Joule service.',
          like: 'Stocking the library with your own handbooks.',
          capire: 'An informational capability (Conversational search) helps you retrieve necessary information from the SAP Help Portal or documents uploaded to the Joule service if you\'ve Set Up Document Grounding.', href: 'https://help.sap.com/docs/joule/capabilities-guide/about-this-document' } },
    ] },
  { id: 'ias', kind: 'service', title: 'Cloud Identity', sub: 'one tenant for all', grow: 1.6,
    info: { what: 'SAP Cloud Identity Services. Joule and every integrated product use the same tenant.',
      like: 'The one ID card office.',
      capire: 'Joule uses the Identity Authentication for user login and Identity Provisioning service to handle provisioning of identities and their authorizations to various business applications.', href: `${G}prerequisites` },
    stations: [
      { id: 'auth', title: 'Identity Authentication', code: 'attributes, domains', does: 'Login for Joule',
        info: { what: 'User attributes for Joule, and trusted domains in Identity Authentication.',
          like: 'What the ID card shows, and where it is valid.',
          capire: 'Make sure that the following SAML assertion attributes are present: email, Email_verified, family_name, given_name, groups, user_uuid.', href: `${G}configure-user-attributes-from-identity-directory` } },
      { id: 'prov', title: 'Identity Provisioning', code: 'IPS', does: 'Identities and authorizations',
        info: { what: 'Identity Provisioning handles provisioning of identities and their authorizations to the business applications, such as SAP SuccessFactors, the Identity Authentication tenant and SAP Build Work Zone.',
          like: 'Sending each room the list of who may come in.',
          capire: 'Joule uses the Identity Authentication for user login and Identity Provisioning service to handle provisioning of identities and their authorizations to various business applications (SAP SuccessFactors, Identity Authentication Service Tenant, SAP Build Work Zone).', href: `${G}prerequisites` } },
    ] },
  { id: 'db', kind: 'db', title: 'Integration steps', sub: 'in SAP\'s order', grow: 1.8, min: 290, inCaption: 'Step', outCaption: 'Done',
    info: { what: 'The integration steps for the chosen product, in the order the SAP Help Portal lists them.',
      like: 'The installation checklist.',
      capire: 'You are guided through the integration steps with instructions.', href: OV },
    table: { name: 'steps', key: 'n', columns: ['n', 'step'], rows: [],
      info: { what: 'One row per step.', like: 'A checklist.' } } },
];

const rowsFor = (k) => STEPS[k].map(([s], i) => ({ n: i + 1, step: s }));
const wrap = (s) => {
  const out = []; let line = '';
  s.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > 24 && line) { out.push(line); line = w; } else line = `${line} ${w}`.trim(); });
  if (line) out.push(line);
  return out.slice(0, 4);
};

function simulate(o) {
  if (o.managed && o.product !== 'sf') throw new LabError(`The ${NAME[o.product]} integration page lists customer-managed steps. For SAP-managed provisioning, SAP handles the technical setup; pick SAP SuccessFactors to see both approaches.`);
  const k = o.product;
  const rows = rowsFor(k);
  const steps = [];
  if (o.managed) {
    steps.push({ at: 'user', token: { title: 'SAP-managed', meta: NAME.sf, pill: 'request', lines: ['SAP handles the', 'technical setup', 'and integrations'] }, dim: ALL_ST, tables: { db: { rows, struck: rows.map((r) => r.n) } }, file: 'list', code: [],
      cap: 'SAP-managed provisioning: an onboarding experience where SAP handles the technical setup and integrations.', simple: 'SAP wires it up for you.' });
    steps.push({ at: 'user:back', route: 'direct', token: { title: 'Joule', meta: 'SAP-managed', pill: 'Joule', lines: ['no customer-managed', 'steps for you'] }, dim: ALL_ST, tables: { db: { rows, struck: rows.map((r) => r.n) } }, file: 'list', code: [],
      cap: 'The customer-managed steps in the checklist are not yours to do. SAP-managed provisioning is also required for Joule Work.', simple: 'The checklist is crossed out: SAP does it.' });
    return { steps, outcome: 'SAP-managed: SAP handles the setup', tone: 'ok' };
  }
  steps.push({ at: 'user', token: { title: 'integrate', meta: NAME[k], pill: 'start', lines: [`${STEPS[k].length} steps,`, 'in SAP\'s order'] }, tables: { db: { rows } }, file: 'list', code: [`# Integration with`],
    cap: `You integrate Joule with ${NAME[k]}. SAP lists ${STEPS[k].length} steps, after the customer-managed provisioning prerequisites.`, simple: 'You start the checklist.' });
  const notes = {};
  STEPS[k].forEach(([s, st], i) => {
    notes[st] = `Step ${STEPS[k].map((x, j) => (j <= i && x[1] === st ? j + 1 : null)).filter(Boolean).join(', ')}`;
    const extra = {
      'Run the Joule Booster': k === 'pub' ? 'It also enables the communication scenario SAP_COM_0882 in the background.' : k === 'sf' ? 'Afterwards, the destinations LPS_SFSF_rt, LPS_SFSF_dt and SFSF_SSO are managed on the backend and do not appear under Connectivity, Destinations.' : 'SAP S/4HANA PCE is selected in the Select Capabilities step.',
      'Configure Destinations': 'With a single system, you can map its custom name to the destination S4HANA_PCE_SSO in the Joule Admin Center.',
      'Set Up Document Grounding': 'Conversational search can then use documents uploaded to the Joule service.',
    }[s];
    steps.push({ at: st, route: 'direct', token: { title: `step ${i + 1}`, meta: `of ${STEPS[k].length}`, pill: `step ${i + 1}`, lines: wrap(s) }, notes: { ...notes },
      dim: ALL_ST.filter((x) => !STEPS[k].some((y) => y[1] === x)), active: [st],
      tables: { db: { rows, hi: [i + 1], fresh: [] } }, file: 'list', code: [`${String(i + 1).padStart(2)}. `],
      cap: `Step ${i + 1}: ${s}.${extra ? ` ${extra}` : ''}`, simple: `Step ${i + 1} of ${STEPS[k].length}.` });
  });
  steps.push({ at: 'db', token: { title: 'checklist', meta: NAME[k], pill: 'done', lines: [`all ${STEPS[k].length} steps`, 'in order'] }, notes: { ...notes }, dim: ALL_ST.filter((x) => !STEPS[k].some((y) => y[1] === x)), tables: { db: { rows, hi: rows.map((r) => r.n) } }, file: 'list', code: [],
    cap: 'Every step is done, in the order SAP lists them.', simple: 'The checklist is complete.' });
  steps.push({ at: 'user:back', token: { title: 'Joule', meta: NAME[k], pill: 'Joule', lines: k === 'sf' ? ['users with permission', 'can use Joule'] : ['the Joule icon on', 'SAP Fiori launchpad'] }, notes: { ...notes }, dim: ALL_ST.filter((x) => !STEPS[k].some((y) => y[1] === x)), tables: { db: { rows } }, file: 'list', code: [],
    cap: `Joule is integrated with ${NAME[k]}.`, simple: 'People can use Joule in their product.' });
  return { steps, outcome: `${STEPS[k].length} steps: ${NAME[k]}`, tone: 'ok' };
}

const DEF = { product: 'pub', managed: false };
const SC = { pub: DEF, pce: { ...DEF, product: 'pce' }, sf: { ...DEF, product: 'sf' } };
const PRESETS = [
  { label: 'S/4HANA Cloud Public Edition', values: {}, expect: '12 steps: SAP S/4HANA Cloud Public Edition', note: 'The booster also enables SAP_COM_0882.' },
  { label: 'S/4HANA Cloud Private Edition', values: SC.pce, expect: '11 steps: SAP S/4HANA Cloud Private Edition', note: 'Ends with the Joule plug-in in a target mapping.' },
  { label: 'SuccessFactors, customer-managed', values: SC.sf, expect: '6 steps: SAP SuccessFactors', note: 'Ends with permissions for users.' },
  { label: 'SuccessFactors, SAP-managed', values: { ...SC.sf, managed: true }, expect: 'SAP-managed: SAP handles the setup', note: 'SAP handles the technical setup and integrations.' },
];

export function mountJouleIntegrations(stage) {
  const choices = stage.querySelector('#ji-choices');
  const flow = new Flow(stage.querySelector('#ji-flow'), { actors: ACTORS, label: 'Integration steps for Joule, by where each is done' });
  const code = codePanel(stage.querySelector('#ji-code'), [
    { id: 'list', label: 'Integration steps', lang: 'yaml', code: listing('pub') },
  ], { label: 'The integration steps, as the SAP Help Portal lists them' });
  const S = Object.fromEntries(Object.entries(SC).map(([k, v]) => [k, simulate(v).steps]));
  let steps = S.pub;
  flow.reserve(Object.values(S).flat());
  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file || 'list', st.code || []);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }
  const caps = () => steps.map((s) => ({ caption: s.cap, simple: s.simple }));
  const player = new Player(stage, { steps: caps(), render, hold: 2400, name: 'Joule integration steps' });
  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sc]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    steps = S[b.dataset.sc];
    code.setCode('list', listing(b.dataset.sc));
    flow.state = null;
    player.setSteps(caps());
    if (!reducedMotion()) player.play();
  });

  mountLab(stage, {
    summary: 'Pick the SAP solution and the approach',
    intro: 'Choose the product and how Joule is provisioned. The flow walks the steps SAP lists, to the place where each is done.',
    simulated: 'This is a simulation in your browser that follows the SAP Help Portal. It does not touch any system.',
    fields: [
      { id: 'product', label: 'SAP solution', type: 'select', options: [['pub', NAME.pub], ['pce', NAME.pce], ['sf', NAME.sf]] },
      { id: 'managed', label: 'SAP-managed provisioning', type: 'toggle', hint: 'SAP handles the technical setup and integrations.' },
    ],
    defaults: DEF,
    presets: PRESETS,
    challenges: [
      { id: 'ji-sf', title: 'Let SAP do it',
        task: 'For SAP SuccessFactors, choose the approach where you do none of the technical steps yourself.',
        start: { product: 'sf' }, outcome: 'SAP-managed: SAP handles the setup',
        hint: 'There are two provisioning approaches.', solution: { managed: true },
        done: 'SAP-managed provisioning: an onboarding experience where SAP handles the technical setup and integrations.' },
    ],
    run: (v) => simulate(v),
    onRun(r, v) {
      choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      code.setCode('list', listing(v.product));
      steps = r.steps;
      flow.reserve([...Object.values(S).flat(), ...r.steps]);
      flow.state = null;
      player.setSteps(caps());
      if (!reducedMotion()) player.play();
    },
    onReset() { choices.querySelector('[data-sc="pub"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'Which communication scenario does the booster enable in the background for SAP S/4HANA Cloud Public Edition?', options: ['SAP_COM_0882', 'SAP_COM_0008', 'None'], answer: 0,
      why: 'You run the Joule booster that, among other settings, enables the Joule Integration communication scenario SAP_COM_0882 in the background.' },
    { q: 'Does conversational search need SAP Build Work Zone?', options: ['Yes, always', 'No', 'Only in SAP SuccessFactors'], answer: 1,
      why: 'The Joule conversational search capability does not require integration with SAP Build Work Zone, standard edition.' },
    { q: 'After the booster, where are the SuccessFactors destinations LPS_SFSF_rt, LPS_SFSF_dt and SFSF_SSO?', options: ['Under Connectivity, Destinations', 'Managed on the backend, not under Connectivity, Destinations', 'In SAP Build Work Zone'], answer: 1,
      why: 'After the booster, these destinations are managed on the backend and do not appear under Connectivity, Destinations.' },
    { q: 'Which integration needs SAP Build Work Zone, according to SAP\'s table?', options: ['SAP Concur Solutions', 'SAP SuccessFactors', 'SAP Digital Manufacturing'], answer: 1,
      why: 'SAP\'s table marks SAP SuccessFactors with Yes; SAP Concur Solutions and SAP Digital Manufacturing with No.' },
  ], { href: OV });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); } }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ji-flow'));
  }
  return { flow, player };
}
