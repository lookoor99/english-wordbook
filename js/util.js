/* 通用工具：DOM、日期、发音、词形匹配、拼写对比 */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const WB = window.WORDBOOK;

  // ---------------- 数据模型 ----------------
  // words: [w, ipa, pos, meaning, note, exEn, exZh, isNew, groupId]
  const WORDS = WB.words.map((r, id) => {
    const g = WB.groups[r[8]];
    return { id, w: r[0], ipa: r[1], pos: r[2], mean: r[3], note: r[4], en: r[5], zh: r[6], isNew: !!r[7], g: r[8], d: g.d };
  });
  const DAY_MAP = {};
  WB.days.forEach((d) => {
    DAY_MAP[d.d] = d;
    d.topic = d.groups.map((gid) => WB.groups[gid].title).join('、');
    d.wordIds = d.groups.flatMap((gid) => WB.groups[gid].words);
  });
  const BY_WORD = {};
  WORDS.forEach((w) => { BY_WORD[w.w] = w; });
  const CATS = [...new Set(WB.groups.map((g) => g.icon + ' ' + g.cat))];
  const stageOfDay = (d) => (DAY_MAP[d] ? DAY_MAP[d].s : 0);
  WORDS.forEach((w) => { w.s = stageOfDay(w.d); });

  App.WB = WB;
  App.WORDS = WORDS;
  App.DAY_MAP = DAY_MAP;
  App.BY_WORD = BY_WORD;
  App.CATS = CATS;
  App.stageOfDay = stageOfDay;
  App.STAGE_NAMES = ['', '核心词', '进阶词', '选学词'];

  // ---------------- DOM ----------------
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  App.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  App.$ = (sel, root) => (root || document).querySelector(sel);
  App.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let toastTimer = null;
  App.toast = (msg, ms) => {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2000);
  };

  App.modal = (html, onMount) => {
    const m = document.getElementById('modal');
    document.getElementById('modalBody').innerHTML = html;
    m.hidden = false;
    if (onMount) onMount(document.getElementById('modalBody'));
  };
  App.closeModal = () => {
    document.getElementById('modal').hidden = true;
    document.getElementById('modalBody').innerHTML = '';
  };
  App.confirm = (msg) => window.confirm(msg);

  App.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  App.sample = (arr, n) => App.shuffle(arr).slice(0, n);
  App.pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  // ---------------- 日期（本地时区，yyyy-mm-dd） ----------------
  const pad = (n) => String(n).padStart(2, '0');
  App.fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  App.today = () => App.fmtDate(new Date());
  App.parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  App.addDays = (s, n) => { const d = App.parseDate(s); d.setDate(d.getDate() + n); return App.fmtDate(d); };
  App.diffDays = (a, b) => Math.round((App.parseDate(b) - App.parseDate(a)) / 86400000); // b - a
  App.niceDate = (s) => {
    if (!s) return '';
    const diff = App.diffDays(App.today(), s);
    if (diff === 0) return '今天';
    if (diff === 1) return '明天';
    if (diff === -1) return '昨天';
    if (diff > 1 && diff < 30) return `${diff} 天后`;
    if (diff < -1 && diff > -30) return `${-diff} 天前`;
    return s;
  };

  // ---------------- 发音 ----------------
  let voices = [];
  const loadVoices = () => { if (window.speechSynthesis) voices = speechSynthesis.getVoices(); };
  if (window.speechSynthesis) {
    loadVoices();
    speechSynthesis.onvoiceschanged = () => {
      loadVoices();
      // 语音列表是异步加载的，设置页需要刷新一下下拉框
      if (location.hash.startsWith('#/settings') && App.refresh) App.refresh(true);
    };
  }
  const audio = new Audio();
  App.englishVoices = () => voices.filter((v) => /^en[-_]/i.test(v.lang));
  App.speak = (text, opts) => {
    if (!text) return;
    const st = App.store ? App.store.settings() : {};
    const accent = st.accent || 'en-US';
    const rate = (opts && opts.rate) || st.rate || 0.9;
    const source = st.ttsSource || 'auto';
    const enVoices = App.englishVoices();
    const useBrowser = source === 'browser' || (source === 'auto' && window.speechSynthesis && enVoices.length);
    if (useBrowser && window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = accent;
      u.rate = rate;
      if (opts && opts.pitch) u.pitch = opts.pitch;
      if (opts && opts.onend) u.onend = opts.onend;
      if (opts && opts.onerror) u.onerror = opts.onerror;
      App._utter = u; // 保留引用，避免部分浏览器提前回收导致 onend 不触发
      const v = enVoices.find((x) => x.name === st.voice)
        || enVoices.find((x) => x.lang.replace('_', '-') === accent && /natural|online|google|samantha|aria|jenny/i.test(x.name))
        || enVoices.find((x) => x.lang.replace('_', '-') === accent)
        || enVoices[0];
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } else {
      // 在线发音（有道），仅发送要朗读的英文文本
      audio.src = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=${accent === 'en-GB' ? 1 : 2}`;
      audio.playbackRate = Math.max(0.5, Math.min(rate, 1.5));
      audio.onended = (opts && opts.onend) || null;
      audio.play().catch((e) => {
        if (e && e.name === 'AbortError') return; // 被下一次朗读或停止打断，不算失败
        App.toast('发音失败：浏览器没有英文语音，且无法访问在线发音');
        if (opts && opts.onerror) opts.onerror();
      });
    }
  };
  App.stopSpeak = () => {
    if (window.speechSynthesis) speechSynthesis.cancel();
    audio.onended = null;
    audio.pause();
  };

  // ---------------- 文本处理 ----------------
  App.norm = (s) => String(s || '').trim().toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ');

  /** 生成一个单词常见的变形（复数、过去式、进行时、比较级等），用于在例句和对话里找单词 */
  App.wordForms = (word) => {
    const w = App.norm(word);
    const forms = new Set([w]);
    const vowels = 'aeiou';
    const last = w.slice(-1);
    const prev = w.slice(-2, -1);
    forms.add(w + 's'); forms.add(w + 'es'); forms.add(w + 'ed'); forms.add(w + 'd');
    forms.add(w + 'ing'); forms.add(w + 'er'); forms.add(w + 'est'); forms.add(w + 'ly');
    forms.add(w + "'s");
    if (last === 'e') { forms.add(w.slice(0, -1) + 'ing'); forms.add(w + 'r'); forms.add(w + 'st'); }
    if (last === 'y' && !vowels.includes(prev)) {
      const b = w.slice(0, -1);
      ['ies', 'ied', 'ier', 'iest', 'ily'].forEach((s) => forms.add(b + s));
    }
    if (w.endsWith('ie')) forms.add(w.slice(0, -2) + 'ying');
    if (w.endsWith('f')) forms.add(w.slice(0, -1) + 'ves');
    if (w.endsWith('fe')) forms.add(w.slice(0, -2) + 'ves');
    if (/[^aeiou][aeiou][bdgklmnprt]$/.test(w) && w.length <= 6) {
      ['ed', 'ing', 'er', 'est'].forEach((s) => forms.add(w + last + s));
    }
    if (w.endsWith('ic')) { forms.add(w + 'ked'); forms.add(w + 'king'); }
    if (w.endsWith('le')) forms.add(w.slice(0, -1) + 'y');
    const irregular = App.IRREGULAR[w];
    if (irregular) irregular.forEach((x) => forms.add(x));
    return forms;
  };

  // 常见不规则变化（例句和对话中常用到）
  App.IRREGULAR = {
    be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'], have: ['has', 'had', 'having'], do: ['does', 'did', 'done', 'doing'],
    go: ['goes', 'went', 'gone'], come: ['came'], get: ['got', 'gotten', 'getting'], give: ['gave', 'given'], take: ['took', 'taken'],
    make: ['made'], see: ['saw', 'seen'], say: ['said'], know: ['knew', 'known'], think: ['thought'], tell: ['told'], find: ['found'],
    eat: ['ate', 'eaten'], drink: ['drank', 'drunk'], run: ['ran'], write: ['wrote', 'written'], read: ['read'], speak: ['spoke', 'spoken'],
    buy: ['bought'], bring: ['brought'], teach: ['taught'], catch: ['caught'], fight: ['fought'], seek: ['sought'], sell: ['sold'],
    sit: ['sat'], stand: ['stood'], understand: ['understood'], feel: ['felt'], keep: ['kept'], sleep: ['slept'], leave: ['left'],
    meet: ['met'], pay: ['paid'], lay: ['laid'], lie: ['lay', 'lain', 'lying'], lose: ['lost'], send: ['sent'], spend: ['spent'],
    build: ['built'], lend: ['lent'], hold: ['held'], hear: ['heard'], mean: ['meant'], begin: ['began', 'begun'], swim: ['swam', 'swum'],
    sing: ['sang', 'sung'], ring: ['rang', 'rung'], drive: ['drove', 'driven'], ride: ['rode', 'ridden'], rise: ['rose', 'risen'],
    fly: ['flew', 'flown'], grow: ['grew', 'grown'], throw: ['threw', 'thrown'], draw: ['drew', 'drawn'], show: ['shown'],
    break: ['broke', 'broken'], choose: ['chose', 'chosen'], forget: ['forgot', 'forgotten'], freeze: ['froze', 'frozen'],
    wear: ['wore', 'worn'], tear: ['tore', 'torn'], bear: ['bore', 'born', 'borne'], steal: ['stole', 'stolen'], wake: ['woke', 'woken'],
    fall: ['fell', 'fallen'], hide: ['hid', 'hidden'], bite: ['bit', 'bitten'], shake: ['shook', 'shaken'], forgive: ['forgave', 'forgiven'],
    feed: ['fed'], lead: ['led'], hang: ['hung'], dig: ['dug'], stick: ['stuck'], strike: ['struck'], win: ['won'],
    shoot: ['shot'], shine: ['shone'], light: ['lit'], slide: ['slid'], swing: ['swung'], spin: ['spun'], bend: ['bent'], deal: ['dealt'],
    dream: ['dreamt'], burn: ['burnt'], learn: ['learnt'], spell: ['spelt'], smell: ['smelt'], spill: ['spilt'], creep: ['crept'],
    weep: ['wept'], sweep: ['swept'], kneel: ['knelt'], flee: ['fled'], bleed: ['bled'], breed: ['bred'], blow: ['blew', 'blown'],
    sink: ['sank', 'sunk'], sting: ['stung'], cling: ['clung'], overtake: ['overtook', 'overtaken'], fling: ['flung'], swear: ['swore', 'sworn'], shrink: ['shrank', 'shrunk'], stink: ['stank', 'stunk'], undertake: ['undertook', 'undertaken'],
    overcome: ['overcame'], become: ['became'], arise: ['arose', 'arisen'], awake: ['awoke', 'awoken'], forbid: ['forbade', 'forbidden'],
    mistake: ['mistook', 'mistaken'], withdraw: ['withdrew', 'withdrawn'], beat: ['beaten'], hit: ['hitting'], put: ['putting'],
    cut: ['cutting'], let: ['letting'], set: ['setting'], quit: ['quitting'], shut: ['shutting'], upset: ['upsetting'],
    child: ['children'], man: ['men'], woman: ['women'], person: ['people'], foot: ['feet'], tooth: ['teeth'], mouse: ['mice'],
    goose: ['geese'], ox: ['oxen'], good: ['better', 'best'], bad: ['worse', 'worst'], far: ['farther', 'further'], many: ['more', 'most'],
    much: ['more', 'most'], little: ['less', 'least'], i: ['me', 'my', 'mine', 'myself'], he: ['him', 'his'], she: ['her', 'hers'],
    we: ['us', 'our'], they: ['them', 'their'], can: ['could'], will: ['would'], shall: ['should'], may: ['might'],
  };

  /** 在句子里找到目标单词（含变形）出现的位置 -> {start, end, text} */
  App.findWordInSentence = (sentence, word) => {
    const forms = App.wordForms(word);
    const re = /[A-Za-z][A-Za-z'’-]*/g;
    let m;
    const candidates = [];
    while ((m = re.exec(sentence))) {
      const tok = App.norm(m[0]);
      if (forms.has(tok)) return { start: m.index, end: m.index + m[0].length, text: m[0] };
      // 连字符复合词，如 water-resistant：只挖出目标词那一段
      if (m[0].includes('-')) {
        let off = 0;
        for (const part of m[0].split('-')) {
          if (forms.has(App.norm(part))) return { start: m.index + off, end: m.index + off + part.length, text: part };
          off += part.length + 1;
        }
      }
      candidates.push(m);
    }
    // 退而求其次：共享较长的前缀（例如 analysis / analyses）
    const w = App.norm(word);
    if (w.length >= 5) {
      const stem = w.slice(0, Math.max(4, w.length - 2));
      for (const c of candidates) {
        if (App.norm(c[0]).startsWith(stem)) return { start: c.index, end: c.index + c[0].length, text: c[0] };
      }
    }
    return null;
  };

  App.highlight = (sentence, word) => {
    const hit = App.findWordInSentence(sentence, word);
    if (!hit) return App.esc(sentence);
    return App.esc(sentence.slice(0, hit.start)) + '<span class="hl">' + App.esc(hit.text) + '</span>' + App.esc(sentence.slice(hit.end));
  };

  App.levenshtein = (a, b) => {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return dp[m][n];
  };

  /** 拼写对比：把用户输入与正确答案逐字符标出差异 */
  App.diffHtml = (input, answer) => {
    const a = App.norm(input), b = App.norm(answer);
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
    let i = 0, j = 0, out = '';
    while (i < m && j < n) {
      if (a[i] === b[j]) { out += App.esc(b[j]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out += `<del>${App.esc(a[i])}</del>`; i++; }
      else { out += `<ins>${App.esc(b[j])}</ins>`; j++; }
    }
    while (i < m) out += `<del>${App.esc(a[i++])}</del>`;
    while (j < n) out += `<ins>${App.esc(b[j++])}</ins>`;
    return `<span class="diff">${out}</span>`;
  };

  /** 键盘事件是否发生在输入框里（此时不响应快捷键） */
  App.isTyping = (e) => e.target instanceof Element && e.target.matches('input, textarea, select, [contenteditable]');

  App.debounce = (fn, ms) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  App.download = (filename, text) => {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  App.copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
      return ok;
    }
  };
})();
