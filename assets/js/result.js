(function () {
// 결과 페이지 (본 결과 + 부부 비교)
const { loadAll, esc, fill, fmtDate, siteURL, shareLink, copyText, toast, ICON } = globalThis.SiwolCommon;
const { evaluate, extremes, compareCouple, idealRange } = globalThis.SiwolScoring;
const { radarSVG } = globalThis.SiwolRadar;

const app = document.getElementById('app');
let D, me, partner, evMe, evPartner, data, store, shared;

const roleName = (p, other) => {
  const n = D.copy.start.roles[p.role];
  return other && other.role === p.role ? `${n}(${p === me ? '나' : '배우자'})` : n;
};
const areaByKey = k => D.areas.areas.find(a => a.key === k);
const partsLink = parts => parts.map(n => `PART ${n} 「${esc(D.areas.areas[n - 1].name)}」`).join(' · ');

// ---------- 본 결과 ----------
function areaBody(r) {
  const a = r.area, b = a.bands[r.band];
  const [lo, hi] = idealRange(a);
  const pos = v => ((v - 10) / 40) * 100;
  const off = `${b.label} · ${b.range}`;
  return `
    <div class="track" aria-hidden="true">
      <div class="ideal" style="left:${pos(lo)}%;width:${pos(hi) - pos(lo)}%"></div>
      <div class="pin ${r.band === 'ideal' ? 'ideal-pin' : ''}" style="left:${pos(r.score)}%"></div>
    </div>
    <div class="track-meta"><span>이상적인 범위 ${lo}~${hi}점</span><span class="${r.band === 'ideal' ? '' : 'off'}">${off}</span></div>
    <p class="line">${esc(b.line)}</p>
    <p class="small book-ref">${esc(b.book)}</p>`;
}

function chip(r) {
  const b = r.area.bands[r.band];
  return `<span class="chip ${r.band === 'ideal' ? 'ideal' : 'out'}">${esc(b.short)}</span>`;
}

function renderAreas() {
  // 가장 높은 영역·가장 낮은 영역은 펼쳐서 위에, 나머지는 번호 순 접힘 목록
  const ex = extremes(evMe);
  const out = ex.same ? [] : [...ex.highest, ...ex.lowest];
  const openKeys = new Set(out.map(r => r.key));
  const rest = evMe.rows.filter(r => !openKeys.has(r.key));
  return `
    ${out.map(r => `
      <div class="card area-card">
        <div class="head"><h3>${r.area.no} ${esc(r.area.name)}</h3><span class="score">${r.score}점</span>${chip(r)}</div>
        ${areaBody(r)}
      </div>`).join('')}
    <div class="card acc" style="margin-top:14px">
      ${rest.map(r => `
        <details>
          <summary><h3>${r.area.no} ${esc(r.area.name)}</h3><span class="score">${r.score}점</span>${chip(r)}${ICON.chev}</summary>
          <div class="body area-card">${areaBody(r)}</div>
        </details>`).join('')}
    </div>`;
}

function renderCore() {
  const R = D.copy.result;
  const ex = extremes(evMe);
  if (ex.same) return `<h2>${esc(fill(R.sameAll, { score: ex.max }))}</h2>`;
  const names = rows => rows.map(r => `<b>${esc(r.area.name)}</b>`).join(' · ');
  const row = (label, rows, score, cls) => `
    <div class="core-row ${cls}">
      <span class="core-label">${esc(label)}</span>
      <span class="core-name">${names(rows)}</span>
      <span class="core-score">${score}점 · ${esc(rows[0].area.bands[rows[0].band].short)}</span>
    </div>`;
  return `
    <div class="core-title">${esc(R.coreTitle)}</div>
    ${row(R.highest, ex.highest, ex.max, 'hi')}
    ${row(R.lowest, ex.lowest, ex.min, 'lo')}`;
}

function coreText() {
  const ex = extremes(evMe);
  if (ex.same) return fill(D.copy.result.sameAll, { score: ex.max });
  const n = rows => rows.map(r => r.area.name).join('·');
  return `가장 높은 영역 ${n(ex.highest)} ${ex.max}점 · 가장 낮은 영역 ${n(ex.lowest)} ${ex.min}점`;
}

function miniRadarIcon() {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#f3e9dc"/><polygon points="32,12 46,18 52,32 46,46 32,52 18,46 12,32 18,18" fill="none" stroke="#d9cbb8" stroke-width="1.5"/><polygon points="32,18 43,22 47,32 42,42 32,44 21,43 17,32 22,21" fill="#ee7d2b" fill-opacity=".15" stroke="#ee7d2b" stroke-width="2"/></svg>`;
}

function renderCoupleSlot() {
  const R = D.copy.result;
  if (!partner) {
    return `
      <div class="card locked">
        <div class="top"><span>${esc(R.lockedTitle)}</span><span class="lock">${ICON.lock} ${esc(R.lockedBadge)}</span></div>
        <div class="body">${miniRadarIcon()}<p>${R.lockedBody}</p></div>
        ${data.mode === 'remote' ? `
        <div class="box family">
          <div><div class="small">우리 가족 코드</div><div class="code">${esc(data.familyCode)}</div></div>
          ${data.inviteToken ? `<button type="button" class="btn blue" data-act="invite">배우자에게 링크 보내기</button>` : ''}
        </div>
        <p class="small" style="margin-top:10px">${esc(R.lockedNoteRemote)}</p>` : `
        <button type="button" class="btn blue btn-block" data-act="invite">배우자에게 링크 보내기</button>
        <p class="small" style="margin-top:10px">${esc(R.lockedNote)}</p>`}
      </div>`;
  }
  const { gap } = compareCouple(evMe, evPartner);
  return `
    <div class="card locked" style="border-style:solid;border-color:var(--line);background:#fff">
      <div class="top"><span>${esc(R.lockedTitle)}</span><span class="lock" style="color:var(--blue)">${esc(roleName(partner, me))} ${fmtDate(partner.date, false)} 완료</span></div>
      <p style="margin:12px 0">${gap
        ? `두 선이 가장 벌어진 영역은 <b>${esc(gap.area.name)}</b>입니다. (차이 ${gap.diff}점)`
        : esc(D.couple.same)}</p>
      <button type="button" class="btn blue btn-block" data-act="compare">두 지도를 겹쳐 보기 →</button>
    </div>`;
}

function renderMain() {
  const R = D.copy.result;
  const series = [{ scores: me.scores, bands: evMe.rows.map(r => r.band) }];
  const prev = data.previous;
  if (prev) series.push({ scores: prev.scores, color: '#a99f94', dashed: true });
  app.innerHTML = `
    <div class="eyebrow">${esc(shared ? R.sharedEyebrow : D.copy.brand)}</div>
    <h1>${esc(R.title)}</h1>
    <div class="meta">${fmtDate(me.date)} · ${esc(D.copy.start.roles[me.role])}</div>

    <div class="radar-wrap">${radarSVG({ areas: D.areas.areas, series, scoreLabels: true })}</div>
    <div class="legend"><span><i class="lg-band"></i>이상적인 범위</span><span><i class="lg-dot"></i>높은·낮은 편</span><span><i class="lg-dot hollow"></i>이상적인 편</span>${prev ? `<span><i class="lg-line dash" style="border-color:#a99f94"></i>지난 검사 ${fmtDate(prev.date, false)}</span>` : ''}</div>

    <div class="card summary">
      ${renderCore()}
      <p class="small" style="margin-top:12px">${esc(R.coreNote)}</p>
      <hr class="divider">
      <p class="small">${esc(R.disclaimer)}</p>
    </div>

    ${shared ? renderSharedCta() : `
    <div class="btn-row" style="margin-top:16px">
      <button type="button" class="btn" data-act="image">${ICON.share}지도 이미지 저장</button>
      <button type="button" class="btn outline" data-act="${partner ? 'compare' : 'invite'}">${ICON.people}${partner ? '겹쳐 보기' : '배우자에게 보내기'}</button>
    </div>
    <p class="hint">${esc(R.inviteHint)}</p>`}

    ${renderBook()}

    <div class="section-label">영역별로 보기</div>
    ${renderAreas()}

    ${shared ? renderSharedCta() : `
    <div style="margin-top:14px">${renderCoupleSlot()}</div>

    ${renderShare()}

    <p class="footnote">${esc(R.retest)}</p>
    <p class="footnote"><a href="${esc(store.retestURL(data))}">검사 다시 하기</a></p>

    ${renderFeedback()}`}`;
}

// ---------- 도서 ----------
function renderBook() {
  const R = D.copy.result, C = D.config;
  return `
    <div class="card book${C.bookCover ? ' has-cover' : ''}" id="book" style="margin-top:14px">
      ${C.bookCover ? `<img class="book-cover" src="${esc(C.bookCover)}" alt="${esc(D.copy.bookTitle)} 표지" loading="lazy">` : ''}
      <div class="book-text">
        <div class="label">${esc(R.bookLabel)}</div>
        <h3>${esc(D.copy.bookTitle)}</h3>
        <p>${esc(R.bookIntro)}</p>
        <button type="button" class="btn" data-act="book">${esc(R.bookMore)}</button>
      </div>
    </div>`;
}

// ---------- 결과 공유 ----------
const KAKAO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-1 3.7c-.1.3.3.6.6.4l4.4-2.9h.8c5 0 9-3.1 9-7s-4-7.2-9-7.2Z"/></svg>';

function renderShare() {
  const R = D.copy.result;
  return `
    <div class="card share" id="share" style="margin-top:14px">
      <h3>${esc(R.shareTitle)}</h3>
      <p class="small">${esc(R.shareBody)}</p>
      <div class="btn-row">
        <button type="button" class="btn kakao" data-act="kakao">${KAKAO_ICON}내 결과 카카오톡 공유</button>
        <button type="button" class="btn outline" data-act="sns">${ICON.share}SNS로 결과 공유</button>
      </div>
      <div id="sns-more" class="sns-more hidden">
        <a class="btn outline" data-sns="facebook" href="#">페이스북</a>
        <a class="btn outline" data-sns="x" href="#">X(트위터)</a>
        <a class="btn outline" data-sns="band" href="#">밴드</a>
        <button type="button" class="btn outline" data-act="copy">링크 복사</button>
      </div>
    </div>`;
}

function renderSharedCta() {
  const R = D.copy.result;
  return `
    <div class="card shared-cta" style="margin-top:16px">
      <h3>${esc(R.sharedCtaTitle)}</h3>
      <p class="small">${esc(R.sharedCtaBody)}</p>
      <a class="btn btn-block" href="index.html">${esc(R.sharedCta)}</a>
    </div>`;
}

// 공유용 링크: 내 점수만 담은 주소(나이·후기·배우자 정보 없음)
const shareURL = () => store.shareURL(data);

let kakaoReady;
function loadKakao() {
  if (!D.config.kakaoJsKey) return Promise.resolve(null);
  if (!kakaoReady) kakaoReady = new Promise(res => {
    if (globalThis.Kakao) return res(globalThis.Kakao);
    const sc = Object.assign(document.createElement('script'), {
      src: 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js', crossOrigin: 'anonymous',
    });
    sc.onload = () => res(globalThis.Kakao || null);
    sc.onerror = () => res(null);
    document.head.appendChild(sc);
  }).then(K => {
    if (K && !K.isInitialized()) K.init(D.config.kakaoJsKey);
    return K;
  });
  return kakaoReady;
}

async function shareKakao() {
  const R = D.copy.result, url = shareURL();
  const K = await loadKakao();
  if (K && K.Share) {
    try {
      K.Share.sendDefault({
        objectType: 'feed',
        content: {
          title: `${R.title} — ${coreText()}`,
          description: R.shareText,
          imageUrl: siteURL(D.config, D.config.shareImage || 'assets/img/og.png'),
          link: { mobileWebUrl: url, webUrl: url },
        },
        buttons: [
          { title: '결과 보기', link: { mobileWebUrl: url, webUrl: url } },
          { title: '나도 검사하기', link: { mobileWebUrl: siteURL(D.config, ''), webUrl: siteURL(D.config, '') } },
        ],
      });
      return;
    } catch (e) { console.warn('카카오 공유 실패', e); }
  }
  // 카카오 키가 없거나 실패하면: 휴대폰 공유창(카카오톡 선택 가능) → 안 되면 링크 복사
  return shareLink({ title: R.title, text: R.shareText, url });
}

// 카카오톡·인스타그램·페이스북 등 앱 안에서 연 브라우저 (공유창이 막힌 경우가 많음)
const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|everytimeApp|DaumApps/i.test(navigator.userAgent);

async function shareSNS(btn) {
  const R = D.copy.result, url = shareURL();
  const text = `${R.shareText}\n${url}`;
  if (navigator.share) {
    // 휴대폰: 결과 이미지 + 링크를 공유창으로 (인스타그램 Messages·Feed·Stories, 카카오톡, 밴드 등 선택)
    if (navigator.canShare) {
      if (btn) btn.disabled = true;
      try {
        const file = await makeImageFile(true);
        if (navigator.canShare({ files: [file], text })) {
          await navigator.share({ files: [file], title: R.title, text });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        console.warn('이미지 공유 실패, 링크로 공유', e);
      } finally { if (btn) btn.disabled = false; }
    }
    try { await navigator.share({ title: R.title, text: R.shareText, url }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (IN_APP) {
    const ok = await copyText(url);
    toast(`${ok ? '링크를 복사했어요. ' : ''}${R.inAppHint}`);
    return;
  }
  // 공유창이 없는 PC 등: SNS 버튼 펼치기
  const box = document.getElementById('sns-more');
  const u = encodeURIComponent(url), t = encodeURIComponent(R.shareText);
  const links = {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    band: `https://band.us/plugin/share?body=${encodeURIComponent(R.shareText + '\n' + url)}&route=${encodeURIComponent(location.host)}`,
  };
  box.querySelectorAll('[data-sns]').forEach(a => {
    a.href = links[a.dataset.sns]; a.target = '_blank'; a.rel = 'noopener';
  });
  box.classList.remove('hidden');
}

// ---------- 부부 비교 ----------
function renderCompare() {
  const P = D.copy.compare;
  const { gap, rows } = compareCouple(evMe, evPartner);
  const nameMe = roleName(me, partner), nameYou = roleName(partner, me);
  const shortOf = (key, band) => areaByKey(key).bands[band].short;
  let gapCard = `<div class="card"><p style="margin:0">${esc(D.couple.same)}</p></div>`;
  if (gap) {
    const pat = D.couple.patterns.find(p => p.area === gap.key && p.pattern === gap.pattern);
    gapCard = `
      <div class="card gap">
        <div class="label">${esc(P.gapLabel)}</div>
        <h3>${esc(gap.area.name)}<small>차이 ${gap.diff}점</small></h3>
        <div class="pair">
          <div class="me"><div class="who">${esc(nameMe)}</div><div class="val">${gap.a}<small>${esc(shortOf(gap.key, gap.bandA))}</small></div></div>
          <div class="you"><div class="who">${esc(nameYou)}</div><div class="val">${gap.b}<small>${esc(shortOf(gap.key, gap.bandB))}</small></div></div>
        </div>
        <div class="ptitle">${esc(D.couple.patternTitle[gap.pattern])}</div>
        <p class="ptext">${esc(pat ? pat.text : '')}</p>
        <p class="small" style="margin-top:14px">${esc(fill(P.gapIntro, { name: gap.area.name }))}</p>
        <div class="book-link" style="margin-top:12px"><b>→ 책 ${pat ? partsLink(pat.parts) : ''}</b><span>나머지 7영역 → 책</span></div>
      </div>`;
  }
  app.innerHTML = `
    <button type="button" class="back" data-act="main">${ICON.back}내 결과로</button>
    <h1 style="margin-top:10px">${esc(P.title)}</h1>
    <div class="meta">${esc(nameMe)} ${fmtDate(me.date, false)} · ${esc(nameYou)} ${fmtDate(partner.date, false)}</div>
    <div class="radar-wrap">${radarSVG({ areas: D.areas.areas, series: [{ scores: me.scores }, { scores: partner.scores, dashed: true }], highlight: gap ? gap.index : -1 })}</div>
    <div class="legend"><span><i class="lg-line"></i>${esc(nameMe)}</span><span><i class="lg-line dash"></i>${esc(nameYou)}</span><span><i class="lg-band"></i>이상적인 범위</span></div>
    ${gapCard}
    <div class="card acc" style="margin-top:14px">
      <table class="diff">
        <thead><tr><th>영역</th><th>${esc(nameMe)}</th><th>${esc(nameYou)}</th><th>차이</th></tr></thead>
        <tbody>${rows.map(r => `<tr class="${gap && r.key === gap.key ? 'top' : ''}"><td><b>${r.area.no} ${esc(r.area.name)}</b></td><td class="me">${r.a}</td><td class="you">${r.b}</td><td class="d">${r.diff}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="footnote">${esc(P.tableNote)}</p>
    ${data.mode === 'url' ? `<button type="button" class="btn blue btn-block" style="margin-top:16px" data-act="sendback">${esc(P.sendBack)}</button>` : ''}`;
}

// ---------- 이미지 저장 ----------
// forShare: SNS 공유용이면 맨 아래 문구를 "나도 검사해 보기 · 사이트 주소"로
async function makeImageFile(forShare = false) {
  const W = 1080, H = 1350, font = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  const radar = radarSVG({ areas: D.areas.areas, series: [{ scores: me.scores, bands: evMe.rows.map(r => r.band) }], scoreLabels: true, size: 360, fontFamily: font })
    .replace('<svg ', '<svg x="90" y="250" width="900" height="900" ');
  const R = D.copy.result;
  const host = new URL(siteURL(D.config, '')).host;
  const bottom = forShare
    ? `<text x="90" y="1272" font-size="28" font-weight="700" fill="#ee7d2b">${esc(R.shareImageCta)} · ${esc(host)}</text>`
    : `<text x="90" y="1270" font-size="26" fill="#8a8178">${esc(R.inviteHint)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}">
    <rect width="100%" height="100%" fill="#faf5ee"/>
    <text x="90" y="130" font-size="30" font-weight="700" fill="#ee7d2b" letter-spacing="3">${esc(D.copy.brand)}</text>
    <text x="90" y="200" font-size="64" font-weight="800" fill="#2b2622">${esc(R.title)}</text>
    <text x="90" y="250" font-size="30" fill="#8a8178">${esc(fmtDate(me.date))} · ${esc(D.copy.start.roles[me.role])}</text>
    ${radar}
    <text x="90" y="1210" font-size="32" font-weight="700" fill="#2b2622">${esc(coreText())}</text>
    ${bottom}
  </svg>`;
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    canvas.getContext('2d').drawImage(img, 0, 0, W, H);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    return new File([blob], `양육태도지도_${me.date}.png`, { type: 'image/png' });
  } finally { URL.revokeObjectURL(url); }
}

async function saveImage() {
  const R = D.copy.result;
  try {
    const file = await makeImageFile();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: R.title }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    document.body.appendChild(a); a.click(); a.remove();
    toast('지도 이미지를 저장했어요.');
  } catch (e) {
    console.error(e); toast('이미지를 만들지 못했어요. 화면을 캡처해 주세요.');
  }
}

// ---------- 검사 후기 ----------
// 구글 폼 연동: config.googleForm.action 과 항목별 entry 번호가 있으면 함께 제출
const gform = () => (D.config.googleForm && D.config.googleForm.action) ? D.config.googleForm : null;

function formValues(text) {
  const ex = extremes(evMe);
  const names = rows => rows.map(r => r.area.name).join('·');
  return {
    feedback: text,
    date: `${me.date.slice(0, 4)}-${me.date.slice(4, 6)}-${me.date.slice(6, 8)}`,
    role: D.copy.start.roles[me.role],
    parentAge: data.parentAge ?? '',
    childAge: data.childAge ?? '',
    highest: `${names(ex.highest)} ${ex.max}점`,
    lowest: `${names(ex.lowest)} ${ex.min}점`,
    scores: evMe.rows.map(r => `${r.area.name} ${r.score}`).join(' · '),
  };
}

async function sendToGoogleForm(text) {
  const f = gform();
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(formValues(text))) {
    const entry = f.fields[k];
    if (entry) body.append(entry.startsWith('entry.') ? entry : `entry.${entry}`, String(v));
  }
  // 구글 폼은 다른 사이트의 응답을 읽을 수 없게 막으므로(no-cors) 전송만 하고 결과는 확인하지 않는다
  await fetch(f.action, { method: 'POST', mode: 'no-cors', body });
}

function renderFeedback() {
  if (data.mode !== 'remote' && !gform()) return '';
  const R = D.copy.result;
  return `
    <div class="card feedback" id="feedback" style="margin-top:14px">
      <h3>${esc(R.feedbackTitle)}</h3>
      <p class="small">${esc(R.feedbackBody)}</p>
      <textarea id="fb-text" class="input" rows="4" maxlength="1000" placeholder="${esc(R.feedbackPlaceholder)}"></textarea>
      <button type="button" class="btn btn-block" data-act="feedback" style="margin-top:10px">보내기</button>
    </div>`;
}

async function doFeedback(btn) {
  const text = document.getElementById('fb-text').value.trim();
  if (!text) { toast('내용을 한 줄이라도 적어 주세요.'); return; }
  btn.disabled = true;
  const jobs = [];
  if (data.mode === 'remote') jobs.push(store.feedback(data.token, text));
  if (gform()) jobs.push(sendToGoogleForm(text));
  try {
    const res = await Promise.allSettled(jobs);
    if (!res.some(r => r.status === 'fulfilled')) throw res[0].reason;
    res.filter(r => r.status === 'rejected').forEach(r => console.warn('후기 전송 일부 실패', r.reason));
    document.getElementById('feedback').innerHTML = `<h3>${esc(D.copy.result.feedbackTitle)}</h3><p class="small" style="margin:0">${esc(D.copy.result.feedbackDone)}</p>`;
  } catch (e) { toast(e.message); btn.disabled = false; }
}

// ---------- 동작 ----------
async function act(name, btn) {
  const R = D.copy.result;
  switch (name) {
    case 'image': return saveImage();
    case 'invite': {
      const url = store.inviteURL(data);
      if (!url) { toast('이미 배우자가 합류했어요.'); return; }
      return shareLink({ title: '우리 집 양육 태도 지도 — 같이 해봐요', text: R.inviteShareText, url });
    }
    case 'compare': history.pushState({ v: 'compare' }, '', withView('compare')); renderCompare(); window.scrollTo({ top: 0 }); return;
    case 'main': history.back(); return;
    case 'sendback': return shareLink({ title: '두 지도를 겹쳐 보기', text: '우리 둘의 양육 태도 지도를 겹쳐 봤어요.', url: store.resultURL(data, true) + '&view=compare' });
    case 'book':
      if (D.config.bookUrl) { window.open(D.config.bookUrl, '_blank', 'noopener'); return; }
      toast('도서 안내 페이지를 준비하고 있어요.'); return;
    case 'kakao': return shareKakao();
    case 'sns': return shareSNS(btn);
    case 'copy': {
      const ok = await copyText(shareURL());
      toast(ok ? '결과 링크를 복사했어요.' : shareURL());
      return;
    }
    case 'feedback': return doFeedback(btn);
  }
}

function withView(v) {
  const p = new URLSearchParams(location.search);
  if (v) p.set('view', v); else p.delete('view');
  return `${location.pathname}?${p}`;
}

app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { e.preventDefault(); act(b.dataset.act, b); }
});
window.addEventListener('popstate', () => {
  const v = new URLSearchParams(location.search).get('view');
  if (v === 'compare' && partner) renderCompare(); else renderMain();
  window.scrollTo({ top: 0 });
});

// 목업(결과 페이지 ver3)과 같은 예시 점수
const SAMPLE = 'result.html?r=m&d=20261021&s=24-31-40-30-38-28-37-22';

(async function init() {
  const params = new URLSearchParams(location.search);
  try {
    D = await loadAll(['areas', 'couple', 'copy', 'config']);
    store = globalThis.SiwolStore.createStore(D.config);
    data = await store.load(params);
    me = data.me; partner = data.partner;
    shared = params.get('sh') === '1' && data.mode === 'url';
    if (shared) partner = null;
  } catch (e) {
    console.error(e);
    // 점수 없이 열었을 때(예: result.html 을 직접 연 경우)는 안내 + 예시 결과 링크
    const empty = !location.search || e.empty;
    app.innerHTML = `<div class="error-box">
      <h2>${empty ? '아직 검사 결과가 없어요' : '결과를 불러올 수 없습니다'}</h2>
      <p class="small">${empty ? '결과 페이지는 검사를 마치면 자동으로 열립니다. 검사부터 시작해 주세요.' : '링크가 잘렸거나 잘못된 것 같아요. 다시 확인해 보세요.'}</p>
      <div style="display:grid;gap:10px;margin-top:18px">
        <a class="btn" href="index.html">검사하러 가기</a>
        <a class="btn outline" href="${SAMPLE}">예시 결과 보기</a>
        <a class="btn outline" href="${SAMPLE}&pr=f&pd=20261022&ps=38-26-36-38-30-35-30-30&view=compare">예시 부부 비교 보기</a>
      </div></div>`;
    return;
  }
  evMe = evaluate(D.areas.areas, me.scores);
  if (partner) evPartner = evaluate(D.areas.areas, partner.scores);
  if (params.get('view') === 'compare' && partner) {
    history.replaceState({}, '', withView(null));
    history.pushState({ v: 'compare' }, '', withView('compare'));
    renderCompare();
  } else renderMain();
})();

})();
