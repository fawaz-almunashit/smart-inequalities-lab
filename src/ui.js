/* مختبر المتباينات الذكي — تفاعل الموقع في المتصفح */
(function () {
  'use strict';
  const ML = window.ML, C = ML.CONTENT, T = ML.T, M = ML.math, ar = ML.arDig, fmt = ML.fmt;
  const LET = ['أ', 'ب', 'جـ', 'د'];
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const live = ML.rng((Math.random() * 4294967296) >>> 0);
  const toNum = t => { const v = String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/[−–]/g, '-').replace(/\s/g, ''); return v === '' || v === '-' || !isFinite(+v) ? NaN : +v; };
  document.documentElement.classList.add('js');

  /* ---------- حفظ محلي آمن ---------- */
  const S = {
    get(k, d) { try { const v = localStorage.getItem('mlab:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('mlab:' + k, JSON.stringify(v)); } catch (e) { /* التخزين غير متاح */ } },
    clear() { try { Object.keys(localStorage).filter(k => k.indexOf('mlab:') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* */ } }
  };
  const best = (k, score, total) => { const o = S.get(k, null); if (!o || score / total > o.score / o.total) S.set(k, { score: score, total: total }); };

  /* ---------- أدوات عرض ---------- */
  const stepsTable = steps => '<table class="steps"><tbody>' + steps.map(s => '<tr><td class="st-m">' + M(s.m) + '</td><td class="st-r">' + T(s.r) + '</td></tr>').join('') + '</tbody></table>';
  const optBtn = (html, i) => '<button type="button" class="opt" data-i="' + i + '"><span class="L">' + LET[i] + '</span><span class="ot">' + html + '</span></button>';
  function ptsSVG(points, extra) {
    const g = ML.nlGeom(points.map(p => p.v).concat(extra || [])), y = 34;
    let s = '<svg class="nl" viewBox="0 0 ' + g.W + ' 74" role="img" aria-label="نقاط على خط الأعداد">';
    s += '<line class="nl-ax" x1="6" y1="' + y + '" x2="' + (g.W - 6) + '" y2="' + y + '"/><path class="nl-axh" d="M2 ' + y + ' l9 -5 v10 z M' + (g.W - 2) + ' ' + y + ' l-9 -5 v10 z"/>';
    const dense = g.ticks.length > 13;
    g.ticks.forEach((t, i) => { s += '<line class="nl-tk" x1="' + g.x(t) + '" y1="' + (y - 6) + '" x2="' + g.x(t) + '" y2="' + (y + 6) + '"/>' + ((!dense || i % 2 === 0) ? '<text class="nl-lb" x="' + g.x(t) + '" y="' + (y + 26) + '">' + ML.lab(t) + '</text>' : ''); });
    points.forEach(p => { s += '<circle cx="' + g.x(p.v) + '" cy="' + y + '" r="7" class="' + p.c + '"/><text class="nl-lb nl-lbp" x="' + g.x(p.v) + '" y="' + (y - 13) + '">' + p.t + '</text>'; });
    return s + '</svg>';
  }

  /* ---------- التوجيه بين الصفحات ---------- */
  const views = $$('.view');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const navOf = r => (/^(exp|lab-|mid-|final-|path)/.test(r) ? 'path' : ['about', 'privacy'].indexOf(r) >= 0 ? '' : r);
  let first = true;
  function route() {
    let r = (location.hash || '').slice(1) || 'home';
    let v = views.find(x => x.dataset.route === r);
    if (!v) { v = views[0]; r = 'home'; }
    const apply = () => {
      views.forEach(x => x.classList.toggle('on', x === v));
      $$('[data-nav]').forEach(a => { const on = a.dataset.nav === navOf(r); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      document.title = (r !== 'home' && v.dataset.title ? v.dataset.title + ' | ' : '') + 'مختبر المتباينات الذكي';
      window.scrollTo(0, 0);
      hydrate(v);
      if (r === 'home' || r === 'path') progress();
      if (!initial) { const h = v.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { /* */ } } }
      spy(v);
    };
    const initial = first; first = false;
    // انتقال هادئ بين الصفحات حيث يدعمه المتصفح
    if (!initial && document.startViewTransition && !reduced()) document.startViewTransition(apply); else apply();
  }
  window.addEventListener('hashchange', route);

  function hydrate(v) {
    if (v.dataset.ready) return; v.dataset.ready = '1';
    $$('.practice', v).forEach(practice);
    $$('.widget', v).forEach(el => { const f = W[el.dataset.w]; if (f) { try { f(el); } catch (e) { el.textContent = ''; } } });
    $$('.tiles-act', v).forEach(tilesAct);
    $$('.testbox', v).forEach(testBox);
    $$('.logic-game', v).forEach(logicGame);
  }

  /* ---------- التنقل داخل التجربة ---------- */
  // إبراز القسم الحالي في شريط أقسام التجربة
  let spyObs = null;
  function spy(v) {
    if (spyObs) { spyObs.disconnect(); spyObs = null; }
    const btns = $$('.subnav [data-jump]', v); if (!btns.length || !('IntersectionObserver' in window)) return;
    const map = new Map(); btns.forEach(b => { const t = document.getElementById(b.dataset.jump); if (t) map.set(t, b); });
    const seen = new Set();
    spyObs = new IntersectionObserver(ents => {
      ents.forEach(en => { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
      let cur = null; map.forEach((b, t) => { if (seen.has(t) && !cur) cur = b; });
      if (!cur) return;
      btns.forEach(b => b.classList.toggle('on', b === cur));
      const bar = cur.parentElement, R = bar.getBoundingClientRect(), c = cur.getBoundingClientRect();
      if (c.left < R.left || c.right > R.right) bar.scrollBy({ left: c.left < R.left ? c.left - R.left - 24 : c.right - R.right + 24, behavior: reduced() ? 'auto' : 'smooth' });
    }, { rootMargin: '-120px 0px -55% 0px' });
    map.forEach((b, t) => spyObs.observe(t));
  }
  // توحيد العدد المكتوب بعد التعديل: أرقام عربية وضمن المدى
  document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('.stepper input'); if (!i) return; let n = toNum(i.value); if (isNaN(n)) n = 0; i.value = ar(Math.max(+i.dataset.min, Math.min(+i.dataset.max, Math.round(n)))); i.dispatchEvent(new Event('input', { bubbles: true })); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-skip]')) { e.preventDefault(); const m = $('#main'); if (m) m.focus(); return; }
    const st = e.target.closest('[data-step]');
    if (st) { const inp = st.parentElement.querySelector('input'); const mn = +inp.dataset.min, mx = +inp.dataset.max; let x = toNum(inp.value); if (isNaN(x)) x = 0; x = Math.max(mn, Math.min(mx, Math.round(x) + (+st.dataset.step))); inp.value = ar(x); inp.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const j = e.target.closest('[data-jump]');
    if (j) { const t = document.getElementById(j.dataset.jump); if (t) t.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); return; }
    const c = e.target.closest('[data-clear]');
    if (c) { S.clear(); const out = c.parentElement.querySelector('.qscore'); if (out) out.textContent = 'تم مسح تقدّمك من هذا الجهاز.'; return; }
    const o = e.target.closest('.mcq .opt');
    if (o) mcqClick(o);
  });

  /* ---------- أسئلة الاختيار من متعدد ---------- */
  function verdict(mcq, right, okIdx) {
    const w = $('.why', mcq); if (!w) return;
    const v = $('.verdict', w);
    if (v) { v.className = 'verdict ' + (right ? 'ok' : 'no'); v.textContent = right ? 'أحسنتِ! إجابة صحيحة.' : 'الإجابة الصحيحة هي (' + LET[okIdx] + ').'; }
    w.hidden = false;
  }
  function mcqClick(btn) {
    const mcq = btn.closest('.mcq');
    if (mcq.classList.contains('tq')) { if (mcq.dataset.graded) return; $$('.opt', mcq).forEach(b => { b.classList.toggle('sel', b === btn); b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); }); return; }
    if (mcq.dataset.done) return;
    mcq.dataset.done = '1';
    const ok = +mcq.dataset.ok, i = +btn.dataset.i;
    $$('.opt', mcq).forEach(b => { b.disabled = true; if (+b.dataset.i === ok) b.classList.add('right'); });
    if (i !== ok) btn.classList.add('wrong');
    mcq.dataset.right = i === ok ? '1' : '0';
    verdict(mcq, i === ok, ok);
    const box = mcq.closest('.quizbox');
    if (box) {
      const all = $$('.mcq', box), done = all.filter(m => m.dataset.done);
      if (done.length === all.length) {
        const sc = done.filter(m => m.dataset.right === '1').length;
        $('.qscore', box).textContent = 'نتيجتك: ' + ar(sc) + ' من ' + ar(all.length) + (sc === all.length ? '، ممتاز! أتقنتِ هذه التجربة.' : sc >= 3 ? '، جيد، راجعي الأسئلة التي أخطأتِ فيها.' : '، راجعي الأمثلة ثم أعيدي المحاولة.');
        best('quiz:' + box.dataset.quiz, sc, all.length);
        const again = document.createElement('button'); again.type = 'button'; again.className = 'btn ghost small'; again.textContent = 'أعيدي الاختبار';
        again.onclick = () => { all.forEach(m => { delete m.dataset.done; delete m.dataset.right; $$('.opt', m).forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); }); $('.why', m).hidden = true; }); $('.qscore', box).textContent = ''; again.remove(); all[0].scrollIntoView({ block: 'center' }); };
        $('.qscore', box).after(again);
      }
    }
  }
  function testBox(box) {
    const id = box.dataset.test, out = $('.qscore', box);
    $('[data-grade]', box).onclick = () => {
      const all = $$('.mcq', box); let sc = 0, miss = 0;
      all.forEach(m => { const sel = $('.opt.sel', m); if (!sel) miss++; });
      if (miss && !box.dataset.warned) { box.dataset.warned = '1'; out.textContent = 'بقي ' + ar(miss) + ' سؤال دون إجابة. اضغطي «صحّحي اختباري» مرة أخرى للتصحيح على أي حال.'; return; }
      all.forEach(m => { m.dataset.graded = '1'; const ok = +m.dataset.ok, sel = $('.opt.sel', m), i = sel ? +sel.dataset.i : -1; $$('.opt', m).forEach(b => { b.disabled = true; if (+b.dataset.i === ok) b.classList.add('right'); }); if (sel && i !== ok) sel.classList.add('wrong'); if (i === ok) sc++; verdict(m, i === ok, ok); });
      out.textContent = 'درجتك: ' + ar(sc) + ' من ' + ar(all.length) + ' (' + ar(Math.round(sc / all.length * 100)) + '٪)';
      best('test:' + id, sc, all.length);
    };
    $('[data-reset]', box).onclick = () => { $$('.mcq', box).forEach(m => { delete m.dataset.graded; $$('.opt', m).forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong', 'sel'); b.removeAttribute('aria-pressed'); }); $('.why', m).hidden = true; }); out.textContent = ''; delete box.dataset.warned; box.scrollIntoView({ block: 'start' }); };
  }
  function progress() {
    $$('[data-prog]').forEach(n => {
      const k = n.dataset.prog, o = S.get((/test/.test(k) ? 'test:' : 'quiz:') + k, null), el = $('.nprog', n);
      if (el) el.textContent = o ? 'أفضل نتيجة ' + ar(o.score) + ' من ' + ar(o.total) : '';
    });
  }

  /* ---------- التدريب المتجدد ---------- */
  function practice(sec) {
    const g = sec.dataset.gen, box = $('.pr-box', sec);
    let p, opts, first, stats = { c: 0, t: 0 };
    function next() {
      p = ML.gen[g](live); opts = ML.options(live, p.sol, p.v); first = true;
      box.innerHTML = '<div class="pr-top"><span class="muted">حلّي المتباينة واختاري مجموعة الحل:</span><span class="pr-score">' + (stats.t ? 'صحيح من المحاولة الأولى: ' + ar(stats.c) + ' / ' + ar(stats.t) : '') + '</span></div>' +
        '<div class="pr-q">' + M(p.q) + '</div><div class="opts">' + opts.map((o, i) => optBtn(o.html, i)).join('') + '</div><p class="why" hidden></p><div class="graphwrap"></div>' +
        '<div class="pr-tools"><button type="button" class="btn ghost small" data-a="hint">تلميح</button><button type="button" class="btn ghost small" data-a="steps">الحل خطوة بخطوة</button><button type="button" class="btn small" data-a="next">مسألة جديدة</button></div>' +
        '<div class="pr-hint" hidden>' + T(p.hint) + '</div><div class="pr-steps" hidden>' + stepsTable(p.steps) + '<p class="ex-end">مجموعة الحل: ' + ML.setHTML(p.sol, p.v) + '</p>' + (p.sol.t === 'empty' ? '' : ML.nl(p.sol, { v: p.v })) + '</div>';
    }
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (a) { if (a.dataset.a === 'next') next(); else { const el = $(a.dataset.a === 'hint' ? '.pr-hint' : '.pr-steps', box); el.hidden = !el.hidden; } return; }
      const b = e.target.closest('.opts .opt'); if (!b || b.disabled) return;
      const o = opts[+b.dataset.i], why = $('.why', box);
      if (first) { stats.t++; if (o.ok) stats.c++; first = false; }
      if (o.ok) {
        $$('.opts .opt', box).forEach(x => { x.disabled = true; }); b.classList.add('right');
        why.hidden = false; why.innerHTML = '<b class="verdict ok">أحسنتِ!</b> ' + (p.sol.t === 'ray' ? 'الآن مثّلي الحل على خط الأعداد:' : 'هذا تمثيل الحل:');
        const gw = $('.graphwrap', box);
        if (p.sol.t === 'ray') graphTask(gw, p.sol, p.v); else if (p.sol.t !== 'empty') gw.innerHTML = '<div class="graph">' + ML.nl(p.sol, { v: p.v }) + '</div>';
        $('.pr-score', box).textContent = 'صحيح من المحاولة الأولى: ' + ar(stats.c) + ' / ' + ar(stats.t);
      } else {
        b.classList.add('wrong'); b.disabled = true; why.hidden = false;
        why.innerHTML = '<b class="verdict no">ليست هذه.</b> ' + mistakeNote(p.sol, o.s) + ' حاولي مرة أخرى، أو استعيني بالتلميح.';
      }
    });
    next();
  }
  function mistakeNote(sol, s) {
    if (sol.t === 'ray' && s.t === 'ray') {
      if (s.v === sol.v && s.op === ML.FLIP[sol.op]) return 'اتجاه الإشارة معكوس؛ هل ضربتِ أو قسمتِ في عدد سالب؟';
      if (s.v === sol.v && s.op.charAt(0) === sol.op.charAt(0)) return 'انتبهي إلى تضمين الطرف: هل الرمز يتضمن «يساوي»؟';
      if (s.v !== sol.v) return 'راجعي الحساب في الخطوات.';
    }
    if (sol.t === 'and' && s.t === 'or') return 'هل الحل جزء واحد بين عددين أم جزآن منفصلان؟';
    if (sol.t === 'or' && s.t === 'and') return 'الحل هنا جزآن منفصلان (أداة «أو»).';
    return '';
  }
  function graphTask(wrap, sol, v) {
    const g = ML.nlGeom([sol.v]), y = 30;
    const st = { pos: null, inc: null, dir: null };
    wrap.innerHTML = '<div class="graph"><p class="graph-n">اضغطي على العدد المناسب على خط الأعداد، ثم اختاري نوع الدائرة واتجاه التظليل.</p><div class="gsvg"></div><div class="graph-c"><div class="seg" data-k="inc" role="group" aria-label="نوع الدائرة"><button type="button" data-v="1" aria-pressed="false">دائرة مظللة ●</button><button type="button" data-v="0" aria-pressed="false">غير مظللة ○</button></div><div class="seg" data-k="dir" role="group" aria-label="اتجاه التظليل"><button type="button" data-v="L" aria-pressed="false">نحو الأصغر</button><button type="button" data-v="R" aria-pressed="false">نحو الأكبر</button></div><button type="button" class="btn small" data-g="check">تحقّقي من التمثيل</button></div><p class="why" hidden aria-live="polite"></p></div>';
    const svgBox = $('.gsvg', wrap);
    function draw() {
      let s = '<svg class="nl" viewBox="0 0 ' + g.W + ' 66" role="img" aria-label="خط أعداد تفاعلي"><line class="nl-ax" x1="6" y1="' + y + '" x2="' + (g.W - 6) + '" y2="' + y + '"/><path class="nl-axh" d="M2 ' + y + ' l9 -5 v10 z M' + (g.W - 2) + ' ' + y + ' l-9 -5 v10 z"/>';
      if (st.pos != null && st.dir) { const x0 = g.x(st.pos); s += st.dir === 'R' ? '<line class="nl-sh" x1="' + x0 + '" y1="' + y + '" x2="' + (g.W - 16) + '" y2="' + y + '"/><path class="nl-shh" d="M' + (g.W - 6) + ' ' + y + ' l-12 -7 v14 z"/>' : '<line class="nl-sh" x1="16" y1="' + y + '" x2="' + x0 + '" y2="' + y + '"/><path class="nl-shh" d="M6 ' + y + ' l12 -7 v14 z"/>'; }
      g.ticks.forEach(t => { s += '<line class="nl-tk" x1="' + g.x(t) + '" y1="' + (y - 6) + '" x2="' + g.x(t) + '" y2="' + (y + 6) + '"/><text class="nl-lb" x="' + g.x(t) + '" y="' + (y + 24) + '">' + ML.lab(t) + '</text><rect class="nl-hit" data-t="' + t + '" x="' + (g.x(t) - 15) + '" y="2" width="30" height="62" rx="8"/>'; });
      if (st.pos != null) s += '<circle class="' + (st.inc === null ? 'nl-ghost' : st.inc ? 'nl-pf' : 'nl-po') + '" cx="' + g.x(st.pos) + '" cy="' + y + '" r="7"/>';
      svgBox.innerHTML = s + '</svg>';
    }
    wrap.addEventListener('click', e => {
      const h = e.target.closest('.nl-hit'); if (h) { st.pos = +h.dataset.t; draw(); return; }
      const b = e.target.closest('.seg button'); if (b) { const k = b.parentElement.dataset.k; st[k] = k === 'inc' ? b.dataset.v === '1' : b.dataset.v; $$('button', b.parentElement).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); draw(); return; }
      if (e.target.closest('[data-g=check]')) {
        const why = $('.why', wrap); why.hidden = false;
        const wantInc = sol.op.length === 2, wantDir = sol.op.charAt(0) === '>' ? 'R' : 'L';
        if (st.pos == null || st.inc == null || !st.dir) { why.innerHTML = 'أكملي الخطوات الثلاث: موضع الطرف، ونوع الدائرة، واتجاه التظليل.'; return; }
        const errs = [];
        if (Math.abs(st.pos - sol.v) > 1e-9) errs.push('موضع الطرف يجب أن يكون عند ' + ar(fmt(sol.v)));
        if (st.inc !== wantInc) errs.push(wantInc ? 'الطرف من ضمن الحل فالدائرة مظللة' : 'الطرف ليس من الحل فالدائرة غير مظللة');
        if (st.dir !== wantDir) errs.push('التظليل نحو الأعداد ' + (wantDir === 'R' ? 'الأكبر' : 'الأصغر'));
        why.innerHTML = errs.length ? '<b class="verdict no">قريب!</b> ' + errs.join('، ') + '.' : '<b class="verdict ok">تمثيل صحيح تماماً!</b> اضغطي «مسألة جديدة» للمتابعة.';
      }
    });
    draw();
  }

  /* ---------- بطاقات الجبر ---------- */
  function tilesAct(sec) {
    const a = C.labs.tiles.acts[+sec.dataset.act]; let i = 0;
    const stage = $('.tiles-stage', sec), m = $('.tiles-m', sec), r = $('.tiles-r', sec), c = $('.tiles-c', sec), prev = $('[data-t=prev]', sec), nextB = $('[data-t=next]', sec);
    function show() { const s = a.steps[i]; stage.innerHTML = ML.tiles(ML.tilesParse(s.R), ML.tilesParse(s.L), s.op); m.innerHTML = M(s.m); r.innerHTML = T(s.r); c.textContent = ar(i + 1) + ' / ' + ar(a.steps.length); prev.disabled = i === 0; nextB.textContent = i === a.steps.length - 1 ? 'ابدئي من جديد' : 'الخطوة التالية'; }
    prev.onclick = () => { if (i > 0) { i--; show(); } };
    nextB.onclick = () => { i = i === a.steps.length - 1 ? 0 : i + 1; show(); };
    show();
  }

  /* ---------- معمل العبارات المركبة ---------- */
  function logicGame(box) {
    const items = C.labs.logic.items, els = $$('.lg-item', box), out = $('.qscore', box); let sc = 0, n = 0;
    els.forEach((el, k) => {
      el.addEventListener('click', e => {
        const b = e.target.closest('.opt'); if (!b || el.dataset.done) return; el.dataset.done = '1';
        const it = items[k], val = el.dataset.ok === '1', pick = b.dataset.v === '1';
        $$('.opt', el).forEach(x => { x.disabled = true; if ((x.dataset.v === '1') === val) x.classList.add('right'); });
        if (pick !== val) b.classList.add('wrong'); else sc++;
        n++;
        const w = $('.why', el); w.hidden = false;
        w.innerHTML = '<b class="verdict ' + (pick === val ? 'ok' : 'no') + '">' + (pick === val ? 'صحيح!' : 'انتبهي:') + '</b> العبارة الأولى ' + (it.av ? 'صحيحة' : 'خاطئة') + '، والثانية ' + (it.bv ? 'صحيحة' : 'خاطئة') + '؛ ومع «' + it.c + '» تكون العبارة المركبة ' + (val ? 'صحيحة' : 'خاطئة') + '.';
        if (n === els.length) out.textContent = 'أجبتِ إجابة صحيحة عن ' + ar(sc) + ' من ' + ar(els.length) + ' عبارات.';
      });
    });
  }

  /* ---------- الأدوات التفاعلية ---------- */
  const W = {};
  const opSel = (name, val, only) => '<span class="sel-wrap"><select data-k="' + name + '" aria-label="الرمز">' + (only || ['<', '>', '<=', '>=']).map(o => '<option value="' + o + '"' + (o === val ? ' selected' : '') + '>' + ({ '<': 'أصغر من', '>': 'أكبر من', '<=': 'أصغر من أو يساوي', '>=': 'أكبر من أو يساوي' })[o] + '</option>').join('') + '</select></span>';
  const num = (name, val, min, max, lab) => '<span class="field">' + (lab ? '<span>' + lab + '</span>' : '') + '<span class="stepper"><button type="button" data-step="-1" aria-label="إنقاص واحد">−</button><input type="text" data-k="' + name + '" value="' + ar(val) + '" data-min="' + min + '" data-max="' + max + '" inputmode="numeric" autocomplete="off" aria-label="' + (lab || 'العدد') + '"><button type="button" data-step="1" aria-label="زيادة واحد">+</button></span></span>';
  // قراءة الأعداد بالأرقام العربية أو الغربية، مع حصرها في المدى المسموح
  const val = (el, k) => { const x = $('[data-k="' + k + '"]', el); if (x.type === 'range') return +x.value; if (x.dataset.min != null) { const n = toNum(x.value); return isNaN(n) ? 0 : Math.max(+x.dataset.min, Math.min(+x.dataset.max, Math.round(n))); } return x.value; };

  W.balance = function (el) {
    let a = 7, b = 3;
    const hang = (x, k) => '<g class="bl-hang" style="transform-origin:' + x + 'px 60px"><path d="M' + x + ' 60L' + (x - 40) + ' 134M' + x + ' 60L' + (x + 40) + ' 134" class="bl-str"/><circle cx="' + x + '" cy="60" r="3.5" class="bl-metal"/><text x="' + x + '" y="126" class="bl-w" data-w="' + k + '"></text><path d="M' + (x - 54) + ' 134Q' + x + ' 166 ' + (x + 54) + ' 134Z" class="bl-pan"/></g>';
    el.innerHTML = '<div class="balance"><svg viewBox="0 0 420 222" role="img" aria-label="ميزان المتباينة: الكفة الأثقل هي الطرف الأكبر"><ellipse cx="210" cy="208" rx="72" ry="5" class="h-shadow"/><path d="M170 206h80a6 6 0 0 0 5-9l-10-17h-70l-10 17a6 6 0 0 0 5 9z" class="bl-metal"/><rect x="204" y="60" width="12" height="126" rx="6" class="bl-metal"/>' +
      '<g class="bl-beam"><rect x="44" y="54" width="332" height="12" rx="6" class="bl-metal"/>' + hang(70, 'b') + hang(350, 'a') + '</g><circle cx="210" cy="60" r="10" class="h-pivot"/><circle cx="210" cy="60" r="3.5" class="bl-metal"/></svg>' +
      '<p class="out bl-eq" aria-live="polite"></p><div class="ctl"><button type="button" class="btn small" data-d="2">أضيفي ٢ للطرفين</button><button type="button" class="btn small" data-d="5">أضيفي ٥ للطرفين</button><button type="button" class="btn small coral" data-d="-4">اطرحي ٤ من الطرفين</button><button type="button" class="btn small coral" data-d="-6">اطرحي ٦ من الطرفين</button><button type="button" class="btn ghost small" data-d="0">من جديد</button></div><p class="muted bl-note">الكفة اليمنى تمثل الطرف الأول من المتباينة.</p></div>';
    const beam = $('.bl-beam', el), hangs = $$('.bl-hang', el);
    function draw() {
      const tilt = a > b ? 8 : a < b ? -8 : 0;
      beam.style.transform = 'rotate(' + tilt + 'deg)';
      hangs.forEach(g => { g.style.transform = 'rotate(' + (-tilt) + 'deg)'; });
      $('[data-w=a]', el).textContent = ML.lab(a); $('[data-w=b]', el).textContent = ML.lab(b);
      $('.bl-eq', el).innerHTML = M(fmt(a) + ' ' + (a > b ? '>' : a < b ? '<' : '=') + ' ' + fmt(b)) + ' &nbsp; <span class="flag ok">ما زالت صحيحة</span>';
    }
    el.addEventListener('click', e => { const d = e.target.closest('[data-d]'); if (!d) return; const k = +d.dataset.d; if (k === 0) { a = 7; b = 3; } else { a += k; b += k; } draw(); });
    draw();
  };

  W.signlab = function (el) {
    el.innerHTML = '<div class="ctl">' + num('a', 6, -20, 20, 'العدد الأول') + num('b', 2, -20, 20, 'العدد الثاني') + '</div><div class="ctl"><span class="sel-wrap"><select data-k="op" aria-label="العملية"><option value="m">الضرب في</option><option value="d">القسمة على</option></select></span>' + num('c', -1, -10, 10, '') + '</div><div class="sl-out"></div>';
    function rel(x, y) { return x > y + 1e-9 ? '>' : x < y - 1e-9 ? '<' : '='; }
    function draw() {
      const a = val(el, 'a'), b = val(el, 'b'), c = val(el, 'c'), op = val(el, 'op'), out = $('.sl-out', el);
      if (op === 'd' && c === 0) { out.innerHTML = '<p class="out">لا يمكن القسمة على صفر.</p>'; return; }
      const a2 = op === 'm' ? a * c : a / c, b2 = op === 'm' ? b * c : b / c, r1 = rel(a, b), r2 = rel(a2, b2);
      const cs = c < 0 ? '(' + fmt(c) + ')' : fmt(c), sym = op === 'm' ? '*' : '÷', f2 = n => fmt(Math.round(n * 100) / 100);
      let flag;
      if (r1 === '=') flag = '<span class="flag ok">العددان متساويان</span>';
      else if (c === 0) flag = '<span class="flag no">الضرب في صفر يجعل الطرفين متساويين</span>';
      else flag = r1 === r2 ? '<span class="flag ok">بقيت الإشارة كما هي</span>' : '<span class="flag no">انقلبت الإشارة!</span>';
      out.innerHTML = '<p class="out">' + M(fmt(a) + ' ' + r1 + ' ' + fmt(b)) + '</p>' + ptsSVG([{ v: a, c: 'nl-pf', t: 'أ' }, { v: b, c: 'nl-po', t: 'ب' }], [a2, b2]) +
        '<p class="out">' + M(fmt(a) + ' ' + sym + ' ' + cs + ' ' + r2 + ' ' + fmt(b) + ' ' + sym + ' ' + cs) + ' ← ' + M(f2(a2) + ' ' + r2 + ' ' + f2(b2)) + ' ' + flag + '</p>' + ptsSVG([{ v: a2, c: 'nl-pf', t: 'أ' }, { v: b2, c: 'nl-po', t: 'ب' }], [a, b]);
    }
    el.addEventListener('input', draw); el.addEventListener('change', draw); draw();
  };

  W.capcup = function (el) {
    el.innerHTML = '<div class="ctl"><b>' + M('س') + '</b>' + opSel('o1', '>') + num('v1', -2, -20, 20) + '</div><div class="ctl"><div class="seg" data-k="conn"><button type="button" class="on" data-v="and">و</button><button type="button" data-v="or">أو</button></div></div><div class="ctl"><b>' + M('س') + '</b>' + opSel('o2', '<=') + num('v2', 3, -20, 20) + '</div><div class="cc-out"></div>';
    let conn = 'and';
    function draw() {
      const r1 = { op: val(el, 'o1'), v: val(el, 'v1') }, r2 = { op: val(el, 'o2'), v: val(el, 'v2') }, res = ML.combine(r1, r2, conn);
      const g = ML.nlGeom([r1.v, r2.v]), o = { min: g.a, max: g.b, step: g.step, v: 'س' };
      const s1 = { t: 'ray', op: r1.op, v: r1.v }, s2 = { t: 'ray', op: r2.op, v: r2.v };
      $('.cc-out', el).innerHTML = '<div class="nlstack"><figure class="nlfig">' + ML.nl(s1, o) + '<figcaption>' + M('س ' + r1.op + ' ' + fmt(r1.v)) + '</figcaption></figure><figure class="nlfig">' + ML.nl(s2, o) + '<figcaption>' + M('س ' + r2.op + ' ' + fmt(r2.v)) + '</figcaption></figure><figure class="nlfig res">' + ML.nl(res, o) + '<figcaption>' + (conn === 'and' ? 'التقاطع' : 'الاتحاد') + ': ' + ML.setHTML(res, 'س') + '</figcaption></figure></div>';
    }
    el.addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; conn = b.dataset.v; $$('.seg button', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
    el.addEventListener('input', draw); el.addEventListener('change', draw); draw();
  };

  W.absdist = function (el) {
    el.innerHTML = '<div class="ctl"><label>المنتصف <input type="range" data-k="c" min="-6" max="6" value="2"></label><label>المسافة <input type="range" data-k="r" min="1" max="6" value="3"></label>' + opSel('op', '<', ['<', '<=', '>', '>=']) + '</div><div class="ab-out"></div>';
    function draw() {
      const c = val(el, 'c'), r = val(el, 'r'), op = val(el, 'op');
      const sol = op.charAt(0) === '<' ? { t: 'and', lo: c - r, loI: op === '<=', hi: c + r, hiI: op === '<=' } : { t: 'or', a: c - r, aI: op === '>=', b: c + r, bI: op === '>=' };
      const word = { '<': 'أقل من', '<=': 'لا تزيد على', '>': 'أكبر من', '>=': 'لا تقل عن' }[op];
      $('.ab-out', el).innerHTML = '<p class="out">' + M('|' + ML.lin(1, -c, 'س') + '| ' + op + ' ' + r) + '</p><figure class="nlfig">' + ML.nl(sol, { v: 'س', mark: c, min: c - r - 3, max: c + r + 3, step: 1 }) + '<figcaption>الأعداد التي تبعد عن ' + ar(c) + ' مسافة ' + word + ' ' + ar(r) + '</figcaption></figure><p class="out">' + ML.setHTML(sol, 'س') + '</p>';
    }
    el.addEventListener('input', draw); el.addEventListener('change', draw); draw();
  };

  W.nlfree = function (el) {
    el.innerHTML = '<div class="ctl"><b>' + M('س') + '</b>' + opSel('op', '>=') + num('v', 3, -50, 50) + '</div><div class="nf-out"></div>';
    function draw() { const s = { t: 'ray', op: val(el, 'op'), v: val(el, 'v') }; $('.nf-out', el).innerHTML = ML.nl(s, { v: 'س' }) + '<p class="out">' + ML.setHTML(s, 'س') + '<br><small class="muted">' + ML.words(s, 'س') + ' — ' + (s.op.length === 2 ? 'دائرة مظللة' : 'دائرة غير مظللة') + '</small></p>'; }
    el.addEventListener('input', draw); el.addEventListener('change', draw); draw();
  };

  W.words = function (el) {
    let sc = 0, n = 0, cur;
    const SY = ['>', '<', '>=', '<='], NM = { '>': 'أكبر من', '<': 'أصغر من', '>=': 'أكبر من أو يساوي', '<=': 'أصغر من أو يساوي' };
    function next() {
      cur = ML.pick(live, C.words);
      el.innerHTML = '<p class="out">ما الرمز المناسب لعبارة: <b>«' + cur[0] + '»</b>؟</p><div class="opts">' + SY.map((s, i) => optBtn(M(s) + ' <small>' + NM[s] + '</small>', i)).join('') + '</div><p class="why" hidden></p><div class="ctl" style="justify-content:space-between"><span class="pr-score">' + (n ? ar(sc) + ' / ' + ar(n) : '') + '</span><button type="button" class="btn small" data-n>عبارة أخرى</button></div>';
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-n]')) { next(); return; }
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      const pick = SY[+b.dataset.i], ok = pick === cur[1];
      $$('.opt', el).forEach(x => { x.disabled = true; if (SY[+x.dataset.i] === cur[1]) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong'); n++; if (ok) sc++;
      const w = $('.why', el); w.hidden = false; w.innerHTML = '<b class="verdict ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'صحيح!' : 'ليس تماماً.') + '</b> «' + cur[0] + '» تعني ' + M(cur[1]) + ' (' + NM[cur[1]] + ').';
      $('.pr-score', el).textContent = ar(sc) + ' / ' + ar(n);
    });
    next();
  };

  W.member = function (el) {
    let cur;
    function next() {
      const A = ML.ri(live, -6, 2), B = A + ML.ri(live, 2, 6), conn = live() < 0.5 ? 'and' : 'or';
      const r1 = conn === 'and' ? { op: ML.pick(live, ['>', '>=']), v: A } : { op: ML.pick(live, ['<', '<=']), v: A };
      const r2 = conn === 'and' ? { op: ML.pick(live, ['<', '<=']), v: B } : { op: ML.pick(live, ['>', '>=']), v: B };
      const x = ML.pick(live, [A, B, A - 2, B + 1, Math.round((A + B) / 2), A - 1, B + 2]);
      cur = { r1, r2, conn, x, res: ML.inSol(ML.combine(r1, r2, conn), x) };
      el.innerHTML = '<p class="out">هل العدد ' + M(fmt(x)) + ' يحقق المتباينة المركبة: ' + M('س ' + r1.op + ' ' + fmt(A) + (conn === 'and' ? ' و ' : ' أو ') + 'س ' + r2.op + ' ' + fmt(B)) + '؟</p><div class="lg-btns"><button type="button" class="opt" data-v="1">نعم يحققها</button><button type="button" class="opt" data-v="0">لا يحققها</button></div><p class="why" hidden></p><div class="ctl" style="justify-content:flex-end"><button type="button" class="btn small" data-n>سؤال آخر</button></div>';
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-n]')) { next(); return; }
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      const pick = b.dataset.v === '1', c = cur, t1 = ML.cmp(c.x, c.r1.op, c.r1.v), t2 = ML.cmp(c.x, c.r2.op, c.r2.v);
      $$('.opt', el).forEach(x => { x.disabled = true; if ((x.dataset.v === '1') === c.res) x.classList.add('right'); });
      if (pick !== c.res) b.classList.add('wrong');
      const w = $('.why', el); w.hidden = false;
      w.innerHTML = '<b class="verdict ' + (pick === c.res ? 'ok' : 'no') + '">' + (pick === c.res ? 'صحيح!' : 'انتبهي:') + '</b> ' + M(fmt(c.x) + ' ' + c.r1.op + ' ' + fmt(c.r1.v)) + ' ' + (t1 ? 'صحيحة' : 'خاطئة') + '، و ' + M(fmt(c.x) + ' ' + c.r2.op + ' ' + fmt(c.r2.v)) + ' ' + (t2 ? 'صحيحة' : 'خاطئة') + '؛ ومع «' + (c.conn === 'and' ? 'و' : 'أو') + '» ' + (c.res ? 'يحقق العدد المتباينة.' : 'لا يحققها.');
    });
    next();
  };

  W.challenge = function (el) {
    let t = 60, sc = 0, n = 0, timer = null, cur;
    const CIRC = 2 * Math.PI * 88, bestS = () => S.get('challenge', 0);
    const ring = (frac, big, small) => '<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" class="ring-trk"/><circle cx="100" cy="100" r="88" class="ring-val" stroke-dasharray="' + CIRC.toFixed(1) + '" stroke-dashoffset="' + (CIRC * (1 - frac)).toFixed(1) + '"/></svg><div class="ring-num"><span class="rn">' + big + '</span><small>' + small + '</small></div></div>';
    function intro() { el.innerHTML = '<div class="ch-box">' + ring(1, ar(60), 'ثانية') + '<p>حلّي أكبر عدد ممكن من المتباينات قبل أن ينفد الوقت.</p><p>أفضل نتيجة لك في هذا الجهاز: ' + ar(bestS()) + '</p><button type="button" class="btn big" data-s>ابدئي الآن</button></div>'; }
    function q() {
      const g = ML.pick(live, ['e1', 'e1', 'e2', 'e2', 'e3', 'e4', 'e5']); cur = ML.gen[g](live); cur.opts = ML.options(live, cur.sol, cur.v);
      $('.ch-q', el).innerHTML = M(cur.q); $('.opts', el).innerHTML = cur.opts.map((o, i) => optBtn(o.html, i)).join('');
    }
    function start() {
      t = 60; sc = 0; n = 0;
      el.innerHTML = '<div class="ch-box">' + ring(1, ar(t), 'ثانية') + '<div class="ch-meta"><span>النقاط <b class="ch-s">' + ar(0) + '</b></span><span>المحاولات <b class="ch-n">' + ar(0) + '</b></span></div><div class="ch-q" aria-live="polite"></div><div class="opts"></div></div>';
      q(); clearInterval(timer);
      const val = $('.ring-val', el), num = $('.rn', el), to = left => { val.style.strokeDashoffset = (CIRC * (1 - left / 60)).toFixed(1); };
      requestAnimationFrame(() => requestAnimationFrame(() => to(59)));
      timer = setInterval(() => { t--; num.textContent = ar(t); if (t <= 0) { end(); return; } to(t - 1); }, 1000);
    }
    function end() {
      clearInterval(timer); timer = null;
      const prev = bestS(); if (sc > prev) S.set('challenge', sc);
      el.innerHTML = '<div class="ch-box">' + ring(Math.min(1, sc / 20), ar(sc), 'النقاط') + '<p>عدد المحاولات: ' + ar(n) + '</p><p>' + (sc > prev ? 'رقم قياسي جديد على هذا الجهاز!' : 'أفضل نتيجة سابقة: ' + ar(prev)) + '</p><button type="button" class="btn big" data-s>حاولي مرة أخرى</button></div>';
    }
    el.addEventListener('click', e => {
      if (e.target.closest('[data-s]')) { start(); return; }
      const b = e.target.closest('.opt'); if (!b || !timer || b.disabled) return;
      const o = cur.opts[+b.dataset.i]; n++;
      if (o.ok) { sc++; b.classList.add('right'); } else { b.classList.add('wrong'); $$('.opt', el).forEach(x => { if (cur.opts[+x.dataset.i].ok) x.classList.add('right'); }); }
      $$('.opt', el).forEach(x => { x.disabled = true; });
      $('.ch-s', el).textContent = ar(sc); $('.ch-n', el).textContent = ar(n);
      setTimeout(() => { if (timer) q(); }, o.ok ? 380 : 1150);
    });
    window.addEventListener('hashchange', () => { if (timer) { clearInterval(timer); timer = null; intro(); } });
    intro();
  };

  /* ---------- القاموس ---------- */
  const search = $('.search');
  if (search) search.addEventListener('input', () => { const q = search.value.trim(); let shown = 0; $$('.gloss > div').forEach(d => { d.hidden = !!q && d.textContent.indexOf(q) < 0; if (!d.hidden) shown++; }); const em = $('.gloss-empty'); if (em) em.hidden = shown > 0; });

  route();
})();
