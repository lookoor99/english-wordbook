/* 造句练习 + 我的句子本 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui } = App;
  App.views = App.views || {};

  // 按词性给初学者的句型模板（___ 处填入单词）
  const TEMPLATES = {
    'n.': ['I have a ___.', 'This ___ is very useful.', 'There is a ___ on my desk.', 'We need a new ___ for this project.', 'My ___ is ...'],
    'v.': ['I ___ every day.', 'I want to ___ ...', 'Yesterday I ___ (过去式) ...', 'Can you help me ___ ...?', 'Please don\'t ___ ...'],
    'adj.': ['It is very ___.', 'This code is ___.', 'I feel ___ today.', 'She looks ___.', 'The meeting was ___.'],
    'adv.': ['He works ___.', 'I ___ go to bed before 12.', 'Please speak more ___.'],
    'prep.': ['The book is ___ the table.', 'I went there ___ my friend.'],
    'conj.': ['I like it, ___ it is expensive.', 'I stayed home ___ it was raining.'],
    'pron.': ['___ am a web developer.', 'This is ___ laptop.'],
  };
  const posKey = (wd) => (wd.pos || '').split(/[ /]/)[0];

  function pickIds(query) {
    const today = App.today();
    switch (query.src) {
      case 'unit': return (App.DAY_MAP[+query.unit] || { wordIds: [] }).wordIds.slice();
      case 'star': return App.WORDS.filter((w) => (store.ws(w.w) || {}).star).map((w) => w.id);
      case 'err': return App.WORDS.filter((w) => (store.ws(w.w) || {}).err).map((w) => w.id);
      case 'learned': return App.WORDS.filter((w) => store.statusOf(w.w) !== 'new').map((w) => w.id);
      case 'today':
      default: {
        const ids = App.WORDS.filter((w) => { const s = store.ws(w.w); return s && (s.first === today || s.last === today); }).map((w) => w.id);
        return ids.length ? ids : App.WORDS.filter((w) => store.statusOf(w.w) !== 'new').map((w) => w.id);
      }
    }
  }

  /** 自动检查：不能替代老师，但能抓住初学者最常见的问题 */
  function check(text, wd) {
    const t = text.trim();
    const res = [];
    const add = (ok, msg, level) => res.push({ ok, msg, level: level || (ok ? 'ok' : 'bad') });
    if (!t) return res;
    const hit = App.findWordInSentence(t, wd.w);
    add(!!hit, hit ? `用到了目标词「${hit.text}」` : `句子里没有找到「${wd.w}」（或它的变形）`);
    if (/[一-龥]/.test(t)) add(false, '句子里有中文，试着全部用英文表达');
    const words = t.split(/\s+/).filter(Boolean);
    add(words.length >= 5, words.length >= 5 ? `共 ${words.length} 个词，长度不错` : `只有 ${words.length} 个词，试着写到 5 个词以上，加上时间、地点或原因`, words.length >= 5 ? 'ok' : 'warn');
    add(/^[A-Z"“']/.test(t), /^[A-Z"“']/.test(t) ? '句首大写 ✓' : '句子开头的字母要大写');
    add(/[.!?。？！"”]$/.test(t), /[.!?"”]$/.test(t) ? '句末有标点 ✓' : '句子结尾要加标点（. ? !）');
    if (/[。，？！]/.test(t)) add(false, '用了中文标点，英文里要用 , . ? !', 'warn');
    if (/(^|\s)i(\s|'|’|$)/.test(t)) add(false, '“我” I 永远大写', 'bad');
    const aan = t.match(/\b(a)\s+([aeiou]\w*)/i);
    if (aan && !/^(uni|use|usu|eu|one|once)/i.test(aan[2])) add(false, `元音开头的词前一般用 an：an ${aan[2]}`, 'warn');
    const an = t.match(/\b(an)\s+([b-df-hj-np-tv-z]\w*)/i);
    if (an && !/^(hour|honest|honor|heir)/i.test(an[2])) add(false, `辅音开头的词前用 a：a ${an[2]}`, 'warn');
    const dup = t.match(/\b(\w+)\s+\1\b/i);
    if (dup) add(false, `「${dup[1]} ${dup[1]}」重复了`, 'warn');
    if (/\s[,.!?]/.test(t)) add(false, '标点前不要加空格', 'warn');
    if (/[,][^\s"”]/.test(t)) add(false, '逗号后面要加一个空格', 'warn');
    if (/\b(he|she|it)\s+(have|do|go|like|want|need|make|work|use)\b/i.test(t)) add(false, '主语是 he / she / it 时，一般现在时动词要加 s（has, does, goes...）', 'warn');
    if (/\b(i|you|we|they)\s+(is|has|does)\b/i.test(t)) add(false, '主语和 be / have / do 的形式不一致（I am, you are, they have...）', 'warn');
    if (App.norm(t).replace(/[^a-z ]/g, '') === App.norm(wd.en).replace(/[^a-z ]/g, '')) add(false, '这是例句原文哦，试着写一个和你自己的生活或工作有关的句子', 'warn');
    return res;
  }

  const aiPrompt = (items) => `我是英语初学者，正在练习用单词造句。请帮我批改下面的句子：
1. 指出语法和用词错误，用中文简单解释原因；
2. 给出改正后的句子；
3. 再给一个更自然、更地道的说法。

${items.map((x, k) => `${k + 1}. 单词「${x.w}」：${x.text}`).join('\n')}`;

  App.views.sentence = {
    title: '造句',
    session: true,
    render(el, params, query) {
      let ids = params.w ? [App.BY_WORD[params.w] && App.BY_WORD[params.w].id].filter((x) => x != null) : App.shuffle(pickIds(query));
      if (!ids.length && !params.w) ids = App.shuffle(App.WORDS.filter((w) => w.s === 1).map((w) => w.id)).slice(0, 20);
      let idx = 0;
      const written = [];

      function draw() {
        const wd = App.WORDS[ids[idx % ids.length]];
        if (!wd) { el.innerHTML = '<div class="empty">没有找到这个单词</div>'; return; }
        const mine = store.sentences(wd.w);
        const tpl = TEMPLATES[posKey(wd)] || TEMPLATES['n.'];
        el.innerHTML = `<div class="study-wrap">
          <div class="card">
            <div class="row between">
              <div class="card-title" style="margin:0">💬 造句练习</div>
              <div class="row">
                <select id="src" class="small">
                  ${[['today', '今天学/复习的词'], ['learned', '所有学过的词'], ['star', '⭐ 收藏'], ['err', '❌ 错题本']].map(([k, v]) => `<option value="${k}" ${query.src === k ? 'selected' : ''}>${v}</option>`).join('')}
                  ${query.src === 'unit' ? `<option value="unit" selected>第 ${query.unit} 单元</option>` : ''}
                  ${params.w ? '<option selected>指定单词</option>' : ''}
                </select>
                <a class="btn sm" href="#/sentences">📒 我的句子 (${store.sentences().length})</a>
              </div>
            </div>
          </div>
          <div class="card">
            <div class="row" style="align-items:baseline">
              <span style="font-size:2rem;font-weight:800">${esc(wd.w)}</span>
              <span class="ipa">${esc(wd.ipa)}</span>${ui.speakBtn(wd.w)}${ui.starBtn(wd.w)}
              <span class="spacer"></span>
              <span class="tiny muted">${ids.length > 1 ? `${(idx % ids.length) + 1} / ${ids.length}` : ''}</span>
            </div>
            <div style="font-size:1.1rem">${ui.meaning(wd)}</div>
            ${wd.note ? `<div class="note">💡 ${esc(wd.note)}</div>` : ''}
            <div class="f-ex" style="background:var(--panel-2);border-radius:10px;padding:10px 12px;margin:10px 0">
              <div class="tiny muted">参考例句</div>
              <div>${App.highlight(wd.en, wd.w)} ${ui.speakBtn(wd.en, '朗读例句')}</div>
              <div class="ex-zh">${esc(wd.zh)}</div>
            </div>
            <details class="mb"><summary class="small" style="cursor:pointer">🧩 不知道怎么写？看看句型模板</summary>
              <ul class="plain small">${tpl.map((x) => `<li><code>${esc(x.replace('___', wd.w))}</code></li>`).join('')}</ul>
              <div class="small muted">💡 建议：用自己的工作（写代码、开会、修 bug）或生活来造句，记得更牢。</div>
            </details>
            <textarea id="txt" placeholder="用 ${esc(wd.w)} 写一个英文句子……（Ctrl + Enter 检查）"></textarea>
            <div id="checks"></div>
            <div class="row mt">
              <button class="btn" id="chk">🔍 检查</button>
              <button class="btn primary" id="save">💾 保存</button>
              <button class="btn ghost" id="speakMine" title="朗读我的句子">🔊 读一读</button>
              <span class="spacer"></span>
              ${ids.length > 1 ? '<button class="btn" id="nextWord">换一个词 →</button>' : ''}
            </div>
            ${mine.length ? `<div class="mt small"><b>以前用这个词写过：</b><ul class="plain">${mine.map((x) => `<li>${App.highlight(x.text, wd.w)} <span class="tiny muted">${x.date}</span></li>`).join('')}</ul></div>` : ''}
          </div>
          ${written.length ? `<div class="card">
            <div class="card-title">✏️ 这次写的句子（${written.length}）<span class="spacer"></span><button class="btn sm" id="copyAi">📋 复制给 AI 批改</button></div>
            <ul class="plain">${written.map((x) => `<li><b>${esc(x.w)}</b>：${App.highlight(x.text, x.w)}</li>`).join('')}</ul>
            <div class="tiny muted">把复制的内容粘贴给任意 AI 助手（如 Claude），让它帮你改语法、给出更地道的说法。</div>
          </div>` : ''}
        </div>`;
        const txt = el.querySelector('#txt');
        txt.focus();
        if (store.settings().autoSpeak) App.speak(wd.w);

        const doCheck = () => {
          const r = check(txt.value, wd);
          el.querySelector('#checks').innerHTML = r.length ? `<ul class="check-list small">${r.map((x) => `<li class="${x.level === 'ok' ? 'ok-text' : x.level === 'warn' ? 'warn-text' : 'bad-text'}">${x.level === 'ok' ? '✅' : x.level === 'warn' ? '⚠️' : '❌'} ${esc(x.msg)}</li>`).join('')}</ul>` : '';
          return r;
        };
        el.querySelector('#chk').onclick = doCheck;
        txt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doCheck(); } });
        el.querySelector('#speakMine').onclick = () => App.speak(txt.value.trim());
        el.querySelector('#save').onclick = () => {
          const text = txt.value.trim();
          if (!text) { App.toast('先写一个句子'); return; }
          const r = doCheck();
          if (!App.findWordInSentence(text, wd.w) && !App.confirm(`句子里好像没有用到 ${wd.w}，仍然保存吗？`)) return;
          store.addSentence(wd.w, text);
          written.push({ w: wd.w, text });
          const bad = r.filter((x) => x.level !== 'ok').length;
          App.toast(bad ? '已保存，注意看看提示 👀' : '👏 已保存！');
          if (ids.length > 1) idx++;
          draw();
        };
        const nb = el.querySelector('#nextWord');
        if (nb) nb.onclick = () => { idx++; draw(); };
        const ca = el.querySelector('#copyAi');
        if (ca) ca.onclick = async () => { App.toast((await App.copyText(aiPrompt(written))) ? '已复制，粘贴给 AI 吧' : '复制失败'); };
        el.querySelector('#src').onchange = (e) => App.go('#/sentence?src=' + e.target.value);
      }
      draw();
    },
  };

  // ---------------- 我的句子本 ----------------
  App.views.sentences = {
    nav: 'sentence',
    title: '我的句子',
    render(el) {
      let q = '';
      const draw = () => {
        const all = store.sentences().slice().reverse();
        const list = q ? all.filter((s) => s.text.toLowerCase().includes(q) || s.w.toLowerCase().includes(q)) : all;
        el.innerHTML = `<div class="card">
          <div class="card-title">📒 我的句子（${all.length}）<span class="spacer"></span>
            <a class="btn sm primary" href="#/sentence">✏️ 去造句</a>
            <button class="btn sm" id="copyAll">📋 复制最近 20 句给 AI 批改</button>
            <button class="btn sm" id="exportTxt">⬇️ 导出</button>
          </div>
          <input type="search" id="q" placeholder="搜索句子或单词" value="${esc(q)}" style="width:100%" class="mb">
          ${list.length ? list.map((s) => `<div class="sentence-item" data-id="${s.id}">
            <div class="row between">
              <div><a href="javascript:void 0" data-detail="${esc(s.w)}"><b>${esc(s.w)}</b></a> <span class="tiny muted">${s.date}</span></div>
              <div class="row" style="gap:2px">${ui.speakBtn(s.text, '朗读')}<button class="icon-btn" data-edit title="编辑">✏️</button><button class="icon-btn" data-del title="删除">🗑️</button></div>
            </div>
            <div class="s-text">${App.highlight(s.text, s.w)}</div>
          </div>`).join('') : '<div class="empty"><div class="big">📝</div>还没有句子。每学一个场景，挑 2 个词造句，是从“认识”到“会用”最快的方法。</div>'}
        </div>`;
        const qi = el.querySelector('#q');
        qi.oninput = App.debounce(() => { q = qi.value.trim().toLowerCase(); draw(); const n = el.querySelector('#q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
        el.querySelector('#copyAll').onclick = async () => {
          const items = all.slice(0, 20).reverse();
          if (!items.length) return App.toast('还没有句子');
          App.toast((await App.copyText(aiPrompt(items))) ? '已复制，粘贴给 AI 吧' : '复制失败');
        };
        el.querySelector('#exportTxt').onclick = () => {
          const text = all.slice().reverse().map((s) => `${s.date}\t${s.w}\t${s.text}`).join('\n');
          App.download(`my-sentences-${App.today()}.txt`, text);
        };
      };
      draw();
      el.addEventListener('click', (e) => {
        const item = e.target.closest('[data-id]');
        if (!item) return;
        const id = item.dataset.id;
        if (e.target.closest('[data-del]')) {
          if (App.confirm('删除这个句子？')) { store.deleteSentence(id); draw(); }
        } else if (e.target.closest('[data-edit]')) {
          const s = store.sentences().find((x) => x.id === id);
          const box = item.querySelector('.s-text');
          box.innerHTML = `<textarea style="min-height:60px">${esc(s.text)}</textarea><div class="row"><button class="btn sm primary" data-savee>保存</button><button class="btn sm" data-cancel>取消</button></div>`;
          box.querySelector('textarea').focus();
        } else if (e.target.closest('[data-savee]')) {
          const v = item.querySelector('textarea').value.trim();
          if (v) store.updateSentence(id, v);
          draw();
        } else if (e.target.closest('[data-cancel]')) {
          draw();
        }
      });
    },
  };
})();
