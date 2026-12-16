/* 首页：今日任务 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  const greet = () => {
    const h = new Date().getHours();
    if (h < 6) return '夜深了，学完早点休息 🌙';
    if (h < 11) return 'Good morning! 早上好 ☀️';
    if (h < 14) return 'Good afternoon! 中午好 🍱';
    if (h < 18) return 'Good afternoon! 下午好 ☕';
    return 'Good evening! 晚上好 🌆';
  };

  App.views.home = {
    title: '今日',
    render(el) {
      const st = store.settings();
      const p = store.plan();
      const t = store.totals();
      const h = store.state.history[App.today()] || {};
      const streak = store.streak();
      const minutes = Math.round((h.sec || 0) / 60);

      const unitTask = (d) => {
        const day = App.DAY_MAP[d];
        const done = store.unitLearned(d);
        const pr = store.unitProgress(d);
        return `<div class="task ${done ? 'done' : ''}">
          <div class="t-icon">${done ? '✅' : '📗'}</div>
          <div class="t-body">
            <div class="t-title">第 ${d} 单元 · ${day.n} 词 <span class="tag">${App.STAGE_NAMES[day.s]}</span></div>
            <div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(day.topic)}</div>
            <div class="mt" style="margin-top:6px">${ui.progress(pr.seen, pr.total, done ? 'ok' : '')}</div>
          </div>
          <div class="row" style="flex-wrap:nowrap">
            <a class="btn sm ${done ? '' : 'primary'}" href="#/unit/${d}">${done ? '再看看' : '开始学'}</a>
            <a class="btn sm" href="#/dialogue/${d}">🎭 对话</a>
          </div>
        </div>`;
      };

      const allUnitsDone = p.todayUnits.every((d) => store.unitLearned(d));
      const next = p.all.find((d) => !store.unitLearned(d));
      const behindText = p.behind > 0
        ? `<span class="warn-text">比计划落后 ${p.behind} 个单元，今天可以多学一点。</span>`
        : p.behind < 0 ? `<span>比计划超前 ${-p.behind} 个单元，很棒！👍</span>` : '<span>正好跟上计划进度 👌</span>';

      el.innerHTML = `
        <div class="card hero">
          <div class="row between">
            <div>
              <div style="font-size:1.35rem;font-weight:700">${greet()}</div>
              <div class="muted">3 个月计划第 <b>${p.dayIndex + 1}</b> / ${p.totalDays} 天 · 已连续学习 <b>${streak}</b> 天 · 今天学了 ${minutes} 分钟</div>
            </div>
            <div style="text-align:right">
              <div style="font-size:2rem;font-weight:800;line-height:1">${t.seen}</div>
              <div class="muted small">已学 / ${t.total} 词</div>
            </div>
          </div>
          <div class="mt">${ui.progress(p.learned, p.all.length)}</div>
          <div class="small muted" style="margin-top:6px">计划单元 ${p.learned}/${p.all.length} · 按当前速度预计 ${p.finishDate} 完成 · ${behindText}</div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-title">📋 今日任务 <span class="spacer"></span><a class="small" href="#/guide">怎么学？</a></div>
            <div class="small muted">① 学新单元（每天 ${p.per} 个）：看单词 → 练对话 → 标为已学</div>
            ${p.todayUnits.map(unitTask).join('') || '<div class="empty">🎉 计划内的单元全部学完了！</div>'}
            ${allUnitsDone && next ? `<div class="row mt"><span class="small muted">今天的新单元学完了，状态好可以继续：</span><a class="btn sm" href="#/unit/${next}">学第 ${next} 单元</a></div>` : ''}
            <div class="task">
              <div class="t-icon">✍️</div>
              <div class="t-body">
                <div class="t-title">② 小测验</div>
                <div class="small muted">拼写 + 听写，检验今天学的单词</div>
              </div>
              <a class="btn sm" href="#/quiz?scope=today&type=mix">测一测</a>
            </div>
          </div>

          <div>
            <div class="grid grid-2">
              <a class="card stat" href="#/words/learned" style="color:inherit;text-decoration:none"><div class="num ok-text">${t.seen}</div><div class="label">🟢 已学</div></a>
              <a class="card stat" href="#/words/new" style="color:inherit;text-decoration:none"><div class="num">${t.total - t.seen}</div><div class="label">⚪ 未学</div></a>
              <a class="card stat" href="#/words/star" style="color:inherit;text-decoration:none"><div class="num" style="color:var(--star)">${t.star}</div><div class="label">⭐ 收藏</div></a>
              <a class="card stat" href="#/words/err" style="color:inherit;text-decoration:none"><div class="num bad-text">${t.err}</div><div class="label">❌ 错题本</div></a>
            </div>
            <div class="card">
              <div class="card-title">🎯 三个阶段</div>
              ${App.WB.stages.map((s) => {
                const ids = App.WORDS.filter((w) => w.s === s.id);
                const seen = ids.filter((w) => store.isLearned(w.w)).length;
                return `<div class="mb">
                  <div class="row between small"><b>${esc(s.name)}${s.id === 3 && !st.includeOptional ? ' <span class="tag">计划外·选学</span>' : ''}</b><span class="muted">已学 ${seen} / ${ids.length}</span></div>
                  <div style="margin-top:4px">${ui.progress(seen, ids.length, 'ok')}</div>
                </div>`;
              }).join('')}
            </div>
            <div class="card">
              <div class="card-title">🔎 快速查词</div>
              <form id="quickSearch" class="row" style="flex-wrap:nowrap">
                <input type="search" name="q" placeholder="输入英文或中文" style="flex:1">
                <button class="btn primary">搜索</button>
              </form>
            </div>
          </div>
        </div>`;

      el.querySelector('#quickSearch').addEventListener('submit', (e) => {
        e.preventDefault();
        const q = e.target.q.value.trim();
        App.go('#/words?q=' + encodeURIComponent(q));
      });
    },
  };
})();
