/* 学习进度存储（浏览器 localStorage）+ 学习计划 */
(function () {
  'use strict';
  const App = window.App;
  const KEY = 'wordbook.progress.v1';

  const DEFAULT_SETTINGS = {
    startDate: App.today(),
    unitsPerDay: 2,          // 每天新学几个单元（原单词本的“天”）
    includeOptional: false,  // 计划是否包含第三阶段“选学词”
    accent: 'en-US',
    rate: 0.9,
    ttsSource: 'auto',       // auto | browser | online
    voice: '',
    autoSpeak: true,         // 单词出现时自动朗读
    theme: 'auto',
    quizCount: 20,
  };

  const emptyState = () => ({
    v: 1,
    words: {},        // word -> {learned: 学会的日期, ok, bad, err, star, t}
    units: {},        // day -> {learned: date, t}
    history: {},      // date -> {learn, quiz, right, wrong, sec}（旧数据里还可能有 review、sent）
    settings: Object.assign({}, DEFAULT_SETTINGS, { t: 0 }),
    updatedAt: 0,
  });

  let timeDirty = false; // 有还没写入 localStorage 的学习时长
  let state = load();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) {
        // 首次打开：立即保存，固定计划开始日期
        const fresh = emptyState();
        localStorage.setItem(KEY, JSON.stringify(fresh));
        return fresh;
      }
      return normalize(JSON.parse(raw));
    } catch (e) {
      console.error('读取进度失败', e);
      return emptyState();
    }
  }

  /** 补全缺少的字段，并把旧版数据（复习等级 lv / 到期日 due）转换成“已学”状态 */
  function normalize(data) {
    const s = Object.assign(emptyState(), data, { settings: Object.assign({}, DEFAULT_SETTINGS, data.settings) });
    delete s.settings.reviewLimit;
    for (const w in s.words) {
      const x = s.words[w];
      if (x.lv && !x.learned) x.learned = x.first || x.last || App.today();
      delete x.lv; delete x.due; delete x.first; delete x.last;
    }
    return s;
  }

  function persist() {
    timeDirty = false;
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      App.toast('保存失败：浏览器存储空间不足');
    }
    listeners.forEach((fn) => fn());
  }

  // ---------------- 单词状态 ----------------
  const ws = (w) => state.words[w];
  const isLearned = (w) => !!(state.words[w] && state.words[w].learned);
  const statusOf = (w) => (isLearned(w) ? 'learned' : 'new');

  function hist(field, n) {
    const d = App.today();
    const h = state.history[d] || (state.history[d] = {});
    h[field] = Math.max(0, (h[field] || 0) + (n == null ? 1 : n));
  }

  // 记录学习时长：两次操作间隔不超过 90 秒才算有效时间
  let lastAct = 0;
  function tick() {
    const now = Date.now();
    const sec = Math.round((now - lastAct) / 1000);
    if (lastAct && sec < 1) return;
    if (lastAct && sec < 90) { hist('sec', sec); timeDirty = true; }
    lastAct = now;
  }
  const flushTime = () => { if (timeDirty) persist(); };

  /** 修改一个单词的已学状态（不保存，由调用方 persist） */
  function putLearned(w, yes) {
    if (isLearned(w) === !!yes) return;
    const today = App.today();
    const s = state.words[w] || (state.words[w] = {});
    if (yes) { s.learned = today; hist('learn'); }
    else { if (s.learned === today) hist('learn', -1); s.learned = ''; }
    s.t = Date.now();
  }
  /** 单元里的单词全部已学 = 单元已学 */
  function syncUnit(d) {
    const all = App.DAY_MAP[d].wordIds.every((id) => isLearned(App.WORDS[id].w));
    if (all !== unitLearned(d)) state.units[d] = { learned: all ? App.today() : '', t: Date.now() };
  }
  function setLearned(w, yes) {
    putLearned(w, yes);
    syncUnit(App.BY_WORD[w].d);
    persist();
  }

  /** 测验结果：答对算已学；答错进错题本，不改变已学状态 */
  function quizResult(w, right) {
    tick();
    const s = state.words[w] || (state.words[w] = {});
    hist('quiz');
    hist(right ? 'right' : 'wrong');
    if (right) {
      s.ok = (s.ok || 0) + 1;
      if (s.err) s.err--;
      putLearned(w, true);
      syncUnit(App.BY_WORD[w].d);
    } else {
      s.bad = (s.bad || 0) + 1;
      s.err = (s.err || 0) + 1;
    }
    s.t = Date.now();
    persist();
  }

  function toggleStar(w) {
    const s = state.words[w] || {};
    s.star = s.star ? 0 : 1;
    s.t = Date.now();
    state.words[w] = s;
    persist();
    return !!s.star;
  }
  function clearErr(w) {
    const s = state.words[w];
    if (!s) return;
    s.err = 0; s.t = Date.now();
    persist();
  }
  // ---------------- 单元 ----------------
  function unitLearned(d) { return !!(state.units[d] && state.units[d].learned); }
  function markUnit(d, learned) {
    App.DAY_MAP[d].wordIds.forEach((id) => putLearned(App.WORDS[id].w, learned));
    syncUnit(d);
    persist();
  }
  function unitProgress(d) {
    const day = App.DAY_MAP[d];
    let seen = 0, err = 0;
    for (const id of day.wordIds) {
      const w = App.WORDS[id].w;
      if (isLearned(w)) seen++;
      if (state.words[w] && state.words[w].err) err++;
    }
    return { total: day.wordIds.length, seen, err };
  }

  // ---------------- 学习计划 ----------------
  function planDays() {
    const st = state.settings;
    return App.WB.days.filter((d) => st.includeOptional || d.s !== 3).map((d) => d.d);
  }
  /** 计划信息：今天应该学到哪、进度是否落后、预计完成日期 */
  function plan() {
    const st = state.settings;
    const all = planDays();
    const per = Math.max(1, +st.unitsPerDay || 1);
    const today = App.today();
    const dayIndex = Math.max(0, App.diffDays(st.startDate, today)); // 第几天（0 开始）
    const learnedUnits = all.filter(unitLearned);
    const expected = Math.min(all.length, (dayIndex + 1) * per); // 到今天结束应学完的单元数
    const expectedBefore = Math.min(all.length, dayIndex * per);  // 今天之前就应该学完的单元数
    const learnedToday = all.filter((d) => state.units[d] && state.units[d].learned === today);
    // 今天建议学习的单元：未学的前 per 个（今天已学的也算在今日任务里）
    const pending = all.filter((d) => !unitLearned(d));
    const todayNeed = Math.max(0, per - learnedToday.length);
    const todayUnits = learnedToday.concat(pending.slice(0, todayNeed));
    const remaining = pending.length;
    const totalDays = Math.ceil(all.length / per);
    const finishDate = App.addDays(today, Math.max(0, Math.ceil(Math.max(0, remaining - todayNeed) / per)));
    const scheduled = {}; // 单元 -> 计划日期
    all.forEach((d, i) => { scheduled[d] = App.addDays(st.startDate, Math.floor(i / per)); });
    return {
      all, per, dayIndex, learned: learnedUnits.length, expected,
      // 落后 = 今天之前该学完却没学的；超前 = 比到今天结束该学的还多（负数）
      behind: learnedUnits.length > expected ? expected - learnedUnits.length : Math.max(0, expectedBefore - learnedUnits.length), todayUnits, learnedToday, remaining,
      totalDays, finishDate, scheduled, planEnd: App.addDays(st.startDate, totalDays - 1),
    };
  }

  // ---------------- 统计 ----------------
  function totals() {
    let seen = 0, star = 0, err = 0;
    for (const w in state.words) {
      if (!App.BY_WORD[w]) continue;
      const s = state.words[w];
      if (s.learned) seen++;
      if (s.star) star++;
      if (s.err) err++;
    }
    return { seen, star, err, total: App.WORDS.length };
  }
  /** 某天的练习次数（旧数据里的复习、造句也算，避免以前的打卡记录消失） */
  const activity = (d) => { const h = state.history[d] || {}; return (h.learn || 0) + (h.quiz || 0) + (h.review || 0) + (h.sent || 0); };
  function streak() {
    let n = 0;
    let d = App.today();
    const active = (x) => activity(x) > 0;
    if (!active(d)) d = App.addDays(d, -1);
    while (active(d)) { n++; d = App.addDays(d, -1); }
    return n;
  }

  // ---------------- 设置 ----------------
  const settings = () => state.settings;
  function setSettings(patch) {
    Object.assign(state.settings, patch, { t: Date.now() });
    persist();
  }

  // ---------------- 导入导出与合并 ----------------
  /** 合并两份进度（导入“合并”时使用，例如把手机上导出的进度合并到电脑上）：
   *  逐个单词/单元按修改时间取较新的，历史记录取较大值 */
  function merge(a, b) {
    const out = emptyState();
    const pickNewer = (x, y) => (!x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x);
    for (const k of new Set([...Object.keys(a.words || {}), ...Object.keys(b.words || {})])) out.words[k] = pickNewer(a.words[k], b.words[k]);
    for (const k of new Set([...Object.keys(a.units || {}), ...Object.keys(b.units || {})])) out.units[k] = pickNewer(a.units[k], b.units[k]);
    // 旧版“造句”功能留下的句子：页面已不再显示，但随备份一起保留，不丢用户写过的内容
    const sm = {};
    [...(a.sentences || []), ...(b.sentences || [])].forEach((s) => { sm[s.id] = pickNewer(sm[s.id], s); });
    if (Object.keys(sm).length) out.sentences = Object.values(sm);
    for (const d of new Set([...Object.keys(a.history || {}), ...Object.keys(b.history || {})])) {
      const x = (a.history || {})[d] || {}, y = (b.history || {})[d] || {};
      const h = {};
      for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) h[f] = Math.max(x[f] || 0, y[f] || 0);
      out.history[d] = h;
    }
    out.settings = Object.assign({}, DEFAULT_SETTINGS, pickNewer(a.settings, b.settings));
    out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
    return out;
  }
  function exportJson() { return JSON.stringify(state); }
  function importJson(text, mode) {
    const data = JSON.parse(text);
    if (!data || !data.words || typeof data.words !== 'object') throw new Error('不是有效的进度文件');
    const next = normalize(data);
    state = mode === 'replace' ? next : merge(state, next);
    persist();
  }
  function resetAll() {
    const keepSettings = state.settings;
    state = emptyState();
    state.settings = Object.assign({}, keepSettings, { t: Date.now() });
    persist();
  }

  App.store = {
    DEFAULT_SETTINGS,
    get state() { return state; },
    ws, isLearned, statusOf, setLearned, quizResult, toggleStar, clearErr, tick, flushTime,
    unitLearned, markUnit, unitProgress, plan, planDays,
    totals, activity, streak,
    settings, setSettings,
    exportJson, importJson, resetAll, merge,
    reload: () => { state = load(); },
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
})();
