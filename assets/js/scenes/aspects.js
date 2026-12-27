// Scene: named aspects applied to Books in the cds compiler, as includes (shortcut syntax)
// or as a sequence of extend directives. Both produce the same effective entity, which
// compiles to one database table.
// From capire guides/domain (Aspects) and cds/cdl (Aspects, Named Aspects, Shortcut Syntax);
// aspect definitions from cds/common.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ASPECTS = {
  cuid: { src: '@sap/cds/common', els: [{ n: 'ID', t: 'UUID', key: true, full: 'key ID : UUID;' }] },
  managed: {
    src: '@sap/cds/common',
    els: [
      { n: 'createdAt', t: 'Timestamp', full: 'createdAt  : Timestamp @cds.on.insert : $now;' },
      { n: 'createdBy', t: 'User', full: 'createdBy  : User      @cds.on.insert : $user;' },
      { n: 'modifiedAt', t: 'Timestamp', full: 'modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;' },
      { n: 'modifiedBy', t: 'User', full: 'modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;' },
    ],
  },
  NamedAspect: { src: 'db/schema.cds', els: [{ n: 'someAdditionalField', t: 'String', full: 'someAdditionalField : String;' }] },
};
const ORDER = ['cuid', 'managed', 'NamedAspect'];
const OWN = [{ n: 'title', t: 'String', full: 'title : String;' }];

const COMMON = `aspect cuid {
  key ID : UUID; //> automatically filled in
}

aspect managed {
  createdAt  : Timestamp @cds.on.insert : $now;
  createdBy  : User      @cds.on.insert : $user;
  modifiedAt : Timestamp @cds.on.insert : $now  @cds.on.update : $now;
  modifiedBy : User      @cds.on.insert : $user @cds.on.update : $user;
}`;


// SQL types for SQLite, per capire's type mapping (cds/types, guides/databases/cdl-to-ddl);
// User is declared in @sap/cds/common as String(255).
const SQL = { UUID: 'NVARCHAR(36)', Timestamp: 'TIMESTAMP_TEXT', User: 'NVARCHAR(255)', String: 'NVARCHAR(255)' };

const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your model', sub: 'db/schema.cds', outCaption: 'CDL source', inCaption: '', grow: 1.1, min: 200 },
  { id: 'srv', kind: 'service', title: 'cds compiler', sub: 'cds compile', grow: 2.2, stations: [
    { id: 'merge', title: 'apply', code: 'aspects to Books' },
    { id: 'sql', title: 'to sql', code: 'Books to a table' },
  ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.9, min: 290, inCaption: 'DDL in', outCaption: '',
    table: { name: 'Books', key: 'column', columns: ['column', 'type', 'from'], rows: [] } },
];

const zw = (s) => s.replace(/([a-z])([A-Z])/g, '$1\u200b$2');

export function mountAspects(stage) {
  const synBtns = [...stage.querySelectorAll('#ap-syntax button')];
  const boxes = [...stage.querySelectorAll('input[name="ap-aspect"]')];
  const flow = new Flow(stage.querySelector('#ap-flow'), { actors: ACTORS, label: 'Named aspects applied to Books in the cds compiler, ending as one database table' });
  let o, S, code, player;

  const read = () => ({
    syntax: synBtns.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.syntax,
    picked: ORDER.filter((a) => boxes.find((b) => b.value === a).checked),
  });
  const effective = () => [...o.picked.flatMap((a) => ASPECTS[a].els.map((e) => ({ ...e, from: a }))), ...OWN.map((e) => ({ ...e, from: null }))];

  function schema() {
    const common = o.picked.filter((a) => a !== 'NamedAspect');
    const lines = [];
    if (common.length) lines.push(`using { ${common.join(', ')} } from '@sap/cds/common';`, '');
    lines.push('aspect NamedAspect { someAdditionalField : String }', '');
    if (o.syntax === 'include') {
      lines.push(`entity Books${o.picked.length ? ' : ' + o.picked.join(', ') : ''} {`, '  title : String;', '}');
    } else {
      lines.push('entity Books {}');
      o.picked.forEach((a) => lines.push(`extend Books with ${a};`));
      lines.push('extend Books with {', '  title : String;', '}');
    }
    return lines.join('\n');
  }
  function effectiveCode() {
    return ['// the effective entity, as consumers see it', 'entity Books {', ...effective().map((e) => `  ${e.full}`), '}'].join('\n');
  }
  function files() {
    return [
      { id: 'schema', label: 'db/schema.cds', lang: 'cds', code: schema() },
      { id: 'common', label: '@sap/cds/common', lang: 'cds', code: COMMON, caption: 'Excerpt of the model shipped with @sap/cds 10.2.' },
      { id: 'eff', label: 'effective', lang: 'cds', code: effectiveCode(), caption: 'Written out by hand to show the merged result; the compiler keeps it as a model, not as a file.' },
    ];
  }

  function buildSteps() {
    const inc = o.syntax === 'include';
    const empty = { db: { rows: [], empty: 'No table yet' } };
    const srcLines = schema().split('\n').filter((l) => l && !l.startsWith('using') && !l.startsWith('aspect'));
    const srcTok = { title: 'db/schema.cds', meta: inc ? 'includes' : 'extends', pill: 'schema.cds', lines: srcLines };
    const g = { app: { ...srcTok, title: 'Sent' } };
    const elLine = (e) => `${e.key ? 'key ' : ''}${e.n} : ${e.t}`;
    const books = (els, fresh = []) => ({ title: 'Books', meta: `${els.length} element${els.length === 1 ? '' : 's'}`, pill: 'Books', lines: els.length ? els.map(elLine) : ['{ }'], em: els.map((e, k) => (fresh.includes(e.n) ? k : -1)).filter((k) => k >= 0) });
    const steps = [];
    steps.push({ at: 'app', token: srcTok, tables: empty, file: 'schema', code: ['aspect NamedAspect'],
      cap: '<code>aspect NamedAspect</code> declares a definition that is only meant to be used in extensions, not as a type for elements. <code>cuid</code> and <code>managed</code> are aspects from <code>@sap/cds/common</code>.' });
    steps.push({ at: 'merge', token: books([]), ghosts: g, notes: { merge: 'Starts with Books' }, tables: empty, file: 'schema', code: ['entity Books'],
      cap: inc
        ? `<code>entity Books : ${o.picked.join(', ') || '…'}</code> is syntactical sugar, equivalent to a sequence of <code>extend</code> directives. Switch the syntax above to compare.`
        : '<code>define entity Books {}</code> starts with no elements. Each <code>extend</code> adds to it, in order.' });
    let landed = [];
    o.picked.forEach((a) => {
      const els = ASPECTS[a].els.map((e) => ({ ...e, from: a }));
      landed = [...landed, ...els];
      steps.push({ at: 'merge', token: books(landed, els.map((e) => e.n)), ghosts: g, notes: { merge: `Applies ${a}` }, tables: empty,
        file: a === 'NamedAspect' || !inc ? 'schema' : 'common', code: inc ? (a === 'NamedAspect' ? ['entity Books'] : [`aspect ${a}`]) : [`extend Books with ${a}`],
        cap: `${inc ? `Including <code>${a}</code>` : `<code>extend Books with ${a}</code>`} adds all the aspect's fields to the entity: ${els.map((e) => `<code>${e.n}</code>`).join(', ')}.` });
    });
    const own = OWN.map((e) => ({ ...e, from: null }));
    landed = [...landed, ...own];
    steps.push({ at: 'merge', token: books(landed, own.map((e) => e.n)), ghosts: g, notes: { merge: 'Adds its own' }, tables: empty, file: 'schema', code: inc ? ['title : String'] : ['extend Books with {', 'title : String'],
      cap: inc ? 'Then the elements declared in the entity\'s own braces: <code>title</code>.' : '<code>extend Books with { title : String; }</code> adds the entity\'s own element last.' });
    const n = landed.length;
    steps.push({ at: 'merge', token: books(landed), ghosts: g, notes: { merge: 'One effective Books' }, tables: empty, file: 'eff', code: [],
      cap: `The separation into aspects is fully transparent to consumers: they see one <code>Books</code> with ${n} element${n === 1 ? '' : 's'}, the same for both syntaxes.` });
    const ddl = ['CREATE TABLE Books (', ...landed.map((e) => `  ${e.n} ${SQL[e.t]},`), `  PRIMARY KEY(${landed.some((e) => e.key) ? 'ID' : '…'})`, ');'];
    const g2 = { ...g, merge: { title: 'Books', lines: [`${n} elements`] } };
    steps.push({ at: 'sql', token: { title: 'SQL DDL', meta: 'one table', pill: 'DDL', lines: ddl }, ghosts: g2, notes: { sql: 'CREATE TABLE' }, tables: empty, file: 'eff', code: [],
      cap: 'Compiled to SQL, the effective entity becomes one table. Nothing in it says which aspect an element came from.' });
    const rows = landed.map((e) => ({ column: zw(e.n), type: SQL[e.t], from: e.from || 'own' }));
    steps.push({ at: 'db', token: { title: 'SQL DDL', meta: 'runs', pill: 'CREATE TABLE', lines: ['CREATE TABLE Books (…)'] }, ghosts: { ...g2, sql: { title: 'SQL DDL', lines: ['CREATE TABLE Books'] } }, active: ['sql'],
      tables: { db: { rows, fresh: rows.map((r) => r.column) } }, file: 'eff', code: [],
      cap: `Table <code>Books</code> has ${n} column${n === 1 ? '' : 's'}. The <code>from</code> column here is only a label for you: the database sees one flat table.` });
    return steps;
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = S[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function setup(autoplay, keep = 0) {
    o = read();
    S = buildSteps();
    flow.state = null;
    flow.reserve(S);
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#ap-code'), f, { label: 'Model and effective entity' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = S.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2300, name: 'Aspects' });
    else player.setSteps(caps);
    if (keep) player.go(Math.min(keep, S.length - 1));
    else if (autoplay && !reducedMotion()) player.play();
  }

  synBtns.forEach((b) => b.addEventListener('click', () => {
    synBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    // keep the learner's place when only the syntax changes
    setup(false, player ? player.index : 0);
  }));
  boxes.forEach((b) => b.addEventListener('change', () => setup(true)));
  setup(false);

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ap-flow'));
  }
}
