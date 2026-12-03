/* 路由 + 应用外壳 */
(function () {
  'use strict';
  const App = window.App;
  const { store } = App;
  const appEl = document.getElementById('app');
  let cleanup = null;
  let current = null;

  // 路由表：#/path/:param -> 视图
  const routes = [
    ['/', 'home'],
    ['/plan', 'plan'],
    ['/unit/:d', 'unit'],
    ['/learn/:d', 'learn'],
    ['/review', 'review'],
    ['/quiz', 'quiz'],
    ['/sentence', 'sentence'],
    ['/sentence/:w', 'sentence'],
    ['/sentences', 'sentences'],
    ['/words', 'words'],
    ['/words/:filter', 'words'],
    ['/stats', 'stats'],
    ['/guide', 'guide'],
    ['/settings', 'settings'],
  ];

  function parseHash() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    const parts = path.split('/').filter(Boolean);
    for (const [pattern, view] of routes) {
      const pp = pattern.split('/').filter(Boolean);
      if (pp.length !== parts.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < pp.length; i++) {
        if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(parts[i]);
        else if (pp[i] !== parts[i]) { ok = false; break; }
      }
      if (ok) return { view, params, query, path };
    }
    return { view: 'home', params: {}, query, path: '/' };
  }

  function freshHost() {
    appEl.innerHTML = '';
    const host = document.createElement('div');
    appEl.appendChild(host);
    return host;
  }

  function render() {
    const route = parseHash();
    const view = App.views[route.view];
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    current = route;
    if (window.speechSynthesis) speechSynthesis.cancel();
    App.closeModal();
    document.body.classList.remove('menu-open');
    // 每次渲染使用全新的容器，旧页面绑定的事件随旧容器一起丢弃
    const host = freshHost();
    try {
      cleanup = view.render(host, route.params, route.query);
    } catch (e) {
      console.error(e);
      host.innerHTML = `<div class="card"><h2>页面出错了</h2><pre class="small">${App.esc(e.stack || e.message)}</pre><a class="btn" href="#/">回到首页</a></div>`;
    }
    const nav = view.nav || route.view;
    App.$$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
    const title = typeof view.title === 'function' ? view.title(route.params) : view.title;
    document.getElementById('pageTitle').textContent = title || '轻松背单词';
    document.title = (title ? title + ' · ' : '') + '轻松背单词';
    window.scrollTo(0, 0);
    updateBadge();
  }

  /** 数据变化后刷新当前页面（学习/测验进行中的页面不刷新，避免打断） */
  App.refresh = (fromModal) => {
    updateBadge();
    if (!current) return;
    const view = App.views[current.view];
    if (view.session) return;
    const y = window.scrollY;
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = view.render(freshHost(), current.params, current.query);
    if (fromModal) window.scrollTo(0, y);
  };

  App.go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };

  function updateBadge() {
    const n = store.dueCount();
    document.getElementById('dueBadge').textContent = n ? (n > 999 ? '999+' : n) : '';
  }

  // ---------------- 主题 ----------------
  App.applyTheme = () => {
    const t = store.settings().theme;
    const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  document.getElementById('themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    store.setSettings({ theme: dark ? 'light' : 'dark' });
    App.applyTheme();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', App.applyTheme);

  document.getElementById('menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  document.getElementById('backdrop').addEventListener('click', () => document.body.classList.remove('menu-open'));

  // 跨标签页同步：另一个标签页修改了进度，重新读取（学习中的页面不会被打断）
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith('wordbook.')) { store.reload(); App.applyTheme(); App.refresh(); }
  });

  // 跨过零点：重新渲染首页的“今天”
  let lastDay = App.today();
  setInterval(() => {
    if (App.today() !== lastDay) { lastDay = App.today(); App.refresh(); }
  }, 60000);

  store.onChange(App.debounce(updateBadge, 300));

  window.addEventListener('hashchange', render);
  // 点击指向当前地址的链接（例如“再来一轮”）时也重新渲染
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href') === location.hash && !e.defaultPrevented) { e.preventDefault(); render(); }
  });
  App.applyTheme();
  render();
})();
