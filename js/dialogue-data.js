/* 情景对话：解析 js/dialogues/*.js 里的文本，提供查询与单词标记
 *
 * 文本格式（每个单元一段，可直接手工修改）：
 *   #单元号 标题 | 场景说明
 *   @ 角色A的名字, 角色B的名字
 *   A: 英文台词，{花括号} 里是重点短语 | 中文翻译
 *   ~ 新一幕的标题（后面的台词属于这一幕）
 *   * 句型 | 中文意思 | 例句 | 例句翻译
 *   ! 记忆画面（中文里夹英文单词，单词会自动变成可点击）
 */
(function () {
  'use strict';
  const App = window.App;
  const { esc } = App;
  const cut = (s) => s.split('|').map((x) => x.trim());

  const list = [];
  const map = {};
  let cur = null;
  (window.DIALOGUE_TEXT || []).join('\n').split('\n').forEach((raw) => {
    const t = raw.trim();
    if (!t) return;
    const body = t.slice(1).trim();
    let m;
    if ((m = t.match(/^#(\d+)\s+(.*)$/))) {
      const [title, scene] = cut(m[2]);
      cur = { d: +m[1], title, scene, roles: ['A', 'B'], lines: [], acts: {}, patterns: [], memory: '' };
      list.push(cur);
      map[cur.d] = cur;
    } else if (!cur) {
      console.warn('对话数据：缺少单元标题', t);
    } else if (t[0] === '@') {
      cur.roles = body.split(',').map((x) => x.trim());
    } else if ((m = t.match(/^([AB]):\s*(.*)$/))) {
      const [en, zh] = cut(m[2]);
      cur.lines.push({ r: m[1] === 'A' ? 0 : 1, en, zh: zh || '' });
    } else if (t[0] === '~') {
      if (cur.lines.length) cur.acts[0] = cur.acts[0] || cur.title;
      cur.acts[cur.lines.length] = body; // 台词序号 -> 幕标题
    } else if (t[0] === '*') {
      const [p, zh, ex, exZh] = cut(body);
      cur.patterns.push({ p, zh, ex, exZh });
    } else if (t[0] === '!') {
      cur.memory = body;
    } else {
      console.warn('对话数据：无法识别', t);
    }
  });
  list.sort((a, b) => a.d - b.d);

  const plain = (s) => s.replace(/[{}]/g, '');

  // ---------------- 找出文本里属于本单元的单词（含变形） ----------------
  const INFLECT = /^(n|v|adj|num)\b/; // 只有实词才考虑变形，避免 the → thing、we → west 之类误判
  const formCache = {};
  function unitForms(d) {
    if (formCache[d]) return formCache[d];
    const forms = new Map();
    const words = App.DAY_MAP[d].wordIds.map((id) => App.WORDS[id]);
    words.forEach((wd) => {
      const w = App.norm(wd.w);
      const all = INFLECT.test(wd.pos) && w.length > 2 ? App.wordForms(w) : [w, ...(App.IRREGULAR[w] || [])];
      for (const f of all) if (!forms.has(f)) forms.set(f, wd.w);
    });
    words.forEach((wd) => forms.set(App.norm(wd.w), wd.w)); // 原形优先
    return (formCache[d] = forms);
  }

  const TOKEN = /[A-Za-z][A-Za-z'’-]*/g;
  function lookup(forms, tok) {
    const k = App.norm(tok);
    return forms.get(k) || forms.get(k.replace(/'(s|re|ll|ve|d|m)$/, '')) || null;
  }
  /** 把文本转成 HTML，本单元的单词可点击查看详情 */
  function mark(text, d) {
    const forms = unitForms(d);
    let out = '';
    let pos = 0;
    for (const m of text.matchAll(TOKEN)) {
      const w = lookup(forms, m[0]);
      if (!w) continue;
      out += esc(text.slice(pos, m.index)) + `<span class="dw" data-detail="${esc(w)}">${esc(m[0])}</span>`;
      pos = m.index + m[0].length;
    }
    return out + esc(text.slice(pos));
  }
  /** 台词 HTML：{短语} 高亮；blank=true 时短语先遮住，点击揭开 */
  function lineHtml(en, d, blank) {
    return en.split(/(\{[^}]*\})/).map((s) => (s[0] === '{'
      ? `<span class="phrase ${blank ? 'masked' : ''}">${mark(s.slice(1, -1), d)}</span>`
      : mark(s, d))).join('');
  }
  /** 本单元单词在台词里出现了哪些 */
  function usedWords(d) {
    const dlg = map[d];
    const used = new Set();
    if (!dlg) return used;
    const forms = unitForms(d);
    dlg.lines.forEach((l) => {
      for (const m of plain(l.en).matchAll(TOKEN)) { const w = lookup(forms, m[0]); if (w) used.add(w); }
    });
    return used;
  }

  App.dialogue = { list, get: (d) => map[d], plain, mark, lineHtml, usedWords };
})();
