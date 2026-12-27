// Scene: cds.connect.to() resolves configuration from cds.requires into a service instance.
// Code and configuration follow capire, node.js/cds-connect.

import { Player } from '../player.js';
import { codePanel } from '../code.js';
import { travel, appear } from '../motion.js';

const PKG = `{"cds":{
  "requires": {
    "db": { "kind": "sqlite", "credentials": { "url":"db.sqlite" }},
    "ReviewsService": {
      "kind": "odata", "model": "@capire/reviews"
    },
    "OrdersService": {
      "kind": "odata", "model": "@capire/orders"
    },
  }
}}`;

const KINDS = `"cds": { "requires": {
  "sqlite": { "impl": "[...]/sqlite/service" },
  "odata": { "impl": "[...]/odata/service" },
}}`;

const SOURCES = {
  private: { label: '.cdsrc-private.json', lang: 'js', line: '"url": "http://localhost:4005/reviews"', code: `{
  "requires": {
    "ReviewsService": {
      "credentials": {
        "url": "http://localhost:4005/reviews"
      }
    },
    "db": {
      "credentials": {
        "url": "db.sqlite"
      }
    }
  }
}`, cap: 'Credentials come from <code>.cdsrc-private.json</code>, the file for hybrid testing. Make sure it isn\'t checked into your project.' },
  env: { label: 'terminal', from: 'process.env', lang: 'text', line: 'cds_requires_ReviewsService_credentials_url', code: `export cds_requires_ReviewsService_credentials_url=http://localhost:4005/reviews
export cds_requires_db_credentials_database=sqlite.db
cds watch fiori`, cap: 'Credentials come from process environment variables, with <code>_</code> as delimiter in the configuration path.' },
  dotenv: { label: '.env', lang: 'text', line: 'cds.requires.ReviewsService.credentials', code: `cds.requires.ReviewsService.credentials = { "url": "http://localhost:4005/reviews" }
cds.requires.db.credentials.database = sqlite.db`, cap: 'Credentials come from a local <code>.env</code> file for repeated local tests. Never check in or deploy such files.' },
};

const APPS = {
  reviews: `const ReviewsService = await cds.connect.to('ReviewsService')
let reviews = await ReviewsService.read ('Reviews')

// somewhere else, later
const ReviewsService = await cds.connect.to('ReviewsService')`,
  db: `const db = await cds.connect.to('db')

// somewhere else, later
const db = await cds.connect.to('db')`,
  adhoc: `const db2 = await cds.connect.to ({
  kind: 'sqlite', credentials: { url: 'db2.sqlite' }
})`,
};

export function mountConnect(stage) {
  const visual = stage.querySelector('.stage-visual');
  const layer = stage.querySelector('.travel-layer');
  const opts = { target: 'reviews', source: 'private' };
  let steps, player;

  const code = codePanel(stage.querySelector('#cn-code'), [
    { id: 'app', label: 'your code', lang: 'js', code: APPS.reviews },
    { id: 'pkg', label: 'package.json', lang: 'js', code: PKG },
    { id: 'kinds', label: 'defaults', lang: 'js', code: KINDS, caption: 'Default configurations, as capire sketches them. Run cds env get requires to see yours.' },
    { id: 'src', label: SOURCES.private.label, lang: 'js', code: SOURCES.private.code },
  ], { label: 'Connect code' });
  const srcTab = stage.querySelector('#cn-code [role="tab"]:last-of-type');

  function buildSteps() {
    const t = opts.target;
    if (t === 'adhoc') return [
      { hot: ['call'], code: ['app', [1, 2, 3]], cfg: null, kind: null, cred: null, inst: null,
        cap: 'Options passed programmatically instead of a name: <code>kind</code> refers to a preset, <code>credentials</code> are given right here.' },
      { hot: ['k-sqlite'], code: ['kinds', ['"sqlite"']], cfg: null, kind: 'sqlite', cred: null, inst: null, fly: ['call', 'k-sqlite'],
        cap: 'Kind <code>sqlite</code> brings its default configuration, including the <code>impl</code> of the service.' },
      { hot: ['cred'], code: ['app', [2]], cfg: null, kind: 'sqlite', cred: "{ url: 'db2.sqlite' }", inst: null,
        cap: 'The credentials come from the options.' },
      { hot: ['inst'], code: ['app', [1]], cfg: null, kind: 'sqlite', cred: "{ url: 'db2.sqlite' }", inst: 'db2', fly: ['cred', 'inst'],
        cap: 'The promise resolves to a service instance.' },
      { hot: ['cache'], code: ['app', [1]], cfg: null, kind: 'sqlite', cred: "{ url: 'db2.sqlite' }", inst: 'db2', cached: false, out: ['err', 'Not cached'],
        cap: 'If ad-hoc options are provided, the instance is not cached in <code>cds.services</code>.' },
    ];
    const isDb = t === 'db';
    const name = isDb ? 'db' : 'ReviewsService';
    const kind = isDb ? 'sqlite' : 'odata';
    const cred = isDb ? '{ "url": "db.sqlite" }' : '{ "url": "http://localhost:4005/reviews" }';
    const src = SOURCES[opts.source];
    const S = [
      { hot: ['call'], code: ['app', [1]], cfg: null, kind: null, cred: null, inst: null,
        cap: `<code>cds.connect.to('${name}')</code>: the name is used to look up connect options in the <code>cds.requires</code> section of your configuration.` },
      { hot: ['c-' + name], code: ['pkg', [`"${name}"`]], cfg: name, kind: null, cred: null, inst: null, fly: ['call', 'c-' + name],
        cap: isDb ? 'The entry <code>db</code> is found: kind <code>sqlite</code>, with credentials.' : 'The entry <code>ReviewsService</code> is found: kind <code>odata</code>, and its imported <code>model</code>, which is loaded into <code>cds.model</code> upon bootstrapping.' },
      { hot: ['k-' + kind], code: ['kinds', [`"${kind}"`]], cfg: name, kind, cred: null, inst: null, fly: ['c-' + name, 'k-' + kind],
        cap: `Service configurations inherit from each other along kind chains. Kind <code>${kind}</code> refers to a default configuration with the <code>impl</code> to use.` },
      isDb
        ? { hot: ['cred'], code: ['pkg', ['"db"']], cfg: name, kind, cred, inst: null, credFrom: 'package.json',
          cap: 'The credentials are already in the configuration entry, as in capire\'s sample for a local SQLite file.' }
        : { hot: ['cred'], code: ['src', [src.line]], cfg: name, kind, cred, inst: null, credFrom: src.from || src.label, cap: src.cap },
      { hot: ['inst'], code: ['app', [1]], cfg: name, kind, cred, inst: name, credFrom: isDb ? 'package.json' : (src.from || src.label), fly: ['cred', 'inst'],
        cap: 'The promise resolves to a <code>Service</code> instance, which acts as a client proxy to the service\'s API.' },
      { hot: ['cache'], code: ['app', [1]], cfg: name, kind, cred, inst: name, credFrom: isDb ? 'package.json' : (src.from || src.label), cached: true, fly: ['inst', 'cache'],
        cap: `The instance is cached in <code>cds.services</code> under the service name: <code>cds.services.${name}</code>.` },
    ];
    if (!isDb) S.push({ hot: ['inst', 'remote'], code: ['app', [2]], cfg: name, kind, cred, inst: name, credFrom: src.from || src.label, cached: true, remote: true, fly: ['inst', 'remote'],
      cap: '<code>ReviewsService.read(\'Reviews\')</code> goes through the proxy to the URL from the credentials.' });
    S.push({ hot: ['call', 'cache'], code: ['app', [isDb ? 4 : 5]], cfg: name, kind, cred, inst: name, credFrom: isDb ? 'package.json' : (src.from || src.label), cached: true, again: true, out: ['ok', 'Same instance'],
      cap: 'Subsequent calls to <code>cds.connect.to()</code> with the same service name all return the same instance.' });
    return S;
  }

  visual.querySelector('.cn-body').innerHTML = `
    <div class="cn-flow">
      <div class="cn-col cn-you">
        <div class="cn-h">Your code</div>
        <span class="chip cn-call" data-k="call"></span>
        <span class="cn-again"></span>
      </div>
      <div class="cn-col cn-req">
        <div class="cn-h"><code>cds.requires</code></div>
        <span class="chip" data-k="c-db">db: kind sqlite</span>
        <span class="chip" data-k="c-ReviewsService">ReviewsService: kind odata</span>
        <span class="chip" data-k="c-OrdersService">OrdersService: kind odata</span>
      </div>
      <div class="cn-col cn-kinds">
        <div class="cn-h">Kinds</div>
        <span class="chip" data-k="k-sqlite">sqlite <span class="an">impl [...]/sqlite/service</span></span>
        <span class="chip" data-k="k-odata">odata <span class="an">impl [...]/odata/service</span></span>
      </div>
      <div class="cn-col cn-out">
        <div class="cn-h">Credentials</div>
        <div class="cn-cred" data-k="cred"><span class="cn-cred-v"></span><em></em></div>
        <div class="cn-h">Service instance</div>
        <div class="cn-inst" data-k="inst"></div>
      </div>
    </div>
    <div class="cn-bottom">
      <div class="cn-cache" data-k="cache"><code>cds.services</code><span class="cn-cache-v"></span></div>
      <div class="cn-remote" data-k="remote"><span>Remote <code>ReviewsService</code></span><em>http://localhost:4005/reviews</em></div>
      <div class="cn-outcome"></div>
    </div>`;

  const q = (s) => visual.querySelector(s);
  const K = (k) => q(`[data-k="${k}"]`);

  function draw(i) {
    const st = steps[i];
    const t = opts.target;
    q('.cn-call').textContent = t === 'adhoc' ? "cds.connect.to({ kind: 'sqlite', … })" : `cds.connect.to('${t === 'db' ? 'db' : 'ReviewsService'}')`;
    q('.cn-again').textContent = st.again ? 'Called again' : '';
    q('.cn-req').classList.toggle('is-skipped', t === 'adhoc');
    visual.querySelectorAll('[data-k^="c-"]').forEach((e) => e.classList.toggle('is-found', st.cfg === e.dataset.k.slice(2)));
    visual.querySelectorAll('[data-k^="k-"]').forEach((e) => e.classList.toggle('is-found', st.kind === e.dataset.k.slice(2)));
    const cred = K('cred');
    cred.classList.toggle('is-empty', !st.cred);
    q('.cn-cred-v').textContent = st.cred || 'Not filled yet';
    cred.querySelector('em').textContent = st.cred ? (st.credFrom ? 'from ' + st.credFrom : 'from the options') : '';
    const inst = K('inst');
    inst.classList.toggle('is-empty', !st.inst);
    inst.innerHTML = st.inst ? `<code>${st.inst}</code><span>${t === 'reviews' ? 'client proxy, kind odata' : 'kind sqlite'}</span>` : '<span>None yet</span>';
    q('.cn-cache-v').textContent = st.cached ? `.${st.inst}` : (st.cached === false ? 'not cached' : 'empty');
    K('cache').classList.toggle('is-filled', !!st.cached);
    K('remote').hidden = t !== 'reviews';
    K('remote').classList.toggle('is-on', !!st.remote);
    visual.querySelectorAll('[data-k]').forEach((e) => e.classList.toggle('is-active', st.hot.includes(e.dataset.k)));
    q('.cn-outcome').innerHTML = st.out ? `<span class="outcome ${st.out[0]}">${st.out[1]}</span>` : '';
    code.show(st.code[0], st.code[1]);
  }

  async function render(i, { animate, direction, isCurrent }) {
    const st = steps[i];
    if (animate && direction === 1 && st.fly) {
      code.show(st.code[0], st.code[1]);
      const label = st.fly[1] === 'inst' ? 'new instance' : st.fly[1] === 'remote' ? "read('Reviews')" : st.fly[1] === 'cache' ? 'cache' : 'lookup';
      await travel(layer, K(st.fly[0]), K(st.fly[1]), label, { duration: 640 });
      if (!isCurrent()) return;
    }
    draw(i);
    if (animate && st.out) appear(q('.cn-outcome .outcome'), { from: 'scale(.94)' });
  }

  function update() {
    stage.querySelectorAll('.seg[data-cn] button').forEach((b) => b.setAttribute('aria-pressed', String(opts[b.closest('.seg').dataset.cn] === b.dataset.v)));
    stage.querySelector('[data-cn-field="source"]').hidden = opts.target !== 'reviews';
    code.setCode('app', APPS[opts.target]);
    const src = SOURCES[opts.source];
    code.setCode('src', src.code);
    srcTab.textContent = src.label;
    srcTab.hidden = opts.target !== 'reviews';
    steps = buildSteps();
    if (player) player.setSteps(steps.map((s) => ({ caption: s.cap })));
  }

  update();
  player = new Player(stage, { steps: steps.map((s) => ({ caption: s.cap })), render, name: 'Connect' });
  stage.querySelectorAll('.seg[data-cn]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    opts[seg.dataset.cn] = b.dataset.v;
    update();
  }));
}
