// RUTI 그림: 제품 그림(사진이 없을 때 종류별로 그린 용기)과 홈 화면 일러스트.
// 모든 그림은 RUTI가 직접 그린 SVG라서 저작권 걱정이 없다.
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const RULES = [
    ['sunscreen', ['선크림', '선스크린', '선블록', '썬크림', '선젤', '선로션', '선스틱', '선밀크', '선세럼', '선쿠션', 'spf', '자외선']],
    ['cleanser', ['클렌저', '클렌징', '폼', '세안', '워시', '비누']],
    ['mask', ['마스크', '팩', '패치', '시트']],
    ['mist', ['미스트', '스프레이']],
    ['eye', ['아이크림', '아이세럼', '아이 크림']],
    ['serum', ['세럼', '앰플', '에센스', '부스터', '오일']],
    ['toner', ['토너', '스킨', '패드', '토닉']],
    ['lotion', ['로션', '에멀전', '에멀젼', '플루이드', '밀크']],
    ['cream', ['크림', '밤', '젤']],
  ];
  const kindOf = (name = '', extra = '') => {
    const t = (name + ' ' + extra).toLowerCase();
    for (const [k, words] of RULES) if (words.some(w => t.includes(w))) return k;
    return 'cream';
  };
  // 이름마다 정해진 파스텔 색 (같은 제품은 항상 같은 색)
  const PALETTE = [['#F6D6C8', '#E9A98E'], ['#D7E8DF', '#8DBBA9'], ['#E3DDF3', '#A99BD6'], ['#FBE9C6', '#E7B95C'],
                   ['#D9E7F5', '#86AEDB'], ['#F7D9E3', '#E39AB3'], ['#E5EEDC', '#A9C48C'], ['#F2E2D2', '#C9A27E']];
  const hash = s => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const short = (name) => {
    const first = (name || '').split(/\s+/)[0] || '';
    return first.length > 7 ? first.slice(0, 6) + '…' : first;
  };

  // 용기 모양 (viewBox 0 0 120 140). l = 라벨 영역 [x, y, w, h]
  const SHAPES = {
    cream: (c, d) => ({body: `<ellipse cx="60" cy="122" rx="40" ry="6" fill="#000" opacity=".08"/>
      <rect x="22" y="62" width="76" height="58" rx="14" fill="${c}"/><rect x="18" y="44" width="84" height="24" rx="9" fill="${d}"/>
      <rect x="24" y="48" width="30" height="5" rx="2.5" fill="#fff" opacity=".45"/>`, l: [30, 76, 60, 30]}),
    lotion: (c, d) => ({body: `<ellipse cx="60" cy="126" rx="28" ry="5" fill="#000" opacity=".08"/>
      <rect x="34" y="46" width="52" height="78" rx="14" fill="${c}"/><rect x="50" y="30" width="20" height="18" rx="4" fill="${d}"/>
      <rect x="56" y="14" width="8" height="18" rx="3" fill="${d}"/><path d="M60 16h22v7H66" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>`, l: [40, 66, 40, 40]}),
    toner: (c, d) => ({body: `<ellipse cx="60" cy="126" rx="26" ry="5" fill="#000" opacity=".08"/>
      <rect x="36" y="38" width="48" height="86" rx="10" fill="${c}"/><rect x="44" y="18" width="32" height="22" rx="6" fill="${d}"/>
      <rect x="40" y="44" width="8" height="70" rx="4" fill="#fff" opacity=".35"/>`, l: [42, 62, 36, 44]}),
    serum: (c, d) => ({body: `<ellipse cx="60" cy="126" rx="24" ry="5" fill="#000" opacity=".08"/>
      <rect x="38" y="56" width="44" height="68" rx="10" fill="${c}"/><rect x="48" y="40" width="24" height="18" rx="4" fill="${d}"/>
      <path d="M52 40c0-14 4-26 8-26s8 12 8 26z" fill="${d}"/><rect x="42" y="60" width="7" height="56" rx="3.5" fill="#fff" opacity=".35"/>`, l: [44, 74, 32, 36]}),
    sunscreen: (c, d) => ({body: `<ellipse cx="60" cy="128" rx="26" ry="5" fill="#000" opacity=".08"/>
      <path d="M34 20h52l-6 84H40z" fill="${c}"/><rect x="42" y="102" width="36" height="24" rx="5" fill="${d}"/>
      <rect x="34" y="16" width="52" height="8" rx="2" fill="${d}"/><rect x="40" y="28" width="6" height="66" rx="3" fill="#fff" opacity=".35"/>`, l: [42, 40, 36, 40]}),
    cleanser: (c, d) => ({body: `<ellipse cx="60" cy="128" rx="26" ry="5" fill="#000" opacity=".08"/>
      <path d="M32 16h56l-8 88H40z" fill="${c}"/><rect x="44" y="102" width="32" height="24" rx="12" fill="${d}"/>
      <circle cx="78" cy="30" r="6" fill="#fff" opacity=".6"/><circle cx="86" cy="20" r="4" fill="#fff" opacity=".5"/>`, l: [40, 38, 40, 40]}),
    eye: (c, d) => ({body: `<ellipse cx="60" cy="128" rx="20" ry="4" fill="#000" opacity=".08"/>
      <path d="M44 22h32l-4 82H48z" fill="${c}"/><path d="M50 104h20v14a10 10 0 0 1-20 0z" fill="${d}"/>
      <rect x="44" y="18" width="32" height="7" rx="2" fill="${d}"/>`, l: [47, 42, 26, 40]}),
    mask: (c, d) => ({body: `<ellipse cx="60" cy="126" rx="38" ry="5" fill="#000" opacity=".08"/>
      <path d="M24 20h72v100H24z" fill="${c}"/><path d="M24 20h72v10H24zM24 110h72v10H24z" fill="${d}" opacity=".7"/>
      <path d="M30 26l6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`, l: [32, 48, 56, 44]}),
    mist: (c, d) => ({body: `<ellipse cx="60" cy="126" rx="24" ry="5" fill="#000" opacity=".08"/>
      <rect x="38" y="46" width="44" height="78" rx="12" fill="${c}"/><rect x="50" y="30" width="20" height="18" rx="4" fill="${d}"/>
      <rect x="47" y="20" width="26" height="12" rx="4" fill="${d}"/><circle cx="84" cy="18" r="3" fill="${d}" opacity=".5"/><circle cx="92" cy="12" r="2.5" fill="${d}" opacity=".4"/>`, l: [44, 66, 32, 40]}),
  };

  function productSVG(p, {size = 88} = {}) {
    const name = p.name || '';
    const kind = kindOf(name, p.functions || p.category || '');
    const [c, d] = PALETTE[hash(name + (p.brand || '')) % PALETTE.length];
    const {body, l} = (SHAPES[kind] || SHAPES.cream)(c, d);
    const spf = /SPF\s?50/i.test((p.functions || '') + name);
    const label = esc(short(name));
    return `<svg viewBox="0 0 120 140" width="${size}" height="${size * 140 / 120}" role="img" aria-label="${esc(name)} 그림">
      ${body}<rect x="${l[0]}" y="${l[1]}" width="${l[2]}" height="${l[3]}" rx="5" fill="#fff" opacity=".9"/>
      <text x="${l[0] + l[2] / 2}" y="${l[1] + l[3] / 2 - 2}" text-anchor="middle" font-size="${Math.min(10, l[2] / Math.max(3, label.length) * 1.5).toFixed(1)}" font-weight="800" fill="${d}">${label}</text>
      <rect x="${l[0] + l[2] / 2 - 9}" y="${l[1] + l[3] / 2 + 5}" width="18" height="2.5" rx="1.2" fill="${d}" opacity=".5"/>
      ${spf ? `<g><circle cx="94" cy="32" r="15" fill="#fff" stroke="${d}" stroke-width="2"/><text x="94" y="30" text-anchor="middle" font-size="7.5" font-weight="800" fill="${d}">SPF</text><text x="94" y="39" text-anchor="middle" font-size="8" font-weight="800" fill="${d}">50+</text></g>` : ''}
    </svg>`;
  }

  // 진짜 사진이 있으면 사진, 없거나 못 불러오면 그림
  function product(p, opts = {}) {
    const box = document.createElement('div');
    box.className = 'p-art';
    const art = () => { box.innerHTML = productSVG(p, opts); };
    const show = src => {
      const img = document.createElement('img');
      img.src = src; img.alt = p.name || ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.className = 'p-photo';
      img.onerror = art; box.replaceChildren(img);
    };
    if (p.image) show(p.image);
    else {
      art();
      // 그림을 먼저 보여 주고, 진짜 제품 사진을 찾으면 바꿔 끼운다 (못 찾으면 그림 그대로)
      if (opts.photo !== false && p.name) photoOf(p).then(src => { if (src) show(src); });
    }
    return box;
  }
  const _photos = new Map();
  function photoOf(p) {
    const R = typeof RUTI !== 'undefined' ? RUTI : window.RUTI;
    if (!R || !R.token || !R.api) return Promise.resolve('');
    const k = (p.brand || '') + '|' + p.name;
    if (!_photos.has(k)) {
      let saved = null; try { saved = sessionStorage.getItem('ruti_ph:' + k); } catch { /* 저장 못 해도 괜찮음 */ }
      _photos.set(k, saved !== null ? Promise.resolve(saved)
        : R.api('/products/photo?name=' + encodeURIComponent(p.name) + '&brand=' + encodeURIComponent(p.brand || ''))
          .then(r => { const src = /^https:\/\//.test(r.image || '') ? r.image : ''; try { sessionStorage.setItem('ruti_ph:' + k, src); } catch { /* 괜찮음 */ } return src; })
          .catch(() => ''));
    }
    return _photos.get(k);
  }

  // 홈 화면 일러스트: 아침·낮·저녁마다 다른 하늘과 RUTI 물방울 친구
  function hero(hour = new Date().getHours()) {
    const t = hour < 11 ? 'am' : hour < 18 ? 'day' : 'pm';
    const sky = {am: ['#FFE9D6', '#FCD3C1'], day: ['#E2F2EA', '#CDE6DA'], pm: ['#2E2A4A', '#46406B']}[t];
    const ink = t === 'pm' ? '#F4EEDF' : '#3A3330';
    const orb = t === 'pm'
      ? `<g class="h-float2"><circle cx="300" cy="40" r="18" fill="#F6E7B5"/><circle cx="308" cy="34" r="16" fill="${sky[0]}"/></g>
         <g fill="#F6E7B5"><circle class="h-twinkle" cx="40" cy="30" r="2"/><circle class="h-twinkle d2" cx="250" cy="22" r="1.6"/><circle class="h-twinkle d3" cx="200" cy="60" r="1.4"/><circle class="h-twinkle" cx="90" cy="64" r="1.5"/></g>`
      : `<g class="h-spin" style="transform-origin:300px 40px"><circle cx="300" cy="40" r="16" fill="${t === 'am' ? '#FFC36B' : '#FFD98A'}"/>
         ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="298.5" y="14" width="3" height="7" rx="1.5" fill="#FFC36B" transform="rotate(${a} 300 40)"/>`).join('')}</g>`;
    const face = t === 'pm'
      ? `<path d="M168 92q5 4 10 0M190 92q5 4 10 0" stroke="#3A3330" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
      : `<circle cx="173" cy="91" r="3.2" fill="#3A3330"/><circle cx="195" cy="91" r="3.2" fill="#3A3330"/>`;
    const gid = 'hg' + t + Math.random().toString(36).slice(2, 7);
    const svg = `<svg viewBox="0 0 360 150" class="hero-svg" role="img" aria-label="RUTI 물방울 친구 그림">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect width="360" height="150" rx="22" fill="url(#${gid})"/>${orb}
      <g opacity=".55" fill="#fff"><circle class="h-bubble" cx="70" cy="120" r="7"/><circle class="h-bubble d2" cx="110" cy="128" r="4.5"/><circle class="h-bubble d3" cx="250" cy="124" r="6"/><circle class="h-bubble d2" cx="285" cy="130" r="3.5"/></g>
      <rect x="40" y="128" width="280" height="10" rx="5" fill="#000" opacity=".06"/>
      <g class="h-float">
        <path d="M184 44c18 22 30 38 30 54a30 30 0 0 1-60 0c0-16 12-32 30-54z" fill="#9CCBB8"/>
        <path d="M172 70c-6 9-9 17-9 25" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6" fill="none"/>
        ${face}<ellipse cx="166" cy="102" rx="5" ry="3" fill="#F2A7A0" opacity=".7"/><ellipse cx="202" cy="102" rx="5" ry="3" fill="#F2A7A0" opacity=".7"/>
        <path d="M178 104q6 6 12 0" stroke="#3A3330" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      </g>
      <g transform="translate(60 76) scale(.38)">${SHAPES.toner('#F7D9E3', '#E39AB3').body}</g>
      <g transform="translate(232 82) scale(.34)">${SHAPES.cream('#FBE9C6', '#E7B95C').body}</g>
      <g transform="translate(268 70) scale(.38)">${(t === 'pm' ? SHAPES.serum : SHAPES.sunscreen)('#D9E7F5', '#86AEDB').body}</g>
      <text x="22" y="34" font-size="13" font-weight="800" fill="${ink}" opacity=".85">${{am: '좋은 아침이에요 ☀️', day: '오늘도 촉촉하게 💧', pm: '오늘도 수고했어요 🌙'}[t]}</text>
    </svg>`;
    const wrap = document.createElement('div');
    wrap.className = 'hero-art'; wrap.innerHTML = svg;
    return wrap;
  }

  // 피부 아바타: 고른 고민과 오늘 기록대로 얼굴 위 표시가 바뀌고(옅을수록 편안), 레벨이 오르면 보상 장식이 생긴다.
  // 생김새는 사용자가 꾸민다 (st.look): RUTI 기본 그림 또는 DiceBear 아바타(Adventurer·Lorelei, /static/avatars.js)
  const AV = {
    skin: {light: ['#FBE3D3', '밝은'], medium: ['#F3CFB4', '보통'], tan: ['#E2B08C', '건강한'], deep: ['#B57A55', '깊은']},
    hair: {bob: '단발', long: '긴 머리', short: '숏컷', bun: '똥머리'},
    hair_color: {brown: ['#5B4636', '흑갈색'], black: ['#2E2A2A', '검정'], chestnut: ['#8A5A3B', '밤색'], rose: ['#B9767A', '로즈']},
    acc: {none: '없음', ribbon: '리본', band: '머리띠', glasses: '안경'},
    bg: {mint: ['#E3F1EA', '민트'], pink: ['#FBE4EA', '핑크'], sky: ['#E1EDFA', '하늘'], butter: ['#FBF1D3', '버터'],
      lavender: ['#ECE6FA', '라벤더'], peach: ['#FDE5D8', '피치'], gray: ['#EEEEEE', '그레이'], green: ['#D3EADB', '그린']},
  };
  // 얼굴 기준점 (200×200 안): 볼 왼/오, 이마, 코, 눈 왼/오, 여드름 자리(덜 심하면 앞쪽 것만)
  const FACE = {
    ruti: {cl: [72, 116], cr: [128, 116], fh: [100, 76], nose: [100, 112], el: [84, 100], er: [116, 100],
      acne: [[66, 114, 3.4], [130, 112, 3.2], [86, 76, 2.4], [76, 126, 2.6], [124, 126, 3], [72, 104, 2.2], [134, 122, 2.4], [92, 146, 2.6], [114, 80, 2.2], [108, 148, 2]]},
    adventurer: {cl: [46, 130], cr: [124, 126], fh: [84, 93], nose: [84, 122], el: [59, 109], er: [109, 106],
      acne: [[44, 130, 3.6], [126, 128, 3.4], [84, 150, 3], [54, 143, 2.8], [116, 142, 3], [62, 127, 2.2], [136, 116, 2.2], [98, 156, 2.6], [72, 154, 2.2], [84, 94, 2]]},
    lorelei: {cl: [80, 120], cr: [140, 116], fh: [124, 80], nose: [126, 110], el: [98, 93], er: [135, 90],
      acne: [[80, 121, 3.4], [140, 117, 3], [112, 126, 2.4], [90, 134, 2.6], [134, 131, 2.6], [74, 108, 2.2], [106, 142, 2.4], [132, 140, 2], [120, 141, 2], [98, 140, 2]]},
  };
  FACE.photo = {cl: [70, 120], cr: [130, 120], fh: [100, 72], nose: [100, 110], el: [82, 98], er: [118, 98],
    acne: [[68, 120, 3.4], [132, 120, 3.2], [86, 72, 2.4], [78, 132, 2.6], [122, 132, 3], [64, 108, 2.2], [136, 110, 2.4], [94, 146, 2.6], [112, 74, 2.2], [108, 146, 2]]};
  function lookOf(st) {
    if (st.look && FACE[st.look.kind]) return st.look;
    const sty = st.style || {};
    return {kind: 'ruti', bg: sty.bg || 'mint', o: sty};
  }
  // DiceBear 파일은 필요할 때만 받는다 (약 160KB)
  let diceP = null;
  function ensureDice() {
    if (window.RUTIDiceBear) return Promise.resolve(true);
    return diceP = diceP || new Promise(res => {
      const s = document.createElement('script'); s.src = '/static/avatars.js';
      s.onload = () => res(true); s.onerror = () => { diceP = null; res(false); };
      document.head.appendChild(s);
    });
  }
  const OPTIONAL = ['glasses', 'earrings', 'features', 'hairAccessories', 'freckles', 'beard'];
  function diceSVG(kind, o) {
    const D = window.RUTIDiceBear;
    const opt = {seed: 'ruti', size: 200, randomizeIds: true};
    OPTIONAL.forEach(k => { opt[k + 'Probability'] = 0; });
    for (const [k, v] of Object.entries(o || {})) {
      if (OPTIONAL.includes(k)) { if (v !== 'none') { opt[k] = [v]; opt[k + 'Probability'] = 100; } }
      else opt[k] = [v];
    }
    try { return D.createAvatar(D.styles[kind], opt).toString(); } catch { return ''; }
  }
  function marksSVG(F, has, k, dark) {
    const o = v => (v * k).toFixed(2), [cl, cr, fh, nose, el, er] = [F.cl, F.cr, F.fh, F.nose, F.el, F.er];
    const spot = dark ? '#7A4A30' : '#B98B6E', line = dark ? '#7A4A30' : '#C79A82';
    // 심할수록 개수가 늘고(최대 10개) 진해진다. 붉은 테두리 + 진한 가운데 + 빛 반사로 부풀어 보이게
    const acne = F.acne.slice(0, Math.max(1, Math.round(F.acne.length * k))).map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${(r * 1.5).toFixed(1)}" fill="#EC8E84" opacity=".22"/><circle cx="${x}" cy="${y}" r="${(r * .8).toFixed(2)}" fill="#DE7468"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${(r * .25).toFixed(2)}" fill="#fff" opacity=".6"/>`).join('');
    return [
      has('red') ? `<ellipse cx="${cl[0]}" cy="${cl[1]}" rx="16" ry="10" fill="#EE8C84" opacity="${o(.55)}"/><ellipse cx="${cr[0]}" cy="${cr[1]}" rx="16" ry="10" fill="#EE8C84" opacity="${o(.55)}"/>` : '',
      has('acne') ? `<g opacity="${Math.min(.85, .4 + k * .5).toFixed(2)}">${acne}</g>` : '',
      has('dry') ? `<g stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="${o(.95)}"><path d="M${cl[0] - 10} ${cl[1] - 12}l6-3M${cl[0] - 8} ${cl[1] - 6}l5-1M${cr[0] + 10} ${cr[1] - 12}l-6-3M${cr[0] + 8} ${cr[1] - 6}l-5-1"/></g>` : '',
      has('oil') ? `<ellipse cx="${fh[0]}" cy="${fh[1]}" rx="14" ry="4" fill="#fff" opacity="${o(.4)}"/><ellipse cx="${nose[0]}" cy="${nose[1]}" rx="4" ry="9" fill="#fff" opacity="${o(.5)}"/>` : '',
      has('tone') ? `<g fill="${spot}" opacity="${o(.55)}"><circle cx="${cl[0] - 2}" cy="${cl[1] - 16}" r="2"/><circle cx="${cl[0] + 4}" cy="${cl[1] - 20}" r="1.6"/><circle cx="${cr[0] + 2}" cy="${cr[1] - 18}" r="2"/><circle cx="${cr[0] - 4}" cy="${cr[1] - 12}" r="1.5"/></g>` : '',
      has('pore') ? `<g fill="${line}" opacity="${o(.7)}"><circle cx="${nose[0] - 4}" cy="${nose[1] + 2}" r="1"/><circle cx="${nose[0] + 4}" cy="${nose[1] + 2}" r="1"/><circle cx="${nose[0]}" cy="${nose[1] + 6}" r="1"/><circle cx="${nose[0] - 6}" cy="${nose[1] + 7}" r=".9"/><circle cx="${nose[0] + 6}" cy="${nose[1] + 7}" r=".9"/></g>` : '',
      has('wrinkle') ? `<g stroke="${line}" stroke-width="1.6" fill="none" opacity="${o(.8)}" stroke-linecap="round"><path d="M${el[0] - 8} ${el[1] + 8}q8 3 16 0M${er[0] - 8} ${er[1] + 8}q8 3 16 0M${fh[0] - 14} ${fh[1] - 4}q14-4 28 0"/></g>` : '',
    ].join('');
  }
  function rutiFace(o, mood) {
    const skin = (AV.skin[o.skin] || AV.skin.light)[0], hc = (AV.hair_color[o.hair_color] || AV.hair_color.brown)[0], dark = o.skin === 'deep';
    const eyes = mood === 3 ? '<path d="M76 98q8-8 16 0M108 98q8-8 16 0" stroke="#3A3330" stroke-width="3.2" fill="none" stroke-linecap="round"/>'
      : mood === 1 ? '<circle cx="84" cy="100" r="4" fill="#3A3330"/><circle cx="116" cy="100" r="4" fill="#3A3330"/><path d="M76 90l14-4M124 90l-14-4" stroke="#3A3330" stroke-width="2.4" stroke-linecap="round"/>'
      : '<circle cx="84" cy="100" r="4.4" fill="#3A3330"/><circle cx="116" cy="100" r="4.4" fill="#3A3330"/><circle cx="85.5" cy="98.5" r="1.4" fill="#fff"/><circle cx="117.5" cy="98.5" r="1.4" fill="#fff"/>';
    const mouth = mood === 3 ? '<path d="M88 124q12 12 24 0" stroke="#3A3330" stroke-width="3" fill="#E88C86" stroke-linecap="round"/>'
      : mood === 1 ? '<path d="M90 128q10-7 20 0" stroke="#3A3330" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<path d="M90 124q10 7 20 0" stroke="#3A3330" stroke-width="3" fill="none" stroke-linecap="round"/>';
    const BANGS = `<path d="M52 92c4-30 24-44 48-44s44 14 48 44c-10-18-26-28-48-28s-38 10-48 28z" fill="${hc}"/>`;
    const BOB = `<path d="M44 104c0-46 26-70 56-70s56 24 56 70c0 6-2 12-4 16-2-34-20-50-52-50s-50 16-52 50c-2-4-4-10-4-16z" fill="${hc}"/>`;
    const hair = {
      bob: [BOB, BANGS],
      long: [`<path d="M42 102c0-46 26-70 58-70s58 24 58 70v66q0 10-10 10h-18v-70H70v70H52q-10 0-10-10z" fill="${hc}"/>`, BANGS],
      short: [`<path d="M48 100c0-42 24-64 52-64s52 22 52 64c0 4-1 8-2 10-4-30-22-46-50-46s-46 16-50 46c-1-2-2-6-2-10z" fill="${hc}"/>`,
        `<path d="M52 92c4-30 24-44 48-44s44 14 48 44c-6-12-14-20-26-24-16 10-38 12-56 4-6 5-10 12-14 20z" fill="${hc}"/>`],
      bun: [`<circle cx="100" cy="32" r="17" fill="${hc}"/>` + BOB, BANGS],
    }[o.hair] || [BOB, BANGS];
    const acc = {
      ribbon: '<g transform="translate(142 58) rotate(20)"><path d="M0 0L-16-10v20zM0 0l16-10v20z" fill="#F27C9C"/><circle r="4.5" fill="#E35D80"/></g>',
      band: '<path d="M54 84q46-52 92 0" stroke="#F4A7B9" stroke-width="7" fill="none" stroke-linecap="round"/>',
      glasses: '<g stroke="#3A3330" stroke-width="2.6" fill="#fff" fill-opacity=".18"><circle cx="84" cy="100" r="12.5"/><circle cx="116" cy="100" r="12.5"/></g><path d="M96.5 99q3.5-3 7 0M71.5 98l-19-4M128.5 98l19-4" stroke="#3A3330" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
    }[o.acc] || '';
    return {dark, top: acc,
      base: `${hair[0]}<ellipse cx="100" cy="108" rx="50" ry="56" fill="${skin}"/><ellipse cx="50" cy="110" rx="7" ry="10" fill="${skin}"/><ellipse cx="150" cy="110" rx="7" ry="10" fill="${skin}"/>${hair[1]}` +
        `<ellipse cx="74" cy="118" rx="9" ry="5" fill="#F2A7A0" opacity="${dark ? '.3' : '.45'}"/><ellipse cx="126" cy="118" rx="9" ry="5" fill="#F2A7A0" opacity="${dark ? '.3' : '.45'}"/>`,
      after: `${eyes}<path d="M100 104v8" stroke="#000" stroke-opacity=".14" stroke-width="2.4" stroke-linecap="round"/>${mouth}`};
  }
  // opts.plain: 꾸미기 미리보기용 (피부 표시·레벨 장식 없이 생김새만)
  function avatarSVG(st, size = 120, opts = {}) {
    const k = st.intensity ?? 0.6, has = c => !opts.plain && (st.concerns || []).includes(c), lv = opts.plain ? 1 : (st.level || 1), mood = opts.plain ? 0 : (st.mood || 0);
    let look = lookOf(st);
    if (look.kind === 'photo' ? !st.image : look.kind !== 'ruti' && !window.RUTIDiceBear) look = {kind: 'ruti', bg: look.bg, o: {}};  // 그림이 없거나 아직 못 받았으면 기본 그림
    const bg = (AV.bg[look.bg] || AV.bg.mint)[0];
    let base, after = '', top = '', dark = false;
    if (look.kind === 'ruti') ({base, after, top, dark} = rutiFace(look.o || {}, mood));
    else if (look.kind === 'photo') {
      // AI 만화 그림 (data:image/...;base64 만 받는다)
      const src = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(st.image) ? st.image : '';
      base = `<image href="${src}" x="8" y="12" width="184" height="184" preserveAspectRatio="xMidYMid slice"/>`;
      after = mood === 1 ? '<path d="M158 70c5 8 8 12 8 16a8 8 0 0 1-16 0c0-4 3-8 8-16z" fill="#8EC5F0" stroke="#5A9AD0" stroke-width="1.5"/>' : '';
    } else {
      base = diceSVG(look.kind, look.o).replace(/^<svg /, '<svg x="0" y="0" ');
      dark = ['9e5622', '763900', 'c98b5e'].includes((look.o || {}).skinColor);
      // 오늘 기록: 안 좋으면 땀방울, 좋으면 반짝 (꾸민 얼굴 표정은 그대로)
      after = mood === 1 ? '<path d="M158 70c5 8 8 12 8 16a8 8 0 0 1-16 0c0-4 3-8 8-16z" fill="#8EC5F0" stroke="#5A9AD0" stroke-width="1.5"/>' : '';
    }
    const glow = !opts.plain && (k < 0.4 || mood === 3) ? '<g fill="#fff" opacity=".95"><path class="av-spark" d="M150 64l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path class="av-spark d2" d="M52 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>' : '';
    const crownUp = look.kind !== 'ruti' ? -8 : (look.o || {}).hair === 'bun' ? -14 : 0;
    const deco = [
      lv >= 2 ? '<g class="av-spark" fill="#FFD36E"><path d="M160 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g>' : '',
      lv >= 4 ? '<g transform="translate(40 50)"><circle r="7" fill="#F7A8B8"/><circle r="3" fill="#FFE08A"/>' +
        [0, 72, 144, 216, 288].map(a => `<circle r="5" fill="#F7A8B8" transform="rotate(${a}) translate(0 -8)"/>`).join('') + '<circle r="3.4" fill="#FFE08A"/></g>' : '',
      lv >= 6 ? `<g transform="translate(0 ${crownUp})"><path d="M74 34l10 14 16-18 16 18 10-14 4 26H70z" fill="#FFCF5C" stroke="#E4A92F" stroke-width="2" stroke-linejoin="round"/><circle cx="100" cy="40" r="3.5" fill="#F27C8C"/></g>` : '',
      // 크리스마스 (12월): 산타 모자. 왕관이 있으면 모자 대신 왕관
      !opts.plain && lv < 6 && typeof RUTI !== 'undefined' && RUTI.seasonKey && RUTI.seasonKey() === 'xmas' ? `<g transform="translate(0 ${crownUp - 4}) rotate(-12 100 40)"><path d="M62 52C70 24 92 8 122 12c-6 8 -4 18 4 28z" fill="#D9473F"/><path d="M110 12c8-3 17 2 18 10" stroke="#B8352E" stroke-width="3" fill="none"/><rect x="56" y="46" width="76" height="16" rx="8" fill="#fff" stroke="#E7E2DD" stroke-width="1.5"/><circle cx="128" cy="38" r="8" fill="#fff" stroke="#E7E2DD" stroke-width="1.5"/></g>` : '',
      lv >= 8 ? '<circle cx="100" cy="104" r="86" fill="none" stroke="#FFE7A3" stroke-width="3" stroke-dasharray="2 10" class="av-halo"/>' : '',
    ].join('');
    const cid = 'avc' + Math.random().toString(36).slice(2, 8);
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="내 피부 아바타${opts.plain ? '' : ' 레벨 ' + lv}">
      <defs><clipPath id="${cid}"><circle cx="100" cy="104" r="92"/></clipPath></defs>
      <circle cx="100" cy="104" r="92" fill="${bg}"/>
      <g clip-path="url(#${cid})">${base}${marksSVG(FACE[look.kind], has, k, dark)}${after}</g>${top}${glow}${deco}
    </svg>`;
  }
  function avatar(st, opts = {}) {
    const box = document.createElement('div');
    box.className = 'av-box'; box.innerHTML = avatarSVG(st, opts.size || 120, opts);
    return box;
  }

  // 상담 답을 기다리는 동안: RUTI 물방울이 고개를 갸웃하며 생각 (말풍선 점 세 개 + 바뀌는 한 줄)
  function thinking(lines = ['피부 정보를 살펴보는 중…', '성분을 확인하는 중…', '짧고 쉽게 다듬는 중…']) {
    const box = document.createElement('div');
    box.className = 'think';
    box.setAttribute('role', 'status');
    box.innerHTML = `<svg viewBox="0 0 120 90" width="96" height="72" aria-hidden="true">
      <g class="th-bubbles"><circle cx="78" cy="30" r="3" fill="#CFE5DA"/><circle cx="86" cy="20" r="4.5" fill="#CFE5DA"/>
        <rect x="88" y="2" width="30" height="18" rx="9" fill="#CFE5DA"/>
        <circle class="th-dot" cx="96" cy="11" r="2.4" fill="#4F7D6E"/><circle class="th-dot d2" cx="103" cy="11" r="2.4" fill="#4F7D6E"/><circle class="th-dot d3" cx="110" cy="11" r="2.4" fill="#4F7D6E"/></g>
      <g class="th-tilt" style="transform-origin:46px 80px">
        <path d="M46 18c14 17 23 29 23 41a23 23 0 0 1-46 0c0-12 9-24 23-41z" fill="#9CCBB8"/>
        <path d="M37 38c-4 7-6 13-6 19" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6" fill="none"/>
        <circle cx="39" cy="58" r="2.6" fill="#3A3330"/><circle cx="54" cy="56" r="2.6" fill="#3A3330"/>
        <circle class="th-look" cx="40" cy="57" r=".9" fill="#fff"/><circle class="th-look" cx="55" cy="55" r=".9" fill="#fff"/>
        <ellipse cx="34" cy="66" rx="4" ry="2.4" fill="#F2A7A0" opacity=".7"/><ellipse cx="59" cy="64" rx="4" ry="2.4" fill="#F2A7A0" opacity=".7"/>
        <path d="M43 68q4 2 8 0" stroke="#3A3330" stroke-width="2" fill="none" stroke-linecap="round"/>
      </g></svg><span class="th-text"></span>`;
    // 금방 끝나는 답에는 글자를 띄우지 않는다. 2초 넘게 걸릴 때만 '무엇을 하는 중인지' 보여준다
    let i = -1;
    box.setAttribute('aria-label', '답을 준비하고 있어요');
    if (!lines.length) return box;  // 글 없이 물방울만
    const t = setInterval(() => {
      if (!box.isConnected) return clearInterval(t);
      i = (i + 1) % lines.length; box.querySelector('.th-text').textContent = lines[i];
    }, 2000);
    return box;
  }

  // 상담 말풍선 옆 RUTI 얼굴 (작은 물방울)
  function face(size = 34) {
    const box = document.createElement('span');
    box.className = 'ruti-face'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<svg viewBox="0 0 60 60" width="${size}" height="${size}"><circle cx="30" cy="30" r="29" fill="#EAF2EE"/>
      <path d="M30 9c10 12 16 21 16 29a16 16 0 0 1-32 0c0-8 6-17 16-29z" fill="#9CCBB8"/>
      <path d="M24 24c-3 5-4 9-4 13" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6" fill="none"/>
      <circle cx="25" cy="39" r="2" fill="#3A3330"/><circle cx="35" cy="39" r="2" fill="#3A3330"/>
      <ellipse cx="21" cy="44" rx="2.6" ry="1.6" fill="#F2A7A0" opacity=".8"/><ellipse cx="39" cy="44" rx="2.6" ry="1.6" fill="#F2A7A0" opacity=".8"/>
      <path d="M27 45q3 2.4 6 0" stroke="#3A3330" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
    return box;
  }

  const CSS = `.p-art{flex:0 0 auto;display:flex;align-items:center;justify-content:center;border-radius:16px;background:var(--soft,#EAF2EE);overflow:hidden}
.p-art img{width:100%;height:100%;object-fit:cover}
.hero-art{margin:4px 0 14px}.hero-svg{width:100%;height:auto;display:block}
@keyframes hFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes hBubble{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-70px);opacity:0}}
@keyframes hSpin{to{transform:rotate(360deg)}}@keyframes hTw{0%,100%{opacity:.3}50%{opacity:1}}
.h-float{animation:hFloat 3.2s ease-in-out infinite}.h-float2{animation:hFloat 4.5s ease-in-out infinite}
.h-bubble{animation:hBubble 4.2s ease-in infinite}.h-bubble.d2{animation-delay:1.4s}.h-bubble.d3{animation-delay:2.6s}
.h-spin{animation:hSpin 24s linear infinite}.h-twinkle{animation:hTw 2.4s ease-in-out infinite}.h-twinkle.d2{animation-delay:.8s}.h-twinkle.d3{animation-delay:1.6s}
@keyframes avSp{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.1)}}.av-spark{animation:avSp 2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}.av-spark.d2{animation-delay:.9s}
@keyframes thTilt{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(7deg)}}@keyframes thDot{0%,80%,100%{opacity:.25}40%{opacity:1}}
@keyframes thPop{0%{transform:scale(.6);opacity:0}100%{transform:scale(1);opacity:1}}
.think{display:flex;align-items:center;gap:8px;padding:2px 4px}.th-tilt{animation:thTilt 1.6s ease-in-out infinite}
.th-dot{animation:thDot 1.2s infinite}.th-dot.d2{animation-delay:.2s}.th-dot.d3{animation-delay:.4s}
.th-bubbles{animation:thPop .5s ease-out both;transform-origin:80px 30px}.th-text{font-size:13.5px;color:var(--muted,#736A64)}
@keyframes avHalo{to{stroke-dashoffset:-48}}.av-halo{animation:avHalo 6s linear infinite}
@media (prefers-reduced-motion:reduce){.th-tilt,.th-dot,.av-spark,.av-halo,.h-float,.h-float2,.h-bubble,.h-spin,.h-twinkle{animation:none}}`;
  if (!document.getElementById('art-style')) {
    const st = document.createElement('style'); st.id = 'art-style'; st.textContent = CSS; document.head.append(st);
  }
  const R = root.RUTI || root;
  R.art = {product, productSVG, hero, kindOf, avatar, avatarSVG, AV, ensureDice, lookOf, thinking, face};
})(typeof RUTI !== 'undefined' ? {RUTI} : window);
