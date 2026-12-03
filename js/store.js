/* 学习进度存储（浏览器 localStorage）+ 间隔复习（SRS）+ 学习计划 */
(function () {
  'use strict';
  const App = window.App;
  const KEY = 'wordbook.progress.v1';

  /**
   * 复习间隔（天）。等级 1 = 刚学会，第 1、2、4、7、15 天复习（与单词本建议一致），
   * 之后 30、60、120 天巩固。等级 >= MASTER_LV 视为“已掌握”。
   */
  const INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60, 120];
  const MAX_LV = INTERVALS.length - 1;
  const MASTER_LV = 6;

  const DEFAULT_SETTINGS = {
    startDate: App.today(),
    unitsPerDay: 2,          // 每天新学几个单元（原单词本的“天”）
    includeOptional: false,  // 计划是否包含第三阶段“选学词”
    reviewLimit: 150,        // 每天最多复习多少个
    accent: 'en-US',
    rate: 0.9,
    ttsSource: 'auto',       // auto | browser | online
    voice: '',
    autoSpeak: true,         // 卡片出现时自动朗读
    theme: 'auto',
    quizCount: 20,
  };

  const emptyState = () => ({
    v: 1,
    words: {},        // word -> {lv, due, ok, bad, err, star, first, last, t}
    units: {},        // day -> {learned: date, t}
    sentences: [],    // {id, w, text, date, t, del}
    history: {},      // date -> {learn, review, quiz, right, wrong, sent, sec}
    settings: Object.assign({}, DEFAULT_SETTINGS, { t: 0 }),
    updatedAt: 0,
  });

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
      const s = JSON.parse(raw);
      const base = emptyState();
      return Object.assign(base, s, { settings: Object.assign({}, DEFAULT_SETTINGS, s.settings || {}) });
    } catch (e) {
      console.error('读取进度失败', e);
      return emptyState();
    }
  }

  function persist() {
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
  const statusOf = (w) => {
    const s = state.words[w];
    if (!s || !s.lv) return 'new';
    return s.lv >= MASTER_LV ? 'mastered' : 'learning';
  };

  function hist(field, n) {
    const d = App.today();
    const h = state.history[d] || (state.history[d] = {});
    h[field] = (h[field] || 0) + (n == null ? 1 : n);
  }

  // 记录学习时长：两次操作间隔不超过 90 秒才算有效时间
  let lastAct = 0;
  function tick() {
    const now = Date.now();
    if (lastAct && now - lastAct < 90000) hist('sec', Math.round((now - lastAct) / 1000));
    lastAct = now;
  }

  /**
   * 闪卡评分
   * again 不认识 / hard 模糊 / good 认识 / easy 太简单
   */
  function grade(w, g, opts) {
    tick();
    const today = App.today();
    const s = state.words[w] || {};
    const isNew = !s.lv;
    let lv = s.lv || 0;
    if (g === 'again') {
      lv = 1; s.bad = (s.bad || 0) + 1; s.err = (s.err || 0) + 1;
    } else if (g === 'hard') {
      lv = Math.max(1, lv - (isNew ? 0 : 1)); if (isNew) lv = 1;
    } else if (g === 'good') {
      // 还没到复习日期就再次“认识”（例如重学一遍单元），不升级，避免过早算作掌握
      const early = !isNew && s.due && s.due > today;
      lv = isNew ? 1 : early ? lv : Math.min(MAX_LV, lv + 1); s.ok = (s.ok || 0) + 1;
      if (s.err) s.err = Math.max(0, s.err - 1);
    } else if (g === 'easy') {
      lv = Math.min(MAX_LV, Math.max(MASTER_LV, lv + 2)); s.ok = (s.ok || 0) + 1; s.err = 0;
    }
    const keepDue = g === 'good' && !isNew && s.due && s.due > today;
    s.lv = lv;
    if (!keepDue) s.due = App.addDays(today, INTERVALS[lv] || 1);
    if (!s.first) s.first = today;
    s.last = today;
    s.t = Date.now();
    state.words[w] = s;
    if (isNew) hist('learn'); else if (!(opts && opts.noReviewCount)) hist('review');
    persist();
  }

  /** 测验结果（选择/拼写/填空）写回 SRS */
  function quizResult(w, right) {
    tick();
    const today = App.today();
    const s = state.words[w] || {};
    hist('quiz');
    hist(right ? 'right' : 'wrong');
    if (right) {
      s.ok = (s.ok || 0) + 1;
      if (s.err) s.err = Math.max(0, s.err - 1);
      if (!s.lv) { s.lv = 1; s.due = App.addDays(today, 1); s.first = s.first || today; }
      else if (s.due && s.due <= today) { s.lv = Math.min(MAX_LV, s.lv + 1); s.due = App.addDays(today, INTERVALS[s.lv]); }
    } else {
      s.bad = (s.bad || 0) + 1;
      s.err = (s.err || 0) + 1;
      s.lv = 1;
      s.due = App.addDays(today, 1);
      s.first = s.first || today;
    }
    s.last = today;
    s.t = Date.now();
    state.words[w] = s;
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
  function setMastered(w, yes) {
    const s = state.words[w] || {};
    const today = App.today();
    if (yes) { s.lv = MASTER_LV; s.due = App.addDays(today, INTERVALS[MASTER_LV]); s.err = 0; s.first = s.first || today; }
    else { s.lv = 1; s.due = App.addDays(today, 1); s.first = s.first || today; }
    s.t = Date.now();
    state.words[w] = s;
    persist();
  }
  function clearErr(w) {
    const s = state.words[w];
    if (!s) return;
    s.err = 0; s.t = Date.now();
    persist();
  }
  function resetWord(w) {
    const s = state.words[w];
    if (!s) return;
    state.words[w] = { star: s.star || 0, t: Date.now() };
    persist();
  }

  /** 今天到期需要复习的单词（最早到期的在前） */
  function dueWords(limit) {
    const today = App.today();
    const list = [];
    for (const w in state.words) {
      const s = state.words[w];
      if (s.lv && s.due && s.due <= today && App.BY_WORD[w]) list.push(w);
    }
    list.sort((a, b) => (state.words[a].due < state.words[b].due ? -1 : state.words[a].due > state.words[b].due ? 1 : state.words[a].lv - state.words[b].lv));
    return limit ? list.slice(0, limit) : list;
  }
  function dueCount() {
    const today = App.today();
    let n = 0;
    for (const w in state.words) { const s = state.words[w]; if (s.lv && s.due && s.due <= today && App.BY_WORD[w]) n++; }
    return n;
  }
  /** 未来 n 天每天到期数量（复习负担预测） */
  function forecast(n) {
    const today = App.today();
    const out = new Array(n).fill(0);
    for (const w in state.words) {
      const s = state.words[w];
      if (!s.lv || !s.due) continue;
      const k = Math.max(0, App.diffDays(today, s.due));
      if (k < n) out[k]++;
    }
    return out;
  }

  // ---------------- 单元 ----------------
  function unitLearned(d) { return !!(state.units[d] && state.units[d].learned); }
  function markUnit(d, learned) {
    if (learned) state.units[d] = { learned: App.today(), t: Date.now() };
    else state.units[d] = { learned: '', t: Date.now() };
    persist();
  }
  function unitProgress(d) {
    const day = App.DAY_MAP[d];
    let seen = 0, mastered = 0, err = 0;
    for (const id of day.wordIds) {
      const st = statusOf(App.WORDS[id].w);
      if (st !== 'new') seen++;
      if (st === 'mastered') mastered++;
      const s = state.words[App.WORDS[id].w];
      if (s && s.err) err++;
    }
    return { total: day.wordIds.length, seen, mastered, err };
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
    let learning = 0, mastered = 0, star = 0, err = 0;
    for (const w in state.words) {
      if (!App.BY_WORD[w]) continue;
      const s = state.words[w];
      if (s.lv) { if (s.lv >= MASTER_LV) mastered++; else learning++; }
      if (s.star) star++;
      if (s.err) err++;
    }
    return { learning, mastered, seen: learning + mastered, star, err, total: App.WORDS.length };
  }
  function streak() {
    let n = 0;
    let d = App.today();
    const active = (x) => { const h = state.history[x]; return h && ((h.learn || 0) + (h.review || 0) + (h.quiz || 0) + (h.sent || 0)) > 0; };
    if (!active(d)) d = App.addDays(d, -1);
    while (active(d)) { n++; d = App.addDays(d, -1); }
    return n;
  }

  // ---------------- 造句 ----------------
  function addSentence(w, text) {
    const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), w, text, date: App.today(), t: Date.now() };
    state.sentences.push(item);
    hist('sent');
    tick();
    persist();
    return item;
  }
  function updateSentence(id, text) {
    const s = state.sentences.find((x) => x.id === id);
    if (s) { s.text = text; s.t = Date.now(); persist(); }
  }
  function deleteSentence(id) {
    const s = state.sentences.find((x) => x.id === id);
    if (s) { s.del = 1; s.text = ''; s.t = Date.now(); persist(); }
  }
  const sentences = (w) => state.sentences.filter((s) => !s.del && (!w || s.w === w));

  // ---------------- 设置 ----------------
  const settings = () => state.settings;
  function setSettings(patch) {
    Object.assign(state.settings, patch, { t: Date.now() });
    persist();
  }

  // ---------------- 导入导出与合并 ----------------
  /** 合并两份进度（导入“合并”时使用，例如把手机上导出的进度合并到电脑上）：
   *  逐个单词/单元/句子按修改时间取较新的，历史记录取较大值 */
  function merge(a, b) {
    const out = emptyState();
    const pickNewer = (x, y) => (!x ? y : !y ? x : (y.t || 0) > (x.t || 0) ? y : x);
    for (const k of new Set([...Object.keys(a.words || {}), ...Object.keys(b.words || {})])) out.words[k] = pickNewer(a.words[k], b.words[k]);
    for (const k of new Set([...Object.keys(a.units || {}), ...Object.keys(b.units || {})])) out.units[k] = pickNewer(a.units[k], b.units[k]);
    const sm = {};
    [...(a.sentences || []), ...(b.sentences || [])].forEach((s) => { sm[s.id] = pickNewer(sm[s.id], s); });
    out.sentences = Object.values(sm).sort((x, y) => (x.id < y.id ? -1 : 1));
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
    if (!data || typeof data !== 'object' || !data.words) throw new Error('不是有效的进度文件');
    state = mode === 'replace' ? Object.assign(emptyState(), data) : merge(state, data);
    state.settings = Object.assign({}, DEFAULT_SETTINGS, state.settings);
    persist();
  }
  function resetAll() {
    const keepSettings = state.settings;
    state = emptyState();
    state.settings = Object.assign({}, keepSettings, { t: Date.now() });
    persist();
  }

  App.store = {
    INTERVALS, MASTER_LV, MAX_LV, DEFAULT_SETTINGS,
    get state() { return state; },
    ws, statusOf, grade, quizResult, toggleStar, setMastered, clearErr, resetWord,
    dueWords, dueCount, forecast,
    unitLearned, markUnit, unitProgress, plan, planDays,
    totals, streak,
    addSentence, updateSentence, deleteSentence, sentences,
    settings, setSettings,
    exportJson, importJson, resetAll, merge,
    reload: () => { state = load(); },
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
})();
