/* 单元详情：按场景分组浏览单词，可遮挡自测 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  let mask = '';

  App.views.unit = {
    nav: 'plan',
    title: (p) => `第 ${p.d} 单元`,
    render(el, params) {
      const d = +params.d;
      const day = App.DAY_MAP[d];
      if (!day) { el.innerHTML = '<div class="empty"><div class="big">🤔</div>没有这个单元。<a href="#/plan">返回计划</a></div>'; return; }
      const done = store.unitLearned(d);
      const pr = store.unitProgress(d);
      const prev = App.DAY_MAP[d - 1] ? d - 1 : null;
      const next = App.DAY_MAP[d + 1] ? d + 1 : null;
      const stage = App.WB.stages[day.s - 1];

      el.innerHTML = `
        <div class="card">
          <div class="row between">
            <div>
              <h1 style="margin:0">📅 第 ${d} 单元 <span class="tag primary">${esc(stage.name)}</span> ${done ? '<span class="tag ok">已学完</span>' : ''}</h1>
              <div class="muted small" style="margin-top:4px">${day.n} 个单词 · ${day.groups.length} 个场景 · 已学 ${pr.seen} · 掌握 ${pr.mastered}${pr.err ? ` · <span class="bad-text">错题 ${pr.err}</span>` : ''}</div>
            </div>
            <div class="row">
              ${prev ? `<a class="btn sm" href="#/unit/${prev}">← 上一单元</a>` : ''}
              ${next ? `<a class="btn sm" href="#/unit/${next}">下一单元 →</a>` : ''}
            </div>
          </div>
          <div class="row mt">
            <a class="btn primary" href="#/learn/${d}">🃏 卡片学习</a>
            <a class="btn" href="#/quiz?scope=unit&unit=${d}&type=en2zh">🅰️ 看英选中</a>
            <a class="btn" href="#/quiz?scope=unit&unit=${d}&type=spell">⌨️ 看中写英</a>
            <a class="btn" href="#/quiz?scope=unit&unit=${d}&type=listen">🎧 听写</a>
            <a class="btn" href="#/quiz?scope=unit&unit=${d}&type=cloze">📝 例句填空</a>
            <a class="btn" href="#/sentence?src=unit&unit=${d}">💬 造句</a>
            <span class="spacer"></span>
            <button class="btn ${done ? '' : 'ok'}" id="markUnit">${done ? '↩️ 标为未学' : '✅ 标为已学'}</button>
          </div>
        </div>

        <div class="card">
          <div class="row mb">
            <b>自测模式：</b>
            <div class="seg" id="maskSeg">
              ${[['', '全部显示'], ['zh', '遮住中文'], ['en', '遮住英文'], ['ex', '遮住例句']].map(([k, v]) => `<button data-m="${k}" class="${mask === k ? 'active' : ''}">${v}</button>`).join('')}
            </div>
            <button class="btn sm" id="playAll">▶️ 连读本单元</button>
            <span class="spacer"></span>
            <span class="tiny muted">点模糊处揭开 · 点单词看详情 · ☆ 收藏</span>
          </div>
          ${day.groups.map((gid) => {
            const g = App.WB.groups[gid];
            return `<div class="group">
              <div class="group-head"><span class="tag">${esc(g.icon)} ${esc(g.cat)}</span><h3>${esc(g.title)}</h3><span class="tiny muted">${g.words.length} 词</span></div>
              ${ui.tipBlock(g)}
              <div class="word-list">${g.words.map((id) => ui.wordRow(App.WORDS[id], { mask })).join('')}</div>
            </div>`;
          }).join('')}
        </div>
        <div class="row between">
          ${prev ? `<a class="btn" href="#/unit/${prev}">← 第 ${prev} 单元</a>` : '<span></span>'}
          ${next ? `<a class="btn" href="#/unit/${next}">第 ${next} 单元 →</a>` : ''}
        </div>`;

      el.querySelector('#maskSeg').addEventListener('click', (e) => {
        const b = e.target.closest('[data-m]');
        if (!b) return;
        mask = b.dataset.m;
        App.refresh(true);
      });
      el.querySelector('#markUnit').addEventListener('click', () => {
        if (done) {
          if (!App.confirm('标为未学？（单词的复习进度会保留）')) return;
          store.markUnit(d, false);
        } else {
          if (pr.seen < pr.total && !App.confirm(`这个单元还有 ${pr.total - pr.seen} 个单词没学过。\n标为已学后，这些词会从明天开始进入复习。确定吗？`)) return;
          // 没学过的词加入复习队列
          day.wordIds.forEach((id) => { const w = App.WORDS[id].w; if (store.statusOf(w) === 'new') store.grade(w, 'hard', { noReviewCount: true }); });
          store.markUnit(d, true);
          App.toast('✅ 已标为学完，明天开始复习');
        }
        App.refresh(true);
      });

      // 连读：单词 + 中文停顿 + 下一个
      let playing = false;
      let timer = null;
      const playBtn = el.querySelector('#playAll');
      const stop = () => { playing = false; clearTimeout(timer); playBtn.textContent = '▶️ 连读本单元'; if (window.speechSynthesis) speechSynthesis.cancel(); };
      playBtn.addEventListener('click', () => {
        if (playing) return stop();
        playing = true;
        playBtn.textContent = '⏸ 停止';
        let i = 0;
        const step = () => {
          if (!playing || i >= day.wordIds.length) return stop();
          const wd = App.WORDS[day.wordIds[i++]];
          App.$$('.w-item').forEach((r) => (r.style.background = ''));
          const row = el.querySelector(`[data-word-row="${CSS.escape(wd.w)}"]`);
          if (row) { row.style.background = 'var(--primary-soft)'; row.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
          App.speak(wd.w);
          timer = setTimeout(step, 2200);
        };
        step();
      });
      return stop;
    },
  };
})();
