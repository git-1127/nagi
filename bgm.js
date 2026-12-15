/* ---------- BGM（要件定義書 v1.15、3.10・F16・N9） ----------
   ディープハウス風の、ゆったりした音楽を、ブラウザの中で作って鳴らす。
   録音した音や、ほかの人の曲は使わない（権利の心配がなく、オフラインでも鳴る）。
   部品：4つ打ちのキック、ハイハット、シェーカー、手拍子、ベース、やわらかい和音（パッド）、
   エレクトリックピアノ風の和音、短い和音（スタブ）、アルペジオ、波のような空気感。
   和音の進み方を 8 小節ごとに選び直し、32 小節ごとに「静かな部分」を入れて、くり返しに聞こえにくくする。

   軽くするしくみ（N9）：楽器の音は、鳴らし始める前に一度だけ作って（前もって録音のように書き出して）おき、
   鳴らすときはそれを再生するだけにする。毎回たくさんの音を合成しないので、iPhone・iPad でも重くなりにくい。 */

const NagiBGM = (() => {
  const BPM = 118;
  const BEAT = 60 / BPM;       // 1拍の長さ（秒）
  const STEP = BEAT / 4;       // 16分音符の長さ
  const SWING = STEP * 0.12;   // 裏の16分を少し遅らせて、揺れを出す
  const PAD_LEN = BEAT * 8;    // 1つの和音の長さ（2 小節）

  // 和音（MIDI の番号）。root はベースの音、notes は和音の音
  const CH = {
    Am9:   { root: 33, notes: [55, 60, 64, 71] },
    Fmaj9: { root: 29, notes: [57, 60, 64, 67] },
    Dm9:   { root: 26, notes: [53, 57, 60, 64] },
    Em7:   { root: 28, notes: [55, 59, 62, 67] },
    Cmaj9: { root: 24, notes: [55, 59, 62, 64] },
    G6:    { root: 31, notes: [55, 59, 62, 64] },
  };
  // 1つの和音は 2 小節。4 つで 8 小節
  const PROGS = [
    ['Am9', 'Fmaj9', 'Dm9', 'Em7'],
    ['Dm9', 'Em7', 'Fmaj9', 'Am9'],
    ['Fmaj9', 'Em7', 'Dm9', 'Am9'],
    ['Am9', 'Dm9', 'Cmaj9', 'Fmaj9'],
    ['Fmaj9', 'G6', 'Em7', 'Am9'],
  ];
  // ベースの形（16分の位置、ルートからの音程、長さ）
  const BASS = [
    [[2, 0, 1.5], [6, 0, 1.5], [10, 0, 1.5], [14, 0, 1.5]],
    [[2, 0, 1.5], [6, 12, 1], [8, 0, 1], [10, 0, 1.5], [14, 7, 1.5]],
    [[3, 0, 2], [7, 0, 1], [10, 0, 1.5], [13, 12, 1], [14, 0, 1.5]],
  ];
  // スタブの形（16分の位置）
  const STABS = [[3, 10], [2, 7, 11], [6, 14], [3, 6, 11]];

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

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

  function makeKick(c, out) {
    // スマートフォンやノートパソコンのスピーカーでも聞こえるよう、胴の音を 60Hz より上に置く
    const o = c.createOscillator();
    const a = gn(c, 0);
    o.frequency.setValueAtTime(160, 0);
    o.frequency.exponentialRampToValueAtTime(62, 0.09);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.95, 0.005);
    a.gain.exponentialRampToValueAtTime(0.0001, 0.48);
    o.connect(a).connect(out);
    o.start(0); o.stop(0.5);
    // 頭の「コッ」という小さな音で、輪郭を出す
    const k = c.createOscillator();
    k.type = 'triangle';
    k.frequency.setValueAtTime(1600, 0);
    k.frequency.exponentialRampToValueAtTime(220, 0.02);
    const ka = gn(c, 0);
    ka.gain.setValueAtTime(0.12, 0);
    ka.gain.exponentialRampToValueAtTime(0.0001, 0.03);
    k.connect(ka).connect(out);
    k.start(0); k.stop(0.04);
    // 100Hz あたりの「ドッ」という厚み
    const p = c.createOscillator();
    p.frequency.setValueAtTime(130, 0);
    p.frequency.exponentialRampToValueAtTime(95, 0.06);
    const pa = gn(c, 0);
    pa.gain.setValueAtTime(0.0001, 0);
    pa.gain.exponentialRampToValueAtTime(0.35, 0.004);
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
  function makeBass(c, out, m) {
    // 中心の音は 65〜110Hz（小さいスピーカーでも鳴る高さ）。1オクターブ下の音は、うすく支えるだけ
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, 0);
    lp.frequency.exponentialRampToValueAtTime(420, 0.18);
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.exponentialRampToValueAtTime(0.8, 0.01);
    a.gain.setTargetAtTime(0.0001, STEP * 2 * 0.85, 0.07);
    lp.connect(a).connect(out);
    [[m + 12, 'sine', 1], [m, 'sine', 0.45], [m + 24, 'triangle', 0.18], [m + 12, 'sawtooth', 0.35]].forEach(([n, type, v]) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(n);
      o.connect(gn(c, v)).connect(lp);
      o.start(0); o.stop(STEP * 2 + 0.4);
    });
  }

  // やわらかい和音：こもり具合（フィルター）は、鳴らすときにかける
  function makePad(c, out, ch) {
    const a = gn(c, 0);
    a.gain.setValueAtTime(0.0001, 0);
    a.gain.linearRampToValueAtTime(0.055, 1.0);
    a.gain.setValueAtTime(0.055, PAD_LEN - 0.2);
    a.gain.linearRampToValueAtTime(0.0001, PAD_LEN + 1.2);
    a.connect(out);
    const end = PAD_LEN + 1.3;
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

  // アルペジオで使う音（和音の音を1オクターブ上げたもの、さらにその上）
  function arpSeq(ch) {
    const n = ch.notes;
    return [n[0], n[1], n[2], n[3], n[0] + 12, n[3], n[2], n[1]].map((x) => x + 12);
  }

  /* 楽器の音を、まとめて前もって作る。同じ速さ（サンプルレート）なら、2回目からは作り直さない */
  const made = {};
  async function prepare(sr) {
    if (made[sr]) return made[sr];
    const bake = (sec, fn, ch = 2) => {
      const c = new OfflineAudioContext(ch, Math.ceil(sr * sec), sr);
      fn(c, c.destination);
      return c.startRendering();
    };
    const jobs = {};
    jobs.kick = bake(0.5, makeKick, 1);
    jobs.clap = Promise.all([0, 1].map(() => bake(0.25, makeClap, 1)));
    jobs.hatC = Promise.all([0, 1, 2].map(() => bake(0.06, (c, o) => makeHat(c, o, false), 1)));
    jobs.hatO = Promise.all([0, 1, 2].map(() => bake(0.2, (c, o) => makeHat(c, o, true), 1)));
    jobs.shaker = Promise.all([0, 1, 2].map(() => bake(0.09, makeShaker, 1)));
    const bassNotes = new Set();
    const arpNotes = new Set();
    Object.values(CH).forEach((ch) => {
      [0, 7, 12].forEach((iv) => bassNotes.add(ch.root + iv));
      arpSeq(ch).forEach((m) => arpNotes.add(m));
    });
    jobs.bass = {};
    bassNotes.forEach((m) => { jobs.bass[m] = bake(STEP * 2 + 0.4, (c, o) => makeBass(c, o, m), 1); });
    jobs.arp = {};
    arpNotes.forEach((m) => { jobs.arp[m] = bake(0.3, (c, o) => makeArp(c, o, m), 1); });
    jobs.pad = {}; jobs.keys = {}; jobs.stab = {};
    Object.entries(CH).forEach(([k, ch]) => {
      jobs.pad[k] = bake(PAD_LEN + 1.3, (c, o) => makePad(c, o, ch), 2);
      jobs.keys[k] = bake(2.8, (c, o) => makeKeys(c, o, ch), 2);
      jobs.stab[k] = bake(0.35, (c, o) => makeStab(c, o, ch), 1);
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
    made[sr] = S;
    return S;
  }

  /* ---------- 鳴らす仕組み ----------
     ctx（AudioContext か OfflineAudioContext）の上に、響き・やまびこ・音のまとめを組み立て、
     前もって作った音（S）を、決まった時刻に再生する */
  function build(ctx, out, S) {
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

    // 全体：低音を少し持ち上げ、軽く歪ませて太くし（サチュレーション）、音の大きさをそろえる（コンプレッサー）
    const bus = g(1);
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 200;
    lowShelf.gain.value = 5;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(1.6 * x) / Math.tanh(1.6);
    }
    shaper.curve = curve;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    const warm = ctx.createBiquadFilter(); // 高い音を少しおさえて、やわらかく
    warm.type = 'lowpass';
    warm.frequency.value = 9000;
    bus.connect(lowShelf).connect(shaper).connect(comp).connect(warm).connect(out);

    rev.connect(g(0.35)).connect(bus);

    // やまびこ（ディレイ）：付点8分
    const dly = ctx.createDelay(2);
    dly.delayTime.value = STEP * 3;
    const dlyLp = ctx.createBiquadFilter();
    dlyLp.type = 'lowpass';
    dlyLp.frequency.value = 2200;
    dly.connect(dlyLp).connect(g(0.38)).connect(dly);
    dlyLp.connect(g(0.5)).connect(bus);

    // 前もって作った音を、時刻 t に鳴らす
    function play(buf, t, o = {}) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      let node = s;
      if (o.filter) { node = node.connect(o.filter); }
      const a = g(o.gain == null ? 1 : o.gain);
      node = node.connect(a);
      if (o.endAt) { // 早めに小さくして終える
        a.gain.setValueAtTime(o.gain == null ? 1 : o.gain, t);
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
          a.gain.linearRampToValueAtTime(0.0001 + 0.05 * w * w * Math.max(fade, 0), t + x);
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
    let prog = PROGS[0];
    let bassShape = BASS[0];
    let stabShape = STABS[0];

    // 32 小節を1まとまりにして、どの楽器を鳴らすかを決める
    function part(bar) {
      const b = bar % 32;
      if (b < 4) return { kick: false, bass: false, hats: 'light', clap: false, stabs: false }; // はじまり
      if (b >= 20 && b < 24) return { kick: false, bass: false, hats: 'none', clap: false, stabs: true }; // 静かな部分
      if (b >= 24 && b < 26) return { kick: true, bass: true, hats: 'light', clap: false, stabs: true };
      return { kick: true, bass: true, hats: 'full', clap: true, stabs: b >= 8 };
    }

    // 和音のこもり具合を、32 小節かけてゆっくり変える
    function cutoffAt(bar) {
      const x = (bar % 32) / 32;
      return 650 + 900 * (0.5 - 0.5 * Math.cos(2 * Math.PI * x));
    }

    function playStep(step, bar, t) {
      const p = part(bar);
      const off = step % 2 === 1 ? SWING : 0;

      if (step === 0 && bar % 8 === 0 && bar > 0) {
        // 8 小節ごとに、和音の進み方・ベース・スタブの形を選び直す
        let n;
        do { n = Math.floor(Math.random() * PROGS.length); } while (n === progIdx);
        progIdx = n;
        prog = PROGS[n];
        bassShape = pick(BASS);
        stabShape = pick(STABS);
      }
      const key = prog[Math.floor((bar % 8) / 2)]; // 2 小節ごとに次の和音
      const ch = CH[key];

      if (step === 0) {
        if (bar % 2 === 0) {
          // やわらかい和音：こもり具合をゆっくり変える
          const pc = cutoffAt(bar) * 1.6;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.Q.value = 0.6;
          lp.frequency.setValueAtTime(pc, t);
          lp.frequency.linearRampToValueAtTime(pc * 1.3, t + PAD_LEN * 0.5);
          lp.frequency.linearRampToValueAtTime(pc, t + PAD_LEN);
          play(S.pad[key], t, { filter: lp, rev: 0.6 });
          play(S.keys[key], t, { dry: 0.9, rev: 0.5, dly: 0.12 });
        }
        if (bar % 8 === 0) atmos(t, BEAT * 32);
      }

      if (p.kick && step % 4 === 0) play(S.kick, t);
      if (p.clap && (step === 4 || step === 12)) play(pick(S.clap), t, { dry: 0.8, rev: 0.45 });
      if (p.hats !== 'none') {
        if (step % 4 === 2) play(pick(S.hatO), t + off, { gain: p.hats === 'full' ? 0.09 : 0.05, rev: 0.15 }); // 裏の開いたハイハット
        else if (p.hats === 'full' && step % 2 === 1) play(pick(S.hatC), t + off, { gain: 0.025 + Math.random() * 0.02, rev: 0.15 });
      }
      if (p.hats === 'full') play(pick(S.shaker), t + off, { gain: step % 2 === 1 ? 0.035 : 0.018, rev: 0.2, pan: 0.45 });
      if (p.bass) {
        bassShape.forEach(([s, iv, len]) => {
          if (s === step) play(S.bass[ch.root + iv], t + off, { endAt: t + off + STEP * len * 0.85 });
        });
      }
      if (p.stabs && stabShape.includes(step) && Math.random() < 0.85) {
        play(S.stab[key], t + off, { gain: 0.7 + Math.random() * 0.3, dry: 0.8, rev: 0.4, dly: 0.45 });
      }
      // エレクトリックピアノ風の和音：その次の小節の途中にも、弱く
      if (step === 6 && bar % 2 === 1 && Math.random() < 0.7) play(S.keys[key], t + off, { gain: 0.6, dry: 0.9, rev: 0.5, dly: 0.12 });
      // アルペジオ：盛り上がる部分だけ
      const b32 = bar % 32;
      if (((b32 >= 8 && b32 < 20) || b32 >= 26) && step % 2 === 0) {
        const m = arpSeq(ch)[step / 2];
        play(S.arp[m], t + off, { gain: 0.8 + Math.random() * 0.2, dry: 0.8, rev: 0.35, dly: 0.55, pan: step % 4 === 0 ? -0.5 : 0.5 });
      }
    }

    return { playStep };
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
  let volume = 0.5;
  let onBar = null;
  let starting = false;

  function schedule() {
    while (nextTime < ctx.currentTime + 0.2) {
      engine.playStep(step, bar, nextTime);
      nextTime += STEP;
      step++;
      if (step === 16) {
        step = 0;
        bar++;
        if (onBar) onBar(bar);
      }
    }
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
      const S = await prepare(ctx.sampleRate);
      await resumed;
      // 鳴らすたびに新しく組み立てる（前に鳴らした音が残らないように）
      if (sess) sess.disconnect();
      sess = ctx.createGain();
      sess.connect(vol);
      engine = build(ctx, sess, S);
      step = 0;
      bar = 0;
      nextTime = ctx.currentTime + 0.15;
      vol.gain.cancelScheduledValues(ctx.currentTime);
      vol.gain.setValueAtTime(0.0001, ctx.currentTime);
      vol.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.5); // ゆっくり大きくする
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

  /* 画面に戻ったときなどに、止められていたら動かし直す（タップのときに呼ぶ） */
  function wake() {
    if (ctx && timer && ctx.state !== 'running') ctx.resume();
  }

  function setVolume(v) {
    volume = v;
    if (ctx && timer) vol.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  }

  /* 確かめ用：音を鳴らさずに、秒数分の音を作って返す */
  async function render(seconds, sampleRate = 22050) {
    const S = await prepare(sampleRate);
    const off = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    const v = off.createGain();
    v.gain.value = volume;
    v.connect(off.destination);
    const e = build(off, v, S);
    let s = 0, b = 0;
    for (let t = 0.05; t < seconds; t += STEP) {
      e.playStep(s, b, t);
      s++;
      if (s === 16) { s = 0; b++; }
    }
    return off.startRendering();
  }

  return {
    start, stop, wake, setVolume, render, prepare,
    get playing() { return !!timer; },
    get state() { return ctx ? ctx.state : 'none'; },
    set onBar(fn) { onBar = fn; },
    BPM,
  };
})();
