// Scene: a CQL path expression unfolds into joins (or semi joins), segment by segment.
// Queries and their plain SQL counterparts are copied from capire (cds/cql, Path Expressions).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sq = (v) => String(v).replace(/'/g, "''");

const MODEL = `entity Books {
  key ID : Integer;
  title  : String;
  genre  : String;
  stock  : Integer;
  author : Association to Authors;
}
entity Authors {
  key ID  : Integer;
  name    : String;
  address : Association to Addresses;
  books   : Association to many Books on books.author = $self;
}
entity Addresses {
  key ID : Integer;
  street : String;
  town   : Association to Towns;
}
entity Towns {
  key ID  : Integer;
  name    : String;
  country : String;
}`;

// t: token text; s: segment id used by steps
const Q = {
  select: {
    label: 'In select',
    value: null,
    tokens: () => [['SELECT title, '], ['author', 'a'], ['.'], ['name', 'n'], [' from '], ['Books', 'f'], [';']],
    out: { id: 'sql', label: 'plain.sql', code: () => `-- plain SQL
SELECT Books.title, author.name from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID;` },
    steps: () => [
      { seg: ['f'], lines: [2], add: [{ e: 'Books', alias: 'Books', note: 'from' }], caption: 'The query reads from <code>Books</code>. All column references get qualified, so <code>title</code> becomes <code>Books.title</code>.' },
      { seg: ['a'], lines: [3], add: [{ e: 'Authors', alias: 'author', via: 'author', on: 'author.ID = Books.author_ID', join: 'LEFT JOIN' }], caption: '<code>author</code> is an association. The prefix resolves to a table alias from a corresponding <code>LEFT OUTER JOIN</code>.' },
      { seg: ['n'], lines: [2], cols: [[1, 'author.name']], caption: '<code>name</code> is a leaf element of the target and is read from the alias as <code>author.name</code>.' },
    ],
  },
  deep: {
    label: 'Several hops',
    value: null,
    tokens: () => [['SELECT *, '], ['author', 'a'], ['.'], ['address', 'b'], ['.'], ['town', 'c'], ['.'], ['name', 'n'], [' from '], ['Books', 'f'], [';']],
    out: { id: 'sql', label: 'plain.sql', code: () => `-- plain SQL
SELECT Books.*, author_address_town.name from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID
LEFT JOIN Addresses author_address ON author_address.ID = author.address_ID
LEFT JOIN Towns author_address_town ON author_address_town.ID = author_address.town_ID;` },
    steps: () => [
      { seg: ['f'], lines: [2], add: [{ e: 'Books', alias: 'Books', note: 'from' }], caption: 'The query reads from <code>Books</code>; <code>*</code> becomes <code>Books.*</code>.' },
      { seg: ['a'], lines: [3], add: [{ e: 'Authors', alias: 'author', via: 'author', on: 'author.ID = Books.author_ID', join: 'LEFT JOIN' }], caption: 'First prefix, first join: <code>author</code> gets the alias <code>author</code>.' },
      { seg: ['b'], lines: [4], add: [{ e: 'Addresses', alias: 'author_address', via: 'address', on: 'author_address.ID = author.address_ID', join: 'LEFT JOIN' }], caption: 'CQL extends the standard behavior to paths with multiple prefixes: <code>address</code> joins as <code>author_address</code>.' },
      { seg: ['c'], lines: [5], add: [{ e: 'Towns', alias: 'author_address_town', via: 'town', on: 'author_address_town.ID = author_address.town_ID', join: 'LEFT JOIN' }], caption: '<code>town</code> joins as <code>author_address_town</code>, one alias per prefix.' },
      { seg: ['n'], lines: [2], cols: [[3, 'author_address_town.name']], caption: 'The leaf <code>name</code> is read from the last alias. There\'s no risk of ambiguous or conflicting column names.' },
    ],
  },
  where: {
    label: 'In where',
    value: { label: 'Author name', def: 'Emily Brontë' },
    tokens: (v) => [['SELECT from '], ['Books', 'f'], [' where '], ['author', 'a'], ['.'], ['name', 'n'], [`='${sq(v)}'`, 'n']],
    out: { id: 'sql', label: 'plain.sql', code: (v) => `-- plain SQL
SELECT Books.* from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID
WHERE author.name='${sq(v)}'` },
    steps: (v) => [
      { seg: ['f'], lines: [2], add: [{ e: 'Books', alias: 'Books', note: 'from' }], caption: 'Path expressions work in <code>where</code> clauses too. The query reads from <code>Books</code>.' },
      { seg: ['a'], lines: [3], add: [{ e: 'Authors', alias: 'author', via: 'author', on: 'author.ID = Books.author_ID', join: 'LEFT JOIN' }], caption: '<code>author</code> in the condition adds the same <code>LEFT JOIN</code> as in a select clause.' },
      { seg: ['n'], lines: [4], cols: [[1, `where name='${esc(sq(v))}'`]], caption: `The condition is applied to the joined alias: <code>author.name='${esc(sq(v))}'</code>. The same is valid for <code>group by</code>, <code>having</code>, and <code>order by</code>.` },
    ],
  },
  infix: {
    label: 'Infix filter',
    value: { label: 'Genre in the filter', def: 'Mystery' },
    tokens: (v) => [['SELECT '], ['books', 'a'], [`[genre='${sq(v)}']`, 'g'], ['.'], ['title', 'n'], [' from '], ['Authors', 'f'], [" WHERE name='Agatha Christie'", 'w']],
    out: { id: 'sql', label: 'plain.sql', code: (v) => `SELECT books.title from Authors
LEFT JOIN Books books ON ( books.author_ID = Authors.ID )
  AND ( books.genre = '${sq(v)}' )  //--> from Infix Filter
WHERE Authors.name='Agatha Christie';` },
    steps: (v) => [
      { seg: ['f', 'w'], lines: [1, 4], add: [{ e: 'Authors', alias: 'Authors', note: 'from' }], caption: 'The query reads from <code>Authors</code>, qualified as <code>Authors.name</code> in the where clause.' },
      { seg: ['a'], lines: [2], add: [{ e: 'Books', alias: 'books', via: 'books', on: 'books.author_ID = Authors.ID', join: 'LEFT JOIN' }], caption: 'The association <code>books</code> unfolds to a join, as before.' },
      { seg: ['g'], lines: [3], filter: [1, `AND books.genre = '${esc(sq(v))}'`], caption: `The infix filter <code>[genre='${esc(sq(v))}']</code> narrows the resulting join: it is added to the join's <code>ON</code> condition.` },
      { seg: ['n'], lines: [1], cols: [[1, 'books.title']], caption: '<code>title</code> is read from the narrowed join as <code>books.title</code>.' },
    ],
  },
  from: {
    label: 'In from',
    value: { label: 'Author name', def: 'Emily Brontë' },
    tokens: (v) => [['SELECT from '], ['Authors', 'f'], [`[name='${sq(v)}']`, 'g'], ['.'], ['books', 'a'], [';']],
    out: { id: 'sql', label: 'plain.sql', code: (v) => `-- plain SQL
SELECT * from Books WHERE EXISTS (
  SELECT 1 from Authors WHERE Authors.ID = Books.author_ID
    AND Authors.name='${sq(v)}'
);` },
    steps: (v) => [
      { seg: ['f'], lines: [3], add: [{ e: 'Authors', alias: 'Authors', note: 'parent' }], caption: 'Path expressions in <code>from</code> clauses fetch only those entries from a target entity which are associated to a parent entity. Here the parent is <code>Authors</code>.' },
      { seg: ['g'], lines: [4], filter: [0, `AND Authors.name='${esc(sq(v))}'`], caption: `The infix filter restricts the parents to <code>name='${esc(sq(v))}'</code>.` },
      { seg: ['a'], lines: [2], add: [{ e: 'Books', alias: 'Books', via: 'books', on: 'Authors.ID = Books.author_ID', join: 'EXISTS', target: true }], caption: 'The query returns entries of the target, <code>Books</code>. The path unfolds to a <em>semi join</em>: <code>WHERE EXISTS (SELECT 1 from Authors …)</code>.' },
    ],
  },
  exists: {
    label: 'Exists',
    value: { label: 'Stock in the filter', def: '11', num: true },
    tokens: (v) => [['SELECT FROM '], ['Authors', 'f'], [' {name} WHERE EXISTS '], ['books', 'a'], [`[stock = ${v}]`, 'g']],
    out: { id: 'sql', label: 'plain.sql', code: (v) => `-- plain SQL
SELECT name FROM Authors
WHERE EXISTS (
        SELECT 1 FROM Books
        WHERE Books.author_id = Authors.id
            AND   Books.stock = ${v}
    )` },
    steps: (v) => [
      { seg: ['f'], lines: [2], add: [{ e: 'Authors', alias: 'Authors', note: 'from' }], caption: 'Use a filtered path expression to test if any element of the associated collection matches the given filter. The query reads from <code>Authors</code>.' },
      { seg: ['a'], lines: [3, 4, 5], add: [{ e: 'Books', alias: 'Books', via: 'books', on: 'Books.author_id = Authors.id', join: 'EXISTS' }], caption: '<code>EXISTS books</code> unfolds to an <code>EXISTS</code> subquery over <code>Books</code>, correlated with the author.' },
      { seg: ['g'], lines: [6], filter: [1, `AND Books.stock = ${esc(v)}`], caption: `The filter <code>[stock = ${esc(v)}]</code> becomes part of the subquery's condition.` },
    ],
  },
  inline: {
    label: 'Nested inline',
    value: null,
    tokens: () => [['SELECT from '], ['Authors', 'f'], [' {\n   '], ['name', 'n0'], [', '], ['address', 'a'], ['.{ '], ['street', 'n1'], [', '], ['town', 'b'], ['.{ '], ['name', 'n2'], [', '], ['country', 'n3'], [' }}\n};']],
    out: { id: 'sql', label: 'equivalent.cql', lang: 'cds', code: () => `SELECT from Authors {
  name,
  address.street,
  address.town.name,
  address.town.country
};` },
    steps: () => [
      { seg: ['f', 'n0'], lines: [1, 2], add: [{ e: 'Authors', alias: 'Authors', note: 'from' }], cols: [[0, 'name']], caption: 'Put a <code>.</code> before the opening brace to inline the target elements. <code>name</code> is a plain column of <code>Authors</code>.' },
      { seg: ['a', 'n1'], lines: [3], add: [{ e: 'Addresses', via: 'address' }], cols: [[1, 'address.street']], caption: '<code>address.{ street }</code> is equivalent to the path <code>address.street</code>.' },
      { seg: ['b', 'n2'], lines: [4], add: [{ e: 'Towns', via: 'town' }], cols: [[2, 'address.town.name']], caption: 'Nested once more, <code>town.{ name }</code> becomes <code>address.town.name</code>.' },
      { seg: ['n3'], lines: [5], cols: [[2, 'address.town.country']], caption: '…and <code>country</code> becomes <code>address.town.country</code>. Each path then unfolds to joins as shown in the other queries.' },
    ],
  },
};

export function mountCql(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const seg = stage.querySelector('#cql-q');
  const valWrap = stage.querySelector('#cql-val-field');
  const valLabel = stage.querySelector('#cql-val-l');
  const valInput = stage.querySelector('#cql-val');
  const valHint = stage.querySelector('#cql-val-hint');
  let code, player, steps, q, v;

  function tokensHtml() {
    return q.tokens(v).map(([t, s]) => s ? `<span class="tok" data-s="${s}">${esc(t)}</span>` : esc(t)).join('');
  }

  function build() {
    visual.querySelector('.cql-body').innerHTML = `
      <div class="cql-query" aria-label="CQL query"><span class="cql-query-h">CQL</span><code>${tokensHtml()}</code></div>
      <ol class="cql-walk" aria-label="How the path unfolds"></ol>`;
  }

  function state(i) {
    const nodes = [];
    for (let j = 0; j <= i; j++) {
      const st = steps[j];
      (st.add || []).forEach((n) => nodes.push({ ...n, cols: [], filters: [] }));
      (st.cols || []).forEach(([k, t]) => nodes[k] && nodes[k].cols.push({ t, j }));
      if (st.filter) nodes[st.filter[0]].filters.push({ t: st.filter[1], j });
    }
    return nodes;
  }

  function draw(i, active = true) {
    const st = steps[i];
    const nodes = state(i);
    const added = active ? (st.add || []).length : 0;
    const walk = visual.querySelector('.cql-walk');
    walk.innerHTML = nodes.map((n, k) => {
      const isNew = k >= nodes.length - added;
      const head = n.via
        ? `<span class="cql-via">${n.join ? `<b>${n.join}</b> ` : ''}via <code>${n.via}</code></span>`
        : `<span class="cql-via">${n.note}</span>`;
      return `<li class="cql-node${isNew ? ' is-active' : ''}${n.target ? ' is-target' : ''}" data-k="${k}">
        ${head}
        <div class="cql-card">
          <div class="cql-ent"><code>${n.e}</code>${n.alias ? `<span class="cql-alias">as <code>${n.alias}</code></span>` : ''}</div>
          ${n.on ? `<div class="cql-on"><span>ON</span> <code>${esc(n.on)}</code></div>` : ''}
          ${n.filters.map((f) => `<div class="cql-on cql-filter${active && f.j === i ? ' is-active' : ''}"><code>${f.t}</code></div>`).join('')}
          ${n.cols.length ? `<div class="cql-cols">${n.cols.map((c) => `<span class="chip${active && c.j === i ? ' is-active' : ''}">${c.t}</span>`).join('')}</div>` : ''}
        </div>
      </li>`;
    }).join('');
    visual.querySelectorAll('.tok').forEach((t) => t.classList.toggle('is-active', active && st.seg.includes(t.dataset.s)));
    const doneSegs = new Set(); steps.slice(0, i + 1).forEach((s) => s.seg.forEach((x) => doneSegs.add(x)));
    visual.querySelectorAll('.tok').forEach((t) => t.classList.toggle('is-done', doneSegs.has(t.dataset.s)));
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    code.show('sql', st.lines);
    if (animate && direction === 1 && i > 0) {
      draw(i - 1, false);
      visual.querySelectorAll('.tok').forEach((t) => t.classList.toggle('is-active', st.seg.includes(t.dataset.s)));
      const from = visual.querySelector(`.tok[data-s="${st.seg[0]}"]`);
      let to;
      if (st.add) {
        const ghost = document.createElement('li');
        ghost.className = 'cql-node cql-ghost';
        ghost.innerHTML = '<div class="cql-card"></div>';
        visual.querySelector('.cql-walk').appendChild(ghost);
        to = ghost.querySelector('.cql-card');
      } else {
        const k = (st.cols || [])[0]?.[0] ?? st.filter?.[0] ?? 0;
        to = visual.querySelector(`.cql-walk li[data-k="${k}"] .cql-card`);
      }
      await travel(layer, from, to, esc(from?.textContent || ''), { duration: 680 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate) {
      visual.querySelectorAll('.cql-node.is-active').forEach((n) => appear(n, { from: 'translateY(-10px)' }));
      visual.querySelectorAll('.cql-cols .is-active, .cql-filter.is-active').forEach((n) => appear(n, { from: 'translateX(-8px)' }));
    }
  }

  function setup() {
    const id = seg.querySelector('[aria-pressed="true"]').dataset.q;
    q = Q[id];
    if (q.value) {
      valWrap.hidden = false;
      valLabel.textContent = q.value.label;
      if (valInput.dataset.for !== id) { valInput.value = q.value.def; valInput.dataset.for = id; }
      valInput.inputMode = q.value.num ? 'numeric' : 'text';
    } else valWrap.hidden = true;
    v = q.value ? valInput.value : '';
    steps = q.steps(v);
    build();
    const query = q.tokens(v).map(([t]) => t).join('');
    const files = [
      { id: 'sql', label: q.out.label, lang: q.out.lang || 'sql', code: q.out.code(v), caption: q.out.label === 'plain.sql' ? 'The plain SQL counterpart, as capire shows it.' : 'The equivalent query, as capire shows it.' },
      { id: 'cql', label: 'query.cql', lang: 'cds', code: query },
      { id: 'model', label: 'schema.cds', lang: 'cds', code: MODEL, caption: 'An assumed model with the associations that capire\'s examples navigate.' },
    ];
    if (code) stage.querySelector('#cql-code').innerHTML = '';
    code = codePanel(stage.querySelector('#cql-code'), files, { label: 'SQL, query and model' });
    if (!player) player = new Player(stage, { steps, render, name: 'Path expression', hold: 1700 });
    else player.setSteps(steps);
  }

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-q]');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    setup();
  });
  let timer;
  valInput.addEventListener('input', () => {
    const raw = valInput.value;
    let ok = raw.trim().length > 0 && raw.length <= 40;
    if (q.value?.num) ok = /^-?\d{1,6}$/.test(raw.trim());
    valInput.setAttribute('aria-invalid', String(!ok));
    valHint.textContent = ok ? '' : q.value?.num ? 'Enter a whole number.' : 'Enter up to 40 characters.';
    clearTimeout(timer);
    if (ok) timer = setTimeout(setup, 350);
  });
  setup();
}
