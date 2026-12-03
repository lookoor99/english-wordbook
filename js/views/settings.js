/* 设置：计划、发音、外观、数据备份 */
(function () {
  'use strict';
  const App = window.App;
  const { esc, store } = App;
  App.views = App.views || {};

  App.views.settings = {
    title: '设置',
    render(el) {
      const st = store.settings();
      const p = store.plan();
      const voices = App.englishVoices();
      const planUnits = store.planDays();
      const avg = planUnits.reduce((a, d) => a + App.DAY_MAP[d].n, 0) / planUnits.length;

      el.innerHTML = `
        <div class="card">
          <div class="card-title">📅 学习计划</div>
          <div class="grid grid-2">
            <label>开始日期<br><input type="date" id="startDate" value="${esc(st.startDate)}"></label>
            <label>每天新学单元数<br>
              <select id="unitsPerDay">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${+st.unitsPerDay === n ? 'selected' : ''}>${n} 个单元（约 ${Math.round(n * avg)} 词）</option>`).join('')}</select>
            </label>
            <label class="check"><input type="checkbox" id="includeOptional" ${st.includeOptional ? 'checked' : ''}> 把第三阶段“选学词”纳入计划</label>
            <label>每天最多复习<br><input type="number" id="reviewLimit" min="20" max="1000" step="10" value="${st.reviewLimit}"> 个</label>
          </div>
          <div class="tip-box small mt" id="planPreview"></div>
        </div>

        <div class="card">
          <div class="card-title">🔊 发音</div>
          <div class="grid grid-2">
            <label>口音<br><select id="accent"><option value="en-US" ${st.accent === 'en-US' ? 'selected' : ''}>🇺🇸 美式</option><option value="en-GB" ${st.accent === 'en-GB' ? 'selected' : ''}>🇬🇧 英式</option></select></label>
            <label>语速：<b id="rateVal">${st.rate}</b><br><input type="range" id="rate" min="0.5" max="1.3" step="0.05" value="${st.rate}" style="width:100%"></label>
            <label>发音来源<br><select id="ttsSource">
              <option value="auto" ${st.ttsSource === 'auto' ? 'selected' : ''}>自动（优先浏览器语音）</option>
              <option value="browser" ${st.ttsSource === 'browser' ? 'selected' : ''}>浏览器语音（离线可用）</option>
              <option value="online" ${st.ttsSource === 'online' ? 'selected' : ''}>在线真人发音（有道）</option>
            </select></label>
            <label>浏览器语音<br><select id="voice"><option value="">自动选择</option>${voices.map((v) => `<option value="${esc(v.name)}" ${st.voice === v.name ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
            <label class="check"><input type="checkbox" id="autoSpeak" ${st.autoSpeak ? 'checked' : ''}> 单词出现时自动朗读</label>
            <div><button class="btn sm" data-speak="Hello! Nice to meet you. I am a web developer.">▶️ 试听</button></div>
          </div>
          <p class="tiny muted mt">${voices.length ? `检测到 ${voices.length} 个英文语音。Edge 浏览器的 “Natural / Online” 语音效果最好。` : '当前浏览器没有英文语音，将使用在线发音（需要联网）。'}</p>
        </div>

        <div class="card">
          <div class="card-title">🎨 外观与测试</div>
          <div class="grid grid-2">
            <label>主题<br><select id="theme">
              <option value="auto" ${st.theme === 'auto' ? 'selected' : ''}>跟随系统</option>
              <option value="light" ${st.theme === 'light' ? 'selected' : ''}>浅色</option>
              <option value="dark" ${st.theme === 'dark' ? 'selected' : ''}>深色</option>
            </select></label>
            <label>默认测试题数<br><select id="quizCount">${[10, 20, 30, 50].map((n) => `<option ${+st.quizCount === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          </div>
        </div>

        <div class="card">
          <div class="card-title">💾 备份与恢复</div>
          <p class="small muted">进度保存在<b>当前浏览器</b>里，清理浏览器数据会删除进度，建议每周导出一次备份。</p>
          <p class="small muted">📱💻 <b>换设备 / 多设备学习</b>：在 A 设备“导出进度”，到 B 设备“导入（合并）”。合并时每个单词保留较新的记录，两边的进度都不会丢。</p>
          <div class="row">
            <button class="btn primary" id="exportBtn">⬇️ 导出进度</button>
            <label class="btn">⬆️ 导入（合并）<input type="file" id="importMerge" accept=".json,application/json" hidden></label>
            <label class="btn">⬆️ 导入（覆盖）<input type="file" id="importReplace" accept=".json,application/json" hidden></label>
            <span class="spacer"></span>
            <button class="btn bad" id="resetBtn">🗑️ 清空所有进度</button>
          </div>
        </div>
        <p class="center tiny muted">词库版本：${esc(App.WB.version.slice(0, 10))} · 共 ${App.WORDS.length} 词</p>`;

      const preview = () => {
        const pp = store.plan();
        const words = pp.all.reduce((a, d) => a + App.DAY_MAP[d].n, 0);
        el.querySelector('#planPreview').innerHTML = `计划共 <b>${pp.all.length}</b> 个单元、<b>${words}</b> 个词，每天约 <b>${Math.round(words / pp.totalDays)}</b> 个新词，
          需要 <b>${pp.totalDays}</b> 天（约 ${(pp.totalDays / 30).toFixed(1)} 个月），计划在 <b>${pp.planEnd}</b> 完成。
          ${pp.totalDays > 100 ? '超过 3 个月了，可以考虑每天多学一个单元，或者先不学选学词。' : ''}
          ${+store.settings().unitsPerDay >= 3 ? '<br>⚠️ 每天 3 个单元以上，复习量会很大（后期每天 150+ 个），请确保有足够时间。' : ''}`;
      };
      preview();

      const save = (patch, msg) => { store.setSettings(patch); App.toast(msg || '已保存', 1000); preview(); };
      el.addEventListener('change', (e) => {
        const id = e.target.id;
        const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        if (id === 'startDate' && v) save({ startDate: v });
        else if (id === 'unitsPerDay') save({ unitsPerDay: +v });
        else if (id === 'includeOptional') save({ includeOptional: v });
        else if (id === 'reviewLimit') save({ reviewLimit: Math.max(20, Math.min(1000, +v || 150)) });
        else if (['accent', 'ttsSource', 'voice'].includes(id)) save({ [id]: v });
        else if (id === 'rate') save({ rate: +v });
        else if (id === 'autoSpeak') save({ autoSpeak: v });
        else if (id === 'theme') { save({ theme: v }); App.applyTheme(); }
        else if (id === 'quizCount') save({ quizCount: +v });
        else if (id === 'importMerge' || id === 'importReplace') {
          const f = e.target.files[0];
          if (!f) return;
          if (id === 'importReplace' && !App.confirm('覆盖会用文件里的进度替换当前进度，确定吗？')) return;
          const r = new FileReader();
          r.onload = () => {
            try {
              store.importJson(r.result, id === 'importReplace' ? 'replace' : 'merge');
              App.toast('✅ 导入成功');
              App.applyTheme();
              App.refresh();
            } catch (err) {
              App.toast('导入失败：' + err.message, 3000);
            }
          };
          r.readAsText(f);
        }
      });
      el.addEventListener('input', (e) => {
        if (e.target.id === 'rate') el.querySelector('#rateVal').textContent = e.target.value;
      });
      el.querySelector('#exportBtn').onclick = () => App.download(`wordbook-progress-${App.today()}.json`, store.exportJson());
      el.querySelector('#resetBtn').onclick = () => {
        if (!App.confirm('确定清空所有学习进度、造句和统计吗？此操作无法撤销（建议先导出备份）。')) return;
        if (!App.confirm('再确认一次：真的要清空吗？')) return;
        store.resetAll();
        App.toast('已清空');
        App.refresh();
      };
    },
  };
})();
