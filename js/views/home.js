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
      const due = store.dueCount();
      const dueToday = Math.min(due, st.reviewLimit);
      const h = store.state.history[App.today()] || {};
      const reviewedToday = h.review || 0;
      const sentToday = h.sent || 0;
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
            <a class="btn sm" href="#/unit/${d}">浏览</a>
            <a class="btn sm ${done ? '' : 'primary'}" href="#/learn/${d}">${done ? '再学' : '开始学'}</a>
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
            <div class="task ${due === 0 && reviewedToday > 0 ? 'done' : ''}">
              <div class="t-icon">🔁</div>
              <div class="t-body">
                <div class="t-title">① 先复习</div>
                <div class="small muted">${due ? `有 <b class="bad-text">${due}</b> 个单词到期${due > st.reviewLimit ? `（今天先复习 ${dueToday} 个）` : ''}` : reviewedToday ? `今天已复习 ${reviewedToday} 个` : '今天没有要复习的单词'}</div>
              </div>
              ${due ? '<a class="btn sm primary" href="#/review">开始复习</a>' : ''}
            </div>
            <div class="small muted" style="margin:10px 0 0">② 再学新单元（每天 ${p.per} 个）</div>
            ${p.todayUnits.map(unitTask).join('') || '<div class="empty">🎉 计划内的单元全部学完了！</div>'}
            ${allUnitsDone && next ? `<div class="row mt"><span class="small muted">今天的新单元学完了，状态好可以继续：</span><a class="btn sm" href="#/learn/${next}">学第 ${next} 单元</a></div>` : ''}
            <div class="task ${sentToday >= 4 ? 'done' : ''}">
              <div class="t-icon">💬</div>
              <div class="t-body">
                <div class="t-title">③ 造句练习</div>
                <div class="small muted">用今天学的词写 4 个句子（今天已写 ${sentToday} 句）</div>
              </div>
              <a class="btn sm" href="#/sentence?src=today">去造句</a>
            </div>
            <div class="task">
              <div class="t-icon">✍️</div>
              <div class="t-body">
                <div class="t-title">④ 小测验</div>
                <div class="small muted">拼写 + 听写，检验今天学的单词</div>
              </div>
              <a class="btn sm" href="#/quiz?scope=today&type=mix">测一测</a>
            </div>
          </div>

          <div>
            <div class="grid grid-2">
              <div class="card stat"><div class="num">${t.learning}</div><div class="label">🟠 学习中</div></div>
              <div class="card stat"><div class="num ok-text">${t.mastered}</div><div class="label">🟢 已掌握</div></div>
              <a class="card stat" href="#/words/star" style="color:inherit;text-decoration:none"><div class="num" style="color:var(--star)">${t.star}</div><div class="label">⭐ 收藏</div></a>
              <a class="card stat" href="#/words/err" style="color:inherit;text-decoration:none"><div class="num bad-text">${t.err}</div><div class="label">❌ 错题本</div></a>
            </div>
            <div class="card">
              <div class="card-title">🎯 三个阶段</div>
              ${App.WB.stages.map((s) => {
                const ids = App.WORDS.filter((w) => w.s === s.id);
                const seen = ids.filter((w) => store.statusOf(w.w) !== 'new').length;
                const mastered = ids.filter((w) => store.statusOf(w.w) === 'mastered').length;
                return `<div class="mb">
                  <div class="row between small"><b>${esc(s.name)}${s.id === 3 && !st.includeOptional ? ' <span class="tag">计划外·选学</span>' : ''}</b><span class="muted">已学 ${seen} · 掌握 ${mastered} / ${ids.length}</span></div>
                  <div class="progress" style="margin-top:4px"><span class="ok" style="width:${App.pct(mastered, ids.length)}%"></span><span style="width:${App.pct(seen - mastered, ids.length)}%"></span></div>
                </div>`;
              }).join('')}
              <div class="small muted">绿色 = 已掌握（复习间隔 ≥ 30 天），蓝色 = 学习中</div>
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
