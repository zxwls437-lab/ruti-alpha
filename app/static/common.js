// 공통: 토큰 저장, API 호출, 안전한 DOM 생성
// 화면 오류 자동 보고 (한 화면에서 최대 5건, 개인정보 없이 경로·메시지만) — 고객이 말하지 않아도 오류를 알 수 있게
(function reportErrors(){
  let sent = 0;
  const send = msg => {
    if (sent++ >= 5 || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
    try { navigator.sendBeacon('/client-error', new Blob([JSON.stringify({path: location.pathname, message: String(msg).slice(0, 1500)})], {type: 'application/json'})); } catch {}
  };
  window.addEventListener('error', e => send(`${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.status) return; send('promise: ' + (r && r.message || r)); });
})();
// 색은 일단 보류: 제품 그림·3D 용기를 흑백으로 (true → false 로 바꾸면 다시 컬러)
document.documentElement.classList.add('mono');
const RUTI = {
  MONO: true,
  // 로고 글자
  // 실제 3D 무대: data-3d 가 붙은 곳에만 3D 엔진을 불러온다 (다른 화면은 가볍게)
  mount3d(){
    const els = [...document.querySelectorAll('[data-3d]:not([data-m])')];
    if (!els.length) return;
    els.forEach(e => e.dataset.m = '1');  // 같은 무대를 두 번 그리지 않게
    import('/static/ruti3d.js').then(m => els.forEach(e => m.mount(e))).catch(() => els.forEach(e => e.classList.add('no3d')));
  },
  wordmark(cls = ''){
    const b = document.createElement('b'); if (cls) b.className = cls; b.textContent = 'RUTI';
    return b;
  },
  get token(){ try { return localStorage.getItem('ruti_token') || ''; } catch { return ''; } },
  set token(v){
    try { v ? localStorage.setItem('ruti_token', v) : localStorage.removeItem('ruti_token'); } catch {}
    RUTI.native({type: 'auth'});  // 앱 안이면 다른 탭도 로그인 상태를 새로고침
  },
  // 안드로이드/iOS 앱(RUTI 앱의 WebView) 안에서 열렸는지
  get inApp(){ return !!window.ReactNativeWebView || document.documentElement.classList.contains('ruti-native') || /RUTIApp\//.test(navigator.userAgent); },
  native(msg){ try { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } catch {} },
  async api(path, opts = {}){
    const headers = {'Content-Type': 'application/json'};
    if (RUTI.token) headers.Authorization = 'Bearer ' + RUTI.token;
    const res = await fetch(path, {...opts, headers: {...headers, ...(opts.headers || {})},
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body)});
    let data = null; try { data = await res.json(); } catch {}
    if (!res.ok) {
      if (res.status === 401) RUTI.token = '';
      let msg = data && data.detail;
      if (Array.isArray(msg)) msg = msg.map(d => (d.msg || '').replace(/^Value error, /, '')).join(' / ');
      const err = new Error(msg || ('요청 실패 (' + res.status + ')')); err.status = res.status; throw err;
    }
    return data;
  },
  el(tag, props = {}, ...children){
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k.startsWith('aria-') || k.startsWith('data-')) e.setAttribute(k, v); else e[k] = v;
    }
    for (const c of children.flat()) if (c != null) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return e;
  },
  // 최근 분석 한 줄 (분석 화면·오늘 화면 공용). 판정 이름은 실제 판정 문구와 같은 수준으로만 말한다
  scanItem(s, onclick){
    const V = {good: ['green', '잘 맞을 가능성'], check: ['orange', '확인 필요'], avoid: ['red', '맞지 않을 수 있음']}, el = RUTI.el;
    const name = s.product_name || (s.preview && s.preview.length ? s.preview.join('·') + ' 등' : '이름 없는 제품');
    const d = new Date(s.created_at);
    return el('button', {type: 'button', class: 'sc-item', onclick},
      RUTI.art && RUTI.art.product ? RUTI.art.product({name: s.product_name || '', brand: s.brand || ''}, {size: 44}) : el('span', {class: 'p-art'}),
      el('span', {class: 'tx'}, el('b', {}, name),
        el('small', {}, `${d.getMonth() + 1}월 ${d.getDate()}일 · ${s.source === 'text' ? '글자 입력' : '사진'} · 성분 ${(s.summary && s.summary.total) ?? 0}개`)),
      V[s.level] ? el('span', {class: 't ' + V[s.level][0]}, V[s.level][1]) : null);
  },
  // 선 아이콘 한 세트 (이모지 대신) — 글자 색을 따라가요
  ICO: {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    drop: '<path d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.2 12 3z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3 0-3.5 0-6 1-8.5z"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="15" r=".8" fill="currentColor"/><circle cx="15" cy="9" r=".8" fill="currentColor"/><circle cx="9" cy="15" r=".8" fill="currentColor"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    bottle: '<path d="M10 3h4v3h-4zM9 6h6l1 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9z"/>',
    leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19 13 11"/>',
    bubble: '<circle cx="9" cy="14" r="5"/><circle cx="17" cy="8" r="3"/>',
    alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17v.5"/>',
    mood1: '<circle cx="12" cy="12" r="9"/><path d="M8.5 16.5q3.5-3 7 0M8.5 10h.01M15.5 10h.01"/>',
    mood2: '<circle cx="12" cy="12" r="9"/><path d="M8.5 15.5h7M8.5 10h.01M15.5 10h.01"/>',
    mood3: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14q3.5 3.5 7 0M8.5 10h.01M15.5 10h.01"/>',
    send: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
  },
  ico(name, size = 18){
    const s = document.createElement('span'); s.className = 'ico'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${RUTI.ICO[name] || ''}</svg>`;
    return s;
  },
  // 계절 (한국 시간): 12월 xmas · 1~2월 winter · 3~5월 spring · 6~8월 summer · 9~11월 autumn. ?season=xmas 로 미리보기
  seasonKey(){
    const q = new URLSearchParams(location.search).get('season');
    if (['xmas', 'winter', 'spring', 'summer', 'autumn'].includes(q)) return q;
    const m = new Date(Date.now() + 9 * 3600e3).getUTCMonth() + 1;
    return m === 12 ? 'xmas' : m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
  },
  CONSENTS: [
    ['age14', '[필수] 만 14세 이상이에요'], ['terms', '[필수] 이용약관에 동의해요'], ['privacy', '[필수] 개인정보 수집·이용에 동의해요'],
    ['sensitive', '[필수] 피부 상태 등 민감정보 처리에 동의해요'], ['marketing', '[선택] 새 기능·혜택 알림을 받을게요'],
  ],
  consentBoxes(kinds){
    const DOCS = {terms: '/terms', privacy: '/privacy', sensitive: '/privacy#p2'};
    return RUTI.CONSENTS.filter(([k]) => !kinds || kinds.includes(k)).map(([k, label]) =>
      RUTI.el('label', {class: 'check'}, RUTI.el('input', {type: 'checkbox', name: 'c_' + k}),
        RUTI.el('span', {}, label, DOCS[k] ? RUTI.el('a', {href: DOCS[k], target: '_blank', rel: 'noopener', style: 'margin-left:6px;font-size:13px'}, '보기') : null)));
  },
  readConsents(root){
    const out = {};
    for (const [k] of RUTI.CONSENTS) { const box = root.querySelector(`[name="c_${k}"]`); if (box) out[k] = box.checked; }
    return out;
  },
  // 로그인/회원가입 폼 연결. onReady(user)는 로그인 성공 시 호출.
  // 회원가입 버튼을 처음 누르면 이름·닉네임·동의 칸이 펼쳐지고, 한 번 더 누르면 가입한다.
  bindAuth(form, onReady){
    const err = form.querySelector('.error');
    const signupBtn = form.querySelector('[data-signup]');
    const extra = RUTI.el('div', {class: 'stack hidden'},
      RUTI.el('input', {name: 'name', placeholder: '이름 (RUTI가 불러드릴 이름)', maxLength: 30, autocomplete: 'name'}),
      RUTI.el('input', {name: 'nickname', placeholder: '닉네임 (선택, 비우면 자동으로 만들어요)', maxLength: 20}),
      RUTI.el('div', {class: 'consent-box'},
        RUTI.el('label', {class: 'check consent-all'}, RUTI.el('input', {type: 'checkbox', name: 'c_all', onchange: e => {
          for (const box of extra.querySelectorAll('input[type=checkbox]')) box.checked = e.target.checked;
        }}), RUTI.el('b', {}, '전체 동의')),
        ...RUTI.consentBoxes()));
    signupBtn.closest('.row').before(extra);
    // 처음 온 사람에게: 무엇을 해 주는 앱인지 먼저 (가입부터 하라고 하면 떠난다)
    if (!form.querySelector('.welcome') && location.pathname !== '/admin') {
      // 들어오자마자 보이는 첫 화면: 검은 무대 위 실제 3D(유리 물방울 + 화장품 용기 + 떠다니는 성분 이름). 손가락을 따라 기울고 끌면 돈다
      const stage = RUTI.el('div', {class: 'h3-stage', 'data-3d': 'hero', 'aria-hidden': 'true'});
      form.prepend(RUTI.el('div', {class: 'welcome hero3d'}, stage,
        RUTI.el('div', {class: 'welcome-title'}, '찍기만 하면,', RUTI.el('br'), '내 피부에 맞는지.'),
        RUTI.el('p', {class: 'h3-sub'}, '화장품 뒷면 전성분을 RUTI가 읽고, 내 피부 기준으로 판정해요.'),
        RUTI.el('div', {class: 'h3-pts'}, ...['성분표 촬영', '내 피부 판정', '아침·저녁 루틴'].map(t => RUTI.el('span', {}, t))),
        RUTI.el('div', {class: 'welcome-note'}, '무료 · 가입 30초 · 사진은 분석 후 바로 지워요 · ', RUTI.el('a', {href: '/about'}, 'RUTI 소개'))));
      RUTI.mount3d();
    }
    // 로그인 화면이 보이는 동안은 몰입형(검은 화면·탭 숨김)
    if (location.pathname !== '/admin') {
      const sync = () => document.body.classList.toggle('auth-mode', !form.classList.contains('hidden'));
      new MutationObserver(sync).observe(form, {attributes: true, attributeFilter: ['class']}); sync();
    }
    if (!form.querySelector('.forgot-pw')) {
      err.after(RUTI.el('button', {type: 'button', class: 'forgot forgot-pw', onclick: async () => {
        let email = '';
        try { email = (await (await fetch('/app-info')).json()).contact_email || ''; } catch { /* 없으면 안내만 */ }
        RUTI.sheet(RUTI.el('h2', {}, '비밀번호를 잊으셨나요?'),
          RUTI.el('p', {class: 'muted', style: 'line-height:1.6'}, '아이디와 가입할 때 쓴 이름을 고객센터로 보내 주세요. 본인 확인 후 임시 비밀번호를 알려드려요.'),
          email ? RUTI.el('a', {class: 'sheet-save', style: 'display:block;text-align:center;text-decoration:none', href: `mailto:${email}?subject=${encodeURIComponent('[RUTI] 비밀번호 찾기')}&body=${encodeURIComponent('아이디:\n가입 이름:\n')}`}, '📮 ' + email + ' 로 보내기') : null);
      }}, '비밀번호를 잊었어요'));
    }
    // 가입 모드: 제목·버튼을 가입에 맞게 바꾸고 로그인 버튼은 숨긴다 (두 버튼이 같이 있으면 헷갈림)
    const loginBtn = form.querySelector('button[type=submit]');
    const title = form.querySelector('h2');
    const back = RUTI.el('button', {type: 'button', class: 'forgot hidden', onclick: () => setMode(false)}, '이미 계정이 있어요 · 로그인');
    signupBtn.closest('.row').after(back);
    signupBtn.textContent = '처음이에요 · 회원가입';
    const setMode = signup => {
      extra.classList.toggle('hidden', !signup); loginBtn.classList.toggle('hidden', signup); back.classList.toggle('hidden', !signup);
      signupBtn.textContent = signup ? '가입하기' : '처음이에요 · 회원가입';
      signupBtn.classList.toggle('ghost', !signup);
      if (title) title.textContent = signup ? '회원가입' : '로그인';
      for (const x of form.querySelectorAll('.forgot-pw')) x.classList.toggle('hidden', signup);
      form.classList.toggle('signup', signup);  // 폰에서는 가입할 때 소개를 숨기고, 컴퓨터에서는 왼쪽에 그대로 둔다
      form.password.setAttribute('autocomplete', signup ? 'new-password' : 'current-password');
      if (signup) form.username.focus();
    };
    // 비밀번호 보기
    const pw = form.password;
    const eye = RUTI.el('button', {type: 'button', class: 'pw-eye', 'aria-label': '비밀번호 보기', onclick: () => {
      const show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; eye.textContent = show ? '숨기기' : '보기';
      eye.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
    }}, '보기');
    const wrap = RUTI.el('div', {class: 'pw-wrap'}); pw.before(wrap); wrap.append(pw, eye);
    const done = user => {
      form.reset(); setMode(false); pw.type = 'password'; eye.textContent = '보기';
      window.scrollTo(0, 0);  // 긴 가입 양식을 내려 둔 채로 앱이 열리지 않게
      if (user && user.needs_consent && user.needs_consent.length) form.classList.add('hidden');
      RUTI.afterLogin(user, onReady);
    };
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      try {
        const r = await RUTI.api('/auth/login', {method: 'POST', body: {username: form.username.value.trim(), password: form.password.value}});
        RUTI.token = r.token; done(r.user);
      } catch (e2) { err.textContent = e2.message; }
    });
    signupBtn.addEventListener('click', async () => {
      err.textContent = '';
      if (extra.classList.contains('hidden')) { setMode(true); return; }
      const body = {username: form.username.value.trim(), password: form.password.value, name: form.name.value.trim(),
                    nickname: form.nickname.value.trim() || null, consents: RUTI.readConsents(extra)};
      try { const r = await RUTI.api('/auth/signup', {method: 'POST', body}); RUTI.token = r.token; done(r.user); }
      catch (e2) { err.textContent = e2.message; }
    });
  },
  // 동의 기록이 없는(또는 철회한) 필수 항목이 있으면 동의 창을 먼저 띄운다.
  afterLogin(user, onReady){
    const missing = (user && user.needs_consent) || [];
    // 관리자 화면에서는 운영자 계정에 동의 창을 띄우지 않는다 (상담·분석 화면에서는 띄움)
    if (!missing.length || (user.is_admin && location.pathname === '/admin')) return onReady(user);
    const err = RUTI.el('div', {class: 'error'});
    const card = RUTI.el('form', {class: 'card stack', style: 'max-width:420px;margin:0'},
      RUTI.el('h2', {}, '동의가 필요해요'),
      RUTI.el('p', {class: 'muted'}, 'RUTI를 계속 이용하려면 아래 필수 항목에 동의해 주세요.'),
      ...RUTI.consentBoxes(missing), err,
      RUTI.el('div', {class: 'row'}, RUTI.el('button', {type: 'submit'}, '동의하고 계속하기'),
        RUTI.el('button', {type: 'button', class: 'ghost', onclick: () => RUTI.logout()}, '로그아웃')));
    const overlay = RUTI.el('div', {style: 'position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:16px;z-index:10'}, card);
    card.addEventListener('submit', async e => {
      e.preventDefault();
      const consents = RUTI.readConsents(card);
      if (missing.some(k => !consents[k])) { err.textContent = '필수 항목에 모두 동의해 주세요.'; return; }
      try { const r = await RUTI.api('/me/consents', {method: 'PUT', body: {consents}}); overlay.remove(); onReady({...user, needs_consent: r.needs_consent}); }
      catch (e2) { err.textContent = e2.message; }
    });
    document.body.append(overlay);
  },
  async block(target, id, after){
    if (!await RUTI.ask('이 사용자를 차단할까요?', '이 사람의 글·댓글·후기가 더 이상 보이지 않아요. 내 정보에서 언제든 풀 수 있어요.', '차단하기', true)) return;
    try { await RUTI.api('/blocks', {method: 'POST', body: {target, id}}); RUTI.toast('차단했어요'); if (after) after(); } catch (e) { RUTI.toast(e.message); }
  },
  // 아래에서 올라오는 창 (브라우저 confirm/alert/prompt 대신: 앱 안에서도 똑같이 보이게)
  // 열린 창이 있을 때 휴대폰 '뒤로'를 누르면 화면을 떠나지 않고 창만 닫히게 (onBack을 부른다). 반환: 정리 함수
  // 창이 여러 개 겹치면 맨 위 창만 닫는다 (_backStack). 코드로 닫을 때 부르는 history.back()의 popstate는 무시 (_backSkip)
  _backStack: [], _backSkip: 0,
  // 창을 닫자마자 새 창을 열면(닫기의 history.back()이 아직 처리 전) 기록이 꼬여 앱 화면을 떠나버린다 → 뒤로가기가 끝난 뒤에 기록을 쌓는다
  _pushWait: [],
  _push(){ try { history.pushState({rutiSheet: true}, ''); return true; } catch { return false; } },
  backClosable(onBack){
    if (RUTI._backSkip > 0) RUTI._pushWait.push(true);
    else if (!RUTI._push()) return () => {};
    if (!RUTI._backBound) {
      RUTI._backBound = true;
      window.addEventListener('popstate', () => {
        if (RUTI._backSkip > 0) {
          RUTI._backSkip--;
          if (!RUTI._backSkip) while (RUTI._pushWait.length) { RUTI._pushWait.pop(); RUTI._push(); }
          return;
        }
        const top = RUTI._backStack.pop(); if (top) { top.popped = true; top.onBack(); }
      });
    }
    const entry = {onBack, popped: false};
    RUTI._backStack.push(entry);
    return () => {
      const i = RUTI._backStack.indexOf(entry); if (i >= 0) RUTI._backStack.splice(i, 1);
      if (!entry.popped) { RUTI._backSkip++; history.back(); }
    };
  },
  sheet(...children){
    const sheet = RUTI.el('div', {class: 'sheet', role: 'dialog', 'aria-modal': 'true'}, ...children);
    const overlay = RUTI.el('div', {class: 'sheet-overlay'}, sheet);
    let release = () => {};
    const close = () => { if (!overlay.isConnected) return; overlay.remove(); if (!document.querySelector('.sheet-overlay')) document.body.style.overflow = ''; release(); };
    release = RUTI.backClosable(close);
    overlay.addEventListener('click', e => { if (e.target === overlay) { close(); overlay.dispatchEvent(new Event('dismiss')); } });
    document.body.append(overlay); document.body.style.overflow = 'hidden';
    return {overlay, close};
  },
  ask(title, body, okLabel = '확인', danger = false){
    return new Promise(resolve => {
      let s;
      const done = v => { s.close(); resolve(v); };
      s = RUTI.sheet(RUTI.el('h2', {style: 'margin:4px 0 8px'}, title), body ? RUTI.el('p', {class: 'muted', style: 'line-height:1.6'}, body) : '',
        RUTI.el('button', {type: 'button', class: 'sheet-save' + (danger ? ' danger' : ''), onclick: () => done(true)}, okLabel),
        RUTI.el('button', {type: 'button', class: 'sk-redo', onclick: () => done(false)}, '취소'));
      s.overlay.addEventListener('dismiss', () => resolve(false));
    });
  },
  // 공유: 휴대폰 공유창(웹) → 앱 안이면 앱의 공유창 → 안 되면 링크 복사
  async share({title, text, url}){
    if (RUTI.inApp && window.ReactNativeWebView) { RUTI.native({type: 'share', title, text, url}); return; }
    if (navigator.share) { try { await navigator.share({title, text, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); RUTI.toast('복사했어요. 원하는 곳에 붙여 넣어 주세요'); }
    catch { RUTI.toast('공유를 할 수 없는 환경이에요'); }
  },
  // 구매처 보기: 쇼핑 검색 결과로 (광고·제휴 아님). 앱 안이면 바깥 브라우저로
  shopLink(p){
    const q = [p.brand && p.source !== 'mfds' ? p.brand : '', p.name].filter(Boolean).join(' ');
    return p.buy_url || 'https://search.shopping.naver.com/search/all?query=' + encodeURIComponent(q);
  },
  openShop(p){
    const url = RUTI.shopLink(p);
    if (RUTI.inApp && window.ReactNativeWebView) RUTI.native({type: 'openExternal', url}); else window.open(url, '_blank', 'noopener');
  },
  toast(msg){
    const t = RUTI.el('div', {class: 'toast', role: 'status'}, msg);
    document.body.append(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2600);
  },
  // 신고: 이유를 버튼으로 고르고 (기타는 직접 적기) 보낸다
  report(path, after){
    const REASONS = ['광고·홍보', '욕설·비하', '허위 정보', '의약품처럼 과장된 표현', '개인정보 노출', '음란·불쾌한 내용'];
    let picked = '';
    const err = RUTI.el('div', {class: 'error'});
    const extra = RUTI.el('input', {placeholder: '기타 이유 (선택)', maxLength: 200});
    const row = RUTI.el('div', {class: 'chip-row'});
    const draw = () => row.replaceChildren(...REASONS.map(r => {
      const b = RUTI.el('button', {type: 'button', class: 'chip-toggle', onclick: () => { picked = r; draw(); }}, r);
      b.setAttribute('aria-pressed', String(picked === r)); return b;
    }));
    draw();
    const s = RUTI.sheet(RUTI.el('h2', {style: 'margin:4px 0 4px'}, '신고하기'), RUTI.el('p', {class: 'muted'}, '이유를 골라 주세요. 검토 후 조치할게요.'), row, extra, err,
      RUTI.el('button', {type: 'button', class: 'sheet-save', onclick: async () => {
        const reason = [picked, extra.value.trim()].filter(Boolean).join(' - ');
        if (!reason) { err.textContent = '이유를 하나 골라 주세요.'; return; }
        try { await RUTI.api(path, {method: 'POST', body: {reason}}); s.close(); RUTI.toast('신고했어요. 검토 후 조치할게요.'); if (after) after(); }
        catch (e) { err.textContent = e.message; }
      }}, '신고하기'),
      RUTI.el('button', {type: 'button', class: 'sk-redo', onclick: () => s.close()}, '취소'));
  },
  async logout(){ try { await RUTI.api('/auth/logout', {method: 'POST'}); } catch {} RUTI.token = ''; location.reload(); },
};

// 앱 설치(PWA): 서비스 워커 등록 + 설치 가능할 때 '앱 설치' 버튼 표시
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  const nav = document.querySelector('.topbar') || document.querySelector('nav');
  if (!nav || document.getElementById('installApp')) return;
  const btn = RUTI.el('button', {id: 'installApp', type: 'button', style: 'padding:6px 12px;font-size:13px;background:#fff;color:var(--brand-dark)',
    onclick: async () => { e.prompt(); await e.userChoice; btn.remove(); }}, '앱 설치');
  nav.append(btn);
});

// 앱 화면: 사용자 화면의 메뉴를 휴대폰 앱처럼 하단 탭(홈·분석·루틴·커뮤니티·상담)으로 바꾼다.
// 관리자·개발 현황 링크는 관리자 계정에만 보인다.
(function appNav(){
  const TABS = [
    ['/home', '오늘', '<path d="M5 15a7 7 0 0 1 14 0M3 18.5h18M12 4v2.5M5.2 7.7l1.6 1.6M18.8 7.7l-1.6 1.6"/>'],
    ['/routine', '루틴', '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>'],
    ['/scan', '분석', '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 12h8"/>', 'fab'],
    ['/community', '커뮤니티', '<circle cx="9" cy="9" r="3.5"/><circle cx="17" cy="10" r="2.5"/><path d="M3 19c.8-3 3.2-5 6-5s5.2 2 6 5M15 15c2.5 0 4.5 1.5 5.5 4"/>'],
    ['/chat', '상담', '<path d="M4 5h16v11H9l-5 4z"/>'],
  ];
  // 내 정보는 하단 탭 대신 오른쪽 위 프로필 버튼
  const PAGES = [...TABS.map(([p]) => p), '/mypage'];
  const nav = document.querySelector('nav');
  const here = location.pathname === '/' ? '/home' : location.pathname;
  if (!nav || !PAGES.includes(here)) return;
  const logout = nav.querySelector('#logout');
  const top = RUTI.el('header', {class: 'topbar'}, RUTI.wordmark());
  const tabs = RUTI.el('nav', {class: 'tabs'}); tabs.setAttribute('aria-label', '하단 메뉴');
  for (const [path, label, icon, extra] of TABS) {
    const a = RUTI.el('a', {href: path, class: [path === here ? 'on' : '', extra || ''].join(' ').trim()});
    if (path === here) a.setAttribute('aria-current', 'page');
    a.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`;
    a.append(label);
    // 가운데 분석 버튼: 누르면 바로 카메라 (취소하면 분석 화면으로)
    if (extra === 'fab') a.addEventListener('click', e => { if (!RUTI.token) return; e.preventDefault(); RUTI.quickShot(); });
    tabs.append(a);
  }
  const me = RUTI.el('a', {href: '/mypage', class: 'avatar-btn' + (here === '/mypage' ? ' on' : ''), 'aria-label': '내 정보'}, '');
  me.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  // 컴퓨터 화면: 메뉴를 위쪽 머리글에 (아래 탭 바는 CSS로 숨김)
  const links = RUTI.el('span', {class: 'toplinks'}, ...TABS.map(([path, label]) => {
    const a = RUTI.el('a', {href: path, class: path === here ? 'on' : ''}, label);
    if (path === here) a.setAttribute('aria-current', 'page');
    return a;
  }));
  top.append(links, me);
  if (logout) top.insertBefore(logout, me);
  nav.replaceWith(top);
  document.body.classList.add('app');
  document.documentElement.dataset.season = RUTI.seasonKey();  // 배경·색을 바로 계절로 (깜빡임 방지)
  document.head.append(RUTI.el('script', {src: '/static/season.js', defer: true}));  // 계절 테마
  // 앱 안에서는 진짜(네이티브) 하단 탭을 쓰므로 웹 탭은 붙이지 않는다
  if (RUTI.inApp) document.body.classList.add('in-app'); else document.body.append(tabs);
  if (RUTI.token) RUTI.api('/auth/me').then(u => {
    const initial = (u && (u.name || u.nickname) || '').trim().charAt(0);
    if (initial) me.replaceChildren(initial);
    if (u && u.is_admin) top.insertBefore(RUTI.el('span', {class: 'adminlinks'},
      RUTI.el('a', {href: '/admin'}, '관리자'), RUTI.el('a', {href: '/dev'}, '개발 현황')), logout || me);
  }).catch(() => {});
})();

// ---------- 내 피부 정보: 버튼으로 고르기 ----------
// 저장되는 문장은 서버의 성분 묶음 인식(scan.SENSITIVITY_GROUPS)과 맞춰 둔다.
RUTI.skin = {
  // [짧은 이름(요약 칩), 저장 문장, 같이 고를 수 있음, 쉬운 말(고르는 버튼)]
  // 저장 문장은 바꾸지 않는다 (서버 규칙·기존 사용자 정보와 맞물려 있음). 고르는 화면에서만 쉬운 말로 묻는다.
  GROUPS: [
    {title: '세안하고 아무것도 안 바르면, 얼굴이 어때요?', hint: '가장 비슷한 걸 하나 골라 주세요.', single: true, cards: true, options: [
      ['건성', '건성 피부', false, '얼굴이 당기고 건조해요'],
      ['지성', '지성 피부', false, '얼굴 전체가 번들거려요'],
      ['복합성', '복합성 피부', false, '이마·코만 번들, 볼은 건조해요'],
      ['중성', '중성 피부', false, '딱히 불편한 데가 없어요'],
      ['민감성', '민감성 피부', true, '화장품을 바꾸면 따갑거나 빨개져요']]},
    {title: '써 보고 따갑거나 안 맞았던 게 있나요?', hint: '있으면 골라 주세요. 성분 분석에서 미리 알려 드려요.', info: true, options: [
      ['향료', '향료에 민감해요', false, '향이 진한 제품'],
      ['알코올', '알코올에 민감해요', false, '바르면 화한 토너·스킨'],
      ['각질 제거 (AHA·BHA)', '각질 제거 성분(AHA·BHA)에 민감해요', false, '각질 제거 패드·필링'],
      ['레티놀', '레티놀에 민감해요', false, '주름 개선 크림 (레티놀)'],
      ['에센셜 오일', '에센셜 오일에 민감해요', false, '라벤더·티트리 같은 향기 오일'],
      ['파라벤', '파라벤에 민감해요', false, '방부제(파라벤)']]},
    {title: '요즘 가장 신경 쓰이는 건 뭐예요?', hint: '여러 개 골라도 돼요.', options: [
      ['건조함', '건조함이 고민이에요', false, '얼굴이 자주 당겨요'],
      ['속건조', '속건조가 고민이에요', false, '겉은 번들, 속은 당겨요'],
      ['피지·번들거림', '피지·번들거림이 고민이에요', false, '기름이 많이 올라와요'],
      ['트러블', '트러블이 잘 나요', false, '뾰루지가 잘 나요'],
      ['여드름 자국', '여드름 자국이 고민이에요', false, '여드름 자국이 남아요'],
      ['블랙헤드', '블랙헤드가 고민이에요', false, '코에 까만 점이 있어요'],
      ['모공', '모공이 고민이에요', false, '모공이 넓어 보여요'],
      ['각질', '각질이 고민이에요', false, '하얗게 각질이 일어나요'],
      ['붉어짐', '붉어짐이 고민이에요', false, '얼굴이 쉽게 빨개져요'],
      ['주름', '주름이 고민이에요', false, '주름이 신경 쓰여요'],
      ['탄력', '탄력이 고민이에요', false, '피부가 처져 보여요'],
      ['잡티·톤', '잡티·톤이 고민이에요', false, '기미·잡티가 있어요'],
      ['칙칙함', '칙칙함이 고민이에요', false, '얼굴이 칙칙해 보여요'],
      ['다크서클', '다크서클이 고민이에요', false, '눈 밑이 어두워요']]},
    {title: '해당되면 골라 주세요', options: [['임신·수유 중', '임신·수유 중이에요', false, '임신 중이거나 모유 수유 중이에요']]},
  ],
  get all(){ return RUTI.skin.GROUPS.flatMap(g => g.options); },
  // 저장된 문장 → 짧은 이름 (직접 적은 건 그대로)
  label(text){ const o = RUTI.skin.all.find(([, full]) => full === text); return o ? o[0] : text; },
  // 요약 칩 (화면에 '건성 · 향료' 처럼)
  chips(memories){ return memories.map(m => RUTI.el('span', {class: 'tag'}, RUTI.skin.label(m.content || m))); },
  // 한 화면에 질문 하나씩 (길게 스크롤하며 칩을 찾지 않게). 다음/이전으로 넘기고 마지막에 저장.
  async open(onSaved, startAt = 0){
    const {el, api} = RUTI;
    let mems = [];
    try { mems = (await api('/memory')).memories; } catch (e) { RUTI.toast(e.message); return; }
    const G = RUTI.skin.GROUPS;
    const preset = new Set(RUTI.skin.all.map(([, full]) => full));
    const chosen = new Set(mems.filter(m => preset.has(m.content)).map(m => m.content));
    const custom = mems.filter(m => !preset.has(m.content));
    const removeCustom = new Set(), added = [];
    const err = el('div', {class: 'error'});
    const sheet = el('div', {class: 'sheet sk-sheet', role: 'dialog'});
    sheet.setAttribute('aria-modal', 'true');
    const steps = G.length;  // 마지막 단계(기타)에 '직접 적기'도 함께
    let at = Math.max(0, Math.min(startAt, steps - 1)), quizOn = false;
    const bar = el('div', {class: 'sk-progress'}), count = el('span', {class: 'sk-count'});
    const body = el('div', {class: 'sk-body'});
    const back = el('button', {type: 'button', class: 'ghost sk-nav-back'}, '이전');
    const next = el('button', {type: 'button', class: 'sk-nav-next'}, '다음');
    sheet.append(el('div', {class: 'sheet-head'}, el('h2', {}, '내 피부 정보'),
      el('button', {type: 'button', class: 'sheet-x', 'aria-label': '닫기', onclick: () => dismiss()}, '×')),
      el('div', {class: 'sk-top'}, bar, count), body, err, el('div', {class: 'sk-nav'}, back, next));

    const pick = (g, full) => {
      const free = g.options.find(([, f]) => f === full)?.[2];
      if (g.single && !free) g.options.forEach(([, f, together]) => { if (!together) chosen.delete(f); });
      chosen.add(full);
    };
    // 고른 것의 짧은 설명 (큰 그림은 눌러야 펼침)
    const note = el('div', {class: 'sk-note'});
    function explain(g, short){
      if (!short) return note.replaceChildren();
      if (g.single) {
        const i = RUTI.skinType.INFO[short]; if (!i) return note.replaceChildren();
        const more = el('div', {class: 'sk-more hidden'});
        note.replaceChildren(el('p', {}, el('b', {}, short + ' 피부 · '), i.line), el('p', {class: 'sk-tip'}, '💡 ' + i.tip),
          el('button', {type: 'button', class: 'sk-link', onclick: e => { more.classList.toggle('hidden'); if (!more.firstChild) more.append(RUTI.skinType.card(short)); e.target.textContent = more.classList.contains('hidden') ? '그림으로 자세히 보기 ›' : '그림 접기'; }}, '그림으로 자세히 보기 ›'), more);
      } else if (g.info) {
        const i = RUTI.skinIngredient.INFO[short]; if (!i) return note.replaceChildren();
        note.replaceChildren(el('p', {}, el('b', {}, short + ' · '), i.what), el('p', {class: 'muted'}, i.why));
      } else note.replaceChildren();
    }
    function draw(){
      const g = G[at];
      bar.replaceChildren(el('i', {style: `width:${(at + 1) / steps * 100}%`}));
      count.textContent = `${at + 1} / ${steps}`;
      back.hidden = at === 0; sheet.querySelector('.sk-nav').classList.toggle('first', at === 0);
      next.textContent = at === steps - 1 ? '저장하기' : '다음';
      sheet.classList.toggle('quizzing', quizOn);
      if (quizOn) return;
      const row = el('div', {class: g.cards ? 'sk-picks' : 'chip-row sk-chips'});
      const paint = () => row.replaceChildren(...g.options.map(([short, full, , plain]) => {
        const b = el('button', {type: 'button', class: g.cards ? 'sk-pick' : 'chip-toggle', onclick: () => {
          if (chosen.has(full)) { chosen.delete(full); explain(g, ''); } else { pick(g, full); explain(g, short); }
          paint();
        }}, ...(g.cards ? [el('span', {class: 'sk-pick-main'}, plain || short), el('span', {class: 'sk-pick-sub'}, full)] : [plain || short]));
        b.setAttribute('aria-pressed', String(chosen.has(full)));
        return b;
      }));
      paint();
      const kids = [el('h3', {class: 'sk-qh'}, g.title), g.hint ? el('p', {class: 'sk-qhint'}, g.hint) : null];
      if (g.single) kids.push(el('button', {type: 'button', class: 'sk-help', onclick: startQuiz}, el('span', {class: 'sk-help-icon'}, '?'),
        el('span', {class: 'sk-help-text'}, el('b', {}, '헷갈리면 테스트로 알아보기'), el('span', {}, '질문 8개 · 2분')), el('span', {class: 'sk-help-go'}, '›')));
      kids.push(row, note);
      if (at === steps - 1) {
        const list = el('div', {class: 'chip-row'});
        const drawCustom = () => list.replaceChildren(...custom.filter(m => !removeCustom.has(m.id)).map(m =>
          el('span', {class: 'tag'}, m.content, el('button', {type: 'button', class: 'tag-x', 'aria-label': m.content + ' 지우기', onclick: () => { removeCustom.add(m.id); drawCustom(); }}, '×'))));
        drawCustom();
        const input = el('input', {placeholder: '예: 시카 성분이 잘 맞아요', maxLength: 100});
        const add = () => { const t = input.value.trim(); if (!t) return; added.push(t); custom.push({id: 'new' + added.length, content: t}); input.value = ''; drawCustom(); };
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });
        kids.push(el('h3', {class: 'sk-qh'}, '더 알려 주고 싶은 게 있나요?'), el('p', {class: 'sk-qhint'}, '없으면 비워 둬도 돼요.'),
          list, el('div', {class: 'row'}, input, el('button', {type: 'button', class: 'ghost', onclick: add}, '추가')));
      }
      body.replaceChildren(...kids.filter(Boolean));
      const cur = g.options.find(([, full]) => chosen.has(full) && (g.single || g.info));
      explain(g, g.single ? (g.options.find(([, f, t]) => chosen.has(f) && !t) || cur || [])[0] : '');
      body.scrollTop = 0;
    }
    function startQuiz(){
      const g = G[at]; quizOn = true; sheet.classList.add('quizzing');
      const box = el('div', {});
      body.replaceChildren(box, el('button', {type: 'button', class: 'sk-redo', onclick: () => { quizOn = false; draw(); }}, '테스트 그만하고 직접 고르기'));
      RUTI.skinType.quiz(box, ({types, concerns}) => {
        g.options.forEach(([, f]) => chosen.delete(f));
        types.forEach(t => pick(g, g.options.find(([sh]) => sh === t)[1]));
        concerns.forEach(c => chosen.add(c));
        quizOn = false; draw();
      });
    }
    back.onclick = () => { if (quizOn) quizOn = false; at = Math.max(0, at - 1); draw(); };
    next.onclick = async () => { if (quizOn) { quizOn = false; } if (at < steps - 1) { at++; draw(); } else await doSave(); };

    const initial = new Set(chosen);
    const dirty = () => added.length > 0 || removeCustom.size > 0 || chosen.size !== initial.size || [...chosen].some(c => !initial.has(c));
    const doSave = async () => {
      next.disabled = true; err.textContent = '';
      try {
        for (const m of mems) if ((preset.has(m.content) && !chosen.has(m.content)) || removeCustom.has(m.id)) await api('/memory/' + m.id, {method: 'DELETE'});
        const have = new Set(mems.map(m => m.content));
        for (const t of chosen) if (!have.has(t)) await api('/memory', {method: 'POST', body: {content: t}});
        for (const [i, t] of added.entries()) if (!removeCustom.has('new' + (i + 1))) await api('/memory', {method: 'POST', body: {content: t}});
        close(); RUTI.toast('내 피부 정보를 저장했어요'); if (onSaved) onSaved(); return true;
      } catch (e) { err.textContent = e.message; next.disabled = false; return false; }
    };
    // 바깥을 누르거나 × 로 닫아도 고른 내용은 잃지 않게 자동 저장
    let closing = false;
    async function dismiss(){
      if (closing) return;
      if (!dirty()) return close();
      closing = true; await doSave(); closing = false;
    }
    const overlay = el('div', {class: 'sheet-overlay', onclick: e => { if (e.target === overlay) dismiss(); }}, sheet);
    let release = () => {};
    function close(){ if (!overlay.isConnected) return; overlay.remove(); if (!document.querySelector('.sheet-overlay')) document.body.style.overflow = ''; release(); }
    document.body.append(overlay); document.body.style.overflow = 'hidden';
    release = RUTI.backClosable(() => dismiss());
    draw();
  },
  // 처음 로그인했는데 피부 정보가 없으면 한 번 물어본다
  async promptOnce(user, onSaved){
    try {
      const k = 'ruti_skin_asked_' + user.id;
      if (localStorage.getItem(k)) return;
      const {memories} = await RUTI.api('/memory');
      localStorage.setItem(k, '1');
      if (!memories.length) RUTI.skin.open(onSaved);
    } catch {}
  },
};

// ---------- 피부 타입 그림 설명 (고르는 창 안에서) ----------
RUTI.skinType = {
  INFO: {
    '건성': {line: '기름(피지)과 수분이 적어서 쉽게 당기고 각질이 일어나요.',
      signs: ['세안하고 바로 얼굴이 당겨요', '각질이나 잔주름이 잘 보여요', '모공은 작은 편이에요'],
      tip: '세라마이드·글리세린 같은 보습 성분, 크림 제형이 잘 맞아요.'},
    '지성': {line: '기름(피지)이 많이 나와서 번들거리고 모공이 눈에 띄어요.',
      signs: ['오후가 되면 얼굴 전체가 번들거려요', '모공이 넓어 보여요', '트러블이 잘 나요'],
      tip: '가벼운 젤·로션 제형이 잘 맞아요. 세안을 너무 자주 하면 오히려 기름이 더 나와요.'},
    '복합성': {line: '이마·코(T존)는 번들거리고, 볼은 건조해요.',
      signs: ['이마와 코만 번들거려요', '볼은 당기거나 각질이 있어요', '부위마다 느낌이 달라요'],
      tip: 'T존은 가볍게, 볼은 보습을 조금 더 해 주세요.'},
    '중성': {line: '기름과 수분이 균형 잡혀서 크게 불편한 곳이 없어요.',
      signs: ['세안 후에도 많이 당기지 않아요', '번들거림이 심하지 않아요', '트러블이 드물어요'],
      tip: '지금 루틴을 유지하고, 자외선 차단만 꼭 챙겨 주세요.'},
    '민감성': {line: '피부 보호막이 약해서 작은 자극에도 붉어지거나 따가워요.',
      signs: ['새 제품을 쓰면 따갑거나 붉어져요', '계절이 바뀌면 예민해져요', '향이 강한 제품이 잘 안 맞아요'],
      tip: '향료·알코올이 적은 순한 제품을 고르고, 새 제품은 팔 안쪽에 먼저 발라 보세요.'},
  },
  // 피부 단면 그림: 각질층(벽돌) · 표피 · 진피, 타입별 움직임
  scene(type){
    const W = 300, bricks = (x0, x1, gap, h, cls = '') => {
      let out = ''; for (let x = x0; x < x1 - 8; x += 34) out += `<rect class="sk-brick ${cls}" x="${x + gap / 2}" y="${46 - h}" width="${Math.min(34, x1 - x) - gap}" height="${h}" rx="3"/>`;
      return out;
    };
    const drops = (pts, cls) => pts.map(([x, y, d], i) => `<circle class="${cls}" cx="${x}" cy="${y}" r="4.2" style="animation-delay:${d ?? i * .45}s;--dx:${i % 2 ? -46 : 46}px"/>`).join('');
    let body = '';
    const left = '<text x="8" y="16" class="sk-lbl">', end = '</text>';
    if (type === '건성') body = bricks(0, W, 9, 14) + `<rect class="sk-brick sk-flake" x="110" y="28" width="26" height="14" rx="3"/><rect class="sk-brick sk-flake d2" x="214" y="28" width="26" height="14" rx="3"/>`
      + drops([[40, 70], [95, 82], [150, 68], [205, 80], [260, 72]], 'sk-water sk-rise') + `${left}수분이 빠져나가요${end}`;
    else if (type === '지성') body = bricks(0, 130, 3, 14) + bricks(170, W, 3, 14) + `<path class="sk-pore" d="M130 46 L142 92 L158 92 L170 46 Z"/>`
      + drops([[150, 86, 0], [150, 86, .7], [150, 86, 1.4], [150, 86, 2.1]], 'sk-oil sk-ooze') + `<ellipse class="sk-shine" cx="150" cy="30" rx="120" ry="7"/>${left}피지가 많이 나와요${end}`;
    else if (type === '복합성') body = bricks(0, 150, 3, 14) + bricks(150, W, 9, 14) + `<path class="sk-pore" d="M66 46 L74 86 L84 86 L92 46 Z"/>`
      + drops([[79, 82, 0], [79, 82, .8], [79, 82, 1.6]], 'sk-oil sk-ooze') + drops([[200, 72, .2], [250, 80, .9]], 'sk-water sk-rise')
      + `<line class="sk-split" x1="150" y1="6" x2="150" y2="120"/><text x="40" y="16" class="sk-lbl">T존: 번들</text><text x="190" y="16" class="sk-lbl">볼: 건조</text>`;
    else if (type === '민감성') body = bricks(0, W, 7, 8) + `<rect class="sk-redden" x="0" y="80" width="${W}" height="44"/>`
      + [60, 150, 240].map((x, i) => `<polyline class="sk-spark" style="animation-delay:${i * .3}s" points="${x - 8},70 ${x - 3},64 ${x + 2},70 ${x + 7},64"/>`).join('')
      + drops([[100, 28, 0], [190, 28, .6]], 'sk-dot sk-sink') + `${left}보호막이 얇아 자극을 잘 느껴요${end}`;
    else body = bricks(0, W, 3, 14) + drops([[50, 72], [110, 80], [170, 70], [230, 78]], 'sk-water sk-bob') + `${left}수분이 잘 머물러요${end}`;
    return `<svg viewBox="0 0 ${W} 124" class="sk-scene" role="img" aria-label="${type} 피부 단면 그림">
      <rect class="sk-epi" x="0" y="46" width="${W}" height="40"/><rect class="sk-derm" x="0" y="86" width="${W}" height="38"/>
      <rect class="sk-mortar" x="0" y="32" width="${W}" height="14"/>${body}</svg>`;
  },
  card(type){
    const i = RUTI.skinType.INFO[type]; if (!i) return null;
    const box = RUTI.el('div', {class: 'sk-card'});
    box.innerHTML = RUTI.skinType.scene(type);
    box.append(RUTI.el('b', {}, type + ' 피부'), RUTI.el('p', {}, i.line),
      RUTI.el('ul', {}, ...i.signs.map(s => RUTI.el('li', {}, s))), RUTI.el('p', {class: 'sk-tip'}, '💡 ' + i.tip));
    return box;
  },
  // 자가 테스트 8문항: 이마·코(T존)와 볼을 따로 보고(유분 +, 건조 -), 자극 반응을 따로 본다.
  // 피부과 설문들이 보는 기준(부위별 유분·당김·각질·모공, 제품·환경 자극 반응)을 바탕으로 만든 참고용이며 의학적으로 검증된 진단 도구가 아니다.
  // [질문, 왜 물어보나요, [[보기, 보기 설명, 점수], ...]]
  // [질문, 보충 설명, [[보기, 보기 설명, 점수, 그림 상태], ...], 장면]
  // 장면 그림: 어느 부위(이마·코 / 볼)를, 언제(세안 30분 뒤 / 오후) 보는지 움직이는 그림으로 보여 준다.
  QUIZ: [
    ['세안하고 30분 뒤, 이마와 코는 어때요?', '아무것도 안 바른 상태를 떠올려 주세요.',
      [['당겨요', '뻣뻣하고 땅기는 느낌', {t: -2}, 'tight'], ['편안해요', '특별한 느낌이 없어요', {t: 0}, 'ok'],
       ['살짝 윤기가 나요', '만지면 미끈해요', {t: 1}, 'shine'], ['기름이 묻어나요', '휴지를 대면 자국이 남아요', {t: 2}, 'oil']],
      {zone: 't', badge: '세안 30분 뒤', kind: 'wash'}],
    ['그때 볼은 어때요?', '이마·코와 느낌이 다를 수 있어요.',
      [['당기고 건조해요', '세안 직후처럼 땅겨요', {c: -2}, 'tight'], ['살짝 당겨요', '조금 지나면 괜찮아요', {c: -1}, 'tight1'],
       ['편안해요', '촉촉하지도 번들거리지도 않아요', {c: 0}, 'ok'], ['번들거려요', '볼에도 윤기가 많아요', {c: 2}, 'oil']],
      {zone: 'c', badge: '세안 30분 뒤', kind: 'wash'}],
    ['오후가 되면 이마와 코는요?', '시간이 지나면 원래 피부가 더 잘 보여요.',
      [['각질이 보여요', '화장이 들뜨기도 해요', {t: -2}, 'flake'], ['아침이랑 비슷해요', '크게 달라지지 않아요', {t: 0}, 'ok'],
       ['조금 번들거려요', '거울을 보면 윤기가 보여요', {t: 1}, 'shine'], ['기름종이가 필요해요', '화장이 무너져요', {t: 2}, 'oil']],
      {zone: 't', badge: '오후 3시', kind: 'noon'}],
    ['오후의 볼은요?', '',
      [['건조하고 당겨요', '당김이 계속돼요', {c: -2}, 'tight'], ['아침이랑 비슷해요', '크게 달라지지 않아요', {c: 0}, 'ok'],
       ['조금 번들거려요', '윤기가 살짝 돌아요', {c: 1}, 'shine'], ['많이 번들거려요', '이마·코만큼 번들거려요', {c: 2}, 'oil']],
      {zone: 'c', badge: '오후 3시', kind: 'noon'}],
    ['거울로 가까이 보면, 모공은요?', '',
      [['거의 안 보여요', '피부결이 매끈해요', {t: -1, c: -1}, 'ok'], ['코 주변만 보여요', '볼은 매끈해요', {t: 1}, 'poreT'],
       ['볼까지 보여요', '얼굴 전체에 보여요', {t: 1, c: 2}, 'poreAll']],
      {zone: 'all', kind: 'pore'}],
    ['얼굴이 당기거나 하얗게 일어날 때가 있나요?', '',
      [['자주 있어요', '계절과 상관없이', {c: -2, t: -1}, 'flake'], ['겨울·환절기에만', '날씨가 건조할 때만', {c: -1}, 'flake1'],
       ['거의 없어요', '', {}, 'ok']],
      {zone: 'c', kind: 'flake'}],
    ['새 화장품을 바르면 어때요?', '',
      [['자주 따갑거나 빨개져요', '바르자마자 화끈하기도 해요', {s: 2}, 'red'], ['가끔 그래요', '어떤 제품만 그래요', {s: 1}, 'red1'],
       ['거의 괜찮아요', '새 제품도 대부분 편해요', {s: 0}, 'ok']],
      {zone: 'c', kind: 'product'}],
    ['찬 바람이나 햇빛에 얼굴이 쉽게 빨개지나요?', '',
      [['자주 그래요', '금방 빨개지거나 가려워요', {s: 2}, 'red'], ['가끔 그래요', '심할 때만', {s: 1}, 'red1'],
       ['거의 없어요', '날씨가 바뀌어도 편해요', {s: 0}, 'ok']],
      {zone: 'c', kind: 'weather'}],
  ],
  // ---------- 테스트 그림 ----------
  _FACE: '<ellipse cx="100" cy="50" rx="56" ry="42" fill="#5B4436"/><rect x="88" y="138" width="24" height="30" fill="#F6DCCB"/>'
    + '<ellipse cx="100" cy="96" rx="50" ry="58" fill="#F6DCCB" stroke="#D9B29C" stroke-width="1.5"/><path d="M50 78Q58 42 100 40Q142 42 150 78Q140 56 100 54Q60 56 50 78z" fill="#5B4436"/>'
    + '<path d="M76 90q7 5 14 0M110 90q7 5 14 0" stroke="#5B4436" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    + '<path d="M100 96q-4 14 2 18" stroke="#D9A88F" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M90 128q10 6 20 0" stroke="#C9736B" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  _ZONE: {t: 'M64 62Q100 48 136 62L134 80L113 82L111 118Q100 124 89 118L87 82L66 80Z', c: 'M50 112a17 14 0 1 0 34 0a17 14 0 1 0 -34 0M116 112a17 14 0 1 0 34 0a17 14 0 1 0 -34 0'},
  scene(sc){
    const Z = RUTI.skinType._ZONE, zone = sc.zone === 'all' ? Z.t + Z.c : Z[sc.zone];
    let extra = '';
    if (sc.kind === 'wash') extra = '<g class="qz-drip"><path d="M168 92c0 0-7 9-7 14a7 7 0 0 0 14 0c0-5-7-14-7-14z" fill="#7DBFE8"/></g><g class="qz-drip d2"><path d="M30 104c0 0-5 7-5 10a5 5 0 0 0 10 0c0-3-5-10-5-10z" fill="#7DBFE8"/></g>';
    if (sc.kind === 'noon') extra = '<g class="qz-spin"><circle cx="172" cy="40" r="13" fill="#FFC94D"/>' + [0, 60, 120, 180, 240, 300].map(a => `<rect x="170.5" y="18" width="3" height="6" rx="1.5" fill="#FFC94D" transform="rotate(${a} 172 40)"/>`).join('') + '</g>';
    if (sc.kind === 'pore') extra = '<g class="qz-scan"><circle cx="100" cy="104" r="22" fill="#fff" fill-opacity=".35" stroke="#5B4436" stroke-width="4"/><path d="M116 120l16 16" stroke="#5B4436" stroke-width="6" stroke-linecap="round"/>'
      + [[94, 100], [104, 98], [99, 108], [108, 106], [92, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#B9806A"/>`).join('') + '</g>';
    if (sc.kind === 'flake') extra = [[64, 106, 0], [76, 116, .7], [126, 108, .35], [138, 118, 1.1], [70, 100, 1.5]].map(([x, y, d]) => `<rect class="qz-flake" x="${x}" y="${y}" width="5" height="3" rx="1" fill="#fff" stroke="#E3CFC3" stroke-width=".6" style="animation-delay:${d}s"/>`).join('')
      + '<path class="qz-tight" d="M58 96l-8-4M58 104l-10 0M142 96l8-4M142 104l10 0" stroke="#C9736B" stroke-width="2" stroke-linecap="round"/>';
    if (sc.kind === 'product') extra = '<g class="qz-dab"><rect x="160" y="70" width="22" height="40" rx="6" fill="#fff" stroke="#9FB8B0" stroke-width="2"/><rect x="165" y="60" width="12" height="11" rx="3" fill="#9FB8B0"/><text x="171" y="94" font-size="9" text-anchor="middle" font-weight="800" fill="#6E8F86">NEW</text></g>'
      + '<circle class="qz-blob" cx="150" cy="104" r="4" fill="#F1E4D6"/>';
    if (sc.kind === 'weather') extra = '<g class="qz-wind"><path d="M6 80h30q8 0 8-7M2 96h40M8 112h28q8 0 8 7" stroke="#8DB7D6" stroke-width="3" fill="none" stroke-linecap="round"/></g>'
      + '<g class="qz-spin"><circle cx="174" cy="40" r="12" fill="#FFC94D"/>' + [0, 60, 120, 180, 240, 300].map(a => `<rect x="172.5" y="19" width="3" height="6" rx="1.5" fill="#FFC94D" transform="rotate(${a} 174 40)"/>`).join('') + '</g>';
    const red = sc.kind === 'product' || sc.kind === 'weather' ? '<g class="qz-redden"><ellipse cx="67" cy="112" rx="15" ry="11" fill="#E8776A"/><ellipse cx="133" cy="112" rx="15" ry="11" fill="#E8776A"/></g>' : '';
    const hl = sc.kind === 'pore' || sc.kind === 'product' || sc.kind === 'weather' || sc.kind === 'flake' ? '' : `<path class="qz-zone" d="${zone}"/>`;
    const badge = sc.badge ? `<g><rect x="${100 - sc.badge.length * 6.2}" y="4" width="${sc.badge.length * 12.4}" height="24" rx="12" class="qz-badge"/><text x="100" y="21" text-anchor="middle" font-size="12.5" font-weight="800" class="qz-badge-t">${sc.badge}</text></g>` : '';
    const label = sc.zone === 't' && hl ? '<text x="100" y="162" text-anchor="middle" class="qz-lbl">이마·코</text>' : sc.zone === 'c' && hl ? '<text x="100" y="162" text-anchor="middle" class="qz-lbl">양쪽 볼</text>' : '';
    const box = RUTI.el('div', {class: 'qz-scene', 'aria-hidden': 'true'});
    box.innerHTML = `<svg viewBox="0 0 200 170">${RUTI.skinType._FACE}${red}${hl}${extra}${badge}${label}</svg>`;
    return box;
  },
  // 보기마다 작은 얼굴: 그 부위가 어떤 상태인지 (당김·윤기·기름·각질·붉어짐·모공)
  mini(state, zone){
    const T = '<path d="M38 30Q50 25 62 30L61 37L55 38L54 52Q50 55 46 52L45 38L39 37Z"', C = (f, o = 1) => `<g opacity="${o}"><ellipse cx="36" cy="52" rx="7" ry="5.5" fill="${f}"/><ellipse cx="64" cy="52" rx="7" ry="5.5" fill="${f}"/></g>`;
    const where = zone === 't' ? 't' : 'c', z = state.startsWith('pore') ? '' : where;
    let mark = '';
    const spots = z === 't' ? [[50, 30], [50, 44], [44, 32], [56, 32]] : [[34, 52], [66, 52], [38, 49], [62, 49]];
    if (state === 'tight' || state === 'tight1') mark = (z === 't' ? '<path d="M40 34q2.5-3 5 0t5 0t5 0t5 0M46 47q2-2 4 0t4 0"' : '<path d="M29 52q2.5-3 5 0t5 0M61 52q2.5-3 5 0t5 0"') + ` stroke="#D0503F" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="${state === 'tight1' ? .55 : 1}"/>`;
    if (state === 'shine') mark = spots.slice(0, 2).map(([x, y]) => `<path d="M${x} ${y - 5}l1.6 3.4 3.4 1.6-3.4 1.6-1.6 3.4-1.6-3.4-3.4-1.6 3.4-1.6z" fill="#F2B705" stroke="#fff" stroke-width=".8"/>`).join('');
    if (state === 'oil') mark = (z === 't' ? T + ' fill="#F2C94C" opacity=".55"/>' : C('#F2C94C', .6)) + spots.map(([x, y]) => `<path d="M${x} ${y - 4}c0 0-3 4-3 6a3 3 0 0 0 6 0c0-2-3-6-3-6z" fill="#E0A800" stroke="#fff" stroke-width=".7"/>`).join('');
    if (state === 'flake' || state === 'flake1') mark = spots.slice(0, state === 'flake' ? 4 : 2).map(([x, y]) => `<rect x="${x - 3}" y="${y - 1.5}" width="6" height="3.4" rx="1" fill="#fff" stroke="#B8A091" stroke-width=".8"/>`).join('');
    if (state === 'red' || state === 'red1') mark = C('#E0574A', state === 'red' ? .85 : .45);
    if (state === 'poreT' || state === 'poreAll') mark = [[48, 44], [52, 46], [50, 49], ...(state === 'poreAll' ? [[34, 50], [38, 53], [62, 50], [66, 53], [36, 56], [64, 56]] : [])].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#9A6650"/>`).join('');
    if (state === 'ok') mark = '<circle cx="78" cy="22" r="8" fill="#2EA77A"/><path d="M74 22l3 3 5-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>';
    const box = RUTI.el('span', {class: 'qz-mini', 'aria-hidden': 'true'});
    box.innerHTML = `<svg viewBox="0 0 100 80"><ellipse cx="50" cy="26" rx="27" ry="20" fill="#5B4436"/><ellipse cx="50" cy="46" rx="25" ry="29" fill="#F6DCCB" stroke="#D9B29C"/><path d="M25 38Q29 20 50 19Q71 20 75 38Q70 27 50 26Q30 27 25 38z" fill="#5B4436"/><path d="M38 44q4 3 8 0M54 44q4 3 8 0" stroke="#5B4436" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M45 62q5 3 10 0" stroke="#C9736B" stroke-width="1.8" fill="none" stroke-linecap="round"/>${mark}</svg>`;
    return box;
  },
  // 점수 → 결과 (테스트에서 쓰기 쉽게 따로 둠)
  score(answers){
    const sum = k => answers.reduce((a, x) => a + (x[k] || 0), 0);
    const t = sum('t'), c = sum('c'), sens = sum('s');
    const zone = v => v >= 2 ? 'oily' : v <= -2 ? 'dry' : 'normal';
    const T = zone(t), C = zone(c);
    const base = T === 'oily' && C === 'oily' ? '지성' : T === 'oily' ? '복합성' : (T === 'dry' || C === 'dry') ? '건성' : C === 'oily' ? '지성' : '중성';
    const types = [base]; if (sens >= 3) types.push('민감성');
    const concerns = C === 'dry' || T === 'dry' ? ['건조함이 고민이에요'] : [];
    if (sens >= 3) concerns.push('붉어짐이 고민이에요');
    const word = {oily: '번들거리는 편', dry: '건조한 편', normal: '편안한 편'};
    const why = {
      '지성': '이마·코와 볼 모두 시간이 지나면 번들거리는 편이라 지성에 가까워요.',
      '복합성': '이마·코는 번들거리는데 볼은 그렇지 않아서 복합성에 가까워요.',
      '건성': '당김과 건조함이 자주 느껴져서 건성에 가까워요.',
      '중성': '번들거림도 당김도 크지 않아서 중성에 가까워요.',
    }[base] + (sens >= 3 ? ' 새 제품이나 날씨에 자주 반응해서 민감성도 함께 골랐어요.' : '');
    return {types, concerns, why, detail: `이마·코: ${word[T]} · 볼: ${word[C]} · 예민함: ${sens >= 3 ? '높아요' : sens >= 1 ? '조금 있어요' : '낮아요'}`};
  },
  quiz(container, onDone){
    const answers = [], Q = RUTI.skinType.QUIZ, el = RUTI.el;
    const intro = () => {
      container.replaceChildren(el('div', {class: 'sk-intro'},
        el('b', {}, '2분이면 내 피부 타입을 알 수 있어요'),
        el('p', {}, '오늘 아침 세안한 뒤 느낌을 떠올리며 답해 주세요. 정답은 없고, 가장 가까운 걸 고르면 돼요.'),
        el('p', {class: 'muted'}, '이마·코와 볼을 따로 묻는 건, 부위마다 피부가 다른 경우가 많아서예요.'),
        el('button', {type: 'button', class: 'sheet-save', onclick: step}, '시작하기')));
    };
    const step = () => {
      if (answers.length === Q.length) {
        const r = RUTI.skinType.score(answers), label = r.types.join(' + ');
        container.replaceChildren(el('p', {class: 'sk-result'}, '나는 ', el('b', {}, label), ' 피부에 가까워요'),
          el('p', {class: 'sk-why'}, r.why), el('p', {class: 'muted'}, r.detail), ...r.types.map(t => RUTI.skinType.card(t)),
          el('p', {class: 'muted'}, '의학적 진단이 아닌 참고용 테스트예요. 피부과 설문에서 보는 기준(부위별 유분·수분, 자극 반응)을 바탕으로 만들었어요. 피부 고민이 계속되면 피부과 전문의와 상담하세요.'),
          el('button', {type: 'button', class: 'sheet-save', onclick: () => onDone(r)}, `${label}으로 고르기`),
          el('button', {type: 'button', class: 'sk-redo', onclick: () => { answers.length = 0; step(); }}, '다시 하기'));
        container.scrollIntoView({block: 'start', behavior: 'smooth'});
        return;
      }
      const [q, why, opts, sc] = Q[answers.length];
      const bar = el('div', {class: 'sk-progress'}, el('i', {style: `width:${answers.length / Q.length * 100}%`}));
      container.replaceChildren(...[el('div', {class: 'row', style: 'gap:10px'}, bar, el('span', {class: 'muted', style: 'flex:0 0 auto'}, `${answers.length + 1} / ${Q.length}`)),
        sc ? RUTI.skinType.scene(sc) : null, el('p', {class: 'sk-q'}, q), why ? el('p', {class: 'sk-qsub'}, why) : null,
        ...opts.map(([txt, sub, v, st]) => el('button', {type: 'button', class: 'sk-opt' + (st ? ' has-mini' : ''), onclick: () => { answers.push(v); step(); }},
          st ? RUTI.skinType.mini(st, sc && sc.zone) : null, el('span', {class: 'sk-opt-txt'}, el('span', {class: 'sk-opt-main'}, txt), sub ? el('span', {class: 'sk-opt-sub'}, sub) : null))),
        answers.length ? el('button', {type: 'button', class: 'sk-redo', onclick: () => { answers.pop(); step(); }}, '‹ 이전 질문') : null].filter(Boolean));
      container.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    };
    intro();
  },
};

// ---------- 잘 안 맞는 성분 설명 (고르는 창 안에서, 애니메이션은 explain.js) ----------
RUTI.skinIngredient = {
  INFO: {
    '향료': {scenario: 'fragrance', ingredient: '향료', what: '좋은 향을 내려고 넣는 성분이에요. 여러 향 성분이 섞여 있어요.',
      why: '민감한 피부에서 붉어짐·가려움을 가장 흔하게 일으키는 성분 중 하나예요.', find: "성분표에 '향료'나 리모넨·리날룰이 있는지 보세요."},
    '알코올': {scenario: 'alcohol', ingredient: '에탄올', what: '바르면 산뜻하게 마르고 흡수를 돕는 성분이에요.',
      why: '날아가면서 피부 속 수분도 함께 데려가, 건조하거나 당길 수 있어요.', find: "'에탄올'·'변성알코올'을 확인해요. 세틸·스테아릴알코올은 보습 성분이라 괜찮아요."},
    '각질 제거 (AHA·BHA)': {scenario: 'exfoliant', ingredient: '각질 제거 성분', what: '묵은 각질을 녹여 피부결을 매끈하게 하는 성분이에요.',
      why: '각질층이 얇아지면 예민한 피부는 따갑거나 붉어질 수 있어요.', find: '글라이콜릭애씨드·락틱애씨드(AHA), 살리실릭애씨드(BHA)를 확인해요.'},
    '레티놀': {scenario: 'retinol', ingredient: '레티놀', what: '주름 개선 기능성 성분으로, 피부가 새로 바뀌는 속도를 높여요.',
      why: '처음엔 따갑거나 각질이 일어날 수 있고, 햇빛에 예민해져요.', find: '레티놀·레티닐팔미테이트·레티날을 확인해요.'},
    '에센셜 오일': {scenario: 'essential_oil', ingredient: '에센셜 오일', what: '라벤더·티트리처럼 식물에서 뽑은 향기 오일이에요.',
      why: '천연 성분이라도 향료처럼 자극이 될 수 있어요.', find: "'라벤더오일', '티트리잎오일'처럼 식물 이름 + 오일을 확인해요. 호호바씨오일 같은 씨앗 기름과는 달라요."},
    '파라벤': {scenario: 'paraben', ingredient: '파라벤', what: '제품이 상하지 않게 하는 보존제예요.',
      why: '식약처 기준 안에서 쓰여 대부분은 괜찮지만, 드물게 맞지 않는 분이 있어요.', find: '메틸파라벤·프로필파라벤처럼 이름에 파라벤이 들어가요.'},
  },
  card(short){
    const i = RUTI.skinIngredient.INFO[short], el = RUTI.el; if (!i) return null;
    return el('div', {class: 'sk-card'}, el('b', {}, short), el('p', {}, i.what), el('p', {}, i.why), el('p', {class: 'sk-tip'}, i.find),
      RUTI.explainer ? el('button', {type: 'button', class: 'ghost small', style: 'margin-top:6px', onclick: () =>
        RUTI.explainer.open([{scenario: i.scenario, ingredient: i.ingredient, memo: '', personal: false}], {memories: []})}, '▶ 왜 안 맞을 수 있는지 그림으로') : null);
  },
};
// 정적 HTML의 <i data-ico="sun"></i> 자리에 선 아이콘 채우기
(function fillIcons(){
  const run = () => document.querySelectorAll('[data-ico]:empty').forEach(n => n.replaceWith(RUTI.ico(n.dataset.ico, +n.dataset.size || 18)));
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : run();
})();

// 사진을 최대 2000px JPEG로 줄인다 (전송 시간·비용 절약, HEIC도 브라우저가 열 수 있으면 변환됨)
RUTI.shrinkPhoto = (file, max = 2000) => new Promise((ok, fail) => {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.88));
  };
  img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('photo')); };
  img.src = url;
});
// 바로 찍기: 앱 안 카메라를 열고, 찍으면 분석 화면에서 곧장 분석한다
RUTI.quickShot = () => {
  const onScan = location.pathname === '/scan';
  RUTI.camera.open(data => {
    if (onScan && RUTI.onShot) return RUTI.onShot(data);
    try { sessionStorage.setItem('ruti_shot', data); location.href = '/scan?shot=1'; } catch { location.href = '/scan'; }
  }, {onText: () => { location.href = '/scan?text=1'; }});
};

// 앱 안 카메라: 가이드 틀 + 셔터 + 앨범 + 직접 입력. 성분표를 비추고 흔들리지 않으면 저절로 찍는다(자동 촬영, 끌 수 있음).
// 카메라를 못 쓰면(권한 거절·지원 안 함) 휴대폰 기본 카메라/사진 고르기로 넘어간다. 영상은 폰 안에서만 쓰고 보내지 않는다.
RUTI.camera = (() => {
  const AUTO_KEY = 'ruti_autoshot_off';
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* 괜찮음 */ } };
  const svg = (d, w = 24) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  function pickFile(capture, done){
    const input = RUTI.el('input', {type: 'file', accept: 'image/*', hidden: true});
    if (capture) input.setAttribute('capture', 'environment');
    input.addEventListener('change', async () => { const f = input.files[0]; input.remove(); if (!f) return;
      try { done(await RUTI.shrinkPhoto(f)); } catch { RUTI.toast && RUTI.toast('이 사진 형식은 열 수 없어요. JPG나 PNG로 골라 주세요'); } });
    input.addEventListener('cancel', () => input.remove());
    document.body.append(input); input.click();
  }
  function open(onShot, {onText} = {}){
    const el = RUTI.el;
    const video = el('video', {class: 'cam-video', playsinline: '', muted: '', autoplay: ''});
    video.muted = true; video.setAttribute('playsinline', '');
    const tip = el('b', {}, '카메라를 켜는 중…');
    const ring = el('span', {class: 'cam-ring'});
    const shutter = el('button', {type: 'button', class: 'cam-shutter', 'aria-label': '찍기'}, ring);
    const autoBtn = el('button', {type: 'button', class: 'cam-auto'});
    const frame = el('div', {class: 'cam-frame', 'aria-hidden': 'true'}, el('i'), el('i'), el('i'), el('i'), el('span', {class: 'cam-beam'}));
    const album = el('button', {type: 'button', class: 'cam-side'}); album.innerHTML = svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>');
    const typeBtn = el('button', {type: 'button', class: 'cam-side round'}); typeBtn.innerHTML = svg('<path d="M4 7h16M4 12h10M4 17h7"/>');
    const close = el('button', {type: 'button', class: 'cam-x', 'aria-label': '닫기'}); close.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>', 20);
    const box = el('div', {class: 'cam', role: 'dialog', 'aria-modal': 'true', 'aria-label': '성분표 찍기'},
      el('div', {class: 'cam-view'}, video, el('div', {class: 'cam-head'}, el('b', {}, '성분표 찍기'), autoBtn, close), frame, el('div', {class: 'cam-tip'}, tip)),
      el('div', {class: 'cam-ctrl'}, el('label', {}, album, el('span', {}, '앨범·캡처')), el('label', {}, shutter, el('span', {}, '찍기')), el('label', {}, typeBtn, el('span', {}, '직접 입력'))),
      el('p', {class: 'cam-fine'}, '쇼핑몰 상품 페이지의 전성분 부분을 캡처해서 앨범에서 골라도 돼요'));
    let stream = null, timer = null, prev = null, steady = 0, done = false;
    const auto = () => !get(AUTO_KEY);
    const drawAuto = () => { autoBtn.textContent = auto() ? '자동 촬영 켜짐' : '자동 촬영 꺼짐'; autoBtn.setAttribute('aria-pressed', String(auto())); box.classList.toggle('auto', auto()); };
    autoBtn.onclick = () => { set(AUTO_KEY, auto() ? '1' : null); steady = 0; drawAuto(); };
    drawAuto();
    const stop = () => { clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    const finish = data => { if (done) return; done = true; stop(); box.remove(); document.documentElement.classList.remove('cam-open'); if (data) onShot(data); };
    close.onclick = () => finish(null);
    album.onclick = () => pickFile(false, data => finish(data));
    typeBtn.onclick = () => { finish(null); if (onText) onText(); };
    function snap(){
      if (!video.videoWidth) return;
      const scale = Math.min(1, 2000 / Math.max(video.videoWidth, video.videoHeight));
      const c = document.createElement('canvas'); c.width = Math.round(video.videoWidth * scale); c.height = Math.round(video.videoHeight * scale);
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      box.classList.add('flash'); tip.textContent = '찍었어요';
      setTimeout(() => finish(c.toDataURL('image/jpeg', 0.88)), 180);
    }
    shutter.onclick = () => stream ? snap() : pickFile(true, data => finish(data));
    // 자동 촬영: 작은 흑백 화면으로 '글자가 많고(가장자리 많음) · 밝고 · 흔들리지 않음'이 1.2초 이어지면 찍는다
    const W = 96, H = 72, small = document.createElement('canvas'); small.width = W; small.height = H;
    const sctx = small.getContext('2d', {willReadFrequently: true});
    function look(){
      if (!video.videoWidth || done) return;
      sctx.drawImage(video, 0, 0, W, H);
      const px = sctx.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
      let light = 0; for (let i = 0; i < W * H; i++) { g[i] = px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11; light += g[i]; }
      light /= W * H;
      let edge = 0; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; edge += Math.abs(g[i] - g[i + 1]) + Math.abs(g[i] - g[i + W]); }
      edge /= W * H;
      let move = 99; if (prev) { move = 0; for (let i = 0; i < W * H; i++) move += Math.abs(g[i] - prev[i]); move /= W * H; }
      prev = g;
      if (light < 45) { steady = 0; tip.textContent = '조금 더 밝은 곳에서 비춰 주세요'; }
      else if (edge < 9) { steady = 0; tip.textContent = '성분표 글자가 틀 안에 꽉 차게 비춰 주세요'; }
      else if (move > 5) { steady = 0; tip.textContent = '좋아요, 잠깐만 멈춰 주세요'; }
      else { steady++; tip.textContent = auto() ? '그대로… 찍을게요' : '지금 찍으면 잘 나와요'; }
      const need = 5;  // 0.25초 × 5 ≈ 1.2초
      ring.style.setProperty('--p', auto() ? Math.min(1, steady / need) : 0);
      if (auto() && steady >= need) snap();
    }
    document.documentElement.classList.add('cam-open');
    document.body.append(box);
    const fail = msg => {
      tip.textContent = msg; box.classList.add('nocam');
      shutter.setAttribute('aria-label', '휴대폰 카메라로 찍기'); autoBtn.hidden = true;
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fail('셔터를 누르면 휴대폰 카메라가 열려요'); return; }
    navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1440}}, audio: false})
      .then(s => { if (done) { s.getTracks().forEach(t => t.stop()); return; } stream = s; video.srcObject = s; video.play().catch(() => {});
        tip.textContent = '성분표를 틀 안에 비춰 주세요'; timer = setInterval(look, 250); })
      .catch(() => fail('카메라를 쓸 수 없어요. 셔터를 누르면 휴대폰 카메라가 열려요'));
  }
  return {open};
})();

// ===== 디자인 5.0 "깊이": 배경 빛(스크롤 시차)·카드 누름 기울기·처음 들어올 때 세워지는 효과 =====
(function depth3d(){
  const run = () => {
    if (!document.body.classList.contains('app') || document.querySelector('.depth')) return;
    const d = document.createElement('div'); d.className = 'depth'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i class="o1"></i><i class="o2"></i>';
    document.body.prepend(d);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let tick = 0;
    addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { d.style.setProperty('--sy', String(Math.round(scrollY))); tick = 0; }); }, {passive: true});

    const SEL = '.card, .today, .quick a, .listcard, .tip';
    document.addEventListener('pointerdown', e => {
      if (e.button || e.target.closest('input, textarea, select, .sheet, .sheet-overlay, .d-week, .shelf')) return;
      const c = e.target.closest(SEL); if (!c) return;
      const r = c.getBoundingClientRect(); if (r.height > 460) return;  // 아주 긴 카드는 기울이지 않음
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.classList.add('pressing');
      c.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) scale(.985)`;
      const up = () => { c.classList.remove('pressing'); c.style.transform = ''; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
    }, {passive: true});

    const start = performance.now();
    let batch = 0, batchT = 0;
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const now = performance.now(); if (now - batchT > 120) batch = 0; batchT = now;
      en.target.style.setProperty('--rd', Math.min(batch++, 6) * 0.06 + 's');
      en.target.classList.add('rv-in');
      setTimeout(() => { en.target.classList.remove('rv', 'rv-in'); en.target.style.removeProperty('--rd'); }, 1300);
    }), {threshold: .08});
    const mark = root => (root.querySelectorAll ? [...(root.matches && root.matches(SEL) ? [root] : []), ...root.querySelectorAll(SEL)] : []).forEach(el => {
      if (el.dataset.rv || el.closest('.sheet, .sheet-overlay, nav, .rv, .d-week')) return;
      el.dataset.rv = '1';
      // 다시 그려진 카드(체크 등)가 매번 날아들지 않게: 처음 1.5초 뒤에는 화면 밖에서 새로 생긴 것만
      if (performance.now() - start > 1500 && el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('rv'); io.observe(el);
    });
    const main = document.querySelector('main') || document.body;
    mark(main);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && mark(n)))).observe(main, {childList: true, subtree: true});
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : run();
})();

// 3D 진열대 화면 조각 (홈 '오늘 할 일', 루틴 '단계'·'내 화장대'가 같이 씀)
// o.items: 제품 목록, o.info(i) → {step, name, warn}, o.acts(i) → 아래 버튼들, o.top: 왼쪽 위에 둘 것, o.onPick(i): 가운데 제품을 눌렀을 때
// 반환: {box, refresh(items), stop()}. 3D가 안 되면 o.onFail()
RUTI.stage3d = function (o) {
  const el = RUTI.el;
  let items = o.items, ctl = null, dead = false;
  const n = el('span', {class: 'v3-n'}), step = el('small', {}), name = el('b', {}), warn = el('span', {class: 'v3-warn hidden'}), acts = el('div', {class: 'v3-acts'});
  const box = el('div', {class: 'v3-stage', tabindex: '0', 'aria-roledescription': '3D 진열대', 'aria-label': (o.label || '제품 진열대') + ' — 좌우 화살표로 넘겨요'},
    el('div', {class: 'v3-top'}, o.top || el('span', {}), n),
    el('button', {type: 'button', class: 'v3-arr l', 'aria-label': '이전 제품', onclick: () => ctl && ctl.prev()}, '‹'),
    el('button', {type: 'button', class: 'v3-arr r', 'aria-label': '다음 제품', onclick: () => ctl && ctl.next()}, '›'),
    el('div', {class: 'v3-info', 'aria-live': 'polite'}, step, name, warn, acts));
  const paint = () => {
    const k = ctl ? ctl.index() : Math.min(o.start || 0, items.length - 1), i = items[k], f = o.info(i, k);
    n.textContent = `${k + 1} / ${items.length}`; step.textContent = f.step; name.textContent = f.name;
    warn.textContent = f.warn || f.note || ''; warn.classList.toggle('hidden', !(f.warn || f.note)); warn.classList.toggle('note', !f.warn && !!f.note);
    acts.replaceChildren(...o.acts(i, k));
  };
  paint();
  box.addEventListener('keydown', e => { if (!ctl) return; if (e.key === 'ArrowRight') ctl.next(); if (e.key === 'ArrowLeft') ctl.prev(); });
  const looks = items.map(i => Object.assign(RUTI.art.look({name: i.product_name, category: i.step_label}), {done: !!i.done}));
  import('/static/ruti3d.js').then(m => {
    if (dead) return;
    ctl = m.shelf(box, looks, {onChange: paint, onPick: k => o.onPick && o.onPick(items[k])});
    if (!ctl) return o.onFail && o.onFail();
    if (o.start > 0) ctl.go(o.start);
  }).catch(() => o.onFail && o.onFail());
  return {
    box,
    refresh(next) { items = next; items.forEach((i, k) => ctl && ctl.setDone(k, !!i.done)); paint(); },
    stop() { dead = true; ctl && ctl.destroy(); },
  };
};

document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', () => RUTI.mount3d()) : RUTI.mount3d();
