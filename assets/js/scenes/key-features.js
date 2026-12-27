// Scene for the Key Features page (capire, get-started/features, headed "Introduction to CAP").
// Fast Inner Loops: the same app binds to mocked platform services in the development profile
// and to the real ones in the production profile, through default configuration presets.
// The table rows are capire's Fast Inner Loops table; the package.json is capire's Calesi
// sample from Core Concepts, which shows how such profile presets are written.

import { mountFlowStage, CLOUD } from './in-a-nutshell.js';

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
  prod: { db: 'SAP HANA, PostgreSQL', auth: 'SAP Identity Services', gw: 'SAP App Router', msg: 'SAP Cloud Application Event Hub, Kafka, Redis, ...' },
};
const NAMES = { db: 'Database', auth: 'Authentication', gw: 'App Gateway', msg: 'Messaging' };
const ORDER = ['db', 'auth', 'gw', 'msg'];
// short lines for the narrow station cards: words grouped up to 11 characters
const wrap = (txt) => txt.split(' ').reduce((ls, w) => {
  const last = ls[ls.length - 1];
  if (last !== undefined && (last + ' ' + w).length <= 11) ls[ls.length - 1] = `${last} ${w}`; else ls.push(w);
  return ls;
}, []);

const actors = (k) => [
  { id: 'app', kind: 'app', title: 'Your app', sub: k === 'dev' ? 'cds watch' : 'deployed', outCaption: 'Starts', inCaption: 'Runs with', grow: 0.95, min: 190 },
  { id: 'cfg', kind: 'service', title: 'Configuration presets', sub: k === 'dev' ? 'development profile' : 'production profile', grow: 2.9, stations: [
    { id: 'db', title: 'db' },
    { id: 'auth', title: 'auth' },
    { id: 'gw', title: 'gateway' },
    { id: 'msg', title: 'messaging' },
  ] },
  { id: 'plat', kind: 'db', title: k === 'dev' ? 'Your machine' : 'Cloud platform', sub: k === 'dev' ? 'mocked variants' : 'real services', grow: 1.6, min: 260, inCaption: 'Binds to', outCaption: 'Ready',
    table: { name: 'Platform services', key: 'service', columns: ['service', 'used'], rows: [] } },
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

export function mountFeatures(stage) {
  return mountFlowStage(stage, {
    flow: '#kf-flow', choices: '#kf-choices', code: '#kf-code', codeLabel: 'Commands and a profile preset',
    files: [
      { id: 'term', label: 'terminal', lang: 'text', code: TERM },
      { id: 'preset', label: 'package.json', lang: 'js', code: PRESET, caption: "capire's Calesi example of a preset per profile, from Core Concepts." },
    ],
    actors, actorKey: (k) => k, steps, keys: ['dev', 'prod'], start: 'dev',
    skins: (k) => ({ plat: { icon: k === 'dev' ? LAPTOP : CLOUD, cls: 'gs-box' } }),
    label: 'One app binding to platform services in the development or the production profile', name: 'Profiles flow',
  });
}
