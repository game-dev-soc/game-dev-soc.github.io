import { call, callWithRetry, ApiError } from './api.js';

const CFG = window.JAM_CONFIG || {};
const EV = CFG.EVENT || {};
const app = document.getElementById('app');
const KEY_STORE = 'gj_team_key';

// ------------------------------------------------------------ helpers
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => { try { const x = new URL(u); return ['https:', 'http:'].includes(x.protocol) ? x.href : ''; } catch { return ''; } };
const attrUrl = (u) => esc(safeUrl(u));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
// Bungee is a caps-only display font, so display text is upper-cased.
const disp = (text, cls = '') => { const t = esc(String(text ?? '').toUpperCase()); return `<span class="display ${cls}" data-text="${t}">${t}</span>`; };
const fmtMB = (b) => (b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(b < 10485760 ? 2 : 1) + ' MB');
const PLATFORM_LABEL = { itch: 'itch.io', scratch: 'Scratch', roblox: 'Roblox', web: 'Web', upload: 'Play here', download: 'Download' };

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 3800);
}
function loading(text = 'Loading…') { app.innerHTML = `<div class="loading"><div class="loader"></div>${esc(text)}</div>`; }
function errorBox(e) { return `<div class="msg err">${esc(e && e.message ? e.message : e)}</div>`; }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied!'); } catch { prompt('Copy this:', text); }
}

// ------------------------------------------------------------ art
const crownSVG = (cls = '') => `<svg class="${cls}" viewBox="0 0 64 44" aria-hidden="true"><path d="M4 40 L8 10 L22 24 L32 4 L42 24 L56 10 L60 40 Z" fill="url(#gold)" stroke="#2b0650" stroke-width="3" stroke-linejoin="round"/><rect x="4" y="36" width="56" height="6" rx="2" fill="#ff9f1c" stroke="#2b0650" stroke-width="2.5"/><circle cx="8" cy="10" r="4" fill="#ff2bd6" stroke="#2b0650" stroke-width="2"/><circle cx="32" cy="5" r="4.5" fill="#2ee6ff" stroke="#2b0650" stroke-width="2"/><circle cx="56" cy="10" r="4" fill="#ff2bd6" stroke="#2b0650" stroke-width="2"/></svg>`;

function laurelSVG(flip = false) {
  const P0 = [46, 108], P1 = [6, 80], P2 = [8, 34], P3 = [30, 4];
  const bz = (t, i) => (1 - t) ** 3 * P0[i] + 3 * (1 - t) ** 2 * t * P1[i] + 3 * (1 - t) * t ** 2 * P2[i] + t ** 3 * P3[i];
  let leaves = '';
  for (let k = 0; k < 7; k++) {
    const t = .1 + k * .125;
    const x = bz(t, 0), y = bz(t, 1);
    const dx = bz(t + .01, 0) - x, dy = bz(t + .01, 1) - y;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    leaves += `<ellipse cx="${(x - 9).toFixed(1)}" cy="${y.toFixed(1)}" rx="11" ry="4.6" transform="rotate(${(ang - 40).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    leaves += `<ellipse cx="${(x + 9).toFixed(1)}" cy="${y.toFixed(1)}" rx="10" ry="4.2" transform="rotate(${(ang + 40).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return `<svg class="laurel${flip ? ' flip' : ''}" viewBox="-6 0 66 112" aria-hidden="true"><path d="M46 108 C6 80 8 34 30 4" fill="none" stroke="#2b0650" stroke-width="5"/><path d="M46 108 C6 80 8 34 30 4" fill="none" stroke="#ffd23f" stroke-width="2.5"/><g fill="url(#gold)" stroke="#2b0650" stroke-width="2">${leaves}</g></svg>`;
}
const hollySVG = `<svg class="holly" viewBox="0 0 70 50" aria-hidden="true"><g stroke="#0d3b12" stroke-width="2.5" stroke-linejoin="round"><path d="M34 26 L22 14 L18 20 L12 12 L8 20 L2 18 L6 26 L2 32 L10 32 L12 40 L20 34 Z" fill="#1f9d3a"/><path d="M36 26 L48 14 L52 20 L58 12 L62 20 L68 18 L64 26 L68 32 L60 32 L58 40 L50 34 Z" fill="#27b347"/></g><g stroke="#5a0010" stroke-width="2"><circle cx="30" cy="30" r="6" fill="#ff2d3f"/><circle cx="40" cy="30" r="6" fill="#ff2d3f"/><circle cx="35" cy="22" r="6" fill="#ff4a5a"/></g><circle cx="33" cy="20" r="1.8" fill="#fff"/></svg>`;
const hatSVG = `<svg class="hat" viewBox="0 0 100 90" aria-hidden="true"><path d="M14 66 C 22 30, 48 8, 78 18 C 90 22, 92 40, 84 52 C 80 40, 70 32, 62 34 C 70 44, 76 56, 80 66 Z" fill="#e5172f" stroke="#5a0010" stroke-width="3" stroke-linejoin="round"/><rect x="6" y="60" width="82" height="18" rx="9" fill="#fff" stroke="#c9c9d6" stroke-width="3"/><circle cx="86" cy="54" r="10" fill="#fff" stroke="#c9c9d6" stroke-width="3"/></svg>`;
const keySVG = (cls = '') => `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="20" cy="32" r="13" fill="none" stroke="#2b0650" stroke-width="11"/><path d="M31 32h26M50 32v10M42 32v8" stroke="#2b0650" stroke-width="11" stroke-linecap="round"/><circle cx="20" cy="32" r="13" fill="none" stroke="url(#gold)" stroke-width="6"/><path d="M31 32h26M50 32v10M42 32v8" stroke="url(#gold)" stroke-width="6" stroke-linecap="round"/></svg>`;
function coins(n = 3) {
  let s = '<div class="coins" aria-hidden="true">';
  for (let i = 0; i < n; i++) {
    const h = 3 + ((i * 7 + 3) % 4);
    s += '<div class="stack">';
    for (let j = 0; j < h; j++) s += `<div class="coin${j === h - 1 ? ' top' : ''}"></div>`;
    s += '</div>';
  }
  return s + '</div>';
}

// ------------------------------------------------------------ router
const routes = { '': home, register, submit, arcade, play, board, admin };
let countdownTimer, boardTimer;
function route() {
  clearInterval(countdownTimer); clearInterval(boardTimer);
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const fn = routes[name] || home;
  $$('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === (name || 'home') || (name === 'play' && a.dataset.nav === 'arcade')));
  window.scrollTo(0, 0);
  fn(...rest.map(decodeURIComponent));
  app.focus({ preventScroll: true });
}
addEventListener('hashchange', route);

// add the Board link to the top bar (kept here so index.html never needs editing)
if (!document.querySelector('.nav a[data-nav="board"]')) document.querySelector('.nav').insertAdjacentHTML('beforeend', '<a href="#/board" data-nav="board">Board</a>');

// footer
$('#footer-email').textContent = EV.email || '';
$('#footer-email').href = 'mailto:' + (EV.email || '');
$('#footer-meet').textContent = `Meetings: ${EV.meetings || ''} · ${EV.room || ''}`;

// The jam rules, shown on the home page and again on the sign-up form.
function rulesHTML() {
  const prompt = esc(EV.prompt || 'KEY');
  return `
        <ul class="rules">
          <li><span><b>Teams of ${esc(EV.maxTeam || 5)} max</b> — solo is fine too.</span></li>
          <li><span><b>Build a game</b> inspired by the prompt: <b>${prompt}</b>.</span></li>
          <li><span><b>Any engine can be used!</b> Roblox, Unity, Godot, Scratch, HTML/JS, GameMaker…</span></li>
          <li><span><b>Submit here</b> as a link (itch.io, Scratch, Roblox, website) or upload a web build / file.</span></li>
          <li><span>Web builds (HTML5 / WebGL), itch.io and Scratch games <b>play right in the browser</b>.</span></li>
          <li><span>Your project <b>must be inspired by the prompt "${prompt}"</b>. We encourage creative and unique approaches to this prompt — try to think of something fun and unique!</span></li>
        </ul>
        <div class="msg info mt">
          <b style="color:var(--gold1)">AI is allowed and welcomed</b>, but it <b><i>must be disclosed</i></b>.
          There will be prizes for <b>best use of AI</b> and for <b>best no-AI project</b>.
          Projects with significant AI usage that do not disclose it will be removed. <i>We can tell.</i>
        </div>`;
}

// ------------------------------------------------------------ HOME
function home() {
  const deadline = new Date(EV.deadline || '2027-01-11T23:59:00Z');
  app.innerHTML = `
  <section class="hero">
    <div class="society">${laurelSVG(false)}<h2 class="sr">${esc(EV.society)}</h2>${disp(EV.society || 'Game Development Society')}${laurelSVG(true)}</div>
    <div class="ribbon">GAME DEV • CODING • DESIGN • BUILD • PLAY</div>

    <div class="logo">
      ${crownSVG('crown-big')}
      <h1 class="sr">${esc(EV.title || 'Game Jam')}</h1>
      ${disp('GAME')}
      ${disp('JAM', 'pink')}
      <i class="sparkle" style="left:-18px;top:38%"></i><i class="sparkle" style="right:-24px;top:20%;animation-delay:.7s"></i><i class="sparkle" style="right:6%;bottom:2%;animation-delay:1.3s"></i>
    </div>
    <div><div class="sign">${hollySVG}${disp(EV.title || 'Christmas Game Jam', 'thin')}${hatSVG}</div></div>

    <div class="prize">
      ${coins(3)}
      <div class="prize-text">
        ${disp('Undisclosed', 'small')}
        ${disp('Monetary', 'big')}
        ${disp('Prize', 'big')}
      </div>
      ${coins(3)}
    </div>

    <div class="cta-row">
      <a class="btn big pink pulse" href="#/register">✦ Sign up here!</a>
      <a class="btn big" href="#/submit">⬆ Submit game</a>
      <a class="btn big cyan" href="#/arcade">▶ The arcade</a>
    </div>
    <p class="muted" id="stats">&nbsp;</p>

    <div class="hero-grid">
      <div class="panel">
        <ul class="checklist"><li>Build</li><li>Code</li><li>Design</li><li>Play</li><li>Collab</li><li>Compete!</li></ul>
      </div>
      <div class="prompt-card">
        <div class="pc-label">PROMPT:</div>
        <div class="word">${esc(EV.prompt || 'KEY')} ${keySVG()}</div>
        <div class="hint">Your game must be inspired by this word. Interpret it however you like!</div>
      </div>
      <div class="panel">
        <h2>How to enter</h2>
        <ul class="rules">
          <li><span><b>1.</b> Sign up your team and get your key.</span></li>
          <li><span><b>2.</b> Build a game around the prompt.</span></li>
          <li><span><b>3.</b> Submit it before <b>${esc(EV.deadlineLabel ? EV.deadlineLabel.replace(/^.*[–-]\s*/, '') : 'the deadline')}</b>.</span></li>
          <li><span><b>4.</b> Play everyone's games in the arcade!</span></li>
        </ul>
      </div>
    </div>

    <div class="info-row">
      <div class="panel" style="text-align:left">
        <h2>The rules</h2>
        ${rulesHTML()}
      </div>
      <div class="panel countdown-wrap">
        <div class="when">📅 Running over Christmas!</div>
        <div class="when-sub">${esc(EV.deadlineLabel || '')}</div>
        <div class="countdown" id="cd"></div>
        <div class="mt"><div class="meet">${disp('Meetings: ' + (EV.meetings || ''), 'small')}<div class="when">📍 ${esc(EV.room || '')}</div></div></div>
      </div>
    </div>
  </section>`;

  // countdown
  const cd = $('#cd');
  const tick = () => {
    let ms = deadline - Date.now();
    if (ms <= 0) { cd.innerHTML = `<div style="padding:.6rem 1rem"><b>TIME'S UP!</b><span>judging time</span></div>`; clearInterval(countdownTimer); return; }
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4); const s = Math.floor((ms - m * 6e4) / 1e3);
    cd.innerHTML = [[d, 'days'], [h, 'hrs'], [m, 'min'], [s, 'sec']].map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${l}</span></div>`).join('');
  };
  tick(); countdownTimer = setInterval(tick, 1000);

  call('info').then((i) => {
    const el = $('#stats'); if (!el) return;
    el.innerHTML = `<b style="color:var(--gold1)">${i.teams}</b> team${i.teams === 1 ? '' : 's'} signed up · <b style="color:var(--gold1)">${i.games}</b> game${i.games === 1 ? '' : 's'} in the arcade${i.regOpen ? '' : ' · registration closed'}`;
  }).catch(() => {});
}

// ------------------------------------------------------------ REGISTER
let turnstileLoaded = null;
function loadTurnstile() {
  if (!CFG.TURNSTILE_SITEKEY) return Promise.resolve(null);
  if (!turnstileLoaded) turnstileLoaded = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = () => res(window.turnstile); s.onerror = rej;
    document.head.appendChild(s);
  });
  return turnstileLoaded;
}

function memberRows(members, max) {
  return members.map((m, i) => `<div class="member-row"><span class="num">${i + 1}</span><input type="text" name="member" maxlength="60" value="${esc(m)}" placeholder="${i === 0 ? 'Team lead name' : 'Member name'}" ${i === 0 ? 'required' : ''} aria-label="Member ${i + 1}">${i === 0 ? '<span class="lead-tag">LEAD</span>' : `<button type="button" class="x" data-rm="${i}" aria-label="Remove member">×</button>`}</div>`).join('')
    + (members.length < max ? '<button type="button" class="btn ghost small" id="add-member">+ Add member</button>' : '');
}
function wireMembers(root, initial, max) {
  let members = initial.length ? initial : [''];
  const box = $('.members', root);
  const draw = () => { box.innerHTML = memberRows(members, max); };
  box.addEventListener('input', () => { members = $$('input[name=member]', box).map((i) => i.value); });
  box.addEventListener('click', (e) => {
    if (e.target.id === 'add-member') { members.push(''); draw(); $$('input[name=member]', box).pop().focus(); }
    const rm = e.target.dataset.rm;
    if (rm) { members.splice(Number(rm), 1); draw(); }
  });
  draw();
  return () => members.map((m) => m.trim()).filter(Boolean);
}
const ENGINE_OPTIONS = ['', 'Roblox', 'Unity', 'Godot', 'Scratch', 'GameMaker', 'HTML/JavaScript', 'Unreal', 'Construct', 'Python', 'Other'];
const engineSelect = (v) => `<select name="engine">${ENGINE_OPTIONS.map((o) => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${o ? esc(o) : 'Not sure yet'}</option>`).join('')}</select>`;

function register() {
  const max = EV.maxTeam || 5;
  app.innerHTML = `
  <div class="page-title">${disp('Sign up', 'pink')}<p>Register your team for the ${esc(EV.title || 'jam')}. You'll get a secret <b>team key</b> — that's how you submit your game later.</p></div>
  <div class="form-wrap"><form class="panel form" id="reg" novalidate>
    <div class="field"><label for="tn">Team name <span class="req">*</span></label><input id="tn" type="text" name="teamName" maxlength="40" required placeholder="e.g. The Key Grinders"></div>
    <div class="field"><span class="label">Team members <span class="req">*</span></span><span class="hint">Up to ${max}. The first person is the team lead.</span><div class="members"></div></div>
    <div class="field"><label for="em">Team lead's email</label><input id="em" type="email" name="leadEmail" maxlength="120" placeholder="you@school.org.uk" autocomplete="email"></div>
    <div class="field"><label for="ct">Other contact <span class="hint">(optional — Teams, Discord, phone…)</span></label><input id="ct" type="text" name="contact" maxlength="200" placeholder="Discord: keymaster#0001"></div>
    <div class="field"><label for="en">Engine you're planning to use</label>${engineSelect('')}</div>
    <label class="check"><input type="checkbox" name="showMembers"> <span>Show our member names next to our game in the arcade (otherwise only the team name is shown).</span></label>
    <div class="field"><span class="label">The rules</span>${rulesHTML()}</div>
    <label class="check"><input type="checkbox" name="agree" required> <span>We have read and agree to the game jam rules above.</span></label>
    <div id="ts"></div>
    <div id="reg-msg"></div>
    <div class="row"><button class="btn big pink" type="submit">✦ Register team</button><span class="hint">🔒 Your details are encrypted before they leave this page.</span></div>
  </form></div>`;
  const form = $('#reg');
  $('select', form).id = 'en';
  const getMembers = wireMembers(form, [''], max);
  let tsWidget = null;
  loadTurnstile().then((ts) => { if (ts) tsWidget = ts.render('#ts', { sitekey: CFG.TURNSTILE_SITEKEY, theme: 'dark' }); }).catch(() => {});

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#reg-msg'); msg.innerHTML = '';
    const fd = new FormData(form);
    const data = {
      teamName: fd.get('teamName'), members: getMembers(), leadEmail: fd.get('leadEmail'), contact: fd.get('contact'),
      engine: fd.get('engine'), showMembers: !!fd.get('showMembers'), agree: !!fd.get('agree'),
    };
    if (!data.teamName || data.teamName.trim().length < 2) { msg.innerHTML = errorBox('Give your team a name.'); return; }
    if (!data.members.length) { msg.innerHTML = errorBox('Add at least one member.'); return; }
    if (!data.leadEmail && !data.contact) { msg.innerHTML = errorBox('Add the team lead\'s email or another contact.'); return; }
    if (!data.agree) { msg.innerHTML = errorBox('Tick the box to agree to the rules.'); return; }
    if (tsWidget !== null && window.turnstile) data.turnstile = window.turnstile.getResponse(tsWidget);
    const btn = $('button[type=submit]', form);
    btn.disabled = true; btn.textContent = 'Encrypting & sending…';
    try {
      const r = await call('register', data);
      store.set(KEY_STORE, r.key);
      showKey(r.key, r.team.name);
    } catch (err) {
      msg.innerHTML = errorBox(err);
      if (tsWidget !== null && window.turnstile) window.turnstile.reset(tsWidget);
      btn.disabled = false; btn.textContent = '✦ Register team';
    }
  });
}

function showKey(key, teamName) {
  app.innerHTML = `
  <div class="page-title">${disp("You're in!", 'pink')}<p>Team <b>${esc(teamName)}</b> is registered for the ${esc(EV.title || 'jam')}.</p></div>
  <div class="form-wrap"><div class="panel key-box">
    ${keySVG('key-ico')}
    <h2>Your secret team key</h2>
    <div class="keycode" id="kc">${esc(key)}</div>
    <p>Save it now — you need it to submit your game. Share it only with your teammates.<br><span class="muted">It's also saved in this browser, but you'll need it on other devices.</span></p>
    <div class="cta-row">
      <button class="btn" id="copy-key">📋 Copy key</button>
      <button class="btn cyan" id="dl-key">⬇ Download as file</button>
      <a class="btn pink" href="#/submit">Go to submission →</a>
    </div>
    <p class="hint">Lost it later? Ask an organiser (${esc(EV.email || '')}) to reset it.</p>
  </div></div>`;
  $('#copy-key').onclick = () => copy(key);
  $('#dl-key').onclick = () => {
    const blob = new Blob([`${EV.title || 'Game Jam'}\nTeam: ${teamName}\nTeam key: ${key}\nSubmit at: ${location.origin + location.pathname}#/submit\n`], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'team-key.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// ------------------------------------------------------------ SUBMIT
async function submit() {
  const key = store.get(KEY_STORE);
  if (!key) return loginView();
  loading('Unlocking your team…');
  try {
    const r = await call('team', { key });
    dashboard(key, r);
  } catch (e) {
    if (/not recognised/.test(e.message)) store.del(KEY_STORE);
    loginView(e);
  }
}

function loginView(err) {
  app.innerHTML = `
  <div class="page-title">${disp('Submit your game')}<p>Enter your team key to submit or update your game. Don't have one? <a href="#/register">Sign up your team first</a>.</p></div>
  <div class="form-wrap"><form class="panel form" id="login">
    ${keySVG('key-ico')}
    <div class="field"><label for="k">Team key</label><input id="k" type="text" name="key" autocomplete="off" spellcheck="false" placeholder="KEY-XXXX-XXXX-XXXX-XXXX" style="font-family:var(--mono);letter-spacing:.05em;text-transform:uppercase" required></div>
    <div id="lmsg">${err ? errorBox(err) : ''}</div>
    <button class="btn big" type="submit">🔑 Unlock</button>
  </form></div>`;
  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = $('#k').value.trim();
    const btn = $('button', e.target); btn.disabled = true;
    try {
      const r = await call('team', { key });
      store.set(KEY_STORE, key.toUpperCase());
      dashboard(key.toUpperCase(), r);
    } catch (er) { $('#lmsg').innerHTML = errorBox(er); btn.disabled = false; }
  });
}

function dashboard(key, r) {
  const t = r.team, g = r.game || {};
  const done = g.complete;
  let kind = g.kind || 'link';
  let pending = null;     // analysed upload waiting to be sent
  let thumbFile = null;

  app.innerHTML = `
  <div class="page-title">${disp(t.name)}<p>${done ? 'Your game is in! You can keep updating it until the deadline.' : 'Fill in your game details and submit it below.'}</p></div>
  <div class="dash">
    <div class="stack-gap">
      <div class="panel">
        <div class="row"><h2 style="margin:0">Team</h2><span class="spacer"></span><span class="status-pill ${done ? 'yes' : 'no'}">${done ? '✓ Submitted' : '✗ Not submitted'}</span></div>
        <dl class="kv mt">
          <dt>Members</dt><dd>${t.members.map(esc).join(', ')}</dd>
          <dt>Email</dt><dd>${esc(t.leadEmail || '—')}</dd>
          <dt>Contact</dt><dd>${esc(t.contact || '—')}</dd>
        </dl>
        <div class="row mt">
          <button class="btn small ghost" id="edit-team">✎ Edit team</button>
          <button class="btn small ghost" id="copy-key">📋 Copy key</button>
          <button class="btn small ghost" id="logout">⏏ Log out</button>
        </div>
        <form class="form mt" id="team-form" hidden>
          <div class="field"><label>Team name</label><input type="text" name="teamName" maxlength="40" value="${esc(t.name)}"></div>
          <div class="field"><span class="label">Members</span><div class="members"></div></div>
          <div class="field"><label>Team lead's email</label><input type="email" name="leadEmail" maxlength="120" value="${esc(t.leadEmail)}"></div>
          <div class="field"><label>Other contact</label><input type="text" name="contact" maxlength="200" value="${esc(t.contact)}"></div>
          <label class="check"><input type="checkbox" name="showMembers" ${t.showMembers ? 'checked' : ''}> <span>Show member names in the arcade</span></label>
          <div id="tmsg"></div>
          <button class="btn small" type="submit">Save team</button>
        </form>
      </div>
      ${done ? `<div class="panel center"><h3>Your game is live</h3>${g.thumb ? `<div class="thumb-prev" style="width:100%;background-image:url('${attrUrl(g.thumb)}')"></div>` : ''}<div class="cta-row"><a class="btn cyan" href="#/play/${esc(g.id)}">▶ Play it</a><button class="btn ghost small" id="share">🔗 Copy link</button></div></div>` : ''}
      <div class="panel"><h3>Tips</h3><ul class="rules" style="font-size:.95rem">
        <li><span><b>Unity:</b> File → Build Settings → WebGL, then zip the build folder.</span></li>
        <li><span><b>Godot:</b> Export → Web (turn <b>Thread Support off</b>), zip the folder.</span></li>
        <li><span><b>Scratch:</b> paste the project link (share it first) or upload the .sb3.</span></li>
        <li><span><b>Roblox:</b> paste your experience link (it opens on Roblox).</span></li>
        <li><span>Max upload: <b>${esc(r.maxUploadMB)} MB</b>. Bigger? Put it on itch.io and paste the link.</span></li>
      </ul></div>
    </div>

    <form class="panel form" id="game-form" novalidate>
      <h2>Your game</h2>
      ${r.subOpen ? '' : '<div class="msg err">Submissions are closed.</div>'}
      <div class="field"><label for="gt">Game title <span class="req">*</span></label><input id="gt" type="text" name="title" maxlength="60" value="${esc(g.title)}" required></div>
      <div class="field"><label for="gd">Description <span class="req">*</span></label><textarea id="gd" name="description" maxlength="1500" placeholder="What's the game about? How does it use the prompt?">${esc(g.description)}</textarea></div>
      <div class="field"><label for="gc">Controls / how to play</label><textarea id="gc" name="controls" maxlength="600" style="min-height:70px" placeholder="WASD to move, Space to jump, find the key!">${esc(g.controls)}</textarea></div>
      <div class="field"><label>Engine</label>${engineSelect(g.engine || t.engine || '')}</div>

      <div class="field"><span class="label">How are you submitting?</span>
        <div class="seg" role="group">
          <button type="button" data-kind="link" aria-pressed="${kind === 'link'}"><b>🔗 Link</b><span>itch.io, Scratch, Roblox or any website</span></button>
          <button type="button" data-kind="upload" aria-pressed="${kind === 'upload'}"><b>📦 Upload</b><span>Web build (.zip / .html), Scratch .sb3, or any file</span></button>
        </div>
      </div>

      <div id="link-box" ${kind === 'link' ? '' : 'hidden'} class="stack-gap">
        <div class="field"><label for="gl">Game link</label><input id="gl" type="url" name="link" maxlength="500" placeholder="https://yourname.itch.io/your-game" value="${esc(g.kind === 'link' ? g.link : '')}"></div>
        <details class="more"><summary>itch.io game? Make it playable on this site</summary>
          <ol><li>On itch.io open your game → <b>Edit game</b> → <b>Distribute</b> → <b>Embed game</b>.</li><li>Copy the embed code and paste it below.</li><li>(We also try to detect it automatically from your page.)</li></ol>
          <div class="field mt"><textarea name="embedCode" style="min-height:70px" placeholder='<iframe src="https://itch.io/embed-upload/…'></textarea></div>
        </details>
      </div>

      <div id="upload-box" ${kind === 'upload' ? '' : 'hidden'} class="stack-gap">
        ${g.kind === 'upload' && g.play ? `<div class="msg info">Current upload: <b>${esc(g.mode === 'site' ? 'Web build' : g.mode === 'sb3' ? 'Scratch project' : 'Download file')}</b>. Choose a new file only if you want to replace it.</div>` : ''}
        <label class="drop" id="drop"><input type="file" id="file" accept=".zip,.html,.htm,.sb3,*/*"><span class="big-ico">📦</span><b>Drop your file here or click to choose</b><span class="hint">.zip web build (with index.html) · .html · .sb3 · or any other file (max ${esc(r.maxUploadMB)} MB)</span></label>
        <div id="file-info"></div>
      </div>

      <div class="field"><span class="label">Thumbnail <span class="hint">(optional, shown in the arcade)</span></span>
        <div class="thumb-pick"><div class="thumb-prev" id="tp" style="${g.thumb ? `background-image:url('${attrUrl(g.thumb)}')` : ''}">${g.thumb ? '' : 'No image'}</div>
        <label class="btn small ghost">🖼 Choose image<input type="file" id="thumb" accept="image/*" hidden></label></div>
      </div>

      <div id="prog" hidden><div class="progress"><i></i></div><div class="progress-label"></div></div>
      <div id="gmsg"></div>
      <div class="row"><button class="btn big pink" type="submit" ${r.subOpen ? '' : 'disabled'}>${done ? '⟳ Update game' : '⬆ Submit game'}</button><span class="hint">🔒 Everything is encrypted before upload.</span></div>
    </form>
  </div>`;

  // team panel
  const tf = $('#team-form');
  let getMembers = null;
  $('#edit-team').onclick = () => { tf.hidden = !tf.hidden; if (!getMembers) getMembers = wireMembers(tf, t.members, r.maxTeam || 5); };
  $('#copy-key').onclick = () => copy(key);
  $('#logout').onclick = () => { if (confirm('Forget the team key on this device?')) { store.del(KEY_STORE); location.hash = '#/'; } };
  if ($('#share')) $('#share').onclick = () => copy(`${location.origin}${location.pathname}#/play/${g.id}`);
  tf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(tf);
    try {
      await call('updateTeam', { key, teamName: fd.get('teamName'), members: getMembers(), leadEmail: fd.get('leadEmail'), contact: fd.get('contact'), showMembers: !!fd.get('showMembers') });
      toast('Team saved!'); submit();
    } catch (er) { $('#tmsg').innerHTML = errorBox(er); }
  });

  // kind toggle
  $$('.seg button').forEach((b) => b.onclick = () => {
    kind = b.dataset.kind;
    $$('.seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('#link-box').hidden = kind !== 'link';
    $('#upload-box').hidden = kind !== 'upload';
  });

  // file choose / drop
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) analyse(e.dataTransfer.files[0]); });
  $('#file').addEventListener('change', (e) => { if (e.target.files[0]) analyse(e.target.files[0]); });

  async function analyse(file) {
    const info = $('#file-info');
    info.innerHTML = '<div class="file-info">Reading file…</div>';
    pending = null;
    try {
      pending = await analyseFile(file, r.maxUploadMB * 1048576);
      const p = pending;
      let html = '';
      if (p.mode === 'site') {
        const htmls = p.files.filter((f) => /\.html?$/i.test(f.p)).map((f) => f.p);
        html = `<div class="file-info">✓ <b>Web build</b> — ${p.files.length} file${p.files.length === 1 ? '' : 's'}, ${fmtMB(p.total)}. Plays in the browser.
          ${htmls.length > 1 ? `<div class="field mt"><label>Start page</label><select id="entry">${htmls.map((h) => `<option ${h === p.entry ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></div>` : `<div class="hint">Start page: ${esc(p.entry)}</div>`}
          ${p.notes.map((n) => `<div class="hint">ℹ ${esc(n)}</div>`).join('')}</div>`;
      } else if (p.mode === 'sb3') {
        html = `<div class="file-info">✓ <b>Scratch project</b> (${fmtMB(p.total)}) — plays in the browser via TurboWarp.</div>`;
      } else {
        html = `<div class="file-info warn">⬇ <b>${esc(p.files[0].p)}</b> (${fmtMB(p.total)}) will be offered as a <b>download</b>. ${p.notes.map(esc).join(' ')}</div>`;
      }
      info.innerHTML = html;
      if ($('#entry')) $('#entry').onchange = (e) => { pending.entry = e.target.value; };
    } catch (e) {
      info.innerHTML = `<div class="file-info err">✗ ${esc(e.message)}</div>`;
    }
  }

  // thumbnail
  $('#thumb').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      thumbFile = await makeThumb(f);
      const tp = $('#tp'); tp.textContent = ''; tp.style.backgroundImage = `url('${URL.createObjectURL(new Blob([thumbFile], { type: 'image/jpeg' }))}')`;
    } catch { toast('Could not read that image', true); }
  });

  // submit game
  $('#game-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const msg = $('#gmsg'); msg.innerHTML = '';
    const fd = new FormData(form);
    const btn = $('button[type=submit]', form);
    const data = { key, title: fd.get('title'), description: fd.get('description'), controls: fd.get('controls'), engine: fd.get('engine'), kind, link: fd.get('link'), embedCode: fd.get('embedCode') };
    if (!data.title || data.title.trim().length < 2) { msg.innerHTML = errorBox('Give your game a title.'); return; }
    if (!data.description || data.description.trim().length < 10) { msg.innerHTML = errorBox('Write a short description (at least 10 characters).'); return; }
    if (kind === 'link' && !data.link) { msg.innerHTML = errorBox('Paste your game link.'); return; }
    if (kind === 'upload' && !pending && !(g.kind === 'upload' && g.play)) { msg.innerHTML = errorBox('Choose a file to upload.'); return; }
    btn.disabled = true;
    const prog = $('#prog'); const bar = $('.progress i', prog); const lbl = $('.progress-label', prog);
    const setP = (frac, text) => { prog.hidden = false; bar.style.width = (frac * 100).toFixed(1) + '%'; lbl.textContent = text; };
    try {
      setP(.03, 'Saving details…');
      await call('saveSubmission', data);
      if (thumbFile) { setP(.08, 'Uploading thumbnail…'); await callWithRetry('thumb', { key }, thumbFile); thumbFile = null; }
      if (kind === 'upload' && pending) {
        await uploadGame(key, pending, (done, total) => setP(.1 + .88 * (done / total), `Uploading… ${fmtMB(done)} / ${fmtMB(total)}`));
        pending = null;
      }
      setP(1, 'Done!');
      toast(done ? 'Game updated! 🎮' : 'Game submitted! 🎉');
      setTimeout(submit, 700);
    } catch (er) {
      msg.innerHTML = errorBox(er);
      btn.disabled = false;
      prog.hidden = true;
    }
  });
}

// ---- file analysis (unzips web builds in the browser)
async function analyseFile(file, maxBytes) {
  const name = file.name.replace(/[^\w.\- ()[\]]/g, '_') || 'file';
  const lower = name.toLowerCase();
  if (file.size > maxBytes) throw new Error(`That file is ${fmtMB(file.size)} — the limit is ${fmtMB(maxBytes)}. Try itch.io and submit the link instead.`);
  const buf = new Uint8Array(await file.arrayBuffer());
  if (lower.endsWith('.sb3')) return { mode: 'sb3', entry: name, files: [{ p: name, data: buf }], total: buf.length, notes: [] };
  if (/\.html?$/.test(lower)) return { mode: 'site', entry: 'index.html', files: [{ p: 'index.html', data: buf }], total: buf.length, notes: [] };
  if (lower.endsWith('.zip')) {
    const { unzipSync } = await import('./vendor/fflate.js');
    let entries;
    try { entries = unzipSync(buf, { filter: (f) => !f.name.endsWith('/') && !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)/i.test(f.name) }); } catch { throw new Error('Could not open that .zip file — is it a normal zip?'); }
    let paths = Object.keys(entries);
    if (!paths.length) throw new Error('That zip is empty.');
    // strip a shared top-level folder (e.g. "MyGame/index.html" -> "index.html")
    const first = paths[0].split('/')[0];
    if (paths.every((p) => p.includes('/') && p.split('/')[0] === first)) paths = paths.map((p) => p.slice(first.length + 1));
    const files = Object.values(entries).map((data, i) => ({ p: paths[i], data }));
    const total = files.reduce((a, f) => a + f.data.length, 0);
    if (total > maxBytes) throw new Error(`Unzipped, the build is ${fmtMB(total)} — the limit is ${fmtMB(maxBytes)}. Remove unused assets or use itch.io.`);
    if (files.length > 600) throw new Error('Too many files in the zip (max 600).');
    const htmls = files.filter((f) => /\.html?$/i.test(f.p)).map((f) => f.p).sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length);
    if (!htmls.length) return { mode: 'file', entry: name, files: [{ p: name, data: buf }], total: buf.length, notes: ['No .html file found inside, so it can\'t play in the browser. For browser play, export a Web / HTML5 / WebGL build.'] };
    const entry = htmls.find((h) => h.toLowerCase() === 'index.html') || htmls.find((h) => /(^|\/)index\.html?$/i.test(h)) || htmls[0];
    const notes = [];
    if (files.some((f) => /\.br$/i.test(f.p))) notes.push('Brotli-compressed Unity build detected. If it won\'t load, rebuild with Compression Format = Gzip or Disabled.');
    if (files.some((f) => /\.pck$/i.test(f.p))) notes.push('Godot build detected — make sure "Thread Support" was off when exporting.');
    return { mode: 'site', entry, files, total, notes };
  }
  return { mode: 'file', entry: name, files: [{ p: name, data: buf }], total: buf.length, notes: ['Players will need to download and run it themselves.'] };
}

async function uploadGame(key, pending, onProgress) {
  const begin = await callWithRetry('uploadBegin', { key, mode: pending.mode, entry: pending.entry, files: pending.files.map((f) => ({ p: f.p, s: f.data.length })) });
  const CH = begin.chunkSize;
  const jobs = [];
  pending.files.forEach((f, fi) => {
    const n = Math.max(1, Math.ceil(f.data.length / CH));
    for (let c = 0; c < n; c++) jobs.push({ fi, c, data: f.data.subarray(c * CH, (c + 1) * CH) });
  });
  let sent = 0;
  const total = pending.total || 1;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      await callWithRetry('chunk', { u: begin.uploadId, f: j.fi, c: j.c }, j.data, 5);
      sent += j.data.length; onProgress(sent, total);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return callWithRetry('uploadFinish', { key, uploadId: begin.uploadId });
}

async function makeThumb(file) {
  const bmp = await createImageBitmap(file);
  const W = 640, H = 360;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const s = Math.max(W / bmp.width, H / bmp.height);
  x.drawImage(bmp, (W - bmp.width * s) / 2, (H - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
  for (const q of [.85, .7, .55]) {
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (blob.size < 380 * 1024) return new Uint8Array(await blob.arrayBuffer());
  }
  throw new Error('too big');
}

// ------------------------------------------------------------ ARCADE
function cardHTML(g) {
  const thumb = safeUrl(g.thumb);
  const initials = esc((g.title || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase());
  return `<a class="card" href="#/play/${esc(g.id)}" data-q="${esc((g.title + ' ' + g.team + ' ' + (g.engine || '')).toLowerCase())}">
    <div class="thumb" ${thumb ? `style="background-image:url('${esc(thumb)}')"` : ''}>${thumb ? '' : `<div class="placeholder-art">${initials}</div>`}<span class="tag ${esc(g.platform || '')}">${esc(PLATFORM_LABEL[g.platform] || 'Game')}</span></div>
    <div class="body"><div class="title">${esc(g.title)}</div><div class="team">by ${esc(g.team)}${g.engine ? ` · ${esc(g.engine)}` : ''}</div><div class="desc">${esc(g.description)}</div><span class="btn small play">▶ Play</span></div>
  </a>`;
}

async function arcade() {
  app.innerHTML = `<div class="page-title">${disp('The Arcade', 'cyan')}<p>Every game from the ${esc(EV.title || 'jam')}. Pick one and press start!</p></div><div id="arc"></div>`;
  const box = $('#arc');
  box.innerHTML = '<div class="loading"><div class="loader"></div>Loading games…</div>';
  try {
    const r = await call('arcade');
    if (r.closed) { box.innerHTML = `<div class="panel empty">${disp('Arcade closed')}<p>The games will appear here once judging is done. Check back soon!</p></div>`; return; }
    if (!r.games.length) { box.innerHTML = `<div class="panel empty">${disp('Insert coin…')}<p>No games yet — be the first! <a href="#/submit">Submit yours</a>.</p></div>`; return; }
    box.innerHTML = `<div class="arcade-bar"><span class="when">🎮 ${r.games.length} game${r.games.length === 1 ? '' : 's'}</span><input type="search" id="q" placeholder="Search games or teams…" aria-label="Search"></div><div class="grid">${r.games.map(cardHTML).join('')}</div>`;
    $('#q').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('.card', box).forEach((c) => { c.hidden = q && !c.dataset.q.includes(q); });
    });
  } catch (e) { box.innerHTML = errorBox(e); }
}

// ------------------------------------------------------------ PLAY
async function play(id) {
  loading('Loading game…');
  let r;
  try { r = await call('game', { id, key: store.get(KEY_STORE) || undefined }); } catch (e) {
    app.innerHTML = `<div class="page-title">${disp('Game over', 'red')}</div><div class="form-wrap">${errorBox(e)}<div class="cta-row"><a class="btn cyan" href="#/arcade">← Back to the arcade</a></div></div>`;
    return;
  }
  const g = r.game, p = g.play;
  const thumb = safeUrl(g.thumb);
  const platform = PLATFORM_LABEL[g.platform] || 'the web';
  let screen;
  if (p.type === 'iframe') {
    screen = `<button class="press-start" id="start" ${thumb ? `style="background-image:url('${esc(thumb)}')"` : ''}>${disp('Press start')}<small>Click to load the game${g.platform === 'itch' ? ' from itch.io' : g.platform === 'scratch' ? ' (Scratch)' : ''}</small></button>`;
  } else if (p.type === 'download') {
    screen = `<div class="external-card">${disp('Download', 'cyan')}<p>This game runs on your own computer. Download it, unzip if needed, and run it. Only run files from people you trust.</p><a class="btn big" href="${attrUrl(p.url)}" rel="noopener">⬇ Download ${esc(p.name)}</a></div>`;
  } else {
    screen = `<div class="external-card">${disp(g.platform === 'roblox' ? 'Play on Roblox' : 'Play on ' + platform, 'cyan')}<p>${g.platform === 'roblox' ? 'Roblox games open in Roblox.' : 'This game can\'t be shown inside this page, so it opens in a new tab.'}</p><a class="btn big pink" href="${attrUrl(p.url)}" target="_blank" rel="noopener noreferrer">▶ Open game</a></div>`;
  }
  app.innerHTML = `
  <div class="player-head">
    <div>${disp(g.title)}<div class="by">by ${esc(g.team)}${g.members ? ` — ${g.members.map(esc).join(', ')}` : ''}${g.engine ? ` · made with ${esc(g.engine)}` : ''}</div></div>
    <a class="btn ghost small" href="#/arcade">← Arcade</a>
  </div>
  ${r.owner && g.hidden ? '<div class="msg err" style="margin-bottom:1rem">An organiser has hidden this game from the arcade — only your team can see it.</div>' : ''}
  <div class="screen" id="screen"><div class="viewport${g.platform === 'scratch' ? ' tall' : ''}" id="vp">${screen}</div></div>
  <div class="player-tools">
    ${p.type === 'iframe' ? '<button class="btn" id="fs">⛶ Fullscreen</button>' : ''}
    ${p.external ? `<a class="btn ghost" href="${attrUrl(p.external)}" target="_blank" rel="noopener noreferrer">↗ Open in new tab</a>` : ''}
    ${p.download ? `<a class="btn ghost" href="${attrUrl(p.download)}">⬇ Download .sb3</a>` : ''}
    <button class="btn ghost" id="sharelink">🔗 Copy link</button>
  </div>
  <div class="player-info">
    <div class="panel"><h2>About</h2><div class="pre">${esc(g.description) || '<span class="muted">No description.</span>'}</div></div>
    <div class="panel"><h2>Controls</h2><div class="pre">${esc(g.controls) || '<span class="muted">Figure it out! 🕹</span>'}</div></div>
  </div>`;

  $('#sharelink').onclick = () => copy(location.href);
  const start = $('#start');
  if (start) start.onclick = () => {
    const f = document.createElement('iframe');
    f.src = p.url;
    f.title = g.title;
    f.allow = 'autoplay; fullscreen; gamepad; clipboard-write; xr-spatial-tracking';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    // Uploaded builds and unknown sites run sandboxed so they cannot touch this page.
    if (p.sandbox || !p.trusted) f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-modals allow-downloads allow-orientation-lock');
    $('#vp').replaceChildren(f);
    f.focus();
  };
  if ($('#fs')) $('#fs').onclick = () => {
    if (start && start.isConnected) start.click();
    const s = $('#screen');
    (s.requestFullscreen || s.webkitRequestFullscreen || (() => {})).call(s);
  };
}


// ------------------------------------------------------------ MESSAGE BOARD
const hue = (str) => { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 360; };
function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  if (s < 7 * 86400) return Math.round(s / 86400) + ' d ago';
  return new Date(ts).toLocaleDateString();
}
const badgeHTML = (org, team, tid) => org ? '<span class="team-badge org">★ Organisers</span>' : `<span class="team-badge" style="--h:${hue(tid || team)}">${esc(team)}</span>`;
function quoteHTML(r) {
  if (!r) return '';
  if (r.gone) return '<div class="reply-quote gone">↪ replying to a deleted message</div>';
  return `<button type="button" class="reply-quote" data-goto="${esc(r.id)}">↪ <b>${esc(r.team)}</b> ${esc(r.snippet)}</button>`;
}
// opts: { myId, canReply, admin }
function msgHTML(m, opts = {}) {
  const mine = !opts.admin && opts.myId && m.tid === opts.myId;
  let tools = '';
  if (opts.canReply || opts.admin) tools += '<button class="link-btn" data-reply>↩ Reply</button>';
  if (opts.admin) tools += `<button class="link-btn" data-op="${m.pinned ? 'unpin' : 'pin'}">${m.pinned ? 'Unpin' : 'Pin'}</button><button class="link-btn" data-op="${m.hidden ? 'show' : 'hide'}">${m.hidden ? 'Show' : 'Hide'}</button><button class="link-btn danger" data-op="delete">Delete</button>`;
  else if (mine) tools += '<button class="link-btn danger" data-del>Delete</button>';
  return `<article class="post${m.org ? ' org' : ''}${m.pinned ? ' pinned' : ''}${m.hidden ? ' is-hidden' : ''}" data-id="${esc(m.id)}" data-team="${esc(m.team)}" data-snip="${esc(m.body.slice(0, 140))}">
    <header>${badgeHTML(m.org, m.team, m.tid)}${m.pinned ? '<span class="pin">📌 Pinned</span>' : ''}${m.hidden ? '<span class="pin">🙈 Hidden</span>' : ''}<span class="post-time" title="${esc(new Date(m.created).toLocaleString())}">${esc(ago(m.created))}</span>${tools ? `<span class="spacer"></span>${tools}` : ''}</header>
    ${quoteHTML(m.reply)}
    <div class="pre">${esc(m.body)}</div></article>`;
}
// Jump to the original message when a reply quote is clicked.
function wireQuotes(root) {
  $$('[data-goto]', root).forEach((q) => q.onclick = () => {
    const el = document.querySelector(`.post[data-id="${CSS.escape(q.dataset.goto)}"]`);
    if (!el) { toast('That message is further back — load older messages to see it.'); return; }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  });
}
// "Replying to …" bar shown above a text box (admin page).
function replyBarHTML(r) {
  return r ? `<div class="replying"><span>↩ Replying to <b>${esc(r.team)}</b>: <span class="muted">${esc(r.snip)}</span></span><button type="button" class="link-btn" data-cancel-reply>✕ Cancel</button></div>` : '';
}

// One reply inside a thread, TikTok-style.
function replyItemHTML(r, root, o) {
  const mine = o.myId && r.tid === o.myId;
  const to = r.reply && !r.reply.gone && r.reply.id !== root.id ? `<span class="reply-to">▸ ${esc(r.reply.team)}</span>` : '';
  return `<div class="reply" data-id="${esc(r.id)}" data-team="${esc(r.team)}">
    <div class="reply-head">${badgeHTML(r.org, r.team, r.tid)}${to}<span class="post-time" title="${esc(new Date(r.created).toLocaleString())}">${esc(ago(r.created))}</span><span class="spacer"></span>${o.canReply ? '<button class="link-btn" data-reply>Reply</button>' : ''}${mine ? '<button class="link-btn danger" data-del>Delete</button>' : ''}</div>
    <div class="pre">${esc(r.body)}</div></div>`;
}

// A top-level message with its replies underneath in the same card.
function threadHTML(m, o) {
  const reps = m.replies || [];
  const open = o.expanded.has(m.id);
  const shown = open || reps.length <= 3 ? reps : reps.slice(0, 2);
  const left = reps.length - shown.length;
  const mine = o.myId && m.tid === o.myId;
  let foot = '';
  if (left) foot = `<button type="button" class="more-replies" data-expand>── View ${left} more repl${left === 1 ? 'y' : 'ies'}</button>`;
  else if (open && reps.length > 3) foot = '<button type="button" class="more-replies" data-collapse>── Hide replies</button>';
  return `<article class="post${m.org ? ' org' : ''}${m.pinned ? ' pinned' : ''}" data-id="${esc(m.id)}" data-team="${esc(m.team)}">
    <header>${badgeHTML(m.org, m.team, m.tid)}${m.pinned ? '<span class="pin">📌 Pinned</span>' : ''}<span class="post-time" title="${esc(new Date(m.created).toLocaleString())}">${esc(ago(m.created))}</span><span class="spacer"></span>${o.canReply ? '<button class="link-btn" data-reply>↩ Reply</button>' : ''}${mine ? '<button class="link-btn danger" data-del>Delete</button>' : ''}</header>
    <div class="pre">${esc(m.body)}</div>
    ${reps.length ? `<div class="replies"><div class="reply-count">💬 ${reps.length} repl${reps.length === 1 ? 'y' : 'ies'}</div>${shown.map((r) => replyItemHTML(r, m, o)).join('')}${foot}</div>` : ''}
    <div class="reply-slot"></div>
  </article>`;
}

async function board() {
  app.innerHTML = `<div class="page-title">${disp('Message board', 'pink')}<p>Chat with the other teams, ask questions and keep up with announcements from the organisers.</p></div>
  <div class="board-wrap"><div id="composer"></div><div id="pinned" class="post-list"></div><div id="feed" class="post-list"><div class="loading"><div class="loader"></div>Loading messages…</div></div><div id="older" class="post-list"></div><div id="more" class="center"></div><div id="paused" class="center"></div></div>`;
  const key = store.get(KEY_STORE);
  let me = null, readonly = false, older = [], oldest = 0, idleSince = Date.now(), loadedOnce = false, latest = null;
  const expanded = new Set();
  const touch = () => { idleSince = Date.now(); };
  ['pointerdown', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, touch, { passive: true }));
  const opts = () => ({ myId: me && me.id, canReply: !!me && !readonly, expanded });
  const replyOpen = () => !!document.querySelector('.reply-form');

  const drawComposer = () => {
    const box = $('#composer'); if (!box) return;
    if (readonly) { box.innerHTML = '<div class="msg info">The board is read-only right now.</div>'; return; }
    if (!me) { box.innerHTML = `<div class="panel composer"><p style="margin:0">Want to post? <a href="#/submit">Unlock your team with your team key</a> on the Submit page, then come back here. Messages are posted under your team's name.</p></div>`; return; }
    if ($('#post')) return;
    box.innerHTML = `<form class="panel composer" id="post">
      <div class="row">${badgeHTML(false, me.name, me.id)}<span class="hint">You're posting as your team. Be kind — organisers can remove posts.</span></div>
      <textarea name="body" maxlength="500" placeholder="Start a new conversation: say hi, ask a question, look for teammates…"></textarea>
      <div class="row"><span class="hint" id="cnt">0 / 500</span><span class="spacer"></span><button class="btn pink" type="submit">Post ➤</button></div>
      <div id="pmsg"></div></form>`;
    const f = $('#post'), ta = $('textarea', f);
    ta.addEventListener('input', () => { $('#cnt').textContent = `${ta.value.length} / 500`; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = ta.value.trim(); if (!body) return;
      const btn = $('button[type=submit]', f); btn.disabled = true; $('#pmsg').innerHTML = '';
      try { await call('board.post', { key, body }); ta.value = ''; $('#cnt').textContent = '0 / 500'; toast('Posted!'); await load(true); }
      catch (er) { $('#pmsg').innerHTML = errorBox(er); }
      btn.disabled = false;
    });
  };

  // Inline reply box that opens inside the thread's card.
  const openReply = (post, target) => {
    $$('.reply-form').forEach((f) => f.remove());
    const slot = $('.reply-slot', post);
    slot.innerHTML = `<form class="reply-form">
      <div class="hint">Replying to <b>${esc(target.dataset.team)}</b></div>
      <textarea maxlength="500" placeholder="Write a reply…"></textarea>
      <div class="row"><span class="spacer"></span><button type="button" class="btn ghost small" data-cancel>Cancel</button><button type="submit" class="btn pink small">Reply ➤</button></div>
      <div class="rmsg"></div></form>`;
    const f = $('.reply-form', slot), ta = $('textarea', f);
    ta.focus();
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit(); if (e.key === 'Escape') f.remove(); });
    $('[data-cancel]', f).onclick = () => f.remove();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = ta.value.trim(); if (!body) return;
      const btn = $('button[type=submit]', f); btn.disabled = true;
      try {
        await call('board.post', { key, body, replyTo: target.dataset.id });
        expanded.add(post.dataset.id); f.remove(); toast('Replied!');
        older = []; await load(true); // refetch so the new reply shows in its thread
      } catch (er) { $('.rmsg', f).innerHTML = errorBox(er); btn.disabled = false; }
    });
  };

  const wirePosts = (root) => {
    if (!root) return;
    $$('.post', root).forEach((post) => {
      $$('[data-reply]', post).forEach((b) => b.onclick = () => openReply(post, b.closest('.reply') || post));
      const ex = $('[data-expand]', post); if (ex) ex.onclick = () => { expanded.add(post.dataset.id); redraw(); };
      const co = $('[data-collapse]', post); if (co) co.onclick = () => { expanded.delete(post.dataset.id); redraw(); };
    });
    $$('[data-del]', root).forEach((b) => b.onclick = async () => {
      const item = b.closest('.reply') || b.closest('.post');
      if (!confirm(item.classList.contains('post') ? 'Delete this message and its replies?' : 'Delete this reply?')) return;
      try { await call('board.delete', { key, id: item.dataset.id }); toast('Deleted'); older = older.filter((m) => m.id !== item.dataset.id); await load(true); } catch (er) { toast(er.message, true); }
    });
  };

  function redraw() {
    if (!latest || !$('#feed')) return;
    $('#pinned').innerHTML = latest.pinned.map((m) => threadHTML(m, opts())).join('');
    $('#feed').innerHTML = latest.messages.length ? latest.messages.map((m) => threadHTML(m, opts())).join('') : (latest.pinned.length ? '' : `<div class="panel empty">${disp('Nothing yet…')}<p>Be the first to say hi!</p></div>`);
    $('#older').innerHTML = older.map((m) => threadHTML(m, opts())).join('');
    wirePosts($('#pinned')); wirePosts($('#feed')); wirePosts($('#older'));
  }

  async function load(force = false) {
    if (!force && replyOpen()) return; // don't wipe a half-written reply
    const r = await call('board.list');
    if (!$('#feed')) return;
    if (r.closed) { clearInterval(boardTimer); $('#composer').innerHTML = ''; $('#feed').innerHTML = `<div class="panel empty">${disp('Board closed')}<p>The message board is switched off right now.</p></div>`; return; }
    readonly = r.readonly; drawComposer();
    latest = r; redraw();
    if (!loadedOnce || force) { oldest = r.messages.length ? r.messages[r.messages.length - 1].created : 0; drawMore(r.more); loadedOnce = true; }
  }
  function drawMore(more) {
    const m = $('#more'); if (!m) return;
    m.innerHTML = more ? '<button class="btn ghost small" id="older-btn">Load older messages</button>' : '';
    if (more) $('#older-btn').onclick = async () => {
      try {
        const r = await call('board.list', { before: oldest });
        older = older.concat(r.messages);
        if (r.messages.length) oldest = r.messages[r.messages.length - 1].created;
        redraw(); drawMore(r.more);
      } catch (er) { toast(er.message, true); }
    };
  }

  if (key) { try { const t = await call('team', { key }); me = { id: t.team.id, name: t.team.name }; } catch { me = null; } }
  try { await load(true); } catch (e) { if ($('#feed')) $('#feed').innerHTML = errorBox(e); return; }

  // Refresh every 20 s while the tab is visible and someone is active (saves free-plan requests).
  clearInterval(boardTimer);
  boardTimer = setInterval(async () => {
    if (!$('#feed')) { clearInterval(boardTimer); return; }
    const idle = Date.now() - idleSince > 10 * 60 * 1000;
    $('#paused').innerHTML = idle ? '<button class="btn ghost small" id="resume">⏸ Auto-refresh paused — click to refresh</button>' : '';
    if (idle) { $('#resume').onclick = () => { touch(); $('#paused').innerHTML = ''; load().catch(() => {}); }; return; }
    if (document.hidden) return;
    try { await load(); } catch { /* try again next tick */ }
  }, 20000);
}

// ------------------------------------------------------------ ADMIN
async function admin() {
  const pw = sessionStorage.getItem('gj_admin');
  if (!pw) return adminLogin();
  loading('Loading admin…');
  try { renderAdmin(pw, await call('admin.overview', { pw })); } catch (e) { sessionStorage.removeItem('gj_admin'); adminLogin(e); }
}
function adminLogin(err) {
  app.innerHTML = `<div class="page-title">${disp('Organisers', 'red')}</div>
  <div class="form-wrap"><form class="panel form" id="al"><div class="field"><label for="pw">Admin password</label><input id="pw" type="password" autocomplete="current-password" required></div><div id="am">${err ? errorBox(err) : ''}</div><button class="btn" type="submit">Log in</button></form></div>`;
  $('#al').onsubmit = async (e) => {
    e.preventDefault();
    const pw = $('#pw').value;
    try { const r = await call('admin.overview', { pw }); sessionStorage.setItem('gj_admin', pw); renderAdmin(pw, r); } catch (er) { $('#am').innerHTML = errorBox(er); }
  };
}
function renderAdmin(pw, r) {
  const L = r.limits, U = r.usage;
  const meter = (label, used, cap, fmt = (x) => x) => {
    const pct = Math.min(100, cap ? (used / cap) * 100 : 0);
    return `<div class="meter"><b>${label}</b><div class="hint">${fmt(used || 0)} / ${fmt(cap)} (${pct.toFixed(0)}%)</div><div class="bar"><i style="width:${pct}%;background-position:${pct}% 0"></i></div></div>`;
  };
  const sel = (name, opts, v) => `<select name="${name}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const s = r.settings;
  const submitted = r.teams.filter((t) => t.game && t.game.complete).length;
  app.innerHTML = `
  <div class="page-title">${disp('Mission control', 'red')}<p>${r.teams.length} teams · ${submitted} games submitted · storage: ${esc(L.backend.toUpperCase())}</p></div>
  <div class="stack-gap">
    <form class="panel" id="settings"><h2>Settings</h2>
      <div class="settings-grid">
        <div class="field"><label>Registration</label>${sel('reg', ['auto', 'open', 'closed'], s.reg)}<span class="hint">auto = open until the deadline</span></div>
        <div class="field"><label>Submissions</label>${sel('sub', ['auto', 'open', 'closed'], s.sub)}<span class="hint">now: ${r.state.subOpen ? 'OPEN' : 'CLOSED'}</span></div>
        <div class="field"><label>Arcade (public gallery)</label>${sel('gallery', ['open', 'closed'], s.gallery)}</div>
        <div class="field"><label>Message board</label>${sel('board', ['open', 'readonly', 'closed'], s.board || 'open')}<span class="hint">readonly = people can read but not post</span></div>
      </div>
      <div class="row mt"><button class="btn small" type="submit">Save settings</button><button class="btn small ghost" type="button" id="csv">⬇ Export teams CSV</button><button class="btn small ghost" type="button" id="clean">🧹 Run cleanup</button><button class="btn small ghost" type="button" id="alo">Log out</button></div>
    </form>
    <div class="panel"><h2>Free-plan usage today (resets 00:00 UTC)</h2><div class="meters">
      ${meter('File writes', U.blob_writes, L.writes)}
      ${meter('File reads', U.blob_reads, L.reads)}
      ${meter('File deletes', U.blob_deletes, L.deletes)}
      ${meter('Storage used', U.storage_bytes, L.storageBytes, fmtMB)}
      ${meter('Registrations', U.registrations, L.regs)}
    </div></div>
    <div class="panel"><h2>Message board</h2>
      <form class="form" id="org-post"><div id="org-reply-bar"></div><textarea name="body" maxlength="2000" placeholder="Post an announcement as ★ Organisers…"></textarea>
      <div class="row"><label class="check"><input type="checkbox" name="pinned"> <span>📌 Pin to the top</span></label><span class="spacer"></span><button class="btn small" type="submit">Post as Organisers</button></div></form>
      <div id="admin-msgs" class="mt"><div class="hint">Loading messages…</div></div>
    </div>
    <div class="panel"><h2>Teams</h2><div class="table-wrap"><table class="admin"><thead><tr><th>Team</th><th>Members</th><th>Contact</th><th>Game</th><th></th></tr></thead><tbody>
      ${r.teams.map((t) => `<tr class="${t.game && t.game.hidden ? 'hidden-row' : ''}"><td><b>${esc(t.name)}</b><div class="hint">${new Date(t.created).toLocaleString()}</div></td>
        <td>${t.members.map(esc).join('<br>')}</td>
        <td>${t.leadEmail ? `<a href="mailto:${esc(t.leadEmail)}">${esc(t.leadEmail)}</a>` : ''}${t.contact ? `<div>${esc(t.contact)}</div>` : ''}</td>
        <td>${t.game && t.game.complete ? `<a href="#/play/${esc(t.game.id)}">${esc(t.game.title)}</a><div class="hint">${esc(PLATFORM_LABEL[t.game.platform] || '')}${t.game.link ? ` · <a href="${attrUrl(t.game.link)}" target="_blank" rel="noopener">link</a>` : ''}${t.game.hidden ? ' · HIDDEN' : ''}</div>` : '<span class="muted">—</span>'}</td>
        <td><div class="row">${t.game ? `<button class="btn small ghost" data-act="hide" data-id="${esc(t.id)}" data-h="${t.game.hidden ? 0 : 1}">${t.game.hidden ? 'Show' : 'Hide'}</button>` : ''}<button class="btn small ghost" data-act="reset" data-id="${esc(t.id)}" data-n="${esc(t.name)}">New key</button><button class="btn small danger" data-act="del" data-id="${esc(t.id)}" data-n="${esc(t.name)}">Delete</button></div></td></tr>`).join('') || '<tr><td colspan="5" class="muted">No teams yet.</td></tr>'}
    </tbody></table></div></div>
  </div>`;
  const reload = async () => renderAdmin(pw, await call('admin.overview', { pw }));
  let orgReply = null;
  const drawOrgReply = () => {
    const bar = $('#org-reply-bar'); if (!bar) return;
    bar.innerHTML = replyBarHTML(orgReply);
    const c = $('[data-cancel-reply]', bar); if (c) c.onclick = () => { orgReply = null; drawOrgReply(); };
  };
  const loadMsgs = async () => {
    const box = $('#admin-msgs'); if (!box) return;
    try {
      const r = await call('admin.board', { pw });
      box.innerHTML = r.messages.length ? r.messages.map((m) => msgHTML(m, { admin: true })).join('') : '<div class="hint">No messages yet.</div>';
      wireQuotes(box);
      $$('[data-reply]', box).forEach((b) => b.onclick = () => {
        const p = b.closest('.post');
        orgReply = { id: p.dataset.id, team: p.dataset.team, snip: p.dataset.snip };
        drawOrgReply();
        $('#org-post').scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#org-post textarea').focus();
      });
      $$('[data-op]', box).forEach((b) => b.onclick = async () => {
        if (b.dataset.op === 'delete' && !confirm('Delete this message for good?')) return;
        try { await call('admin.msg', { pw, id: b.closest('.post').dataset.id, op: b.dataset.op }); loadMsgs(); } catch (er) { toast(er.message, true); }
      });
    } catch (er) { box.innerHTML = errorBox(er); }
  };
  loadMsgs();
  $('#org-post').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!String(fd.get('body') || '').trim()) return;
    try { await call('admin.post', { pw, body: fd.get('body'), pinned: !!fd.get('pinned'), replyTo: orgReply ? orgReply.id : undefined }); e.target.reset(); orgReply = null; drawOrgReply(); toast('Posted'); loadMsgs(); } catch (er) { toast(er.message, true); }
  };
  $('#settings').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try { await call('admin.settings', { pw, reg: fd.get('reg'), sub: fd.get('sub'), gallery: fd.get('gallery'), board: fd.get('board') }); toast('Settings saved'); reload(); } catch (er) { toast(er.message, true); }
  };
  $('#alo').onclick = () => { sessionStorage.removeItem('gj_admin'); adminLogin(); };
  $('#clean').onclick = async () => { try { const x = await call('admin.cleanup', { pw }); toast(`Deleted ${x.deleted} old file parts`); reload(); } catch (er) { toast(er.message, true); } };
  $('#csv').onclick = () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Team', 'Members', 'Email', 'Contact', 'Engine', 'Registered', 'Game', 'Game link'].map(q).join(',')]
      .concat(r.teams.map((t) => [t.name, t.members.join('; '), t.leadEmail, t.contact, t.engine, new Date(t.created).toISOString(), t.game && t.game.title, t.game && t.game.complete ? `${location.origin}${location.pathname}#/play/${t.game.id}` : ''].map(q).join(',')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); a.download = 'gamejam-teams.csv'; a.click();
  };
  $$('[data-act]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.id;
    try {
      if (b.dataset.act === 'hide') { await call('admin.hide', { pw, teamId: id, hidden: b.dataset.h === '1' }); toast('Updated'); }
      if (b.dataset.act === 'reset') { if (!confirm(`Make a new key for ${b.dataset.n}? The old key stops working.`)) return; const x = await call('admin.resetKey', { pw, teamId: id }); prompt(`New key for ${b.dataset.n} — send it to them:`, x.key); }
      if (b.dataset.act === 'del') { if (prompt(`Type DELETE to remove ${b.dataset.n} and their game forever.`) !== 'DELETE') return; await call('admin.deleteTeam', { pw, teamId: id }); toast('Team deleted'); }
      reload();
    } catch (er) { toast(er.message, true); }
  });
}

// shared gradient defs for inline SVGs
document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b0"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff9f1c"/></linearGradient></defs></svg>');

window.addEventListener('unhandledrejection', (e) => { if (e.reason instanceof ApiError) toast(e.reason.message, true); });
route();
