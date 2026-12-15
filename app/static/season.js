// RUTI 계절 테마: 날짜(한국 시간)에 맞춰 자동으로 바뀐다.
// 12월 크리스마스 · 1~2월 겨울 · 3~5월 봄 · 6~8월 여름 · 9~11월 가을
// - 화면에 눈·꽃잎·낙엽이 살짝 내린다 (끌 수 있음, 움직임 줄이기 설정이면 안 내림)
// - 크리스마스엔 로고에 산타 모자, 머리글 아래 꼬마전구, 아바타에 산타 모자
// - 홈에 계절 피부 팁 카드
(() => {
  const R = typeof RUTI !== 'undefined' ? RUTI : window.RUTI; if (!R || !R.seasonKey) return;
  const key = R.seasonKey();
  const FX_KEY = 'ruti_fx_off', HIDE_KEY = 'ruti_season_hide_' + key + '_' + new Date().getFullYear();
  const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 저장 못 해도 괜찮음 */ } }};
  const S = {
    xmas: {name: '크리스마스', fx: 'snow', title: '메리 크리스마스', sub: '찬 바람과 난방 때문에 피부가 쉽게 건조해져요. 오늘 밤엔 보습 크림을 한 겹 더 발라 주세요.', go: ['/routine', '저녁 루틴 보기'], fxName: '눈'},
    winter: {name: '겨울', fx: 'snow', title: '포근한 겨울 보내세요', sub: '실내가 건조하면 피부 속 수분이 빠져나가요. 가습기나 젖은 수건으로 습도를 챙겨 주세요.', go: ['/routine', '보습 루틴 보기'], fxName: '눈'},
    spring: {name: '봄', fx: 'petal', title: '봄이 왔어요', sub: '꽃가루·미세먼지가 많은 날엔 저녁 세안을 꼼꼼히 해 주세요. 자극이 느껴지면 순한 제품으로요.', go: ['/scan', '내 제품 성분 보기'], fxName: '꽃잎'},
    summer: {name: '여름', fx: 'bubble', title: '여름엔 선크림 덧바르기', sub: '땀과 피지로 선크림이 쉽게 지워져요. 밖에 있을 땐 2~3시간마다 덧발라 주세요.', go: ['/routine', '아침 루틴 보기'], fxName: '물방울'},
    autumn: {name: '가을', fx: 'leaf', title: '환절기 피부 지키기', sub: '일교차가 크면 피부가 예민해지기 쉬워요. 새 제품은 한 번에 하나씩 천천히 바꿔 보세요.', go: ['/routine', '내 루틴 보기'], fxName: '낙엽'},
  }[key];
  if (!S) return;
  document.documentElement.dataset.season = key;

  // ---------- 그림 ----------
  const HAT = '<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M5 25C9 12 18 4 30 5c-3 4-2 9 1 14z" fill="#D9473F"/><path d="M24 6c4-2 9 0 10 4" stroke="#B8352E" stroke-width="2" fill="none"/><rect x="2" y="22" width="32" height="8" rx="4" fill="#fff" stroke="#E7E2DD"/><circle cx="34" cy="12" r="4.5" fill="#fff" stroke="#E7E2DD"/></svg>';
  const ART = {
    xmas: `<svg viewBox="0 0 140 120" aria-hidden="true">
      <ellipse cx="70" cy="112" rx="64" ry="8" fill="#fff" opacity=".9"/>
      <rect x="64" y="92" width="12" height="16" rx="2" fill="#8A5A3B"/>
      <path d="M70 14L36 62h14L28 92h84L90 62h14z" fill="#1F8A5B"/><path d="M70 14L48 46h44z" fill="#27A56D"/>
      <path d="M44 70q26 10 52 -4M38 88q32 8 64 -4" stroke="#FFD66B" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <g class="sz-twinkle"><circle cx="58" cy="50" r="4" fill="#D9473F"/><circle cx="82" cy="58" r="4" fill="#4E8FE0"/><circle cx="54" cy="78" r="4.5" fill="#FFD66B"/><circle cx="88" cy="82" r="4.5" fill="#D9473F"/><circle cx="72" cy="70" r="3.5" fill="#F29BC0"/></g>
      <path class="sz-star" d="M70 2l3.5 7.5 8 1-6 5.5 1.6 8-7.1-4-7.1 4 1.6-8-6-5.5 8-1z" fill="#FFD66B" stroke="#E7AE2F" stroke-width="1.2"/>
      <rect x="96" y="90" width="22" height="18" rx="3" fill="#D9473F"/><rect x="105" y="90" width="4" height="18" fill="#FFD66B"/><path d="M107 90c-6-8 -12 -2 0 0c12 -2 6 -8 0 0" stroke="#FFD66B" stroke-width="2.4" fill="none"/>
      <rect x="18" y="94" width="20" height="14" rx="3" fill="#4E8FE0"/><rect x="26" y="94" width="4" height="14" fill="#fff"/></svg>`,
    winter: `<svg viewBox="0 0 140 120" aria-hidden="true"><ellipse cx="70" cy="112" rx="64" ry="8" fill="#fff"/>
      <circle cx="70" cy="86" r="26" fill="#fff" stroke="#D9E4EE" stroke-width="2"/><circle cx="70" cy="46" r="18" fill="#fff" stroke="#D9E4EE" stroke-width="2"/>
      <circle cx="64" cy="43" r="2.4" fill="#3A3330"/><circle cx="76" cy="43" r="2.4" fill="#3A3330"/><path d="M70 49l12 3-12 2z" fill="#F29A4A"/>
      <path d="M52 60q18 10 36 0l-2 8q-16 7 -32 0z" fill="#D9473F"/><rect x="58" y="22" width="24" height="10" rx="3" fill="#4E8FE0"/><rect x="62" y="10" width="16" height="14" rx="3" fill="#4E8FE0"/>
      <circle cx="70" cy="80" r="2.6" fill="#3A3330"/><circle cx="70" cy="92" r="2.6" fill="#3A3330"/></svg>`,
    spring: `<svg viewBox="0 0 140 120" aria-hidden="true"><path d="M20 112C40 70 70 50 110 30" stroke="#8A5A3B" stroke-width="6" fill="none" stroke-linecap="round"/>
      ${[[52, 66], [78, 48], [100, 34], [36, 88], [92, 62]].map(([x, y], i) => `<g transform="translate(${x} ${y})" class="${i % 2 ? 'sz-twinkle' : ''}">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="6" ry="9" fill="#F8B9CF" transform="rotate(${a}) translate(0 -8)"/>`).join('')}<circle r="4" fill="#FFD66B"/></g>`).join('')}</svg>`,
    summer: `<svg viewBox="0 0 140 120" aria-hidden="true"><circle cx="104" cy="30" r="18" fill="#FFC94D" class="sz-twinkle"/>
      <path d="M0 84q17 -12 35 0t35 0t35 0t35 0V120H0z" fill="#7CC4F0"/><path d="M0 96q17 -10 35 0t35 0t35 0t35 0V120H0z" fill="#4EA8E0"/>
      <rect x="34" y="40" width="22" height="44" rx="8" fill="#fff" stroke="#4EA8E0" stroke-width="2"/><rect x="39" y="30" width="12" height="11" rx="3" fill="#FFC94D"/><text x="45" y="66" font-size="9" text-anchor="middle" font-weight="800" fill="#4EA8E0">SPF</text></svg>`,
    autumn: `<svg viewBox="0 0 140 120" aria-hidden="true">${[[40, 50, '#E8833A', -20], [80, 36, '#D9473F', 15], [100, 74, '#F2B33D', 40], [56, 86, '#C9672E', -40]].map(([x, y, c, r]) =>
      `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 -22C12 -14 14 4 0 20C-14 4 -12 -14 0 -22z" fill="${c}"/><path d="M0 -18V24" stroke="#8A5A3B" stroke-width="2"/></g>`).join('')}</svg>`,
  };

  // ---------- 내리는 효과 ----------
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fx = null;
  function startFx(){
    if (fx || reduce || store.get(FX_KEY)) return;
    fx = R.el('div', {class: 'season-fx', 'aria-hidden': 'true'});
    const n = innerWidth > 900 ? 30 : 18;
    for (let i = 0; i < n; i++) {
      const p = R.el('i', {class: 'sz-' + S.fx});
      const size = S.fx === 'snow' ? 4 + Math.random() * 6 : 8 + Math.random() * 7;
      p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${9 + Math.random() * 10}s,${3 + Math.random() * 3}s;animation-delay:-${Math.random() * 18}s,-${Math.random() * 3}s;opacity:${.45 + Math.random() * .5}`;
      fx.append(p);
    }
    document.body.append(fx);
  }
  function stopFx(){ if (fx) fx.remove(); fx = null; }

  // ---------- 머리글 장식 ----------
  function decorate(){
    const top = document.querySelector('.topbar'); if (!top) return;
    const logo = top.querySelector('b');
    if (key === 'xmas' && logo && !logo.querySelector('.sz-hat')) { const h = R.el('span', {class: 'sz-hat'}); h.innerHTML = HAT; logo.prepend(h); }
    if (key === 'xmas' && !top.querySelector('.sz-lights')) {
      const w = R.el('div', {class: 'sz-lights', 'aria-hidden': 'true'});
      const colors = ['#D9473F', '#FFD66B', '#27A56D', '#4E8FE0', '#F29BC0'];
      w.innerHTML = `<svg width="100%" height="18" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="szl" width="60" height="18" patternUnits="userSpaceOnUse"><path d="M0 3q15 9 30 0t30 0" stroke="#7A8A84" stroke-width="1.2" fill="none"/>${[0, 1].map(j =>
        `<g class="sz-bulb b${j}"><rect x="${13 + j * 30}" y="6" width="4" height="3" fill="#7A8A84"/><ellipse cx="${15 + j * 30}" cy="12" rx="3.6" ry="5" fill="${colors[(j * 2) % 5]}"/></g>`).join('')}</pattern></defs><rect width="100%" height="18" fill="url(#szl)"/></svg>`;
      top.append(w);
    }
  }

  // ---------- 홈 계절 카드 (디자인 4.0: 계절 그림 + 떨어지는 눈·꽃잎·낙엽) ----------
  const CARD = {
    xmas: ['건조한 연말, 보습 한 겹 더', '찬 바람 부는 날,\n보습 순서를 바꿔보세요'],
    winter: ['찬 바람 · 난방으로 건조한 겨울', '당김이 심한 날,\n보습 순서를 바꿔보세요'],
    spring: ['꽃가루 · 미세먼지 많은 봄', '따끔거리는 날엔\n세안부터 순하게'],
    summer: ['자외선 강한 여름', '번들거리는 날엔\n가볍게 한 겹만'],
    autumn: ['일교차 큰 환절기', '푸석해지는 환절기,\n장벽부터 챙겨요'],
  }[key];
  const SCENE_KEY = key === 'xmas' ? 'winter' : key;
  function cardFx(box){
    if (reduce || store.get(FX_KEY)) return;
    const kind = {winter: 'snow', spring: 'petal', summer: 'spark', autumn: 'leaf'}[SCENE_KEY];
    const n = kind === 'spark' ? 12 : 20;
    for (let i = 0; i < n; i++) {
      const p = R.el('span', {class: 'sz-p ' + (kind === 'leaf' ? '' : kind)});
      const dur = 7 + Math.random() * 7, z = kind === 'snow' ? 2 + Math.random() * 3.5 : kind === 'spark' ? 2 + Math.random() * 2.5 : 8 + Math.random() * 6;
      p.style.cssText = `left:${Math.random() * 100}%;width:${z}px;height:${kind === 'petal' ? z * .75 : z}px;animation-duration:${dur}s;animation-delay:-${Math.random() * dur}s;--sw:${(Math.random() - .5) * 60}px;opacity:${.6 + Math.random() * .4}`;
      if (kind === 'leaf') p.innerHTML = `<svg width="${z}" height="${z}" viewBox="-11 -11 22 24" style="color:${['#D9622B', '#EE9A35', '#C8432A'][i % 3]};display:block"><use href="#d4leaf"/></svg>`;
      box.append(p);
    }
  }
  function guide(){
    const fxBtn = R.el('button', {type: 'button', class: 'ghost'});
    const setFx = () => { fxBtn.textContent = store.get(FX_KEY) ? `${S.fxName} 효과 켜기` : `${S.fxName} 효과 끄기`; };
    fxBtn.onclick = () => { if (store.get(FX_KEY)) { store.set(FX_KEY, null); startFx(); } else { store.set(FX_KEY, '1'); stopFx(); document.querySelectorAll('.sz-cfx').forEach(b => b.replaceChildren()); } setFx(); };
    setFx();
    R.sheet(R.el('span', {class: 'sp-kicker'}, `${S.name} 피부 가이드`), R.el('h2', {style: 'margin:2px 0 8px'}, S.title),
      R.el('p', {style: 'line-height:1.7'}, S.sub),
      R.el('a', {class: 'sp-cta', href: S.go[0]}, S.go[1]),
      reduce ? null : R.el('div', {style: 'margin-top:10px'}, fxBtn));
  }
  function banner(){
    if (location.pathname !== '/home' && location.pathname !== '/') return;
    // 매일 할 일(오늘 할 일·피부 기록)을 먼저, 계절 가이드는 그 아래에
    const anchor = document.querySelector('#app #sky:not(.in-combo)') || document.querySelector('#app #todo') || document.querySelector('#app #week') || document.querySelector('#app .hello');
    if (!anchor || document.querySelector('.season-card') || store.get(HIDE_KEY)) return;
    if (!window.RUTI_SCENE) { const sc = R.el('script', {src: '/static/season-art.js'}); sc.onload = banner; document.head.append(sc); return; }
    const fxBox = R.el('div', {class: 'sz-cfx', 'aria-hidden': 'true'});
    const card = R.el('section', {class: 'season-card d4', 'aria-label': `${S.name} 피부 가이드`});
    card.innerHTML = window.RUTI_SCENE[SCENE_KEY];
    card.append(fxBox,
      R.el('div', {class: 'sz-tx'}, R.el('span', {class: 'sz-kicker'}, CARD[0]), R.el('b', {class: 'sz-title'}, CARD[1])),
      R.el('button', {type: 'button', class: 'sz-go', onclick: guide}, '가이드 보기', R.ico('chev', 18)),
      R.el('button', {type: 'button', class: 'sz-x', 'aria-label': '계절 카드 닫기', onclick: () => { store.set(HIDE_KEY, '1'); card.remove(); }}, '×'));
    const h = R.el('h2', {class: 'sec-h sz-h'}, R.el('small', {}, `이번 ${S.name === '크리스마스' ? '겨울' : S.name}`), `${S.name === '크리스마스' ? '겨울' : S.name} 피부 가이드`);
    anchor.after(h, card);
    cardFx(fxBox);
  }

  // ---------- 이번 시즌 추천 (내 피부 정보 + 계절, 규칙) ----------
  const PICK_IC = {cream: 'bottle', oil: 'drop', serum: 'drop', calm: 'leaf', sun: 'sun', cleanser: 'bubble', brighten: 'spark', wrinkle: 'moon', bha: 'bubble', pha: 'leaf'};
  async function picks(){
    if (location.pathname !== '/home' && location.pathname !== '/') return;
    if (document.querySelector('.season-picks') || !R.api || !R.token) return;
    let r; try { r = await R.api('/routine/season?season=' + key); } catch { return; }
    const anchor = document.querySelector('#recentBox') || document.querySelector('.season-card') || document.querySelector('#app .hello'); if (!anchor || !r.picks || !r.picks.length) return;
    const who = r.skin ? `${r.skin} 피부` : '내 피부';
    const box = R.el('section', {class: 'season-picks card'},
      R.el('div', {class: 'sp-head'}, R.el('div', {}, R.el('span', {class: 'sp-kicker'}, `${S.name} 시즌 추천`), R.el('h3', {}, `${who}에 맞춘 이번 시즌 화장품`)),
        R.el('span', {class: 'sp-count'}, r.picks.length + '가지')),
      ...r.picks.map(p => R.el('button', {type: 'button', class: 'sp-row', onclick: () => pickSheet(p)},
        R.el('span', {class: 'sp-ic', 'aria-hidden': 'true'}, R.ico(PICK_IC[p.key] || 'bottle', 20)),
        R.el('span', {class: 'sp-txt'}, R.el('b', {}, p.title), R.el('span', {}, p.look_for.length ? p.look_for.slice(0, 3).join(' · ') : p.why)),
        R.el('span', {class: 'sp-go', 'aria-hidden': 'true'}, '›'))),
      r.needs_skin_info ? R.el('a', {class: 'sp-more', href: '/mypage'}, '내 피부 정보를 고르면 더 딱 맞게 골라 드려요 ›') : null);
    anchor.after(box);
  }
  function pickSheet(p){
    const list = R.el('div', {});
    R.sheet(R.el('span', {class: 'sp-kicker'}, `${S.name} 시즌 추천`), R.el('h2', {style: 'margin:2px 0 8px'}, p.title),
      R.el('p', {style: 'line-height:1.65'}, p.why),
      p.look_for.length ? R.el('div', {class: 'sp-look'}, R.el('b', {}, '이 성분을 찾아보세요'), R.el('div', {}, ...p.look_for.map(f => R.el('span', {class: 'tag'}, f)))) : null,
      list,
      R.el('a', {class: 'sp-cta', href: '/scan'}, '내 제품 뒷면 찍어서 확인하기'),
      R.el('p', {class: 'muted', style: 'font-size:12.5px;margin-top:10px'}, '광고가 아니라 계절과 내 피부 정보로 고른 일반적인 안내예요. 새 제품은 팔 안쪽에 먼저 발라 보세요.'));
    if (p.examples) {
      list.append(R.el('p', {class: 'muted'}, '제품 예시를 찾는 중…'));
      R.api('/routine/examples?kind=' + p.examples).then(r => {
        const items = (r.products || []).slice(0, 5);
        list.replaceChildren(...(items.length ? [R.el('b', {class: 'sp-exh'}, '식약처에 신고된 제품 예시'),
          ...items.map(x => R.el('button', {type: 'button', class: 'sp-ex', onclick: () => R.openShop && R.openShop(x)},
            R.art && R.art.product ? R.art.product(x, {size: 34}) : null,
            R.el('span', {class: 'sp-txt'}, R.el('b', {}, x.name), R.el('span', {}, x.brand || x.functions || '')), R.el('span', {class: 'sp-go'}, '구매처')))] : []));
      }).catch(() => list.replaceChildren());
    }
  }

  decorate(); startFx();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { decorate(); banner(); picks(); }); else { banner(); picks(); }
  R.season = {key, name: S.name, startFx, stopFx};
})();
