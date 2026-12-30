'use strict';
(() => {
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), root = document.documentElement;
const TH = {train: '石斑回憶列車', street: '石斑老街', book: '石斑畢業紀念冊'};
const theme = () => root.dataset.theme;
// 一律用 textContent 放文字，留言不會被當成程式
const h = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const k in at) k.startsWith('on') ? e.addEventListener(k.slice(2), at[k]) : at[k] !== false && at[k] != null && e.setAttribute(k, at[k] === true ? '' : at[k]); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const toast = t => { $('#toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 4500); };
const why = e => e.code === 'permission-denied' ? '沒有權限，請重新登入再試。' : e.code === 'resource-exhausted' ? '今天的流量用完了，請明天再來。' : '連線有問題，請再試一次。';
const when = t => t ? new Date(t).toLocaleString('zh-TW', {timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}) : '剛剛';
let S = null, stop = null;                       // S＝登入後的狀態

// ── 資料來源：Firestore，規則只讓石斑名冊上的人讀 ──
const CFG = {apiKey: 'AIzaSyCPG4lSuB_d-6o5E3ae3kTH2lcArOrf33w', authDomain: 'ckboy7788-38ec2.firebaseapp.com', projectId: 'ckboy7788-38ec2', appId: '1:68566039822:web:ffb6a2ae6e3404b9916b5f'};
const FB = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const load = u => new Promise((ok, no) => document.head.append(h('script', {src: u, onload: ok, onerror: () => no(new Error('load'))})));
let auth, db, cache = new Map(), thumbs = {};
const ready = (async () => { await load(FB + 'app-compat.js'); await Promise.all([load(FB + 'auth-compat.js'), load(FB + 'firestore-compat.js')]); firebase.initializeApp(CFG); auth = firebase.auth(); db = firebase.firestore(); })();
const url = b => URL.createObjectURL(new Blob([b.toUint8Array()], {type: 'image/jpeg'}));
const photo = id => { if (!cache.has(id)) cache.set(id, db.collection('albumphotos').doc(id).get().then(d => { if (!d.exists) throw new Error('none'); return url(d.data().img); }).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
const thumb = async ev => { if (!thumbs[ev]) thumbs[ev] = db.collection('albumthumbs').doc(ev).get().then(d => d.exists ? url(d.data().img) : '').catch(() => ''); return thumbs[ev]; };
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
    S = {uid: u.uid, no, master, name: u.displayName || '石斑同學', ev: c.exists ? JSON.parse(c.data().json).events : []};
    if (c.exists && TH[c.data().theme]) root.dataset.theme = c.data().theme;
    brand(); $('#nav').replaceChildren(h('span', {class: 'nm'}, S.name), h('button', {class: 'lite', onclick: () => auth.signOut().then(() => location.reload())}, '登出'));
    route();
  } catch (e) { gate(e.code === 'permission-denied' ? '這個帳號不能進入石斑回憶集。' : why(e)); }
}
const brand = () => { $('#ttl').textContent = TH[theme()]; document.title = 'CK師｜' + TH[theme()]; };

// ── 首頁 ──
const bg = (el, ev) => { thumb(ev).then(u => u && (el.style.backgroundImage = `url(${u})`)); return el; };
const TRAIN = `<svg viewBox="0 0 760 112" aria-hidden="true">${[0, 1, 2].map(i => `<g transform="translate(${i * 246})"><rect width="238" height="82" y="12" rx="9" fill="#2d6da8"/><rect width="238" height="7" y="72" fill="#f0e6cf"/><path d="M6 12h226l-12-9H18z" fill="#8b9aa5"/>${[0, 1, 2, 3].map(k => `<rect x="${38 + k * 42}" y="27" width="34" height="30" rx="7" fill="#fdf3cf" stroke="#e8e2d0" stroke-width="3"/>`).join('')}<rect x="10" y="26" width="20" height="60" rx="3" fill="#1d4f86"/><rect x="209" y="26" width="20" height="60" rx="3" fill="#1d4f86"/><g fill="#333"><circle cx="46" cy="98" r="12"/><circle cx="78" cy="98" r="12"/><circle cx="164" cy="98" r="12"/><circle cx="196" cy="98" r="12"/></g></g>`).join('')}</svg>`;
const COL = ['#a8322a', '#1f5f5b', '#2f4f7f', '#8a5a12', '#6a3560'];
const SEC = d => d < '2025.08.3' ? '高一上車' : d < '2026.02' ? '高一上學期' : d < '2026.08' ? '高一下學期與暑假' : '高二上學期';
function home() {
  const E = S.ev, news = h('section', {class: 'new'}, h('h2', {}, '最新留言'), h('p', {class: 'none'}, '還沒有留言。挑一張照片，寫下第一句吧。'));
  let body;
  if (theme() === 'train') {
    const sc = h('div', {class: 'scene'}, [[-6, 380, 130], [22, 520, 170], [58, 460, 140], [82, 420, 190]].map(([x, w, t]) => h('i', {class: 'hill', style: `left:${x}%;width:${w}px;height:${t * 1.5}px;top:${230 - t}px`}))); sc.insertAdjacentHTML('beforeend', TRAIN); sc.append(h('i', {class: 'hill', style: 'inset:auto 0 0;height:12px;border-radius:0;background:#6f9560'}));
    const map = []; let last, grp;
    E.forEach((e, i) => { const s = e.date[0] === '2' ? SEC(e.date) : '每一站都會停'; if (s !== last) { map.push(h('div', {class: 'sec'}, h('b', {}, last = s))); map.push(grp = h('div')); }
      grp.append(h('a', {class: 'st', href: '#/e/' + e.id}, h('span', {class: 'dot'}), h('span', {class: 'plate'}, h('b', {}, e.title), h('span', {}, e.date), h('i', {}, h('span', {}, i ? '← ' + E[i - 1].title : '起站'), h('span', {}, E[i + 1] ? E[i + 1].title + ' →' : '高三 →'))), bg(h('span', {class: 'win'}), e.id))); });
    body = [sc, h('div', {class: 'ticket'}, h('div', {class: 'rt'}, '高一10', h('i', {}, '→'), '高二10'), h('small', {}, `${E.length} 站　憑學校帳號搭乘　沿途可以下車留言`)), news, h('div', {class: 'map'}, map), h('div', {class: 'ticket'}, h('div', {class: 'rt'}, '下一站，高三'), h('small', {}, '軌道還在鋪，新的回憶會加掛在這裡'))];
  } else if (theme() === 'street') body = [h('div', {class: 'lan'}, [...'石斑老街歡迎光臨'].map(c => h('i', {}, c))), news, h('div', {class: 'shops'}, E.map((e, i) => h('a', {class: 'shop', href: '#/e/' + e.id, style: '--c:' + COL[i % 5]}, h('b', {}, e.title), h('div', {class: 'aw'}), bg(h('div', {class: 'pic'}, h('span', {}, e.date)), e.id))))];
  else { const sp = []; for (let i = 0; i < E.length; i += 2) sp.push(h('div', {class: 'spread'}, E.slice(i, i + 2).map(e => h('a', {class: 'pg', href: '#/e/' + e.id}, h('div', {class: 'pol'}, bg(h('div'), e.id)), h('b', {}, e.title), h('span', {}, e.date)))));
    body = [h('section', {class: 'cover'}, h('div', {}, h('h1', {}, '石斑'), h('p', {}, '高一10　高二10　2025－2026'))), news, ...sp]; }
  app.replaceChildren(...body, S.master ? admin() : '');
  const un = db.collection('albumposts').orderBy('at', 'desc').limit(8).onSnapshot(q => { if (q.empty) return;
    const l = h('ul', {}, q.docs.map(post).map(p => h('li', {}, h('a', {href: `#/e/${p.ev}/${p.ph}`}, h('b', {}, p.name), h('span', {}, p.text), h('em', {}, (E.find(e => e.id === p.ev) || {}).title || ''))))); (news.children[1] || news).replaceWith(l); }, () => {});
  stop = un;
}

// ── 活動頁：每張照片旁邊就是留言 ──
function album(id, focus) {
  const i = S.ev.findIndex(e => e.id === id), e = S.ev[i]; if (!e) return location.hash = '#/';
  const P = S.ev[i - 1], N = S.ev[i + 1], link = (x, t) => x ? h('a', {href: '#/e/' + x.id}, t) : h('span', {}, '');
  const box = {}, dlg = h('dialog', {onclick: ev => ev.target.tagName !== 'IMG' && dlg.close()});
  const io = new IntersectionObserver(q => q.forEach(x => { if (!x.isIntersecting) return; io.unobserve(x.target); const im = x.target; photo(im.dataset.id).then(u => im.src = u, er => im.alt = '照片讀不到：' + why(er)); }), {rootMargin: '500px'});
  const gal = h('div', {class: 'gal'}, e.photos.map((p, k) => {
    const im = h('img', {'data-id': p.id, width: p.w, height: p.h, alt: `${e.title} 第 ${k + 1} 張`}), c = comments(e, p); box[p.id] = c; io.observe(im);
    return h('article', {class: 'ph', id: 'p-' + p.id}, h('div', {class: 'im'}, h('button', {'aria-label': '放大照片', onclick: () => { if (!im.src) return; dlg.replaceChildren(h('img', {src: im.src, alt: im.alt}), h('button', {}, '關閉')); dlg.showModal(); }}, im)), c.el); }));
  app.replaceChildren(h('p', {class: 'crumb'}, h('a', {href: '#/'}, '← 回' + {train: '路線圖', street: '街口', book: '目錄'}[theme()])),
    h('section', {class: 'head'}, h('div', {}, theme() !== 'train' && h('h1', {}, e.title), h('div', {class: 'd'}, e.date), h('p', {class: 'txt'}, e.story)),
      theme() === 'train' && h('div', {class: 'sign'}, h('b', {}, e.title), h('div', {}, link(P, '← ' + (P || {}).title), link(N, (N || {}).title + ' →')))), gal, dlg,
    h('p', {class: 'crumb', style: 'margin-top:26px'}, link(P, '← ' + (P || {}).title), link(N, (N || {}).title + ' →')));
  const un = db.collection('albumposts').where('ev', '==', id).onSnapshot(q => { const by = {}; q.docs.map(post).sort((a, b) => ms(a) - ms(b)).forEach(p => (by[p.ph] = by[p.ph] || []).push(p)); for (const k in box) box[k].draw(by[k] || []); }, er => toast('留言讀不到。' + why(er)));
  stop = () => { un(); io.disconnect(); };
  const f = focus && document.getElementById('p-' + focus); f ? f.scrollIntoView() : scrollTo(0, 0);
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
  const el = h('section', {class: 'cm'}, h('h2', {}, h('span', {}, '留言 ', n), !S.master && flag), list, tl, form);
  const draw = ps => { n.textContent = ps.length || ''; const ids = new Set(ps.map(x => x.id)), tops = ps.filter(x => !x.to || !ids.has(x.to));
    list.replaceChildren(...(tops.length ? tops.map(x => { const li = item(x, x), rs = ps.filter(r => r.to === x.id); if (rs.length) li.append(h('ul', {}, rs.map(r => item(r, x)))); return li; }) : [h('li', {class: 'none'}, '還沒有留言，你先開口吧。')])); };
  draw([]); return {el, draw};
}

// ── 老師專用：放入相簿資料、看下架請求 ──
function admin() {
  const m = h('p', {role: 'status'}), fl = h('div', {}), inp = h('input', {type: 'file', accept: '.json', id: 'pack', onchange: () => up(inp.files[0], m)});
  db.collection('albumflags').get().then(q => q.empty || fl.replaceChildren(h('b', {}, '同學請您拿掉的照片'), h('ul', {}, q.docs.map(d => { const x = d.data(), e = S.ev.find(v => v.id === x.ev) || {photos: []}, k = e.photos.findIndex(v => v.id === x.ph);
    return h('li', {}, h('a', {href: `#/e/${x.ev}/${x.ph}`}, `${e.title || x.ev} 第 ${k + 1} 張（${x.name}）　`), k >= 0 && h('button', {onclick: async () => { try { e.photos.splice(k, 1); const w = db.batch(); w.update(db.collection('albumcfg').doc('main'), {json: JSON.stringify({events: S.ev})}); w.delete(db.collection('albumphotos').doc(x.ph)); w.delete(d.ref); if (k === 0) w.delete(db.collection('albumthumbs').doc(x.ev)); await w.commit(); toast('已拿掉。'); route(); } catch (er) { toast(why(er)); } }}, '拿掉這張')); })))).catch(() => {});
  return h('section', {class: 'adm'}, h('h2', {}, '老師專用'), S.ev.length > 0 && h('div', {class: 'th', role: 'group', 'aria-label': '版面主題'}, Object.keys(TH).map(k => h('button', {'aria-pressed': String(k === theme()), onclick: async () => { try { await db.collection('albumcfg').doc('main').update({theme: k}); root.dataset.theme = k; brand(); route(); toast('全班看到的版面都換成「' + TH[k] + '」了。'); } catch (er) { toast(why(er)); } }}, TH[k]))), h('p', {}, h('label', {for: 'pack'}, '放入或更新照片：選「石斑回憶集_相簿資料.json」。留言不會受影響。')), inp, m, fl);
}
async function up(f, m) {
  try {
    const d = JSON.parse(await f.text()), un = s => firebase.firestore.Blob.fromBase64String(s), ids = Object.keys(d.photos); let n = 0;
    for (const id of ids) { const p = d.photos[id]; await db.collection('albumphotos').doc(id).set({ev: p.ev, img: un(p.img)}); m.textContent = `已放入 ${++n} / ${ids.length} 張，請不要關掉這一頁`; }
    for (const ev in d.thumbs) await db.collection('albumthumbs').doc(ev).set({img: un(d.thumbs[ev])});
    await db.collection('albumcfg').doc('main').set({json: JSON.stringify({events: d.events}), theme: S.ev.length ? theme() : d.theme});
    m.textContent = '完成，重新整理就看得到。'; setTimeout(() => location.reload(), 1200);
  } catch (e) { m.textContent = '沒有放完，再選一次同一個檔案就會接著放。' + (e instanceof SyntaxError ? '這個檔案的格式不對。' : why(e)); }
}

function route() { if (!S) return; if (stop) stop(); stop = null; const [, k, id, ph] = location.hash.split('/'); k === 'e' ? album(id, ph) : (home(), scrollTo(0, 0)); }
addEventListener('hashchange', route);
brand(); gate();
ready.then(() => auth.onAuthStateChanged(u => u ? enter(u) : S || gate())).catch(() => gate('連不到登入服務，請檢查網路後重新整理。'));
})();
