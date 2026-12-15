/* ---------- BGM（要件定義書 v1.15、3.10・F16・N9） ----------
   ディープハウス風の、ゆったりした音楽を、ブラウザの中で作って鳴らす。
   録音した音や、ほかの人の曲は使わない（権利の心配がなく、オフラインでも鳴る）。
   部品：4つ打ちのキック、ハイハット、シェーカー、手拍子、ベース、やわらかい和音（パッド）、
   エレクトリックピアノ風の和音、短い和音（スタブ）、アルペジオ、波のような空気感。
   和音の進み方を 8 小節ごとに選び直し、32 小節ごとに「静かな部分」を入れて、くり返しに聞こえにくくする。

   種類（STYLES）：曲調（house ディープハウス／lofi ローファイ・ヒップホップ／chill チルウェイヴ／jazz ジャズ）
   × 雰囲気3つ（bright 明るい／calm 落ち着いた／quiet 静か）。名前は「曲調_雰囲気」。
   雰囲気は、明るい → 落ち着いた → 静か の順に、テンポを下げ、リズムとベースを減らし、和音を暗く、音をこもらせる。

   軽くするしくみ（N9）：楽器の音は、鳴らし始める前に一度だけ作って（前もって録音のように書き出して）おき、
   鳴らすときはそれを再生するだけにする。毎回たくさんの音を合成しないので、iPhone・iPad でも重くなりにくい。 */

const NagiBGM = (() => {
  /* ---------- 和音（MIDI の番号）。root はベースの音、notes は和音の音 ---------- */
  const CH = {
    // A マイナーのまわり（明るめ）
    Am9:    { root: 33, notes: [55, 60, 64, 71] },
    Fmaj9:  { root: 29, notes: [57, 60, 64, 67] },
    Dm9:    { root: 26, notes: [53, 57, 60, 64] },
    Em7:    { root: 28, notes: [55, 59, 62, 67] },
    Cmaj9:  { root: 24, notes: [55, 59, 62, 64] },
    G6:     { root: 31, notes: [55, 59, 62, 64] },
    // D マイナーのまわり（落ち着いた、少し暗め）
    Bbmaj9: { root: 22, notes: [53, 57, 60, 62] },
    Gm9:    { root: 31, notes: [53, 57, 58, 62] },
    Am7:    { root: 33, notes: [55, 60, 64, 67] },
    Fmaj7:  { root: 29, notes: [57, 60, 64, 65] },
    Dm7:    { root: 26, notes: [53, 57, 60, 62] },
    // ジャズっぽい和音（ローファイ・ヒップホップ）
    G13:    { root: 31, notes: [53, 57, 59, 64] },
    // ジャズ（ドミナント）
    A7:     { root: 33, notes: [55, 59, 61, 64] },
    E7:     { root: 28, notes: [56, 59, 62, 66] },
    C9:     { root: 24, notes: [52, 58, 62, 67] },
  };

  /* ---------- 曲調 ----------
     bpm：速さ。progs：和音の進み方（1つの和音は 2 小節、4 つで 8 小節）。
     part(bar)：32 小節のまとまりの中で、どの楽器をどのくらい鳴らすか。 */
  const STYLES = {
    // 明るい（これまでの音）：テンポ 118、4つ打ち、手拍子、短い和音、8分のアルペジオ
    house_bright: {
      bpm: 118,
      progs: [
        ['Am9', 'Fmaj9', 'Dm9', 'Em7'],
        ['Dm9', 'Em7', 'Fmaj9', 'Am9'],
        ['Fmaj9', 'Em7', 'Dm9', 'Am9'],
        ['Am9', 'Dm9', 'Cmaj9', 'Fmaj9'],
        ['Fmaj9', 'G6', 'Em7', 'Am9'],
      ],
      bass: [
        [[2, 0, 1.5], [6, 0, 1.5], [10, 0, 1.5], [14, 0, 1.5]],
        [[2, 0, 1.5], [6, 12, 1], [8, 0, 1], [10, 0, 1.5], [14, 7, 1.5]],
        [[3, 0, 2], [7, 0, 1], [10, 0, 1.5], [13, 12, 1], [14, 0, 1.5]],
      ],
      stabs: [[3, 10], [2, 7, 11], [6, 14], [3, 6, 11]],
      padCut: 1.6, padRev: 0.6, atmos: 0.05, master: 1, warm: 9000,
      part(b) {
        if (b < 4) return { kick: 0, bass: 0, hatO: 0.05, hatC: 0, shaker: 0, clap: 0, stabs: 0, arp: 0, keys2: 0.7 }; // はじまり
        if (b >= 20 && b < 24) return { kick: 0, bass: 0, hatO: 0, hatC: 0, shaker: 0, clap: 0, stabs: 1, arp: 0, keys2: 0.7 }; // 静かな部分
        if (b >= 24 && b < 26) return { kick: 1, bass: 1, hatO: 0.05, hatC: 0, shaker: 0, clap: 0, stabs: 1, arp: 0, keys2: 0.7 };
        return { kick: 1, bass: 1, hatO: 0.09, hatC: 1, shaker: 1, clap: 1, stabs: b >= 8 ? 1 : 0, arp: b >= 8 ? 1 : 0, keys2: 0.7 };
      },
      arpEvery: 2, arpProb: 1, arpGain: 0.9,
    },
    // 少し落ち着いた：テンポ 108、D マイナーのまわり。手拍子と短い和音はなし。
    // キックとハイハットは控えめに、和音はこもらせて響きを長く。アルペジオは4分でまばらに
    house_calm: {
      bpm: 108,
      progs: [
        ['Dm9', 'Bbmaj9', 'Gm9', 'Am7'],
        ['Dm9', 'Gm9', 'Bbmaj9', 'Am7'],
        ['Fmaj7', 'Am7', 'Dm9', 'Dm9'],
        ['Gm9', 'Am7', 'Bbmaj9', 'Dm9'],
      ],
      bass: [
        [[2, 0, 2], [10, 0, 2]],
        [[2, 0, 2], [6, 0, 1.5], [10, 0, 2]],
        [[3, 0, 2], [10, 0, 2], [14, 7, 1.5]],
      ],
      stabs: [[]],
      padCut: 1.15, padRev: 0.8, atmos: 0.06, master: 1.07, warm: 6500,
      part(b) {
        if (b < 4) return { kick: 0, bass: 0, hatO: 0, hatC: 0, shaker: 0, clap: 0, stabs: 0, arp: 0, keys2: 0.6 };
        if (b >= 20 && b < 24) return { kick: 0, bass: 0, hatO: 0, hatC: 0, shaker: 0, clap: 0, stabs: 0, arp: 1, keys2: 0.6 };
        return { kick: 0.7, bass: 0.85, hatO: 0.05, hatC: 0, shaker: 0.6, clap: 0, stabs: 0, arp: b >= 8 ? 1 : 0, keys2: 0.6 };
      },
      arpEvery: 4, arpProb: 0.6, arpGain: 0.8,
    },
    // ディープハウス（静か）：テンポ 92。明るいと同じ A マイナーの和音。波の音と、やまびこのかかったアルペジオが主役。
    // 4つ打ちは、遠くで鳴るくらいにごく小さく。ベースと手拍子はなし
    house_quiet: {
      bpm: 92,
      progs: [
        ['Am9', 'Fmaj9', 'Dm9', 'Em7'],
        ['Dm9', 'Em7', 'Fmaj9', 'Am9'],
        ['Fmaj9', 'Em7', 'Dm9', 'Am9'],
      ],
      bass: [[]],
      stabs: [[]],
      padCut: 0.9, padRev: 0.9, atmos: 0.11, master: 1.28, warm: 5000,
      // ごく小さく、こもった4つ打ちを遠くで鳴らす。主役は波の音と、やまびこのかかったアルペジオ
      part(b) {
        const k = b >= 4 && !(b >= 20 && b < 24) ? 0.28 : 0;
        return { kick: k, bass: 0, hatO: 0, hatC: 0, shaker: 0, clap: 0, stabs: 0, arp: b >= 8 ? 1 : 0, keys2: 0.4 };
      },
      arpEvery: 2, arpProb: 0.5, arpGain: 0.75,
    },
    // ローファイ・ヒップホップ（明るい）：テンポ 84。跳ねるリズム（ブーンバップ）、ジャズっぽい和音のエレクトリックピアノ、
    // まるいベース、レコードの「プチプチ」というノイズ。高い音をおさえて、こもった音にする
    lofi_bright: {
      genre: 'lofi',
      bpm: 84,
      progs: [
        ['Dm9', 'G13', 'Cmaj9', 'Am9'],
        ['Fmaj9', 'Em7', 'Dm9', 'G13'],
        ['Cmaj9', 'Am9', 'Dm9', 'G13'],
      ],
      bass: [[]], stabs: [[]],
      kick: { f0: 120, f1: 56, dec: 0.55, click: 0.05, punch: 0.45 },
      bassSteps: 4,
      padCut: 0.9, padRev: 0.5, atmos: 0, master: 1.12, warm: 4200, crackle: 0.6,
      arpEvery: 4, arpProb: 0.35, arpGain: 0.8,
      drums: 1, ghost: 1, bassLv: 1, keysLv: 1,
    },
    // ローファイ・ヒップホップ（落ち着いた）：テンポ 76。D マイナーのまわりの和音。キックとスネアを控えめに、ベースは1小節に1つ
    lofi_calm: {
      genre: 'lofi',
      bpm: 76,
      progs: [
        ['Dm9', 'Gm9', 'Bbmaj9', 'Am7'],
        ['Gm9', 'Am7', 'Dm9', 'Dm9'],
        ['Bbmaj9', 'Am7', 'Gm9', 'Dm9'],
      ],
      bass: [[]], stabs: [[]],
      kick: { f0: 115, f1: 55, dec: 0.55, click: 0.03, punch: 0.4 },
      bassSteps: 4,
      padCut: 0.8, padRev: 0.6, atmos: 0, master: 1.25, warm: 3600, crackle: 0.5,
      arpEvery: 4, arpProb: 0.25, arpGain: 0.75,
      drums: 0.7, ghost: 0, bassLv: 0.8, keysLv: 0.8,
    },
    // ローファイ・ヒップホップ（静か）：テンポ 70。ジャズっぽい和音のエレクトリックピアノと、レコードのプチプチ。
    // 跳ねるリズムを、ごく小さく、こもらせて残す。ベースはなし
    lofi_quiet: {
      genre: 'lofi',
      bpm: 70,
      progs: [
        ['Dm9', 'G13', 'Cmaj9', 'Am9'],
        ['Fmaj9', 'Em7', 'Dm9', 'G13'],
      ],
      bass: [[]], stabs: [[]],
      kick: { f0: 110, f1: 52, dec: 0.5, click: 0.02, punch: 0.3 },
      bassSteps: 4,
      padCut: 0.75, padRev: 0.8, atmos: 0, master: 1.49, warm: 2600, crackle: 0.5,
      arpEvery: 4, arpProb: 0.2, arpGain: 0.7,
      drums: 0.35, ghost: 0, bassLv: 0, keysLv: 0.7, // ごく小さく、こもった跳ねるリズム。ベースはなし
    },
    // チルウェイヴ（明るい）：テンポ 100。80年代風のやわらかいシンセ。明るい和音を広げ、
    // 8分で刻むベースと、やまびこの付いた細かいシンセのフレーズ。スネアは響きを長く
    chill_bright: {
      genre: 'chill',
      bpm: 100,
      progs: [
        ['Cmaj9', 'G6', 'Am9', 'Fmaj9'],
        ['Fmaj9', 'G6', 'Em7', 'Am9'],
        ['Am9', 'Fmaj9', 'Cmaj9', 'G6'],
      ],
      bass: [[]], stabs: [[]],
      kick: { f0: 150, f1: 60, dec: 0.4, click: 0.08, punch: 0.3 },
      padCut: 2.2, padRev: 0.7, atmos: 0, master: 0.85, warm: 7000,
      arpEvery: 1, arpProb: 0.9, arpGain: 0.55, arpWave: 'square',
      drums: 1, bassLv: 1, bassEvery: 2,
    },
    // チルウェイヴ（落ち着いた）：テンポ 92。D マイナーのまわり。キックは1小節に1つ、ベースは4分で、フレーズは8分でまばらに
    chill_calm: {
      genre: 'chill',
      bpm: 92,
      progs: [
        ['Dm9', 'Bbmaj9', 'Fmaj7', 'Am7'],
        ['Bbmaj9', 'Am7', 'Gm9', 'Dm9'],
        ['Fmaj7', 'Gm9', 'Am7', 'Dm9'],
      ],
      bass: [[]], stabs: [[]],
      kick: { f0: 140, f1: 58, dec: 0.45, click: 0.05, punch: 0.3 },
      padCut: 1.5, padRev: 0.8, atmos: 0, master: 0.99, warm: 5500,
      arpEvery: 2, arpProb: 0.7, arpGain: 0.5, arpWave: 'square',
      drums: 0.7, halfKick: 1, bassLv: 0.8, bassEvery: 4,
    },
    // チルウェイヴ（静か）：テンポ 84。長調の明るい和音と、きらきらしたシンセ。8分で刻むベースをうすく残す。ドラムはなし
    chill_quiet: {
      genre: 'chill',
      bpm: 84,
      progs: [
        ['Cmaj9', 'G6', 'Am9', 'Fmaj9'],
        ['Fmaj9', 'G6', 'Cmaj9', 'Cmaj9'],
      ],
      bass: [[]], stabs: [[]],
      padCut: 1.6, padRev: 0.9, atmos: 0, master: 0.91, warm: 5500,
      arpEvery: 2, arpProb: 0.6, arpGain: 0.45, arpWave: 'square', // 長調の明るい和音と、きらきらしたシンセ
      drums: 0, bassLv: 0.5, bassEvery: 2, // うすく8分で刻むベースだけ残す
    },
    // ジャズ（明るい）：テンポ 120。ピアノトリオ風。歩くベース（ウォーキングベース）、ライドシンバルのスウィング、
    // エレクトリックピアノの和音（はずむように短く）、ビブラフォン風の旋律。1小節ごとに和音が変わる
    jazz_bright: {
      genre: 'jazz',
      bpm: 120,
      progs: [
        ['Dm9', 'G13', 'Cmaj9', 'Am9', 'Dm9', 'G13', 'Cmaj9', 'Cmaj9'],
        ['Cmaj9', 'Am9', 'Dm9', 'G13', 'Em7', 'A7', 'Dm9', 'G13'],
        ['Fmaj9', 'Em7', 'Am9', 'Dm9', 'G13', 'Cmaj9', 'E7', 'Am9'],
        ['Am9', 'E7', 'Am9', 'A7', 'Dm9', 'G13', 'Cmaj9', 'E7'],
      ],
      bass: [[]], stabs: [[]],
      padCut: 0.8, padRev: 0.5, atmos: 0, master: 1, warm: 6500,
      arpEvery: 2, arpProb: 0.45, arpGain: 0.8, arpWave: 'vibes',
      drums: 1, bassLv: 1, compLv: 1,
    },
    // ジャズ（落ち着いた）：テンポ 96。D マイナーのまわり。ベースは1小節に2つ（2拍子のように）、ライドは控えめ、旋律はまばら
    jazz_calm: {
      genre: 'jazz',
      bpm: 96,
      progs: [
        ['Gm9', 'A7', 'Dm9', 'Dm9', 'Bbmaj9', 'A7', 'Dm9', 'Dm9'],
        ['Dm9', 'Bbmaj9', 'Gm9', 'A7', 'Dm9', 'Gm9', 'Em7', 'A7'],
        ['Fmaj7', 'Dm7', 'Gm9', 'A7', 'Dm9', 'Bbmaj9', 'Gm9', 'A7'],
      ],
      bass: [[]], stabs: [[]],
      padCut: 0.8, padRev: 0.6, atmos: 0, master: 1.3, warm: 5500,
      arpEvery: 2, arpProb: 0.3, arpGain: 0.75, arpWave: 'vibes',
      drums: 0.6, bassLv: 0.85, bassFeel: 2, compLv: 0.85,
      compPats: [[0], [0, 6], [6], [0, 10], [2, 10]],
    },
    // ジャズ（静か）：テンポ 70。F の調の ii–V–I。ビブラフォンの旋律が主役で、ベースは1小節に1つ、やわらかく。ドラムはなし
    jazz_quiet: {
      genre: 'jazz',
      bpm: 70,
      progs: [
        ['Gm9', 'C9', 'Fmaj7', 'Fmaj7', 'Gm9', 'C9', 'Fmaj7', 'Dm7'],
        ['Bbmaj9', 'C9', 'Am7', 'Dm7', 'Gm9', 'C9', 'Fmaj7', 'Fmaj7'],
      ],
      bass: [[]], stabs: [[]],
      padCut: 0.7, padRev: 0.8, atmos: 0, master: 1.4, warm: 4500, jazzPad: 0.4,
      arpEvery: 2, arpProb: 0.5, arpGain: 0.85, arpWave: 'vibes', // F の調。ビブラフォンの旋律が主役
      drums: 0, bassLv: 0.6, bassFeel: 1, compLv: 0.6, // ベースは1小節に1つ、やわらかく
      compPats: [[0], [0], [0, 8], [0, 10]],
    },
  };

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // 速さから、1拍・16分音符・1つの和音の長さを決める
  function timing(style) {
    const BEAT = 60 / style.bpm;
    const STEP = BEAT / 4;
    return { BEAT, STEP, SWING: STEP * 0.12, PAD_LEN: BEAT * 8, BASS_STEPS: style.bassSteps || 2 };
  }

  /* ---------- 楽器の音を作る（前もって一度だけ） ----------
     どれも c（OfflineAudioContext）の上で、時刻 0 から鳴らして out につなぐ */
  const gn = (c, v) => { const n = c.createGain(); n.gain.value = v; return n; };
  const pan = (c, node, p) => { const s = c.createStereoPanner(); s.pan.value = p; node.connect(s); return s; };

  function noiseBuffer(c, sec) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function noiseSrc(c, sec) {
    const s = c.createBufferSource();
    s.buffer = noiseBuffer(c, sec);
    return s;
  }

  const KICK = { f0: 160, f1: 62, dec: 0.48, click: 0.12, punch: 0.35 };
  function makeKick(c, out, k0 = KICK) {
    // スマートフォンやノートパソコンのスピーカーでも聞こえるよう、胴の音を 60Hz 前後より上に置く
    const o = c.createOscillator();
    const a = gn(c, 0);
    o.frequency.setValueAtTime(k0.f0, 0);
    o.frequency.exponentialRampToValueAtTime(k0.f1, 0.09);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.95, 0.005);
    a.gain.exponentialRampToValueAtTime(0.0001, k0.dec);
    o.connect(a).connect(out);
    o.start(0); o.stop(k0.dec + 0.02);
    // 頭の「コッ」という小さな音で、輪郭を出す
    const k = c.createOscillator();
    k.type = 'triangle';
    k.frequency.setValueAtTime(1600, 0);
    k.frequency.exponentialRampToValueAtTime(220, 0.02);
    const ka = gn(c, 0);
    ka.gain.setValueAtTime(k0.click, 0);
    ka.gain.exponentialRampToValueAtTime(0.0001, 0.03);
    k.connect(ka).connect(out);
    k.start(0); k.stop(0.04);
    // 100Hz あたりの「ドッ」という厚み
    const p = c.createOscillator();
    p.frequency.setValueAtTime(130, 0);
    p.frequency.exponentialRampToValueAtTime(95, 0.06);
    const pa = gn(c, 0);
    pa.gain.setValueAtTime(0.0001, 0);
    pa.gain.exponentialRampToValueAtTime(k0.punch, 0.004);
    pa.gain.exponentialRampToValueAtTime(0.0001, 0.14);
    p.connect(pa).connect(out);
    p.start(0); p.stop(0.16);
  }

  function makeHat(c, out, open) {
    const s = noiseSrc(c, 0.3);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6500 : 8000;
    const a = gn(c, 0);
    const d = open ? 0.18 : 0.04;
    a.gain.setValueAtTime(1, 0);
    a.gain.exponentialRampToValueAtTime(0.0001, d);
    s.connect(hp).connect(a).connect(out);
    s.start(0); s.stop(d + 0.02);
  }

  function makeShaker(c, out) {
    const s = noiseSrc(c, 0.2);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 6000;
    bp.Q.value = 1.2;
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(1, 0.012);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.07);
    s.connect(bp).connect(a).connect(out);
    s.start(0); s.stop(0.09);
  }

  // スネア（ローファイ・チルウェイヴ）：「トン」という音が中心。ノイズは少しだけ、低めで短く
  // （ノイズが多いと「ザー」という音に聞こえるため）
  function makeSnare(c, out) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    lp.connect(out);
    const s = noiseSrc(c, 0.2);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 1.2;
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.16, 0.002);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.07);
    s.connect(bp).connect(a).connect(lp);
    s.start(0); s.stop(0.1);
    [[200, 175, 0.45], [330, 290, 0.15]].forEach(([f0, f1, v]) => {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f0, 0);
      o.frequency.exponentialRampToValueAtTime(f1, 0.05);
      const oa = gn(c, 0);
      oa.gain.setValueAtTime(0.0001, 0);
      oa.gain.exponentialRampToValueAtTime(v, 0.003);
      oa.gain.exponentialRampToValueAtTime(0.0001, 0.14);
      o.connect(oa).connect(lp);
      o.start(0); o.stop(0.16);
    });
  }

  // レコードの「プチプチ」というノイズ（4秒分。くり返して使う）。「サー」という音は入れない
  function makeCrackle(c, out) {
    const len = Math.ceil(c.sampleRate * 4);
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      const pops = Math.floor(4 * 10);
      for (let k = 0; k < pops; k++) {
        const at = Math.floor(Math.random() * (len - 40));
        const amp = (0.03 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1);
        for (let i = 0; i < 30; i++) d[at + i] += amp * Math.exp(-i / 6);
      }
    }
    const s = c.createBufferSource();
    s.buffer = b;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3000;
    s.connect(lp).connect(out);
    s.start(0);
  }

  // チルウェイヴのシンセのフレーズ（四角い波を2つ少しずらして重ね、やわらかくこもらせる）
  function makeLead(c, out, m) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, 0);
    lp.frequency.exponentialRampToValueAtTime(1200, 0.3);
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.03, 0.005);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.35);
    lp.connect(a).connect(out);
    [-7, 7].forEach((cents) => {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = hz(m);
      o.detune.value = cents;
      o.connect(lp);
      o.start(0); o.stop(0.37);
    });
  }

  // ジャズのベース（指ではじく、コントラバス風）：1拍分。はじいた瞬間だけ少し明るく
  function makeUpright(c, out, m, T) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, 0);
    lp.frequency.exponentialRampToValueAtTime(380, 0.12);
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.9, 0.008);
    a.gain.exponentialRampToValueAtTime(0.35, 0.18);
    a.gain.setTargetAtTime(0.0001, T.BEAT * 0.9, 0.05);
    lp.connect(a).connect(out);
    [['triangle', 0, 1], ['sine', -12, 0.35], ['sawtooth', 0, 0.12]].forEach(([type, iv, v]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(m + iv);
      o.connect(gn(c, v)).connect(lp);
      o.start(0); o.stop(T.BEAT + 0.3);
    });
  }

  // ライドシンバル：ノイズを使わず、金属らしい（倍音がそろっていない）音を重ねて作る。「ザー」と聞こえないよう、高すぎる音はおさえる
  function makeRide(c, out) {
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 4200;
    bp.Q.value = 0.8;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(1, 0.002);
    a.gain.exponentialRampToValueAtTime(0.25, 0.06);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.9);
    bp.connect(lp).connect(a).connect(out);
    [523, 787, 1041, 1316, 1667, 2083].forEach((f) => {
      const o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = f * 1.9;
      o.connect(gn(c, 0.12)).connect(bp);
      o.start(0); o.stop(0.95);
    });
  }

  // ビブラフォン風：やわらかい音に、ゆっくり揺れる強弱（トレモロ）を付ける
  function makeVibes(c, out, m) {
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.05, 0.004);
    a.gain.exponentialRampToValueAtTime(0.0001, 1.4);
    const trem = gn(c, 1);
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.2;
    const depth = gn(c, 0.25);
    lfo.connect(depth).connect(trem.gain);
    a.connect(trem).connect(out);
    [[0, 1], [24, 0.12], [31.6, 0.05]].forEach(([iv, v]) => { // 1倍・4倍・約6倍の音を重ねる
      const o = c.createOscillator();
      o.frequency.value = hz(m) * Math.pow(2, iv / 12);
      const g2 = gn(c, v);
      if (iv) { g2.gain.setValueAtTime(v, 0); g2.gain.exponentialRampToValueAtTime(0.0001, 0.3); }
      o.connect(g2).connect(a);
      o.start(0); o.stop(1.45);
    });
    lfo.start(0); lfo.stop(1.45);
  }

  function makeClap(c, out) {
    const s = noiseSrc(c, 0.3);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.9;
    const a = gn(c, 0);
    // 手拍子らしく、すばやく3回重ねる
    a.gain.setValueAtTime(0.0001, 0);
    [0, 0.011, 0.022].forEach((dt) => {
      a.gain.setValueAtTime(0.16, dt);
      a.gain.exponentialRampToValueAtTime(0.02, dt + 0.009);
    });
    a.gain.setValueAtTime(0.14, 0.033);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.22);
    s.connect(bp).connect(a).connect(out);
    s.start(0); s.stop(0.25);
  }

  // ベース：一番長い音（16分2つ分）で作り、短い音は鳴らすときに早めに小さくする
  function makeBass(c, out, m, T) {
    // 中心の音は 65〜110Hz（小さいスピーカーでも鳴る高さ）。1オクターブ下の音は、うすく支えるだけ
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, 0);
    lp.frequency.exponentialRampToValueAtTime(420, 0.18);
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.8, 0.01);
    a.gain.setTargetAtTime(0.0001, T.STEP * T.BASS_STEPS * 0.85, 0.07);
    lp.connect(a).connect(out);
    [[m + 12, 'sine', 1], [m, 'sine', 0.45], [m + 24, 'triangle', 0.18], [m + 12, 'sawtooth', 0.35]].forEach(([n, type, v]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(n);
      o.connect(gn(c, v)).connect(lp);
      o.start(0); o.stop(T.STEP * T.BASS_STEPS + 0.4);
    });
  }

  // やわらかい和音：こもり具合（フィルター）は、鳴らすときにかける
  function makePad(c, out, ch, T) {
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.linearRampToValueAtTime(0.055, 1.0);
    a.gain.setValueAtTime(0.055, T.PAD_LEN - 0.2);
    a.gain.linearRampToValueAtTime(0.0001, T.PAD_LEN + 1.2);
    a.connect(out);
    const end = T.PAD_LEN + 1.3;
    // 和音の音ごとに、少しずらした音を左・右・真ん中に置いて広げる
    ch.notes.forEach((m, i) => {
      [[-12, -0.75, 'sawtooth'], [12, 0.75, 'sawtooth'], [0, (i % 2 ? 0.3 : -0.3), 'triangle']].forEach(([cents, p, type]) => {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = hz(m);
        o.detune.value = cents;
        pan(c, o, p).connect(a);
        o.start(0); o.stop(end);
      });
    });
    // 低いところを支える音（ベースの2オクターブ上と、1オクターブ上）
    [[ch.root + 24, 'triangle', 0.9], [ch.root + 12, 'sine', 1.2]].forEach(([n, type, v]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(n);
      o.connect(gn(c, v)).connect(a);
      o.start(0); o.stop(end);
    });
  }

  // エレクトリックピアノ風の和音（FM：音を音で揺らして、金属っぽい柔らかさを出す）
  function makeKeys(c, out, ch) {
    ch.notes.forEach((m, i) => {
      const f = hz(m);
      const car = c.createOscillator();
      car.frequency.value = f;
      const mod = c.createOscillator();
      mod.frequency.value = f;
      const mg = gn(c, 0);
      const t = i * 0.012; // 少しずつずらして、手で弾いたように
      mg.gain.setValueAtTime(f * 1.8, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.8);
      mod.connect(mg).connect(car.frequency);
      const a = gn(c, 0);
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(0.045, t + 0.006);
      a.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      car.connect(a);
      pan(c, a, i % 2 ? 0.35 : -0.35).connect(out);
      car.start(t); mod.start(t);
      car.stop(t + 2.7); mod.stop(t + 2.7);
    });
  }

  function makeStab(c, out, ch) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, 0);
    lp.frequency.exponentialRampToValueAtTime(660, 0.25);
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.06, 0.006);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.32);
    lp.connect(a).connect(out);
    ch.notes.forEach((m) => {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz(m + 12);
      const o2 = c.createOscillator();
      o2.type = 'sawtooth';
      o2.frequency.value = hz(m + 12);
      o2.detune.value = 6;
      o.connect(lp);
      o2.connect(gn(c, 0.4)).connect(lp);
      o.start(0); o2.start(0);
      o.stop(0.35); o2.stop(0.35);
    });
  }

  // アルペジオ（和音の音を順に、短く鳴らす）
  function makeArp(c, out, m) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.05, 0.005);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.28);
    lp.connect(a).connect(out);
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = hz(m);
    const o2 = c.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = hz(m + 12);
    o.connect(lp);
    o2.connect(gn(c, 0.3)).connect(lp);
    o.start(0); o2.start(0); o.stop(0.3); o2.stop(0.3);
  }

  // アルペジオで使う音（和音の音を1オクターブ上げて、上がって下がる）
  function arpSeq(ch) {
    const n = ch.notes;
    return [n[0], n[1], n[2], n[3], n[0] + 12, n[3], n[2], n[1]].map((x) => x + 12);
  }

  // その曲調で使う和音の名前
  function chordsOf(style) {
    const s = new Set();
    style.progs.forEach((p) => p.forEach((k) => s.add(k)));
    return [...s];
  }

  /* 楽器の音を、まとめて前もって作る。同じ曲調・同じ速さ（サンプルレート）なら、2回目からは作り直さない */
  const made = {};
  async function prepare(sr, styleName = current) {
    const id = `${styleName}@${sr}`;
    if (made[id]) return made[id];
    const style = STYLES[styleName];
    const T = timing(style);
    const bake = (sec, fn, ch = 2) => {
      const c = new OfflineAudioContext(ch, Math.ceil(sr * sec), sr);
      fn(c, c.destination);
      return c.startRendering();
    };
    const keys = chordsOf(style);
    const jobs = {};
    jobs.kick = bake(0.7, (c, o) => makeKick(c, o, style.kick || KICK), 1);
    jobs.snare = Promise.all([0, 1].map(() => bake(0.3, makeSnare, 1)));
    if (style.crackle) jobs.crackle = bake(4, makeCrackle, 2);
    jobs.clap = Promise.all([0, 1].map(() => bake(0.25, makeClap, 1)));
    jobs.hatC = Promise.all([0, 1, 2].map(() => bake(0.06, (c, o) => makeHat(c, o, false), 1)));
    jobs.hatO = Promise.all([0, 1, 2].map(() => bake(0.2, (c, o) => makeHat(c, o, true), 1)));
    jobs.shaker = Promise.all([0, 1, 2].map(() => bake(0.09, makeShaker, 1)));
    const bassNotes = new Set();
    const arpNotes = new Set();
    keys.forEach((k) => {
      [0, 7, 12].forEach((iv) => bassNotes.add(CH[k].root + iv));
      arpSeq(CH[k]).forEach((m) => arpNotes.add(m));
    });
    jobs.bass = {};
    bassNotes.forEach((m) => { jobs.bass[m] = bake(T.STEP * T.BASS_STEPS + 0.4, (c, o) => makeBass(c, o, m, T), 1); });
    jobs.arp = {};
    const arpMaker = style.arpWave === 'square' ? makeLead : style.arpWave === 'vibes' ? makeVibes : makeArp;
    const arpLen = style.arpWave === 'vibes' ? 1.45 : 0.4;
    arpNotes.forEach((m) => { jobs.arp[m] = bake(arpLen, (c, o) => arpMaker(c, o, m), 1); });
    if (style.genre === 'jazz') {
      jobs.upright = {};
      for (let m = 34; m <= 58; m++) jobs.upright[m] = bake(T.BEAT + 0.3, (c, o) => makeUpright(c, o, m, T), 1);
      jobs.ride = Promise.all([0, 1].map(() => bake(0.95, makeRide, 1)));
    }
    jobs.pad = {}; jobs.keys = {}; jobs.stab = {};
    keys.forEach((k) => {
      jobs.pad[k] = bake(T.PAD_LEN + 1.3, (c, o) => makePad(c, o, CH[k], T), 2);
      jobs.keys[k] = bake(2.8, (c, o) => makeKeys(c, o, CH[k]), 2);
      jobs.stab[k] = bake(0.35, (c, o) => makeStab(c, o, CH[k]), 1);
    });
    // すべてできあがるのを待つ
    const S = {};
    for (const [key, val] of Object.entries(jobs)) {
      if (val instanceof Promise) S[key] = await val;
      else {
        S[key] = {};
        for (const [k2, p] of Object.entries(val)) S[key][k2] = await p;
      }
    }
    made[id] = S;
    return S;
  }

  /* ---------- 鳴らす仕組み ----------
     ctx（AudioContext か OfflineAudioContext）の上に、響き・やまびこ・音のまとめを組み立て、
     前もって作った音（S）を、決まった時刻に再生する */
  function build(ctx, out, S, style) {
    const T = timing(style);
    const g = (v) => gn(ctx, v);

    // 残響（部屋の響き）：だんだん小さくなるノイズを使う
    const rev = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    rev.buffer = ir;

    // 全体：低音を少し持ち上げ、軽く歪ませて太くし（サチュレーション）、音の大きさをそろえる（コンプレッサー）。
    // 歪ませる前に音を小さくして、波の頭が切れない（音が割れない）範囲で使う。最後にリミッターで、大きすぎる音をおさえる
    const bus = g(1);
    const hp = ctx.createBiquadFilter(); // スピーカーで鳴らない低すぎる音を切る
    hp.type = 'highpass';
    hp.frequency.value = 38;
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 200;
    lowShelf.gain.value = 4;
    const pre = g(0.25); // 歪ませる前に、約 1/4 に
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(1.1 * x) / Math.tanh(1.1);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -30;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.25;
    const makeup = g(1.7); // 小さくした分を、いくらか戻す
    const warm = ctx.createBiquadFilter(); // 高い音をおさえて、やわらかく（落ち着いた曲調ほど強く）
    warm.type = 'lowpass';
    warm.frequency.value = style.warm;
    const level = g(style.master); // 曲調ごとの音量の差をそろえる
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 2;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    bus.connect(hp).connect(lowShelf).connect(pre).connect(shaper).connect(comp).connect(makeup)
      .connect(warm).connect(level).connect(limiter).connect(out);

    rev.connect(g(0.35)).connect(bus);

    // やまびこ（ディレイ）：付点8分
    const dly = ctx.createDelay(2);
    dly.delayTime.value = T.STEP * 3;
    const dlyLp = ctx.createBiquadFilter();
    dlyLp.type = 'lowpass';
    dlyLp.frequency.value = 2200;
    dly.connect(dlyLp).connect(g(0.38)).connect(dly);
    dlyLp.connect(g(0.5)).connect(bus);

    // 前もって作った音を、時刻 t に鳴らす
    function play(buf, t, o = {}) {
      if (!buf) return;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      let node = s;
      if (o.filter) node = node.connect(o.filter);
      const gain = o.gain == null ? 1 : o.gain;
      const a = g(gain);
      node = node.connect(a);
      if (o.endAt) { // 早めに小さくして終える
        a.gain.setValueAtTime(gain, t);
        a.gain.setTargetAtTime(0.0001, o.endAt, 0.07);
      }
      if (o.pan) {
        const p = ctx.createStereoPanner();
        p.pan.value = o.pan;
        node = node.connect(p);
      }
      node.connect(g(o.dry == null ? 1 : o.dry)).connect(bus);
      if (o.rev) node.connect(g(o.rev)).connect(rev);
      if (o.dly) node.connect(g(o.dly)).connect(dly);
      if (o.loopFor) { s.loop = true; s.start(t); s.stop(t + o.loopFor); return; }
      s.start(t);
    }

    // 波のような空気感（低くこもったノイズを、ゆっくり大きく・小さくする）。軽いので、その場で作る
    const noise = noiseBuffer(ctx, 1);
    function atmos(t, dur) {
      [-0.8, 0.8].forEach((p, k) => {
        const s = ctx.createBufferSource();
        s.buffer = noise;
        s.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 650;
        const a = g(0);
        a.gain.setValueAtTime(0.0001, t);
        // 約6秒で寄せて返す波。左右で少しずらす
        const period = 6 + k * 1.3;
        for (let x = 0; x <= dur + 2; x += 0.5) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (x + k * 2)) / period);
          const fade = Math.min(1, x / 2, (dur + 2 - x) / 2);
          a.gain.linearRampToValueAtTime(0.0001 + style.atmos * w * w * Math.max(fade, 0), t + x);
        }
        const pn = ctx.createStereoPanner();
        pn.pan.value = p;
        s.connect(lp).connect(a).connect(pn);
        pn.connect(bus);
        pn.connect(g(0.2)).connect(rev);
        s.start(t, Math.random() * 0.9); s.stop(t + dur + 2.2);
      });
    }

    /* ---- 並べ方 ---- */
    let progIdx = 0;
    let prog = style.progs[0];
    let bassShape = style.bass[0];
    let stabShape = style.stabs[0];

    // 和音のこもり具合を、32 小節かけてゆっくり変える
    function cutoffAt(bar) {
      const x = (bar % 32) / 32;
      return 650 + 900 * (0.5 - 0.5 * Math.cos(2 * Math.PI * x));
    }

    // 8 小節ごとに、和音の進み方・ベース・スタブの形を選び直し、今の和音を返す
    function chordAt(step, bar) {
      if (step === 0 && bar % 8 === 0 && bar > 0) {
        let n;
        do { n = Math.floor(Math.random() * style.progs.length); } while (n === progIdx && style.progs.length > 1);
        progIdx = n;
        prog = style.progs[n];
        bassShape = pick(style.bass);
        stabShape = pick(style.stabs);
      }
      const per = 8 / prog.length; // 和音4つなら2小節ごと、8つなら1小節ごと
      const key = prog[Math.floor((bar % 8) / per)];
      return { key, ch: CH[key] };
    }

    // やわらかい和音：こもり具合をゆっくり変える
    function padAt(key, bar, t, gain = 1) {
      const pc = cutoffAt(bar) * style.padCut;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.6;
      lp.frequency.setValueAtTime(pc, t);
      lp.frequency.linearRampToValueAtTime(pc * 1.3, t + T.PAD_LEN * 0.5);
      lp.frequency.linearRampToValueAtTime(pc, t + T.PAD_LEN);
      play(S.pad[key], t, { filter: lp, rev: style.padRev, gain });
    }

    function playStep(step, bar, t) {
      if (style.genre === 'lofi') return lofiStep(step, bar, t);
      if (style.genre === 'chill') return chillStep(step, bar, t);
      if (style.genre === 'jazz') return jazzStep(step, bar, t);
      houseStep(step, bar, t);
    }

    /* ローファイ・ヒップホップ */
    function lofiStep(step, bar, t) {
      const { key, ch } = chordAt(step, bar);
      const b = bar % 32;
      const drums = style.drums > 0 && b >= 4 && !(b >= 20 && b < 24); // はじまりと静かな部分は、リズムなし
      const dv = style.drums;
      const kv = style.keysLv;
      const sw = step % 4 === 2 ? T.STEP * 0.45 : 0; // 8分の裏を遅らせて、跳ねる感じに
      if (step === 0) {
        if (bar % 2 === 0) padAt(key, bar, t, style.drums ? 0.6 : 0.9);
        if (bar % 8 === 0 && S.crackle) play(S.crackle, t, { gain: style.crackle, loopFor: T.BEAT * 32 + 0.5 });
        play(S.keys[key], t, { gain: 0.9 * kv, dry: 0.9, rev: 0.4 + (1 - kv) * 0.4, dly: 0.08 }); // 毎小節の頭に和音
      }
      if (step === 6 && Math.random() < 0.5 * kv) play(S.keys[key], t + sw, { gain: 0.45 * kv, dry: 0.9, rev: 0.4 });
      if (step === 11 && style.ghost && Math.random() < 0.3) play(S.keys[key], t, { gain: 0.4, dry: 0.9, rev: 0.4 });
      if (drums) {
        if (step === 0 || (step === 10 && Math.random() < 0.85) || (style.ghost && step === 7 && Math.random() < 0.2)) play(S.kick, t, { gain: 0.9 * dv });
        if (step === 4 || step === 12) play(pick(S.snare), t, { gain: 0.8 * dv, rev: 0.12 });
        if (step % 2 === 0 && (style.ghost || step % 4 === 0)) play(pick(S.hatC), t + sw, { gain: (step % 4 === 0 ? 0.05 : 0.035) * dv, rev: 0.1 });
      }
      if (drums && style.bassLv) {
        const bv = style.bassLv;
        if (step === 0) play(S.bass[ch.root], t, { gain: 0.85 * bv, endAt: t + T.STEP * 3.2 });
        if (style.ghost && step === 10) play(S.bass[ch.root], t, { gain: 0.8 * bv, endAt: t + T.STEP * 2 });
        if (style.ghost && step === 14 && Math.random() < 0.5) play(S.bass[ch.root + 7], t, { gain: 0.7 * bv, endAt: t + T.STEP * 1.5 });
      }
      // 短いフレーズ：和音の音から、まばらに
      if (((b >= 8 && b < 20) || b >= 26) && step % style.arpEvery === 0 && Math.random() < style.arpProb) {
        const m = pick(arpSeq(ch));
        play(S.arp[m], t + sw, { gain: style.arpGain, dry: 0.8, rev: 0.4, dly: 0.3, pan: Math.random() < 0.5 ? -0.3 : 0.3 });
      }
    }

    /* チルウェイヴ */
    function chillStep(step, bar, t) {
      const { key, ch } = chordAt(step, bar);
      const b = bar % 32;
      const drums = style.drums > 0 && b >= 4 && !(b >= 20 && b < 24);
      const dv = style.drums;
      if (step === 0) {
        if (bar % 2 === 0) padAt(key, bar, t, 1);
        if (bar % 8 === 0 && style.atmos) atmos(t, T.BEAT * 32);
      }
      if (drums) {
        if (step === 0 || (step === 8 && !style.halfKick)) play(S.kick, t, { gain: 0.85 * dv });
        if (style.halfKick ? step === 8 : (step === 4 || step === 12)) play(pick(S.snare), t, { gain: 0.6 * dv, dry: 0.9, rev: 0.3 }); // 少し響かせる
        if (step % 4 === 2) play(pick(S.hatC), t, { gain: 0.03 * dv, rev: 0.05 }); // 短いハイハットを裏拍だけ
      }
      if (style.bassLv && b >= 2 && !(b >= 20 && b < 22) && step % style.bassEvery === 0) {
        // 刻むベース。ところどころオクターブ上
        const iv = style.bassEvery === 2 && (step === 6 || step === 14) ? 12 : 0;
        play(S.bass[ch.root + iv], t, { gain: (drums ? 0.7 : 0.45) * style.bassLv, endAt: t + T.STEP * (style.bassEvery === 2 ? 1.5 : 3) });
      }
      if (((b >= 8 && b < 20) || b >= 26 || !style.drums) && b >= 4 && step % style.arpEvery === 0 && Math.random() < style.arpProb) {
        const m = arpSeq(ch)[(step / style.arpEvery + (bar % 2) * 4) % 8];
        play(S.arp[m], t, { gain: style.arpGain * (0.8 + Math.random() * 0.2), dry: 0.7, rev: 0.4, dly: 0.55, pan: step % 2 ? 0.45 : -0.45 });
      }
    }

    /* ジャズ：8分音符は3連の「タッ・タ」に跳ねる（スウィング） */
    let compHits = [];
    let melIdx = 3;
    function jazzStep(step, bar, t) {
      const { key, ch } = chordAt(step, bar);
      const b = bar % 32;
      const SW = T.STEP * 0.67; // 裏の8分を遅らせる量（3連の3つ目に寄せる）
      const at = (st) => (st % 4 === 2 ? SW : 0); // 裏の8分だけ遅らせる
      const drums = style.drums > 0 && b >= 2 && !(b >= 20 && b < 22);
      const dv = style.drums;
      // 次の小節の和音（ベースが半音で近づくのに使う）
      const nextKey = prog[Math.floor(((bar + 1) % 8) / (8 / prog.length))];
      const nextRoot = CH[(bar + 1) % 8 === 0 ? key : nextKey].root;

      if (step === 0) {
        // 和音を弾くタイミングを、小節ごとに選ぶ（チャールストンなど）
        compHits = pick(style.compPats || [[0, 6], [6], [0, 10], [2, 10], [0], [6, 14], [4, 10]]);
        if (style.jazzPad && bar % 2 === 0) padAt(key, bar, t, style.jazzPad); // 静かでは、うすく和音を伸ばす
      }
      // 和音（エレクトリックピアノ）：短めに、はずむように
      if (style.compLv && compHits.includes(step)) {
        const long = style.drums ? (step === 0 ? 1.5 : 0.8) : 4; // 静かでは長く鳴らす
        play(S.keys[key], t + at(step), { gain: (0.55 + Math.random() * 0.2) * style.compLv, dry: 0.9, rev: style.drums ? 0.3 : 0.55, endAt: t + at(step) + T.BEAT * long });
      }
      // ドラム：ライドで「チーン・チキ・チーン・チキ」、ハイハットを2拍目と4拍目に
      if (drums) {
        if (step % 4 === 0 || (step % 8 === 6)) play(pick(S.ride), t + at(step), { gain: (step % 8 === 6 ? 0.03 : 0.045) * dv, rev: 0.15 });
        if (step === 4 || step === 12) play(pick(S.hatC), t, { gain: 0.03 * dv, rev: 0.05 });
      }
      // ウォーキングベース：1拍ずつ。1拍目は和音の根の音、4拍目は次の和音へ半音で近づく
      if (style.bassLv && b >= 2 && step % (style.bassFeel === 1 ? 16 : style.bassFeel === 2 ? 8 : 4) === 0) {
        const r = ch.root + 12;
        const tones = [...new Set(ch.notes.map((n) => (n - ch.root) % 12))].filter((x) => x === 3 || x === 4 || x === 7 || x === 9 || x === 10);
        let m;
        if (step === 0) m = r;
        else if (step === 12 || (style.bassFeel === 2 && step === 8 && Math.random() < 0.4)) m = nextRoot + 12 + (Math.random() < 0.5 ? 1 : -1);
        else m = r + pick(tones.length ? tones : [7]);
        m = Math.min(58, Math.max(34, m));
        play(S.upright[m], t, { gain: 0.9 * style.bassLv });
      }
      // ビブラフォン風の旋律：和音の音の中を、となりへ動くように
      const melOn = (b >= 4 && b < 12) || (b >= 14 && b < 20) || b >= 24;
      if (melOn && step % style.arpEvery === 0 && Math.random() < style.arpProb) {
        const seq = arpSeq(ch).slice(0, 5).sort((x, y) => x - y);
        melIdx = Math.max(0, Math.min(seq.length - 1, melIdx + pick([-1, -1, 1, 1, 2, -2, 0])));
        play(S.arp[seq[melIdx]], t + at(step), { gain: style.arpGain * (0.75 + Math.random() * 0.25), dry: 0.85, rev: 0.4, dly: 0.12, pan: 0.3 });
      }
    }

    /* ディープハウス */
    function houseStep(step, bar, t) {
      const p = style.part(bar % 32);
      const off = step % 2 === 1 ? T.SWING : 0;
      const { key, ch } = chordAt(step, bar);

      if (step === 0) {
        if (bar % 2 === 0) {
          padAt(key, bar, t);
          play(S.keys[key], t, { dry: 0.9, rev: 0.5, dly: 0.12 });
        }
        if (bar % 8 === 0) atmos(t, T.BEAT * 32);
      }

      if (p.kick && step % 4 === 0) play(S.kick, t, { gain: p.kick });
      if (p.clap && (step === 4 || step === 12)) play(pick(S.clap), t, { dry: 0.8, rev: 0.45 });
      if (p.hatO && step % 4 === 2) play(pick(S.hatO), t + off, { gain: p.hatO, rev: 0.15 }); // 裏の開いたハイハット
      if (p.hatC && step % 2 === 1 && step % 4 !== 2) play(pick(S.hatC), t + off, { gain: 0.025 + Math.random() * 0.02, rev: 0.15 });
      if (p.shaker) play(pick(S.shaker), t + off, { gain: (step % 2 === 1 ? 0.035 : 0.018) * p.shaker, rev: 0.2, pan: 0.45 });
      if (p.bass) {
        bassShape.forEach(([s, iv, len]) => {
          if (s === step) play(S.bass[ch.root + iv], t + off, { gain: p.bass, endAt: t + off + T.STEP * len * 0.85 });
        });
      }
      if (p.stabs && stabShape.includes(step) && Math.random() < 0.85) {
        play(S.stab[key], t + off, { gain: 0.7 + Math.random() * 0.3, dry: 0.8, rev: 0.4, dly: 0.45 });
      }
      // エレクトリックピアノ風の和音：その次の小節の途中にも、弱く
      if (step === 6 && bar % 2 === 1 && Math.random() < p.keys2) play(S.keys[key], t + off, { gain: 0.6, dry: 0.9, rev: 0.5, dly: 0.12 });
      // アルペジオ
      if (p.arp && step % style.arpEvery === 0 && Math.random() < style.arpProb) {
        const m = arpSeq(ch)[(step / 2) % 8];
        play(S.arp[m], t + off, { gain: style.arpGain * (0.85 + Math.random() * 0.15), dry: 0.8, rev: 0.45, dly: 0.55, pan: step % 4 === 0 ? -0.5 : 0.5 });
      }
    }

    return { playStep, STEP: T.STEP };
  }

  /* ---------- 再生と停止 ---------- */
  let ctx = null;
  let vol = null;
  let engine = null;
  let sess = null;
  let timer = null;
  let nextTime = 0;
  let step = 0;
  let bar = 0;
  let volume = 0.7;
  let current = 'house_bright';
  let onBar = null;
  let starting = false;

  function schedule() {
    while (nextTime < ctx.currentTime + 0.2) {
      engine.playStep(step, bar, nextTime);
      nextTime += engine.STEP;
      step++;
      if (step === 16) {
        step = 0;
        bar++;
        if (onBar) onBar(bar);
      }
    }
  }

  // 新しく組み立てて、曲の頭から流す（前の音は、ゆっくり小さくして消す）
  async function begin() {
    const S = await prepare(ctx.sampleRate, current);
    const old = sess;
    if (old) {
      const t = ctx.currentTime;
      old.gain.setValueAtTime(old.gain.value, t);
      old.gain.linearRampToValueAtTime(0.0001, t + 1.5);
      setTimeout(() => old.disconnect(), 1700);
    }
    sess = ctx.createGain();
    sess.connect(vol);
    const t = ctx.currentTime;
    sess.gain.setValueAtTime(0.0001, t);
    sess.gain.linearRampToValueAtTime(1, t + 1.5); // ゆっくり大きくする
    engine = build(ctx, sess, S, STYLES[current]);
    step = 0;
    bar = 0;
    nextTime = t + 0.15;
  }

  /* 鳴らし始める。iPhone・iPad では、画面をタップしたときに呼ぶ */
  async function start() {
    if (timer || starting) return;
    starting = true;
    try {
      if (!ctx) {
        // iPhone で、消音のスイッチが入っていても鳴るようにする（対応している iOS だけ）
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 対応していない */ }
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        vol = ctx.createGain();
        vol.connect(ctx.destination);
      }
      const resumed = ctx.resume(); // タップの中で、すぐに呼ぶ
      await resumed;
      vol.gain.cancelScheduledValues(ctx.currentTime);
      vol.gain.setValueAtTime(volume, ctx.currentTime);
      await begin();
      timer = setInterval(schedule, 25);
      schedule();
    } finally {
      starting = false;
    }
  }

  /* ゆっくり小さくして止める */
  function stop() {
    if (!ctx || !timer) return;
    clearInterval(timer);
    timer = null;
    const t = ctx.currentTime;
    vol.gain.cancelScheduledValues(t);
    vol.gain.setValueAtTime(vol.gain.value, t);
    vol.gain.linearRampToValueAtTime(0.0001, t + 1);
    setTimeout(() => {
      if (timer) return;
      if (sess) { sess.disconnect(); sess = null; }
      ctx.suspend();
    }, 1200);
  }

  /* 種類（曲調_雰囲気）を変える。流れているときは、入れ替えて頭から流す */
  async function setStyle(name) {
    if (!STYLES[name] || name === current) return;
    current = name;
    if (timer) await begin();
  }

  /* 画面に戻ったときなどに、止められていたら動かし直す（タップのときに呼ぶ） */
  function wake() {
    if (ctx && timer && ctx.state !== 'running') ctx.resume();
  }

  function setVolume(v) {
    volume = v;
    if (ctx && timer) vol.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  }

  /* 確かめ用：音を鳴らさずに、秒数分の音を作って返す */
  async function render(seconds, sampleRate = 22050, styleName = current) {
    const S = await prepare(sampleRate, styleName);
    const off = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    const v = off.createGain();
    v.gain.value = volume;
    v.connect(off.destination);
    const e = build(off, v, S, STYLES[styleName]);
    let s = 0, b = 0;
    for (let t = 0.05; t < seconds; t += e.STEP) {
      e.playStep(s, b, t);
      s++;
      if (s === 16) { s = 0; b++; }
    }
    return off.startRendering();
  }

  return {
    start, stop, wake, setVolume, setStyle, render, prepare,
    get playing() { return !!timer; },
    get state() { return ctx ? ctx.state : 'none'; },
    get style() { return current; },
    set onBar(fn) { onBar = fn; },
    STYLES: Object.keys(STYLES),
  };
})();
