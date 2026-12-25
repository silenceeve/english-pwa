const CATEGORIES = [
  { key: '磨耳朵', icon: '🎧', subOptions: ['儿歌', '外教', '英语课', '动画片', '纯听力'] },
  { key: '口语', icon: '🗣️', subOptions: ['跟读', '角色对话', '自由表达'] },
  { key: '单词闯关', icon: '✨', subOptions: ['闪卡', '认读', '复习'] },
  { key: '分级阅读', icon: '📖', subOptions: ['拼读', 'BL100', 'BL200', 'BL300'] },
  { key: '书写', icon: '✍️', subOptions: [] }
];

const FILTER_TABS = ['全部', ...CATEGORIES.map((c) => c.key)];
const STORAGE_KEY = 'EN_STUDY_RECORDS_V1';
const THEME_KEY = 'EN_STUDY_FESTIVE_MODE_V1';

const state = {
  activeTab: '全部',
  festiveMode: true,
  currentDate: '',
  timerRunning: false,
  elapsedSec: 0,
  lastTickMs: 0,
  timerId: null,
  modal: {
    mode: 'manual',
    category: CATEGORIES[0].key,
    subCategory: CATEGORIES[0].subOptions[0] || '',
    date: formatDate(),
    durationMinutes: '20',
    rawSeconds: 0
  }
};

function formatDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}分钟`;
  if (m === 0) return `${h}小时`;
  return `${h}小时${m}分`;
}

function formatClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function getCategoryMeta(key) {
  return CATEGORIES.find((c) => c.key === key) || { key, icon: '🎀', subOptions: [] };
}

function getRecords() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function getInitialFestive() {
  const raw = localStorage.getItem(THEME_KEY);
  if (raw === null) {
    const month = new Date().getMonth() + 1;
    return month === 12 || month === 1 || month === 2;
  }
  return raw === '1';
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 1800);
}

function applyTheme() {
  const app = document.getElementById('app');
  const garland = document.getElementById('garland');
  const badge = document.getElementById('festiveBadge');
  const btn = document.getElementById('toggleFestiveBtn');
  app.classList.toggle('festive-on', state.festiveMode);
  garland.classList.toggle('hidden', !state.festiveMode);
  badge.classList.toggle('hidden', !state.festiveMode);
  btn.textContent = state.festiveMode ? '❄️ 节日氛围' : '🌸 甜心日常';
}

function renderTabs() {
  const bar = document.getElementById('tabBar');
  bar.innerHTML = '';
  FILTER_TABS.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-pill${state.activeTab === tab ? ' active' : ''}`;
    btn.textContent = tab;
    btn.addEventListener('click', () => {
      state.activeTab = tab;
      renderHome();
    });
    bar.appendChild(btn);
  });
}

function renderHome() {
  renderTabs();
  const records = getRecords();
  const filtered =
    state.activeTab === '全部'
      ? records
      : records.filter((r) => r.category === state.activeTab);

  const today = formatDate();
  const dateSet = new Set();
  let totalMin = 0;
  let todayMin = 0;
  const map = new Map();

  filtered.forEach((r) => {
    const dur = Number(r.durationMinutes) || 0;
    totalMin += dur;
    dateSet.add(r.date);
    if (r.date === today) todayMin += dur;

    if (!map.has(r.date)) {
      map.set(r.date, { date: r.date, total: 0, count: 0, cats: [] });
    }
    const g = map.get(r.date);
    g.total += dur;
    g.count += 1;
    if (!g.cats.includes(r.category)) g.cats.push(r.category);
  });

  document.getElementById('filterHint').textContent = `当前范围：${state.activeTab}`;
  document.getElementById('statDays').textContent = String(dateSet.size);
  document.getElementById('statTotal').textContent = formatDuration(totalMin);
  document.getElementById('statToday').textContent = formatDuration(todayMin);

  const listEl = document.getElementById('dailyList');
  const groups = Array.from(map.values()).sort((a, b) => (a.date < b.date ? 1 : -1));

  if (groups.length === 0) {
    listEl.innerHTML = '<div class="card empty-box">🧸 暂无学习记录</div>';
    return;
  }

  listEl.innerHTML = groups
    .map(
      (g) => `
      <div class="card daily-item" data-date="${g.date}">
        <div class="daily-top">
          <span class="daily-date">${g.date}</span>
          <span class="daily-duration">${formatDuration(g.total)}</span>
        </div>
        <div class="daily-bottom">
          <div class="badge-row">
            ${g.cats.map((c) => `<span class="cat-badge">${c}</span>`).join('')}
          </div>
          <span class="meta-text">${g.count}条 ›</span>
        </div>
      </div>`
    )
    .join('');

  listEl.querySelectorAll('.daily-item').forEach((item) => {
    item.addEventListener('click', () => openDetail(item.dataset.date));
  });
}

function openDetail(date, pushHash = true) {
  state.currentDate = date;
  if (pushHash) history.replaceState({ date }, '', `?date=${encodeURIComponent(date)}`);
  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('detailView').classList.remove('hidden');

  const records = getRecords().filter((r) => r.date === date);
  const totalMin = records.reduce((s, r) => s + (Number(r.durationMinutes) || 0), 0);

  document.getElementById('detailDate').textContent = date;
  document.getElementById('detailCount').textContent = `共 ${records.length} 条记录`;
  document.getElementById('detailTotal').textContent = `合计 ${formatDuration(totalMin)}`;

  const listEl = document.getElementById('detailList');
  if (records.length === 0) {
    listEl.innerHTML = '<div class="card empty-box">当天暂无学习记录</div>';
    return;
  }

  listEl.innerHTML = records
    .map((r) => {
      const meta = getCategoryMeta(r.category);
      const subHtml =
        r.category !== '书写' && r.subCategory
          ? `<span class="sub-tag">${r.subCategory}</span>`
          : '';
      return `
        <div class="card record-item">
          <div class="record-main">
            <div><span class="cat-name">${meta.icon} ${r.category}</span> ${subHtml}</div>
            <span class="duration">${formatDuration(r.durationMinutes)}</span>
          </div>
          <div class="record-actions">
            <span>${r.source === 'timer' ? '实时计时' : '手动补录'}</span>
            <button class="del-btn" data-id="${r.id}" type="button">删除</button>
          </div>
        </div>`;
    })
    .join('');

  listEl.querySelectorAll('.del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('确定删除这条记录吗？')) return;
      saveRecords(getRecords().filter((r) => r.id !== btn.dataset.id));
      openDetail(date, false);
      renderHome();
      showToast('已删除');
    });
  });
}

function goHome() {
  state.currentDate = '';
  history.replaceState({}, '', './index.html');
  document.getElementById('detailView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  renderHome();
}

function syncTimerUI() {
  const banner = document.getElementById('timerBanner');
  const show = state.timerRunning || state.elapsedSec > 0;
  banner.classList.toggle('hidden', !show);
  document.getElementById('timerClock').textContent = formatClock(state.elapsedSec);
  document.getElementById('pauseTimerBtn').textContent = state.timerRunning ? '暂停' : '继续';
  document.getElementById('startTimerBtn').textContent = state.timerRunning ? '计时中...' : '⏱ 开始计时';
}

function startTimerLoop() {
  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    if (!state.timerRunning) return;
    const now = Date.now();
    state.elapsedSec += Math.max(1, Math.floor((now - state.lastTickMs) / 1000));
    state.lastTickMs = now;
    syncTimerUI();
  }, 1000);
}

function openModal(mode) {
  const first = CATEGORIES[0];
  const rawSec = state.elapsedSec;
  state.modal = {
    mode,
    category: first.key,
    subCategory: first.subOptions[0] || '',
    date: formatDate(),
    durationMinutes: mode === 'timer' ? String(Math.max(1, Math.round(rawSec / 60))) : '20',
    rawSeconds: rawSec
  };

  document.getElementById('modalTitle').textContent =
    mode === 'timer' ? '🎉 计时完成，保存打卡' : '🎀 手动添加记录';
  document.getElementById('manualFields').classList.toggle('hidden', mode === 'timer');
  const summary = document.getElementById('timerSummary');
  summary.classList.toggle('hidden', mode !== 'timer');
  summary.textContent = `本次计时：${state.modal.durationMinutes} 分钟（${rawSec} 秒）`;
  document.getElementById('modalDate').value = state.modal.date;
  document.getElementById('modalDuration').value = state.modal.durationMinutes;

  renderModalChips();
  document.getElementById('modalMask').classList.remove('hidden');
}

function renderModalChips() {
  const catWrap = document.getElementById('modalCatChips');
  catWrap.innerHTML = CATEGORIES.map(
    (c) =>
      `<button type="button" class="chip${state.modal.category === c.key ? ' selected' : ''}" data-cat="${c.key}">${c.icon} ${c.key}</button>`
  ).join('');

  catWrap.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const meta = getCategoryMeta(btn.dataset.cat);
      state.modal.category = meta.key;
      state.modal.subCategory = meta.subOptions[0] || '';
      renderModalChips();
    });
  });

  const meta = getCategoryMeta(state.modal.category);
  const subSection = document.getElementById('subSection');
  const subWrap = document.getElementById('modalSubChips');
  subSection.classList.toggle('hidden', meta.subOptions.length === 0);
  subWrap.innerHTML = meta.subOptions
    .map(
      (s) =>
        `<button type="button" class="chip${state.modal.subCategory === s ? ' selected' : ''}" data-sub="${s}">${s}</button>`
    )
    .join('');

  subWrap.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.modal.subCategory = btn.dataset.sub;
      renderModalChips();
    });
  });
}

function bindEvents() {
  document.getElementById('toggleFestiveBtn').addEventListener('click', () => {
    state.festiveMode = !state.festiveMode;
    localStorage.setItem(THEME_KEY, state.festiveMode ? '1' : '0');
    applyTheme();
  });

  document.getElementById('startTimerBtn').addEventListener('click', () => {
    if (state.timerRunning) return;
    state.timerRunning = true;
    state.lastTickMs = Date.now();
    syncTimerUI();
    startTimerLoop();
  });

  document.getElementById('pauseTimerBtn').addEventListener('click', () => {
    if (state.timerRunning) {
      state.timerRunning = false;
      clearInterval(state.timerId);
    } else {
      state.timerRunning = true;
      state.lastTickMs = Date.now();
      startTimerLoop();
    }
    syncTimerUI();
  });

  document.getElementById('finishTimerBtn').addEventListener('click', () => {
    state.timerRunning = false;
    clearInterval(state.timerId);
    syncTimerUI();
    openModal('timer');
  });

  document.getElementById('openManualBtn').addEventListener('click', () => openModal('manual'));
  document.getElementById('closeModalBtn').addEventListener('click', () =>
    document.getElementById('modalMask').classList.add('hidden')
  );

  document.getElementById('saveRecordBtn').addEventListener('click', () => {
    const mode = state.modal.mode;
    const date = mode === 'manual' ? document.getElementById('modalDate').value : formatDate();
    const mins =
      mode === 'manual'
        ? Number(document.getElementById('modalDuration').value)
        : Number(state.modal.durationMinutes);

    if (!date || !mins || mins <= 0) {
      showToast('请输入有效日期和时长');
      return;
    }

    const records = getRecords();
    records.unshift({
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date,
      category: state.modal.category,
      subCategory: state.modal.category === '书写' ? '' : state.modal.subCategory,
      durationMinutes: Math.round(mins),
      source: mode
    });
    saveRecords(records);

    if (mode === 'timer') {
      state.elapsedSec = 0;
      state.lastTickMs = 0;
      syncTimerUI();
    }
    document.getElementById('modalMask').classList.add('hidden');
    renderHome();
    showToast('打卡成功 ✨');
  });

  document.getElementById('backHomeBtn').addEventListener('click', goHome);

  document.getElementById('copyBtn').addEventListener('click', async () => {
    const date = state.currentDate;
    const records = getRecords().filter((r) => r.date === date);
    const total = records.reduce((s, r) => s + (Number(r.durationMinutes) || 0), 0);
    const lines = records.map((r) => {
      const sub = r.category !== '书写' && r.subCategory ? `·${r.subCategory}` : '';
      return `- ${r.category}${sub}：${formatDuration(r.durationMinutes)}`;
    });
    const text = `🎀 ${date} 英语打卡（合计 ${formatDuration(total)}）\n${lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制打卡文案');
    } catch {
      showToast('复制失败，请手动长按复制');
    }
  });

  document.getElementById('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(getRecords(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `english-study-${formatDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出备份');
  });

  document.getElementById('importInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('bad format');
      saveRecords(parsed);
      renderHome();
      showToast('已导入备份');
    } catch {
      showToast('JSON 格式不正确');
    }
    e.target.value = '';
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.timerRunning && state.lastTickMs) {
      const now = Date.now();
      state.elapsedSec += Math.max(0, Math.floor((now - state.lastTickMs) / 1000));
      state.lastTickMs = now;
      syncTimerUI();
    }
  });
}

state.festiveMode = getInitialFestive();
applyTheme();
bindEvents();
renderHome();

const initialDate = new URLSearchParams(location.search).get('date');
if (initialDate) openDetail(initialDate, false);
