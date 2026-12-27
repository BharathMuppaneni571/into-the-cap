// Scene: a cds.ql query is built in your code as a CQN object, handed to cds.db,
// translated to SQL with binding parameters, executed on the Books table, and the
// result travels back. CQN shapes follow capire (node.js/cds-ql, cds/cqn) and the
// cds.ql builders in @sap/cds 10.2. The pipeline follows capire's "Avoiding SQL
// Injection" and "Executing Queries" sections. The lab lets the reader build any
// query of the supported shape; anything it can't model faithfully is refused.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { Flow } from '../flow.js';
import { reducedMotion } from '../motion.js';
import { mountLab, LabError, parseJson } from '../lab.js';
import { mountQuiz } from '../quiz.js';

const BOOKS = [
  { ID: 201, title: 'Wuthering Heights', author_id: 101, stock: 12 },
  { ID: 251, title: 'The Raven', author_id: 150, stock: 333 },
  { ID: 271, title: 'Catweazle', author_id: 170, stock: 222 },
];
const COLS = ['ID', 'title', 'author_id', 'stock'];
const NUM = { ID: true, author_id: true, stock: true };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lit = (v) => (typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : v === null ? 'null' : String(v));
const plural = (n, w = 'row') => `${n} ${w}${n === 1 ? '' : 's'}`;

// a CQN value printed on one line, in the style of capire's printed cds.ql objects
function show(v) {
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${k}:${show(x)}`).join(', ')}}`;
  return lit(v);
}
const qbe = (col, op, val) => [{ ref: [col] }, op, { val }];
const test = (op, a, b) => {
  if (typeof a !== typeof b) return false; // a number never equals a text value here
  return op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : op === '<=' ? a <= b : a === b;
};

/* ----- the preset scenarios (the Statement buttons) ----- */
function buildQuery(o) {
  const lines = [];
  if (o.kind === 'SELECT') {
    const S = { from: { ref: ['Books'] } };
    lines.push({ code: "let q = SELECT.from ('Books')", key: 'from', snap: { SELECT: { ...S } } });
    if (o.columns) { S.columns = [{ ref: ['title'] }, { ref: ['stock'] }]; lines.push({ code: "  .columns ('title', 'stock')", key: 'columns', snap: { SELECT: { ...S } } }); }
    if (o.where) { S.where = qbe('stock', o.op, o.val); lines.push({ code: `  .where ({ stock: { '${o.op}': ${o.val} } })`, key: 'where', snap: { SELECT: { ...S } } }); }
    if (o.orderBy) { S.orderBy = [{ ref: ['title'], sort: 'desc' }]; lines.push({ code: "  .orderBy ('title desc')", key: 'orderBy', snap: { SELECT: { ...S } } }); }
    if (o.limit) { S.limit = { rows: { val: 2 } }; lines.push({ code: '  .limit (2)', key: 'limit', snap: { SELECT: { ...S } } }); }
    const sql = [`SELECT ${o.columns ? 'title, stock' : '*'}`, 'FROM Books'];
    const params = [];
    if (o.where) { sql.push(`WHERE stock ${o.op} ?`); params.push(o.val); }
    if (o.orderBy) sql.push('ORDER BY title DESC');
    if (o.limit) { sql.push('LIMIT ?'); params.push(2); }
    let rows = BOOKS.filter((b) => !o.where || test(o.op, b.stock, o.val));
    if (o.orderBy) rows = rows.slice().sort((a, b) => (a.title < b.title ? 1 : -1));
    if (o.limit) rows = rows.slice(0, 2);
    const hi = rows.map((r) => r.ID);
    const out = rows.map((b) => (o.columns ? { title: b.title, stock: b.stock } : { ...b }));
    return { kind: 'SELECT', lines, final: { SELECT: S }, sql, params, before: BOOKS, table: { rows: BOOKS, hi }, after: BOOKS, out, result: plural(out.length),
      sortNote: o.orderBy ? ', sorted by title, descending' : '', limitNote: o.limit ? ', at most 2 of them' : '' };
  }
  if (o.kind === 'INSERT') {
    lines.push({ code: "let q = INSERT.into ('Books') .entries (", key: 'into', snap: { INSERT: { into: { ref: ['Books'] } } } });
    const entries = BOOKS.map((b) => ({ ...b }));
    lines.push({ code: `  { ID:201, title:'Wuthering Heights', author_id:101, stock:12 },
  { ID:251, title:'The Raven', author_id:150, stock:333 },
  { ID:271, title:'Catweazle', author_id:170, stock:222 }
)`, key: 'entries', snap: { INSERT: { into: { ref: ['Books'] }, entries } } });
    return {
      kind: 'INSERT', lines, final: lines[1].snap, sql: ['INSERT INTO Books', '(ID, title,', ' author_id, stock)', 'VALUES (?, ?, ?, ?)'],
      params: BOOKS.map((b) => `[${b.ID}, '${b.title}', ${b.author_id}, ${b.stock}]`), multi: true,
      before: [], table: { rows: BOOKS, fresh: BOOKS.map((b) => b.ID) }, after: BOOKS, out: null, result: '3 rows inserted',
    };
  }
  if (o.kind === 'UPDATE') {
    const U = { entity: { ref: ['Books'] } };
    lines.push({ code: "let q = UPDATE ('Books')", key: 'entity', snap: { UPDATE: { ...U } } });
    let rows, cells, old;
    if (o.expr) {
      U.with = { stock: { xpr: [{ ref: ['stock'] }, '-', { val: 1 }] } };
      lines.push({ code: "  .with ({ stock: {'-=': 1} })", key: 'with', snap: { UPDATE: { ...U } } });
      rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, stock: b.stock - 1 } : b)); cells = { 201: ['stock'] }; old = { 201: { stock: 12 } };
    } else {
      U.data = { title: 'Sturmhöhe' };
      lines.push({ code: "  .with ({ title: 'Sturmhöhe' })", key: 'data', snap: { UPDATE: { ...U } } });
      rows = BOOKS.map((b) => (b.ID === 201 ? { ...b, title: 'Sturmhöhe' } : b)); cells = { 201: ['title'] }; old = { 201: { title: 'Wuthering Heights' } };
    }
    U.where = qbe('ID', '=', 201);
    lines.push({ code: '  .where ({ ID: 201 })', key: 'where', snap: { UPDATE: { ...U } } });
    return {
      kind: 'UPDATE', lines, final: { UPDATE: U },
      sql: o.expr ? ['UPDATE Books', 'SET stock = stock - ?', 'WHERE ID = ?'] : ['UPDATE Books', 'SET title = ?', 'WHERE ID = ?'],
      params: o.expr ? [1, 201] : ['Sturmhöhe', 201], before: BOOKS, table: { rows, cells, old }, after: rows, out: null, result: '1 row updated',
    };
  }
  // DELETE
  lines.push({ code: "let q = DELETE.from ('Books')", key: 'from', snap: { DELETE: { from: { ref: ['Books'] } } } });
  lines.push({ code: `  .where ({ stock: {'<': ${o.del}} })`, key: 'where', snap: { DELETE: { from: { ref: ['Books'] }, where: qbe('stock', '<', o.del) } } });
  const gone = BOOKS.filter((b) => b.stock < o.del).map((b) => b.ID);
  return {
    kind: 'DELETE', lines, final: lines[1].snap, sql: ['DELETE FROM Books', 'WHERE stock < ?'], params: [o.del],
    before: BOOKS, table: { rows: BOOKS, struck: gone }, after: BOOKS.filter((b) => !gone.includes(b.ID)), out: null,
    result: plural(gone.length) + ' deleted',
  };
}

/* ----- the lab: any query of the supported shape ----- */
function readValue(col, op, raw) {
  const t = String(raw ?? '').trim();
  if (!t) throw new LabError('Give the where clause a value, like 111.');
  if (NUM[col]) {
    if (/^-?\d+$/.test(t)) return Number(t);
    if (op !== '=') throw new LabError(`${col} is a number. Comparing it with text using ${op} depends on the database, so it isn't modelled: use a whole number, or the = operator.`);
    return t; // a text value for a number column: it still travels as one bound value
  }
  if (op !== '=') throw new LabError(`The order of text values depends on the database's collation, so only = is modelled for ${col}.`);
  return t.replace(/^'(.*)'$/, '$1');
}

function checkRecord(r, what, { needKey }) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) throw new LabError(`${what} must be an object, like { "ID": 252, "title": "Eleonora" }.`);
  const extra = Object.keys(r).filter((k) => !COLS.includes(k));
  if (extra.length) throw new LabError(`Books only has ${COLS.join(', ')} in this example, not ${extra.join(', ')}.`);
  if (needKey && !('ID' in r)) throw new LabError(`${what} needs an ID: Books has an Integer key and no generated keys here.`);
  Object.entries(r).forEach(([k, v]) => {
    if (NUM[k] && !Number.isInteger(v)) throw new LabError(`Make ${k} a whole number. Other values aren't modelled here.`);
    if (k === 'title' && typeof v !== 'string') throw new LabError('Make title a string, like "Eleonora".');
  });
}

function labQuery(v) {
  const kind = v.kind;
  const entity = String(v.entity ?? '').trim();
  if (entity !== 'Books') throw new LabError(`This table only has the entity Books${entity ? `, not ${entity}` : ''}. Type Books.`);
  const colsText = String(v.columns ?? '').trim();
  const hasLimit = v.limit !== '' && v.limit !== undefined;
  const hasOffset = v.offset !== '' && v.offset !== undefined;
  const dataText = String(v.data ?? '').trim();
  if (kind !== 'SELECT') {
    if (colsText && colsText !== '*') throw new LabError(`.columns() is a SELECT clause here. Clear Columns for ${kind}.`);
    if (v.orderCol) throw new LabError(`.orderBy() is a SELECT clause. Set Order by to none for ${kind}.`);
    if (hasLimit || hasOffset) throw new LabError(`.limit() is a SELECT clause. Clear Limit and Offset for ${kind}.`);
  }
  if ((kind === 'SELECT' || kind === 'DELETE') && dataText) throw new LabError(`${kind} doesn't take data. Clear the Data field.`);
  if (kind === 'INSERT' && v.whereCol) throw new LabError('INSERT has no where clause in CQN. Set Where to none.');
  const where = v.whereCol ? { col: v.whereCol, op: v.whereOp, val: readValue(v.whereCol, v.whereOp, v.whereVal) } : null;
  const whereCode = where ? (where.op === '=' ? `  .where ({ ${where.col}: ${lit(where.val)} })` : `  .where ({ ${where.col}: { '${where.op}': ${lit(where.val)} } })`) : null;
  const match = (b) => !where || test(where.op, b[where.col], where.val);
  const lines = [];

  if (kind === 'SELECT') {
    let cols = null;
    if (colsText && colsText !== '*') {
      cols = colsText.split(',').map((c) => c.trim().replace(/^'(.*)'$/, '$1'));
      const bad = cols.filter((c) => c && !COLS.includes(c));
      if (bad.length || !cols.every(Boolean)) throw new LabError(`Columns must be names from ${COLS.join(', ')}, separated by commas${bad.length ? `, not ${bad.join(', ')}` : ''}. Expressions and aliases aren't modelled here.`);
      if (new Set(cols).size !== cols.length) throw new LabError('Name each column once.');
    }
    let rows = null, off = 0;
    if (hasLimit) {
      if (!Number.isInteger(v.limit) || v.limit < 0) throw new LabError('Make Limit a whole number, 0 or more.');
      rows = v.limit;
    }
    if (hasOffset) {
      if (!hasLimit) throw new LabError('capire\'s .limit(rows, offset) takes the rows first. Give a Limit too.');
      if (!Number.isInteger(v.offset) || v.offset < 0) throw new LabError('Make Offset a whole number, 0 or more.');
      off = v.offset;
    }
    const S = { from: { ref: ['Books'] } };
    lines.push({ code: "let q = SELECT.from ('Books')", key: 'from', snap: { SELECT: { ...S } } });
    if (cols) { S.columns = cols.map((c) => ({ ref: [c] })); lines.push({ code: `  .columns (${cols.map((c) => `'${c}'`).join(', ')})`, key: 'columns', snap: { SELECT: { ...S } } }); }
    if (where) { S.where = qbe(where.col, where.op, where.val); lines.push({ code: whereCode, key: 'where', snap: { SELECT: { ...S } } }); }
    if (v.orderCol) {
      S.orderBy = [v.orderDir === 'desc' ? { ref: [v.orderCol], sort: 'desc' } : { ref: [v.orderCol] }];
      lines.push({ code: `  .orderBy ('${v.orderCol}${v.orderDir === 'desc' ? ' desc' : ''}')`, key: 'orderBy', snap: { SELECT: { ...S } } });
    }
    if (rows !== null) {
      S.limit = hasOffset ? { rows: { val: rows }, offset: { val: off } } : { rows: { val: rows } };
      lines.push({ code: `  .limit (${rows}${hasOffset ? `, ${off}` : ''})`, key: 'limit', snap: { SELECT: { ...S } } });
    }
    const sql = [`SELECT ${cols ? cols.join(', ') : '*'}`, 'FROM Books'];
    const params = [];
    if (where) { sql.push(`WHERE ${where.col} ${where.op} ?`); params.push(where.val); }
    if (v.orderCol) sql.push(`ORDER BY ${v.orderCol}${v.orderDir === 'desc' ? ' DESC' : ''}`);
    if (rows !== null) { sql.push(hasOffset ? 'LIMIT ? OFFSET ?' : 'LIMIT ?'); params.push(rows); if (hasOffset) params.push(off); }
    let found = BOOKS.filter(match);
    if (v.orderCol) {
      const c = v.orderCol, d = v.orderDir === 'desc' ? -1 : 1;
      found = found.slice().sort((a, b) => (a[c] < b[c] ? -d : a[c] > b[c] ? d : 0));
    }
    if (rows !== null) found = found.slice(off, off + rows);
    const out = found.map((b) => (cols ? Object.fromEntries(cols.map((c) => [c, b[c]])) : { ...b }));
    return { kind, lines, final: { SELECT: S }, sql, params, before: BOOKS, table: { rows: BOOKS, hi: found.map((r) => r.ID) }, after: BOOKS, out, result: plural(out.length),
      sortNote: v.orderCol ? `, sorted by ${v.orderCol}${v.orderDir === 'desc' ? ', descending' : ''}` : '', limitNote: rows !== null ? `, at most ${rows}${off ? ` after skipping ${off}` : ''}` : '',
      outcome: `Done: ${plural(out.length)}` };
  }

  if (kind === 'INSERT') {
    if (!dataText) throw new LabError('INSERT needs data: one record or an array of records, like { "ID": 252, "title": "Eleonora", "stock": 555 }.');
    const d = parseJson(dataText, 'The data');
    const entries = Array.isArray(d) ? d : [d];
    if (!entries.length) throw new LabError('Give at least one record to insert.');
    entries.forEach((r, i) => checkRecord(r, entries.length > 1 ? `Record ${i + 1}` : 'The record', { needKey: true }));
    const keys = Object.keys(entries[0]);
    if (entries.some((r) => Object.keys(r).length !== keys.length || !keys.every((k) => k in r))) throw new LabError('Give every record the same fields. Records with mixed fields aren\'t modelled here.');
    const ids = entries.map((r) => r.ID);
    const dup = ids.find((id, i) => BOOKS.some((b) => b.ID === id) || ids.indexOf(id) !== i);
    if (dup !== undefined) throw new LabError(`Book ${dup} already exists (or is in the data twice). Duplicate keys aren't modelled here: pick a new ID such as 252.`);
    const cols = COLS.filter((c) => keys.includes(c));
    lines.push({ code: "let q = INSERT.into ('Books') .entries (", key: 'into', snap: { INSERT: { into: { ref: ['Books'] } } } });
    lines.push({ code: `${entries.map((r) => `  { ${cols.map((c) => `${c}:${lit(r[c])}`).join(', ')} }`).join(',\n')}\n)`, key: 'entries', snap: { INSERT: { into: { ref: ['Books'] }, entries } } });
    const NEW = entries.map((r) => Object.fromEntries(COLS.map((c) => [c, c in r ? r[c] : null])));
    const all = [...BOOKS, ...NEW];
    return { kind, lines, final: lines[1].snap, sql: ['INSERT INTO Books', `(${cols.join(', ')})`, `VALUES (${cols.map(() => '?').join(', ')})`],
      params: entries.map((r) => `[${cols.map((c) => lit(r[c])).join(', ')}]`), multi: true,
      before: BOOKS, table: { rows: all, fresh: ids }, after: all, out: null, result: `${plural(entries.length)} inserted`, outcome: `Done: ${plural(entries.length)} inserted` };
  }

  if (kind === 'UPDATE') {
    if (!dataText) throw new LabError('UPDATE needs the changes as an object, like { "title": "Sturmhöhe" } or { "stock": { "-=": 1 } }.');
    const d = parseJson(dataText, 'The data');
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new LabError('The changes must be one object, like { "stock": 5 }.');
    if (!Object.keys(d).length) throw new LabError('Put at least one element to change in the data.');
    const extra = Object.keys(d).filter((k) => !COLS.includes(k));
    if (extra.length) throw new LabError(`Books only has ${COLS.join(', ')} in this example, not ${extra.join(', ')}.`);
    if ('ID' in d) throw new LabError('Changing the key isn\'t modelled here. Leave ID out of the data and use it in the where clause.');
    const data = {}, withx = {};
    Object.entries(d).forEach(([k, x]) => {
      if (x && typeof x === 'object') {
        const ops = Object.keys(x);
        if (ops.length !== 1 || ops[0] !== '-=') throw new LabError('Of the qbe expressions, capire shows {"-=": n}. Use a plain value or {"-=": n}.');
        if (!NUM[k]) throw new LabError(`{"-=": n} subtracts, so it needs a number element like stock, not ${k}.`);
        if (!Number.isInteger(x['-='])) throw new LabError('Make the number after -= a whole number.');
        withx[k] = { xpr: [{ ref: [k] }, '-', { val: x['-='] }] };
      } else {
        if (NUM[k] && !Number.isInteger(x)) throw new LabError(`Make ${k} a whole number. Other values aren't modelled here.`);
        if (k === 'title' && typeof x !== 'string') throw new LabError('Make title a string, like "Sturmhöhe".');
        data[k] = x;
      }
    });
    const U = { entity: { ref: ['Books'] } };
    lines.push({ code: "let q = UPDATE ('Books')", key: 'entity', snap: { UPDATE: { ...U } } });
    if (Object.keys(data).length) U.data = data;
    if (Object.keys(withx).length) U.with = withx;
    const pretty = Object.entries(d).map(([k, x]) => (x && typeof x === 'object' ? `${k}: {'-=': ${x['-=']}}` : `${k}: ${lit(x)}`)).join(', ');
    lines.push({ code: `  .with ({ ${pretty} })`, key: U.with ? 'with' : 'data', both: !!(U.with && U.data), snap: { UPDATE: { ...U } } });
    if (where) { U.where = qbe(where.col, where.op, where.val); lines.push({ code: whereCode, key: 'where', snap: { UPDATE: { ...U } } }); }
    const sets = Object.entries(d).map(([k, x]) => (x && typeof x === 'object' ? `${k} = ${k} - ?` : `${k} = ?`));
    const params = Object.values(d).map((x) => (x && typeof x === 'object' ? x['-='] : x));
    const sql = ['UPDATE Books', `SET ${sets.join(', ')}`];
    if (where) { sql.push(`WHERE ${where.col} ${where.op} ?`); params.push(where.val); }
    const hit = BOOKS.filter(match).map((b) => b.ID);
    const cells = {}, old = {};
    const rows = BOOKS.map((b) => {
      if (!hit.includes(b.ID)) return b;
      const n = { ...b };
      Object.entries(d).forEach(([k, x]) => { n[k] = x && typeof x === 'object' ? b[k] - x['-='] : x; });
      cells[b.ID] = Object.keys(d).filter((k) => n[k] !== b[k]);
      old[b.ID] = Object.fromEntries(Object.keys(d).map((k) => [k, b[k]]));
      return n;
    });
    return { kind, lines, final: { UPDATE: U }, sql, params, before: BOOKS, table: { rows, cells, old, hi: hit }, after: rows, out: null,
      result: `${plural(hit.length)} updated`, outcome: `Done: ${plural(hit.length)} updated` };
  }

  // DELETE
  const D = { from: { ref: ['Books'] } };
  lines.push({ code: "let q = DELETE.from ('Books')", key: 'from', snap: { DELETE: { ...D } } });
  if (where) { D.where = qbe(where.col, where.op, where.val); lines.push({ code: whereCode, key: 'where', snap: { DELETE: { ...D } } }); }
  const gone = BOOKS.filter(match).map((b) => b.ID);
  const sql = ['DELETE FROM Books'];
  const params = [];
  if (where) { sql.push(`WHERE ${where.col} ${where.op} ?`); params.push(where.val); }
  return { kind, lines, final: { DELETE: D }, sql, params, before: BOOKS, table: { rows: BOOKS, struck: gone }, after: BOOKS.filter((b) => !gone.includes(b.ID)), out: null,
    result: `${plural(gone.length)} deleted`, outcome: `Done: ${plural(gone.length)} deleted` };
}

const LAB_DEFAULTS = { kind: 'SELECT', entity: 'Books', columns: 'title, stock', whereCol: 'stock', whereOp: '>', whereVal: '111', orderCol: 'title', orderDir: 'desc', limit: '', offset: '', data: '' };
const CLEAR = { columns: '', whereCol: '', orderCol: '', limit: '', offset: '', data: '' };
const PRESETS = [
  { label: 'stock > 111, title desc', values: {}, expect: 'Done: 2 rows', note: 'The Raven (333) and Catweazle (222) pass the where clause, then they\'re sorted by title, descending.' },
  { label: 'One book by key', values: { columns: '', whereCol: 'ID', whereOp: '=', whereVal: '201', orderCol: '' }, expect: 'Done: 1 row', note: 'A qbe object <code>{ ID: 201 }</code> becomes <code>[{ref:[\'ID\']}, \'=\', {val:201}]</code>, as in capire.' },
  { label: 'Second page of 2', values: { columns: '', whereCol: '', orderCol: 'ID', orderDir: 'asc', limit: 2, offset: 1 }, expect: 'Done: 2 rows', note: '<code>.limit(2, 1)</code> skips the first row and returns the next two: 251 and 271.' },
  { label: 'Nothing matches', values: { whereOp: '<', whereVal: '10' }, expect: 'Done: 0 rows', note: 'No book has fewer than 10 in stock. An empty result is not an error.' },
  { label: 'SQL injection try', values: { columns: '', whereCol: 'ID', whereOp: '=', whereVal: '0; DELETE from Books; -- gotcha!', orderCol: '' }, expect: 'Done: 0 rows', note: 'The whole input is one <code>{val}</code>, bound to <code>?</code>. It is never part of the SQL, so no DELETE runs. On SQLite, no ID equals that text.' },
  { label: 'INSERT a book', values: { ...CLEAR, kind: 'INSERT', data: '{ "ID": 252, "title": "Eleonora", "author_id": 150, "stock": 555 }' }, expect: 'Done: 1 row inserted', note: '<code>.entries()</code> puts the record into the CQN, and the values travel as binding parameters.' },
  { label: 'UPDATE stock -= 1', values: { ...CLEAR, kind: 'UPDATE', data: '{ "stock": { "-=": 1 } }', whereCol: 'ID', whereOp: '=', whereVal: '201' }, expect: 'Done: 1 row updated', note: 'A qbe expression like <code>{\'-=\': 1}</code> becomes an <code>xpr</code> under <code>with</code>: <code>stock = stock - ?</code>.' },
  { label: 'DELETE stock < 300', values: { ...CLEAR, kind: 'DELETE', whereCol: 'stock', whereOp: '<', whereVal: '300' }, expect: 'Done: 2 rows deleted', note: 'Two books have less than 300 in stock: Wuthering Heights and Catweazle.' },
];

/* ----- flow ----- */
const CAPIRE = 'https://cap.cloud.sap/docs/node.js/cds-ql';
const ACTORS = [
  { id: 'app', kind: 'app', title: 'Your code', sub: 'query.js', outCaption: 'Builds the query q', inCaption: 'Gets the result', grow: 1.5, min: 230,
    info: { what: 'Your JavaScript. It builds a query with <code>SELECT</code>, <code>INSERT</code>, <code>UPDATE</code> or <code>DELETE</code>, which gives a plain CQN object, and then awaits it.',
      like: 'Writing an order on a slip of paper. Writing it doesn\'t send it: nothing happens until you hand it in.',
      capire: 'Constructing queries doesn\'t execute them immediately, but just captures the given query information.',
      code: "let q = SELECT.from('Books').where({ID:201}).orderBy({title:1})", href: `${CAPIRE}#first-class-objects` } },
  { id: 'srv', kind: 'service', title: 'cds.db', sub: 'primary database service', grow: 2.3,
    info: { what: 'The primary database service. Awaiting a query passes it to <code>cds.db.run()</code>, which turns the CQN into SQL for the database.',
      like: 'A translator at the counter who rewrites your order slip in the kitchen\'s own language.',
      capire: 'Alternatively, you can just <code>await</code> a constructed query, which by default passes the query to <code>cds.db.run()</code>.',
      code: 'let books = await SELECT `ID,title` .from `Books`', href: `${CAPIRE}#executing-queries` },
    stations: [
      { id: 'run', title: 'run', code: 'cds.db.run (q)', does: 'Receives the query once you await it',
        info: { what: 'Where the query is received. Only now, when you await <code>q</code>, does anything run.',
          like: 'Handing your slip over the counter. Until now it was only paper in your hand.',
          capire: 'Queries are executed by passing them to a service\'s <code>srv.run()</code> method, for example, to the primary database:',
          code: 'let query = SELECT `ID,title` .from `Books`\nlet books = await cds.db.run (query)', href: `${CAPIRE}#executing-queries` } },
      { id: 'sql', title: 'to SQL', code: 'binding parameters', does: 'Turns CQN into SQL with ? for values',
        info: { what: 'The CQN becomes a SQL string with a <code>?</code> for each value. The values from the <code>{val}</code> entries are sent separately as binding parameters.',
          like: 'A form with blank boxes. The values are written into the boxes, so they can never change what the form asks for.',
          capire: 'All the APIs are designed to avoid SQL Injection by default.',
          code: "..., where:[ {ref:['ID']}, '=', {val:201} ]\nSELECT ID from Books where ID=?\ndbc.run (sql, [201])", href: `${CAPIRE}#avoiding-sql-injection` } },
    ] },
  { id: 'db', kind: 'db', title: 'Database', sub: 'SQLite', grow: 1.6, min: 270, inCaption: 'SQL and values in', outCaption: 'Result out',
    info: { what: 'The database itself, SQLite here. It runs the SQL with the bound values and finds, adds, changes or removes rows.',
      like: 'The library stacks, where the clerk goes to fetch or shelve the books on your slip.' },
    table: { name: 'Books', key: 'ID', columns: ['ID', 'title', 'author_id', 'stock'], rows: BOOKS,
      info: { what: 'The table behind the <code>Books</code> entity, with capire\'s three sample books. Rows a query matches light up; new rows are marked, changed cells show the old value.',
        like: 'A box of index cards, one card per book.',
        code: "{ ID:201, title:'Wuthering Heights', author_id:101, stock:12 },\n{ ID:251, title:'The Raven', author_id:150, stock:333 },\n{ ID:271, title:'Catweazle', author_id:170, stock:222 }", href: `${CAPIRE}#insert` } } },
];

const KEY_SIMPLE = {
  columns: 'This says which columns you want back.',
  where: 'This says which rows count: only those that pass the test.',
  orderBy: 'This says how to sort the answer.',
  limit: 'This says how many rows you want at most.',
  entries: 'These are the new rows to add.',
  data: 'These are the new values to write.',
  with: 'This is the change to make, worked out from the current value.',
};

function treeLines(snap) {
  const [kind, body] = Object.entries(snap)[0];
  const keys = Object.keys(body);
  return [`{ ${kind}: {`, ...keys.map((k, i) => `  ${k}: ${show(body[k])}${i < keys.length - 1 ? ',' : ''}`), '} }'];
}

function buildSteps(Q) {
  const S = [];
  const before = { rows: Q.before, empty: 'Empty table' };
  const finalTree = treeLines(Q.final);
  const qGhost = { title: 'q', meta: 'CQN', lines: finalTree, tree: true };
  const runLine = Q.lines.reduce((n, l) => n + l.code.split('\n').length, 0) + 2;
  let line = 0;
  Q.lines.forEach((l, i) => {
    const first = line + 1;
    line += l.code.split('\n').length;
    const t = treeLines(l.snap);
    const keyIdx = Object.keys(Object.values(l.snap)[0]).indexOf(l.key) + 1;
    S.push({
      at: 'app', token: { title: 'q', meta: 'CQN object', pill: 'q', lines: t, tree: true, em: [keyIdx] },
      tables: { db: before }, code: Array.from({ length: line - first + 1 }, (_, k) => first + k),
      notes: {},
      cap: i === 0
        ? 'Constructing a query doesn\'t execute it. It just captures the query information as a CQN object, <code>q</code>.'
        : `<code>${esc(l.code.trim().split('\n')[0])}</code> adds <code>${l.key}</code> to the CQN.`
          + (l.both ? ' Simple values go to <code>data</code>, the qbe expression <code>-=</code> becomes an <code>xpr</code> under <code>with</code>.'
            : l.key === 'data' ? ' Simple values go to <code>data</code>.' : l.key === 'with' ? ' The qbe expression <code>-=</code> becomes an <code>xpr</code> under <code>with</code>.' : '')
          + (l.key === 'where' ? ' Values become <code>{val}</code> entries.' : ''),
      simple: i === 0 ? 'You write down a question for the database. Writing it down doesn\'t ask it yet.' : KEY_SIMPLE[l.key] ?? 'This adds one more part to the written question.',
    });
  });
  const sqlTok = { title: 'SQL', pill: 'SQL', lines: Q.sql };
  const vals = Q.multi ? Q.params : [`[${Q.params.map(lit).join(', ')}]`];
  const sqlVals = { ...sqlTok, lines: [...Q.sql, ['values', Q.multi ? `${Q.params.length} ${Q.params.length === 1 ? 'entry' : 'entries'}` : vals[0]]], em: [Q.sql.length] };
  S.push({ at: 'run', token: { title: 'q', meta: 'CQN', pill: 'await q', lines: [`{ ${Object.keys(Q.final)[0]}: {`, `  ${Object.keys(Object.values(Q.final)[0]).join(', ')}`, '} }'] },
    ghosts: { app: qGhost }, notes: { run: 'Receives q' }, tables: { db: before }, code: [runLine],
    cap: 'Awaiting <code>q</code> passes it to <code>cds.db.run()</code>, the primary database. Only now does anything run.',
    simple: 'Your code waits for the answer, and that hands the question to the database service.' });
  S.push({ at: 'sql', token: sqlTok, ghosts: { app: qGhost }, notes: { sql: 'Translates CQN' }, tables: { db: before }, code: [runLine],
    cap: 'The database service translates the CQN to a plain SQL string with binding parameters: a <code>?</code> where each value goes.',
    simple: 'The service rewrites the question in SQL, the database\'s language, with a ? where each value goes.' });
  S.push({ at: 'sql', token: sqlVals, ghosts: { app: qGhost }, notes: { sql: 'Takes values from {val}' }, tables: { db: before }, code: [runLine],
    cap: `The values come from the <code>{val}</code> entries in the CQN. They travel next to the SQL, never inside it.${Q.params.length ? '' : ' This query has no values.'}`,
    simple: Q.params.length ? 'The values travel next to the SQL in their own list, never mixed into it.' : 'This question has no values to send along.' });
  const dbCap = Q.kind === 'SELECT'
    ? `It executes with the binding parameters. ${Q.out.length ? `Matching rows light up: ${esc(Q.result)}.` : 'No row matches.'} That's how the APIs avoid SQL injection by default.`
    : `It executes with the binding parameters: ${esc(Q.result)} in <code>Books</code>. That's how the APIs avoid SQL injection by default.`;
  const dbSimple = { SELECT: Q.out?.length ? `The database finds the matching rows: ${Q.result}.` : 'The database looks, but no row matches.', INSERT: `The database adds the new rows: ${Q.result}.`, UPDATE: `The database changes the matching rows: ${Q.result}.`, DELETE: `The database removes the matching rows: ${Q.result}.` }[Q.kind];
  S.push({ at: 'db', token: { title: 'executes', meta: 'dbc.run', pill: 'SQL + values', lines: Q.multi ? ['dbc.run (sql, …)', ...vals] : [`dbc.run (sql, ${vals[0]})`] },
    ghosts: { app: qGhost, sql: { ...sqlVals, em: [] } }, active: ['sql'], tables: { db: { ...Q.table, empty: 'Empty table' } }, code: [runLine], cap: dbCap, simple: dbSimple });
  const ghosts2 = { app: qGhost, sql: { ...sqlVals, em: [] }, db: { title: 'executed', lines: ['dbc.run (sql, values)'] } };
  const after = { rows: Q.after, empty: 'Empty table' };
  if (Q.kind === 'SELECT') {
    const rowLines = Q.out.map((r) => show(r));
    S.push({ at: 'db:back', token: { title: 'rows', meta: Q.result, pill: Q.result, lines: rowLines.length ? rowLines : ['(none)'] },
      ghosts: ghosts2, tables: { db: after }, code: [runLine],
      cap: `The matching rows come back out of the table${Q.sortNote || ''}${Q.limitNote || ''}.`,
      simple: Q.out.length ? 'The matching rows come back out of the table.' : 'Nothing comes back, because nothing matched.' });
    S.push({ at: 'app:back', token: { title: 'books', meta: 'array', pill: Q.result, lines: rowLines.length ? ['[', ...rowLines.map((x) => `  ${x}`), ']'] : ['[]'] },
      ghosts: ghosts2, tables: { db: after }, code: [runLine],
      cap: `<code>await q</code> resolves: <code>books</code> holds ${esc(Q.result)} as plain JavaScript objects.`,
      simple: `Your code gets the answer as a list: ${Q.result}.` });
  } else {
    S.push({ at: 'db:back', token: { title: 'done', meta: Q.result, pill: 'done', lines: [`Books: ${Q.result}`] },
      ghosts: ghosts2, tables: { db: after }, code: [runLine],
      cap: `The database is done: <code>Books</code> now shows ${esc(Q.result)}.`, simple: 'The database is done with the change.' });
    const n = parseInt(Q.result, 10) || 0;
    S.push({ at: 'app:back', token: { title: 'result', meta: 'array', pill: `affected: ${n}`, lines: ['[ ]', `.affected: ${n}`] },
      ghosts: ghosts2, tables: { db: after }, code: [runLine],
      cap: `<code>await q</code> resolves to an array with <code>.affected</code>: ${n}, the number of rows ${({ INSERT: 'created', UPDATE: 'changed', DELETE: 'deleted' })[Q.kind]}. Since cds 10, database services return this shape for writes.`,
      simple: `Your code hears how many rows changed: ${n}.` });
  }
  return S;
}

const codeText = (Q) => Q.lines.map((l) => l.code).join('\n') + `\n\nlet ${Q.kind === 'SELECT' ? 'books' : 'result'} = await q`;

export function mountCdsQl(stage) {
  const seg = stage.querySelector('#ql-kind');
  const opts = stage.querySelector('#ql-opts');
  const flow = new Flow(stage.querySelector('#ql-flow'), { actors: ACTORS, label: 'A query travelling from your code to the database and back' });
  const o = { kind: 'SELECT', columns: true, where: true, orderBy: true, limit: false, op: '>', val: 111, expr: false, del: 20 };
  let steps, code, player;

  function renderOpts() {
    if (o.kind === 'SELECT') {
      opts.innerHTML = `
        <div class="toggles">
          ${['columns', 'where', 'orderBy', 'limit'].map((k) => `<label class="toggle"><input type="checkbox" data-opt="${k}"${o[k] ? ' checked' : ''}><span class="box"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 6.5l2.2 2.2 4.8-5"/></svg></span>.${k}()</label>`).join('')}
        </div>
        <div class="ql-where"${o.where ? '' : ' hidden'}>
          <label for="ql-op">stock</label>
          <select id="ql-op">${['>', '<', '='].map((x) => `<option${x === o.op ? ' selected' : ''}>${x}</option>`).join('')}</select>
          <label for="ql-val" class="visually-hidden">Value</label>
          <input id="ql-val" type="number" inputmode="numeric" value="${o.val}" min="0" max="9999">
        </div>`;
    } else if (o.kind === 'UPDATE') {
      opts.innerHTML = `<div class="seg" role="group" aria-label="Value for .with">
        <button type="button" data-expr="0" aria-pressed="${!o.expr}">simple value</button>
        <button type="button" data-expr="1" aria-pressed="${o.expr}">qbe expression</button></div>`;
    } else if (o.kind === 'DELETE') {
      opts.innerHTML = `<div class="ql-where"><label for="ql-del">stock &lt;</label>
        <input id="ql-del" type="number" inputmode="numeric" value="${o.del}" min="0" max="9999"></div>
        <p class="ql-fixed">capire's example uses 1, which deletes nothing here.</p>`;
    } else opts.innerHTML = '<p class="ql-fixed">capire\'s example query, as is: three entries into an empty table.</p>';
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    flow.settle();
    code.show('q', st.code);
    await flow.go(st, { animate: animate && direction === 1, isCurrent });
  }

  function load(Q, autoplay) {
    steps = buildSteps(Q);
    flow.state = null;
    flow.reserve(steps);
    const file = [{ id: 'q', label: 'query.js', lang: 'js', code: codeText(Q) }];
    if (!code) code = codePanel(stage.querySelector('#ql-code'), file, { label: 'Query' });
    else code.setCode('q', file[0].code);
    const caps = steps.map((s) => ({ caption: s.cap, simple: s.simple }));
    if (!player) player = new Player(stage, { steps: caps, render, hold: 2400, name: 'Query to SQL' });
    else player.setSteps(caps);
    if (autoplay && !reducedMotion()) player.play();
  }
  const setup = (autoplay) => load(buildQuery(o), autoplay);

  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-kind]');
    if (!b) return;
    o.kind = b.dataset.kind;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderOpts();
    setup(true);
  });
  opts.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.opt) { o[t.dataset.opt] = t.checked; renderOpts(); setup(false); opts.querySelector(`[data-opt="${t.dataset.opt}"]`)?.focus(); }
    if (t.id === 'ql-op') { o.op = t.value; setup(false); }
    if (t.id === 'ql-val') { const v = parseInt(t.value, 10); if (!Number.isNaN(v)) { o.val = v; setup(false); } }
    if (t.id === 'ql-del') { const v = parseInt(t.value, 10); if (!Number.isNaN(v)) { o.del = v; setup(false); } }
  });
  opts.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-expr]');
    if (!b) return;
    o.expr = b.dataset.expr === '1';
    renderOpts();
    setup(true);
  });
  renderOpts();
  setup(false);

  // manual controls: build any query of this shape
  const colOpts = [['', 'none'], ...COLS.map((c) => [c, c])];
  mountLab(stage, {
    summary: 'Build your own query: clauses, values, data',
    intro: 'Pick the statement, fill in its clauses, then run it. You see the CQN, the SQL with its <code>?</code> placeholders and values, and the rows it touches in <code>Books</code>.',
    fields: [
      { id: 'kind', label: 'Statement', type: 'select', options: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
      { id: 'entity', label: 'Entity', type: 'text', hint: 'This table has Books' },
      { id: 'columns', label: 'Columns (SELECT)', type: 'text', hint: 'Empty or * for all, or names like title, stock' },
      { id: 'whereCol', label: 'Where', type: 'select', options: colOpts },
      { id: 'whereOp', label: 'Operator', type: 'select', options: ['=', '<', '<=', '>', '>='] },
      { id: 'whereVal', label: 'Value', type: 'text', hint: 'Sent as a binding parameter' },
      { id: 'orderCol', label: 'Order by (SELECT)', type: 'select', options: colOpts },
      { id: 'orderDir', label: 'Direction', type: 'select', options: [['asc', 'asc (default)'], ['desc', 'desc']] },
      { id: 'limit', label: 'Limit rows (SELECT)', type: 'number' },
      { id: 'offset', label: 'Offset', type: 'number', hint: 'Rows to skip, needs a limit' },
      { id: 'data', label: 'Data (INSERT, UPDATE) as JSON', type: 'json', rows: 3, wide: true, hint: 'INSERT: a record or an array. UPDATE: values, or { "-=": n }.' },
    ],
    defaults: LAB_DEFAULTS,
    presets: PRESETS,
    challenges: [
      { id: 'ql-top-stock', title: 'Books with stock over 200, most first',
        task: 'Write the SELECT that returns only the books with more than 200 in stock, the one with the most stock first.',
        start: { ...CLEAR, kind: 'SELECT' },
        check: (v, r) => {
          if (r.Q.kind !== 'SELECT') return 'Use a SELECT: this question reads data.';
          const ids = r.Q.table.hi;
          return ids.join() === '251,271' ? true : `The rows came back as ${ids.length ? ids.join(', ') : 'nothing'}, not 251 then 271.`;
        },
        hint: 'Where: stock &gt; 200. Then Order by stock, direction desc.',
        solution: { whereCol: 'stock', whereOp: '>', whereVal: '200', orderCol: 'stock', orderDir: 'desc' },
        done: 'The where clause becomes <code>[{ref:[\'stock\']}, \'&gt;\', {val:200}]</code> and <code>.orderBy(\'stock desc\')</code> adds <code>{ref:[\'stock\'], sort:\'desc\'}</code>. The 200 travels as a binding parameter.' },
      { id: 'ql-minus-ten', title: 'Let the database do the math',
        task: 'Take 10 off the stock of every book that has more than 200, without reading the stock first. The database must work out the new value.',
        start: { ...CLEAR, kind: 'UPDATE' },
        check: (v, r) => {
          if (r.Q.kind !== 'UPDATE') return 'This is a change to existing rows: use UPDATE.';
          if (!r.Q.final.UPDATE.with) return 'A plain value goes to data and overwrites. Use the qbe expression {"-=": 10} so it lands in with.';
          const after = Object.fromEntries(r.Q.after.map((b) => [b.ID, b.stock]));
          return after[251] === 323 && after[271] === 212 && after[201] === 12 ? true : `Stock is now 201: ${after[201]}, 251: ${after[251]}, 271: ${after[271]}. Aim for 12, 323 and 212.`;
        },
        hint: 'Data: { "stock": { "-=": 10 } }, and Where: stock &gt; 200.',
        solution: { data: '{ "stock": { "-=": 10 } }', whereCol: 'stock', whereOp: '>', whereVal: '200' },
        done: 'capire: CQN <code>with</code> is very similar to <code>data</code>, with the difference to also allow expressions as values. <code>{\'-=\': 10}</code> becomes <code>stock = stock - ?</code>, so the database computes it.' },
      { id: 'ql-page', title: 'One row from the middle',
        task: 'Sort the books by stock, lowest first, and return only the second one.',
        start: { ...CLEAR, kind: 'SELECT' },
        check: (v, r) => {
          if (r.Q.kind !== 'SELECT') return 'Use a SELECT.';
          const ids = r.Q.table.hi;
          return ids.join() === '271' ? true : `You got ${ids.length ? ids.join(', ') : 'nothing'}. The second lowest stock is Catweazle, 271.`;
        },
        hint: 'Order by stock asc, then Limit 1 with Offset 1: <code>.limit(rows, offset)</code>.',
        solution: { orderCol: 'stock', orderDir: 'asc', limit: 1, offset: 1 },
        done: '<code>.limit(1, 1)</code> fills <code>limit: { rows: {val:1}, offset: {val:1} }</code>: skip one row, return the next. capire\'s own example is <code>.limit(25,100)</code> for the fifth page.' },
    ],
    run: (v) => { const Q = labQuery(v); return { steps: buildSteps(Q), outcome: Q.outcome, Q, summary: `SQL: ${Q.sql.join(' ')}` }; },
    onRun(r) {
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      opts.innerHTML = '<p class="ql-fixed">Running your query from the lab.</p>';
      load(r.Q, true);
    },
    onReset() { seg.querySelector('[data-kind="SELECT"]').click(); },
  });

  mountQuiz(document.querySelector('article.doc'), [
    { q: 'You write <code>let q = SELECT.from(\'Books\')</code> and nothing else. What has run on the database?', options: ['A SELECT', 'Nothing yet'], answer: 1,
      why: 'Constructing queries doesn\'t execute them immediately, but just captures the given query information. It runs when you <code>await</code> it or pass it to <code>srv.run()</code>.' },
    { q: 'A user types <code>0; DELETE from Books</code> and you pass it as a value in <code>.where({ ID: input })</code>. What reaches the database?', options: ['Two statements: a SELECT and a DELETE', 'One SELECT with a ? and the input as its value'], answer: 1,
      why: 'The value becomes a <code>{val}</code> entry. The SQL gets a <code>?</code>, and the value is passed separately as a binding parameter, so it can\'t become SQL.' },
    { q: 'Which line is dangerous, according to capire?', options: ['<code>.where `ID=${input}`</code>', '<code>.where (`ID=${input}`)</code>', '<code>.where ({ ID: input })</code>'], answer: 1,
      why: 'Tagged template strings never have surrounding parentheses. With parentheses it is plain string concatenation: never use string concatenation when constructing queries.' },
    { q: 'In <code>UPDATE(Books,201).with({ title: \'Sturmhöhe\', stock: {\'-=\': 1} })</code>, where does <code>stock</code> end up in the CQN?', options: ['In data, as a value', 'In with, as an expression'], answer: 1,
      why: 'CQN <code>with</code> is very similar to <code>data</code>, with the difference to also allow expressions as values. A qbe expression like <code>-=</code> is one.' },
  ], { href: CAPIRE });

  if (!reducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (en.some((x) => x.isIntersecting)) { io.disconnect(); player.play(); }
    }, { threshold: 0.3 });
    io.observe(stage.querySelector('#ql-flow'));
  }
}
