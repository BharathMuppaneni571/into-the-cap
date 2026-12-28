// Code panel: tabs of files; the line the visual is performing turns yellow.

const KW = {
  cds: /\b(using|from|entity|aspect|type|key|service|projection|on|as|excluding|context|namespace|localized|Association|Composition|to|of|many|one|annotate|with|action|function|select|default|extend)\b/g,
  js: /\b(const|let|var|function|return|await|async|if|else|for|of|in|new|class|extends|this|module|exports|require|super|throw|true|false|null|undefined)\b/g,
  sql: /\b(CREATE|TABLE|VIEW|PRIMARY|KEY|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|ORDER|BY|DESC|ASC|LIMIT|OFFSET|AND|OR|LIKE|AS|NOT|NULL|LEFT|JOIN|ON|select|from|where)\b/g,
  http: /\b(POST|PATCH|PUT|GET|DELETE)\b/g,
  text: null,
  sh: /\b(npm|install|git|add|commit|push|tag|mkdir|cd|jl|init|login|solution|validate|build|deploy|status|logs|list|a2a|message|asset|create|delete)\b/g,
  yaml: null,
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function highlight(line, lang) {
  // comments first: split off
  let code = line, comment = '';
  const cIdx = lang === 'sql' ? line.indexOf('--') : (lang === 'sh' || lang === 'yaml') ? line.search(/(^|\s)#/) : line.search(/\/\/|\/\*/);
  const before = line.slice(0, Math.max(cIdx, 0));
  const even = (ch) => (before.split(ch).length - 1) % 2 === 0;
  if (cIdx >= 0 && even("'") && even('"') && even('`')) {
    code = line.slice(0, cIdx);
    comment = line.slice(cIdx);
  }
  // protect strings
  const parts = [];
  const re = (lang === 'cds' || lang === 'http')
    ? /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`|@[\w.]+)/g
    : /('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)/g;
  let last = 0, m;
  while ((m = re.exec(code))) {
    parts.push({ t: code.slice(last, m.index) });
    parts.push({ s: m[0] });
    last = m.index + m[0].length;
  }
  parts.push({ t: code.slice(last) });
  const kw = KW[lang];
  const out = parts.map((p) => {
    if (p.s) return p.s[0] === '@' ? `<span class="tk-a">${esc(p.s)}</span>` : `<span class="tk-s">${esc(p.s)}</span>`;
    let h = esc(p.t);
    if (kw) h = h.replace(kw, '<span class="tk-k">$1</span>');
    return h;
  }).join('');
  return out + (comment ? `<span class="tk-c">${esc(comment)}</span>` : '');
}

export function renderCode(code, lang = 'cds') {
  return code.replace(/\n$/, '').split('\n')
    .map((l, i) => `<span class="l" data-n="${i + 1}">${highlight(l, lang) || ' '}</span>`).join('');
}

/**
 * codePanel(host, files)
 * files: [{ id, label, lang, code, caption? }]
 * returns { show(fileId, lines), setCode(fileId, code) }
 * lines: array of 1-based numbers, or strings (first line containing the string)
 */
export function codePanel(host, files, { label = 'Code' } = {}) {
  host.classList.add('code-panel');
  host.innerHTML = '';
  const tabs = document.createElement('div');
  tabs.className = 'code-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', label);
  host.appendChild(tabs);
  const state = { current: files[0].id, files: {} };

  files.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.id = `${host.id}-tab-${f.id}`;
    b.textContent = f.label;
    b.setAttribute('aria-controls', `${host.id}-file-${f.id}`);
    b.addEventListener('click', () => select(f.id, true));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.stopPropagation();
      const ids = files.map((x) => x.id);
      const n = (ids.indexOf(f.id) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
      select(ids[n], true);
      host.querySelector(`#${host.id}-tab-${ids[n]}`).focus();
    });
    tabs.appendChild(b);

    const pre = document.createElement('pre');
    pre.className = 'code-file';
    pre.id = `${host.id}-file-${f.id}`;
    pre.setAttribute('role', 'tabpanel');
    pre.setAttribute('aria-labelledby', b.id);
    pre.tabIndex = 0;
    host.appendChild(pre);
    let cap = null;
    if (f.caption) {
      cap = document.createElement('p');
      cap.className = 'code-caption';
      cap.textContent = f.caption;
      host.appendChild(cap);
    }
    state.files[f.id] = { ...f, tab: b, pre, cap };
    setCode(f.id, f.code);
    if (i) { pre.hidden = true; if (cap) cap.hidden = true; }
  });

  function setCode(id, code) {
    const f = state.files[id];
    f.code = code;
    f.pre.innerHTML = `<code>${renderCode(code, f.lang)}</code>`;
  }

  function select(id, user = false) {
    state.current = id;
    Object.values(state.files).forEach((f) => {
      const on = f.id === id;
      f.tab.setAttribute('aria-selected', String(on));
      f.tab.tabIndex = on ? 0 : -1;
      f.pre.hidden = !on;
      if (f.cap) f.cap.hidden = !on;
    });
    if (user) state.userPicked = id;
  }

  function show(id, lines = []) {
    select(id);
    const f = state.files[id];
    const els = [...f.pre.querySelectorAll('.l')];
    els.forEach((e) => e.classList.remove('is-active'));
    const text = f.code.split('\n');
    let first = null;
    lines.forEach((ln) => {
      let idx = typeof ln === 'number' ? ln - 1 : text.findIndex((t) => t.includes(ln));
      if (idx >= 0 && els[idx]) { els[idx].classList.add('is-active'); first ??= els[idx]; }
    });
    if (first) {
      // keep the active line visible inside the panel without scrolling the page
      const pre = f.pre;
      const top = first.offsetTop - pre.clientHeight / 3;
      pre.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    }
  }

  select(files[0].id);
  return { show, setCode, select };
}
