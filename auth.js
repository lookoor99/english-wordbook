/* 简单登录：账号、密码以 MD5 形式写死在页面里，登录状态保存在浏览器 localStorage。
 * 注意：这只是一道“门帘”，纯前端校验无法真正防止有心人查看页面源码或数据。 */
(function () {
  'use strict';

  // 账号 / 密码的 MD5（小写十六进制）
  const USER_MD5 = '21232f297a57a5a743894a0e4a801fc3';
  const PASS_MD5 = '62c8ad0a15d9d1ca38d5dee762a16e01';
  // 不用 "wordbook." 前缀，避免触发 app.js 里跨标签页同步进度的逻辑
  const KEY = 'wb_auth';

  // ---------------- MD5（RFC 1321，输入按 UTF-8 编码） ----------------
  function md5(str) {
    const bytes = unescape(encodeURIComponent(String(str)));
    const n = bytes.length;
    const words = [];
    for (let i = 0; i < n; i++) words[i >> 2] |= bytes.charCodeAt(i) << ((i % 4) * 8);
    words[n >> 2] |= 0x80 << ((n % 4) * 8);
    const total = (((n + 8) >> 6) + 1) * 16;
    for (let i = 0; i < total; i++) words[i] = words[i] | 0;
    words[total - 2] = n * 8;

    const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    const K = [];
    for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;

    let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (let off = 0; off < total; off += 16) {
      let a = a0, b = b0, c = c0, d = d0;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; }
        else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const s = S[(i >> 4) * 4 + (i % 4)];
        const x = (a + f + K[i] + words[off + g]) | 0;
        a = d; d = c; c = b;
        b = (b + ((x << s) | (x >>> (32 - s)))) | 0;
      }
      a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
    }
    let hex = '';
    for (const v of [a0, b0, c0, d0]) {
      for (let j = 0; j < 4; j++) hex += ((v >>> (j * 8)) & 0xff).toString(16).padStart(2, '0');
    }
    return hex;
  }

  const TOKEN = md5(USER_MD5 + ':' + PASS_MD5);

  function isLoggedIn() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      return !!s && s.token === TOKEN;
    } catch (e) {
      return false;
    }
  }

  /** 校验账号密码，正确则保存登录状态并返回 true */
  function login(user, pass) {
    if (md5(String(user).trim()) !== USER_MD5 || md5(pass) !== PASS_MD5) return false;
    localStorage.setItem(KEY, JSON.stringify({ token: TOKEN, at: Date.now() }));
    return true;
  }

  function logout() {
    localStorage.removeItem(KEY);
    location.replace('login.html');
  }

  /** 未登录时跳到登录页，并带上当前的 #/路由，登录后回到原页面 */
  function guard() {
    if (isLoggedIn()) return true;
    const next = location.hash && location.hash !== '#/' ? '?next=' + encodeURIComponent(location.hash) : '';
    location.replace('login.html' + next);
    return false;
  }

  window.Auth = { md5, isLoggedIn, login, logout, guard, KEY };
})();
