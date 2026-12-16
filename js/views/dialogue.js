/* 情景对话：单元对话练习（#/dialogue/:d）+ 全部对话列表（#/dialogue） */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store, ui, dialogue } = App;
  App.views = App.views || {};

  let mode = 'all';

  const modesOf = (dlg) => [
    ['all', '全部显示'], ['zh', '遮住中文'], ['en', '遮住英文'], ['phrase', '短语填空'],
    ['r0', `我演 ${dlg.roles[0]}`], ['r1', `我演 ${dlg.roles[1]}`],
  ];
  const HINTS = {
    all: '先通读一遍，留意紫色下划线的短语，点单词看详情。',
    zh: '只看英文，想想中文意思，点模糊处核对。',
    en: '看中文，先开口说英文，再点开核对。',
    phrase: '短语被遮住了，先说出来再点开。',
    r0: '你的台词被遮住了：看中文先开口说，再点开核对。连读时轮到你会停几秒。',
    r1: '你的台词被遮住了：看中文先开口说，再点开核对。连读时轮到你会停几秒。',
  };

  const aiPrompt = (dlg) => `我是英语初学者，请用英语和我做角色扮演练习口语。
场景：${dlg.scene}
你演 ${dlg.roles[0]}，我演 ${dlg.roles[1]}。请用地道、口语化的短句，每次只说一句，然后等我回答。
请尽量让我有机会用到这些句型：
${dlg.patterns.map((p) => `- ${p.p}（${p.zh}）`).join('\n')}
我每次回答后，如果有错误或不自然的地方，先用中文简短指出并给出更地道的说法，再继续对话。`;

  function renderOne(el, d) {
    const dlg = dialogue.get(d);
    const day = App.DAY_MAP[d];
    if (!dlg || !day) { el.innerHTML = '<div class="empty"><div class="big">🤔</div>没有这个单元的对话。<a href="#/dialogue">全部对话</a></div>'; return; }
    const used = dialogue.usedWords(d);

    // 每一幕的标题；可以从任意一幕开始连读
    const starts = Object.keys(dlg.acts).map(Number);
    const act = (i) => (starts.includes(i) ? `<div class="dlg-act"><span>🎬 第${'一二三四五六七八九'[starts.indexOf(i)]}幕 · ${esc(dlg.acts[i])}</span>
      <button class="btn sm ghost" data-from="${i}">▶️ 从这里连读</button></div>` : '');
    const line = (l, i) => {
      const mine = mode === 'r' + l.r;
      return act(i) + `<div class="dlg-line r${l.r}" data-line="${i}">
        <div class="dlg-name">${esc(dlg.roles[l.r])}</div>
        <div class="dlg-bubble">
          <div class="dlg-en"><span class="${mode === 'en' || mine ? 'masked' : ''}">${dialogue.lineHtml(l.en, d, mode === 'phrase')}</span>
            <button class="icon-btn dlg-speak" data-say="${i}" title="朗读这句">🔈</button></div>
          <div class="ex-zh"><span class="${mode === 'zh' ? 'masked' : ''}">${esc(l.zh)}</span></div>
        </div>
      </div>`;
    };

    el.innerHTML = `
      <div class="card">
        <div class="row between">
          <div>
            <h1 style="margin:0">🎭 ${esc(dlg.title)}</h1>
            <div class="muted small" style="margin-top:4px">第 ${d} 单元 · 用到 ${used.size} / ${day.n} 个单元单词</div>
          </div>
          <div class="row">
            ${dialogue.get(d - 1) ? `<a class="btn sm" href="#/dialogue/${d - 1}">← 上一段</a>` : ''}
            ${dialogue.get(d + 1) ? `<a class="btn sm" href="#/dialogue/${d + 1}">下一段 →</a>` : ''}
          </div>
        </div>
        <div class="fam-box">🎬 <b>场景：</b>${esc(dlg.scene)}</div>
        <div class="tip-box">🧠 <b>记忆画面：</b>${dialogue.mark(dlg.memory, d)}</div>
      </div>

      <div class="card">
        <div class="row">
          <div class="seg" id="dlgMode">${modesOf(dlg).map(([k, v]) => `<button data-m="${k}" class="${mode === k ? 'active' : ''}">${esc(v)}</button>`).join('')}</div>
          <button class="btn sm" id="dlgPlay">▶️ 连读对话</button>
        </div>
        <div class="tiny muted" style="margin:8px 0 12px">${HINTS[mode]}</div>
        ${dlg.lines.map(line).join('')}
      </div>

      <div class="card">
        <div class="card-title">🧩 常用短语 · 换个场景也能用</div>
        ${dlg.patterns.map((p) => `<div class="pattern">
          <div><b class="pattern-p">${esc(p.p)}</b> <span class="muted">${esc(p.zh)}</span></div>
          <div>${esc(p.ex)} ${ui.speakBtn(p.ex, '朗读例句')}</div>
          <div class="ex-zh">${esc(p.exZh)}</div>
        </div>`).join('')}
        <div class="small muted mt">💡 每个短语换成自己的事说一句，比背十遍管用。</div>
      </div>

      <div class="row">
        <button class="btn" id="dlgAi">📋 复制给 AI 陪练</button>
        <a class="btn" href="#/quiz?scope=unit&unit=${d}&type=mix">✍️ 测一测</a>
        <a class="btn" href="#/unit/${d}">📗 回到第 ${d} 单元</a>
      </div>`;

    // ---------------- 朗读：两个角色用不同音调 ----------------
    const say = (i, done, fail) => App.speak(dialogue.plain(dlg.lines[i].en), { pitch: dlg.lines[i].r ? 0.8 : 1.15, onend: done, onerror: fail });
    const btn = el.querySelector('#dlgPlay');
    let run = 0; // 每次播放一个编号，旧播放的回调自动失效
    let timer = null;
    const setNow = (i) => App.$$('.dlg-line', el).forEach((r) => r.classList.toggle('now', +r.dataset.line === i));
    const stop = () => {
      run++;
      clearTimeout(timer);
      App.stopSpeak();
      btn.textContent = '▶️ 连读对话';
      btn.dataset.on = '';
      setNow(-1);
    };
    const play = (from) => {
      stop();
      const id = run;
      btn.textContent = '⏸ 停止';
      btn.dataset.on = '1';
      const step = (i) => {
        if (id !== run) return;
        if (i >= dlg.lines.length) return stop();
        setNow(i);
        el.querySelector(`[data-line="${i}"]`).scrollIntoView({ block: 'center', behavior: 'smooth' });
        const next = (ms) => { if (id === run) { clearTimeout(timer); timer = setTimeout(() => step(i + 1), ms); } };
        // 角色扮演时轮到自己：不朗读，按句子长度留出开口的时间
        if (mode === 'r' + dlg.lines[i].r) next(1500 + dialogue.plain(dlg.lines[i].en).split(' ').length * 450);
        else say(i, () => next(450), () => { if (id === run) stop(); });
      };
      step(from);
    };
    btn.addEventListener('click', () => (btn.dataset.on ? stop() : play(0)));
    el.addEventListener('click', (e) => {
      const s = e.target.closest('[data-say]');
      if (s) { stop(); say(+s.dataset.say); return; }
      const f = e.target.closest('[data-from]');
      if (f) { play(+f.dataset.from); return; }
      const m = e.target.closest('[data-m]');
      if (m) { mode = m.dataset.m; App.refresh(true); }
    });
    el.querySelector('#dlgAi').addEventListener('click', async () => {
      App.toast((await App.copyText(aiPrompt(dlg))) ? '已复制，粘贴给 AI 开始对话吧' : '复制失败');
    });
    return stop;
  }

  let q = '';
  function renderList(el) {
    const todayUnits = new Set(store.plan().todayUnits);
    const card = (x) => `<a class="unit-card ${todayUnits.has(x.d) ? 'today' : ''}" href="#/dialogue/${x.d}">
      <div class="row between"><span class="u-no">${esc(x.title)}</span><span class="tiny muted">U${x.d}</span></div>
      <div class="u-topic">${esc(x.scene)}</div>
      <div class="tiny pattern-p">${esc((x.patterns[0] || {}).p)}</div>
    </a>`;
    const hit = (x) => {
      if (!q) return true;
      const all = [x.title, x.scene, ...x.lines.map((l) => dialogue.plain(l.en) + l.zh), ...x.patterns.map((p) => p.p + p.zh)].join('\n');
      return all.toLowerCase().includes(q.toLowerCase());
    };
    el.innerHTML = `
      <div class="card">
        <div class="card-title">🎭 情景对话（${dialogue.list.length} 段）</div>
        <p class="small muted">每个单元一段分幕的日常对话，单元里的单词全部用上，放进场景里记。紫色下划线的是母语者常用的短语组合。</p>
        <input type="search" id="dq" placeholder="🔎 搜索短语、场景，比如 used to、餐厅" value="${esc(q)}" style="width:100%">
      </div>
      <div id="dlist"></div>`;
    const draw = () => {
      const list = dialogue.list.filter(hit);
      const today = q ? [] : list.filter((x) => todayUnits.has(x.d));
      el.querySelector('#dlist').innerHTML = (today.length ? `<div class="card"><div class="card-title">📋 今天的单元</div><div class="unit-grid">${today.map(card).join('')}</div></div>` : '')
        + App.WB.stages.map((s) => {
          const xs = list.filter((x) => App.stageOfDay(x.d) === s.id);
          return xs.length ? `<div class="card"><div class="card-title">🎯 ${esc(s.name)} <span class="tag">${xs.length} 段</span></div><div class="unit-grid">${xs.map(card).join('')}</div></div>` : '';
        }).join('') || '<div class="empty"><div class="big">🗂️</div>没有找到</div>';
    };
    draw();
    el.querySelector('#dq').addEventListener('input', App.debounce((e) => { q = e.target.value.trim(); draw(); }, 200));
  }

  App.views.dialogue = {
    title: (p) => (p.d ? `第 ${p.d} 单元 · 情景对话` : '情景对话'),
    render: (el, params) => (params.d ? renderOne(el, +params.d) : renderList(el)),
  };
})();
