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
    prep: { l: 'Tempo de aceleração', u: 's', tol: 0.25 },
    base: { l: 'Base no contato', u: 'rq', tol: 0.4 },
    baseHold: { l: 'Base sustentada', u: '%', tol: 45 }
  };
  const REF = {
    Forehand: { base: [1.0, 2.6], baseHold: [70, 100], rot: [70, 220], xfac: [15, 70], elbow: [100, 178], knee: [105, 155], contactH: [0.15, 1.05], ext: [0.72, 1.01], finish: [0.9, 3.5], lean: [0, 22], prep: [0.15, 0.6] },
    Backhand: { base: [1.0, 2.6], baseHold: [70, 100], rot: [60, 220], xfac: [10, 70], elbow: [105, 181], knee: [105, 155], contactH: [0.1, 1.05], ext: [0.7, 1.01], finish: [0.8, 3.5], lean: [0, 22], prep: [0.15, 0.6] },
    Saque: { rot: [50, 260], knee: [95, 145], elbow: [145, 181], contactH: [1.8, 4.5], ext: [0.85, 1.01], prep: [0.2, 0.8] },
    Voleio: { base: [0.9, 2.6], rot: [0, 80], knee: [105, 160], elbow: [90, 170], contactH: [0.2, 1.4], ext: [0.6, 1.01], lean: [0, 25] }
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
    base: { lo: 'Base estreita no contato: abra os pés pelo menos uma raquete de distância (uma linha de um pé ao outro).', hi: 'Base larga demais: encurte um pouco para conseguir girar e recuperar.' },
    baseHold: { lo: 'Sustente a base aberta (uma raquete entre os pés) durante todo o deslocamento: do split step até depois do contato.', hi: '' },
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

  /* A IA de pose às vezes troca esquerda/direita quando o jogador gira (muito comum filmando de costas).
     1) descobre se a câmera está atrás ou na frente do jogador (maioria dos quadros);
     2) desfaz a troca nos quadros que discordam. */
  const PAIRS = [[1,4],[2,5],[3,6],[7,8],[9,10],[11,12],[13,14],[15,16],[17,18],[19,20],[21,22],[23,24],[25,26],[27,28],[29,30],[31,32]];
  function fixView(frames) {
    let back = 0, tot = 0;
    frames.forEach(f => { if (f) { tot++; if (f.lm[I.rs][0] > f.lm[I.ls][0]) back++; } });
    const isBack = tot ? back / tot >= 0.5 : true;
    const out = frames.map(f => {
      if (!f) return null;
      const flip = (f.lm[I.rs][0] > f.lm[I.ls][0]) !== isBack && Math.abs(f.lm[I.rs][0] - f.lm[I.ls][0]) > 0.01;
      if (!flip) return f;
      const lm = f.lm.slice(), w = f.w.slice();
      for (const [x, y] of PAIRS) { [lm[x], lm[y]] = [lm[y], lm[x]]; [w[x], w[y]] = [w[y], w[x]]; }
      return { lm, w };
    });
    return { view: isBack ? 'costas' : 'frente', frames: out };
  }
  // posição lateral do punho na imagem: + = lado do braço que bate, − = cruzou o corpo; h = altura (0 quadril, 1 ombro)
  function lateral(frames, D) {
    return frames.map(f => {
      if (!f) return null; const L = f.lm;
      const ax = [L[D.s][0] - L[D.os][0], L[D.s][1] - L[D.os][1]], sw = Math.hypot(ax[0], ax[1]) || 1e-3;
      const mx = (L[I.ls][0] + L[I.rs][0]) / 2, my = (L[I.ls][1] + L[I.rs][1]) / 2;
      const hx = (L[I.lh][0] + L[I.rh][0]) / 2, hy = (L[I.lh][1] + L[I.rh][1]) / 2, tor = Math.hypot(mx - hx, my - hy) || 1e-3;
      const sc = Math.max(sw, 0.45 * tor), r = [L[D.w][0] - mx, L[D.w][1] - my];
      return { p: Math.max(-4, Math.min(4, (r[0] * ax[0] + r[1] * ax[1]) / sw / sc)), h: (hy - L[D.w][1]) / tor, x: L[D.w][0] / tor, y: L[D.w][1] / tor };
    });
  }
  const med5 = (G, k) => G.map((g, i) => { if (!g) return null; const a = [-2, -1, 0, 1, 2].map(o => G[i + o]).filter(Boolean).map(x => x[k]).sort((x, y) => x - y); return a[a.length >> 1]; });

  function analyze(data, opts) {
    opts = opts || {};
    const fps = data.fps, dt = 1 / fps;
    const fv = fixView(data.frames);
    const W = smooth(fill(fv.frames.map(f => f && f.w)));
    const sR = speeds(W, I.rw, dt), sL = speeds(W, I.lw, dt);
    let hand = opts.hand;
    if (!hand || hand === 'auto') hand = pct(sR, 0.97) >= pct(sL, 0.97) ? 'R' : 'L';
    const D = hand === 'R' ? { w: I.rw, e: I.re, s: I.rs, h: I.rh, ow: I.lw, oh: I.lh, os: I.ls } : { w: I.lw, e: I.le, s: I.ls, h: I.lh, ow: I.rw, oh: I.rh, os: I.rs };
    const s = hand === 'R' ? sR : sL;
    // base: distância entre os tornozelos em "raquetes" (68,6 cm), usando a perna do próprio jogador como régua
    const legs = []; W.forEach(f => { if (f) legs.push((len(sub(f[I.lh], f[I.lk])) + len(sub(f[I.lk], f[I.la])) + len(sub(f[I.rh], f[I.rk])) + len(sub(f[I.rk], f[I.ra]))) / 2); });
    legs.sort((a, b) => a - b);
    const leg = legs.length ? legs[legs.length >> 1] : 0.86, H_ = opts.height || 1.75, baseK = leg * 0.686 / (0.49 * H_);
    const baseAt = i => { const f = W[i]; return f ? Math.hypot(f[I.la][0] - f[I.ra][0], f[I.la][2] - f[I.ra][2]) / baseK : null; };
    const at = (i) => W[Math.max(0, Math.min(W.length - 1, i))];
    const hgt = (f, idx) => { const hip = mid(f[I.lh], f[I.rh])[1], sh = mid(f[I.ls], f[I.rs])[1]; return (hip - f[idx][1]) / ((hip - sh) || 1e-6); };
    const range = (a, b) => { const r = []; for (let i = Math.max(0, a); i <= Math.min(W.length - 1, b); i++) if (W[i]) r.push(i); return r; };
    const F = x => Math.round(x * fps);

    // 1) golpes encontrados pela terminação: punho sobe acima do peito depois de cruzar a frente do corpo
    const G = lateral(fv.frames, D), P = med5(G, 'p'), H = med5(G, 'h');
    const vel = G.map((g, i) => { const a = G[i - 1], b = G[i + 1]; return g && a && b ? Math.hypot(b.x - a.x, b.y - a.y) / (2 * dt) : 0; });
    const velM = vel.map((v, i) => { const w = vel.slice(Math.max(0, i - 2), i + 3).sort((x, y) => x - y); return w[w.length >> 1]; });
    const cand = [];
    for (let i = 1; i < H.length - 1; i++) {
      if (H[i] == null || H[i] < 0.55 || Math.abs(P[i]) < 0.4) continue;
      const w = H.slice(Math.max(0, i - F(0.25)), i + F(0.25) + 1).filter(x => x != null);
      if (H[i] >= Math.max(...w)) cand.push({ f: i, sc: H[i] });
    }
    // 2) golpes baixos (slice, voleio): pico de velocidade do punho com troca de lado
    const vthr = Math.max(2.5, 0.5 * pct(vel, 0.98));
    for (let i = F(0.3); i < vel.length - F(0.3); i++) {
      if (vel[i] < vthr || vel[i] < vel[i - 1] || vel[i] < vel[i + 1] || P[i - F(0.3)] == null || P[i + F(0.3)] == null) continue;
      const dp = P[i + F(0.3)] - P[i - F(0.3)];
      if (Math.abs(dp) >= 1.2) cand.push({ f: Math.min(vel.length - 1, i + F(0.15)), sc: 0.3, low: true, dir: Math.sign(dp) });
    }
    cand.sort((a, b) => b.sc - a.sc);
    const ev = []; for (const c of cand) if (ev.every(e => Math.abs(e.f - c.f) >= F(0.9))) ev.push(c);
    ev.sort((a, b) => a.f - b.f);
    // preparação alta (backhand de uma mão leva a raquete por cima do ombro oposto; forehand com laço alto, o contrário)
    // parece uma terminação do lado oposto. Duas "terminações" de lados opostos a menos de 1,8 s = preparação + golpe.
    const sideOf = e => e.low ? e.dir : P[e.f];
    const ev2 = [];
    for (const e of ev) {
      const prev = ev2[ev2.length - 1];
      if (prev && !prev.merged && Math.sign(sideOf(prev)) !== Math.sign(sideOf(e)) && e.f - prev.f <= F(1.8)) { ev2.pop(); e.from = prev.f; e.merged = true; }
      ev2.push(e);
    }

    const strokes = [];
    for (const e of ev2) {
      // contato = momento de maior velocidade do punho antes da terminação
      let c = -1; for (let i = Math.max(1, e.from != null ? Math.max(e.from + F(0.15), e.f - F(1.0)) : e.f - F(0.7)); i <= e.f - (e.low ? 0 : F(0.05)); i++) if (W[i] && (c < 0 || vel[i] > vel[c])) c = i;
      if (c < 0 || !W[c]) continue;
      // contato = pico de velocidade do punho (conferido quadro a quadro de costas e de lado: erro de até ~0,1 s)
      if (!W[c]) continue;
      // terminação: quando o punho praticamente para depois do contato, entre 0,35 e 0,55 s depois dele
      let fin = Math.min(vel.length - 1, c + F(0.55));
      for (let i = c + F(0.35); i <= c + F(0.55) && i < vel.length; i++) if (velM[i] != null && velM[i] < 0.2 * vel[c]) { fin = i; break; }
      const f = W[c];
      const side = e.low ? e.dir : P[e.f];
      const highest = Math.max(...range(c - F(0.3), c + F(0.1)).map(i => hgt(W[i], D.w)));
      let path = 0; const pr = range(c - F(0.5), c + F(0.3));
      for (let k = 1; k < pr.length; k++) path += len(sub(W[pr[k]][D.w], W[pr[k - 1]][D.w]));
      // tipo: na preparação do backhand (uma ou duas mãos) a mão livre segura a raquete, punhos juntos;
      // no forehand a mão livre aponta a bola, punhos longe. Quando não é claro, vale o lado da terminação.
      const seps = []; for (let i = c - F(0.6); i <= c - F(0.2); i++) { const g = fv.frames[i]; if (!g) continue; const L = g.lm, tor = Math.hypot((L[I.ls][0] + L[I.rs][0] - L[I.lh][0] - L[I.rh][0]) / 2, (L[I.ls][1] + L[I.rs][1] - L[I.lh][1] - L[I.rh][1]) / 2) || 1e-3; seps.push(Math.hypot(L[D.w][0] - L[D.ow][0], L[D.w][1] - L[D.ow][1]) / tor); }
      seps.sort((a, b) => a - b); const sep = seps.length ? seps[seps.length >> 1] : null;
      const lr = sep != null && sep >= 2.2 ? 'Forehand' : sep != null && sep <= 0.85 ? 'Backhand' : side < 0 ? 'Forehand' : 'Backhand';
      let type = highest > 2.0 ? 'Saque' : path < 0.6 ? 'Voleio' : lr;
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
        speed: s[c] * 3.6,   // uso interno (comparar golpes entre si); não é a velocidade da bola
        rot, xfac,
        elbow: ang(f[D.s], f[D.e], f[D.w]),
        knee: isFinite(knee) ? knee : null,
        contactH: hgt(f, D.w),
        ext: len(sub(f[D.w], f[D.s])) / (upper || 1),
        finish: Math.max(...range(c, c + F(0.7)).map(i => hgt(W[i], D.w))),
        lean: deg(Math.acos(Math.min(1, Math.abs(torso[1]) / (len(torso) || 1)))),
        prep: (c - b) / fps,
        base: baseAt(c),
        baseHold: (() => { const r = range(c - F(1.0), fin).map(baseAt).filter(x => x != null); return r.length ? 100 * r.filter(x => x >= 1).length / r.length : null; })()
      };
      if (type === 'Saque') { m.base = null; m.baseHold = null; }
      // medidas que a câmera não enxerga direito ficam de fora (melhor não dizer nada do que dizer errado)
      m.prep = null;   // tempo de preparação: não dá para medir com confiança só pela pose
      if (fv.view === 'costas' && type === 'Forehand') { m.elbow = null; m.ext = null; m.contactH = null; }   // de costas, o corpo esconde o braço no contato do forehand
      const { status, tips, score } = grade(type, m);
      strokes.push({ pk: vel[c], ef: e.f / fps, low: !!e.low, mg: !!e.merged, i: c, t: c / fps, tb: b / fps, tf: fin / fps, type, twoHand, side, m, status, tips, score });
    }
    // golpe de verdade tem o punho rápido em relação ao próprio corpo; preparação, baixar a raquete e caminhar não
    { const rel = fv.frames.map(g => { if (!g) return null; const L = g.lm, tor = Math.hypot((L[I.ls][0] + L[I.rs][0] - L[I.lh][0] - L[I.rh][0]) / 2, (L[I.ls][1] + L[I.rs][1] - L[I.lh][1] - L[I.rh][1]) / 2) || 1e-3; return [(L[D.w][0] - (L[I.ls][0] + L[I.rs][0]) / 2) / tor, (L[D.w][1] - (L[I.ls][1] + L[I.rs][1]) / 2) / tor]; });
      const rv = rel.map((r, i) => { const a = rel[i - 1], b = rel[i + 1]; return r && a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0; });
      strokes.forEach(x => { let m = 0; for (let i = x.i - 6; i <= x.i + 2; i++) m = Math.max(m, rv[i] || 0); x.rk = m; });
      const rs = strokes.map(x => x.rk).sort((a, b) => a - b), ref = rs.length ? rs[Math.floor(0.8 * (rs.length - 1))] : 0;
      for (let k = strokes.length - 1; k >= 0; k--) if (strokes.length > 3 && strokes[k].rk < 0.45 * ref) strokes.splice(k, 1); }
    // movimentos lentos (aquecimento, gestos, caminhar com a raquete) não são golpes: fica de fora o que tiver menos de 35% da velocidade dos golpes fortes
    { const pks = strokes.map(x => x.pk).sort((a, b) => a - b), ref = pks.length ? pks[Math.floor(0.8 * (pks.length - 1))] : 0;
      for (let k = strokes.length - 1; k >= 0; k--) if (strokes.length > 3 && strokes[k].pk < 0.35 * ref) strokes.splice(k, 1); }
    // "chicote": pico de velocidade do punho ÷ pico do cotovelo perto do contato (só informativo, fora da nota)
    const ispd = j => fv.frames.map((f, i) => { const a = fv.frames[i - 2], b = fv.frames[i + 2]; return a && b ? Math.hypot(b.lm[j][0] - a.lm[j][0], b.lm[j][1] - a.lm[j][1]) : null; });
    const md = a => a.map((v, i) => { const w = a.slice(Math.max(0, i - 2), i + 3).filter(x => x != null).sort((x, y) => x - y); return w.length ? w[w.length >> 1] : null; });
    const ve = md(ispd(D.e)), vw = md(ispd(D.w));
    const pk = (a, lo, hi) => { let k = -1; for (let i = Math.max(0, lo); i <= Math.min(a.length - 1, hi); i++) if (a[i] != null && (k < 0 || a[i] > a[k])) k = i; return k; };
    for (const x of strokes) { const e = pk(ve, x.i - F(0.6), x.i + F(0.15)), w = pk(vw, x.i - F(0.6), x.i + F(0.15)); x.whip = e >= 0 && w >= 0 && ve[e] > 0 ? Math.round(10 * vw[w] / ve[e]) / 10 : null; }
    strokes.forEach((x, n) => x.n = n + 1);
    return { hand, view: fv.view, baseK, fps, speed: s.map(v => v == null ? null : v * 3.6), strokes, summary: summarize(strokes, data.frames.length / fps, data.frames.filter(Boolean).length / data.frames.length) };
  }

  function summarize(strokes, dur, coverage) {
    const types = ['Forehand', 'Backhand', 'Saque', 'Voleio'];
    const by = {};
    for (const t of types) {
      const a = strokes.filter(x => x.type === t); if (!a.length) continue;
      const sp = a.map(x => x.m.speed), mu = mean(sp);
      // consistência: golpes parecidos entre si (nota e altura da terminação estáveis)
      const sc = a.map(x => x.score), scm = mean(sc), scsd = Math.sqrt(mean(sc.map(v => (v - scm) ** 2)));
      const fi = a.map(x => x.m.finish).filter(v => v != null && isFinite(v)), fim = mean(fi), fisd = Math.sqrt(mean(fi.map(v => (v - fim) ** 2)));
      const cons = a.length > 1 ? Math.max(0, Math.round(100 * (1 - 0.5 * Math.min(1, scsd / 25) - 0.5 * Math.min(1, fisd / 0.6)))) : null;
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

  g.QL = { analyze, grade, summarize, MET, REF, heightLabel, I, fixView };
})(typeof window !== 'undefined' ? window : globalThis);
