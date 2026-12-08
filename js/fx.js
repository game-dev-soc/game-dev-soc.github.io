// Background effects: twinkling stars, snow, neon lightning and floating toy bricks.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('fx');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
let stars = [], snow = [], bolts = [];

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const n = Math.round((W * H) / 9000);
  stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .3, p: Math.random() * Math.PI * 2, s: Math.random() * .02 + .005, c: Math.random() < .2 ? '#ff7ae6' : Math.random() < .3 ? '#2ee6ff' : '#ffffff' }));
  snow = Array.from({ length: Math.round(n / 2.2) }, () => newFlake(true));
}
function newFlake(anywhere) {
  return { x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: Math.random() * 2.2 + .6, vy: Math.random() * .5 + .25, vx: Math.random() * .4 - .2, w: Math.random() * Math.PI * 2 };
}

function makeBolt() {
  // bolts live near the left/right edges so they frame the content like the poster
  const side = Math.random() < .5 ? 0 : 1;
  const x0 = side ? W - Math.random() * W * .22 : Math.random() * W * .22;
  const pts = [[x0, -10]];
  let x = x0, y = -10;
  const end = H * (.35 + Math.random() * .6);
  while (y < end) { y += 18 + Math.random() * 34; x += (Math.random() - .5) * 70; pts.push([x, y]); }
  const branches = [];
  for (let i = 2; i < pts.length - 1; i++) if (Math.random() < .3) {
    const b = [pts[i]]; let bx = pts[i][0], by = pts[i][1];
    for (let k = 0; k < 4; k++) { by += 14 + Math.random() * 20; bx += (Math.random() - .5) * 60 + (side ? -12 : 12); b.push([bx, by]); }
    branches.push(b);
  }
  return { pts, branches, life: 1, color: Math.random() < .5 ? '#ff2bd6' : Math.random() < .5 ? '#2ee6ff' : '#b14dff' };
}

function strokePath(pts, width, color, blur) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = blur;
  ctx.stroke();
}

let last = 0;
function frame(t) {
  const dt = Math.min(50, t - last); last = t;
  ctx.clearRect(0, 0, W, H);
  for (const s of stars) {
    s.p += s.s * dt * .06;
    ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(s.p));
    ctx.fillStyle = s.c;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = .85; ctx.fillStyle = '#fff';
  for (const f of snow) {
    f.w += .02; f.y += f.vy * dt * .06; f.x += (f.vx + Math.sin(f.w) * .3) * dt * .06;
    if (f.y > H + 10) Object.assign(f, newFlake(false));
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  if (Math.random() < .006 && bolts.length < 2) bolts.push(makeBolt());
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const b of bolts) {
    const flicker = b.life > .6 ? (Math.random() < .5 ? 1 : .4) : b.life;
    ctx.globalAlpha = flicker * .9;
    strokePath(b.pts, 7, b.color, 30);
    for (const br of b.branches) strokePath(br, 3, b.color, 18);
    ctx.globalAlpha = flicker;
    strokePath(b.pts, 2, '#ffffff', 8);
    b.life -= dt * .0018;
  }
  bolts = bolts.filter((b) => b.life > 0);
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  requestAnimationFrame(frame);
}

function drawStatic() {
  ctx.clearRect(0, 0, W, H);
  for (const s of stars) { ctx.globalAlpha = .6; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
}

function bricks() {
  const box = document.querySelector('.bricks');
  if (!box) return;
  const colors = ['#ff3355', '#ffd23f', '#ff2bd6', '#2e8bff', '#6dff5a', '#ff9f1c', '#b14dff'];
  const count = innerWidth < 700 ? 6 : 14;
  let html = '';
  for (let i = 0; i < count; i++) {
    const left = i % 2 ? 84 + Math.random() * 14 : Math.random() * 14;
    const top = Math.random() * 100;
    const w = 34 + Math.random() * 46;
    const far = Math.random() < .35;
    html += `<div class="brick" style="left:${left}%;top:${top}%;--w:${w}px;--c:${colors[i % colors.length]};--r:${(Math.random() * 60 - 30).toFixed(0)}deg;--d:${(6 + Math.random() * 7).toFixed(1)}s;--o:${far ? .45 : .85};--b:${far ? 2 : 0}px"></div>`;
  }
  box.innerHTML = html;
}

resize();
bricks();
addEventListener('resize', () => { resize(); if (reduce) drawStatic(); });
if (reduce) drawStatic(); else requestAnimationFrame(frame);
