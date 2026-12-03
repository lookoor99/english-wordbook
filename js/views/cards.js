/* 闪卡：单元学习（learn）+ 到期复习（review） */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  const GRADES = [
    ['again', '不认识', 'bad', '明天再复习'],
    ['hard', '模糊', 'warn', '明天再复习'],
    ['good', '认识', 'ok', ''],
    ['easy', '太简单', 'primary', '30 天后'],
  ];

  /**
   * 运行一组卡片
   * queue 元素：{type:'group', g} 或 {type:'word', id, again:false}
   * opts: {mode:'learn'|'review', dir:'en'|'zh', title, onDone(summary)}
   */
  function runCards(el, queue, opts) {
    let i = 0;
    let revealed = false;
    const total = queue.filter((q) => q.type === 'word').length;
    const graded = new Set();
    const summary = { again: [], hard: [], good: [], easy: [] };
    let finished = false;

    function goodLabel(w) {
      const s = store.ws(w);
      if (s && s.lv && s.due > App.today()) return `${App.niceDate(s.due)}复习`;
      const lv = s && s.lv ? Math.min(store.MAX_LV, s.lv + 1) : 1;
      return `${store.INTERVALS[lv]} 天后`;
    }

    function draw() {
      if (i >= queue.length) return finish();
      const item = queue[i];
      const doneWords = graded.size;
      const top = `<div class="study-top">
        <a class="btn sm ghost" href="${opts.back || '#/'}">✕</a>
        <div class="progress"><span style="width:${App.pct(doneWords, total)}%"></span></div>
        <span class="small muted nowrap">${doneWords} / ${total}</span>
      </div>`;

      if (item.type === 'group') {
        const g = App.WB.groups[item.g];
        el.innerHTML = `<div class="study-wrap">${top}
          <div class="flash" style="text-align:left;justify-content:flex-start">
            <div><span class="tag">${esc(g.icon)} ${esc(g.cat)}</span></div>
            <h2 style="margin:4px 0">${esc(g.title)}</h2>
            <div class="small muted">先读记忆提示，在脑子里形成画面，再看单词 👇</div>
            ${ui.tipBlock(g)}
            <div class="row" style="gap:6px">${g.words.map((id) => `<span class="tag primary" style="font-size:14px">${esc(App.WORDS[id].w)}</span>`).join('')}</div>
          </div>
          <button class="btn primary lg block mt" data-next>开始这一组（${g.words.length} 词） <span class="kbd">空格</span></button>
        </div>`;
        return;
      }

      const wd = App.WORDS[item.id];
      // 学习新词：直接展示完整信息；复习或“再来一次”：先回忆再看答案
      const recall = opts.mode === 'review' || item.again;
      const showBack = !recall || revealed;
      const zhFirst = recall && opts.dir === 'zh';
      const front = zhFirst
        ? `<div class="f-mean">${ui.meaning(wd)}</div><div class="f-hint">想一想英文怎么说，${wd.w.length} 个字母，首字母 ${esc(wd.w[0])}</div>`
        : `<div class="f-word">${esc(wd.w)}</div><div><span class="ipa" style="font-size:15px">${esc(wd.ipa)}</span> ${ui.speakBtn(wd.w)}</div>`;
      const back = `
        ${zhFirst ? `<div class="f-word">${esc(wd.w)}</div><div><span class="ipa" style="font-size:15px">${esc(wd.ipa)}</span> ${ui.speakBtn(wd.w)}</div>` : `<div class="f-mean">${ui.meaning(wd)}</div>`}
        ${wd.note ? `<div class="note">💡 ${esc(wd.note)}</div>` : ''}
        <div class="f-ex">
          <div>${App.highlight(wd.en, wd.w)} ${ui.speakBtn(wd.en, '朗读例句')}</div>
          <div class="ex-zh">${esc(wd.zh)}</div>
        </div>`;
      const s = store.ws(wd.w);
      el.innerHTML = `<div class="study-wrap">${top}
        <div class="flash">
          <div class="row between" style="margin-top:-12px">
            <span class="tiny muted">${item.again ? '🔁 再来一次' : opts.mode === 'review' ? `复习 · 等级 ${s && s.lv || 0}` : `第 ${wd.d} 单元`}${wd.isNew ? ' · ✨新补充' : ''}</span>
            <span>${ui.starBtn(wd.w)}</span>
          </div>
          ${front}
          ${showBack ? back : `<div class="f-hint mt">先在心里说出${zhFirst ? '英文' : '中文意思'}，再看答案</div>`}
        </div>
        ${showBack
          ? `<div class="grade-bar">${GRADES.map(([k, label, cls, hint], n) => `<button class="btn ${cls}" data-grade="${k}">${label}<small>${k === 'good' ? goodLabel(wd.w) : hint} · ${n + 1}</small></button>`).join('')}</div>`
          : `<button class="btn primary lg block mt" data-reveal>显示答案 <span class="kbd">空格</span></button>`}
        <div class="center tiny muted mt">快捷键：空格 显示答案 · 1-4 评分 · P 朗读 · S 收藏</div>
      </div>`;
      // 英文第一次出现时自动朗读
      if (store.settings().autoSpeak && (zhFirst ? revealed : !revealed)) App.speak(wd.w);
    }

    function grade(g) {
      const item = queue[i];
      if (!item || item.type !== 'word') return;
      const wd = App.WORDS[item.id];
      if (!item.again) {
        store.grade(wd.w, g);
        summary[g].push(item.id);
        graded.add(item.id);
      }
      // 不认识/模糊的词，在 4~6 张卡之后再出现一次（不重复计分）
      if (g === 'again' || (g === 'hard' && !item.again)) {
        const pos = Math.min(queue.length, i + 1 + 4 + Math.floor(Math.random() * 3));
        queue.splice(pos, 0, { type: 'word', id: item.id, again: true });
      }
      i++;
      revealed = false;
      draw();
    }

    function finish() {
      if (finished) return;
      finished = true;
      const list = (arr, cls) => arr.map((id) => `<a href="javascript:void 0" class="tag ${cls}" data-detail="${esc(App.WORDS[id].w)}">${esc(App.WORDS[id].w)}</a>`).join(' ');
      el.innerHTML = `<div class="study-wrap"><div class="card center">
        <div style="font-size:48px">🎉</div>
        <h2>${esc(opts.title)} 完成！</h2>
        <p class="muted">本轮共 ${graded.size} 个单词</p>
        <div class="grid grid-4 mb">
          <div><div class="num bad-text" style="font-size:1.5rem;font-weight:700">${summary.again.length}</div><div class="small muted">不认识</div></div>
          <div><div class="num warn-text" style="font-size:1.5rem;font-weight:700">${summary.hard.length}</div><div class="small muted">模糊</div></div>
          <div><div class="num ok-text" style="font-size:1.5rem;font-weight:700">${summary.good.length}</div><div class="small muted">认识</div></div>
          <div><div class="num" style="font-size:1.5rem;font-weight:700;color:var(--primary)">${summary.easy.length}</div><div class="small muted">太简单</div></div>
        </div>
        ${summary.again.length + summary.hard.length ? `<div style="text-align:left" class="mb"><div class="small muted mb">需要加强的词（点击查看）：</div>${list(summary.again, 'bad')} ${list(summary.hard, 'warn')}</div>` : ''}
        <div id="doneActions" class="row" style="justify-content:center"></div>
      </div></div>`;
      opts.onDone && opts.onDone(el.querySelector('#doneActions'), summary);
    }

    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-next]')) { i++; revealed = false; draw(); }
      else if (e.target.closest('[data-reveal]')) { revealed = true; draw(); }
      else {
        const g = e.target.closest('[data-grade]');
        if (g) grade(g.dataset.grade);
      }
    });
    const onKey = (e) => {
      if (finished || App.isTyping(e) || !document.getElementById('modal').hidden) return;
      const item = queue[i];
      if (!item) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (item.type === 'group') { i++; revealed = false; draw(); }
        else if (!el.querySelector('[data-grade]')) { revealed = true; draw(); }
      } else if (/^[1-4]$/.test(e.key) && el.querySelector('[data-grade]')) {
        grade(GRADES[+e.key - 1][0]);
      } else if (e.key === 'p' || e.key === 'P') {
        if (item.type === 'word') App.speak(App.WORDS[item.id].w);
      } else if (e.key === 's' || e.key === 'S') {
        const b = el.querySelector('[data-star]');
        if (b) b.click();
      }
    };
    document.addEventListener('keydown', onKey);
    draw();
    return () => document.removeEventListener('keydown', onKey);
  }
  App.runCards = runCards;

  // ---------------- 单元学习 ----------------
  App.views.learn = {
    nav: 'plan',
    session: true,
    title: (p) => `学习第 ${p.d} 单元`,
    render(el, params) {
      const d = +params.d;
      const day = App.DAY_MAP[d];
      if (!day) { el.innerHTML = '<div class="empty">没有这个单元</div>'; return; }
      const queue = [];
      day.groups.forEach((gid) => {
        queue.push({ type: 'group', g: gid });
        App.WB.groups[gid].words.forEach((id) => queue.push({ type: 'word', id }));
      });
      return runCards(el, queue, {
        mode: 'learn',
        title: `第 ${d} 单元学习`,
        back: `#/unit/${d}`,
        onDone(actions) {
          store.markUnit(d, true);
          const next = store.plan().all.find((x) => !store.unitLearned(x));
          actions.innerHTML = `
            <a class="btn primary" href="#/quiz?scope=unit&unit=${d}&type=mix">✍️ 马上测一测</a>
            <a class="btn" href="#/sentence?src=unit&unit=${d}">💬 造句</a>
            ${next ? `<a class="btn" href="#/learn/${next}">下一单元（${next}）</a>` : ''}
            <a class="btn ghost" href="#/">回首页</a>`;
        },
      });
    },
  };

  // ---------------- 到期复习 ----------------
  let reviewDir = 'en';
  App.views.review = {
    title: '复习',
    session: true,
    render(el, params, query) {
      const st = store.settings();
      const due = store.dueWords();
      const src = query.src || 'due';
      let ids;
      if (src === 'star') ids = App.WORDS.filter((w) => (store.ws(w.w) || {}).star).map((w) => w.id);
      else if (src === 'err') ids = App.WORDS.filter((w) => (store.ws(w.w) || {}).err).map((w) => w.id);
      else ids = due.slice(0, st.reviewLimit).map((w) => App.BY_WORD[w].id);

      if (!query.go) {
        const fc = store.forecast(8);
        el.innerHTML = `<div class="study-wrap">
          <div class="card">
            <div class="card-title">🔁 间隔复习</div>
            <p class="small muted">复习比学新词更重要！按照遗忘曲线，单词会在学完后的第 1、2、4、7、15、30、60、120 天出现。答“认识”间隔变长，答“不认识”就从头开始。</p>
            <div class="grid grid-3 mb">
              <a class="card stat" style="margin:0;color:inherit;text-decoration:none" href="#/review?src=due"><div class="num ${due.length ? 'bad-text' : ''}">${due.length}</div><div class="label">今天到期${due.length > st.reviewLimit ? `（每天上限 ${st.reviewLimit}）` : ''}</div></a>
              <a class="card stat" style="margin:0;color:inherit;text-decoration:none" href="#/review?src=err"><div class="num">${store.totals().err}</div><div class="label">❌ 错题本</div></a>
              <a class="card stat" style="margin:0;color:inherit;text-decoration:none" href="#/review?src=star"><div class="num">${store.totals().star}</div><div class="label">⭐ 收藏</div></a>
            </div>
            <div class="row mb">
              <b>复习方式：</b>
              <div class="seg" id="dirSeg">
                <button data-dir="en" class="${reviewDir === 'en' ? 'active' : ''}">看英文 → 想中文</button>
                <button data-dir="zh" class="${reviewDir === 'zh' ? 'active' : ''}">看中文 → 想英文</button>
              </div>
            </div>
            <div class="row">
              <span class="small muted">当前：${{ due: '今天到期的单词', err: '错题本', star: '收藏的单词' }[src]}（${ids.length} 个）</span>
              <span class="spacer"></span>
              ${ids.length ? `<a class="btn primary lg" href="#/review?src=${src}&go=1">开始复习</a>` : ''}
            </div>
            ${!ids.length ? `<div class="empty"><div class="big">☕</div>${src === 'due' ? '今天没有需要复习的单词，去学新单元吧！' : '这里还没有单词'}<div class="mt"><a class="btn" href="#/">回到今日任务</a></div></div>` : ''}
          </div>
          <div class="card">
            <div class="card-title">📈 未来 7 天复习量</div>
            <div class="bars" style="height:110px">${fc.slice(1).map((n) => `<div class="bar" title="${n} 个"><span class="a" style="height:${App.pct(n, Math.max(...fc.slice(1), 1))}%"></span></div>`).join('')}</div>
            <div class="bars-x">${fc.slice(1).map((n, k) => `<span>${k === 0 ? '明天' : App.addDays(App.today(), k + 1).slice(5)}<br>${n}</span>`).join('')}</div>
          </div>
        </div>`;
        el.querySelector('#dirSeg').addEventListener('click', (e) => {
          const b = e.target.closest('[data-dir]');
          if (!b) return;
          reviewDir = b.dataset.dir;
          App.$$('#dirSeg button').forEach((x) => x.classList.toggle('active', x === b));
        });
        return;
      }

      if (!ids.length) { App.go('#/review'); return; }
      const queue = App.shuffle(ids).map((id) => ({ type: 'word', id }));
      return runCards(el, queue, {
        mode: 'review',
        dir: reviewDir,
        title: '复习',
        back: '#/review',
        onDone(actions) {
          const left = store.dueCount();
          actions.innerHTML = `
            ${left ? `<a class="btn primary" href="#/review?src=due&go=1">继续复习（还有 ${left} 个）</a>` : ''}
            <a class="btn" href="#/quiz?scope=due-today&type=spell">⌨️ 拼写巩固</a>
            <a class="btn ghost" href="#/">回首页</a>`;
        },
      });
    },
  };
})();
