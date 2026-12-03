/* 测试中心：看英选中 / 看中选英 / 看中写英 / 听写 / 例句填空 / 混合 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  const TYPES = {
    en2zh: '🅰️ 看英文选中文',
    zh2en: '🅱️ 看中文选英文',
    spell: '⌨️ 看中文写英文',
    listen: '🎧 听音写单词',
    cloze: '📝 例句填空',
    mix: '🎲 混合题型',
  };
  const SCOPES = {
    today: '今天学的单词',
    unit: '指定单元',
    range: '单元范围',
    learned: '所有学过的单词',
    'due-today': '今天复习过的单词',
    err: '❌ 错题本',
    star: '⭐ 收藏',
    stage: '摸底：某阶段随机抽词（含没学过的）',
    retry: '上一轮做错的题',
  };
  let lastRetry = [];

  function scopeIds(q) {
    const today = App.today();
    const seen = (w) => store.statusOf(w.w) !== 'new';
    switch (q.scope) {
      case 'unit': return (App.DAY_MAP[+q.unit] || { wordIds: [] }).wordIds.slice();
      case 'range': {
        const a = Math.max(1, +q.from || 1), b = Math.min(App.WB.days.length, +q.to || a);
        return App.WORDS.filter((w) => w.d >= a && w.d <= b).map((w) => w.id);
      }
      case 'learned': return App.WORDS.filter(seen).map((w) => w.id);
      case 'due-today': return App.WORDS.filter((w) => { const s = store.ws(w.w); return s && s.last === today; }).map((w) => w.id);
      case 'err': return App.WORDS.filter((w) => (store.ws(w.w) || {}).err).map((w) => w.id);
      case 'star': return App.WORDS.filter((w) => (store.ws(w.w) || {}).star).map((w) => w.id);
      case 'stage': return App.WORDS.filter((w) => w.s === (+q.stage || 1)).map((w) => w.id);
      case 'retry': return lastRetry.slice();
      case 'today':
      default: {
        const units = store.plan().todayUnits.filter((d) => store.unitLearned(d));
        const set = new Set(units.flatMap((d) => App.DAY_MAP[d].wordIds));
        App.WORDS.forEach((w) => { const s = store.ws(w.w); if (s && s.first === today) set.add(w.id); });
        return [...set];
      }
    }
  }

  // ---------------- 出题 ----------------
  const posKey = (wd) => (wd.pos || '').split(/[ /]/)[0];
  function distractors(wd, field) {
    const key = field === 'mean' ? (w) => w.mean : (w) => w.w.toLowerCase();
    const used = new Set([key(wd)]);
    const out = [];
    const pools = [
      App.WORDS.filter((w) => w.g === wd.g),                                   // 同一场景，最有迷惑性
      App.WORDS.filter((w) => posKey(w) === posKey(wd) && Math.abs(w.d - wd.d) <= 15),
      App.WORDS.filter((w) => posKey(w) === posKey(wd)),
      App.WORDS,
    ];
    for (const pool of pools) {
      for (const w of App.shuffle(pool)) {
        if (out.length >= 3) return out;
        const k = key(w);
        if (used.has(k) || w.mean === wd.mean) continue;
        used.add(k);
        out.push(w);
      }
    }
    return out;
  }

  function makeQuestion(id, type) {
    const wd = App.WORDS[id];
    if (type === 'mix') type = App.shuffle(['en2zh', 'zh2en', 'spell', 'spell', 'listen', 'cloze', 'cloze'])[0];
    if (type === 'cloze') {
      const hit = App.findWordInSentence(wd.en, wd.w);
      if (!hit) type = 'spell';
      else return { id, type, hit };
    }
    if (type === 'en2zh' || type === 'zh2en') {
      const opts = App.shuffle([wd, ...distractors(wd, type === 'en2zh' ? 'mean' : 'w')]);
      return { id, type, opts: opts.map((w) => w.id) };
    }
    return { id, type };
  }

  // ---------------- 视图 ----------------
  App.views.quiz = {
    title: '测试',
    session: true,
    render(el, params, query) {
      if (!query.type) return renderSetup(el, query);
      const ids = scopeIds(query);
      if (!ids.length) {
        el.innerHTML = `<div class="card empty"><div class="big">📭</div>「${esc(SCOPES[query.scope] || query.scope)}」里还没有单词。<div class="mt"><a class="btn" href="#/quiz">换个范围</a> <a class="btn primary" href="#/">去学新单元</a></div></div>`;
        return;
      }
      const count = query.scope === 'unit' || query.scope === 'retry' ? ids.length : Math.min(ids.length, +query.n || store.settings().quizCount);
      const pick = App.sample(ids, count);
      const questions = pick.map((id) => makeQuestion(id, query.type));
      return runQuiz(el, questions, query);
    },
  };

  function renderSetup(el, q) {
    const st = store.settings();
    const sel = { scope: q.scope || 'today', type: 'mix', n: st.quizCount, unit: q.unit || (store.plan().todayUnits[0] || 1), from: 1, to: 10, stage: 1 };
    const count = () => scopeIds(sel).length;
    const draw = () => {
      el.innerHTML = `<div class="study-wrap">
        <div class="card">
          <div class="card-title">✍️ 测试中心</div>
          <p class="small muted">做错的题会自动进入 <a href="#/words/err">错题本</a>，并在明天重新复习。光看不练记不牢，每学完一个单元都测一测！</p>
          <h3>1. 题型</h3>
          <div class="grid grid-2 mb">
            ${Object.entries(TYPES).map(([k, v]) => `<label class="check card" style="margin:0;padding:10px 12px;box-shadow:none"><input type="radio" name="type" value="${k}" ${sel.type === k ? 'checked' : ''}> ${v}</label>`).join('')}
          </div>
          <h3>2. 范围</h3>
          <div class="row mb">
            <select id="scope">${Object.entries(SCOPES).filter(([k]) => k !== 'retry' || lastRetry.length).map(([k, v]) => `<option value="${k}" ${sel.scope === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
            ${sel.scope === 'unit' ? `<label>第 <input type="number" id="unit" min="1" max="${App.WB.days.length}" value="${sel.unit}" style="width:80px"> 单元</label>` : ''}
            ${sel.scope === 'range' ? `<label>第 <input type="number" id="from" min="1" value="${sel.from}" style="width:70px"> 至 <input type="number" id="to" min="1" value="${sel.to}" style="width:70px"> 单元</label>` : ''}
            ${sel.scope === 'stage' ? `<select id="stage">${App.WB.stages.map((s) => `<option value="${s.id}" ${+sel.stage === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}
            <span class="muted small">共 <b id="cnt">${count()}</b> 个词可选</span>
          </div>
          ${sel.scope === 'stage' ? '<p class="small muted">💡 摸底测试：答对的生词会加入复习队列；对于真正熟悉的词，可以在词库里直接“标为已掌握”，节省时间。</p>' : ''}
          <h3>3. 题数</h3>
          <div class="seg mb" id="nSeg">${[10, 20, 30, 50, 100].map((n) => `<button data-n="${n}" class="${+sel.n === n ? 'active' : ''}">${n}</button>`).join('')}</div>
          <div class="small muted mb">（选“指定单元”时会测完整个单元）</div>
          <button class="btn primary lg block" id="start">开始测试</button>
        </div>
      </div>`;
    };
    draw();
    el.addEventListener('change', (e) => {
      if (e.target.name === 'type') sel.type = e.target.value;
      if (e.target.id === 'scope') { sel.scope = e.target.value; draw(); return; }
      if (['unit', 'from', 'to', 'stage'].includes(e.target.id)) { sel[e.target.id] = e.target.value; el.querySelector('#cnt').textContent = count(); }
    });
    el.addEventListener('input', (e) => {
      if (['unit', 'from', 'to'].includes(e.target.id)) { sel[e.target.id] = e.target.value; el.querySelector('#cnt').textContent = count(); }
    });
    el.addEventListener('click', (e) => {
      const nb = e.target.closest('[data-n]');
      if (nb) { sel.n = +nb.dataset.n; App.$$('#nSeg button', el).forEach((b) => b.classList.toggle('active', b === nb)); }
      if (e.target.closest('#start')) {
        const qs = new URLSearchParams({ scope: sel.scope, type: sel.type, n: sel.n });
        if (sel.scope === 'unit') qs.set('unit', sel.unit);
        if (sel.scope === 'range') { qs.set('from', sel.from); qs.set('to', sel.to); }
        if (sel.scope === 'stage') qs.set('stage', sel.stage);
        App.go('#/quiz?' + qs.toString());
      }
    });
  }

  function runQuiz(el, questions, query) {
    let i = 0;
    let answered = false;
    const results = []; // {id, right, input}
    let finished = false;

    function draw() {
      if (i >= questions.length) return finish();
      answered = false;
      const q = questions[i];
      const wd = App.WORDS[q.id];
      const right = results.filter((r) => r.right).length;
      let body = '';
      if (q.type === 'en2zh') {
        body = `<div class="q-sub">选择正确的中文意思</div>
          <div class="q-prompt">${esc(wd.w)}</div>
          <div class="center"><span class="ipa">${esc(wd.ipa)}</span> ${ui.speakBtn(wd.w)}</div>
          <div class="options">${q.opts.map((oid, k) => `<button class="option" data-opt="${oid}"><span class="k">${k + 1}</span>${ui.meaning(App.WORDS[oid])}</button>`).join('')}</div>`;
      } else if (q.type === 'zh2en') {
        body = `<div class="q-sub">选择对应的英文单词</div>
          <div class="q-prompt zh">${ui.meaning(wd)}</div>
          <div class="options">${q.opts.map((oid, k) => `<button class="option" data-opt="${oid}"><span class="k">${k + 1}</span><b>${esc(App.WORDS[oid].w)}</b></button>`).join('')}</div>`;
      } else if (q.type === 'spell') {
        body = `<div class="q-sub">根据中文写出英文单词</div>
          <div class="q-prompt zh">${ui.meaning(wd)}</div>
          <div class="center small muted mb">${wd.w.length} 个字母 · 首字母 <b>${esc(wd.w[0])}</b>${wd.note ? ` · 💡 ${esc(wd.note)}` : ''}</div>
          ${inputHtml()}`;
      } else if (q.type === 'listen') {
        body = `<div class="q-sub">听发音，写出单词</div>
          <div class="center mt mb"><button class="btn lg" data-speak="${esc(wd.w)}">🔊 再听一遍</button> <button class="btn" data-slow>🐢 慢速</button></div>
          ${inputHtml()}`;
      } else if (q.type === 'cloze') {
        const h = q.hit;
        body = `<div class="q-sub">在空格处填入正确的单词（注意词形变化）</div>
          <div class="q-sentence">${esc(wd.en.slice(0, h.start))}<span class="blank">${esc(h.text[0])}${'_'.repeat(Math.max(2, h.text.length - 1))}</span>${esc(wd.en.slice(h.end))}</div>
          <div class="center muted small mb">${esc(wd.zh)} · 提示：${ui.meaning(wd)}</div>
          ${inputHtml()}`;
      }
      el.innerHTML = `<div class="study-wrap">
        <div class="study-top">
          <a class="btn sm ghost" href="#/quiz">✕</a>
          <div class="progress"><span style="width:${App.pct(i, questions.length)}%"></span></div>
          <span class="small muted nowrap">${i + 1}/${questions.length} · ✅ ${right}</span>
        </div>
        <div class="card" style="padding:24px 20px">
          <div class="row between tiny muted"><span>${TYPES[q.type]}</span><span>${ui.starBtn(wd.w)}</span></div>
          ${body}
          <div id="fb"></div>
        </div>
        <div class="center tiny muted">快捷键：1-4 选择 · Enter 提交 / 下一题</div>
      </div>`;
      const inp = el.querySelector('.answer-input');
      if (inp) setTimeout(() => inp.focus(), 50);
      if (q.type === 'listen') App.speak(wd.w);
      else if (q.type === 'en2zh' && store.settings().autoSpeak) App.speak(wd.w);
    }

    const inputHtml = () => `<input class="answer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="输入单词，回车提交">
      <div class="row mt" style="justify-content:center"><button class="btn primary" data-submit>提交</button><button class="btn ghost" data-skip>不会，看答案</button></div>`;

    function feedback(right, extra) {
      const q = questions[i];
      const wd = App.WORDS[q.id];
      el.querySelector('#fb').innerHTML = `<div class="feedback ${right ? 'right' : 'wrong'}">
        <div><b>${right ? '✅ 正确！' : '❌ 错了'}</b> ${extra || ''}</div>
        <div class="mt" style="margin-top:6px"><b style="font-size:1.1rem">${esc(wd.w)}</b> <span class="ipa">${esc(wd.ipa)}</span> ${ui.speakBtn(wd.w)} ${ui.meaning(wd)}</div>
        <div class="small">${App.highlight(wd.en, wd.w)}</div>
        <div class="small muted">${esc(wd.zh)}</div>
        <button class="btn primary block mt" data-nextq>下一题 <span class="kbd" style="color:#fff;background:transparent">Enter</span></button>
      </div>`;
      if (!right || q.type !== 'listen') App.speak(wd.w);
    }

    function record(right, input) {
      const q = questions[i];
      answered = true;
      results.push({ id: q.id, right, input, type: q.type });
      store.quizResult(App.WORDS[q.id].w, right);
    }

    function choose(oid) {
      if (answered) return;
      const q = questions[i];
      const right = +oid === q.id;
      App.$$('.option', el).forEach((b) => {
        b.disabled = true;
        if (+b.dataset.opt === q.id) b.classList.add('right');
        else if (b.dataset.opt === String(oid)) b.classList.add('wrong');
      });
      record(right);
      feedback(right);
    }

    function submit(skip) {
      if (answered) return;
      const q = questions[i];
      const wd = App.WORDS[q.id];
      const inp = el.querySelector('.answer-input');
      const val = inp.value;
      if (!skip && !val.trim()) { inp.focus(); return; }
      const answer = q.type === 'cloze' ? q.hit.text : wd.w;
      const right = !skip && App.norm(val) === App.norm(answer);
      inp.classList.add(right ? 'right' : 'wrong');
      inp.readOnly = true;
      record(right, val);
      let extra = '';
      if (!right && !skip) {
        const dist = App.levenshtein(App.norm(val), App.norm(answer));
        const close = dist <= Math.max(2, Math.floor(answer.length / 3));
        // 只有拼得接近时才逐字母对比；差太多时对比反而看不懂
        extra = close ? `${dist === 1 ? '差一点点！' : ''}拼写对比（<del>红色</del>多余，<ins>绿色</ins>漏掉）：${App.diffHtml(val, answer)}` : `你写的是「${esc(val.trim())}」`;
        if (q.type === 'cloze' && App.norm(val) === App.norm(wd.w)) extra = `单词对了，但这里要用 <b>${esc(answer)}</b> 这个形式。`;
      }
      if (q.type === 'cloze') extra += ` 答案：<b>${esc(answer)}</b>`;
      feedback(right, extra);
    }

    function next() { i++; draw(); }

    function finish() {
      if (finished) return;
      finished = true;
      const right = results.filter((r) => r.right).length;
      const wrong = results.filter((r) => !r.right);
      lastRetry = [...new Set(wrong.map((r) => r.id))];
      const score = App.pct(right, results.length);
      el.innerHTML = `<div class="study-wrap"><div class="card">
        <div class="center">
          <div style="font-size:48px">${score >= 90 ? '🏆' : score >= 70 ? '👍' : '💪'}</div>
          <h2>得分 ${score}</h2>
          <p class="muted">答对 ${right} / ${results.length}。${score >= 90 ? '太棒了！' : score >= 70 ? '不错，错的再练一遍。' : '别灰心，错题明天会再出现，多练几次就记住了。'}</p>
        </div>
        ${wrong.length ? `<h3>错题（已加入错题本）</h3>
          <div class="table-wrap"><table class="tbl">
            <tr><th>单词</th><th>意思</th><th>你的答案</th></tr>
            ${wrong.map((r) => { const wd = App.WORDS[r.id]; return `<tr class="clickable" data-detail="${esc(wd.w)}"><td><b>${esc(wd.w)}</b> ${ui.speakBtn(wd.w)}</td><td>${ui.meaning(wd)}</td><td class="bad-text">${r.input != null ? esc(r.input) || '（跳过）' : '选错'}</td></tr>`; }).join('')}
          </table></div>` : ''}
        <div class="row mt" style="justify-content:center">
          ${wrong.length ? `<a class="btn primary" href="#/quiz?scope=retry&type=${query.type === 'en2zh' || query.type === 'zh2en' ? 'spell' : query.type}">🔁 只练错题</a>` : ''}
          <a class="btn" href="#/quiz?${new URLSearchParams(query).toString()}">再来一轮</a>
          <a class="btn" href="#/quiz">换个测试</a>
          <a class="btn ghost" href="#/">回首页</a>
        </div>
      </div></div>`;
    }

    el.addEventListener('click', (e) => {
      const o = e.target.closest('[data-opt]');
      if (o) return choose(o.dataset.opt);
      if (e.target.closest('[data-submit]')) return submit(false);
      if (e.target.closest('[data-skip]')) return submit(true);
      if (e.target.closest('[data-nextq]')) return next();
      if (e.target.closest('[data-slow]')) App.speak(App.WORDS[questions[i].id].w, { rate: 0.55 });
    });
    const onKey = (e) => {
      if (finished || !document.getElementById('modal').hidden) return;
      const q = questions[i];
      if (!q) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (answered) next();
        else if (el.querySelector('.answer-input')) submit(false);
      } else if (/^[1-4]$/.test(e.key) && !answered && q.opts && !App.isTyping(e)) {
        choose(q.opts[+e.key - 1]);
      }
    };
    document.addEventListener('keydown', onKey);
    draw();
    return () => document.removeEventListener('keydown', onKey);
  }
})();
