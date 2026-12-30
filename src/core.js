/* مختبر المتباينات الذكي — النواة المشتركة بين الموقع وأداة بناء الكتاب */
(function (G) {
  'use strict';
  const ML = G.ML || (G.ML = {});

  /* ---------- أعداد عشوائية قابلة للتكرار ---------- */
  ML.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const ri = ML.ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = ML.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const nz = (r, a, b) => { let v; do { v = ri(r, a, b); } while (v === 0); return v; };
  ML.shuffle = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* ---------- الأرقام والكتابة الرياضية ---------- */
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const arDig = ML.arDig = s => String(s).replace(/(\d)\.(\d)/g, '$1٫$2').replace(/\d/g, d => AR[d]).replace(/%/g, '٪');
  const fmt = ML.fmt = n => String(Math.round(n * 1e6) / 1e6);
  const esc = ML.esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // مصدر رياضي ← HTML. الصيغة: >= <= للرموز، [[بسط//مقام]] للكسر، * للضرب
  ML.math = function (src, cls) {
    let s = String(src).replace(/>=/g, '≥').replace(/<=/g, '≤').replace(/!=/g, '≠');
    s = esc(s).replace(/&quot;/g, '"');
    s = s.replace(/\[\[(.+?)\/\/(.+?)\]\]/g, (m, a, b) => '<span class="fr"><span>' + a + '</span><span>' + b + '</span></span>');
    s = s.replace(/\*/g, '×');
    s = arDig(s);
    return '<span class="m' + (cls ? ' ' + cls : '') + '" dir="rtl">' + s + '</span>';
  };
  // نص غني: $...$ تتحول لرياضيات، والأرقام خارج الوسوم تتحول لأرقام عربية
  ML.T = function (src) {
    if (src == null) return '';
    const s = String(src).replace(/\$([^$]+)\$/g, (m, a) => ML.math(a));
    return s.split(/(<[^>]*>)/).map(p => (p.charAt(0) === '<' ? p : arDig(p))).join('');
  };
  // نص عادي (لوصف الصور والجداول): تُحذف وسوم HTML فقط، وتبقى رموز المقارنة في الرياضيات
  ML.plain = src => arDig(String(src).split(/(\$[^$]+\$)/).map(p => (p.length > 1 && p.charAt(0) === '$' && p.charAt(p.length - 1) === '$') ? p.slice(1, -1) : p.replace(/<\/?[a-zA-Z][^<>]*>/g, ' ')).join('').replace(/>=/g, '≥').replace(/<=/g, '≤').replace(/\[\[(.+?)\/\/(.+?)\]\]/g, '$1/$2').replace(/\*/g, '×').replace(/\s+/g, ' ').trim());

  /* ---------- نموذج مجموعة الحل ---------- */
  const FLIP = ML.FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
  const TOG = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };
  const cmp = ML.cmp = function (x, op, y) {
    const e = 1e-9;
    switch (op) { case '<': return x < y - e; case '>': return x > y + e; case '<=': return x <= y + e; case '>=': return x >= y - e; }
    throw new Error('op ' + op);
  };
  // "x>11" ، "-5<=x<3" ، "x<-3|x>=2" ، "empty" ، "all"
  ML.sol = function (str) {
    str = String(str).replace(/\s+/g, '');
    if (str === 'empty') return { t: 'empty' };
    if (str === 'all') return { t: 'all' };
    let m;
    if (str.indexOf('|') >= 0) {
      const p = str.split('|'); const A = ML.sol(p[0]), B = ML.sol(p[1]);
      let L = A, R = B; if (A.op.charAt(0) === '>') { L = B; R = A; }
      return { t: 'or', a: L.v, aI: L.op === '<=', b: R.v, bI: R.op === '>=' };
    }
    if ((m = str.match(/^(-?[\d.]+)(<=?)x(<=?)(-?[\d.]+)$/))) return { t: 'and', lo: +m[1], loI: m[2] === '<=', hi: +m[4], hiI: m[3] === '<=' };
    if ((m = str.match(/^x(<=|>=|<|>)(-?[\d.]+)$/))) return { t: 'ray', op: m[1], v: +m[2] };
    throw new Error('bad sol ' + str);
  };
  ML.inSol = function (s, x) {
    const e = 1e-9;
    switch (s.t) {
      case 'empty': return false;
      case 'all': return true;
      case 'ray': return cmp(x, s.op, s.v);
      case 'and': return (s.loI ? x >= s.lo - e : x > s.lo + e) && (s.hiI ? x <= s.hi + e : x < s.hi - e);
      case 'or': return (s.aI ? x <= s.a + e : x < s.a - e) || (s.bI ? x >= s.b - e : x > s.b + e);
    }
    throw new Error('sol type');
  };
  ML.solKey = s => JSON.stringify(s.t === 'ray' ? [s.t, s.op, fmt(s.v)] : s.t === 'and' ? [s.t, fmt(s.lo), s.loI, fmt(s.hi), s.hiI] : s.t === 'or' ? [s.t, fmt(s.a), s.aI, fmt(s.b), s.bI] : [s.t]);
  // جملة المتباينة الناتجة (بدون أقواس المجموعة)
  ML.ineqSrc = function (s, v) {
    switch (s.t) {
      case 'empty': return '∅';
      case 'all': return v + ' عدد حقيقي';
      case 'ray': return v + ' ' + s.op + ' ' + fmt(s.v);
      case 'and': return fmt(s.lo) + ' ' + (s.loI ? '<=' : '<') + ' ' + v + ' ' + (s.hiI ? '<=' : '<') + ' ' + fmt(s.hi);
      case 'or': return v + ' ' + (s.aI ? '<=' : '<') + ' ' + fmt(s.a) + ' أو ' + v + ' ' + (s.bI ? '>=' : '>') + ' ' + fmt(s.b);
    }
  };
  ML.setSrc = (s, v) => (s.t === 'empty' ? '∅' : '{' + v + ' | ' + ML.ineqSrc(s, v) + '}');
  ML.setHTML = (s, v) => ML.math(ML.setSrc(s, v));
  ML.words = function (s, v) { // وصف لفظي قصير بعربية سليمة
    const n = x => arDig(fmt(x));
    const side = (x, op) => op === '>' ? 'كل الأعداد الأكبر من ' + n(x) : op === '<' ? 'كل الأعداد الأصغر من ' + n(x) : op === '>=' ? 'العدد ' + n(x) + ' وكل الأعداد الأكبر منه' : 'العدد ' + n(x) + ' وكل الأعداد الأصغر منه';
    switch (s.t) {
      case 'empty': return 'لا يوجد عدد يحقق المتباينة';
      case 'all': return 'جميع الأعداد الحقيقية';
      case 'ray': return side(s.v, s.op);
      case 'and': return (s.loI && s.hiI ? 'كل الأعداد من ' + n(s.lo) + ' إلى ' + n(s.hi) : 'كل الأعداد بين ' + n(s.lo) + ' و' + n(s.hi)) + (s.loI !== s.hiI ? (s.loI ? '، ومعها ' + n(s.lo) : '، ومعها ' + n(s.hi)) : '');
      case 'or': return side(s.a, s.aI ? '<=' : '<') + '، و' + side(s.b, s.bI ? '>=' : '>');
    }
  };

  /* ---------- خط الأعداد (SVG) ---------- */
  const STEPS = [0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  ML.nlGeom = function (pts, o) {
    o = o || {};
    let lo, hi;
    if (o.min != null) { lo = o.min; hi = o.max; } else if (pts.length) { lo = Math.min.apply(null, pts); hi = Math.max.apply(null, pts); } else { lo = -4; hi = 4; }
    let step = o.step;
    if (!step) {
      const span = Math.max(hi - lo, 0);
      const allInt = pts.every(p => Math.abs(p - Math.round(p)) < 1e-9), half = pts.every(p => Math.abs(p * 2 - Math.round(p * 2)) < 1e-9);
      const minStep = allInt ? 1 : half ? 0.5 : 0.25;
      step = STEPS.filter(st => st >= minStep).find(st => (span + 4 * st) / st <= 12) || 1000;
    }
    let a = Math.floor(lo / step) * step - 2 * step, b = Math.ceil(hi / step) * step + 2 * step;
    if (o.min != null) { a = Math.floor(o.min / step) * step; b = Math.ceil(o.max / step) * step; }
    while ((b - a) / step < 8) { a -= step; if ((b - a) / step < 8) b += step; }
    const W = o.w || 360, m = 22;
    const x = v => m + (v - a) / (b - a) * (W - 2 * m);
    const ticks = []; for (let t = a; t <= b + 1e-9; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
    return { a, b, step, W, m, x, ticks };
  };
  function lab(v) { const s = fmt(Math.abs(v)); return arDig(s) + (v < 0 ? '-' : ''); } // كتابة السالب كما في الكتب: ٣-
  ML.lab = lab;
  ML.nl = function (s, o) {
    o = o || {};
    const pts = s.t === 'ray' ? [s.v] : s.t === 'and' ? [s.lo, s.hi] : s.t === 'or' ? [s.a, s.b] : [];
    const g = ML.nlGeom(pts.concat(o.extra || []), o);
    const W = g.W, H = 62, y = 24, x = g.x;
    let out = '<svg class="nl" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc('تمثيل ' + ML.plain(ML.setSrc(s, o.v || 'س'))) + '">';
    out += '<line class="nl-ax" x1="6" y1="' + y + '" x2="' + (W - 6) + '" y2="' + y + '"/>';
    out += '<path class="nl-axh" d="M2 ' + y + ' l9 -5 v10 z M' + (W - 2) + ' ' + y + ' l-9 -5 v10 z"/>';
    const dense = g.ticks.length > 13;
    const near = v => pts.some(p => Math.abs(p - v) < g.step * 0.55 && Math.abs(p - v) > 1e-9);
    g.ticks.forEach((t, i) => {
      out += '<line class="nl-tk" x1="' + x(t).toFixed(1) + '" y1="' + (y - 6) + '" x2="' + x(t).toFixed(1) + '" y2="' + (y + 6) + '"/>';
      if ((!dense || i % 2 === 0) && !near(t)) out += '<text class="nl-lb" x="' + x(t).toFixed(1) + '" y="' + (y + 24) + '">' + lab(t) + '</text>';
    });
    pts.forEach(p => { if (!g.ticks.some(t => Math.abs(t - p) < 1e-9)) out += '<line class="nl-tk" x1="' + x(p).toFixed(1) + '" y1="' + (y - 6) + '" x2="' + x(p).toFixed(1) + '" y2="' + (y + 6) + '"/>'; if (!g.ticks.some(t => Math.abs(t - p) < 1e-9) || (dense && g.ticks.indexOf(p) % 2 === 1)) out += '<text class="nl-lb nl-lbp" x="' + x(p).toFixed(1) + '" y="' + (y + 24) + '">' + lab(p) + '</text>'; });
    const L = 8, R = W - 8;
    const seg = (x1, x2) => '<line class="nl-sh" x1="' + x1.toFixed(1) + '" y1="' + y + '" x2="' + x2.toFixed(1) + '" y2="' + y + '"/>';
    const arR = '<path class="nl-shh" d="M' + (R + 2) + ' ' + y + ' l-12 -7 v14 z"/>';
    const arL = '<path class="nl-shh" d="M' + (L - 2) + ' ' + y + ' l12 -7 v14 z"/>';
    const dot = (v, inc) => '<circle class="' + (inc ? 'nl-pf' : 'nl-po') + '" cx="' + x(v).toFixed(1) + '" cy="' + y + '" r="6.5"/>';
    if (s.t === 'all') out += seg(L + 8, R - 8) + arL + arR;
    else if (s.t === 'ray') { out += (s.op.charAt(0) === '>' ? seg(x(s.v), R - 8) + arR : seg(L + 8, x(s.v)) + arL) + dot(s.v, s.op.length === 2); }
    else if (s.t === 'and') out += seg(x(s.lo), x(s.hi)) + dot(s.lo, s.loI) + dot(s.hi, s.hiI);
    else if (s.t === 'or') out += seg(L + 8, x(s.a)) + arL + seg(x(s.b), R - 8) + arR + dot(s.a, s.aI) + dot(s.b, s.bI);
    if (o.mark != null) out += '<circle class="nl-mk" cx="' + x(o.mark).toFixed(1) + '" cy="' + y + '" r="3.5"/>';
    return out + '</svg>';
  };

  /* ---------- كتابة العبارات ---------- */
  const VARS = ML.VARS = ['س', 'ص', 'ع', 'ن', 'ك', 'م', 'ر', 'ل', 'ت', 'ف', 'ق', 'ب'];
  const term = ML.term = (a, v) => (a === 1 ? v : a === -1 ? '-' + v : fmt(a) + v);
  const lin = ML.lin = function (a, b, v) {
    if (a === 0) return fmt(b);
    let s = term(a, v);
    if (b > 0) s += ' + ' + fmt(b); else if (b < 0) s += ' - ' + fmt(-b);
    return s;
  };
  const absX = (k, c, v) => '|' + lin(k, c, v) + '|';
  const st = (m, r) => ({ m: m, r: r || '' });
  const opName = op => ({ '<': 'أصغر من', '>': 'أكبر من', '<=': 'أصغر من أو يساوي', '>=': 'أكبر من أو يساوي' })[op];
  ML.opName = opName;

  /* ---------- مولّدات التمارين ---------- */
  const gen = ML.gen = {};
  const RAYOPS = ['<', '>', '<=', '>='];
  function done(o) { o.final = o.sol; return o; }

  // التجربة ١: الجمع والطرح
  gen.e1 = function (r, type) {
    const v = pick(r, VARS), op = pick(r, RAYOPS);
    type = type || pick(r, ['add', 'sub', 'const', 'right', 'both']);
    let q, steps, sol, pred, hint;
    if (type === 'add') {
      const a = ri(r, 2, 15), b = nz(r, -12, 20), ans = b - a;
      q = v + ' + ' + a + ' ' + op + ' ' + fmt(b);
      steps = [st(v + ' + ' + a + ' - ' + a + ' ' + op + ' ' + fmt(b) + ' - ' + a, 'اطرحي ' + arDig(a) + ' من الطرفين'), st(v + ' ' + op + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: op, v: ans }; pred = x => cmp(x + a, op, b);
      hint = 'العملية التي تلغي إضافة ' + arDig(a) + ' هي طرح ' + arDig(a) + ' من الطرفين.';
    } else if (type === 'sub') {
      const a = ri(r, 2, 15), b = nz(r, -15, 15), ans = b + a;
      q = v + ' - ' + a + ' ' + op + ' ' + fmt(b);
      steps = [st(v + ' - ' + a + ' + ' + a + ' ' + op + ' ' + fmt(b) + ' + ' + a, 'أضيفي ' + arDig(a) + ' إلى الطرفين'), st(v + ' ' + op + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: op, v: ans }; pred = x => cmp(x - a, op, b);
      hint = 'لإلغاء طرح ' + arDig(a) + ' أضيفي ' + arDig(a) + ' إلى الطرفين.';
    } else if (type === 'const') {
      const a = ri(r, 3, 18), b = nz(r, -10, 25), ans = b - a;
      q = a + ' + ' + v + ' ' + op + ' ' + fmt(b);
      steps = [st(a + ' + ' + v + ' - ' + a + ' ' + op + ' ' + fmt(b) + ' - ' + a, 'اطرحي ' + arDig(a) + ' من الطرفين'), st(v + ' ' + op + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: op, v: ans }; pred = x => cmp(a + x, op, b);
      hint = 'ترتيب الجمع لا يهم: ' + arDig(a) + ' + ' + v + ' هي نفسها ' + v + ' + ' + arDig(a) + '.';
    } else if (type === 'right') {
      const a = nz(r, -9, 12), b = nz(r, -10, 20), ans = b - a;
      q = fmt(b) + ' ' + op + ' ' + lin(1, a, v);
      steps = [st(fmt(b) + ' ' + (a > 0 ? '- ' + a : '+ ' + (-a)) + ' ' + op + ' ' + lin(1, a, v) + ' ' + (a > 0 ? '- ' + a : '+ ' + (-a)), (a > 0 ? 'اطرحي ' + arDig(a) + ' من' : 'أضيفي ' + arDig(-a) + ' إلى') + ' الطرفين'), st(fmt(ans) + ' ' + op + ' ' + v, 'بسّطي'), st(v + ' ' + FLIP[op] + ' ' + fmt(ans), 'اكتبي المتغير أولاً (اقلبي الجملة كاملة)')];
      sol = { t: 'ray', op: FLIP[op], v: ans }; pred = x => cmp(b, op, x + a);
      hint = 'بعد عزل المتغير اكتبيه أولاً: $5 < ' + v + '$ تعني $' + v + ' > 5$.';
    } else { // both
      const k = ri(r, 2, 6), a = nz(r, -12, 12), b = nz(r, -12, 12), ans = b - a;
      q = lin(k + 1, a, v) + ' ' + op + ' ' + lin(k, b, v);
      steps = [st(lin(k + 1, a, v) + ' - ' + k + v + ' ' + op + ' ' + lin(k, b, v) + ' - ' + k + v, 'اطرحي ' + arDig(k) + v + ' من الطرفين'), st(lin(1, a, v) + ' ' + op + ' ' + fmt(b), 'بسّطي'), st(v + ' ' + op + ' ' + fmt(ans), (a > 0 ? 'اطرحي ' + arDig(a) + ' من' : 'أضيفي ' + arDig(-a) + ' إلى') + ' الطرفين')];
      sol = { t: 'ray', op: op, v: ans }; pred = x => cmp((k + 1) * x + a, op, k * x + b);
      hint = 'اجمعي حدود المتغير في طرف واحد أولاً بطرح ' + arDig(k) + v + ' من الطرفين.';
    }
    return done({ q, v, sol, steps, pred, hint, type });
  };

  // التجربة ٢: الضرب والقسمة
  gen.e2 = function (r, type) {
    const v = pick(r, VARS), op = pick(r, RAYOPS);
    type = type || pick(r, ['pos', 'neg', 'divp', 'divn', 'frac']);
    let q, steps, sol, pred, hint;
    if (type === 'pos' || type === 'neg') {
      const a = type === 'pos' ? ri(r, 2, 9) : -ri(r, 2, 9), ans = nz(r, -12, 12), b = a * ans;
      const nop = a > 0 ? op : FLIP[op];
      q = term(a, v) + ' ' + op + ' ' + fmt(b);
      steps = [st('[[' + term(a, v) + '//' + fmt(a) + ']] ' + nop + ' [[' + fmt(b) + '//' + fmt(a) + ']]', 'اقسمي الطرفين على ' + arDig(fmt(a)) + (a > 0 ? ' (عدد موجب: تبقى الإشارة كما هي)' : ' (عدد سالب: اقلبي الإشارة)')), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp(a * x, op, b);
      hint = a > 0 ? 'اقسمي على ' + arDig(a) + '، وبما أنه موجب لا تتغير الإشارة.' : 'معامل المتغير سالب؛ عند القسمة عليه تنقلب الإشارة.';
    } else if (type === 'divp' || type === 'divn') {
      const a = ri(r, 2, 8), b = nz(r, -9, 10), neg = type === 'divn';
      const nop = neg ? FLIP[op] : op, ans = neg ? -a * b : a * b;
      q = (neg ? '-' : '') + '[[' + v + '//' + a + ']] ' + op + ' ' + fmt(b);
      steps = [st((neg ? '-' : '') + '[[' + v + '//' + a + ']] * ' + (neg ? '(-' + a + ')' : a) + ' ' + nop + ' ' + fmt(b) + ' * ' + (neg ? '(-' + a + ')' : a), 'اضربي الطرفين في ' + (neg ? arDig('-' + a) + ' واقلبي الإشارة' : arDig(a))), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp((neg ? -x : x) / a, op, b);
      hint = 'للتخلص من القسمة على ' + arDig(a) + ' اضربي الطرفين في ' + (neg ? arDig('-' + a) + '، ولأنه سالب تنقلب الإشارة.' : arDig(a) + '.');
    } else { // frac
      const pairs = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 7], [4, 7]];
      const pq = pick(r, pairs), p = pq[0], qd = pq[1], neg = r() < 0.4, k = nz(r, -5, 6), b = p * k, ans = neg ? -qd * k : qd * k;
      const nop = neg ? FLIP[op] : op;
      q = (neg ? '-' : '') + '[[' + p + '//' + qd + ']]' + v + ' ' + op + ' ' + fmt(b);
      steps = [st(v + ' ' + nop + ' ' + fmt(b) + ' * ' + (neg ? '(-[[' + qd + '//' + p + ']])' : '[[' + qd + '//' + p + ']]'), 'اضربي الطرفين في مقلوب المعامل ' + (neg ? '(وهو سالب: اقلبي الإشارة)' : '')), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp((neg ? -p : p) * x / qd, op, b);
      hint = 'اضربي في مقلوب الكسر ' + arDig(qd) + '/' + arDig(p) + (neg ? ' مع الإشارة السالبة، فتنقلب إشارة المتباينة.' : '.');
    }
    return done({ q, v, sol, steps, pred, hint, type });
  };

  // التجربة ٣: متعددة الخطوات
  gen.e3 = function (r, type) {
    const v = pick(r, VARS), op = pick(r, RAYOPS);
    type = type || pick(r, ['two', 'cfirst', 'dist', 'both', 'both', 'special']);
    let q, steps, sol, pred, hint;
    const divStep = (a, rhs, nop) => st('[[' + term(a, v) + '//' + fmt(a) + ']] ' + nop + ' [[' + fmt(rhs) + '//' + fmt(a) + ']]', 'اقسمي الطرفين على ' + arDig(fmt(a)) + (a < 0 ? ' واقلبي الإشارة' : ''));
    const addStep = (b, left, right) => st(left + ' ' + (b > 0 ? '- ' + b : '+ ' + (-b)) + ' ' + op + ' ' + right + ' ' + (b > 0 ? '- ' + b : '+ ' + (-b)), (b > 0 ? 'اطرحي ' + arDig(b) + ' من' : 'أضيفي ' + arDig(-b) + ' إلى') + ' الطرفين');
    if (type === 'two') {
      const a = pick(r, [2, 3, 4, 5, 6, 7, 8, -2, -3, -4, -5, -6]), ans = nz(r, -10, 10), b = nz(r, -15, 15), c = a * ans + b;
      const nop = a > 0 ? op : FLIP[op];
      q = lin(a, b, v) + ' ' + op + ' ' + fmt(c);
      steps = [addStep(b, lin(a, b, v), fmt(c)), st(term(a, v) + ' ' + op + ' ' + fmt(c - b), 'بسّطي'), divStep(a, c - b, nop), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp(a * x + b, op, c);
      hint = 'تخلّصي من الثابت أولاً، ثم من معامل المتغير' + (a < 0 ? '، وانتبهي: المعامل سالب.' : '.');
    } else if (type === 'cfirst') {
      const k = ri(r, 2, 7), b = ri(r, 3, 20), ans = nz(r, -9, 9), c = b - k * ans, nop = FLIP[op];
      q = b + ' - ' + k + v + ' ' + op + ' ' + fmt(c);
      steps = [st(b + ' - ' + k + v + ' - ' + b + ' ' + op + ' ' + fmt(c) + ' - ' + b, 'اطرحي ' + arDig(b) + ' من الطرفين'), st('-' + k + v + ' ' + op + ' ' + fmt(c - b), 'بسّطي'), divStep(-k, c - b, nop), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp(b - k * x, op, c);
      hint = 'معامل ' + v + ' هنا هو ' + arDig('-' + k) + '؛ ستنقلب الإشارة عند القسمة عليه.';
    } else if (type === 'dist') {
      const a = pick(r, [2, 3, 4, 5, 6, -2, -3, -4]), b = nz(r, -8, 8), ans = nz(r, -9, 9), c = a * (ans + b), nop = a > 0 ? op : FLIP[op];
      q = fmt(a) + '(' + lin(1, b, v) + ') ' + op + ' ' + fmt(c);
      steps = [st(lin(a, a * b, v) + ' ' + op + ' ' + fmt(c), 'وزّعي ' + arDig(fmt(a)) + ' على ما بين القوسين'), st(term(a, v) + ' ' + op + ' ' + fmt(c - a * b), (a * b > 0 ? 'اطرحي ' + arDig(a * b) + ' من' : 'أضيفي ' + arDig(-a * b) + ' إلى') + ' الطرفين'), divStep(a, c - a * b, nop), st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')];
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp(a * (x + b), op, c);
      hint = 'ابدئي بخاصية التوزيع لفك القوسين.';
    } else if (type === 'both') {
      let a, c; do { a = nz(r, -6, 9); c = nz(r, -6, 9); } while (a === c);
      const ans = nz(r, -9, 9), b = nz(r, -12, 12), d = (a - c) * ans + b, k = a - c, nop = k > 0 ? op : FLIP[op];
      q = lin(a, b, v) + ' ' + op + ' ' + lin(c, d, v);
      steps = [st(lin(k, b, v) + ' ' + op + ' ' + fmt(d), (c > 0 ? 'اطرحي ' + arDig(term(c, v)) + ' من' : 'أضيفي ' + arDig(term(-c, v)) + ' إلى') + ' الطرفين'), st(term(k, v) + ' ' + op + ' ' + fmt(d - b), (b > 0 ? 'اطرحي ' + arDig(b) + ' من' : 'أضيفي ' + arDig(-b) + ' إلى') + ' الطرفين')];
      if (k !== 1) { steps.push(divStep(k, d - b, nop)); steps.push(st(v + ' ' + nop + ' ' + fmt(ans), 'بسّطي')); }
      sol = { t: 'ray', op: nop, v: ans }; pred = x => cmp(a * x + b, op, c * x + d);
      hint = 'اجمعي حدود المتغير في طرف، والأعداد في الطرف الآخر.';
    } else { // special: ∅ أو كل الأعداد
      const a = pick(r, [2, 3, 4, 5]), b = nz(r, -9, 9);
      let d; do { d = nz(r, -9, 9); } while (d === a * b);
      q = fmt(a) + '(' + lin(1, b, v) + ') ' + op + ' ' + lin(a, d, v);
      const truth = cmp(a * b, op, d);
      steps = [st(lin(a, a * b, v) + ' ' + op + ' ' + lin(a, d, v), 'وزّعي'), st(fmt(a * b) + ' ' + op + ' ' + fmt(d), 'اطرحي ' + arDig(a) + v + ' من الطرفين فيختفي المتغير'), st(truth ? 'all' : 'empty', truth ? 'العبارة صحيحة دائماً، فالحل جميع الأعداد الحقيقية' : 'العبارة خاطئة دائماً، فلا يوجد حل')];
      steps[2].m = truth ? v + ' عدد حقيقي' : '∅';
      sol = truth ? { t: 'all' } : { t: 'empty' }; pred = x => cmp(a * (x + b), op, a * x + d);
      hint = 'بعد التوزيع والتبسيط قد يختفي المتغير؛ عندها انظري هل العبارة الباقية صحيحة أم خاطئة.';
    }
    return done({ q, v, sol, steps, pred, hint, type });
  };

  // التجربة ٤: المتباينات المركبة
  gen.e4 = function (r, type) {
    const v = pick(r, VARS);
    type = type || pick(r, ['andAdd', 'andMul', 'andNeg', 'or', 'or', 'none']);
    let q, steps, sol, pred, hint;
    const o1 = pick(r, ['<', '<=']), o2 = pick(r, ['<', '<=']);
    if (type === 'andAdd') {
      const L = ri(r, -9, 5), H = L + ri(r, 2, 9), a = nz(r, -9, 9), lo = L + a, hi = H + a;
      q = fmt(lo) + ' ' + o1 + ' ' + lin(1, a, v) + ' ' + o2 + ' ' + fmt(hi);
      const s1 = a > 0 ? ' - ' + a : ' + ' + (-a);
      steps = [st(fmt(lo) + s1 + ' ' + o1 + ' ' + lin(1, a, v) + s1 + ' ' + o2 + ' ' + fmt(hi) + s1, (a > 0 ? 'اطرحي ' + arDig(a) + ' من' : 'أضيفي ' + arDig(-a) + ' إلى') + ' الأجزاء الثلاثة'), st(fmt(L) + ' ' + o1 + ' ' + v + ' ' + o2 + ' ' + fmt(H), 'بسّطي')];
      sol = { t: 'and', lo: L, loI: o1 === '<=', hi: H, hiI: o2 === '<=' }; pred = x => cmp(lo, o1, x + a) && cmp(x + a, o2, hi);
      hint = 'ما تفعلينه بجزء تفعلينه بالأجزاء الثلاثة معاً.';
    } else if (type === 'andMul') {
      const k = ri(r, 2, 5), L = ri(r, -6, 3), H = L + ri(r, 2, 6), a = nz(r, -7, 7), lo = k * L + a, hi = k * H + a;
      q = fmt(lo) + ' ' + o1 + ' ' + lin(k, a, v) + ' ' + o2 + ' ' + fmt(hi);
      const s1 = a > 0 ? ' - ' + a : ' + ' + (-a);
      steps = [st(fmt(lo - a) + ' ' + o1 + ' ' + term(k, v) + ' ' + o2 + ' ' + fmt(hi - a), (a > 0 ? 'اطرحي ' + arDig(a) + ' من' : 'أضيفي ' + arDig(-a) + ' إلى') + ' الأجزاء الثلاثة'), st('[[' + fmt(lo - a) + '//' + k + ']] ' + o1 + ' [[' + term(k, v) + '//' + k + ']] ' + o2 + ' [[' + fmt(hi - a) + '//' + k + ']]', 'اقسمي الأجزاء الثلاثة على ' + arDig(k)), st(fmt(L) + ' ' + o1 + ' ' + v + ' ' + o2 + ' ' + fmt(H), 'بسّطي')];
      void s1;
      sol = { t: 'and', lo: L, loI: o1 === '<=', hi: H, hiI: o2 === '<=' }; pred = x => cmp(lo, o1, k * x + a) && cmp(k * x + a, o2, hi);
      hint = 'تخلّصي من الثابت في الوسط، ثم اقسمي الأجزاء الثلاثة على المعامل.';
    } else if (type === 'andNeg') {
      const k = ri(r, 2, 4), L = ri(r, -6, 3), H = L + ri(r, 2, 6), a = nz(r, -6, 9), lo = a - k * H, hi = a - k * L;
      q = fmt(lo) + ' ' + o1 + ' ' + a + ' - ' + k + v + ' ' + o2 + ' ' + fmt(hi);
      steps = [st(fmt(lo - a) + ' ' + o1 + ' -' + k + v + ' ' + o2 + ' ' + fmt(hi - a), (a > 0 ? 'اطرحي ' + arDig(a) + ' من' : 'أضيفي ' + arDig(-a) + ' إلى') + ' الأجزاء الثلاثة'), st(fmt(H) + ' ' + FLIP[o1] + ' ' + v + ' ' + FLIP[o2] + ' ' + fmt(L), 'اقسمي على ' + arDig('-' + k) + ' واقلبي الإشارتين'), st(fmt(L) + ' ' + o2 + ' ' + v + ' ' + o1 + ' ' + fmt(H), 'أعيدي الترتيب من الأصغر إلى الأكبر')];
      sol = { t: 'and', lo: L, loI: o2 === '<=', hi: H, hiI: o1 === '<=' }; pred = x => cmp(lo, o1, a - k * x) && cmp(a - k * x, o2, hi);
      hint = 'القسمة على عدد سالب تقلب الإشارتين معاً، ثم رتّبي الأعداد من الأصغر.';
    } else if (type === 'or') {
      const A = ri(r, -9, 2), B = A + ri(r, 2, 8), k1 = pick(r, [1, 2, 3]), a = nz(r, -8, 8), b = k1 * A + a, c = ri(r, 1, 9), d = B - c;
      const p1 = pick(r, ['<', '<=']), p2 = pick(r, ['>', '>=']);
      q = lin(k1, a, v) + ' ' + p1 + ' ' + fmt(b) + ' أو ' + lin(1, -c, v) + ' ' + p2 + ' ' + fmt(d);
      steps = [st(term(k1, v) + ' ' + p1 + ' ' + fmt(b - a) + ' أو ' + v + ' ' + p2 + ' ' + fmt(B), 'حلّي كل متباينة وحدها')];
      if (k1 !== 1) steps.push(st(v + ' ' + p1 + ' ' + fmt(A) + ' أو ' + v + ' ' + p2 + ' ' + fmt(B), 'اقسمي الأولى على ' + arDig(k1)));
      steps.push(st(ML.setSrc({ t: 'or', a: A, aI: p1 === '<=', b: B, bI: p2 === '>=' }, v), 'الحل هو اتحاد المجموعتين'));
      sol = { t: 'or', a: A, aI: p1 === '<=', b: B, bI: p2 === '>=' }; pred = x => cmp(k1 * x + a, p1, b) || cmp(x - c, p2, d);
      hint = 'مع «أو» يكفي أن يتحقق أحد الشرطين: الحل اتحاد الحلّين.';
    } else { // none: «و» بلا تقاطع أو «أو» تغطي كل الأعداد
      const A = ri(r, -6, 4), B = A + ri(r, 2, 6), a = nz(r, -7, 7);
      if (r() < 0.5) {
        q = lin(1, a, v) + ' < ' + fmt(A + a) + ' و ' + v + ' > ' + fmt(B);
        steps = [st(v + ' < ' + fmt(A) + ' و ' + v + ' > ' + fmt(B), 'حلّي الأولى'), st('∅', 'لا يوجد عدد أصغر من ' + arDig(fmt(A)) + ' وأكبر من ' + arDig(fmt(B)) + ' في الوقت نفسه')];
        sol = { t: 'empty' }; pred = x => x + a < A + a && x > B;
        hint = 'ارسمي الحلّين على خط واحد: هل يوجد جزء مشترك؟';
      } else {
        q = lin(1, a, v) + ' < ' + fmt(B + a) + ' أو ' + v + ' > ' + fmt(A);
        steps = [st(v + ' < ' + fmt(B) + ' أو ' + v + ' > ' + fmt(A), 'حلّي الأولى'), st(v + ' عدد حقيقي', 'كل عدد يحقق أحد الشرطين على الأقل، فالاتحاد يغطي خط الأعداد كله')];
        sol = { t: 'all' }; pred = x => x + a < B + a || x > A;
        hint = 'مع «أو»: إذا غطّى الحلان خط الأعداد كله فالحل جميع الأعداد الحقيقية.';
      }
    }
    return done({ q, v, sol, steps, pred, hint, type });
  };

  // التجربة ٥: القيمة المطلقة
  gen.e5 = function (r, type) {
    const v = pick(r, VARS);
    type = type || pick(r, ['lt', 'gt', 'lt', 'gt', 'coef', 'neg']);
    let q, steps, sol, pred, hint;
    if (type === 'lt') {
      const c = ri(r, -8, 8), rad = ri(r, 1, 9), op = pick(r, ['<', '<=']), inn = lin(1, -c, v);
      q = '|' + inn + '| ' + op + ' ' + rad;
      steps = [st('-' + rad + ' ' + op + ' ' + inn + ' ' + op + ' ' + rad, ''), st(fmt(c - rad) + ' ' + op + ' ' + v + ' ' + op + ' ' + fmt(c + rad), c === 0 ? 'النتيجة' : (c > 0 ? 'أضيفي ' + arDig(c) + ' إلى' : 'اطرحي ' + arDig(-c) + ' من') + ' الأجزاء الثلاثة')];
      steps[0].r = 'القيمة المطلقة ' + (op === '<' ? 'أصغر من' : 'أصغر من أو تساوي') + ' ' + arDig(rad) + ': متباينة مركبة بـ«و»';
      sol = { t: 'and', lo: c - rad, loI: op === '<=', hi: c + rad, hiI: op === '<=' }; pred = x => cmp(Math.abs(x - c), op, rad);
      hint = 'المسافة بين ' + v + ' و' + arDig(fmt(c)) + ' أقل من ' + arDig(rad) + ': الأعداد قريبة من ' + arDig(fmt(c)) + '.';
    } else if (type === 'gt') {
      const c = ri(r, -8, 8), rad = ri(r, 1, 9), op = pick(r, ['>', '>=']), inn = lin(1, c, v), lop = FLIP[op];
      q = '|' + inn + '| ' + op + ' ' + rad;
      steps = [st(inn + ' ' + lop + ' -' + rad + ' أو ' + inn + ' ' + op + ' ' + rad, 'القيمة المطلقة ' + (op === '>' ? 'أكبر من' : 'أكبر من أو تساوي') + ' ' + arDig(rad) + ': متباينة مركبة بـ«أو»'), st(v + ' ' + lop + ' ' + fmt(-rad - c) + ' أو ' + v + ' ' + op + ' ' + fmt(rad - c), c === 0 ? 'النتيجة' : (c > 0 ? 'اطرحي ' + arDig(c) + ' من' : 'أضيفي ' + arDig(-c) + ' إلى') + ' الطرفين في كل منهما')];
      sol = { t: 'or', a: -rad - c, aI: op === '>=', b: rad - c, bI: op === '>=' }; pred = x => cmp(Math.abs(x + c), op, rad);
      hint = 'الأعداد البعيدة عن ' + arDig(fmt(-c)) + ' مسافة أكبر من ' + arDig(rad) + ' تقع في جهتين: الحل اتحاد.';
    } else if (type === 'coef') {
      const cs = c => (c > 0 ? 'اطرحي ' + arDig(fmt(c)) + ' من' : c < 0 ? 'أضيفي ' + arDig(fmt(-c)) + ' إلى' : 'لا يوجد ثابت يُطرح في');
      const k = pick(r, [2, 3]); let L, H;
      do { L = ri(r, -6, 4); H = L + ri(r, 2, 8); } while (k === 3 && (L + H) % 2 !== 0);
      const c = -k * (L + H) / 2, rad = k * (H - L) / 2, op = pick(r, ['<', '<=', '>', '>=']), inn = lin(k, c, v);
      q = '|' + inn + '| ' + op + ' ' + fmt(rad);
      if (op.charAt(0) === '<') {
        steps = [st('-' + fmt(rad) + ' ' + op + ' ' + inn + ' ' + op + ' ' + fmt(rad), 'اكتبيها متباينة مركبة بـ«و»'), st(fmt(-rad - c) + ' ' + op + ' ' + term(k, v) + ' ' + op + ' ' + fmt(rad - c), cs(c) + ' الأجزاء الثلاثة'), st(fmt(L) + ' ' + op + ' ' + v + ' ' + op + ' ' + fmt(H), 'اقسمي على ' + arDig(k))];
        sol = { t: 'and', lo: L, loI: op === '<=', hi: H, hiI: op === '<=' };
      } else {
        const lop = FLIP[op];
        steps = [st(inn + ' ' + lop + ' -' + fmt(rad) + ' أو ' + inn + ' ' + op + ' ' + fmt(rad), 'اكتبيها متباينة مركبة بـ«أو»'), st(term(k, v) + ' ' + lop + ' ' + fmt(-rad - c) + ' أو ' + term(k, v) + ' ' + op + ' ' + fmt(rad - c), cs(c) + ' الطرفين'), st(v + ' ' + lop + ' ' + fmt(L) + ' أو ' + v + ' ' + op + ' ' + fmt(H), 'اقسمي على ' + arDig(k))];
        sol = { t: 'or', a: L, aI: op === '>=', b: H, bI: op === '>=' };
      }
      pred = x => cmp(Math.abs(k * x + c), op, rad);
      hint = 'حوّليها أولاً إلى متباينة مركبة، ثم حلّي كما تعلمتِ في التجربة الرابعة.';
    } else { // neg
      const c = nz(r, -7, 7), rad = ri(r, 1, 8), inn = lin(1, c, v);
      if (r() < 0.5) {
        q = '|' + inn + '| < -' + rad;
        steps = [st('∅', 'القيمة المطلقة لا تكون سالبة أبداً، فلا يمكن أن تكون أصغر من ' + arDig('-' + rad))];
        sol = { t: 'empty' }; pred = x => Math.abs(x + c) < -rad;
      } else {
        const op = pick(r, ['>', '>=']);
        q = '|' + inn + '| ' + op + ' -' + rad;
        steps = [st(v + ' عدد حقيقي', 'القيمة المطلقة دائماً صفر أو موجبة، فهي أكبر من أي عدد سالب')];
        sol = { t: 'all' }; pred = x => cmp(Math.abs(x + c), op, -rad);
      }
      hint = 'تذكّري: القيمة المطلقة مسافة، والمسافة لا تكون سالبة.';
    }
    return done({ q, v, sol, steps, pred, hint, type });
  };

  /* ---------- خيارات الاختيار من متعدد ---------- */
  ML.options = function (r, sol, v) {
    const C = ML.solKey(sol), out = [{ s: sol, ok: true }], seen = {}; seen[C] = 1;
    const c = [];
    if (sol.t === 'ray') {
      c.push({ t: 'ray', op: FLIP[sol.op], v: sol.v }, { t: 'ray', op: TOG[sol.op], v: sol.v }, { t: 'ray', op: sol.op, v: sol.v === 0 ? 2 : -sol.v }, { t: 'ray', op: FLIP[TOG[sol.op]], v: sol.v }, { t: 'ray', op: sol.op, v: sol.v + pick(r, [2, 3, 4, -2, -3]) });
    } else if (sol.t === 'and') {
      c.push({ t: 'or', a: sol.lo, aI: !sol.loI, b: sol.hi, bI: !sol.hiI }, { t: 'and', lo: sol.lo, loI: !sol.loI, hi: sol.hi, hiI: !sol.hiI }, { t: 'and', lo: -sol.hi, loI: sol.hiI, hi: -sol.lo, hiI: sol.loI }, { t: 'and', lo: sol.lo - 2, loI: sol.loI, hi: sol.hi + 2, hiI: sol.hiI }, { t: 'and', lo: sol.lo, loI: sol.loI, hi: sol.hi, hiI: !sol.hiI });
    } else if (sol.t === 'or') {
      c.push({ t: 'and', lo: sol.a, loI: !sol.aI, hi: sol.b, hiI: !sol.bI }, { t: 'or', a: sol.a, aI: !sol.aI, b: sol.b, bI: !sol.bI }, { t: 'or', a: -sol.b, aI: sol.bI, b: -sol.a, bI: sol.aI }, { t: 'or', a: sol.a - 2, aI: sol.aI, b: sol.b + 2, bI: sol.bI });
    } else {
      const n = ri(r, 1, 6);
      c.push({ t: sol.t === 'empty' ? 'all' : 'empty' }, { t: 'ray', op: '>', v: n }, { t: 'ray', op: '<', v: -n }, { t: 'and', lo: -n, loI: false, hi: n, hiI: false });
    }
    ML.shuffle(r, c).forEach(s => { const k = ML.solKey(s); if (out.length < 4 && !seen[k] && !(s.t === 'and' && s.lo >= s.hi) && !(s.t === 'or' && s.a >= s.b)) { seen[k] = 1; out.push({ s: s, ok: false }); } });
    let g = 1; while (out.length < 4) { const s = { t: 'ray', op: pick(r, RAYOPS), v: (sol.v || 0) + g * 5 }; const k = ML.solKey(s); if (!seen[k]) { seen[k] = 1; out.push({ s: s, ok: false }); } g++; }
    return ML.shuffle(r, out).map(o => ({ html: ML.setHTML(o.s, v), src: ML.setSrc(o.s, v), ok: o.ok, s: o.s }));
  };

  /* ---------- دمج متباينتين بـ«و» / «أو» (لأداة التقاطع والاتحاد) ---------- */
  ML.combine = function (r1, r2, conn) {
    const L = [r1, r2].filter(r => r.op.charAt(0) === '<'), R = [r1, r2].filter(r => r.op.charAt(0) === '>');
    const tighter = (A, B, left) => { if (!A) return B; if (!B) return A; if (A.v === B.v) return (A.op.length === 1 ? A : B); return left ? (A.v < B.v ? A : B) : (A.v > B.v ? A : B); };
    const looser = (A, B, left) => { if (!A) return B; if (!B) return A; if (A.v === B.v) return (A.op.length === 2 ? A : B); return left ? (A.v > B.v ? A : B) : (A.v < B.v ? A : B); };
    if (conn === 'and') {
      const lft = L.reduce((a, b) => tighter(a, b, true), null), rgt = R.reduce((a, b) => tighter(a, b, false), null);
      if (lft && rgt) {
        if (rgt.v > lft.v || (rgt.v === lft.v && !(rgt.op === '>=' && lft.op === '<='))) return { t: 'empty' };
        if (rgt.v === lft.v) return { t: 'and', lo: rgt.v, loI: true, hi: lft.v, hiI: true };
        return { t: 'and', lo: rgt.v, loI: rgt.op === '>=', hi: lft.v, hiI: lft.op === '<=' };
      }
      const one = lft || rgt; return { t: 'ray', op: one.op, v: one.v };
    }
    const lft = L.reduce((a, b) => looser(a, b, true), null), rgt = R.reduce((a, b) => looser(a, b, false), null);
    if (lft && rgt) {
      if (lft.v > rgt.v || (lft.v === rgt.v && (lft.op === '<=' || rgt.op === '>='))) return { t: 'all' };
      return { t: 'or', a: lft.v, aI: lft.op === '<=', b: rgt.v, bI: rgt.op === '>=' };
    }
    const one = lft || rgt; return { t: 'ray', op: one.op, v: one.v };
  };

  /* ---------- بطاقات الجبر (SVG) ---------- */
  // side: [{k:'x'|'u', s:1|-1, gone?:bool, add?:bool}]
  ML.tiles = function (right, left, op) {
    const W = 360, H = 150, mid = W / 2;
    let out = '<svg class="tiles" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="بطاقات الجبر">';
    out += '<rect class="tl-mat" x="4" y="4" width="' + (W - 8) + '" height="' + (H - 8) + '" rx="14"/>';
    out += '<line class="tl-div" x1="' + mid + '" y1="14" x2="' + mid + '" y2="' + (H - 14) + '"/>';
    const VIS = { '>': '<', '<': '>', '>=': '≤', '<=': '≥' };
    out += '<circle class="tl-opbg" cx="' + mid + '" cy="' + H / 2 + '" r="17"/><text class="tl-op" x="' + mid + '" y="' + (H / 2 + 8) + '">' + VIS[op] + '</text>';
    const draw = (arr, x0, x1) => { // الترتيب من اليمين إلى اليسار ليوافق قراءة العبارة
      let s = '';
      const xs = arr.filter(t => t.k === 'x'), us = arr.filter(t => t.k === 'u');
      const cls = t => 'tl ' + (t.k === 'x' ? (t.s > 0 ? 'tl-xp' : 'tl-xn') : (t.s > 0 ? 'tl-up' : 'tl-un')) + (t.gone ? ' tl-gone' : '') + (t.add ? ' tl-add' : '');
      let x = x1 - 12, y = 22;
      xs.forEach(t => { if (x - 20 < x0 + 8) { x = x1 - 12; y += 70; } const rx = x - 20; s += '<g class="' + cls(t) + '"><rect x="' + rx + '" y="' + y + '" width="20" height="58" rx="4"/><text x="' + (rx + 10) + '" y="' + (y + 34) + '">' + (t.s > 0 ? 'س' : 'س-') + '</text></g>'; x = rx - 6; });
      const uR = xs.length ? x - 2 : x1 - 12; let ux = uR, uy = 22;
      us.forEach(t => { if (ux - 20 < x0 + 8) { ux = uR; uy += 26; } const rx = ux - 20; s += '<g class="' + cls(t) + '"><rect x="' + rx + '" y="' + uy + '" width="20" height="20" rx="4"/><text x="' + (rx + 10) + '" y="' + (uy + 14) + '">' + (t.s > 0 ? '١' : '١-') + '</text></g>'; ux = rx - 4; });
      return s;
    };
    out += draw(right, mid + 20, W - 4); // الطرف الأول (يُقرأ أولاً) على اليمين
    out += draw(left, 4, mid - 20);
    return out + '</svg>';
  };
  ML.tilesParse = function (spec) { // "x+2,u-1" → tiles
    const arr = [];
    if (!spec) return arr;
    spec.split(',').forEach(p => { const m = p.trim().match(/^(x|u)([+-])(\d+)([gA]?)$/); if (!m) return; for (let i = 0; i < +m[3]; i++) arr.push({ k: m[1], s: m[2] === '+' ? 1 : -1, gone: m[4] === 'g', add: m[4] === 'A' }); });
    return arr;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ML;
})(typeof globalThis !== 'undefined' ? globalThis : this);
