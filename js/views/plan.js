/* 学习计划：194 个单元总览 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store } = App;
  App.views = App.views || {};

  let filter = 'all';

  App.views.plan = {
    title: '学习计划',
    render(el) {
      const p = store.plan();
      const st = store.settings();
      const today = App.today();
      const inPlan = new Set(p.all);

      const unitCard = (day) => {
        const done = store.unitLearned(day.d);
        const pr = store.unitProgress(day.d);
        const isToday = p.todayUnits.includes(day.d) && !done;
        const date = p.scheduled[day.d];
        const learnedOn = done ? store.state.units[day.d].learned : '';
        const late = !done && date && date < today;
        return `<a class="unit-card ${done ? 'done' : ''} ${isToday ? 'today' : ''}" href="#/unit/${day.d}" data-unit="${day.d}">
          <div class="row between">
            <span class="u-no">第 ${day.d} 单元</span>
            <span class="tiny muted">${day.n} 词</span>
          </div>
          <div class="u-topic">${esc(day.topic)}</div>
          ${App.ui.progress(pr.seen, pr.total, done ? 'ok' : '')}
          <div class="row between tiny" style="margin-top:6px">
            <span class="${late ? 'warn-text' : 'muted'}">${done ? `✅ ${learnedOn} 学完` : isToday ? '👉 今日任务' : date ? `计划 ${date}` : '选学'}</span>
            <span class="muted">${pr.mastered ? `掌握 ${pr.mastered}` : ''}${pr.err ? ` · <span class="bad-text">错 ${pr.err}</span>` : ''}</span>
          </div>
        </a>`;
      };

      const stageBlock = (s) => {
        const days = App.WB.days.filter((d) => d.s === s.id).filter((d) => {
          if (filter === 'todo') return !store.unitLearned(d.d);
          if (filter === 'done') return store.unitLearned(d.d);
          if (filter === 'err') return store.unitProgress(d.d).err > 0;
          return true;
        });
        const doneCount = s.days.filter((d) => store.unitLearned(d)).length;
        const words = s.days.reduce((a, d) => a + App.DAY_MAP[d].n, 0);
        return `<div class="card">
          <div class="card-title">🎯 第${['', '一', '二', '三'][s.id]}阶段：${esc(s.name)}
            <span class="tag">${s.days.length} 单元 · ${words} 词</span>
            ${!inPlan.has(s.days[0]) ? '<span class="tag warn">未加入计划</span>' : ''}
            <span class="spacer"></span><span class="small muted">已学 ${doneCount}/${s.days.length}</span>
          </div>
          <p class="small muted">${esc(s.desc)}</p>
          ${days.length ? `<div class="unit-grid">${days.map(unitCard).join('')}</div>` : '<div class="empty small">没有符合条件的单元</div>'}
        </div>`;
      };

      el.innerHTML = `
        <div class="card">
          <div class="card-title">📅 我的 3 个月计划</div>
          <div class="grid grid-4">
            <div><div class="muted small">开始日期</div><b>${st.startDate}</b></div>
            <div><div class="muted small">每天新学</div><b>${p.per} 个单元（约 ${Math.round(p.all.reduce((a, d) => a + App.DAY_MAP[d].n, 0) / p.all.length * p.per)} 词）</b></div>
            <div><div class="muted small">计划完成</div><b>${p.planEnd}</b>（共 ${p.totalDays} 天）</div>
            <div><div class="muted small">按实际进度预计</div><b>${p.finishDate}</b></div>
          </div>
          <div class="mt">${App.ui.progress(p.learned, p.all.length)}</div>
          <div class="row between mt">
            <span class="small muted">已学 ${p.learned} / ${p.all.length} 个单元。${p.behind > 0 ? `<span class="warn-text">落后计划 ${p.behind} 个单元</span>` : '进度正常'}</span>
            <a class="btn sm" href="#/settings">调整计划</a>
          </div>
        </div>
        <div class="row mb">
          <div class="seg" id="planFilter">
            ${[['all', '全部'], ['todo', '未学'], ['done', '已学'], ['err', '有错题']].map(([k, v]) => `<button data-f="${k}" class="${filter === k ? 'active' : ''}">${v}</button>`).join('')}
          </div>
          <span class="spacer"></span>
          <span class="small muted">点击单元查看单词、学习、测试</span>
        </div>
        ${App.WB.stages.map(stageBlock).join('')}`;

      el.querySelector('#planFilter').addEventListener('click', (e) => {
        const b = e.target.closest('[data-f]');
        if (!b) return;
        filter = b.dataset.f;
        App.refresh();
      });
    },
  };
})();
