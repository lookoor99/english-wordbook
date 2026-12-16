/* 可复用的 UI 片段 + 全局事件委托（发音、收藏、已学、单词详情） */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store } = App;

  const STATUS_TEXT = { new: '未学', learned: '已学' };
  const STATUS_TAG = { new: '', learned: 'ok' };
  App.STATUS_TEXT = STATUS_TEXT;

  App.ui = {
    speakBtn: (text, title) => `<button class="icon-btn" data-speak="${esc(text)}" title="${esc(title || '朗读')}">🔊</button>`,
    starBtn: (w) => {
      const s = store.ws(w);
      const on = s && s.star;
      return `<button class="icon-btn ${on ? 'on' : ''}" data-star="${esc(w)}" title="收藏 / 取消收藏">${on ? '★' : '☆'}</button>`;
    },
    learnBtn: (w) => {
      const on = store.isLearned(w);
      return `<button class="icon-btn learn-btn ${on ? 'on' : ''}" data-learn="${esc(w)}" title="标为已学 / 未学">✓</button>`;
    },
    statusDot: (w) => {
      const st = store.statusOf(w);
      const s = store.ws(w);
      const cls = s && s.err ? 'err' : st;
      return `<span class="status-dot ${cls}" title="${STATUS_TEXT[st]}${s && s.err ? ' · 错题' : ''}"></span>`;
    },
    statusTag: (w) => {
      const st = store.statusOf(w);
      const s = store.ws(w);
      let html = `<span class="tag ${STATUS_TAG[st]}">${STATUS_TEXT[st]}</span>`;
      if (s && s.err) html += ` <span class="tag bad">错 ${s.err}</span>`;
      return html;
    },
    meaning: (wd) => `<span class="pos">${esc(wd.pos)}</span>${esc(wd.mean)}`,
    progress: (value, total, cls) => `<div class="progress"><span class="${cls || ''}" style="width:${App.pct(value, total)}%"></span></div>`,

    /** 单词列表的一行 */
    wordRow: (wd, opts) => {
      opts = opts || {};
      const m = opts.mask || '';
      return `<div class="w-item" data-word-row="${esc(wd.w)}">
        <div>${App.ui.statusDot(wd.w)}</div>
        <div class="c-word ${m === 'en' ? 'masked' : ''}">
          <a href="javascript:void 0" class="word-en" data-detail="${esc(wd.w)}">${esc(wd.w)}</a>${wd.isNew ? ' <span class="new-mark" title="新补充的常用词">✨</span>' : ''}
          <div class="ipa">${esc(wd.ipa)}</div>
        </div>
        <div class="c-mean ${m === 'zh' ? 'masked' : ''}">
          ${App.ui.meaning(wd)}
          ${wd.note ? `<div class="note">💡 ${esc(wd.note)}</div>` : ''}
        </div>
        <div class="c-ex ${m === 'ex' ? 'masked' : ''}">
          <div class="ex-en">${App.highlight(wd.en, wd.w)} <button class="icon-btn" style="width:24px;height:24px;font-size:13px" data-speak="${esc(wd.en)}" title="朗读例句">🔈</button></div>
          <div class="ex-zh">${esc(wd.zh)}</div>
        </div>
        <div class="actions">${App.ui.speakBtn(wd.w)}${App.ui.learnBtn(wd.w)}${App.ui.starBtn(wd.w)}</div>
      </div>`;
    },

    tipBlock: (g) => `
      ${g.tips.map((t) => `<div class="tip-box">💡 ${esc(t)}</div>`).join('')}
      ${g.fams.length ? `<div class="fam-box">🔗 词族：${g.fams.map(esc).join('；')}</div>` : ''}`,
  };

  /** 单词详情弹窗 */
  App.showWord = (w) => {
    const wd = App.BY_WORD[w];
    if (!wd) return;
    const g = App.WB.groups[wd.g];
    const s = store.ws(w) || {};
    const html = `
      <div class="row" style="align-items:baseline">
        <h2 style="margin:0;font-size:1.8rem">${esc(wd.w)}</h2>
        <span class="ipa">${esc(wd.ipa)}</span>
        ${App.ui.speakBtn(wd.w)} ${App.ui.starBtn(wd.w)}
      </div>
      <div style="font-size:1.15rem;margin:6px 0">${App.ui.meaning(wd)}</div>
      ${wd.note ? `<div class="note">💡 ${esc(wd.note)}</div>` : ''}
      <div class="f-ex card" style="padding:12px;margin:12px 0;box-shadow:none">
        <div>${App.highlight(wd.en, wd.w)} ${App.ui.speakBtn(wd.en, '朗读例句')}</div>
        <div class="ex-zh">${esc(wd.zh)}</div>
      </div>
      <div class="small muted mb">
        ${App.STAGE_NAMES[wd.s]} · <a href="#/unit/${wd.d}" data-close>第 ${wd.d} 单元</a> · ${esc(g.icon)} ${esc(g.cat)} · ${esc(g.title)}
      </div>
      ${App.ui.tipBlock(g)}
      <div class="row mt small">
        ${App.ui.statusTag(w)}
        ${s.ok || s.bad ? `<span class="muted">测试答对 ${s.ok || 0} 次 / 答错 ${s.bad || 0} 次</span>` : ''}
      </div>
      <div class="row mt">
        ${store.isLearned(w)
          ? '<button class="btn sm" data-act="unlearn">↩️ 标为未学</button>'
          : '<button class="btn sm ok" data-act="learn">✅ 标为已学</button>'}
        ${s.err ? `<button class="btn sm" data-act="clearerr">🧹 移出错题本</button>` : ''}
      </div>`;
    App.modal(html, (body) => {
      body.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        const a = act.dataset.act;
        if (a === 'learn') store.setLearned(w, true);
        if (a === 'unlearn') store.setLearned(w, false);
        if (a === 'clearerr') store.clearErr(w);
        App.showWord(w);
        App.refresh && App.refresh(true);
      });
      if (store.settings().autoSpeak) App.speak(wd.w);
    });
  };

  // ---------------- 全局事件委托 ----------------
  document.addEventListener('click', (e) => {
    // 被遮住的内容：第一次点击只负责揭开，不触发里面的链接/按钮
    const masked = e.target.closest('.masked');
    if (masked && !masked.classList.contains('reveal')) { e.preventDefault(); masked.classList.add('reveal'); return; }
    const sp = e.target.closest('[data-speak]');
    if (sp) { e.preventDefault(); e.stopPropagation(); App.speak(sp.dataset.speak); return; }
    const st = e.target.closest('[data-star]');
    if (st) {
      e.preventDefault(); e.stopPropagation();
      const on = store.toggleStar(st.dataset.star);
      App.$$(`[data-star="${CSS.escape(st.dataset.star)}"]`).forEach((b) => { b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; });
      App.toast(on ? '⭐ 已加入收藏' : '已取消收藏', 1200);
      return;
    }
    const ln = e.target.closest('[data-learn]');
    if (ln) {
      e.preventDefault(); e.stopPropagation();
      const w = ln.dataset.learn;
      const on = !store.isLearned(w);
      store.setLearned(w, on);
      App.toast(on ? `✅ ${w}：已学` : `${w}：改为未学`, 1200);
      App.refresh(true);
      return;
    }
    const dt = e.target.closest('[data-detail]');
    if (dt) { e.preventDefault(); App.showWord(dt.dataset.detail); return; }
    if (e.target.closest('[data-close]') || e.target.id === 'modal') App.closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.getElementById('modal').hidden) App.closeModal();
  });
})();
