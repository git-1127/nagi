'use strict';

/* ---------- 空と海 ----------
   色は sky.js の skyAt() が、その時刻の色を返す（7つの目印の色を混ぜたもの）。 */

const HORIZON = 0.65; // 水平線の高さ（画面の上から 65%）

function stops(list) {
  return list.map(([o, c, a = 1]) =>
    `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');
}

// 太陽のある方向（右寄り）の水平線のあたりの色づき。v18 の 1600×900 の座標で書き、画面の大きさに合わせて縮める
function glow(id, p, r, shape, opacity, sx, sy) {
  const t = `scale(${sx} ${sy}) translate(1050 585) scale(${shape}) translate(-1050 -585)`;
  return `<radialGradient id="${id}" cx="1050" cy="585" r="${r}" gradientUnits="userSpaceOnUse" gradientTransform="${t}">
      <stop offset="0" stop-color="${p.glow}" stop-opacity="${opacity.toFixed(3)}"/>
      <stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
    </radialGradient>`;
}

/* 文字や図形の位置と大きさを、アプリが実際に描ける高さに合わせる。
   iPad mini でホーム画面から開くと、画面は 744 なのに描けるのは 712 で、下の 32 は描けない（確認用ページで確かめた）。
   その分を --hidden-b に入れて、設定のアイコンと日付・時刻の行を下げる */
function setLayoutSize(H) {
  const root = document.documentElement.style;
  root.setProperty('--app-h', `${H}px`);
  const hidden = navigator.standalone ? Math.max(0, window.outerHeight - H) : 0;
  root.setProperty('--hidden-b', `${hidden}px`);
}

/* 画面の大きさに合わせて、背景の SVG を作る。動きはなし。 */
function drawBackground(p) {
  // 背景を置く場所の、実際の大きさで描く。iPad でホーム画面から開くと、window.innerHeight は
  // 実際に描ける高さより大きく伝えられ、それで描くと縮んで左右と上に余白が出るため
  const box = document.getElementById('bg');
  const W = box.clientWidth || window.innerWidth;
  const H = box.clientHeight || window.innerHeight;
  setLayoutSize(H);
  const hy = Math.round(H * HORIZON);
  const seaH = H - hy;
  const sx = W / 1600;
  const sy = H / 900;
  const [r, g, b] = p.shimmer;
  const haze = p.sky[2];
  const sky = [[0, p.sky[0]], [0.6, p.sky[1]], [0.9, p.sky[2], 0.9], [1, p.sky[2]]];
  const sea = [[0, p.sea[0]], [0.05, p.sea[1]], [0.35, p.sea[2]], [1, p.sea[3]]];
  const hasGlow = p.glowOpacity > 0.001;
  // 星：夜だけ。v18 と同じ位置に、濃さを夜の度合いに合わせて
  const stars = p.stars > 0.001
    ? STARS.map(([x, y, rad, o]) =>
      `<circle cx="${(x * sx).toFixed(1)}" cy="${(y * sy).toFixed(1)}" r="${rad}" fill="#fff" opacity="${(o * p.stars).toFixed(3)}"/>`).join('')
    : '';

  // ページの下地の色を、海の一番手前（一番濃い）色にそろえる。iPad でホーム画面から開くと、
  // 下の端に iPad がアプリに描かせない帯が出ることがあり、そこにはこの色が出るため、海に溶け込ませる
  document.documentElement.style.backgroundColor = p.sea[3];
  document.body.style.backgroundColor = p.sea[3];

  document.getElementById('bg').innerHTML = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops(sky)}</linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">${stops(sea)}</linearGradient>
    <filter id="shn" x="0" y="${hy}" width="${W}" height="${seaH}" filterUnits="userSpaceOnUse">
      <feTurbulence type="fractalNoise" baseFrequency="${(0.0011 / sx).toFixed(5)} ${(0.016 / sy).toFixed(5)}" numOctaves="3" seed="21"/>
      <feColorMatrix type="matrix" values="0 0 0 0 ${r.toFixed(3)}  0 0 0 0 ${g.toFixed(3)}  0 0 0 0 ${b.toFixed(3)}  0 0 0 2.6 -1.25"/>
      <feGaussianBlur stdDeviation="${(14 * sx).toFixed(2)} ${(2 * sy).toFixed(2)}"/>
    </filter>
    <linearGradient id="shg" x1="0" y1="${hy}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity="0.3"/>
      <stop offset="0.12" stop-color="#fff" stop-opacity="1"/>
      <stop offset="0.55" stop-color="#fff" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.3"/>
    </linearGradient>
    <mask id="shm"><rect y="${hy}" width="${W}" height="${seaH}" fill="url(#shg)"/></mask>
    ${hasGlow ? glow('gw', p, 900, '1 0.45', p.glowOpacity, sx, sy) + glow('gs', p, 700, '0.5 0.5', p.glowOpacity * 0.8, sx, sy) : ''}
    <linearGradient id="hz" x1="0" y1="${hy - 40 * sy}" x2="0" y2="${hy + 30 * sy}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${haze}" stop-opacity="0"/>
      <stop offset="0.57" stop-color="${haze}" stop-opacity="0.4"/>
      <stop offset="1" stop-color="${haze}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${hy}" fill="url(#sky)"/>
  ${hasGlow ? `<rect width="${W}" height="${hy}" fill="url(#gw)"/>` : ''}
  ${stars}
  <rect y="${hy}" width="${W}" height="${seaH}" fill="url(#sea)"/>
  <g mask="url(#shm)" opacity="${p.shimmerOpacity.toFixed(3)}"><rect y="${hy}" width="${W}" height="${seaH}" filter="url(#shn)"/></g>
  ${hasGlow ? `<rect y="${hy}" width="${W}" height="${seaH}" fill="url(#gs)"/>` : ''}
  <rect y="${hy - 40 * sy}" width="${W}" height="${70 * sy}" fill="url(#hz)"/>
</svg>`;
}

/* 操作ボタンの記号（20×20 の中に描く） */
const ICON_PLAY = 'M5 3 L17 10 L5 17 Z';
const ICON_PAUSE = 'M4 3.5 h4 v13 h-4 Z M12 3.5 h4 v13 h-4 Z';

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
  // 開始（三角）と一時停止（縦の2本線）を、同じボタンで切り替える
  document.getElementById('ico-toggle').setAttribute('d', state.running ? ICON_PAUSE : ICON_PLAY);
  document.getElementById('label-toggle').textContent = state.running ? '一時停止' : '開始';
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
/* 確かめるための仕組み（要件定義書 F7、v1.8）：アドレスに ?t=05:30 のように付けると、
   その時刻の空と海で表示する（色は止まったまま。時計とタイマーは実際の時刻） */
function testSkyTime() {
  const m = /^(\d{1,2}):(\d{2})$/.exec(new URLSearchParams(location.search).get('t') || '');
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  const d = new Date();
  d.setHours(+m[1], +m[2], 0, 0);
  return d;
}
const SKY_TEST = testSkyTime();

let skyMinute = -1;
function drawSky(force = false) {
  const m = SKY_TEST ? 0 : Math.floor(Date.now() / 60000);
  if (!force && m === skyMinute) return; // 色は1分ごとに変える
  skyMinute = m;
  drawBackground(skyAt(SKY_TEST || new Date()));
}

function tick() {
  update();
  draw();
  drawSky();
  // 次の秒の変わり目に合わせて呼ぶ
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}

// 背景を置く場所の大きさが変わったら描き直す（画面の回転や、iPad で描ける範囲が後から決まるときも）
let resizeTimer;
function redrawSoon() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => drawSky(true), 150);
}
window.addEventListener('resize', redrawSoon);
if ('ResizeObserver' in window) new ResizeObserver(redrawSoon).observe(document.getElementById('bg'));

// 画面に戻ってきたら、すぐに表示を追いつかせる
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { update(); draw(); drawSky(); }
});

document.getElementById('btn-toggle').addEventListener('click', onToggle);
document.getElementById('btn-next').addEventListener('click', onNext);

/* ---------- 画面を消さない（要件定義書 F9・N4） ----------
   Screen Wake Lock で画面が暗くならないようにする。画面から離れると外れるので、戻ったらかけ直す。
   使えない端末では、開いたときに案内を数秒出す。 */
const NOTE_MS = 8000;
let wakeLock = null;
let noteTimer;

function showWakeNote() {
  const note = document.getElementById('wake-note');
  note.hidden = false;
  note.classList.remove('fade');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    note.classList.add('fade');
    noteTimer = setTimeout(() => { note.hidden = true; }, 600);
  }, NOTE_MS);
}

let wakeAsking = false;
async function keepAwake() {
  if (document.hidden || wakeLock || wakeAsking) return;
  if (!('wakeLock' in navigator)) { showWakeNote(); return; }
  wakeAsking = true;
  // 返事がなかなか来ないときも、案内を出す（かけられたら消す）
  const slow = setTimeout(() => { if (!wakeLock) showWakeNote(); }, 3000);
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
    document.getElementById('wake-note').hidden = true;
  } catch (e) {
    // 端末によっては、画面をタップした後でないとかけられない。タップでもう一度試す
    showWakeNote();
  } finally {
    clearTimeout(slow);
    wakeAsking = false;
  }
}

document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('click', keepAwake);

/* ---------- オフライン（要件定義書 N6） ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

resetTimer();
face.dataset.mode = settings.mode; // 前回のモードで開く（初めては時計モード）
tick();
keepAwake();
