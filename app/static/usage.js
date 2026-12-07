// RUTI 사용법 애니메이션: 화장품 종류(클렌저·토너·세럼·크림·선크림·아이크림·마스크팩·각질 제거·레티놀·미스트)마다
// 얼굴 그림 위에서 바르는 순서를 보여준다. 제품 이름으로 종류를 알아내서 DB의 모든 화장품에 자동으로 붙는다 (AI 비용 0).
// 사용: RUTI.usage.open({name, brand, usage, category})
(() => {
  const CSS = `
.us-sheet{--skin:#F6DCCB;--skin-d:#E9C2AB;--hair:#5B4639;--line:#B98C76;--cream:#FFFFFF;--cream-l:#D9CFC8;--foam:#F7FBFF;--foam-l:#B9CFE4;--water:#6FB2E2;--warn:#E0705F;--sun:#F2B33D;--hand:#F5D3BE;--hand-l:#C48E73;--nail:#FFF1EA;--sleeve:#CFE7DD;--sleeve-d:#B5D9CB;--stage:#EEF6F2;
  width:100%;max-width:480px;max-height:94vh;overflow-y:auto;background:var(--card);color:var(--text);border-radius:24px 24px 0 0;padding:8px 0 calc(12px + env(safe-area-inset-bottom))}
@media (prefers-color-scheme:dark){.us-sheet{--skin:#C99A82;--skin-d:#B4856E;--hair:#2E2420;--line:#8E6655;--cream:#F4ECE4;--foam:#E3ECF5;--hand:#D9AE95;--hand-l:#93654F;--nail:#F2DFD4;--sleeve:#2F5A4C;--sleeve-d:#25493D;--stage:#1D2A26}}
.us-head{display:flex;align-items:center;gap:8px;padding:0 10px 0 20px}.us-head h2{flex:1;margin:0;font-size:16px;color:var(--brand)}
.us-x{width:44px;height:44px;min-height:44px;padding:0;background:transparent;color:var(--muted);font-size:22px}
.us-prod{padding:0 20px;margin:2px 0 0;font-size:13px;color:var(--muted)}
.us-stage{margin:10px 16px 0;border-radius:22px;background:var(--stage);display:flex;justify-content:center;overflow:hidden}
.us-stage svg{width:100%;max-width:340px;height:auto;display:block}
.us-el{opacity:0;transition:opacity .35s}.us-el.on{opacity:1}
.on .us-drop{animation:usDrop 1.2s ease-in infinite}.on .us-bub{animation:usBub 1.6s ease-in-out infinite}
.on .us-circle{animation:usCircle 2.4s linear infinite;transform-box:view-box;transform-origin:var(--ox) var(--oy)}
.on .us-sweep{animation:usSweep 1.8s ease-in-out infinite}.on .us-pop{animation:usPop .5s ease-out both}
.on .us-tap{animation:usTap .7s ease-in-out infinite}.on .us-pulse{animation:usPulse 1.4s ease-in-out infinite}
.on .us-spray{animation:usSpray 1.4s ease-out infinite}.on .us-tick{animation:usTick 4s linear infinite;transform-box:fill-box;transform-origin:50% 100%}
.on .us-rub{animation:usRub 1.6s linear infinite}.on .us-lift{animation:usLift 2s ease-in-out infinite}.on .us-swish{animation:usSwish .8s ease-in-out infinite}
.on .us-out{animation:usOut 1.8s ease-in-out infinite}.on .us-out2{animation:usOut2 1.8s ease-in-out infinite}.on .us-pat{animation:usPat .7s ease-in-out infinite}
.on .us-press{animation:usPress 2s ease-in-out infinite}.on .us-spread{animation:usSpread 2.4s ease-out infinite}.on .us-fade{animation:usFade 2s ease-in infinite}
.on .us-spin{animation:usCircle 2.4s linear infinite}.on .us-slide{animation:usSlide 1s ease-out both}
@keyframes usRub{0%{transform:translate(0,-7px)}25%{transform:translate(7px,0)}50%{transform:translate(0,7px)}75%{transform:translate(-7px,0)}100%{transform:translate(0,-7px)}}
@keyframes usLift{0%,100%{transform:translateY(16px)}50%{transform:translateY(-14px)}}
@keyframes usSwish{0%,100%{transform:translateX(-10px)}50%{transform:translateX(10px)}}
@keyframes usOut{0%{transform:translate(0,0);opacity:1}70%{transform:translate(-10px,-34px);opacity:1}100%{transform:translate(-10px,-34px);opacity:0}}
@keyframes usOut2{0%{transform:translate(-24px,0)}50%{transform:translate(24px,0)}100%{transform:translate(-24px,0)}}
@keyframes usPat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes usPress{0%,100%{transform:scale(1)}50%{transform:scale(.94)}}
@keyframes usSpread{0%{transform:scale(.3);opacity:0}40%{opacity:.6}100%{transform:scale(1);opacity:.55}}
@keyframes usFade{0%{opacity:1}100%{opacity:0}}
@keyframes usSlide{from{transform:translateY(-60px);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes usDrop{0%{transform:translateY(-30px);opacity:0}25%{opacity:1}100%{transform:translateY(20px);opacity:0}}
@keyframes usBub{0%,100%{transform:scale(.85)}50%{transform:scale(1.1)}}
@keyframes usCircle{to{transform:rotate(360deg)}}
@keyframes usSweep{0%{stroke-dashoffset:60;opacity:0}20%{opacity:1}100%{stroke-dashoffset:0;opacity:0}}
@keyframes usPop{from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes usTap{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes usPulse{0%,100%{opacity:.35}50%{opacity:.9}}
@keyframes usSpray{0%{transform:translate(0,0);opacity:0}20%{opacity:1}100%{transform:translate(var(--sx,-60px),var(--sy,10px));opacity:0}}
@keyframes usTick{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.us-stage *{animation:none!important}}
.us-cap{padding:12px 20px 4px;min-height:110px}
.us-step{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.us-cap h3{margin:2px 0 4px;font-size:19px;line-height:1.4}.us-cap p{margin:0;font-size:14.5px;line-height:1.6;color:var(--muted)}
.us-ctrl{display:flex;align-items:center;gap:10px;padding:8px 14px}
.us-btn{min-height:44px;height:44px;border-radius:22px;border:1px solid var(--line);background:var(--card);color:var(--brand);font-weight:700;padding:0 16px;flex-shrink:0}
.us-dots{display:flex;gap:4px;flex:1;justify-content:center}
.us-dot{flex:1;max-width:44px;height:44px;min-height:44px;border:0;background:none;padding:0;display:flex;align-items:center}
.us-dot i{display:block;width:100%;height:5px;border-radius:3px;background:var(--line)}.us-dot[aria-current="step"] i{background:var(--brand)}
.us-label{margin:8px 20px 0;padding:12px 14px;border-radius:14px;background:var(--bg);font-size:14px;line-height:1.6}
.us-label b{display:block;font-size:12px;color:var(--muted);margin-bottom:2px}
.us-note{font-size:12px;color:var(--muted);margin:8px 20px 0;line-height:1.6}`;

  // 얼굴 기준점 (viewBox 0 0 320 300)
  const F = {forehead: [160, 92], lc: [112, 154], rc: [208, 154], nose: [160, 146], chin: [160, 214], le: [133, 118], re: [187, 118], mouth: [160, 184]};
  const ST = 'stroke="var(--hand-l)" stroke-width="1.6"';
  // ---- 손 그림 ----
  // point: 검지·중지를 편 손 (손끝이 0,0). palm: 손바닥을 위로 오목하게 (가운데 0,0). flat: 손등이 보이게 편 손 (손바닥 가운데 0,30)
  const HAND = {
    point: () => `<rect x="-24" y="98" width="58" height="90" rx="16" fill="var(--sleeve)"/><rect x="-24" y="98" width="58" height="10" rx="5" fill="var(--sleeve-d)"/>
<path d="M-19 50 C-21 40 -14 34 -6 36 L28 38 C37 40 40 48 39 58 L37 90 C36 100 28 104 18 104 L-4 104 C-14 104 -19 98 -19 88 Z" fill="var(--hand)" ${ST}/>
<rect x="15" y="32" width="13" height="30" rx="6.5" fill="var(--hand)" ${ST}/><rect x="26" y="38" width="12" height="26" rx="6" fill="var(--hand)" ${ST}/>
<rect x="-14" y="2" width="14" height="56" rx="7" fill="var(--hand)" ${ST}/><rect x="1" y="-2" width="14" height="60" rx="7" fill="var(--hand)" ${ST}/>
<ellipse cx="-7" cy="9" rx="4.2" ry="5" fill="var(--nail)"/><ellipse cx="8" cy="5" rx="4.2" ry="5" fill="var(--nail)"/>
<path d="M-6 30h-5M9 28h-5M-6 44h-5M9 44h-5" stroke="var(--hand-l)" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>
<path d="M-18 76C-30 68 -33 54 -27 46C-23 41 -17 44 -15 50C-12 58 -8 64 -2 70" fill="var(--hand)" ${ST} stroke-linejoin="round"/>`,
    palm: (inner = '') => `<rect x="-26" y="30" width="52" height="70" rx="14" fill="var(--sleeve)"/><rect x="-26" y="30" width="52" height="9" rx="4.5" fill="var(--sleeve-d)"/>
<rect x="-31" y="-44" width="13" height="40" rx="6.5" fill="var(--hand)" ${ST} transform="rotate(-8 -24 -4)"/><rect x="-16" y="-52" width="13" height="48" rx="6.5" fill="var(--hand)" ${ST}/>
<rect x="0" y="-52" width="13" height="48" rx="6.5" fill="var(--hand)" ${ST}/><rect x="15" y="-44" width="13" height="40" rx="6.5" fill="var(--hand)" ${ST} transform="rotate(8 22 -4)"/>
<path d="M-36 -10C-38 22 -20 38 0 38C20 38 38 22 36 -10C24 0 12 2 0 2C-12 2 -24 0 -36 -10Z" fill="var(--hand)" ${ST}/>
<path d="M-34 -6C-46 -14 -50 -26 -44 -32C-40 -36 -34 -32 -32 -26C-30 -18 -28 -12 -24 -6" fill="var(--hand)" ${ST}/>
<ellipse cx="0" cy="6" rx="25" ry="9" fill="var(--hand-l)" opacity=".22"/>${inner}`,
    flat: () => `<rect x="-24" y="66" width="48" height="80" rx="14" fill="var(--sleeve)"/><rect x="-24" y="66" width="48" height="9" rx="4.5" fill="var(--sleeve-d)"/>
<rect x="-23" y="-28" width="12" height="50" rx="6" fill="var(--hand)" ${ST} transform="rotate(-6 -17 22)"/><rect x="-10" y="-36" width="12" height="58" rx="6" fill="var(--hand)" ${ST}/>
<rect x="3" y="-34" width="12" height="56" rx="6" fill="var(--hand)" ${ST}/><rect x="15" y="-24" width="11" height="46" rx="5.5" fill="var(--hand)" ${ST} transform="rotate(6 20 22)"/>
<path d="M-24 14C-26 10 -20 8 -12 8L22 8C28 8 30 14 28 22L26 60C25 70 18 72 10 72L-12 72C-20 72 -24 66 -24 58Z" fill="var(--hand)" ${ST}/>
<ellipse cx="-16" cy="-22" rx="3.6" ry="4.4" fill="var(--nail)"/><ellipse cx="-4" cy="-30" rx="3.6" ry="4.4" fill="var(--nail)"/><ellipse cx="9" cy="-28" rx="3.6" ry="4.4" fill="var(--nail)"/><ellipse cx="21" cy="-18" rx="3.4" ry="4.2" fill="var(--nail)"/>
<path d="M-24 40C-36 34 -40 22 -36 14C-33 9 -27 12 -26 18" fill="var(--hand)" ${ST}/>`,
  };
  // 손을 놓는다: x,y 위치 / rot 기울기 / flip 좌우 뒤집기 / s 크기 / cls 움직임
  const hand = (type, x, y, {rot = 0, flip = false, s = .78, cls = '', delay = 0, inner = ''} = {}) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s})"><g class="${cls}" style="animation-delay:${delay}s">${HAND[type](inner)}</g></g>`;
  // 양 볼에 손가락 (얼굴 바깥 아래에서 들어옴)
  const cheekFingers = (cls = 'us-rub', y = 0) => hand('point', 104, 152 + y, {rot: 24, cls}) + hand('point', 216, 152 + y, {rot: -24, flip: true, cls, delay: .3});
  const cheekPalms = (cls = 'us-press') => hand('flat', 98, 150, {rot: 14, s: .72, cls}) + hand('flat', 222, 150, {rot: -14, flip: true, s: .72, cls, delay: .2});
  // ---- 제품 그림 ----
  const pop = (delay = 0) => `class="us-pop" style="animation-delay:${delay}s;transform-box:fill-box;transform-origin:center"`;
  const dollop = (x, y, r = 8, delay = 0, fill = 'var(--cream)') => `<g ${pop(delay)}><ellipse cx="${x}" cy="${y}" rx="${r * 1.25}" ry="${r}" fill="${fill}" stroke="var(--cream-l)" stroke-width="1.2"/><ellipse cx="${x - r * .4}" cy="${y - r * .35}" rx="${r * .4}" ry="${r * .25}" fill="#fff" opacity=".9"/></g>`;
  const foam = (x, y, k = 1, delay = 0) => `<g ${pop(delay)}>${[[0, 0, 9], [-11, 4, 7], [11, 4, 7.5], [-5, -8, 6.5], [7, -8, 6], [-16, -4, 5], [17, -3, 5], [0, 10, 6]].map(([dx, dy, r]) =>
    `<circle cx="${x + dx * k}" cy="${y + dy * k}" r="${r * k}" fill="var(--foam)" stroke="var(--foam-l)" stroke-width="1"/><circle cx="${x + dx * k - r * k * .35}" cy="${y + dy * k - r * k * .35}" r="${r * k * .22}" fill="#fff"/>`).join('')}</g>`;
  const sheen = (x, y, rx, ry, delay = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="var(--cream)" opacity=".55" class="us-spread" style="animation-delay:${delay}s;transform-box:fill-box;transform-origin:center"/>`;
  const drop = (x, y, delay = 0, fill = 'var(--water)') => `<path class="us-drop" style="animation-delay:${delay}s" d="M${x} ${y}q-6 10 0 16q6-6 0-16z" fill="${fill}"/>`;
  const label = (x, y, t) => `<g><rect x="${x - t.length * 7 - 10}" y="${y - 16}" width="${t.length * 14 + 20}" height="24" rx="12" fill="var(--card)" stroke="var(--brand)" stroke-width="1.5"/><text x="${x}" y="${y + 1}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--brand)">${t}</text></g>`;
  const circleArrow = (x, y, r = 22, delay = 0) => `<g class="us-spin" style="animation-delay:${delay}s;transform-origin:${x}px ${y}px"><path d="M${x + r} ${y} A${r} ${r} 0 1 1 ${x} ${y - r}" fill="none" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round" marker-end="url(#usArrow)"/></g>`;
  const outArrow = (d, delay = 0) => `<path d="${d}" fill="none" stroke="var(--brand)" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="60" class="us-sweep" style="animation-delay:${delay}s" marker-end="url(#usArrow)"/>`;
  const el = (steps, inner) => `<g class="us-el" data-s="${steps}">${inner}</g>`;
  const face = (ears = false) => `
    <defs><marker id="usArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--brand)"/></marker></defs>
    ${ears ? '<ellipse cx="80" cy="144" rx="11" ry="19" fill="var(--skin)" stroke="var(--line)"/><ellipse cx="240" cy="144" rx="11" ry="19" fill="var(--skin)" stroke="var(--line)"/>' : ''}
    <path d="M128 226 L126 300 L194 300 L192 226" fill="var(--skin)" stroke="var(--line)"/>
    <ellipse cx="160" cy="140" rx="80" ry="98" fill="var(--skin)" stroke="var(--line)" stroke-width="1.5"/>
    <path d="M80 130C76 58 118 32 160 32C202 32 244 58 240 130C230 96 200 70 160 72C120 70 90 96 80 130Z" fill="var(--hair)"/>
    <path d="M122 118q11 7 22 0M176 118q11 7 22 0" fill="none" stroke="var(--hair)" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M160 128q-5 16 -2 22q4 2 7 0" fill="none" stroke="var(--line)" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M148 184q12 7 24 0" fill="none" stroke="#C46A5E" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="114" cy="162" rx="15" ry="8" fill="#F0A99A" opacity=".35"/><ellipse cx="206" cy="162" rx="15" ry="8" fill="#F0A99A" opacity=".35"/>`;
  const fiveDots = (delay0 = 0) => [F.forehead, F.lc, F.rc, F.nose, F.chin].map(([x, y], i) => dollop(x, y, 6.5, delay0 + i * .18)).join('');
  const fiveSheen = (delay0 = 0) => sheen(160, 92, 42, 16, delay0) + sheen(112, 156, 26, 22, delay0 + .2) + sheen(208, 156, 26, 22, delay0 + .3) + sheen(160, 212, 24, 12, delay0 + .4);
  const spreadOut = (delay0 = 0) => outArrow('M146 96C130 92 118 96 108 104', delay0) + outArrow('M174 96C190 92 202 96 212 104', delay0 + .2)
    + outArrow('M118 170C104 162 96 150 92 136', delay0 + .4) + outArrow('M202 170C216 162 224 150 228 136', delay0 + .6);
  const waterHands = cls => hand('palm', 122, 262, {rot: 12, s: .72, cls, inner: '<ellipse cx="0" cy="4" rx="22" ry="7" fill="var(--water)" opacity=".75"/>'})
    + hand('palm', 198, 262, {rot: -12, flip: true, s: .72, cls, delay: .05, inner: '<ellipse cx="0" cy="4" rx="22" ry="7" fill="var(--water)" opacity=".75"/>'});
  const splash = () => [[110, 140], [128, 166], [196, 166], [212, 140], [160, 112], [150, 200], [172, 200]].map(([x, y], i) => drop(x, y, i * .22)).join('');
  const moon = () => `<g class="us-pulse"><circle cx="266" cy="54" r="17" fill="#8E9BC4"/><circle cx="274" cy="48" r="15" fill="var(--stage)"/></g>`;
  const sun = () => `<g class="us-pulse"><circle cx="266" cy="54" r="15" fill="var(--sun)"/>${[...Array(8)].map((_, i) => { const a = i * Math.PI / 4; return `<line x1="${266 + Math.cos(a) * 20}" y1="${54 + Math.sin(a) * 20}" x2="${266 + Math.cos(a) * 26}" y2="${54 + Math.sin(a) * 26}" stroke="var(--sun)" stroke-width="3" stroke-linecap="round"/>`; }).join('')}</g>`;
  const clock = (x, y) => `<circle cx="${x}" cy="${y}" r="24" fill="var(--card)" stroke="var(--brand)" stroke-width="3"/><circle cx="${x}" cy="${y}" r="2.5" fill="var(--brand)"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 15}" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" class="us-tick" style="transform-origin:${x}px ${y}px"/>`;
  const avoid = () => [F.le, F.re].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="19" fill="none" stroke="var(--warn)" stroke-width="2.5" stroke-dasharray="4 4" class="us-pulse"/>`).join('')
    + `<ellipse cx="160" cy="185" rx="25" ry="13" fill="none" stroke="var(--warn)" stroke-width="2.5" stroke-dasharray="4 4" class="us-pulse"/>`;
  const week = on => `<g transform="translate(57 252)">${'월화수목금토일'.split('').map((d, i) => `<g transform="translate(${i * 30} 0)"><circle cx="13" cy="12" r="13" fill="${on.includes(i) ? 'var(--brand)' : 'var(--card)'}" stroke="var(--brand)" stroke-width="1.5"/><text x="13" y="16.5" text-anchor="middle" font-size="12" font-weight="800" fill="${on.includes(i) ? 'var(--on-brand,#fff)' : 'var(--brand)'}">${d}</text></g>`).join('')}</g>`;
  const bottle = (x, y, rot = 0, cap = 'var(--brand)') => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-14" y="-10" width="28" height="52" rx="8" fill="var(--card)" stroke="var(--brand)" stroke-width="2"/><rect x="-7" y="-22" width="14" height="13" rx="3" fill="${cap}"/><rect x="-9" y="6" width="18" height="18" rx="3" fill="var(--soft)"/></g>`;
  const dropper = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-8" y="-46" width="16" height="16" rx="7" fill="var(--brand)"/><rect x="-4" y="-32" width="8" height="34" rx="3" fill="var(--card)" stroke="var(--brand)" stroke-width="1.6"/><rect x="-2" y="-12" width="4" height="12" fill="#F2C46B" opacity=".8"/></g>`;

  // 종류별 단계: [제목, 설명], art = 단계마다 보이는 그림 (data-s 번호)
  const KINDS = {
    cleanser: {name: '세안제', steps: [
      ['미지근한 물로 얼굴을 적셔요', '뜨거운 물은 피부를 건조하게 할 수 있어요.'], ['거품을 충분히 내요', '손바닥에 덜고 두 손을 비벼 쫀쫀한 거품을 만들어요.'],
      ['원을 그리며 30초~1분', '손가락으로 거품을 굴리듯 부드럽게, 문지르지 않아요.'], ['미지근한 물로 깨끗이 헹궈요', '헤어라인·턱 아래도 꼼꼼히 헹궈요.']],
      art: () => el('1', splash() + waterHands('us-lift'))
        + el('2', hand('palm', 160, 258, {s: .9, inner: foam(0, -6, 1.1, .2) + foam(-14, -14, .7, .8) + foam(14, -14, .7, 1.2)}) + hand('point', 212, 226, {rot: -58, flip: true, s: .66, cls: 'us-rub'}))
        + el('3', foam(160, 90, 1.2) + foam(112, 150, 1) + foam(208, 150, 1, .2) + foam(160, 210, .8, .3) + foam(160, 146, .55, .4)
          + circleArrow(112, 150, 26) + circleArrow(208, 150, 26, .4) + cheekFingers('us-rub', 18))
        + el('4', `<g class="us-fade">${foam(112, 150, .8) + foam(208, 150, .8) + foam(160, 92, .9)}</g>` + splash() + waterHands('us-lift'))},
    toner: {name: '토너', steps: [
      ['손바닥이나 화장솜에 덜어요', '500원 동전 크기면 충분해요.'], ['안에서 바깥으로 펴요', '얼굴 가운데에서 바깥쪽으로 가볍게 펴 발라요.'],
      ['손바닥으로 톡톡 두드려요', '흡수될 때까지 가볍게 두드려요.']],
      art: () => el('1', hand('palm', 160, 258, {s: .9, inner: '<ellipse cx="0" cy="2" rx="16" ry="6" fill="var(--water)" opacity=".55" class="us-pulse"/>'}) + bottle(214, 188, 130) + drop(186, 214, 0) + drop(184, 214, .6))
        + el('2', sheen(112, 156, 26, 22) + sheen(208, 156, 26, 22, .2) + spreadOut() + cheekFingers('us-out', 18))
        + el('3', sheen(112, 156, 28, 24) + sheen(208, 156, 28, 24) + cheekPalms('us-pat'))},
    serum: {name: '세럼·앰플', steps: [
      ['2~3방울을 덜어요', '손바닥이나 손등에 덜어요.'], ['다섯 군데에 나눠 찍어요', '이마·양 볼·코·턱에 콕콕 나눠요.'],
      ['안에서 바깥으로 펴 발라요', '세게 문지르지 말고 가볍게 펴요.'], ['손바닥으로 감싸 흡수시켜요', '따뜻한 손바닥으로 지그시 눌러 줘요.']],
      art: () => el('1', hand('palm', 160, 258, {s: .9, inner: dollop(0, 0, 6, .4, '#FBE3B0')}) + dropper(160, 196) + drop(160, 200, 0, '#F2C46B') + drop(160, 200, .6, '#F2C46B'))
        + el('2', fiveDots() + hand('point', 176, 98, {rot: -50, flip: true, s: .66, cls: 'us-tap'}))
        + el('3', fiveSheen() + spreadOut(.2) + cheekFingers('us-out', 18))
        + el('4', fiveSheen() + cheekPalms('us-press'))},
    cream: {name: '크림·로션', steps: [
      ['콩알만큼 덜어요', '건조한 날엔 조금 더 써도 좋아요.'], ['다섯 군데에 나눠 찍어요', '이마·양 볼·코·턱에 나눠요.'],
      ['결 따라 바깥으로 펴 발라요', '아래에서 위로, 안에서 바깥으로요.'], ['건조한 곳은 한 번 더', '볼이나 입가처럼 당기는 곳에 얇게 덧발라요.']],
      art: () => el('1', hand('palm', 160, 258, {s: .9, inner: dollop(0, -2, 8, .2)}) + hand('point', 210, 214, {rot: -40, flip: true, s: .62, cls: 'us-tap'}))
        + el('2', fiveDots() + hand('point', 112, 160, {rot: 20, s: .7, cls: 'us-tap'}))
        + el('3', fiveSheen() + spreadOut(.2) + cheekFingers('us-out', 18))
        + el('4', fiveSheen() + dollop(112, 160, 6) + dollop(208, 160, 6, .2) + cheekFingers('us-tap', 18))},
    sunscreen: {name: '선크림', steps: [
      ['손가락 두 마디만큼 덜어요', '얼굴 전체에 바를 양이에요. 생각보다 많이 필요해요.'], ['얼굴·귀·목까지 꼼꼼히', '빠짐없이 펴 발라요.'],
      ['외출 15분 전에 발라요', '피부에 자리 잡을 시간이 필요해요.'], ['2~3시간마다 덧발라요', '땀이나 물에 닦였다면 바로 다시 발라요.']],
      ears: true,
      art: () => el('1', hand('point', 160, 170, {s: 1, inner: ''}) + `<g ${pop(.3)}><rect x="146.5" y="174" width="12" height="40" rx="6" fill="var(--cream)" stroke="var(--cream-l)"/><rect x="161.5" y="170" width="12" height="44" rx="6" fill="var(--cream)" stroke="var(--cream-l)"/></g>` + label(250, 196, '두 마디'))
        + el('2', [F.forehead, F.lc, F.rc, F.nose, F.chin, [80, 144], [240, 144], [160, 262]].map(([x, y], i) => dollop(x, y, 6, i * .12)).join('') + cheekFingers('us-out', 18))
        + el('3', fiveSheen() + clock(266, 58) + label(266, 104, '15분 전'))
        + el('4', fiveSheen() + `<path d="M250 44a22 22 0 1 1 -6 28" fill="none" stroke="var(--brand)" stroke-width="3.5" stroke-linecap="round" marker-end="url(#usArrow)" class="us-pulse"/>` + label(266, 104, '2~3시간') + cheekPalms('us-pat'))},
    eye: {name: '아이크림', steps: [
      ['쌀알만큼, 약지에 덜어요', '힘이 가장 약한 넷째 손가락이 좋아요.'], ['눈 아래 뼈를 따라 콕콕', '눈에 너무 가깝지 않게 뼈 위를 따라가요.'],
      ['문지르지 말고 두드려 흡수', '눈가 피부는 얇아서 살살 다뤄요.']],
      art: () => el('1', hand('point', 160, 190, {s: .9}) + dollop(161, 192, 4, .3) + label(250, 214, '쌀알만큼'))
        + el('2 3', [[118, 134], [132, 139], [147, 136], [173, 136], [188, 139], [202, 134]].map(([x, y], i) => dollop(x, y, 3.4, i * .15)).join(''))
        + el('3', hand('point', 132, 140, {rot: 18, s: .6, cls: 'us-tap'}) + hand('point', 188, 140, {rot: -18, flip: true, s: .6, cls: 'us-tap', delay: .35}))},
    mask: {name: '마스크팩', steps: [
      ['세안하고 토너 다음에 붙여요', '눈·입 구멍을 맞춰 얼굴에 밀착시켜요.'], ['10~20분만 두어요', '마르기 전에 떼야 수분을 뺏기지 않아요.'],
      ['남은 에센스는 두드려 흡수', '떼어낸 뒤 손바닥으로 톡톡 두드려요.']],
      art: () => el('1 2', `<g class="us-slide"><path d="M84 122C84 62 120 48 160 48C200 48 236 62 236 122C236 194 200 236 160 236C120 236 84 194 84 122Z" fill="#FFFFFF" opacity=".86" stroke="#D3E3EE" stroke-width="1.5"/><ellipse cx="133" cy="118" rx="15" ry="8" fill="var(--skin)"/><ellipse cx="187" cy="118" rx="15" ry="8" fill="var(--skin)"/><ellipse cx="160" cy="184" rx="19" ry="9" fill="var(--skin)"/><path d="M100 96q60-30 120 0" stroke="#E3EEF5" stroke-width="3" fill="none"/></g>`)
        + el('1', cheekPalms('us-press'))
        + el('2', clock(266, 58) + label(266, 104, '10~20분'))
        + el('3', fiveSheen() + cheekPalms('us-pat'))},
    exfoliant: {name: '각질 제거(AHA·BHA)', steps: [
      ['저녁에, 세안 후 마른 피부에', '물기가 있으면 더 따가울 수 있어요.'], ['눈가·입가는 피해서 얇게', 'T존이나 각질이 많은 곳 위주로 발라요.'],
      ['주 1~3회만 써요', '매일 쓰면 피부 보호막이 약해질 수 있어요.'], ['다음 날 아침 선크림은 꼭', '각질 제거 후엔 햇빛에 예민해져요.']],
      art: () => el('1', moon() + label(266, 104, '저녁') + hand('palm', 160, 258, {s: .9, inner: dollop(0, 0, 6, .3, '#FBEFD9')}))
        + el('2', avoid() + [F.forehead, F.nose, F.chin].map(([x, y], i) => dollop(x, y, 6, i * .15)).join('') + hand('point', 178, 100, {rot: -50, flip: true, s: .64, cls: 'us-out2'}))
        + el('3', week([1, 4]) + label(160, 232, '주 1~3회')) + el('4', sun() + label(266, 104, '아침 선크림') + fiveSheen())},
    retinol: {name: '레티놀', steps: [
      ['밤에만, 완두콩만큼', '빛에 약한 성분이라 저녁 루틴에 써요.'], ['눈가·입가는 피해서 얇게', '건조한 피부라면 보습제를 먼저 바르고 덧발라도 좋아요.'],
      ['처음엔 주 2~3회부터', '따끔거림이 없으면 조금씩 횟수를 늘려요.'], ['아침엔 선크림을 꼭', '레티놀을 쓰는 동안은 자외선 차단이 특히 중요해요.']],
      art: () => el('1', moon() + label(266, 104, '밤에만') + hand('palm', 160, 258, {s: .9, inner: dollop(0, -2, 7, .3, '#F7D9A8')}))
        + el('2', avoid() + [F.forehead, F.lc, F.rc, F.chin].map(([x, y], i) => dollop(x, y, 5, i * .15, '#F7D9A8')).join('') + cheekFingers('us-out', 18))
        + el('3', week([0, 3, 5]) + label(160, 232, '주 2~3회')) + el('4', sun() + label(266, 104, '아침 선크림') + fiveSheen())},
    mist: {name: '미스트', steps: [
      ['얼굴에서 20~30cm 떨어져서', '너무 가까우면 한곳에 몰려요.'], ['눈을 감고 2~3번 뿌려요', '얼굴 전체에 고르게 뿌려요.'],
      ['가볍게 두드려 흡수시켜요', '그대로 마르게 두면 오히려 건조해질 수 있어요.']],
      art: () => el('1 2', `<g transform="translate(276 130)"><rect x="-15" y="-4" width="30" height="62" rx="8" fill="var(--card)" stroke="var(--brand)" stroke-width="2"/><rect x="-7" y="-18" width="14" height="15" rx="3" fill="var(--brand)"/><rect x="-11" y="-22" width="10" height="6" rx="2" fill="var(--brand)"/></g>`)
        + el('1', `<path d="M244 112H190" stroke="var(--brand)" stroke-width="2" stroke-dasharray="4 4" marker-end="url(#usArrow)" marker-start="url(#usArrow)"/>` + label(226, 96, '20~30cm'))
        + el('2', [...Array(10)].map((_, i) => `<circle cx="262" cy="${114 + (i % 5) * 5}" r="3" fill="var(--water)" class="us-spray" style="animation-delay:${i * .12}s;--sx:${-80 - (i % 3) * 22}px;--sy:${(i % 5 - 2) * 16}px"/>`).join(''))
        + el('3', sheen(112, 156, 26, 22) + sheen(208, 156, 26, 22) + cheekPalms('us-pat'))},
  };

  // 제품 이름(과 기능 설명)으로 종류 찾기 — 앞에 있을수록 우선
  const RULES = [
    ['mask', ['마스크', '시트팩', '팩', 'mask']], ['eye', ['아이크림', '아이 크림', '아이세럼', '아이 세럼', '아이밤', 'eye']],
    ['sunscreen', ['선크림', '선스크린', '선블록', '썬크림', '선젤', '선로션', '선스틱', '선쿠션', 'spf', '자외선']],
    ['cleanser', ['클렌징', '클렌저', '폼', '워시', '세안', '비누', '젤클렌']], ['retinol', ['레티놀', '레티날', '레티노']],
    ['exfoliant', ['필링', '각질', 'aha', 'bha', 'pha', '스크럽', '고마쥬']], ['mist', ['미스트']],
    ['toner', ['토너', '스킨', '패드', '토닉']], ['serum', ['세럼', '앰플', '에센스', '부스터', '오일']],
    ['cream', ['크림', '로션', '에멀전', '에멀젼', '밤', '젤', '플루이드']],
  ];
  function kindOf(name = '', extra = ''){
    const t = (name + ' ' + extra).toLowerCase();
    for (const [k, words] of RULES) if (words.some(w => t.includes(w))) return k;
    return 'cream';
  }

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== '') e.append(c);
    return e;
  };
  let timer = 0, overlay = null;
  function close(){ clearInterval(timer); if (overlay) overlay.remove(); overlay = null; document.body.style.overflow = ''; }
  function open({name = '', brand = '', usage = '', category = '', functions = ''} = {}){
    if (!document.getElementById('us-style')) document.head.append(h('style', {id: 'us-style'}, CSS));
    close();
    const kind = KINDS[category] ? category : kindOf(name, functions), K = KINDS[kind];
    const svg = h('div', {class: 'us-stage'}); svg.innerHTML = `<svg viewBox="0 0 320 300" role="img" aria-label="${K.name} 바르는 방법 그림">${face(!!K.ears)}${K.art()}</svg>`;
    const step = h('div', {class: 'us-step'}), title = h('h3', {}), text = h('p', {});
    const cap = h('div', {class: 'us-cap', 'aria-live': 'polite'}, step, title, text);
    let i = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dots = K.steps.map((_, k) => h('button', {type: 'button', class: 'us-dot', 'aria-label': `${k + 1}단계`, onclick: () => { i = k; show(); restart(); }}, h('i')));
    const play = h('button', {type: 'button', class: 'us-btn', onclick: () => { playing = !playing; play.textContent = playing ? '멈춤' : '재생'; restart(); }}, playing ? '멈춤' : '재생');
    function show(){
      step.textContent = `${i + 1} / ${K.steps.length} · ${K.name}`; title.textContent = K.steps[i][0]; text.textContent = K.steps[i][1];
      svg.querySelectorAll('.us-el').forEach(g => g.classList.toggle('on', g.dataset.s.split(' ').includes(String(i + 1))));
      dots.forEach((d, k) => d.setAttribute('aria-current', k === i ? 'step' : 'false'));
    }
    function restart(){ clearInterval(timer); if (playing) timer = setInterval(() => { i = (i + 1) % K.steps.length; show(); }, 3600); }
    const sheet = h('div', {class: 'us-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': '사용법'},
      h('div', {class: 'rx-grip', style: 'width:40px;height:5px;border-radius:3px;background:var(--line);margin:0 auto 6px'}),
      h('div', {class: 'us-head'}, h('h2', {}, `${K.name} 이렇게 발라요`), h('button', {type: 'button', class: 'us-x', 'aria-label': '닫기', onclick: close}, '×')),
      name ? h('p', {class: 'us-prod'}, [brand, name].filter(Boolean).join(' · ')) : '',
      svg, cap, h('div', {class: 'us-ctrl'}, play, h('div', {class: 'us-dots'}, dots)),
      usage ? h('div', {class: 'us-label'}, h('b', {}, '제품에 적힌 사용법 (식약처 신고 내용)'), usage) : '',
      h('p', {class: 'us-note'}, '일반적인 사용 순서 안내예요. 제품마다 다를 수 있으니 포장에 적힌 사용법을 먼저 따라 주세요. 붉어지거나 따가우면 사용을 멈춰 주세요.'));
    overlay = h('div', {class: 'rx-overlay', style: 'position:fixed;inset:0;z-index:20;background:rgba(40,32,28,.42);display:flex;align-items:flex-end;justify-content:center',
      onclick: e => { if (e.target === overlay) close(); }}, sheet);
    overlay.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.body.append(overlay); document.body.style.overflow = 'hidden';
    show(); restart();
    sheet.querySelector('.us-x').focus();
  }
  const root = typeof RUTI !== 'undefined' ? RUTI : (window.RUTI = window.RUTI || {});
  root.usage = {open, close, kindOf, KINDS};
})();
