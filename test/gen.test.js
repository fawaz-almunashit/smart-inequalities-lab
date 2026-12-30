// فحص آلي لصحة مولدات التمارين وخياراتها
const ML = require('../src/core.js');
const TYPES = {
  e1: ['add', 'sub', 'const', 'right', 'both'],
  e2: ['pos', 'neg', 'divp', 'divn', 'frac'],
  e3: ['two', 'cfirst', 'dist', 'both', 'special'],
  e4: ['andAdd', 'andMul', 'andNeg', 'or', 'none'],
  e5: ['lt', 'gt', 'coef', 'neg']
};
function grid(sol) {
  const pts = new Set();
  for (let x = -60; x <= 60; x += 0.5) pts.add(x);
  const ends = sol.t === 'ray' ? [sol.v] : sol.t === 'and' ? [sol.lo, sol.hi] : sol.t === 'or' ? [sol.a, sol.b] : [];
  ends.forEach(e => [-1, -0.25, -0.01, 0, 0.01, 0.25, 1].forEach(d => pts.add(e + d)));
  return [...pts];
}
let fails = 0, total = 0;
for (const g of Object.keys(TYPES)) {
  for (const t of TYPES[g]) {
    const r = ML.rng(1234 + t.length);
    for (let i = 0; i < 3000; i++) {
      const p = ML.gen[g](r, t); total++;
      for (const x of grid(p.sol)) {
        if (!!p.pred(x) !== ML.inSol(p.sol, x)) { fails++; if (fails < 15) console.log('MISMATCH', g, t, p.q, ML.setSrc(p.sol, p.v), 'x=', x, 'pred=', p.pred(x)); break; }
      }
      const opts = ML.options(r, p.sol, p.v);
      const ok = opts.filter(o => o.ok);
      const keys = new Set(opts.map(o => ML.solKey(o.s)));
      if (opts.length !== 4 || ok.length !== 1 || keys.size !== 4 || ML.solKey(ok[0].s) !== ML.solKey(p.sol)) { fails++; if (fails < 15) console.log('OPTIONS', g, t, p.q, opts.map(o => o.src)); }
      // لا يوجد خيار خاطئ يساوي الحل الصحيح من حيث المجموعة
      for (const o of opts) if (!o.ok) { const same = grid(p.sol).every(x => ML.inSol(o.s, x) === ML.inSol(p.sol, x)); if (same) { fails++; if (fails < 15) console.log('EQUIV DISTRACTOR', g, t, p.q, o.src); } }
      // خطوات الحل غير فارغة
      if (!p.steps.length || p.steps.some(s => !s.m)) { fails++; console.log('STEPS', g, t, p.q); }
      if (/undefined|NaN/.test(JSON.stringify(p.steps) + p.q + p.hint)) { fails++; if (fails < 15) console.log('BAD TEXT', g, t, p.q, JSON.stringify(p.steps)); }
    }
  }
}
// combine()
const C = ML.combine;
const ray = s => ML.sol(s);
const cases = [['x>2', 'x<5', 'and'], ['x>=2', 'x<=2', 'and'], ['x>5', 'x<2', 'and'], ['x<1', 'x>4', 'or'], ['x<3', 'x>-1', 'or'], ['x<=2', 'x>=2', 'or'], ['x<2', 'x>2', 'or'], ['x>1', 'x>4', 'and'], ['x<1', 'x<4', 'or'], ['x>2', 'x<2', 'and']];
for (const [a, b, c] of cases) {
  const A = ray(a), B = ray(b), S = C(A, B, c);
  for (let x = -10; x <= 10; x += 0.25) { total++; const want = c === 'and' ? ML.inSol(A, x) && ML.inSol(B, x) : ML.inSol(A, x) || ML.inSol(B, x); if (want !== ML.inSol(S, x)) { fails++; console.log('COMBINE', a, b, c, JSON.stringify(S), x); break; } }
}
console.log(fails ? 'FAILED ' + fails : 'ALL OK', 'checked', total);
process.exit(fails ? 1 : 0);
