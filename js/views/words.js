/* 词库：搜索、筛选、标记（收藏 / 错题 / 已学） */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  const FILTERS = [
    ['all', '全部'], ['new', '未学'], ['learned', '🟢 已学'],
    ['star', '⭐ 收藏'], ['err', '❌ 错题本'], ['fresh', '✨ 新补充'],
  ];
  const PAGE = 50;
  const ui_state = { stage: '', cat: '', page: 0, mask: '' };

  App.views.words = {
    title: '词库 / 标记',
    render(el, params, query) {
      const filter = params.filter || 'all';
      let q = query.q || '';
      if (ui_state.lastFilter !== filter || ui_state.lastQ !== q) ui_state.page = 0;
      ui_state.lastFilter = filter;
      ui_state.lastQ = q;

      const match = (wd) => {
        const s = store.ws(wd.w) || {};
        switch (filter) {
          case 'new': if (store.isLearned(wd.w)) return false; break;
          case 'learned': if (!store.isLearned(wd.w)) return false; break;
          case 'star': if (!s.star) return false; break;
          case 'err': if (!s.err) return false; break;
          case 'fresh': if (!wd.isNew) return false; break;
          default:
        }
        if (ui_state.stage && wd.s !== +ui_state.stage) return false;
        if (ui_state.cat) { const g = App.WB.groups[wd.g]; if (g.icon + ' ' + g.cat !== ui_state.cat) return false; }
        if (q) {
          const k = q.toLowerCase();
          if (/[一-龥]/.test(k)) return wd.mean.includes(k) || wd.note.includes(k) || wd.zh.includes(k);
          return wd.w.toLowerCase().includes(k);
        }
        return true;
      };

      const draw = () => {
        let list = App.WORDS.filter(match);
        if (q && !/[一-龥]/.test(q)) {
          const k = q.toLowerCase();
          list.sort((a, b) => (b.w.toLowerCase() === k) - (a.w.toLowerCase() === k) || (b.w.toLowerCase().startsWith(k)) - (a.w.toLowerCase().startsWith(k)) || a.id - b.id);
        }
        if (filter === 'err') list.sort((a, b) => (store.ws(b.w).err - store.ws(a.w).err));
        const pages = Math.max(1, Math.ceil(list.length / PAGE));
        ui_state.page = Math.min(ui_state.page, pages - 1);
        const slice = list.slice(ui_state.page * PAGE, (ui_state.page + 1) * PAGE);

        el.innerHTML = `
          <div class="card">
            <div class="row mb">
              <input type="search" id="q" placeholder="🔎 搜索英文或中文…" value="${esc(q)}" style="flex:1;min-width:180px">
              <select id="stage"><option value="">全部阶段</option>${App.WB.stages.map((s) => `<option value="${s.id}" ${+ui_state.stage === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
              <select id="cat"><option value="">全部主题</option>${App.CATS.map((c) => `<option ${ui_state.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
            </div>
            <div class="row">
              <div class="seg">${FILTERS.map(([k, v]) => `<button data-filter="${k}" class="${filter === k ? 'active' : ''}">${v}</button>`).join('')}</div>
            </div>
          </div>
          <div class="card">
            <div class="row between mb">
              <b>共 ${list.length} 个单词</b>
              <div class="row">
                <div class="seg" id="maskSeg">${[['', '显示全部'], ['zh', '遮中文'], ['en', '遮英文']].map(([k, v]) => `<button data-m="${k}" class="${ui_state.mask === k ? 'active' : ''}">${v}</button>`).join('')}</div>
                ${list.length ? `<a class="btn sm" href="#/quiz?scope=${filter === 'star' || filter === 'err' ? filter : 'learned'}">✍️ 测试</a>` : ''}
              </div>
            </div>
            ${filter === 'new' ? '<div class="tip-box small">💡 已经很熟的词（比如 mother、apple），点右边的 ✓ 直接标为已学，不用再花时间背。</div>' : ''}
            ${slice.length ? `<div class="word-list">${slice.map((wd) => rowHtml(wd)).join('')}</div>` : '<div class="empty"><div class="big">🗂️</div>没有符合条件的单词</div>'}
            ${pages > 1 ? `<div class="pager">
              <button class="btn sm" data-page="${ui_state.page - 1}" ${ui_state.page === 0 ? 'disabled' : ''}>上一页</button>
              <span class="small muted">${ui_state.page + 1} / ${pages}</span>
              <button class="btn sm" data-page="${ui_state.page + 1}" ${ui_state.page >= pages - 1 ? 'disabled' : ''}>下一页</button>
            </div>` : ''}
          </div>`;
      };

      const rowHtml = (wd) => {
        const html = ui.wordRow(wd, { mask: ui_state.mask });
        const unit = `<a class="tiny muted" href="#/unit/${wd.d}" title="所在单元">U${wd.d}</a>`;
        return html.replace('<div class="actions">', `<div class="actions">${unit}`);
      };

      draw();

      el.addEventListener('click', (e) => {
        const f = e.target.closest('[data-filter]');
        if (f) { App.go('#/words' + (f.dataset.filter === 'all' ? '' : '/' + f.dataset.filter) + (q ? '?q=' + encodeURIComponent(q) : '')); return; }
        const p = e.target.closest('[data-page]');
        if (p && !p.disabled) { ui_state.page = +p.dataset.page; draw(); window.scrollTo(0, 0); return; }
        const m = e.target.closest('[data-m]');
        if (m) { ui_state.mask = m.dataset.m; draw(); }
      });
      el.addEventListener('change', (e) => {
        if (e.target.id === 'stage') { ui_state.stage = e.target.value; ui_state.page = 0; draw(); }
        if (e.target.id === 'cat') { ui_state.cat = e.target.value; ui_state.page = 0; draw(); }
      });
      el.addEventListener('input', App.debounce((e) => {
        if (e.target.id !== 'q') return;
        q = query.q = e.target.value.trim(); // 写回 query，页面刷新后搜索词还在
        ui_state.page = 0;
        ui_state.lastQ = q;
        const pos = e.target.selectionStart;
        draw();
        const qi = el.querySelector('#q');
        qi.focus();
        qi.setSelectionRange(pos, pos);
      }, 300));
    },
  };
})();
