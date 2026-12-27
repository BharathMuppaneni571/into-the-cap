// Scene for the Key Features page (capire, get-started/features, headed "Introduction to CAP").
// Fast Inner Loops: the same app binds to mocked platform services in the development profile
// and to the real ones in the production profile, through default configuration presets.
// The table rows are capire's Fast Inner Loops table; the package.json is capire's Calesi
// sample from Core Concepts, which shows how such profile presets are written.

import { mountFlowStage, CLOUD } from './in-a-nutshell.js';
import { LabError } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const LAPTOP = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="7" width="20" height="14" rx="2"/><path d="M3 25h26"/></svg>';

const TERM = `cds init
cds watch

cds add hana,redis,mta,helm,mtx,multitenancy,extensibility...`;

const PRESET = `{ cds: { requires: { 'audit-log': {
  "[development]": { impl: ".../audit-log-mock.js" },
  "[production]": { impl: ".../the-real-audit-log-srv.js" },
} } } }`;

const TABLE = {
  dev: { db: 'SQLite, H2 in-memory', auth: 'Mocked Auth', gw: 'None', msg: 'File-based Queues' },
  prod: { db: 'SAP HANA, PostgreSQL', auth: 'SAP Identity Services', gw: 'SAP App Router', msg: 'SAP Cloud Appl. Event Hub, Kafka, Redis, ...' },
};
const NAMES = { db: 'Database', auth: 'Authentication', gw: 'App Gateway', msg: 'Messaging' };
const ORDER = ['db', 'auth', 'gw', 'msg'];
// short lines for the narrow station cards: words grouped up to 11 characters
const wrap = (txt) => txt.split(' ').reduce((ls, w) => {
  const last = ls[ls.length - 1];
  if (last !== undefined && (last + ' ' + w).length <= 11) ls[ls.length - 1] = `${last} ${w}`; else ls.push(w);
  return ls;
}, []);

const KF = 'https://cap.cloud.sap/docs/get-started/features';
const ENV = 'https://cap.cloud.sap/docs/node.js/cds-env#profiles';
const MOCKS = 'CAP provides mocked variants for several platform services out of the box, which are used automatically through default configuration presets in development profile, …';
const st = (id, what, like) => ({ what: `${what} Development: <code>${TABLE.dev[id]}</code>. Production: <code>${TABLE.prod[id]}</code>.`, like, href: `${KF}#fast-inner-loops` });
const INFO = {
  app: { what: 'Your CAP app: the same models and the same code, whether it runs on your laptop or in the cloud.',
    like: 'The same toy car, whether it runs on batteries at home or plugged in at the track.', capire: 'Following the principle of convention over configuration, CAP uses built-in configuration presets and defaults for different profiles.', href: `${KF}#jumpstarting-projects` },
  cfg: { what: 'Built-in configuration with one entry per profile, written as <code>"[development]"</code> and <code>"[production]"</code>. The active profile decides which entry is used.',
    like: 'A lunch box with two labelled compartments, "school day" and "trip day". You open the one for today.', capire: 'Wrap entries into <code>[&lt;profile-name&gt;]:{ ... }</code> to provide settings for different environments.',
    code: PRESET, href: ENV },
  db: st('db', 'Where the data is kept.', 'A notebook at home, or the school library.'),
  auth: st('auth', 'Who the user is and what they may do.', 'A pretend name badge for practice, or a real ID card at the door.'),
  gw: st('gw', 'The front door that routes users to the app in the cloud.', 'At home you walk straight in; at a big building you go through reception.'),
  msg: st('msg', 'How services pass event messages to each other.', 'Passing notes on your own desk, or sending them by post.'),
  plat: { what: 'What the app actually binds to: mocked variants on your machine in development, the real platform services in production.',
    like: 'Practice equipment at home, the real thing at the game.', capire: MOCKS, href: `${KF}#fast-inner-loops` },
  'plat:table': { what: 'One row per platform service from capire\'s Fast Inner Loops table, with the variant the active profile uses.',
    like: 'A checklist that is filled in as each item is packed.', href: `${KF}#fast-inner-loops` },
};
const withInfo = (st0) => (INFO[st0.id] ? { ...st0, info: INFO[st0.id] } : st0);

const actors = (k) => [
  { id: 'app', kind: 'app', title: 'Your app', sub: k === 'dev' ? 'cds watch' : 'deployed', outCaption: 'Starts', inCaption: 'Runs with', grow: 0.95, min: 190, info: INFO.app },
  { id: 'cfg', kind: 'service', title: 'Configuration presets', sub: k === 'dev' ? 'development profile' : 'production profile', grow: 2.9, info: INFO.cfg, stations: [
    { id: 'db', title: 'db', does: 'Picks the database for this profile' },
    { id: 'auth', title: 'auth', does: 'Picks how users are authenticated' },
    { id: 'gw', title: 'gateway', does: 'Picks the app gateway, if any' },
    { id: 'msg', title: 'messaging', does: 'Picks the messaging service' },
  ].map(withInfo) },
  { id: 'plat', kind: 'db', title: k === 'dev' ? 'Your machine' : 'Cloud platform', sub: k === 'dev' ? 'mocked variants' : 'real services', grow: 1.6, min: 260, inCaption: 'Binds to', outCaption: 'Ready', info: INFO.plat,
    table: { name: 'Platform services', key: 'service', columns: ['service', 'used'], rows: [], info: INFO['plat:table'] } },
];

function steps(k) {
  const dev = k === 'dev';
  const t = TABLE[k];
  const S = [];
  const rows = (n) => ORDER.slice(0, n).map((id) => ({ service: NAMES[id], used: t[id] }));
  const T = (n, x = {}) => ({ plat: { rows: rows(n), empty: 'Nothing bound yet', ...x } });
  const app = dev
    ? { title: 'cds watch', meta: 'development', pill: 'cds watch', lines: ['same models', 'same code', 'on your laptop'] }
    : { title: 'start', meta: 'production', pill: 'start', lines: ['same models', 'same code', 'deployed to the cloud'] };
  S.push({ at: 'app', token: app, tables: T(0), file: dev ? 'term' : 'preset', code: dev ? ['cds watch'] : ['"[production]"'],
    cap: dev ? 'You run the app locally with <code>cds watch</code>. "Starting a project is a matter of seconds", with no prior cloud onboarding or connection.'
      : 'The very same app runs in production, without having to touch your models or code.' });
  const g = { app: { ...app, title: 'Started' } };
  ORDER.forEach((id, i) => {
    S.push({ at: id, token: { title: { db: 'db', auth: 'auth', gw: 'gateway', msg: 'messaging' }[id], meta: dev ? 'mock' : 'real', pill: NAMES[id], lines: wrap(t[id]) }, ghosts: g, tables: T(i), file: 'preset', code: [dev ? '"[development]"' : '"[production]"'],
      cap: i === 0
        ? (dev ? 'CAP provides mocked variants for several platform services out of the box. In the development profile they\'re used automatically, through default configuration presets.'
          : 'In the production profile, the presets pick the real services instead.')
        : `${NAMES[id]}: ${dev ? 'the development column of capire\'s table' : 'the production column of capire\'s table'} gives <code>${t[id]}</code>.` });
  });
  S.push({ at: 'plat', token: { title: 'bound', meta: '4 services', pill: 'bound', lines: ORDER.map((id) => `${NAMES[id]}: ${t[id]}`) }, ghosts: g, active: [], tables: T(4, { fresh: ORDER.map((id) => NAMES[id]) }), file: 'preset', code: [dev ? '"[development]"' : '"[production]"'],
    cap: dev ? 'Everything runs locally, in "airplane mode", which keeps the inner loop fast.' : 'Everything is bound to the real platform services.' });
  S.push({ at: 'app:back', token: { title: 'ready', meta: dev ? 'development' : 'production', pill: 'ready', lines: dev ? ['localhost:4004', 'mocks only'] : ['real services', 'no code changed'] }, ghosts: { ...g, plat: { title: 'Bound', lines: [`${ORDER.length} platform services`] } }, tables: T(4), file: dev ? 'term' : 'preset', code: dev ? ['cds add'] : [],
    cap: dev ? 'Grow as you go: add things like SAP HANA, Redis or multitenancy with <code>cds add</code> only when you need them. Switch to the production profile to compare.'
      : 'CAP applications are agnostic by design: the same models and code, bound to different services per profile. Switch back to development to compare.' });
  return S;
}

const SIMPLE = {
  dev: [
    'You start the app on your own computer. No cloud account is needed.',
    'For the database, the app uses a small built-in one that lives in memory.',
    'For logins, it uses pretend users, good enough for testing.',
    'There is no front door gateway on your computer, and none is needed.',
    'Messages between services go through simple files.',
    'Everything works offline, like on a plane, so trying things out is quick.',
    'Add real services later, only when you need them.',
  ],
  prod: [
    'The very same app now runs in the cloud. Nothing in the code changes.',
    'For the database, it uses a real one: SAP HANA or PostgreSQL.',
    'For logins, it uses real SAP Identity Services.',
    'Users come in through the SAP App Router.',
    'Messages go through real messaging services.',
    'Everything is connected to the real cloud services.',
    'Same code, different services: the profile picked them.',
  ],
};

/* ----- lab: pick how the profile is set ----- */
const SRC = [['production', '--production'], ['profile', '--profile'], ['node', 'NODE_ENV'], ['cdsenv', 'CDS_ENV']];
function command(v) {
  const env = [v.node && `NODE_ENV=${v.node.trim()}`, v.cdsenv && `CDS_ENV=${v.cdsenv.trim()}`].filter(Boolean).join(' ');
  return `${env ? `${env} ` : ''}cds run${v.production ? ' --production' : ''}${v.profile.trim() ? ` --profile ${v.profile.trim()}` : ''}`;
}
function simulate(v) {
  const set = SRC.filter(([id]) => (id === 'production' ? v.production : String(v[id] ?? '').trim()));
  if (set.length > 1) throw new LabError(`capire lists --production, --profile, NODE_ENV and CDS_ENV in order, but doesn't say how several of them combine. Set only one, not ${set.map((x) => x[1]).join(' and ')}.`);
  let name = 'development', from = 'nothing set';
  if (set.length) {
    const [id, label] = set[0];
    name = id === 'production' ? 'production' : String(v[id]).trim();
    if (!/^[A-Za-z][\w-]*$/.test(name)) throw new LabError('Use one profile name: letters, digits, - and _, like production or my-custom-profile. Lists of profiles aren\'t modelled here.');
    from = label;
  }
  const prod = name === 'production';
  const profiles = prod ? ['production'] : name === 'development' ? ['development'] : [name, 'development'];
  const k = prod ? 'prod' : 'dev';
  const t = TABLE[k];
  const cmd = command(v);
  const rows = (n) => ORDER.slice(0, n).map((id) => ({ service: NAMES[id], used: t[id] }));
  const T = (n, x = {}) => ({ plat: { rows: rows(n), empty: 'Nothing bound yet', ...x } });
  const tag = `"[${prod ? 'production' : 'development'}]"`;
  const S = [];
  const app = { title: 'start', meta: from, pill: 'cds run', lines: [cmd.length > 30 ? cmd.replace(' cds run', '\ncds run').split('\n') : [cmd]].flat() };
  S.push({ at: 'app', token: app, tables: T(0), file: 'term', code: [],
    cap: `The app starts with <code>${cmd}</code>. ${set.length ? `The profile comes from <code>${from}</code>: <code>${name}</code>.` : 'No profile is set.'}${!prod ? ` It isn't <code>production</code>, so the <code>development</code> profile is enabled automatically${name !== 'development' ? ` too. Entries you write for <code>[${name}]</code> in your own configuration aren't modelled here` : ''}.` : ''}`,
    simple: prod ? 'The app starts in production mode.' : name === 'development' ? 'The app starts. Nothing says "production", so it runs in development mode.' : `The app starts with the profile "${name}". It isn't production, so development mode is switched on too.` });
  const g = { app: { ...app, title: 'Started' } };
  ORDER.forEach((id, i) => {
    S.push({ at: id, token: { title: { db: 'db', auth: 'auth', gw: 'gateway', msg: 'messaging' }[id], meta: prod ? 'real' : 'mock', pill: NAMES[id], lines: wrap(t[id]) }, ghosts: g, tables: T(i), file: 'preset', code: [tag],
      cap: `${NAMES[id]}: the ${tag} preset applies, so the app uses <code>${t[id]}</code>.`,
      simple: `${NAMES[id]}: ${prod ? 'the real one' : 'the practice version'}, ${t[id]}.` });
  });
  S.push({ at: 'plat', token: { title: 'bound', meta: '4 services', pill: 'bound', lines: ORDER.map((id) => `${NAMES[id]}: ${t[id]}`) }, ghosts: g, active: [], tables: T(4, { fresh: ORDER.map((id) => NAMES[id]) }), file: 'preset', code: [tag],
    cap: prod ? 'Everything is bound to the real platform services.' : 'Everything runs locally with the mocked variants.', simple: prod ? 'Everything uses the real cloud services.' : 'Everything uses practice versions on your computer.' });
  S.push({ at: 'app:back', token: { title: 'ready', meta: profiles.join(', '), pill: 'ready', lines: [`profiles: ${profiles.join(', ')}`, prod ? 'real services' : 'mocks'] }, ghosts: { ...g, plat: { title: 'Bound', lines: ['4 platform services'] } }, tables: T(4), file: 'term', code: [],
    cap: `The active profile${profiles.length > 1 ? 's are' : ' is'} <code>${profiles.join('</code>, <code>')}</code>. The models and code didn't change, only the configuration that was picked.`, simple: 'Same app, same code. Only the chosen settings differ.' });
  return { steps: S, outcome: `Profile ${profiles.join(' + ')}: ${prod ? 'real services' : 'mocked variants'}`, term: `${cmd}\n\n# active profile${profiles.length > 1 ? 's' : ''}: ${profiles.join(', ')}` };
}

const DEFAULTS = { production: false, profile: '', node: '', cdsenv: '' };
const PRESETS = [
  { label: 'Nothing set', values: {}, expect: 'Profile development: mocked variants', note: 'If the profile isn\'t <code>production</code>, <code>development</code> is enabled automatically.' },
  { label: '--production', values: { production: true }, expect: 'Profile production: real services', note: 'The first source capire lists.' },
  { label: 'NODE_ENV=production', values: { node: 'production' }, expect: 'Profile production: real services', note: 'NODE_ENV is one of the four sources.' },
  { label: 'A custom profile', values: { profile: 'my-custom-profile' }, expect: 'Profile my-custom-profile + development: mocked variants', note: 'Not <code>production</code>, so <code>development</code> is enabled as well.' },
  { label: 'CDS_ENV=test', values: { cdsenv: 'test' }, expect: 'Profile test + development: mocked variants', note: 'Any name other than production still gets the development presets.' },
  { label: '--profile production', values: { profile: 'production' }, expect: 'Profile production: real services', note: 'Naming the production profile explicitly works the same as <code>--production</code>.' },
];

export function mountFeatures(stage) {
  const ctl = mountFlowStage(stage, {
    flow: '#kf-flow', choices: '#kf-choices', code: '#kf-code', codeLabel: 'Commands and a profile preset',
    files: [
      { id: 'term', label: 'terminal', lang: 'text', code: TERM },
      { id: 'preset', label: 'package.json', lang: 'js', code: PRESET, caption: "capire's Calesi example of a preset per profile, from Core Concepts." },
    ],
    actors, actorKey: (k) => k, steps, keys: ['dev', 'prod'], start: 'dev', simple: SIMPLE,
    skins: (k) => ({ plat: { icon: k === 'dev' ? LAPTOP : CLOUD, cls: 'gs-box' } }),
    label: 'One app binding to platform services in the development or the production profile', name: 'Profiles flow',
    lab: {
      summary: 'Set the profile yourself and see which services are used',
      intro: 'capire\'s configuration guide lists four ways to set the profile. Set one of them, run it, and see which column of the table the app binds to.',
      fields: [
        { id: 'production', label: 'Start with <code>--production</code>', type: 'toggle' },
        { id: 'profile', label: '<code>--profile</code>', type: 'text', hint: 'For example my-custom-profile' },
        { id: 'node', label: '<code>NODE_ENV</code>', type: 'text', hint: 'For example production' },
        { id: 'cdsenv', label: '<code>CDS_ENV</code>', type: 'text', hint: 'For example test' },
      ],
      defaults: DEFAULTS, presets: PRESETS, run: simulate,
      challenges: [
        { id: 'kf-node-env', title: 'Real services without --production',
          task: 'Start the app so that it binds to the real platform services, but leave the <code>--production</code> switch off.',
          start: {}, outcome: 'Profile production: real services',
          check: (v) => (v.production ? 'The --production switch is still on. Use another of the four sources.' : true),
          hint: 'capire lists four sources for the profile. Two of them are environment variables.',
          solution: { node: 'production' },
          done: 'capire determines the profile from <code>--production</code>, <code>--profile</code>, <code>NODE_ENV</code> or <code>CDS_ENV</code>. <code>NODE_ENV=production</code> sets the production profile, so the production presets apply.' },
        { id: 'kf-custom', title: 'A custom profile that still gets mocks',
          task: 'Start the app with your own profile name, set through <code>CDS_ENV</code>, and check which profiles end up active.',
          start: {},
          check: (v, r) => (!String(v.cdsenv).trim() ? 'Set the profile through CDS_ENV.' : String(v.cdsenv).trim() === 'production' ? 'That is the production profile. Pick a name of your own.' : /\+ development/.test(r.outcome) ? true : 'Not yet.'),
          hint: 'Any name other than production works, for example my-custom-profile.',
          solution: { cdsenv: 'my-custom-profile' },
          done: 'capire: "If the profile is not set to production, the development profile is automatically enabled." So your own profile and <code>development</code> are both active, and the mocked variants are used.' },
        { id: 'kf-profile-prod', title: 'Production through --profile',
          task: 'Bind to the real services using only the <code>--profile</code> option.',
          start: { cdsenv: 'test' }, outcome: 'Profile production: real services',
          check: (v) => (String(v.profile).trim() === 'production' && !v.production && !String(v.node).trim() && !String(v.cdsenv).trim() ? true : 'Use only --profile, and clear the other sources.'),
          hint: 'Clear CDS_ENV first: the lab takes one source at a time.',
          solution: { cdsenv: '', profile: 'production' },
          done: 'The profile named <code>production</code> works the same however it is set: the <code>"[production]"</code> presets apply.' },
      ],
      labKey: (v) => (simulate(v).outcome.includes('production:') ? 'prod' : 'dev'),
      onLab: (r, v, code) => code.setCode('term', r.term),
      onReset: (code) => code.setCode('term', TERM),
    },
  });
  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You run the app with no profile set. Which database does it use?', options: ['SAP HANA', 'SQLite in-memory'], answer: 1,
      why: 'If the profile isn\'t set to <code>production</code>, the <code>development</code> profile is enabled, and its presets use the mocked variants, like SQLite in-memory.' },
    { q: 'What changes in your models or code when you move from development to production?', options: ['The database calls', 'Nothing', 'The service definitions'], answer: 1,
      why: 'CAP is agnostic by design: the presets per profile pick the services, without having to touch your models or code.' },
    { q: 'You start with <code>--profile my-custom-profile</code>. Is <code>development</code> active too?', options: ['Yes', 'No'], answer: 0,
      why: 'capire: "If the profile is not set to production, the development profile is automatically enabled."' },
    { q: 'How is a setting written for one profile only?', options: ['"[production]": { … }', 'production.json', 'An if statement in your code'], answer: 0,
      why: 'Wrap entries into <code>[&lt;profile-name&gt;]:{ ... }</code>, as in capire\'s <code>"[development]"</code> and <code>"[production]"</code> presets.' },
  ], { href: KF });
  return ctl;
}
