/* Quadra Lab — motor de análise de golpes de tênis a partir de landmarks do MediaPipe Pose.
   Entrada: { fps, frames: [ { lm:[[x,y,vis]x33], w:[[x,y,z]x33] } | null ] }
   lm = coordenadas da imagem (0..1); w = coordenadas "de mundo" em metros, centradas no quadril. */
(function (g) {
  const I = { nose: 0, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = v => Math.hypot(v[0], v[1], v[2]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const deg = r => r * 180 / Math.PI;
  function ang(a, b, c) {
    const u = sub(a, b), v = sub(c, b), n = len(u) * len(v) || 1;
    return deg(Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n))));
  }
  const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const yaw = (a, b) => Math.atan2(b[2] - a[2], b[0] - a[0]);
  const pct = (arr, p) => { const s = arr.filter(x => x != null && isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;

  // preenche falhas curtas por interpolação linear
  function fill(fr) {
    const n = fr.length, out = fr.slice();
    let i = 0;
    while (i < n) {
      if (out[i]) { i++; continue; }
      let j = i; while (j < n && !out[j]) j++;
      const a = out[i - 1], b = out[j];
      if (a && b && j - i <= 6) {
        for (let k = i; k < j; k++) {
          const f = (k - i + 1) / (j - i + 1);
          out[k] = a.map((p, m) => p.map((v, q) => v + (b[m][q] - v) * f));
        }
      }
      i = j;
    }
    return out;
  }
  function smooth(fr) {
    return fr.map((f, i) => {
      if (!f) return null;
      const a = fr[i - 1] || f, b = fr[i + 1] || f;
      return f.map((p, m) => p.map((v, q) => (a[m][q] + 2 * v + b[m][q]) / 4));
    });
  }
  function speeds(fr, idx, dt) {
    return fr.map((f, i) => {
      const a = fr[i - 1], b = fr[i + 1];
      if (!f || !a || !b) return f ? 0 : null;
      return len(sub(b[idx], a[idx])) / (2 * dt);
    });
  }
  function peaks(s, thr, gap) {
    const c = [];
    for (let i = 1; i < s.length - 1; i++)
      if (s[i] != null && s[i] >= thr && s[i] >= (s[i - 1] || 0) && s[i] >= (s[i + 1] || 0)) c.push(i);
    c.sort((a, b) => s[b] - s[a]);
    const ok = [];
    // descarta picos próximos e bem mais lentos (volta à posição de espera)
    for (const i of c) if (ok.every(j => Math.abs(j - i) >= gap && !(Math.abs(j - i) < gap * 1.7 && s[j] > 1.6 * s[i]))) ok.push(i);
    return ok.sort((a, b) => a - b);
  }

  // métricas, faixas de referência (aproximadas) e dicas
  const MET = {
    rot: { l: 'Rotação dos ombros', u: '°', tol: 30 },
    xfac: { l: 'Separação ombro × quadril', u: '°', tol: 15 },
    elbow: { l: 'Cotovelo no contato', u: '°', tol: 25 },
    knee: { l: 'Flexão dos joelhos', u: '°', tol: 20 },
    contactH: { l: 'Altura do contato', u: '', tol: 0.35 },
    ext: { l: 'Extensão do braço', u: '%', tol: 0.2 },
    finish: { l: 'Altura da terminação', u: '', tol: 0.5 },
    lean: { l: 'Inclinação do tronco', u: '°', tol: 12 },
    prep: { l: 'Tempo de aceleração', u: 's', tol: 0.25 }
  };
  const REF = {
    Forehand: { rot: [70, 220], xfac: [15, 70], elbow: [100, 178], knee: [105, 155], contactH: [0.15, 1.05], ext: [0.72, 1.01], finish: [0.9, 3.5], lean: [0, 22], prep: [0.15, 0.6] },
    Backhand: { rot: [60, 220], xfac: [10, 70], elbow: [105, 181], knee: [105, 155], contactH: [0.1, 1.05], ext: [0.7, 1.01], finish: [0.8, 3.5], lean: [0, 22], prep: [0.15, 0.6] },
    Saque: { rot: [50, 260], knee: [95, 145], elbow: [145, 181], contactH: [1.8, 4.5], ext: [0.85, 1.01], prep: [0.2, 0.8] },
    Voleio: { rot: [0, 80], knee: [105, 160], elbow: [90, 170], contactH: [0.2, 1.4], ext: [0.6, 1.01], lean: [0, 25] }
  };
  const TIP = {
    rot: { lo: 'Gire mais os ombros na preparação: leve o ombro da frente até apontar para a bola. A rotação é o motor do golpe.', hi: 'Rotação exagerada: controle o giro para não atrasar a recuperação.', hiV: 'No voleio, encurte o movimento: bloqueie a bola com giro curto, sem "swing".' },
    xfac: { lo: 'Pouca separação entre ombro e quadril: gire o tronco além do quadril na preparação para "carregar a mola".', hi: 'Separação muito grande: cuidado com a lombar, gire o quadril junto.' },
    elbow: { lo: 'Braço muito dobrado no contato: afaste a bola do corpo e estenda mais o braço.', hi: 'Braço travado demais: mantenha uma leve flexão para controlar a raquete.', loS: 'No saque, estique totalmente o braço no contato: bata no ponto mais alto possível.' },
    knee: { lo: 'Flexão de joelho muito profunda: suba um pouco a base para ganhar mobilidade.', hi: 'Pernas quase retas: flexione os joelhos na preparação e empurre o chão para gerar força.', hiS: 'Dobre mais os joelhos na posição de troféu e empurre para cima no saque.' },
    contactH: { lo: 'Contato muito baixo: flexione as pernas e vá mais cedo à bola, entre a cintura e o peito.', hi: 'Contato alto demais: recue ou suba o golpe com top spin, ou ataque a bola mais cedo.', loS: 'Contato do saque baixo: jogue a bola mais alta e bata com o braço todo estendido.' },
    ext: { lo: 'Você bateu com a bola colada ao corpo: posicione-se mais longe e encontre a bola à frente.', hi: '' },
    finish: { lo: 'Terminação curta: complete o golpe passando a raquete por cima do ombro oposto.', hi: '' },
    lean: { lo: '', hi: 'Tronco muito inclinado no contato: mantenha a cabeça e o tronco estáveis para equilíbrio.' },
    prep: { lo: 'Aceleração muito curta/brusca: prepare antes e acelere de forma contínua.', hi: 'Preparação atrasada ou lenta: comece a preparar assim que identificar o lado da bola.' }
  };
  function tipFor(type, k, dir) {
    const t = TIP[k]; if (!t) return '';
    const suf = type === 'Saque' ? 'S' : type === 'Voleio' ? 'V' : '';
    return t[dir + suf] || t[dir] || '';
  }
  function heightLabel(h) {
    if (h == null) return '–';
    if (h < 0.15) return 'abaixo da cintura';
    if (h < 0.55) return 'na cintura';
    if (h < 1.0) return 'na altura do peito';
    if (h < 1.5) return 'na altura do ombro';
    return 'acima da cabeça';
  }

  function grade(type, m) {
    const ref = REF[type], parts = [], tips = [], status = {};
    for (const k in ref) {
      const v = m[k]; if (v == null || !isFinite(v)) continue;
      const [lo, hi] = ref[k], tol = MET[k].tol;
      const d = v < lo ? lo - v : v > hi ? v - hi : 0;
      const sc = Math.max(0, 1 - d / tol); parts.push(sc);
      status[k] = d === 0 ? 'ok' : v < lo ? 'lo' : 'hi';
      if (d > 0) { const t = tipFor(type, k, status[k]); if (t) tips.push({ k, t, w: 1 - sc }); }
    }
    tips.sort((a, b) => b.w - a.w);
    return { status, tips, score: Math.round(100 * mean(parts)) };
  }

  function analyze(data, opts) {
    opts = opts || {};
    const fps = data.fps, dt = 1 / fps;
    const W = smooth(fill(data.frames.map(f => f && f.w)));
    const sR = speeds(W, I.rw, dt), sL = speeds(W, I.lw, dt);
    let hand = opts.hand;
    if (!hand || hand === 'auto') hand = pct(sR, 0.97) >= pct(sL, 0.97) ? 'R' : 'L';
    const D = hand === 'R' ? { w: I.rw, e: I.re, s: I.rs, h: I.rh, ow: I.lw, oh: I.lh } : { w: I.lw, e: I.le, s: I.ls, h: I.lh, ow: I.rw, oh: I.rh };
    const s = hand === 'R' ? sR : sL;
    const thr = Math.max(opts.minSpeed || 3.0, 0.45 * pct(s, 0.98));
    const pk = peaks(s, thr, Math.round(0.9 * fps));
    const at = (i) => W[Math.max(0, Math.min(W.length - 1, i))];
    const hgt = (f, idx) => { const hip = mid(f[I.lh], f[I.rh])[1], sh = mid(f[I.ls], f[I.rs])[1]; return (hip - f[idx][1]) / ((hip - sh) || 1e-6); };
    const range = (a, b) => { const r = []; for (let i = Math.max(0, a); i <= Math.min(W.length - 1, b); i++) if (W[i]) r.push(i); return r; };
    const F = x => Math.round(x * fps);

    const strokes = [];
    for (const c of pk) {
      const f = W[c]; if (!f) continue;
      // lado: posição do punho em relação ao eixo do quadril durante o backswing
      const side = mean(range(c - F(0.7), c - F(0.12)).concat([c]).map(i => {
        const q = W[i], hm = mid(q[I.lh], q[I.rh]);
        const ax = sub(q[D.h], q[D.oh]); const n = Math.hypot(ax[0], ax[2]) || 1;
        const r = sub(q[D.w], hm); return (r[0] * ax[0] + r[2] * ax[2]) / n;
      }));
      const highest = Math.max(...range(c - F(0.3), c + F(0.1)).map(i => hgt(W[i], D.w)));
      let path = 0; const pr = range(c - F(0.5), c + F(0.3));
      for (let k = 1; k < pr.length; k++) path += len(sub(W[pr[k]][D.w], W[pr[k - 1]][D.w]));
      let type = highest > 1.7 ? 'Saque' : path < 0.9 ? 'Voleio' : side >= 0 ? 'Forehand' : 'Backhand';
      const twoHand = len(sub(f[D.w], f[D.ow])) < 0.2;
      // momentos
      const pre = range(c - F(1.2), c - F(0.08));
      let b = pre.length ? pre[0] : c; for (const i of pre) if ((s[i] ?? 9) < (s[b] ?? 9)) b = i;
      const win = range(c - F(1.0), c + F(0.6));
      let ys = win.map(i => yaw(W[i][I.ls], W[i][I.rs]));
      for (let k = 1; k < ys.length; k++) ys[k] = ys[k - 1] + wrapPi(ys[k] - ys[k - 1]);
      const rot = ys.length ? deg(Math.max(...ys) - Math.min(...ys)) : null;
      const xfac = Math.max(0, ...range(c - F(1.0), c).map(i => Math.abs(deg(wrapPi(yaw(W[i][I.ls], W[i][I.rs]) - yaw(W[i][I.lh], W[i][I.rh]))))));
      const knee = Math.min(...range(c - F(1.0), c).map(i => (ang(W[i][I.lh], W[i][I.lk], W[i][I.la]) + ang(W[i][I.rh], W[i][I.rk], W[i][I.ra])) / 2));
      const upper = len(sub(f[D.s], f[D.e])) + len(sub(f[D.e], f[D.w]));
      const torso = sub(mid(f[I.ls], f[I.rs]), mid(f[I.lh], f[I.rh]));
      const m = {
        speed: s[c] * 3.6,
        rot, xfac,
        elbow: ang(f[D.s], f[D.e], f[D.w]),
        knee: isFinite(knee) ? knee : null,
        contactH: hgt(f, D.w),
        ext: len(sub(f[D.w], f[D.s])) / (upper || 1),
        finish: Math.max(...range(c, c + F(0.7)).map(i => hgt(W[i], D.w))),
        lean: deg(Math.acos(Math.min(1, Math.abs(torso[1]) / (len(torso) || 1)))),
        prep: (c - b) / fps
      };
      const { status, tips, score } = grade(type, m);
      strokes.push({ i: c, t: c / fps, tb: b / fps, type, twoHand, side, m, status, tips, score });
    }
    strokes.forEach((x, n) => x.n = n + 1);
    return { hand, fps, speed: s.map(v => v == null ? null : v * 3.6), strokes, summary: summarize(strokes, data.frames.length / fps, data.frames.filter(Boolean).length / data.frames.length) };
  }

  function summarize(strokes, dur, coverage) {
    const types = ['Forehand', 'Backhand', 'Saque', 'Voleio'];
    const by = {};
    for (const t of types) {
      const a = strokes.filter(x => x.type === t); if (!a.length) continue;
      const sp = a.map(x => x.m.speed), mu = mean(sp);
      const sd = Math.sqrt(mean(sp.map(v => (v - mu) ** 2)));
      const ch = a.map(x => x.m.contactH), chm = mean(ch), chsd = Math.sqrt(mean(ch.map(v => (v - chm) ** 2)));
      const cons = a.length > 1 ? Math.max(0, Math.round(100 * (1 - 0.5 * sd / (mu || 1) - 0.5 * Math.min(1, chsd / 0.5)))) : null;
      const focus = {};
      a.forEach(x => x.tips.forEach(tp => { focus[tp.k] = (focus[tp.k] || 0) + tp.w; }));
      const fk = Object.keys(focus).sort((p, q) => focus[q] - focus[p])[0];
      by[t] = { n: a.length, avg: mu, max: Math.max(...sp), score: Math.round(mean(a.map(x => x.score))), cons, focus: fk ? { k: fk, t: tipFor(t, fk, a.find(x => x.status[fk] && x.status[fk] !== 'ok').status[fk]), share: a.filter(x => x.status[fk] && x.status[fk] !== 'ok').length / a.length } : null };
    }
    const sorted = strokes.slice().sort((a, b) => (b.score - a.score) || (b.m.speed - a.m.speed));
    return {
      dur, coverage, n: strokes.length, by,
      max: strokes.length ? Math.max(...strokes.map(x => x.m.speed)) : 0,
      score: strokes.length ? Math.round(mean(strokes.map(x => x.score))) : 0,
      best: sorted[0] ? sorted[0].n : null,
      worst: sorted.length > 1 ? sorted[sorted.length - 1].n : null,
      rate: dur > 0 ? strokes.length / (dur / 60) : 0
    };
  }

  g.QL = { analyze, grade, summarize, MET, REF, heightLabel, I };
})(typeof window !== 'undefined' ? window : globalThis);
