// Scene: a CQL query with a path expression travels from your code (cds.ql) to the
// database service, unfolds into plain SQL with joins (or a semi join), runs on two
// real tables, and the matching rows travel back.
// Queries and their plain SQL counterparts are capire's (cds/cql, Path Expressions).
// cds.ql tagged templates and `await q` are from capire (node.js/cds-ql).
// CQN shapes follow capire's CQN spec (cds/cqn: ref with { id, where } segments).

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';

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
  books   : Association to many Books on books.author = $self;
}`;

// sample data (not from capire)
const AUTHORS = [
  { ID: 101, name: 'Emily Brontë' },
  { ID: 107, name: 'Charlotte Brontë' },
  { ID: 150, name: 'Edgar Allen Poe' },
  { ID: 180, name: 'Agatha Christie' },
];
const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', genre: 'Drama', stock: 12, author_ID: 101 },
  { ID: 207, title: 'Jane Eyre', genre: 'Drama', stock: 11, author_ID: 107 },
  { ID: 251, title: 'The Raven', genre: 'Mystery', stock: 333, author_ID: 150 },
  { ID: 261, title: 'Death on the Nile', genre: 'Mystery', stock: 11, author_ID: 180 },
  { ID: 263, title: 'Absent in the Spring', genre: 'Romance', stock: 7, author_ID: 180 },
];
const authorOf = (b) => AUTHORS.find((a) => a.ID === b.author_ID);
const ids = (rows) => rows.map((r) => r.ID);
const bookLine = (b) => `${b.ID}  ${b.title}`;
const JOIN_A = ['LEFT JOIN', '  Authors author', '  ON author.ID =', '  Books.author_ID'];
const count = (n) => `${n} row${n === 1 ? '' : 's'}`;

/* ----- the five queries ----- */
const Q = {
  select: {
    keys: 'from, columns', path: 'author.name',
    value: null,
    cql: () => ['SELECT title, author.name from Books'],
    plain: () => `-- plain SQL
SELECT Books.title, author.name from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID;`,
    cqn: () => ({ lines: ['{ SELECT: {', "  from: {ref:['Books']},", '  columns: [', "   {ref:['title']},", "   {ref:['author','name']}", '  ]', '} }'], em: [4] }),
    cqnCap: 'The path <code>author.name</code> is a <code>ref</code> with two segments: the association <code>author</code>, then the element <code>name</code>.',
    tables: ['Books', 'Authors'],
    sql: () => [
      { lines: ['SELECT Books.title,', '  author.name', 'from Books'], em: [0, 2], plain: ['SELECT Books.title'],
        cap: 'The query reads from <code>Books</code>. All column references get qualified: <code>title</code> becomes <code>Books.title</code>.' },
      { lines: ['SELECT Books.title,', '  author.name', 'from Books', ...JOIN_A], em: [3, 4, 5, 6], plain: ['LEFT JOIN'],
        cap: '<code>author</code> is an association. The prefix resolves to a table alias from a corresponding <code>LEFT OUTER JOIN</code>, and <code>name</code> is read as <code>author.name</code>.' },
    ],
    run: () => ({
      hi: { first: ids(BOOKS), second: ids(AUTHORS) },
      head: 'title, author.name',
      out: BOOKS.map((b) => `${b.title}, ${authorOf(b).name}`),
      cap: 'The join pairs each row of <code>Books</code> with the row of <code>Authors</code> whose <code>ID</code> equals its <code>author_ID</code>. Every book has an author here, so all rows light up.',
    }),
  },
  where: {
    keys: 'from, where', path: 'author.name',
    value: { label: 'Author name', def: 'Emily Brontë' },
    cql: (v) => [`SELECT from Books where author.name='${sq(v)}'`],
    plain: (v) => `-- plain SQL
SELECT Books.* from Books
LEFT JOIN Authors author ON author.ID = Books.author_ID
WHERE author.name='${sq(v)}'`,
    cqn: (v) => ({ lines: ['{ SELECT: {', "  from: {ref:['Books']},", '  where: [', "    {ref:['author','name']},", "    '=',", `    {val:'${v}'}`, '  ]', '} }'], em: [3] }),
    cqnCap: 'Path expressions work in <code>where</code> clauses too: <code>author.name</code> is a <code>ref</code> with two segments, the typed name a <code>val</code>.',
    tables: ['Books', 'Authors'],
    sql: (v) => [
      { lines: ['SELECT Books.*', 'from Books'], em: [0, 1], plain: ['SELECT Books.*'],
        cap: 'The query reads from <code>Books</code>, qualified as <code>Books.*</code>.' },
      { lines: ['SELECT Books.*', 'from Books', ...JOIN_A], em: [2, 3, 4, 5], plain: ['LEFT JOIN'],
        cap: '<code>author</code> in the condition adds the same <code>LEFT JOIN</code> as in a select clause.' },
      { lines: ['SELECT Books.*', 'from Books', ...JOIN_A, 'WHERE author.name =', `  '${sq(v)}'`], em: [6, 7], plain: ['WHERE'],
        cap: `The condition is applied to the joined alias: <code>author.name='${esc(sq(v))}'</code>. The same is valid for <code>group by</code>, <code>having</code>, and <code>order by</code>.` },
    ],
    run: (v) => {
      const as = AUTHORS.filter((a) => a.name === v);
      const bs = BOOKS.filter((b) => authorOf(b).name === v);
      return {
        hi: { first: ids(bs), second: ids(as) },
        head: 'ID, title',
        out: bs.map(bookLine),
        cap: bs.length
          ? `Only books whose joined author row has <code>name = '${esc(v)}'</code> match: ${count(bs.length)}.`
          : `No row of <code>Authors</code> has <code>name = '${esc(v)}'</code>, so no book matches.`,
      };
    },
  },
  infix: {
    keys: 'from, columns, where', path: 'books[genre=…].title',
    value: { label: 'Genre in the filter', def: 'Mystery' },
    cql: (v) => [`SELECT books[genre='${sq(v)}'].title from Authors`, "WHERE name='Agatha Christie'"],
    plain: (v) => `SELECT books.title from Authors
LEFT JOIN Books books ON ( books.author_ID = Authors.ID )
  AND ( books.genre = '${sq(v)}' )  //--> from Infix Filter
WHERE Authors.name='Agatha Christie';`,
    cqn: (v) => ({ lines: ['{ SELECT: {', "  from: {ref:['Authors']},", '  columns: [{ref:[', "    {id:'books', where:[", "      {ref:['genre']}, '=',", `      {val:'${v}'}]},`, "    'title'", '  ]}],', '  where: [ … ]', '} }'], em: [3, 4, 5] }),
    cqnCap: 'The infix filter travels inside the path: the segment <code>books</code> becomes <code>{id, where}</code>.',
    tables: ['Authors', 'Books'],
    sql: (v) => {
      const sel = ['SELECT books.title', 'from Authors'];
      const wh = ['WHERE Authors.name =', "  'Agatha Christie'"];
      const join = ['LEFT JOIN', '  Books books', '  ON books.author_ID', '     = Authors.ID'];
      const filt = ['  AND books.genre =', `  '${sq(v)}'`];
      return [
        { lines: [...sel, ...wh], em: [1, 2, 3], plain: ['SELECT books.title', 'WHERE Authors.name'],
          cap: 'The query reads from <code>Authors</code>, qualified as <code>Authors.name</code> in the where clause.' },
        { lines: [...sel, ...join, ...wh], em: [2, 3, 4, 5], plain: ['LEFT JOIN'],
          cap: 'The association <code>books</code> unfolds to a <code>LEFT JOIN</code>.' },
        { lines: [...sel, ...join, ...filt, ...wh], em: [6, 7], plain: ['AND ( books.genre'],
          cap: `The infix filter <code>[genre='${esc(sq(v))}']</code> narrows the resulting join: it is added to the join's <code>ON</code> condition.` },
      ];
    },
    run: (v) => {
      const ac = AUTHORS.find((a) => a.name === 'Agatha Christie');
      const bs = BOOKS.filter((b) => b.author_ID === ac.ID && b.genre === v);
      return {
        hi: { first: [ac.ID], second: ids(bs) },
        head: 'books.title',
        out: bs.length ? bs.map((b) => b.title) : ['null'],
        cap: bs.length
          ? `The author row matches the where clause, and only books with <code>genre = '${esc(v)}'</code> pass the narrowed join.`
          : `No book of that author has <code>genre = '${esc(v)}'</code>. It's a <code>LEFT</code> join, so the author row still comes back, with <code>null</code> for the title.`,
      };
    },
  },
  from: {
    keys: 'from', path: 'Authors[name=…].books',
    value: { label: 'Author name', def: 'Emily Brontë' },
    cql: (v) => [`SELECT from Authors[name='${sq(v)}'].books`],
    plain: (v) => `-- plain SQL
SELECT * from Books WHERE EXISTS (
  SELECT 1 from Authors WHERE Authors.ID = Books.author_ID
    AND Authors.name='${sq(v)}'
);`,
    cqn: (v) => ({ lines: ['{ SELECT: {', '  from: {ref:[', "    {id:'Authors', where:[", "      {ref:['name']}, '=',", `      {val:'${v}'}]},`, "    'books'", '  ]}', '} }'], em: [2, 3, 4, 5] }),
    cqnCap: 'The path sits in <code>from</code>: first the parent <code>Authors</code> with its filter, then the association <code>books</code>.',
    tables: ['Books', 'Authors'],
    sql: (v) => {
      const head = ['SELECT * from Books'];
      const semi = ['WHERE EXISTS (', '  SELECT 1 from Authors', '  WHERE Authors.ID =', '    Books.author_ID'];
      return [
        { lines: head, em: [0], plain: ['SELECT * from Books'],
          cap: 'Path expressions in <code>from</code> clauses fetch only those entries from a target entity which are associated to a parent entity. The target here is <code>Books</code>.' },
        { lines: [...head, ...semi], em: [1, 2, 3, 4], plain: ['SELECT 1 from Authors'],
          cap: 'The path unfolds to a <em>semi join</em>: <code>WHERE EXISTS (SELECT 1 from Authors …)</code>, correlated with each book.' },
        { lines: [...head, ...semi, '    AND Authors.name =', `    '${sq(v)}'`, ')'], em: [5, 6], plain: ['AND Authors.name'],
          cap: `The infix filter restricts the parents to <code>name='${esc(sq(v))}'</code>.` },
      ];
    },
    run: (v) => {
      const as = AUTHORS.filter((a) => a.name === v);
      const bs = BOOKS.filter((b) => as.some((a) => a.ID === b.author_ID));
      return {
        hi: { first: ids(bs), second: ids(as) },
        head: 'ID, title',
        out: bs.map(bookLine),
        cap: bs.length
          ? `A book is kept if a matching author row exists. Only <code>Books</code> columns come back: ${count(bs.length)}.`
          : `No row of <code>Authors</code> has <code>name = '${esc(v)}'</code>, so no book is kept.`,
      };
    },
  },
  exists: {
    keys: 'from, columns, where', path: 'exists books[stock=…]',
    value: { label: 'Stock in the filter', def: '11', num: true },
    cql: (v) => [`SELECT FROM Authors {name} WHERE EXISTS books[stock = ${v}]`],
    plain: (v) => `-- plain SQL
SELECT name FROM Authors
WHERE EXISTS (
        SELECT 1 FROM Books
        WHERE Books.author_id = Authors.id
            AND   Books.stock = ${v}
    )`,
    cqn: (v) => ({ lines: ['{ SELECT: {', "  from: {ref:['Authors']},", "  columns: [{ref:['name']}],", "  where: ['exists', {ref:[", "    {id:'books', where:[", "      {ref:['stock']}, '=',", `      {val:${v}}]}`, '  ]}]', '} }'], em: [3, 4, 5, 6] }),
    cqnCap: 'The filtered path <code>books[stock = …]</code> follows <code>exists</code> in the where clause.',
    tables: ['Authors', 'Books'],
    sql: (v) => {
      const head = ['SELECT name', 'FROM Authors'];
      const sub = ['WHERE EXISTS (', '  SELECT 1 FROM Books', '  WHERE Books.author_id', '    = Authors.id'];
      return [
        { lines: head, em: [0, 1], plain: ['SELECT name FROM Authors'],
          cap: 'Use a filtered path expression to test if any element of the associated collection matches the given filter. The query reads <code>name</code> from <code>Authors</code>.' },
        { lines: [...head, ...sub], em: [2, 3, 4, 5], plain: ['WHERE EXISTS', 'SELECT 1 FROM Books', 'WHERE Books.author_id'],
          cap: '<code>EXISTS books</code> unfolds to an <code>EXISTS</code> subquery over <code>Books</code>, correlated with the author.' },
        { lines: [...head, ...sub, `    AND Books.stock = ${v}`, ')'], em: [6], plain: ['AND   Books.stock'],
          cap: `The filter <code>[stock = ${esc(v)}]</code> becomes part of the subquery's condition.` },
      ];
    },
    run: (v) => {
      const n = Number(v);
      const bs = BOOKS.filter((b) => b.stock === n);
      const as = AUTHORS.filter((a) => bs.some((b) => b.author_ID === a.ID));
      return {
        hi: { first: ids(as), second: ids(bs) },
        head: 'name',
        out: as.map((a) => a.name),
        cap: as.length
          ? `Books with <code>stock = ${esc(v)}</code> light up, and every author with at least one of them is kept: ${count(as.length)}.`
          : `No book has <code>stock = ${esc(v)}</code>, so no author passes the <code>EXISTS</code> test.`,
      };
    },
  },
};

/* ----- two tables in one database ----- */
const T_AUTHORS = { name: 'Authors', key: 'ID', columns: ['ID', 'name'], rows: AUTHORS };
const T_BOOKS = {
  select: ['ID', 'title', 'author_ID'], where: ['ID', 'title', 'author_ID'], from: ['ID', 'title', 'author_ID'],
  infix: ['ID', 'title', 'genre', 'author_ID'], exists: ['ID', 'title', 'stock', 'author_ID'],
};

// A Flow whose database holds a second table under the first one.
class JoinFlow extends Flow {
  build() {
    super.build();
    const a = this.actors.find((x) => x.kind === 'db');
    if (!a?.extra) return;
    const t = a.extra;
    const first = this.host.querySelector(`.fl-actor[data-actor="${a.id}"] .fl-table`);
    const d = document.createElement('div');
    d.className = 'fl-table';
    d.dataset.table = `${a.id}:${t.name}`;
    d.innerHTML = `<div class="fl-table-name"><code>${esc(t.name)}</code><span class="fl-table-count"></span></div>
      <table><thead><tr>${t.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
    first.after(d);
    this.extra = { id: `${a.id}:${t.name}`, table: t };
    this.layout();
  }

  set(state) {
    super.set(state);
    if (this.extra) this.renderTable(this.extra, state.tables?.[this.extra.id]);
  }
}

function actorsFor(id) {
  const books = { name: 'Books', key: 'ID', columns: T_BOOKS[id], rows: BOOKS };
  const [f] = Q[id].tables;
  return [
    { id: 'app', kind: 'app', title: 'Your code', sub: 'query.js', outCaption: 'Sends the query', inCaption: 'Gets the rows', grow: 1.1, min: 200 },
    { id: 'srv', kind: 'service', title: 'cds.db', sub: 'database service', grow: 2.45, stations: [
      { id: 'run', title: 'run', code: 'cds.db.run (q)' },
      { id: 'sql', title: 'unfold', code: 'paths to plain SQL' },
    ] },
    { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.65, min: 280, inCaption: 'SQL in', outCaption: 'Rows out',
      table: f === 'Books' ? books : T_AUTHORS, extra: f === 'Books' ? T_AUTHORS : books },
  ];
}

function codeFor(q, v) {
  const c = q.cql(v);
  const tpl = c.length === 1 ? `let q = cds.ql \`${c[0]}\`` : `let q = cds.ql \`\n  ${c.join('\n  ')}\``;
  return `${tpl}\nlet rows = await q`;
}

function buildSteps(id, v) {
  const q = Q[id];
  const second = q.tables[1];
  const k2 = `db:${second}`;
  const plainTables = () => ({ db: {}, [k2]: {} });
  const cqn = q.cqn(v);
  const sql = q.sql(v);
  const res = q.run(v);
  const qGhost = { title: 'q', meta: 'CQN', lines: cqn.lines, tree: true };
  const last = sql[sql.length - 1];
  const sqlGhost = { title: 'plain SQL', lines: last.lines };
  const n = id === 'infix' && res.out[0] === 'null' ? 1 : res.out.length;
  const rowsTok = (title, meta) => ({ title, meta, pill: n ? count(n) : 'no rows', lines: n ? [res.head, ...res.out] : ['[ ]'], em: [] });
  const S = [];
  S.push({ at: 'app', token: { title: 'CQL', meta: 'string', pill: 'CQL', lines: q.cql(v) }, tables: plainTables(), file: 'js', code: ['let q'],
    cap: 'Your code writes the query in CQL inside a <code>cds.ql</code> tagged template.' });
  S.push({ at: 'app', token: { title: 'q', meta: 'CQN object', pill: 'q', lines: cqn.lines, em: cqn.em, tree: true }, tables: plainTables(), file: 'js', code: ['let q'],
    cap: `<code>cds.ql</code> turns it into a CQN object, <code>q</code>. Nothing runs yet. ${q.cqnCap}` });
  S.push({ at: 'run', token: { title: 'q', meta: 'CQN', pill: 'await q', lines: ['{ SELECT: {', `  ${q.keys}`, '} }', ['path', q.path]], em: [3] }, ghosts: { app: qGhost }, notes: { run: 'Receives q' }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: 'Awaiting <code>q</code> passes it to <code>cds.db.run()</code>, the primary database service.' });
  sql.forEach((s) => {
    S.push({ at: 'sql', token: { title: 'plain SQL', meta: 'unfolding', pill: 'SQL', lines: s.lines, em: s.em }, ghosts: { app: qGhost }, notes: { sql: 'Unfolds the path' }, tables: plainTables(), file: 'sql', code: s.plain, cap: s.cap });
  });
  S.push({ at: 'db', token: { title: 'plain SQL', meta: 'executes', pill: 'SQL', lines: last.lines }, ghosts: { app: qGhost, sql: sqlGhost }, active: ['sql'],
    tables: { db: { hi: res.hi.first }, [k2]: { hi: res.hi.second } }, file: 'sql', code: [], cap: res.cap });
  S.push({ at: 'db:back', token: rowsTok('result', 'rows'), ghosts: { app: qGhost, sql: sqlGhost }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: n ? 'The result rows come back out of the database.' : 'An empty result comes back.' });
  S.push({ at: 'app:back', token: rowsTok('rows', 'array'), ghosts: { app: qGhost, sql: sqlGhost }, tables: plainTables(), file: 'js', code: ['await q'],
    cap: '<code>await q</code> resolves: <code>rows</code> holds the result as plain JavaScript objects. The tables are unchanged.' });
  return S;
}

export function mountCql(stage) {
  const choices = stage.querySelector('#cql-choices');
  const host = stage.querySelector('#cql-flow');
  const valWrap = stage.querySelector('#cql-val-field');
  const valLabel = stage.querySelector('#cql-val-l');
  const valInput = stage.querySelector('#cql-val');
  const valHint = stage.querySelector('#cql-val-hint');
  let id = 'select', v = '', flow, code, player, steps;

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show(st.file, st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function files() {
    const q = Q[id];
    return [
      { id: 'js', label: 'query.js', lang: 'js', code: codeFor(q, v) },
      { id: 'sql', label: 'plain.sql', lang: 'sql', code: q.plain(v), caption: 'The plain SQL counterpart, as capire shows it.' },
      { id: 'model', label: 'schema.cds', lang: 'cds', code: MODEL, caption: 'An assumed model with the associations that capire\'s examples navigate.' },
    ];
  }

  function setup({ rebuild, autoplay }) {
    const q = Q[id];
    if (rebuild) {
      if (q.value) {
        valWrap.hidden = false;
        valLabel.textContent = q.value.label;
        if (valInput.dataset.for !== id) { valInput.value = q.value.def; valInput.dataset.for = id; valInput.removeAttribute('aria-invalid'); valHint.textContent = ''; }
        valInput.inputMode = q.value.num ? 'numeric' : 'text';
      } else valWrap.hidden = true;
      if (flow) { flow.ro.disconnect(); host.innerHTML = ''; }
      flow = new JoinFlow(host, { actors: actorsFor(id), label: 'A CQL query travelling from your code to two database tables and back' });
    }
    v = q.value ? valInput.value.trim() : '';
    steps = buildSteps(id, v);
    flow.state = null;
    flow.reserve(steps);
    const f = files();
    if (!code) code = codePanel(stage.querySelector('#cql-code'), f, { label: 'Query, SQL and model' });
    else f.forEach((x) => code.setCode(x.id, x.code));
    const caps = steps.map((s) => ({ caption: s.cap }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2400, name: 'CQL query' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }

  choices.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-q]');
    if (!b) return;
    choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    id = b.dataset.q;
    setup({ rebuild: true, autoplay: true });
  });

  let timer;
  valInput.addEventListener('input', () => {
    const raw = valInput.value.trim();
    const q = Q[id];
    let ok = raw.length > 0 && raw.length <= 40;
    if (q.value?.num) ok = /^-?\d{1,6}$/.test(raw);
    valInput.setAttribute('aria-invalid', String(!ok));
    valHint.textContent = ok ? '' : q.value?.num ? 'Enter a whole number.' : 'Enter up to 40 characters.';
    clearTimeout(timer);
    if (ok) timer = setTimeout(() => setup({ rebuild: false, autoplay: false }), 350);
  });

  setup({ rebuild: true, autoplay: false });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(host);
  }
}
