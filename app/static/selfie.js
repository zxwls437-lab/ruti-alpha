// 셀카로 아바타 만들기
//  A) 닮은 아바타: 사진은 폰 밖으로 나가지 않는다. 얼굴을 동그라미에 맞추면 피부색·머리색·머리 길이를 읽어 부품을 고른다
//  B) AI 만화 그림: 별도 동의 후 서버를 거쳐 OpenAI로 보내 그림으로 바꾼다 (원본은 저장하지 않음)
(function (R) {
  const el = (...a) => R.el(...a);
  const SIZE = 300, OVAL = {x: 150, y: 140, rx: 72, ry: 95};

  // 사진 고르기 (폰에서는 카메라/앨범 선택 창이 뜬다)
  function pickFile() {
    return new Promise(resolve => {
      const inp = el('input', {type: 'file', accept: 'image/*', style: 'display:none'});
      inp.onchange = () => { resolve(inp.files && inp.files[0] || null); inp.remove(); };
      document.body.append(inp); inp.click();
    });
  }
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('사진을 열지 못했어요')); };
      img.src = url;
    });
  }

  // ---------- 색 읽기 (모두 이 폰 안에서) ----------
  function avg(ctx, x, y, w, h) {
    const d = ctx.getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (l < 8 || l > 250) continue;  // 반사·그림자 끝은 뺀다
      r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
    }
    return n ? [r / n, g / n, b / n] : null;
  }
  const dist = (a, b) => a && b ? Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.2, a[2] - b[2]) : 999;
  const hex = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  const nearest = (rgb, list) => list.reduce((best, h) => dist(rgb, hex(h)) < dist(rgb, hex(best)) ? h : best, list[0]);

  function readFace(ctx) {
    const {x, y, rx, ry} = OVAL;
    const cheekL = avg(ctx, x - rx * .62, y + ry * .2, 18, 18), cheekR = avg(ctx, x + rx * .62 - 18, y + ry * .2, 18, 18);
    const forehead = avg(ctx, x - 15, y - ry * .55, 30, 14);
    const skins = [cheekL, cheekR, forehead].filter(Boolean);
    const skin = skins.length ? [0, 1, 2].map(i => skins.reduce((s, c) => s + c[i], 0) / skins.length) : [242, 211, 177];
    // 머리: 정수리 위 → 없으면(이마와 비슷하면) 관자놀이 옆
    let hair = avg(ctx, x - 30, y - ry - 14, 60, 14);
    if (dist(hair, skin) < 45) hair = avg(ctx, x - rx - 14, y - ry * .45, 14, 26) || hair;
    const bald = dist(hair, skin) < 45;
    // 긴 머리: 턱 양옆 아래까지 머리색이 이어지면
    const lowL = avg(ctx, x - rx - 20, y + ry * .55, 16, 34), lowR = avg(ctx, x + rx + 4, y + ry * .55, 16, 34);
    const long = !bald && dist(lowL, hair) < 60 && dist(lowR, hair) < 60 && dist(lowL, skin) > 40;
    return {skin, hair: bald ? null : hair, long};
  }

  // 읽은 색을 스타일별 부품으로
  const SKINS = ['fbe3d3', 'f2d3b1', 'e8b48f', 'ecad80', 'c98b5e', '9e5622', '763900'];
  const HAIRS = ['0e0e0e', '2e2a2a', '562306', '6a4e35', '796a45', 'ac6511', 'cb6820', 'b9a05f', 'e5d7a3', 'afafaf', 'ab2a18', 'dba3be', '85c2c6', '592454', '3eac2c'];
  function toParts(kind, m, cur = {}) {
    if (kind === 'ruti') {
      const AV = R.art.AV, pickKey = (rgb, group) => Object.keys(group).reduce((b, k) => dist(rgb, hex(group[k][0].slice(1))) < dist(rgb, hex(group[b][0].slice(1))) ? k : b);
      return {skin: pickKey(m.skin.map(v => Math.min(255, v * 1.08)), AV.skin), ...(m.hair ? {hair_color: pickKey(m.hair, AV.hair_color)} : {}),
        hair: m.long ? 'long' : (cur.hair === 'long' ? 'bob' : cur.hair || 'bob')};
    }
    // 사진은 대체로 어둡게 나와서 피부는 조금 밝혀서 비교한다
    const out = {skinColor: nearest(m.skin.map(v => Math.min(255, v * 1.08)), SKINS)};
    if (m.hair) out.hairColor = nearest(m.hair, HAIRS);
    const isLong = h => kind === 'adventurer' ? /^long/.test(h || '') : null;
    if (kind === 'adventurer' && isLong(cur.hair) !== m.long) out.hair = m.long ? 'long12' : 'short02';
    if (kind === 'lorelei' && m.long && !cur.hair) out.hair = 'variant12';
    return out;
  }

  // ---------- A) 얼굴 맞추기 화면 ----------
  async function align(file, onMatch) {
    let img;
    try { img = await loadImage(file); } catch (e) { R.toast(e.message); return; }
    const cv = el('canvas', {width: SIZE, height: SIZE, class: 'sf-canvas', 'aria-label': '사진을 움직여 얼굴을 동그라미 안에 맞춰 주세요'});
    const ctx = cv.getContext('2d', {willReadFrequently: true});
    const base = Math.max(SIZE / img.width, SIZE / img.height);
    let zoom = 1, dx = 0, dy = 0;
    const paint = guide => {
      const sc = base * zoom, w = img.width * sc, h = img.height * sc;
      ctx.fillStyle = '#ddd'; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(img, (SIZE - w) / 2 + dx, (SIZE - h) / 2 + dy, w, h);
      if (!guide) return;
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.rect(0, 0, SIZE, SIZE);
      ctx.ellipse(OVAL.x, OVAL.y, OVAL.rx, OVAL.ry, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]); ctx.beginPath();
      ctx.ellipse(OVAL.x, OVAL.y, OVAL.rx, OVAL.ry, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    };
    let drag = null;
    cv.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, dx, dy}; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = SIZE / cv.getBoundingClientRect().width;
      dx = drag.dx + (e.clientX - drag.x) * k; dy = drag.dy + (e.clientY - drag.y) * k; paint(true);
    });
    cv.addEventListener('pointerup', () => { drag = null; });
    const range = el('input', {type: 'range', min: '1', max: '3', step: '0.02', value: '1', 'aria-label': '사진 크기', class: 'sf-zoom'});
    range.oninput = () => { zoom = +range.value; paint(true); };
    const go = el('button', {type: 'button', class: 'btn', style: 'width:100%;margin-top:10px'}, '이 얼굴로 만들기');
    const s = R.sheet(el('h2', {style: 'margin:4px 0 4px'}, '얼굴을 동그라미에 맞춰 주세요'),
      el('p', {class: 'muted', style: 'margin:0 0 10px;font-size:13.5px'}, '손가락으로 사진을 움직이고, 아래 막대로 크기를 맞춰요. 정면·밝은 곳 사진이 잘 맞아요.'),
      el('div', {class: 'sf-wrap'}, cv), el('div', {class: 'sf-zoom-row'}, '🔍', range), go,
      el('p', {class: 'muted', style: 'font-size:12px;margin-top:8px'}, '🔒 사진은 이 폰 안에서만 쓰고 어디에도 보내거나 저장하지 않아요.'));
    paint(true);
    go.onclick = () => {
      paint(false); const m = readFace(ctx);
      ctx.clearRect(0, 0, SIZE, SIZE); img.src = '';  // 사진을 바로 지운다
      s.close(); onMatch(m);
    };
  }

  // ---------- B) AI 만화 그림 ----------
  async function resizeForUpload(file) {
    const img = await loadImage(file);
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = el('canvas', {width: Math.round(img.width * scale), height: Math.round(img.height * scale)});
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.9);
    c.width = c.height = 0; img.src = '';
    return data;
  }
  async function cartoon(onCartoon) {
    let info;
    try { info = await R.api('/routine/avatar/cartoon'); } catch (e) { R.toast(e.message); return; }
    const q = info.quota, left = q.left === null ? '' : `남은 횟수 ${q.left}번 (30일에 ${q.limit}번${q.plus ? '' : ' · Plus는 더 많이'})`;
    const agree = el('input', {type: 'checkbox'});
    const go = el('button', {type: 'button', class: 'btn', style: 'width:100%;margin-top:12px', disabled: true}, '📸 셀카 고르기');
    agree.onchange = () => { go.disabled = !agree.checked || q.left === 0; };
    const body = el('div', {},
      el('ul', {class: 'sf-list'},
        el('li', {}, '사진을 ', el('b', {}, 'OpenAI(미국)'), '로 보내 만화 그림으로 바꿔요.'),
        el('li', {}, el('b', {}, '원본 사진은 그림이 나오면 바로 버려요.'), ' RUTI 서버에 저장하지 않아요.'),
        el('li', {}, '만든 그림만 내 아바타로 저장되고, 언제든 지우거나 탈퇴하면 함께 지워져요.'),
        el('li', {}, '그림을 만드는 데 30초~1분 걸려요.')),
      left ? el('p', {class: 'muted', style: 'margin:6px 0'}, left) : null,
      el('label', {class: 'sf-agree'}, agree, ' 위 내용을 읽었고, 얼굴 사진을 그림으로 바꾸는 데 동의해요'),
      go,
      info.has_image ? el('button', {type: 'button', class: 'btn secondary', style: 'width:100%;margin-top:8px', onclick: async () => {
        if (!await R.ask('AI 그림을 지울까요?', '지우면 되돌릴 수 없어요. 횟수는 돌아오지 않아요.', '지우기', true)) return;
        try { await R.api('/routine/avatar/cartoon', {method: 'DELETE'}); s.close(); R.toast('AI 그림을 지웠어요'); onCartoon(null); } catch (e) { R.toast(e.message); }
      }}, '저장된 AI 그림 지우기') : null);
    const s = R.sheet(el('h2', {style: 'margin:4px 0 8px'}, '✨ AI로 만화 그림 만들기'), body);
    go.onclick = async () => {
      const file = await pickFile(); if (!file) return;
      let data;
      try { data = await resizeForUpload(file); } catch (e) { R.toast(e.message); return; }
      const think = R.art.thinking(['얼굴 특징을 살펴보는 중…', '밑그림을 그리는 중…', '색을 칠하는 중…', '거의 다 됐어요…']);
      body.replaceChildren(think, el('p', {class: 'muted', style: 'text-align:center'}, '창을 닫지 말고 잠시만 기다려 주세요 (최대 1분)'));
      try {
        const r = await R.api('/routine/avatar/cartoon', {method: 'POST', body: {image: data, agree: true}});
        data = null;
        const use = el('button', {type: 'button', class: 'btn', style: 'width:100%;margin-top:12px'}, '이 그림 쓰기');
        use.onclick = () => { s.close(); onCartoon(r.image); };
        body.replaceChildren(el('div', {class: 'sf-result'}, el('img', {src: r.image, alt: 'AI가 그린 내 아바타'})), use,
          el('p', {class: 'muted', style: 'text-align:center;font-size:12.5px'}, '원본 사진은 이미 지웠어요. 저장을 눌러야 아바타에 적용돼요.'));
      } catch (e) {
        data = null;
        body.replaceChildren(el('p', {class: 'warn'}, e.message), el('button', {type: 'button', class: 'btn secondary', style: 'width:100%', onclick: () => s.close()}, '닫기'));
      }
    };
  }

  // 시작 창: 두 가지 중 고르기
  function open({ok, onMatch, onCartoon}) {
    const s = R.sheet(el('h2', {style: 'margin:4px 0 10px'}, '📸 셀카로 아바타 만들기'),
      el('button', {type: 'button', class: 'sf-choice', onclick: async () => { s.close(); const f = await pickFile(); if (f) align(f, onMatch); }},
        el('b', {}, '닮은 아바타 자동 맞추기'), el('span', {}, '피부색·머리색·머리 길이를 읽어 맞춰요 · 무료'),
        el('small', {}, '🔒 사진은 폰 밖으로 나가지 않아요')),
      el('button', {type: 'button', class: 'sf-choice', onclick: () => { s.close(); cartoon(onCartoon); }},
        el('b', {}, '✨ AI 만화 그림'), el('span', {}, '내 얼굴을 닮은 만화 캐릭터로 그려요'),
        el('small', {}, '동의 필요 · 30일 횟수 제한')),
      ok ? null : el('p', {class: 'muted', style: 'font-size:12px'}, '일러스트 그림 파일을 받지 못해 RUTI 기본 그림으로 맞춰요.'));
    return s;
  }

  R.selfie = {open, toParts, readFace, OVAL};
})(RUTI);
