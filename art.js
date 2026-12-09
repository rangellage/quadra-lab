/* Quadra Lab — ilustrações em SVG (quadra rápida azul, figura branca, destaque amarelo-bola) */
(function (g) {
  const BLUE = '#1d3f8f', DEEP = '#0f2a66', GREEN = '#2f7a3c', BALL = '#a3e03b', W = '#fff';
  const ball = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${BALL}"/><path d="M${x - r * .8} ${y - r * .5}q${r * .7} ${r * .5} ${r * .3} ${r * 1.4}M${x + r * .8} ${y + r * .5}q${-r * .7} ${-r * .5} ${-r * .3} ${-r * 1.4}" stroke="${W}" stroke-width="${r * .22}" fill="none"/>`;
  const arc = (cx, cy, r, a0, a1, col = BALL, w = 2.5) => {
    const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1), large = Math.abs(a1 - a0) > 180 ? 1 : 0, sw = a1 > a0 ? 1 : 0;
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${large} ${sw} ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  };
  const txt = (x, y, s, size = 9, col = W, anchor = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" font-family="Barlow,sans-serif" font-weight="600" fill="${col}" text-anchor="${anchor}">${s}</text>`;

  // figura de palito a partir de articulações; hl = articulações cujo osso fica amarelo
  const BONES = [['ls', 'rs'], ['ls', 'le'], ['le', 'lw'], ['rs', 're'], ['re', 'rw'], ['ls', 'lh'], ['rs', 'rh'], ['lh', 'rh'], ['lh', 'lk'], ['lk', 'la'], ['rh', 'rk'], ['rk', 'ra']];
  function figure(j, hl = [], scale = 1) {
    let s = '';
    for (const [a, b] of BONES) {
      const on = hl.includes(a) && hl.includes(b);
      s += `<line x1="${j[a][0]}" y1="${j[a][1]}" x2="${j[b][0]}" y2="${j[b][1]}" stroke="${on ? BALL : W}" stroke-width="${(on ? 4 : 3) * scale}" stroke-linecap="round"/>`;
    }
    s += `<circle cx="${j.h[0]}" cy="${j.h[1]}" r="${7 * scale}" fill="${W}"/>`;
    for (const k of ['ls', 'rs', 'le', 're', 'lw', 'rw', 'lh', 'rh', 'lk', 'rk']) s += `<circle cx="${j[k][0]}" cy="${j[k][1]}" r="${2.2 * scale}" fill="${hl.includes(k) ? BALL : W}"/>`;
    if (j.rk2) s += '';
    return s;
  }
  const racket = (x, y, ang, sc = 1) => `<g transform="translate(${x} ${y}) rotate(${ang}) scale(${sc})"><line x1="0" y1="0" x2="12" y2="0" stroke="#1b2a44" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="0" rx="10" ry="7" fill="none" stroke="#1b2a44" stroke-width="2.4"/><path d="M15 -4h14M14 0h16M15 4h14M19 -6v12M22 -7v14M25 -6v12" stroke="#1b2a44" stroke-width=".6" opacity=".7"/></g>`;
  const base = () => ({ h: [60, 18], ls: [48, 32], rs: [72, 32], le: [40, 50], lw: [36, 66], re: [86, 46], rw: [102, 54], lh: [53, 70], rh: [67, 70], lk: [48, 98], rk: [72, 98], la: [44, 128], ra: [78, 128] });
  const frame = (inner, vb = '0 0 120 140') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img"><rect x="0" y="0" width="100%" height="100%" rx="10" fill="${BLUE}"/>${inner}</svg>`;

  const METRIC = {
    base() { const j = base(); j.la = [30, 130]; j.ra = [90, 130]; j.lk = [40, 102]; j.rk = [80, 102];
      return frame(figure(j, ['lh', 'lk', 'la', 'rh', 'rk', 'ra']) + `<line x1="30" x2="90" y1="136" y2="136" stroke="${BALL}" stroke-width="4" stroke-linecap="round"/>` + txt(60, 128, '1 raquete', 9, BALL)); },
    baseHold() { const j = base(); j.la = [32, 130]; j.ra = [88, 130]; j.lk = [42, 102]; j.rk = [78, 102];
      return frame(figure(j, ['la', 'ra']) + `<line x1="32" x2="88" y1="136" y2="136" stroke="${BALL}" stroke-width="4" stroke-linecap="round"/>` + txt(60, 16, 'split step → fim', 9, BALL)); },
    elbow() { const j = base(); return frame(figure(j, ['rs', 're', 'rw']) + arc(86, 46, 11, 200, 390) + racket(102, 54, -20, .8) + txt(92, 72, 'ângulo', 9, BALL)); },
    knee() { const j = base(); j.lh = [52, 76]; j.rh = [68, 76]; j.lk = [40, 100]; j.rk = [80, 100]; j.la = [44, 130]; j.ra = [78, 130]; j.ls = [48, 38]; j.rs = [72, 38]; j.h = [60, 24]; j.le = [40, 56]; j.re = [86, 52]; j.lw = [36, 72]; j.rw = [102, 60];
      return frame(figure(j, ['lh', 'lk', 'la', 'rh', 'rk', 'ra']) + arc(40, 100, 9, 250, 450) + arc(80, 100, 9, 90, 290) + txt(60, 112, 'flexão', 9, BALL)); },
    contactH() { const j = base(); let s = '';
      [['ombro', 32], ['peito', 48], ['cintura', 70]].forEach(([l, y]) => { s += `<line x1="6" x2="114" y1="${y}" y2="${y}" stroke="${W}" stroke-dasharray="3 3" opacity=".45"/>` + txt(8, y - 3, l, 8, W, 'start'); });
      return frame(s + figure(j, ['rs', 're', 'rw']) + ball(108, 50, 5)); },
    ext() { const j = base(); j.re = [88, 38]; j.rw = [106, 42];
      return frame(figure(j, ['rs', 're', 'rw']) + `<line x1="72" y1="26" x2="106" y2="34" stroke="${BALL}" stroke-width="2" stroke-dasharray="3 2"/>` + txt(92, 24, 'alcance', 9, BALL) + ball(112, 44, 5)); },
    finish() { const j = base(); j.re = [56, 22]; j.rw = [42, 12]; j.le = [44, 44]; j.lw = [58, 48];
      return frame(`<path d="M104 62Q100 30 46 10" stroke="${BALL}" stroke-width="2.5" fill="none" stroke-dasharray="4 3"/><path d="M46 10l8 -1l-4 7z" fill="${BALL}"/>` + figure(j, ['rs', 're', 'rw']) + racket(42, 12, 200, .8) + txt(92, 82, 'termina alto', 9, BALL)); },
    lean() { const j = base(); j.h = [72, 20]; j.ls = [60, 33]; j.rs = [82, 35]; j.le = [52, 52]; j.lw = [48, 68]; j.re = [94, 50]; j.rw = [106, 60];
      return frame(`<line x1="60" y1="8" x2="60" y2="74" stroke="${W}" stroke-dasharray="3 3" opacity=".6"/><line x1="60" y1="70" x2="71" y2="34" stroke="${BALL}" stroke-width="3"/>` + figure(j, []) + arc(60, 70, 22, 270, 287) + txt(88, 84, 'inclinação', 9, BALL)); },
    rot() { // vista de cima
      return frame(`${txt(60, 16, 'visto de cima', 9)}<circle cx="60" cy="74" r="8" fill="${W}"/><line x1="30" y1="74" x2="90" y2="74" stroke="${W}" stroke-width="4" stroke-linecap="round" opacity=".45"/><line x1="38" y1="50" x2="82" y2="98" stroke="${BALL}" stroke-width="4" stroke-linecap="round"/>` + arc(60, 74, 30, 180, 228) + `<path d="M37 52l-1 -8l7 4z" fill="${BALL}"/>` + txt(60, 126, 'giro dos ombros', 9, BALL)); },
    xfac() {
      return frame(`${txt(60, 16, 'visto de cima', 9)}<circle cx="60" cy="74" r="8" fill="${W}"/><line x1="32" y1="74" x2="88" y2="74" stroke="#8fd0ff" stroke-width="5" stroke-linecap="round"/><line x1="36" y1="56" x2="84" y2="92" stroke="${BALL}" stroke-width="4" stroke-linecap="round"/>` + arc(60, 74, 24, 180, 217) + txt(14, 92, 'quadril', 9, '#8fd0ff', 'start') + txt(100, 108, 'ombros', 9, BALL) + txt(60, 126, 'a "mola"', 9, BALL)); },
    prep() {
      return frame(`<path d="M12 104C34 104 44 100 56 88S80 30 92 30S104 70 110 96" stroke="${BALL}" stroke-width="3" fill="none"/><line x1="12" y1="112" x2="110" y2="112" stroke="${W}" opacity=".6"/><circle cx="52" cy="92" r="4" fill="${W}"/><circle cx="92" cy="30" r="4" fill="${W}"/>` + txt(52, 124, 'prepara', 9) + txt(92, 124, 'contato', 9) + `<line x1="52" y1="104" x2="92" y2="104" stroke="${W}" stroke-width="1.5" stroke-dasharray="2 2"/>` + txt(72, 100, 'tempo', 9, BALL) + txt(60, 18, 'velocidade do punho', 9)); }
  };

  // quadra vista de cima com posições do celular
  function film() {
    const court = `<rect x="70" y="20" width="180" height="250" fill="${BLUE}" stroke="${W}" stroke-width="2.5"/><path d="M92 20v250M228 20v250M92 82h136M92 208h136M160 82v126" stroke="${W}" stroke-width="1.6" fill="none"/><line x1="62" y1="145" x2="258" y2="145" stroke="${W}" stroke-width="3"/><line x1="62" y1="145" x2="258" y2="145" stroke="#1b2a44" stroke-width="1" stroke-dasharray="2 2"/>`;
    const phone = (x, y, rot, lab, lx, ly) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0L-38 -70L38 -70Z" fill="${BALL}" opacity=".22"/><rect x="-8" y="-4" width="16" height="10" rx="2" fill="#0f1a2a" stroke="${BALL}" stroke-width="2"/></g>` + txt(lx, ly, lab, 12, '#0f1a2a');
    return `<svg viewBox="0 0 320 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Onde colocar o celular"><rect width="320" height="340" rx="14" fill="${GREEN}"/>${court}<circle cx="160" cy="258" r="9" fill="${W}"/>${ball(176, 240, 5)}` +
      `<g transform="translate(160 318)"><path d="M0 0L-46 -60L46 -60Z" fill="${BALL}" opacity=".28"/><rect x="-11" y="-6" width="22" height="13" rx="2" fill="#0f1a2a" stroke="${BALL}" stroke-width="2.4"/></g>` + txt(160, 336, 'A · atrás da linha de fundo (melhor)', 11, W) +
      `<g transform="translate(290 245) rotate(-90)"><path d="M0 0L-40 -52L40 -52Z" fill="${BALL}" opacity=".22"/><rect x="-9" y="-5" width="18" height="11" rx="2" fill="#0f1a2a" stroke="${BALL}" stroke-width="2"/></g>` + `<text x="306" y="245" font-size="11" font-family="Barlow,sans-serif" font-weight="600" fill="${W}" text-anchor="middle" transform="rotate(90 306 245)">B · lateral</text>` +
      txt(160, 14, 'Quadra vista de cima', 11, W) + `</svg>`;
  }
  function filmSide() {
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Altura do celular e enquadramento"><rect width="320" height="170" rx="14" fill="${BLUE}"/><rect y="140" width="320" height="30" fill="${GREEN}"/><rect y="138" width="320" height="3" fill="${W}"/>` +
      `<g stroke="${W}" stroke-width="3" stroke-linecap="round"><line x1="54" y1="92" x2="54" y2="138"/><line x1="54" y1="118" x2="40" y2="140"/><line x1="54" y1="118" x2="68" y2="140"/></g><rect x="44" y="80" width="20" height="13" rx="2" fill="#0f1a2a" stroke="${BALL}" stroke-width="2.4"/>` +
      `<path d="M64 86L236 26L236 150L64 92Z" fill="${BALL}" opacity=".16"/><rect x="196" y="22" width="80" height="124" fill="none" stroke="${BALL}" stroke-width="2" stroke-dasharray="5 4"/>` +
      figure({ h: [236, 44], ls: [226, 56], rs: [246, 56], le: [218, 74], lw: [214, 90], re: [256, 70], rw: [266, 82], lh: [230, 92], rh: [242, 92], lk: [226, 114], rk: [246, 114], la: [222, 138], ra: [250, 138] }, []) +
      `<line x1="22" y1="86" x2="22" y2="138" stroke="${W}" stroke-width="1.5"/><path d="M18 90l4-6 4 6M18 134l4 6 4-6" stroke="${W}" stroke-width="1.5" fill="none"/>` + txt(14, 116, '1–1,5 m', 11, W, 'start').replace('x="14"', 'x="6"') +
      txt(236, 16, 'corpo inteiro no quadro', 11, BALL) + `</svg>`;
  }

  // ilustrações das boas-vindas
  function onb(i) {
    const bg = `<rect width="320" height="210" rx="16" fill="${GREEN}"/><path d="M40 200L92 40H228L280 200Z" fill="${BLUE}" stroke="${W}" stroke-width="3"/><path d="M70 200L104 70H216L250 200M160 70V200M84 150H236" stroke="${W}" stroke-width="1.6" fill="none" opacity=".9"/><path d="M20 112H300" stroke="${W}" stroke-width="3"/><path d="M20 112H300" stroke="#0f1a2a" stroke-dasharray="2 3"/>`;
    const p = { h: [160, 92], ls: [150, 103], rs: [170, 103], le: [142, 118], lw: [138, 132], re: [182, 114], rw: [194, 120], lh: [154, 136], rh: [166, 136], lk: [150, 156], rk: [170, 156], la: [146, 176], ra: [174, 176] };
    if (i === 0) return `<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg" role="img">${bg}${figure(p, [], .9)}${racket(194, 120, -30, .7)}${ball(214, 98, 5)}<g transform="translate(36 150)"><g stroke="${W}" stroke-width="3" stroke-linecap="round"><line x1="12" y1="10" x2="12" y2="52"/><line x1="12" y1="34" x2="0" y2="56"/><line x1="12" y1="34" x2="24" y2="56"/></g><rect x="-2" y="-4" width="28" height="17" rx="3" fill="#0f1a2a" stroke="${BALL}" stroke-width="2.5"/><circle cx="20" cy="4" r="2.5" fill="${BALL}"/></g><path d="M64 150L150 90L176 186Z" fill="${BALL}" opacity=".15"/><circle cx="284" cy="30" r="12" fill="#e8343a"/><circle cx="284" cy="30" r="5" fill="${W}"/></svg>`;
    if (i === 1) return `<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg" role="img">${bg}${figure(p, ['rs', 're', 'rw'], .9)}${arc(182, 114, 10, 160, 380)}${racket(194, 120, -30, .7)}<g transform="translate(196 26)"><rect width="112" height="52" rx="12" fill="${W}"/><path d="M14 52l-6 14 18-14z" fill="${W}"/>${txt(56, 22, 'Gire mais os', 12, '#0f1a2a')}${txt(56, 38, 'ombros! 👍'.replace(' 👍', ''), 12, '#0f1a2a')}</g><g transform="translate(18 24)"><rect width="84" height="44" rx="10" fill="#0f1a2a" opacity=".85"/>${txt(42, 20, 'Forehand', 11, BALL)}${txt(42, 36, '72 km/h', 13, W)}</g></svg>`;
    return `<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="320" height="210" rx="16" fill="${BLUE}"/><g stroke="${W}" opacity=".25"><line x1="24" x2="200" y1="60" y2="60"/><line x1="24" x2="200" y2="110" y1="110"/><line x1="24" x2="200" y1="160" y2="160"/></g><path d="M28 160L70 140L112 146L154 104L196 70" stroke="${BALL}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${[[28, 160], [70, 140], [112, 146], [154, 104], [196, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${BALL}" stroke="#0f1a2a" stroke-width="1.5"/>`).join('')}${txt(112, 190, 'sua nota técnica sessão a sessão', 11, W)}<g transform="translate(214 40)">${[0, 1, 2].map(k => `<rect y="${k * 44}" width="92" height="36" rx="8" fill="${W}"/><rect x="8" y="${k * 44 + 10}" width="16" height="16" rx="4" fill="${k < 2 ? BALL : 'none'}" stroke="#0f1a2a" stroke-width="2"/>${k < 2 ? `<path d="M11 ${k * 44 + 18}l4 4 7-8" stroke="#0f1a2a" stroke-width="2.4" fill="none"/>` : ''}<rect x="32" y="${k * 44 + 12}" width="48" height="5" rx="2.5" fill="#9fb0c6"/><rect x="32" y="${k * 44 + 21}" width="32" height="5" rx="2.5" fill="#dbe3ee"/>`).join('')}</g></svg>`;
  }

  // ilustração do palco no modo exemplo
  function demoStage() {
    const p = { h: [168, 70], ls: [156, 84], rs: [180, 84], le: [146, 104], lw: [142, 122], re: [196, 98], rw: [214, 108], lh: [161, 126], rh: [175, 126], lk: [154, 152], rk: [182, 150], la: [148, 180], ra: [190, 178] };
    let trail = ''; [[112, 150], [130, 160], [154, 160], [178, 146], [198, 124], [214, 108]].forEach((q, i, a) => { if (i) trail += `<line x1="${a[i - 1][0]}" y1="${a[i - 1][1]}" x2="${q[0]}" y2="${q[1]}" stroke="${BALL}" stroke-width="3" opacity="${.25 + i * .13}" stroke-linecap="round"/>`; });
    return `<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Exemplo: jogador com o esqueleto da IA"><rect width="320" height="200" fill="${GREEN}"/><path d="M10 200L80 40H240L310 200Z" fill="${BLUE}"/><path d="M48 200L100 60H220L272 200M160 60V200M74 140H246" stroke="${W}" stroke-width="1.6" fill="none" opacity=".8"/><path d="M0 96H320" stroke="${W}" stroke-width="3"/>${trail}${figure(p, ['rs', 're', 'rw'], 1.1)}${racket(214, 108, -25, .9)}${ball(244, 96, 6)}<g transform="translate(12 12)"><rect width="168" height="30" rx="6" fill="rgba(8,16,32,.72)"/>${txt(84, 20, '#3 Forehand · 74 km/h', 14, BALL)}</g></svg>`;
  }

  const logo = () => `<svg viewBox="0 0 620 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="P Castelli"><g fill="none" stroke="${BALL}" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"><path d="M14 420 L96 22 L316 22 C412 22 462 84 462 156 C462 236 404 292 312 292 L254 292 L228 420 Z" fill="#0f2a66"/><path d="M72 116 H214 C226 74 258 56 296 56 C354 56 392 100 392 156 C392 214 352 254 296 254 C258 254 228 236 216 196 H58"/><path d="M68 156 H232 C238 118 262 96 296 96 C334 96 354 124 354 156 C354 190 332 216 296 216 C266 216 244 202 236 176"/></g><text x="222" y="420" font-family="Barlow,sans-serif" font-style="italic" font-weight="800" font-size="118" fill="${BALL}" stroke="#0b1f4f" stroke-width="8" paint-order="stroke" letter-spacing="-2">Castelli</text></svg>`;
  g.ART = { logo, metric: k => (METRIC[k] ? METRIC[k]() : ''), film, filmSide, onb, demoStage };
})(window);
