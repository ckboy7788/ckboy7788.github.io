'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), root = document.documentElement;
const TH = {train: '石斑回憶列車', street: '石斑老街', book: '石斑畢業紀念冊'};
const theme = () => root.dataset.theme;
// 一律用 textContent 放文字，留言不會被當成程式
const h = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const k in at) k.startsWith('on') ? e.addEventListener(k.slice(2), at[k]) : at[k] !== false && at[k] != null && e.setAttribute(k, at[k] === true ? '' : at[k]); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const toast = t => { $('#toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 4500); };
const why = e => e.code === 'missing' ? '還沒上傳' : e.code === 'permission-denied' ? '沒有權限，請重新登入再試。' : e.code === 'resource-exhausted' ? '今天的流量用完了，請明天再來。' : '連線有問題，請再試一次。';
const when = t => t ? new Date(t).toLocaleString('zh-TW', {timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}) : '剛剛';
let S = null, stop = null;                       // S＝登入後的狀態

// ── 資料來源：Firestore，規則只讓石斑名冊上的人讀 ──
const CFG = {apiKey: 'AIzaSyCPG4lSuB_d-6o5E3ae3kTH2lcArOrf33w', authDomain: 'ckboy7788-38ec2.firebaseapp.com', projectId: 'ckboy7788-38ec2', appId: '1:68566039822:web:ffb6a2ae6e3404b9916b5f'};
const FB = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const load = u => new Promise((ok, no) => document.head.append(h('script', {src: u, onload: ok, onerror: () => no(new Error('load'))})));
let auth, db, cache = new Map(), thumbs = {};
const ready = (async () => { await load(FB + 'app-compat.js'); await Promise.all([load(FB + 'auth-compat.js'), load(FB + 'firestore-compat.js')]); firebase.initializeApp(CFG); auth = firebase.auth(); db = firebase.firestore(); })();
const url = b => URL.createObjectURL(b);
// 看過的照片存在這台裝置，下次不用再下載；登出時清掉
const CK = 'shiban-album-1', keep = async () => { try { return await caches.open(CK); } catch { return null; } };
async function stored(key, get) { const c = await keep(), k = '/shiban-album/_/' + key, hit = c && await c.match(k); if (hit) return hit.blob(); const b = await get(); if (c && b) c.put(k, new Response(b)).catch(() => {}); return b; }
const MISS = () => Object.assign(new Error('none'), {code: 'missing'}), rest = t => new Promise(r => setTimeout(r, t));
const jpeg = b => new Blob([b.toUint8Array()], {type: 'image/jpeg'});
const photo = id => { if (!cache.has(id)) cache.set(id, stored(id, () => db.collection('albumphotos').doc(id).get().then(d => { if (!d.exists) throw MISS(); return jpeg(d.data().img); })).then(url).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
const thumb = ev => thumbs[ev] = thumbs[ev] || stored('c-' + ev + '-' + S.ver, () => db.collection('albumthumbs').doc(ev).get().then(d => d.exists ? jpeg(d.data().img) : null)).then(b => b ? url(b) : '').catch(() => '');
// 小圖八張一包：一次讀取就能翻一個跨頁，省免費額度
const packs = {}, pack = (k, ids) => packs[k] = packs[k] || (async () => { const c = await keep(), m = {};
  if (c) { const hit = await Promise.all(ids.map(i => c.match('/shiban-album/_/s-' + i))); if (hit.every(Boolean)) { for (let i = 0; i < ids.length; i++) m[ids[i]] = url(await hit[i].blob()); return m; } }
  let d; for (let i = 0; ; i++) try { d = await db.collection('albumthumbs').doc(k).get(); break; } catch (e) { if (i > 1 || /denied|exhausted/.test(e.code)) throw e; await rest(1200 * (i + 1)); }
  if (!d.exists) throw MISS(); const v = d.data().im; for (const i in v) { const b = jpeg(v[i]); m[i] = url(b); if (c) c.put('/shiban-album/_/s-' + i, new Response(b)).catch(() => {}); } return m; })().catch(e => { delete packs[k]; throw e; });
const small = p => p.b ? pack(p.b, S.ev.flatMap(e => e.photos).filter(x => x.b === p.b).map(x => x.id)).then(m => { if (!m[p.id]) throw MISS(); return m[p.id]; }) : photo(p.id);
const post = d => ({id: d.id, ...d.data({serverTimestamps: 'none'})});
const ms = p => p.at ? p.at.toMillis() : Date.now();

// ── 登入 ──
const UA = navigator.userAgent, INAPP = /Line\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|; wv\)/.test(UA);
async function login(say) {
  if (/Line\//.test(UA) && !location.search.includes('openExternalBrowser')) return location.search = '?openExternalBrowser=1';
  if (INAPP) return say('這個 App 裡不能登入 Google。請從選單選「用瀏覽器開啟」。');
  if (!auth) return say('還在連線，請過幾秒再按一次。');
  const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'});
  try { await auth.signInWithPopup(p); }
  catch (e) { if (/popup-blocked|not-supported/.test(e.code)) return auth.signInWithRedirect(p); say(/popup-closed|cancelled/.test(e.code) ? '' : '登入沒有成功，請再試一次。'); }
}
function gate(msg = '') {
  const m = h('p', {role: 'alert'}, msg);
  app.replaceChildren(h('section', {class: 'gate'}, h('div', {class: 'ticket'}, h('div', {class: 'rt'}, '高一10', h('i', {}, '→'), '高二10'), h('small', {}, '限石斑同學搭乘')),
    h('p', {}, '照片和留言只有石斑（10 班）的同學和老師看得到。請用學校 Google 帳號登入。'), h('button', {onclick: () => login(t => m.textContent = t)}, '用學校 Google 帳號登入'), m));
}
async function enter(u) {
  app.replaceChildren(h('p', {}, '驗票中…'));
  try {
    const email = u.email.toLowerCase();
    const [me, master] = await Promise.all([db.collection('members').doc(email).get(), db.collection('vault').doc('key').get().then(() => true, e => { if (e.code === 'permission-denied') return false; throw e; })]);
    const no = me.exists ? me.data().no : 0;
    if (!master && !(no > 0 && no < 100) && !(no > 200 && no < 208)) { await auth.signOut(); return gate(`「${email}」不能進入。這裡只開放十方躍龍峰（10 班）的同學和老師，請確認用的是學校帳號。`); }
    const c = await db.collection('albumcfg').doc('main').get();
    S = {uid: u.uid, no, master, name: u.displayName || '石斑同學', gone: c.exists && c.data().gone || [], ver: c.exists && c.data().ver || '1', ev: c.exists ? JSON.parse(c.data().json).events : []};
    const sty = c.exists && c.data().stories || {}; S.ev.forEach(e => { if (sty[e.id]) e.story = sty[e.id]; });
    S.ev.forEach(e => e.photos = e.photos.filter(p => !S.gone.includes(p.id)));
    if (c.exists && TH[c.data().theme]) root.dataset.theme = c.data().theme;
    brand(); $('#nav').replaceChildren(h('span', {class: 'nm'}, S.name), h('button', {class: 'lite', onclick: () => Promise.all([auth.signOut(), caches.delete(CK).catch(() => {})]).then(() => location.reload())}, '登出'));
    route();
  } catch (e) { gate(e.code === 'permission-denied' ? '這個帳號不能進入石斑回憶集。' : why(e)); }
}
const brand = () => { $('#ttl').textContent = TH[theme()]; document.title = 'CK師｜' + TH[theme()]; };

// ── 首頁 ──
const bg = (el, ev) => { thumb(ev).then(u => u && (el.style.backgroundImage = `url(${u})`)); return el; };
// 車站的相片堆：封面在最上面，其他張歪歪地露出來；照片不夠就墊幾張空白相紙
const SLOT = [[50, 51, -2.5, 1.1], [23, 37, -9, .8], [77, 36, 8, .8], [27, 72, 6, .76], [75, 72, -6, .76]];
let seen = null;
function pile(e, n) {
  const pick = (e.pile || e.photos.map(p => p.id)).map(i => e.photos.find(p => p.id === i)).filter(Boolean).slice(0, 5), el = h('span', {class: 'pile'});
  SLOT.map((o, j) => { const p = pick[j], r = p ? p.w / p.h : [1.33, .75, 1.33, 1.33, .75][(j + n) % 5], A = .5 * o[3] ** 2, H = Math.min(.8, Math.sqrt(A / r)), W = H * r / 1.5, flip = n % 2 ? -1 : 1;
    const im = p && h('img', {alt: '', draggable: 'false'}); if (im) { im.go = () => (j ? e.pile ? pack(e.id + '-pile', e.pile.filter(i => e.photos.some(x => x.id === i))).then(m => m[p.id]) : small(p) : thumb(e.id).then(u => u || small(p))).then(u => im.src = u, () => {}); }
    return h('i', {class: im ? '' : 'bk', style: `--x:${50 + (o[0] - 50) * flip}%;--y:${o[1]}%;--r:${o[2] * flip}deg;--dx:${(o[0] - 50) * flip * .22}px;--dy:${(o[1] - 51) * .3}px;width:${W * 100}%;height:${H * 100}%`}, im || ''); }).reverse().forEach(x => el.append(x));
  el.append(h('b', {}, `${e.photos.length} 張`)); seen.observe(el); return el;
}
const TRAIN = `<svg viewBox="0 0 760 112" aria-hidden="true">${[0, 1, 2].map(i => `<g transform="translate(${i * 246})"><rect width="238" height="82" y="12" rx="9" fill="#2d6da8"/><rect width="238" height="7" y="72" fill="#f0e6cf"/><path d="M6 12h226l-12-9H18z" fill="#8b9aa5"/>${[0, 1, 2, 3].map(k => `<rect x="${38 + k * 42}" y="27" width="34" height="30" rx="7" fill="#fdf3cf" stroke="#e8e2d0" stroke-width="3"/>`).join('')}<rect x="10" y="26" width="20" height="60" rx="3" fill="#1d4f86"/><rect x="209" y="26" width="20" height="60" rx="3" fill="#1d4f86"/><g fill="#333"><circle cx="46" cy="98" r="12"/><circle cx="78" cy="98" r="12"/><circle cx="164" cy="98" r="12"/><circle cx="196" cy="98" r="12"/></g></g>`).join('')}</svg>`;
const COL = ['#a8322a', '#1f5f5b', '#2f4f7f', '#8a5a12', '#6a3560'];
const SEC = d => d < '2025.08.3' ? '高一上車' : d < '2026.02' ? '高一上學期' : d < '2026.08' ? '高一下學期與暑假' : '高二上學期';
function home() {
  const E = S.ev, news = h('section', {class: 'new'}, h('h2', {}, '最新留言'), h('p', {class: 'none'}, '還沒有留言。挑一張照片，寫下第一句吧。'));
  let body;
  if (theme() === 'train') {
    const sc = h('div', {class: 'scene'}, [[-6, 380, 130], [22, 520, 170], [58, 460, 140], [82, 420, 190]].map(([x, w, t]) => h('i', {class: 'hill', style: `left:${x}%;width:${w}px;height:${t * 1.5}px;top:${230 - t}px`}))); sc.insertAdjacentHTML('beforeend', TRAIN); sc.append(h('i', {class: 'hill', style: 'inset:auto 0 0;height:12px;border-radius:0;background:#6f9560'}));
    if (seen) seen.disconnect(); seen = new IntersectionObserver(q => q.forEach(x => { if (x.isIntersecting) { seen.unobserve(x.target); x.target.querySelectorAll('img').forEach(m => m.go()); } }), {rootMargin: '300px'});
    const map = []; let last, grp;
    E.forEach((e, i) => { const s = e.date[0] === '2' ? SEC(e.date) : '每一站都會停'; if (s !== last) { map.push(h('div', {class: 'sec'}, h('b', {}, last = s))); map.push(grp = h('div')); }
      grp.append(h('a', {class: 'st', href: '#/e/' + e.id}, h('span', {class: 'dot'}), h('span', {class: 'plate'}, h('b', {}, e.title), h('span', {}, e.date)), pile(e, i))); });
    body = [sc, h('div', {class: 'ticket'}, h('div', {class: 'rt'}, '高一10', h('i', {}, '→'), '高二10'), h('small', {}, `${E.length} 站　憑學校帳號搭乘　沿途可以下車留言`)), news, h('div', {class: 'map'}, map), h('div', {class: 'ticket'}, h('div', {class: 'rt'}, '下一站，高三'), h('small', {}, '軌道還在鋪，新的回憶會加掛在這裡'))];
  } else if (theme() === 'street') body = [h('div', {class: 'lan'}, [...'石斑老街歡迎光臨'].map(c => h('i', {}, c))), news, h('div', {class: 'shops'}, E.map((e, i) => h('a', {class: 'shop', href: '#/e/' + e.id, style: '--c:' + COL[i % 5]}, h('b', {}, e.title), h('div', {class: 'aw'}), bg(h('div', {class: 'pic'}, h('span', {}, e.date)), e.id))))];
  else { const sp = []; for (let i = 0; i < E.length; i += 2) sp.push(h('div', {class: 'spread'}, E.slice(i, i + 2).map(e => h('a', {class: 'pg', href: '#/e/' + e.id}, h('div', {class: 'pol'}, bg(h('div'), e.id)), h('b', {}, e.title), h('span', {}, e.date)))));
    body = [h('section', {class: 'cover'}, h('div', {}, h('h1', {}, '石斑'), h('p', {}, '高一10　高二10　2025－2026'))), news, ...sp]; }
  app.replaceChildren(...body, S.master ? admin() : '');
  const un = db.collection('albumposts').orderBy('at', 'desc').limit(8).onSnapshot(q => { if (q.empty) return;
    const l = h('ul', {}, q.docs.map(post).map(p => h('li', {}, h('a', {href: `#/e/${p.ev}/${p.ph}`}, h('b', {}, p.name), h('span', {}, p.text), h('em', {}, (E.find(e => e.id === p.ev) || {}).title || ''))))); (news.children[1] || news).replaceWith(l); }, () => {});
  stop = un;
}

// ── 相簿：一頁四張，電腦一次攤開兩頁 ──
const PER = 4, wide = () => innerWidth > 760;
const nums = {}, watch = (id, fn) => db.collection('albumposts').where('ev', '==', id).onSnapshot(q => { const by = {}; q.docs.map(post).sort((a, b) => ms(a) - ms(b)).forEach(p => (by[p.ph] = by[p.ph] || []).push(p)); nums[id] = by; fn(by); }, er => toast('留言讀不到。' + why(er)));
// 依照片比例排成幾列，照片不裁切。回傳每張在頁面上的位置（百分比）
function lay(ps, R, seed) {
  const G = 4.5, W = 100 - G * 2, H = 100 / R - G * 2 - 3, r = p => p.w / p.h, n = ps.length;
  const cuts = {1: [[1]], 2: [[1, 1], [2]], 3: [[1, 2], [2, 1], [1, 1, 1], [3]], 4: [[2, 2], [1, 3], [3, 1], [1, 2, 1], [1, 1, 2], [2, 1, 1], [1, 1, 1, 1]]}[n]; let best;
  for (const c of cuts) { let i = 0; const rows = c.map(k => ps.slice(i, i += k)), hs = rows.map(q => (W - G * (q.length - 1)) / q.reduce((t, p) => t + r(p), 0)), hh = hs.reduce((x, y) => x + y, 0), f = Math.min(1, (H - G * (rows.length - 1)) / hh);
    const area = rows.reduce((t, q, j) => t + q.reduce((u, p) => u + (hs[j] * f) ** 2 * r(p), 0), 0), min = Math.min(...rows.flatMap((q, j) => q.map(p => (hs[j] * f) ** 2 * r(p)))), sc = area + min * 2; if (!best || sc > best.sc) best = {sc, rows, hs: hs.map(x => x * f)}; }
  const {rows, hs} = best, free = H - hs.reduce((x, y) => x + y, 0), gy = free / (rows.length + 1); let y = G + gy; const out = [];
  rows.forEach((q, j) => { const w = q.reduce((t, p) => t + hs[j] * r(p), 0), gx = Math.min(G * 1.6, (100 - G * 2 - w) / Math.max(1, q.length - 1)); let x = (100 - w - gx * (q.length - 1)) / 2; if (q.length === 1 && W - w > 12) x += ((seed + j) % 2 ? 1 : -1) * Math.min(10, (W - w) / 3);
    q.forEach((p, i) => { out.push({x, y, w: hs[j] * r(p), h: hs[j], t: (((seed * 7 + j * 5 + i * 3) % 5) - 2) * .55}); x += hs[j] * r(p) + gx; }); y += hs[j] + gy; });
  return out;
}
function album(id, at) {
  const i = S.ev.findIndex(e => e.id === id), e = S.ev[i]; if (!e) return location.hash = '#/';
  const m = /^p(\d+)$/.exec(at || ''); if (at && !m) return single(e, at);
  const P = S.ev[i - 1], N = S.ev[i + 1], pages = Math.ceil(e.photos.length / PER), two = wide(), step = two ? 2 : 1, R = two ? .86 : .74;
  let k = Math.min(Math.max(0, (m ? +m[1] : 1) - 1), Math.max(0, pages - 1)); if (two) k -= k % 2;
  const tags = {}, tag = by => { for (const x in tags) { const n = (by[x] || []).length; tags[x].hidden = !n; tags[x].textContent = n ? `留言 ${n}` : ''; } };
  const leaf = n => { const ps = e.photos.slice(n * PER, n * PER + PER), pos = ps.length ? lay(ps, R, n + i) : [];
    return h('div', {class: 'leaf'}, ps.map((p, j) => { const o = pos[j], im = h('img', {alt: `${e.title} 第 ${n * PER + j + 1} 張`, draggable: 'false'}); small(p).then(u => im.src = u, er => { im.alt = why(er); if (er.code === 'missing' && S.master) toast('這一站有照片還沒傳上來。請到路線圖最下面的「老師專用」，先傳「相簿上傳檔」的 16 個檔案，再傳補充檔。'); });
      return h('a', {class: 'snap', draggable: 'false', href: `#/e/${id}/${p.id}`, style: `left:${o.x}%;top:${o.y * R}%;width:${o.w}%;height:${o.h * R}%;transform:rotate(${o.t}deg)`}, im, tags[p.id] = h('span', {class: 'tag', hidden: true})); }),
      ps.length ? h('span', {class: 'pn'}, n + 1) : h('p', {class: 'end'}, N ? h('a', {href: '#/e/' + N.id}, '下一站：' + N.title) : '下一站，高三')); };
  const bookEl = h('div', {class: 'album' + (two ? ' two' : ''), style: `--r:${R}`}), info = h('span', {role: 'status'}), rng = h('input', {type: 'range', min: 0, max: Math.max(0, Math.ceil(pages / step) - 1), 'aria-label': '翻到哪一頁', oninput: () => show(rng.value * step)});
  const pv = h('button', {onclick: () => turn(-1)}, '上一頁'), nx = h('button', {onclick: () => turn(1)}, '下一頁');
  const spread = n => { const s = h('div', {class: 'sp'}, leaf(n), two && leaf(n + 1)); return s; };
  const mark = () => { info.textContent = two && k + 1 < pages ? `第 ${k + 1}、${k + 2} 頁，共 ${pages} 頁` : `第 ${k + 1} 頁，共 ${pages} 頁`; rng.value = Math.floor(k / step); pv.disabled = k <= 0; nx.disabled = k + step >= pages; history.replaceState(null, '', `#/e/${id}/p${k + 1}`); tag(nums[id] || {}); e.photos.slice((k + step) * PER, (k + step * 2) * PER).forEach(p => small(p).catch(() => {})); };
  const show = n => { k = Math.min(Math.max(0, n), Math.max(0, pages - 1)); bookEl.replaceChildren(spread(k)); mark(); };
  let busy = false;
  const turn = d => { const n = k + d * step; if (busy || n < 0 || n >= pages) return; const old = bookEl.firstChild, nw = spread(n), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    k = n; if (calm || !old) { bookEl.replaceChildren(nw); return mark(); } busy = true; old.classList.add('old'); bookEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    const page = h('div', {class: 'flip ' + (d > 0 ? 'fwd' : 'back')}), front = old.children[two && d > 0 ? 1 : 0].cloneNode(true), back = two ? nw.children[d > 0 ? 0 : 1].cloneNode(true) : h('div', {class: 'leaf'}); front.classList.add('f'); back.classList.add('b');
    // 小圖可能還沒到，翻頁用的複本跟著補上
    if (two) nw.children[d > 0 ? 0 : 1].querySelectorAll('img').forEach((im, j) => im.addEventListener('load', () => back.querySelectorAll('img')[j].src = im.src));
    page.append(front, back); bookEl.replaceChildren(nw, old, page); if (two) old.children[d > 0 ? 1 : 0].style.visibility = 'hidden'; else old.style.visibility = 'hidden';
    const done = () => { if (!busy) return; busy = false; bookEl.replaceChildren(nw); }; page.addEventListener('animationend', done); setTimeout(done, 900); mark(); };
  let sx = null; bookEl.addEventListener('pointerdown', v => sx = [v.clientX, v.clientY, 0]); bookEl.addEventListener('pointercancel', () => sx = null);
  bookEl.addEventListener('pointerup', v => { if (!sx) return; const dx = v.clientX - sx[0], dy = v.clientY - sx[1]; sx = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { bookEl.dataset.sw = 1; setTimeout(() => delete bookEl.dataset.sw, 60); turn(dx < 0 ? 1 : -1); } });
  bookEl.addEventListener('click', v => bookEl.dataset.sw && v.preventDefault(), true);
  const key = v => { if (/INPUT|TEXTAREA/.test(v.target.tagName)) return; if (v.key === 'ArrowRight') turn(1); if (v.key === 'ArrowLeft') turn(-1); };
  const size = () => { if (wide() !== two) route(); };
  addEventListener('keydown', key); addEventListener('resize', size);
  const link = (x, t) => x ? h('a', {href: '#/e/' + x.id}, t) : h('span', {}, '');
  app.replaceChildren(h('p', {class: 'crumb'}, h('a', {href: '#/'}, '← 回' + {train: '路線圖', street: '街口', book: '目錄'}[theme()])),
    h('section', {class: 'head'}, h('div', {}, theme() !== 'train' && h('h1', {}, e.title), h('div', {class: 'd'}, `${e.date}　${e.photos.length} 張`), storyBox(e)),
      theme() === 'train' && h('div', {class: 'sign'}, h('b', {}, e.title), h('div', {}, link(P, '← ' + (P || {}).title), link(N, (N || {}).title + ' →')))),
    bookEl, h('div', {class: 'bar'}, pv, h('div', {}, rng, info), nx));
  show(k); scrollTo(0, 0);
  const un = watch(id, tag);
  stop = () => { un(); removeEventListener('keydown', key); removeEventListener('resize', size); };
}
// 老師可以直接改這一站的文字。另外存一份，重新上傳照片也不會蓋掉
function storyBox(e) {
  const box = h('div', {}), view = () => box.replaceChildren(h('p', {class: 'txt'}, e.story), S.master ? h('button', {class: 'lite', onclick: edit}, '改這段文字') : '');
  const edit = () => { const ta = h('textarea', {maxlength: 400, rows: 5, 'aria-label': '這一站的文字', style: 'width:100%;font:inherit'}); ta.value = e.story;
    const ok = h('button', {class: 'lite', onclick: async () => { const t = ta.value.trim(); if (!t) return; ok.disabled = true; try { await db.collection('albumcfg').doc('main').set({stories: {[e.id]: t}}, {merge: true}); e.story = t; view(); toast('文字改好了，同學重新整理就看得到。'); } catch (er) { ok.disabled = false; toast('沒有改成功。' + why(er)); } }}, '儲存');
    box.replaceChildren(ta, ok, ' ', h('button', {class: 'lite', onclick: view}, '取消')); ta.focus(); };
  view(); return box;
}
// ── 單張照片：旁邊就是留言 ──
function single(e, pid) {
  const k = e.photos.findIndex(p => p.id === pid), p = e.photos[k]; if (!p) { toast('這張照片已經拿掉了。'); return location.hash = '#/e/' + e.id; }
  const go = n => e.photos[n] && location.replace(`#/e/${e.id}/${e.photos[n].id}`), dlg = h('dialog', {onclick: v => v.target.tagName !== 'IMG' && dlg.close()});
  const im = h('img', {width: p.w, height: p.h, alt: `${e.title} 第 ${k + 1} 張`}), c = comments(e, p); let big = false;
  small(p).then(u => { if (!big) im.src = u; }, () => {}); photo(p.id).then(u => { big = true; im.src = u; }, er => { if (!im.src) im.alt = '照片讀不到：' + why(er); });
  const arrow = (d, t) => h('button', {class: 'ar ' + (d < 0 ? 'l' : 'r'), 'aria-label': t, disabled: !e.photos[k + d], onclick: () => go(k + d)}, d < 0 ? '‹' : '›');
  app.replaceChildren(h('p', {class: 'crumb'}, h('a', {href: `#/e/${e.id}/p${Math.floor(k / PER) + 1}`}, '← 回相簿第 ' + (Math.floor(k / PER) + 1) + ' 頁'), h('span', {}, `${e.title}　${k + 1} / ${e.photos.length}`)),
    h('article', {class: 'ph'}, h('div', {class: 'im'}, h('button', {class: 'zoom', 'aria-label': '放大照片', onclick: () => { if (!im.src || im.dataset.sw) return; dlg.replaceChildren(h('img', {src: im.src, alt: im.alt}), h('button', {}, '關閉')); dlg.showModal(); }}, im), arrow(-1, '上一張'), arrow(1, '下一張')), c.el), dlg);
  let sx = null; im.addEventListener('touchstart', v => sx = v.touches.length === 1 ? [v.touches[0].clientX, v.touches[0].clientY] : null, {passive: true});
  im.addEventListener('touchend', v => { if (!sx) return; const t = v.changedTouches[0], dx = t.clientX - sx[0]; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - sx[1]) * 1.5) { im.dataset.sw = 1; go(k + (dx < 0 ? 1 : -1)); } sx = null; });
  const key = v => { if (/INPUT|TEXTAREA/.test(v.target.tagName) || dlg.open) return; if (v.key === 'ArrowRight') go(k + 1); if (v.key === 'ArrowLeft') go(k - 1); };
  addEventListener('keydown', key); scrollTo(0, 0); if (nums[e.id]) c.draw(nums[e.id][p.id] || []);
  const un = watch(e.id, by => c.draw(by[p.id] || [])), pre = setTimeout(() => [k + 1, k - 1].forEach(n => e.photos[n] && photo(e.photos[n].id).catch(() => {})), 600);
  stop = () => { un(); clearTimeout(pre); removeEventListener('keydown', key); };
}
function comments(e, p) {
  let to = null; const list = h('ul'), n = h('small', {}), tl = h('div', {class: 'to', hidden: true});
  const ta = h('textarea', {maxlength: 300, 'aria-label': '留言', placeholder: '寫下你記得的事…'}), bt = h('button', {}, '送出');
  const reply = x => { to = x; tl.hidden = !x; tl.replaceChildren(...(x ? [`回覆 ${x.name}`, h('button', {class: 'lite', type: 'button', onclick: () => reply(null)}, '取消')] : [])); if (x) ta.focus(); };
  const form = h('form', {onsubmit: async v => { v.preventDefault(); const text = ta.value.trim(); if (!text || bt.disabled) return; bt.disabled = true;
    try { await db.collection('albumposts').add({ev: e.id, ph: p.id, to: to ? to.id : '', text, name: S.name, no: S.no, uid: S.uid, at: firebase.firestore.FieldValue.serverTimestamp()}); ta.value = ''; reply(null); } catch (er) { toast('留言沒有送出。' + why(er)); } bt.disabled = false; }}, ta, bt);
  const item = (x, top) => { let sure = 0; const li = h('li', {}, h('span', {class: 'who'}, x.name), h('time', {}, when(x.at && ms(x))), h('div', {class: 'tx'}, x.text),
    h('button', {class: 'lite', onclick: () => reply(top)}, '回覆'),
    (S.master || x.uid === S.uid) && h('button', {class: 'lite', onclick: async v => { if (!sure++) { v.target.textContent = '再按一次就刪除'; setTimeout(() => { sure = 0; v.target.textContent = '刪除'; }, 3000); return; } try { await db.collection('albumposts').doc(x.id).delete(); } catch (er) { toast('沒有刪掉。' + why(er)); } }}, '刪除')); return li; };
  const flag = h('button', {class: 'lite', onclick: async () => { if (flag.dataset.s) { try { await db.collection('albumflags').doc(p.id + '_' + S.uid).set({ph: p.id, ev: e.id, name: S.name, uid: S.uid, at: firebase.firestore.FieldValue.serverTimestamp()}); toast('已告訴老師。'); flag.remove(); } catch (er) { toast(why(er)); } } else { flag.dataset.s = 1; flag.textContent = '確定請老師拿掉這張？再按一次'; } }}, '請老師拿掉這張');
  const el = h('section', {class: 'cm'}, h('h2', {}, h('span', {}, '留言 ', n), S.master ? h('button', {class: 'lite', onclick: async v => { const t = v.target; if (!t.dataset.s) { t.dataset.s = 1; t.textContent = '確定拿掉？再按一次'; return; } try { await remove(p); toast('已拿掉。'); location.hash = '#/e/' + e.id; } catch (er) { toast(why(er)); } }}, '拿掉這張') : flag), list, tl, form);
  const draw = ps => { n.textContent = ps.length || ''; const ids = new Set(ps.map(x => x.id)), tops = ps.filter(x => !x.to || !ids.has(x.to));
    list.replaceChildren(...(tops.length ? tops.map(x => { const li = item(x, x), rs = ps.filter(r => r.to === x.id); if (rs.length) li.append(h('ul', {}, rs.map(r => item(r, x)))); return li; }) : [h('li', {class: 'none'}, '還沒有留言，你先開口吧。')])); };
  draw([]); return {el, draw};
}

// ── 老師專用：放入相簿資料、拿掉照片 ──
async function remove(p, ref) {   // 大圖、小圖都刪掉，並記在 gone，之後重新上傳也不會再出現
  const w = db.batch(), F = firebase.firestore.FieldValue; w.update(db.collection('albumcfg').doc('main'), {gone: F.arrayUnion(p.id)}); w.delete(db.collection('albumphotos').doc(p.id));
  if (p.b) w.update(db.collection('albumthumbs').doc(p.b), {['im.' + p.id]: F.delete()}); const e = S.ev.find(x => x.photos.includes(p)); if (e && e.pile && e.pile.includes(p.id)) w.update(db.collection('albumthumbs').doc(e.id + '-pile'), {['im.' + p.id]: F.delete()}); if (e && e.cover === p.id) w.delete(db.collection('albumthumbs').doc(e.id)); if (ref) w.delete(ref); await w.commit();
  S.gone.push(p.id); if (e) e.photos = e.photos.filter(x => x !== p); const c = await keep(); if (c) { c.delete('/shiban-album/_/' + p.id); c.delete('/shiban-album/_/s-' + p.id); }
}
function admin() {
  const m = h('p', {role: 'status'}), fl = h('div', {}), inp = h('input', {type: 'file', accept: '.album', multiple: true, id: 'pack', onchange: () => inp.files.length && up([...inp.files], m)});
  db.collection('albumflags').get().then(q => q.empty || fl.replaceChildren(h('b', {}, '同學請您拿掉的照片'), h('ul', {}, q.docs.map(d => { const x = d.data(), e = S.ev.find(v => v.id === x.ev) || {photos: []}, k = e.photos.findIndex(v => v.id === x.ph); if (k < 0) return null;
    const li = h('li', {}, h('a', {href: `#/e/${x.ev}/${x.ph}`}, `${e.title} 第 ${k + 1} 張（${x.name}）　`), h('button', {onclick: async () => { try { await remove(e.photos.find(v => v.id === x.ph), d.ref); li.remove(); toast('已拿掉。'); } catch (er) { toast(why(er)); } }}, '拿掉這張')); return li; })))).catch(() => {});
  return h('section', {class: 'adm'}, h('h2', {}, '老師專用'), S.ev.length > 0 && h('div', {class: 'th', role: 'group', 'aria-label': '版面主題'}, Object.keys(TH).map(k => h('button', {'aria-pressed': String(k === theme()), onclick: async () => { try { await db.collection('albumcfg').doc('main').update({theme: k}); root.dataset.theme = k; brand(); route(); toast('全班看到的版面都換成「' + TH[k] + '」了。'); } catch (er) { toast(why(er)); } }}, TH[k]))), h('p', {}, h('label', {for: 'pack'}, '放入照片：把「相簿上傳檔」資料夾裡的檔案全部選起來，一次放入。留言不會受影響，中斷了再選一次會接著放。')), inp, m, fl);
}
// 上傳檔格式：4 位元組長度 + 目錄 JSON + 一張張 JPEG。只讀需要的一段，不會把整包塞進記憶體
async function up(files, m) {
  let lock = null; try { navigator.wakeLock.request('screen').then(x => lock = x, () => {}); } catch {}
  m.textContent = '正在讀檔案…';
  const leave = v => v.preventDefault(); addEventListener('beforeunload', leave);
  try {
    const heads = await Promise.all(files.map(async f => { const n = new DataView(await f.slice(0, 4).arrayBuffer()).getUint32(0); if (n > 4e6) throw new SyntaxError('x'); return {f, base: 4 + n, ...JSON.parse(await f.slice(4, 4 + n).text())}; }));
    const ver = heads[0].ver, of = heads[0].of; if (heads.some(x => x.ver !== ver)) throw new SyntaxError('x');
    const KEY = 'up-' + ver; if (JSON.parse(localStorage[KEY + '-p'] || '[]').length >= of) { delete localStorage[KEY]; delete localStorage[KEY + '-p']; }
    const done = new Set(JSON.parse(localStorage[KEY] || '[]')), gone = new Set(S.gone), jobs = [];
    for (const x of heads) for (const d of x.docs) if (!done.has(d.id)) jobs.push([x, d]);
    const total = heads.reduce((t, x) => t + x.docs.length, 0); let n = total - jobs.length, bad = null; const t0 = Date.now(), n0 = n;
    const blob = async (x, [o, l]) => firebase.firestore.Blob.fromUint8Array(new Uint8Array(await x.f.slice(x.base + o, x.base + o + l).arrayBuffer()));
    const work = async () => { for (let j; !bad && (j = jobs.shift());) { const [x, d] = j; try {
      if (d.ph) { if (!gone.has(d.ph)) await db.collection('albumphotos').doc(d.ph).set({ev: d.ev, img: await blob(x, d.at)}); }
      else if (d.im) { const im = {}; for (const i in d.im) if (!gone.has(i)) im[i] = await blob(x, d.im[i]); await db.collection('albumthumbs').doc(d.id).set({im}); }
      else await db.collection('albumthumbs').doc(d.id).set({img: await blob(x, d.at)});
      done.add(d.id); n++; if (n % 10 === 0 || !jobs.length) localStorage[KEY] = JSON.stringify([...done]);
      const left = Math.ceil((Date.now() - t0) / (n - n0) * (total - n) / 6e4); m.textContent = `已放入 ${n} / ${total}，大約還要 ${left} 分鐘。請不要關掉這一頁。`; } catch (er) { bad = er; } } };
    await Promise.all([1, 2, 3, 4, 5, 6].map(work)); localStorage[KEY] = JSON.stringify([...done]); if (bad) throw bad;
    const parts = new Set(JSON.parse(localStorage[KEY + '-p'] || '[]')); heads.forEach(x => parts.add(x.part)); localStorage[KEY + '-p'] = JSON.stringify([...parts]);
    const miss = Array.from({length: of}, (_, i) => i + 1).filter(i => !parts.has(i)); if (miss.length) { m.textContent = `這幾個放好了，還差第 ${miss.join('、')} 個檔案。`; return; }
    // 補充檔只帶一部分照片：先確認其他照片已經在上面，才換成新的目錄
    const mine = new Set(heads.flatMap(x => x.docs.map(d => d.id))), need = heads[0].events.flatMap(e => { const l = [...new Set(e.photos.map(p => p.b))].filter(b => !mine.has(b)); return l.length > 1 ? [l[0], l[l.length - 1]] : l; });
    if (need.length) { m.textContent = '正在核對其他照片…'; const q = await Promise.all(need.map(b => db.collection('albumthumbs').doc(b).get())); if (q.some(d => !d.exists)) { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-p'); m.textContent = '這是補充檔，要先把「相簿上傳檔」的 16 個檔案傳完。傳完後，再選一次這個補充檔。'; return; } }
    await db.collection('albumcfg').doc('main').set({json: JSON.stringify({events: heads[0].events}), ver, theme: S.ev.length ? theme() : heads[0].theme}, {merge: true});
    removeEventListener('beforeunload', leave); m.textContent = '全部放好了，重新整理就看得到。'; setTimeout(() => location.reload(), 1500);
  } catch (e) { m.textContent = '沒有放完，把同樣的檔案再選一次就會接著放。' + (e instanceof SyntaxError || e instanceof RangeError ? '選到的檔案不對，請選「相簿上傳檔」資料夾裡的檔案。' : why(e)); }
  finally { removeEventListener('beforeunload', leave); if (lock) lock.release(); }
}

function route() { if (!S) return; if (stop) stop(); stop = null; const [, k, id, ph] = location.hash.split('/'); k === 'e' ? album(id, ph) : (home(), scrollTo(0, 0)); }
addEventListener('hashchange', route);
brand(); gate();
ready.then(() => auth.onAuthStateChanged(u => u ? enter(u) : S || gate())).catch(() => gate('連不到登入服務，請檢查網路後重新整理。'));
})();
