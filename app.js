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
   集中 → 休憩 → 集中 → 休憩 …をくり返す。長い休憩はない（要件定義書 v1.10、F1）。
   時間が来たら 00:00 で止まり、開始（または次へ）を押すと次が始まる（F5）。
   残り時間は「終わる時刻」から毎回計算するので、開きっぱなしでもずれない（N5）。 */

// 設定の標準の値（F2）
const DEFAULTS = {
  focusMin: 25,       // 集中
  breakMin: 5,        // 休憩
  mode: 'clock',      // 'clock'：① 時計モード（初めて開いたとき） ／ 'timer'：② タイマーモード（F11、F13）
  bgm: 'off',         // BGM：'off'（初めて開いたとき） ／ 'on'（F16、要件定義書 v1.15）
  bgmVol: 'm',        // BGM の音量：'s' 小 ／ 'm' 中 ／ 'l' 大
  bgmGenre: 'house',  // BGM の曲調：'house' ディープハウス ／ 'lofi' ローファイ ／ 'chill' チルウェイヴ ／ 'jazz' ジャズ（要件定義書 v1.17）
  bgmMood: 'bright',  // BGM の雰囲気：'bright' 明るい ／ 'calm' 落ち着いた ／ 'quiet' 静か
};
// BGM の選べる値と、音量の大きさ
const BGM_CHOICES = {
  bgm: ['off', 'on'],
  bgmVol: ['s', 'm', 'l'],
  bgmGenre: ['house', 'lofi', 'chill', 'jazz'],
  bgmMood: ['bright', 'calm', 'quiet'],
};
const BGM_LEVEL = { s: 0.45, m: 0.7, l: 1.0 }; // 音が割れないよう全体を小さくした分、少し大きめに（v1.17）
// 選べる分数（F2、要件定義書 v1.10）
const CHOICES = {
  focusMin: [10, 25, 30, 60],
  breakMin: [3, 5, 10],
};

/* 設定は端末の中（localStorage）に保存する（F10、N7） */
const STORE_KEY = 'nagi.settings.v1'; // モード・時間・BGM

function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    // 選べる分数のどれかのときだけ使う（前の版の 1分きざみの値などは、標準に戻す）
    for (const k of Object.keys(CHOICES)) {
      const v = Number(saved[k]);
      if (CHOICES[k].includes(v)) s[k] = v;
    }
    if (saved.mode === 'clock' || saved.mode === 'timer') s.mode = saved.mode;
    for (const k of Object.keys(BGM_CHOICES)) {
      if (BGM_CHOICES[k].includes(saved[k])) s[k] = saved[k];
    }
  } catch (e) { /* 読めないときは標準の値を使う */ }
  return s;
}

function saveSettings() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { /* 保存できない環境では何もしない */ }
}

const settings = loadSettings();

const state = {
  phase: 'focus',     // 'focus'：集中、'break'：休憩
  running: false,
  ended: false,       // 時間が来て 00:00 で止まっているとき true（F5）
  endAt: 0,           // 動いているとき：終わる時刻（ミリ秒）
  remainMs: 0,        // 止まっているとき：残りのミリ秒
  totalMin: 0,        // 今の1回の分数。途中で設定を変えても、今の1回は変えない
};

function phaseMin(phase = state.phase) {
  return phase === 'focus' ? settings.focusMin : settings.breakMin;
}

function remainMs(now = Date.now()) {
  return state.running ? Math.max(0, state.endAt - now) : state.remainMs;
}

/* 次の1回へ進める（集中 → 休憩、休憩 → 集中）。時間は満タンにする。 */
function goNextPhase() {
  state.phase = state.phase === 'focus' ? 'break' : 'focus';
  state.ended = false;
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

/* 時間が来たかを調べる。来ていたら 00:00 で止める（自動では次へ進まない。F5） */
function update(now = Date.now()) {
  if (state.running && now >= state.endAt) {
    state.running = false;
    state.remainMs = 0;
    state.ended = true;
  }
}

/* 開始／一時停止（同じボタンで切り替える）。
   00:00 で止まっているときに押すと、次の1回が満タンから始まる */
function onToggle() {
  update();
  if (state.ended) { goNextPhase(); start(); }
  else if (state.running) pause();
  else start();
  draw();
}

/* 次へ：今の1回を飛ばす。動いていれば、次の1回もそのまま動かす。
   00:00 で止まっているときに押すと、開始と同じく次の1回が始まる */
function onNext() {
  update();
  const startNext = state.running || state.ended;
  state.running = false;
  goNextPhase();
  if (startNext) start();
  draw();
}

/* 時間が来たときのメッセージ（F15、3.5） */
const DONE_MSG = {
  focus: 'おつかれさまでした。休憩しましょう', // 集中が終わったとき
  break: '休憩おわり。集中を始めましょう',     // 休憩が終わったとき
};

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
  // 00:00 で止まっている間だけ、メッセージを出す
  const msg = document.getElementById('done-msg');
  msg.hidden = !state.ended;
  if (state.ended) msg.textContent = DONE_MSG[state.phase];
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
  panel.querySelectorAll('.seg button').forEach((b) => {
    const v = b.dataset.key === 'fullscreen' ? (isFullscreen() ? 'on' : 'off') : String(settings[b.dataset.key]);
    b.setAttribute('aria-checked', String(b.dataset.value === v));
  });
}

/* ---------- アプリのバージョン（要件定義書 v1.21・v1.23） ----------
   設定の画面のいちばん下に「ver. 1.23」の形で出す。番号は要件定義書の版の番号にそろえる。
   sw.js の CACHE（'nagi-1.23' など）も同じ番号にして、新しい版が端末に届くようにする */
const APP_VERSION = '1.23';
document.getElementById('app-version').textContent = 'ver. ' + APP_VERSION;

/* ---------- 全画面（F17、要件定義書 v1.19） ----------
   ブラウザのタブやアドレスバーを隠して、画面いっぱいに出す。保存はしない（開き直すと、ブラウザの決まりで元に戻る）。
   Mac の Chrome など、全画面が使えるブラウザのときだけ、設定に行を出す。
   ホーム画面から開いたとき（iPhone・iPad）は、すでにブラウザの枠がないので出さない */
const standalone = window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const canFullscreen = !standalone && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
document.getElementById('row-fullscreen').hidden = !canFullscreen;

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function setFullscreen(on) {
  if (on === isFullscreen()) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    const p = on ? req.call(el) : exit.call(document);
    if (p && p.catch) p.catch(() => drawSettings()); // 断られたら、表示を今の状態に戻す
  } catch (e) {
    drawSettings();
  }
}
/* 全画面の間は、マウスのカーソルを隠す。動かすと出して、3秒動かさないとまた隠す（要件定義書 v1.20） */
const CURSOR_MS = 3000;
let cursorTimer;
function hideCursorSoon() {
  clearTimeout(cursorTimer);
  document.documentElement.classList.remove('no-cursor');
  if (isFullscreen()) cursorTimer = setTimeout(() => document.documentElement.classList.add('no-cursor'), CURSOR_MS);
}
// Chrome は、時計を書き換えるたびに、マウスを動かしていなくても mousemove を出すことがある。
// そのため、カーソルの位置が実際に変わったときだけ「動いた」とみなす
let lastMouse = null;
document.addEventListener('mousemove', (e) => {
  const moved = !lastMouse || Math.abs(e.screenX - lastMouse.x) + Math.abs(e.screenY - lastMouse.y) >= 3;
  lastMouse = { x: e.screenX, y: e.screenY };
  if (moved && isFullscreen()) hideCursorSoon();
});

// 全画面が変わったとき（Esc キーで戻したときも）、設定の表示とカーソルを合わせる
function onFullscreenChange() {
  drawSettings();
  clearTimeout(cursorTimer);
  document.documentElement.classList.toggle('no-cursor', isFullscreen());
}
document.addEventListener('fullscreenchange', onFullscreenChange);
document.addEventListener('webkitfullscreenchange', onFullscreenChange);

/* 設定を変えたときのタイマーへの反映。
   今の1回がまだ始まっていない（止まっていて、時間が満タン）なら、新しい分数にする。
   途中のときは今の1回はそのままにして、次の1回から新しい分数にする。 */
function applySettings() {
  const fresh = !state.running && !state.ended && state.remainMs === state.totalMin * 60000;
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

// ボタンから選ぶ：モード、集中と休憩の分数（要件定義書 v1.10）
panel.querySelectorAll('.seg button').forEach((b) => {
  b.addEventListener('click', () => {
    const k = b.dataset.key;
    if (k === 'mode') { setMode(b.dataset.value); return; }
    if (k === 'fullscreen') { setFullscreen(b.dataset.value === 'on'); return; }
    if (k in BGM_CHOICES) {
      changeSetting(() => { settings[k] = b.dataset.value; });
      applyBgm(); // ボタンを押したときなので、すぐ流し始められる
      return;
    }
    changeSetting(() => { settings[k] = Number(b.dataset.value); });
  });
});
// 標準に戻す：時間を標準の値にする（モードと BGM はそのまま）
document.getElementById('btn-reset').addEventListener('click', () => changeSetting(() => {
  Object.assign(settings, DEFAULTS, {
    mode: settings.mode, bgm: settings.bgm, bgmVol: settings.bgmVol, bgmGenre: settings.bgmGenre, bgmMood: settings.bgmMood,
  });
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

/* タイマーを最初の状態（集中の始め）に戻す */
function resetTimer() {
  state.phase = 'focus';
  state.running = false;
  state.ended = false;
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
const NOTE_TAP = '画面をタップすると、画面が消えなくなります';
const NOTE_LOCK = '自動ロックを「なし」にしてください';
let wakeLock = null;
let noteTimer;

/* 案内を出す。tap が true のときはタップを促す案内で、タップするまで出したまま。
   false のときは自動ロックの案内で、8秒で消す（要件定義書 v1.10、N4） */
function showWakeNote(tap) {
  const note = document.getElementById('wake-note');
  note.textContent = tap ? NOTE_TAP : NOTE_LOCK;
  note.hidden = false;
  note.classList.remove('fade');
  clearTimeout(noteTimer);
  if (tap) return;
  noteTimer = setTimeout(() => {
    note.classList.add('fade');
    noteTimer = setTimeout(() => { note.hidden = true; }, 600);
  }, NOTE_MS);
}

function hideWakeNote() {
  clearTimeout(noteTimer);
  document.getElementById('wake-note').hidden = true;
}

let wakeAsking = false;
/* byTap：画面をタップしたときに呼ばれたら true */
async function keepAwake(byTap = false) {
  if (document.hidden || wakeLock || wakeAsking) return;
  if (!('wakeLock' in navigator)) { showWakeNote(false); return; }
  wakeAsking = true;
  // 返事がなかなか来ないときも、案内を出す（かけられたら消す）
  const slow = setTimeout(() => { if (!wakeLock) showWakeNote(!byTap); }, 3000);
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
    hideWakeNote();
  } catch (e) {
    // iPad などでは、開いた直後は断られ、画面をタップした後なら受け付けられる。
    // 開いた直後に断られたらタップを促し、タップしても断られたら自動ロックの案内にする
    showWakeNote(!byTap);
  } finally {
    clearTimeout(slow);
    wakeAsking = false;
  }
}

document.addEventListener('visibilitychange', () => keepAwake(false));
document.addEventListener('click', () => keepAwake(true));

/* ---------- BGM（F16、要件定義書 v1.16） ----------
   オンの間は、モードやタイマーの状態に関係なく、ずっと流す。曲調と雰囲気を変えたら、曲を入れ替える。
   iPhone・iPad では、画面をタップしたときでないと音を鳴らせないので、タップのたびに確かめる */
function applyBgm() {
  if (typeof NagiBGM === 'undefined') return;
  NagiBGM.setVolume(BGM_LEVEL[settings.bgmVol]);
  NagiBGM.setStyle(`${settings.bgmGenre}_${settings.bgmMood}`).catch(() => {});
  if (settings.bgm === 'on') {
    if (!NagiBGM.playing) NagiBGM.start().catch(() => { /* 鳴らせないときは、次のタップで試す */ });
    else NagiBGM.wake();
  } else if (NagiBGM.playing) {
    NagiBGM.stop();
  }
}
document.addEventListener('click', applyBgm);
// 画面に戻ったとき（Mac のブラウザなど、タップなしで動かし直せる場合）
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && settings.bgm === 'on' && typeof NagiBGM !== 'undefined') NagiBGM.wake();
});

/* ---------- オフライン（要件定義書 N6） ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

resetTimer();
face.dataset.mode = settings.mode; // 前回のモードで開く（初めては時計モード）
tick();
keepAwake();
