/* 学习统计 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store } = App;
  App.views = App.views || {};

  App.views.stats = {
    title: '统计',
    render(el) {
      const H = store.state.history;
      const today = App.today();
      const t = store.totals();
      let sumRight = 0, sumWrong = 0, sumSec = 0, activeDays = 0;
      for (const d in H) {
        const h = H[d];
        sumRight += h.right || 0; sumWrong += h.wrong || 0; sumSec += h.sec || 0;
        if (store.activity(d) > 0) activeDays++;
      }

      // 热力图：最近 20 周
      const weeks = 20;
      const end = App.parseDate(today);
      const dow = (end.getDay() + 6) % 7; // 周一 = 0
      const start = App.addDays(today, -dow - (weeks - 1) * 7); // 从 (weeks-1) 周前的周一开始，每列一周
      const cells = [];
      for (let d = start; d <= today; d = App.addDays(d, 1)) {
        const n = store.activity(d);
        const lv = n === 0 ? 0 : n < 20 ? 1 : n < 50 ? 2 : n < 100 ? 3 : 4;
        cells.push(`<i class="l${lv} ${d === today ? 'today' : ''}" title="${d}：${n} 次练习"></i>`);
      }

      // 最近 30 天柱状图
      const days30 = Array.from({ length: 30 }, (_, k) => App.addDays(today, k - 29));
      const max30 = Math.max(1, ...days30.map((d) => (H[d] ? (H[d].learn || 0) + (H[d].quiz || 0) : 0)));

      // 各主题进度
      const cats = {};
      App.WORDS.forEach((w) => {
        const g = App.WB.groups[w.g];
        const k = g.icon + ' ' + g.cat;
        const c = cats[k] || (cats[k] = { total: 0, seen: 0 });
        c.total++;
        if (store.isLearned(w.w)) c.seen++;
      });

      el.innerHTML = `
        <div class="grid grid-4">
          <div class="card stat"><div class="num">${t.seen}</div><div class="label">已学单词 / ${t.total}</div></div>
          <div class="card stat"><div class="num">${activeDays}</div><div class="label">学习天数 · 连续 ${store.streak()} 天</div></div>
          <div class="card stat"><div class="num">${Math.round(sumSec / 3600 * 10) / 10}</div><div class="label">累计学习小时</div></div>
          <div class="card stat"><div class="num">${App.pct(sumRight, sumRight + sumWrong)}%</div><div class="label">测试正确率（${sumRight + sumWrong} 题）</div></div>
          <div class="card stat"><div class="num" style="color:var(--star)">${t.star}</div><div class="label">收藏</div></div>
          <div class="card stat"><div class="num bad-text">${t.err}</div><div class="label">错题本</div></div>
        </div>

        <div class="card">
          <div class="card-title">🗓️ 学习日历（最近 ${weeks} 周）</div>
          <div class="heatmap">${cells.join('')}</div>
          <div class="tiny muted mt">颜色越深，当天练习越多。坚持每天打卡比一次学很多更有效。</div>
        </div>

        <div class="card">
          <div class="card-title">📊 最近 30 天 <span class="spacer"></span>
            <span class="legend"><i style="background:var(--primary)"></i>新学</span><span class="legend"><i style="background:color-mix(in srgb, var(--ok) 70%, transparent)"></i>测试题数</span></div>
          <div class="bars">${days30.map((d) => { const h = H[d] || {}; return `<div class="bar" title="${d}：新学 ${h.learn || 0}，测试 ${h.quiz || 0} 题"><span class="a" style="height:${(h.learn || 0) / max30 * 100}%"></span><span class="b" style="height:${(h.quiz || 0) / max30 * 100}%"></span></div>`; }).join('')}</div>
          <div class="bars-x">${days30.map((d, k) => `<span>${k % 5 === 4 || k === 29 ? d.slice(5) : ''}</span>`).join('')}</div>
        </div>

        <div class="card">
          <div class="card-title">🧩 各主题学习进度</div>
          <div class="table-wrap"><table class="tbl">
            <tr><th>主题</th><th>词数</th><th>已学</th><th style="width:40%">进度</th></tr>
            ${Object.entries(cats).sort((a, b) => b[1].seen / b[1].total - a[1].seen / a[1].total).map(([k, c]) => `<tr>
              <td class="nowrap">${esc(k)}</td><td>${c.total}</td><td>${c.seen}</td>
              <td>${App.ui.progress(c.seen, c.total, 'ok')}</td>
            </tr>`).join('')}
          </table></div>
        </div>`;
    },
  };
})();
