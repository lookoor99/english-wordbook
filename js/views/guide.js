/* 学习方法 / 使用说明 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store } = App;
  App.views = App.views || {};

  App.views.guide = {
    title: '学习方法',
    render(el) {
      const WB = App.WB;
      const st = store.settings();
      const p = store.plan();
      const coreUnits = WB.stages[0].days.length;
      const advUnits = WB.stages[1].days.length;
      const per = p.per;
      const coreEnd = Math.ceil(coreUnits / per);
      const advEnd = Math.ceil((coreUnits + advUnits) / per);

      el.innerHTML = `
        <div class="card">
          <h1>📖 怎样用 3 个月背完这本单词书</h1>
          <p>这本单词书共 <b>${App.WORDS.length}</b> 个词，按 <b>${WB.days.length}</b> 个单元（原书的“第 N 天”）、<b>${WB.groups.length}</b> 个小场景编排。
          每个单元约 20–30 个词，按场景分组，并配有记忆提示和例句。</p>
          <div class="tip-box">
            <b>先说实话：</b>3 个月背完核心 + 进阶词（${WB.stages[0].days.length + advUnits} 个单元，约 4200 词）意味着<b>每天学 2 个单元（约 50 个新词）</b>，
            加上复习，每天需要 <b>60–90 分钟</b>。如果某段时间工作忙，把“每天新学单元数”改成 1，
            <b>宁可慢一点，也一定要把复习做完</b>——不复习的新词，一周后会忘掉 70% 以上。
          </div>
        </div>

        <div class="card">
          <h2>🗺️ 三个月路线图（当前设置：每天 ${per} 个单元）</h2>
          <div class="table-wrap"><table class="tbl">
            <tr><th>时间</th><th>单词</th><th>同时练习</th></tr>
            <tr><td class="nowrap">第 1–${coreEnd} 天</td><td><b>核心词</b>（${coreUnits} 单元，${WB.stages[0].days.reduce((a, d) => a + App.DAY_MAP[d].n, 0)} 词）<br><span class="small muted">日常交流、读懂技术文档的基础</span></td>
              <td class="small">每个例句都<b>跟读</b> 2 遍（点 🔊 听，再模仿）；每天造 4 句自我介绍、工作、生活相关的句子</td></tr>
            <tr><td class="nowrap">第 ${coreEnd + 1}–${advEnd} 天</td><td><b>进阶词</b>（${advUnits} 单元，${WB.stages[1].days.reduce((a, d) => a + App.DAY_MAP[d].n, 0)} 词）<br><span class="small muted">工作、会议、技术文档常用词</span></td>
              <td class="small">每天用当天的词写 3–5 句英文日记；开始用英文写 git commit、代码注释；读英文技术文档（MDN、Vue / Spring 官方文档）</td></tr>
            <tr><td class="nowrap">之后（选学）</td><td><b>选学词</b>（${WB.stages[2].days.length} 单元，${WB.stages[2].days.reduce((a, d) => a + App.DAY_MAP[d].n, 0)} 词）<br><span class="small muted">低频、书面词，遇到再学也行</span></td>
              <td class="small">把精力放在听说上：看带英文字幕的技术视频、和 AI 用英文对话练习</td></tr>
          </table></div>
          <p class="small muted mt">你可以在 <a href="#/settings">设置</a> 里修改开始日期、每天单元数、是否把选学词纳入计划。</p>
        </div>

        <div class="card">
          <h2>⏰ 每天的流程（按顺序）</h2>
          <ol>
            <li><b>🔁 复习（15–30 分钟）</b>：先把<a href="#/review">今天到期的单词</a>复习完。看到英文先在心里说出意思，再翻开答案，诚实地评分。</li>
            <li><b>📗 学新单元（每单元约 15 分钟）</b>：在<a href="#/">今日任务</a>里点“开始学”。每组先读 💡 记忆提示，在脑子里形成画面；每个词<b>大声读 3 遍</b>，例句读 2 遍。</li>
            <li><b>✍️ 测一测（5–10 分钟）</b>：学完马上做“混合题型”，尤其是<b>拼写和听写</b>——能写出来才是真的会。</li>
            <li><b>💬 造句（10 分钟）</b>：每个场景挑 2 个词，用自己的工作或生活造句。写完点“复制给 AI 批改”，让 AI 帮你改语法。</li>
            <li><b>🗣️ 开口（5 分钟）</b>：把今天写的句子大声读出来，最好录音听一听。</li>
          </ol>
        </div>

        <div class="card">
          <h2>🧠 间隔复习是怎么工作的</h2>
          <p>每个单词有一个“记忆等级”。学完后，它会在第 <b>${store.INTERVALS.slice(1).join('、')}</b> 天再次出现：</p>
          <ul class="plain">
            <li><b>不认识</b>：等级回到 1，明天再复习，本轮也会再出现一次。</li>
            <li><b>模糊</b>：等级不升，明天再复习。</li>
            <li><b>认识</b>：等级 +1，间隔变长。</li>
            <li><b>太简单</b>：直接跳到 30 天后，适合 mother、apple 这种早就会的词。</li>
          </ul>
          <p>等级达到 ${store.MASTER_LV}（间隔 30 天以上）就算<b>已掌握</b>。测试中做错的词会进入<b>错题本</b>，并在明天重新复习。</p>
          <p class="small muted">很熟的词也可以在<a href="#/words/new">词库</a>里直接点 ✅ 标为已掌握，把时间留给真正的生词。</p>
        </div>

        <div class="card">
          <h2>🗣️ 不只是背单词：口语和写作</h2>
          <ul class="plain">
            <li><b>跟读例句（shadowing）</b>：例句都是简单、完整的句子。听一句、停下、模仿一句，比单独读单词更能提高口语。可以在<a href="#/settings">设置</a>里调慢语速。</li>
            <li><b>写程序员日记</b>：每天下班前用英文写 3 句：今天做了什么、遇到什么问题、明天要做什么。<br><code>Today I fixed a bug in the login page. The problem was a wrong API path. Tomorrow I will write the unit tests.</code></li>
            <li><b>工作中“顺手”用英文</b>：git commit、变量名、代码注释、看英文报错信息。你每天都在接触英文，这是最好的练习环境。</li>
            <li><b>和 AI 对话练习</b>：让 AI 扮演同事或面试官，用简单英文聊天，并请它纠正你的错误。</li>
            <li><b>不要追求完美</b>：交流时能让人听懂就是成功。先求“说出来”，再求“说得好”。</li>
          </ul>
        </div>

        <div class="card">
          <h2>📐 这本单词书是怎么设计的</h2>
          <ol>${WB.intro.design.map((x) => `<li class="small">${esc(x)}</li>`).join('')}</ol>
          <h3>原书建议的背诵方法</h3>
          <ol>${WB.intro.howto.map((x) => `<li class="small">${esc(x)}</li>`).join('')}</ol>
          <p class="small muted">${esc(WB.intro.advice)}</p>
        </div>

        <div class="card">
          <h2>🔤 常见前缀 / 后缀速查</h2>
          <p class="small muted">认识词根词缀，看到长单词就能猜出意思：un + happy = 不开心。</p>
          <div class="table-wrap"><table class="tbl">
            <tr><th>前缀 / 后缀</th><th>意思 / 作用</th><th>例子</th></tr>
            ${WB.affixes.map((a) => `<tr><td><b>${esc(a[0])}</b></td><td>${esc(a[1])}</td><td>${esc(a[2]).split(', ').map((x) => `<a href="javascript:void 0" data-speak="${esc(x)}">${esc(x)}</a>`).join(', ')}</td></tr>`).join('')}
          </table></div>
        </div>

        <div class="card">
          <h2>⌨️ 快捷键</h2>
          <div class="table-wrap"><table class="tbl">
            <tr><th>页面</th><th>按键</th><th>作用</th></tr>
            <tr><td>卡片学习 / 复习</td><td><span class="kbd">空格</span> <span class="kbd">Enter</span></td><td>显示答案 / 下一组</td></tr>
            <tr><td></td><td><span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> <span class="kbd">4</span></td><td>不认识 / 模糊 / 认识 / 太简单</td></tr>
            <tr><td></td><td><span class="kbd">P</span> <span class="kbd">S</span></td><td>朗读 / 收藏</td></tr>
            <tr><td>测试</td><td><span class="kbd">1</span>–<span class="kbd">4</span></td><td>选择选项</td></tr>
            <tr><td></td><td><span class="kbd">Enter</span></td><td>提交 / 下一题</td></tr>
            <tr><td>造句</td><td><span class="kbd">Ctrl</span> + <span class="kbd">Enter</span></td><td>检查句子</td></tr>
          </table></div>
        </div>

        <div class="card">
          <h2>🗑️ 不用背的词（${WB.removed.length} 个）</h2>
          <p class="small muted">原列表中的人名、英式拼写、复数形式、错误拼写等，已从计划中移除，遇到时查一下就行。</p>
          <div class="table-wrap"><table class="tbl">
            <tr><th>单词</th><th>释义</th><th>原因</th></tr>
            ${WB.removed.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td class="small">${esc(r[1])}</td><td class="small muted">${esc(r[2])}</td></tr>`).join('')}
          </table></div>
        </div>
        <p class="center small muted">当前计划：从 ${esc(st.startDate)} 开始，每天 ${per} 个单元，预计 ${p.planEnd} 完成。加油！💪</p>`;
    },
  };
})();
