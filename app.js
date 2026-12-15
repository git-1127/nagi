'use strict';

/* ---------- 空と海の色（画面イメージ v18 の「昼」） ----------
   段階4で、7つの目印の色を時刻に合わせて混ぜるようにする。 */
const DAY = {
  // 空：上 → 真ん中 → 水平線。[位置, 色, 不透明度]
  sky: [[0, '#086a9a', 1], [0.6, '#0393bc', 1], [0.9, '#a9d7e0', 0.9], [1, '#a9d7e0', 1]],
  // 海：水平線 → 手前
  sea: [[0, '#3a96c0'], [0.05, '#0f78b0'], [0.35, '#0966a3'], [1, '#05498a']],
  // 光のむらの色（0〜1 の RGB）と濃さ
  shimmer: [0.659, 0.847, 0.918],
  shimmerOpacity: 0.30,
  // 水平線のかすみ
  haze: '#a9d7e0',
  hazeOpacity: 0.4,
};

const HORIZON = 0.65; // 水平線の高さ（画面の上から 65%）

function stops(list) {
  return list.map(([o, c, a = 1]) =>
    `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');
}

/* 画面の大きさに合わせて、背景の SVG を作る。動きはなし。 */
function drawBackground(p) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const hy = Math.round(H * HORIZON);
  const seaH = H - hy;
  const sx = W / 1600;
  const sy = H / 900;
  const [r, g, b] = p.shimmer;

  document.getElementById('bg').innerHTML = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops(p.sky)}</linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">${stops(p.sea)}</linearGradient>
    <filter id="shn" x="0" y="${hy}" width="${W}" height="${seaH}" filterUnits="userSpaceOnUse">
      <feTurbulence type="fractalNoise" baseFrequency="${(0.0011 / sx).toFixed(5)} ${(0.016 / sy).toFixed(5)}" numOctaves="3" seed="21"/>
      <feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 2.6 -1.25"/>
      <feGaussianBlur stdDeviation="${(14 * sx).toFixed(2)} ${(2 * sy).toFixed(2)}"/>
    </filter>
    <linearGradient id="shg" x1="0" y1="${hy}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity="0.3"/>
      <stop offset="0.12" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.55" stop-color="#fff" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.3"/>
    </linearGradient>
    <mask id="shm"><rect y="${hy}" width="${W}" height="${seaH}" fill="url(#shg)"/></mask>
    <linearGradient id="hz" x1="0" y1="${hy - 40 * sy}" x2="0" y2="${hy + 30 * sy}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${p.haze}" stop-opacity="0"/>
      <stop offset="0.57" stop-color="${p.haze}" stop-opacity="${p.hazeOpacity}"/>
      <stop offset="1" stop-color="${p.haze}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${hy}" fill="url(#sky)"/>
  <rect y="${hy}" width="${W}" height="${seaH}" fill="url(#sea)"/>
  <g mask="url(#shm)" opacity="${p.shimmerOpacity}"><rect y="${hy}" width="${W}" height="${seaH}" filter="url(#shn)"/></g>
  <rect y="${hy - 40 * sy}" width="${W}" height="${70 * sy}" fill="url(#hz)"/>
</svg>`;
}

/* ---------- 日付と現在時刻 ---------- */
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const pad = (n) => String(n).padStart(2, '0');

function drawClock() {
  const d = new Date();
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  // ① 時計モード：時刻を大きく（秒あり）、下に日付と曜日
  document.getElementById('big-hm').textContent = hm;
  document.getElementById('big-s').textContent = pad(d.getSeconds());
  const ymd = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  document.querySelectorAll('.ymd').forEach((e) => { e.textContent = ymd; });
  document.querySelectorAll('.wd').forEach((e) => { e.textContent = WEEK[d.getDay()]; });
  // ② タイマーモード：画面の下に、日付・曜日（同じ .ymd・.wd に入る）の後に時刻（時・分だけ）
  document.getElementById('small-hm').textContent = hm;
}

/* ---------- タイマー ----------
   集中 → 休憩 を「回数」くり返し、最後の集中のあとは長い休憩。そのあとまた1回目から。
   残り時間は「終わる時刻」から毎回計算するので、開きっぱなしでもずれない（N5）。 */

// 設定の標準の値（F2・F5）
const DEFAULTS = {
  focusMin: 25,       // 集中
  breakMin: 5,        // 休憩
  longBreakMin: 15,   // 長い休憩
  rounds: 4,          // 長い休憩までの集中の回数
  autoNext: false,    // false：時間が来たら止まって、開始を待つ（標準、要件定義書 v1.1） ／ true：自動で次へ進む
  mode: 'clock',      // 'clock'：① 時計モード（初めて開いたとき） ／ 'timer'：② タイマーモード（F11、F13）
};
// 設定できる範囲
const LIMITS = {
  focusMin: [1, 90],
  breakMin: [1, 30],
  longBreakMin: [1, 60],
  rounds: [1, 8],
};

/* 設定は端末の中（localStorage）に保存する（F10、N7） */
const STORE_KEY = 'nagi.settings.v1'; // モード・時間・切り替わり

function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    for (const k of Object.keys(LIMITS)) {
      const v = Number(saved[k]);
      if (Number.isInteger(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1]) s[k] = v;
    }
    if (typeof saved.autoNext === 'boolean') s.autoNext = saved.autoNext;
    if (saved.mode === 'clock' || saved.mode === 'timer') s.mode = saved.mode;
  } catch (e) { /* 読めないときは標準の値を使う */ }
  return s;
}

function saveSettings() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { /* 保存できない環境では何もしない */ }
}

const settings = loadSettings();

const state = {
  round: 1,           // 何回目の集中か（1〜rounds）
  phase: 'focus',     // 'focus'：集中、'break'：休憩、'long'：長い休憩
  running: false,
  endAt: 0,           // 動いているとき：終わる時刻（ミリ秒）
  remainMs: 0,        // 止まっているとき：残りのミリ秒
  totalMin: 0,        // 今の1回の分数。途中で設定を変えても、今の1回は変えない
};

function phaseMin(phase = state.phase) {
  if (phase === 'focus') return settings.focusMin;
  if (phase === 'break') return settings.breakMin;
  return settings.longBreakMin;
}

function remainMs(now = Date.now()) {
  return state.running ? Math.max(0, state.endAt - now) : state.remainMs;
}

/* 次の1回へ進める（集中 → 休憩、休憩 → 次の集中）。時間は満タンにする。 */
function goNextPhase() {
  if (state.phase === 'focus') {
    state.phase = state.round >= settings.rounds ? 'long' : 'break';
  } else {
    state.round = state.phase === 'long' ? 1 : state.round + 1;
    state.phase = 'focus';
  }
  state.totalMin = phaseMin();
  state.remainMs = state.totalMin * 60000;
}

function start() {
  if (state.running) return;
  state.running = true;
  state.endAt = Date.now() + state.remainMs;
}

function pause() {
  if (!state.running) return;
  state.remainMs = remainMs();
  state.running = false;
}

/* 時間が来たかを調べて、次へ進める。
   画面が隠れていて何回分も過ぎていたときも、終わる時刻を順につないで追いつく。 */
function update(now = Date.now()) {
  while (state.running && now >= state.endAt) {
    const endedAt = state.endAt;
    goNextPhase();
    if (settings.autoNext) {
      state.endAt = endedAt + state.remainMs; // 前の1回が終わった時刻から数える
    } else {
      state.running = false;                  // 止まって、開始を待つ
    }
  }
}

/* 開始／一時停止（同じボタンで切り替える） */
function onToggle() {
  update();
  if (state.running) pause(); else start();
  draw();
}

/* 次へ：今の1回を飛ばす。動いていれば、次の1回もそのまま動かす。 */
function onNext() {
  update();
  const wasRunning = state.running;
  state.running = false;
  goNextPhase();
  if (wasRunning) start();
  draw();
}

/* ---------- タイマーの表示 ---------- */
const BARS = 25; // バーの本数は、設定時間によらずいつも25本（要件定義書 v1.3）

function drawTimer() {
  const ms = remainMs();
  const sec = Math.ceil(ms / 1000);
  // 1本＝その1回の時間÷25。残っている本数（濃い白）を数える
  const left = Math.ceil((ms * BARS) / (state.totalMin * 60000) - 1e-9);

  // 終わった分は右から薄くする
  const bar = document.getElementById('bar');
  if (bar.children.length !== BARS) {
    bar.innerHTML = '<div class="tick"></div>'.repeat(BARS);
  }
  [...bar.children].forEach((t, i) => t.classList.toggle('done', i >= left));

  document.getElementById('remain-m').textContent = pad(Math.floor(sec / 60));
  document.getElementById('remain-s').textContent = pad(sec % 60);
  document.getElementById('phase').textContent = state.phase === 'focus' ? 'FOCUS' : 'BREAK';
  document.getElementById('btn-toggle').textContent = state.running ? '❚❚ 一時停止' : '▶︎ 開始';
}

function draw() {
  drawClock();
  drawTimer();
}

/* ---------- 設定の画面 ---------- */
const panel = document.getElementById('settings');

function drawSettings() {
  panel.querySelectorAll('.row[data-key]').forEach((row) => {
    const k = row.dataset.key;
    row.querySelector('.num').textContent = settings[k];
    const [lo, hi] = LIMITS[k];
    row.querySelector('[data-d="-1"]').disabled = settings[k] <= lo;
    row.querySelector('[data-d="1"]').disabled = settings[k] >= hi;
  });
  panel.querySelectorAll('.seg button').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.value === String(settings[b.dataset.key])));
  });
}

/* 設定を変えたときのタイマーへの反映。
   今の1回がまだ始まっていない（止まっていて、時間が満タン）なら、新しい分数にする。
   途中のときは今の1回はそのままにして、次の1回から新しい分数にする。 */
function applySettings() {
  const fresh = !state.running && state.remainMs === state.totalMin * 60000;
  if (fresh) {
    state.totalMin = phaseMin();
    state.remainMs = state.totalMin * 60000;
  }
  saveSettings();
  drawSettings();
  draw();
}

function changeSetting(fn) {
  fn();
  applySettings();
}

panel.querySelectorAll('.row[data-key]').forEach((row) => {
  const k = row.dataset.key;
  row.querySelectorAll('.step').forEach((btn) => {
    btn.addEventListener('click', () => changeSetting(() => {
      const [lo, hi] = LIMITS[k];
      settings[k] = Math.min(hi, Math.max(lo, settings[k] + Number(btn.dataset.d)));
    }));
  });
});
panel.querySelectorAll('.seg button').forEach((b) => {
  b.addEventListener('click', () => {
    const k = b.dataset.key;
    if (k === 'mode') { setMode(b.dataset.value); return; }
    changeSetting(() => { settings[k] = b.dataset.value === 'true'; });
  });
});
// 標準に戻す：時間と切り替わりを標準の値にする（モードはそのまま）
document.getElementById('btn-reset').addEventListener('click', () => changeSetting(() => {
  Object.assign(settings, DEFAULTS, { mode: settings.mode });
}));
document.getElementById('btn-settings').addEventListener('click', () => {
  hideControls();
  drawSettings();
  panel.hidden = false;
  document.body.classList.add('in-settings');
});
document.getElementById('btn-close').addEventListener('click', () => {
  panel.hidden = true;
  document.body.classList.remove('in-settings');
});

/* ---------- モード（F11〜F13） ---------- */
const face = document.getElementById('face');

/* タイマーを最初の状態（1回目の集中の始め）に戻す */
function resetTimer() {
  state.round = 1;
  state.phase = 'focus';
  state.running = false;
  state.totalMin = phaseMin();
  state.remainMs = state.totalMin * 60000;
}

function setMode(mode) {
  if (mode === settings.mode) return;
  settings.mode = mode;
  // 時計モードに切り替えたら、タイマーは止めて最初に戻す（F12）
  if (mode === 'clock') resetTimer();
  hideControls();
  saveSettings();
  drawSettings();
  face.dataset.mode = mode;
  draw();
}

/* ---------- 操作ボタン（F14）：タイマーモードで画面をタップしたときだけ数秒出す ---------- */
const controls = document.getElementById('controls');
const SHOW_MS = 1000; // 最後に触ってから1秒で消える（要件定義書 v1.5）
let hideTimer;

function showControls() {
  controls.classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideControls, SHOW_MS);
}
function hideControls() {
  controls.classList.remove('show');
  clearTimeout(hideTimer);
}

face.addEventListener('click', (e) => {
  if (settings.mode !== 'timer') return;
  if (e.target.closest('#btn-settings')) return;
  showControls(); // ボタンを押したときも、出ている時間をのばす
});

/* ---------- 起動 ---------- */
function tick() {
  update();
  draw();
  // 次の秒の変わり目に合わせて呼ぶ
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => drawBackground(DAY), 150);
});

// 画面に戻ってきたら、すぐに表示を追いつかせる
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { update(); draw(); }
});

document.getElementById('btn-toggle').addEventListener('click', onToggle);
document.getElementById('btn-next').addEventListener('click', onNext);

resetTimer();
face.dataset.mode = settings.mode; // 前回のモードで開く（初めては時計モード）
drawBackground(DAY);
tick();
