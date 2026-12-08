// Encrypted API client. Every request body is encrypted to the server's public key
// (ECDH P-256 + HKDF-SHA256 + AES-256-GCM), and every response is encrypted back.
const te = new TextEncoder();
const td = new TextDecoder();
const AAD_REQ = te.encode('gamejam-req');
const AAD_RES = te.encode('gamejam-res');
const INFO = te.encode('gamejam-v1');

const cfg = () => (globalThis.JAM_CONFIG || {});

export class ApiError extends Error {
  constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}

function b64decode(s) {
  const bin = atob(String(s).trim());
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

let serverKeyP = null;
function serverKey() {
  if (!serverKeyP) {
    const k = cfg().SERVER_PUBLIC_KEY;
    if (!k || k.includes('PASTE')) throw new ApiError('The site is not configured yet (SERVER_PUBLIC_KEY missing in js/config.js).');
    serverKeyP = crypto.subtle.importKey('raw', b64decode(k), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  }
  return serverKeyP;
}

function randHex(n) {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function seal(header, payload) {
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const epk = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await serverKey() }, eph.privateKey, 256);
  const ikm = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: epk, info: INFO }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const h = te.encode(JSON.stringify(header));
  const plen = payload ? payload.byteLength : 0;
  const pt = new Uint8Array(4 + h.length + plen);
  new DataView(pt.buffer).setUint32(0, h.length);
  pt.set(h, 4);
  if (payload) pt.set(payload instanceof Uint8Array ? payload : new Uint8Array(payload), 4 + h.length);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD_REQ }, key, pt));
  const body = new Uint8Array(1 + 65 + 12 + ct.length);
  body[0] = 1; body.set(epk, 1); body.set(iv, 66); body.set(ct, 78);
  return { body, key };
}

export async function call(action, data = {}, payload = null) {
  const base = String(cfg().API_URL || '').replace(/\/+$/, '');
  if (!base || base.includes('PASTE')) throw new ApiError('The site is not configured yet (API_URL missing in js/config.js).');
  const { body, key } = await seal({ a: action, t: Date.now(), n: randHex(12), d: data }, payload);
  let res;
  try {
    // text/plain keeps this a "simple" CORS request: no extra preflight request, which halves usage.
    res = await fetch(base + '/api', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
  } catch (e) {
    throw new ApiError('Could not reach the server. Check your internet connection.', { network: true });
  }
  const type = res.headers.get('content-type') || '';
  if (!type.includes('octet-stream')) {
    let msg = `Server error (${res.status})`;
    try { const j = await res.json(); if (j.error) msg = j.error; } catch { /* ignore */ }
    throw new ApiError(msg, { status: res.status, retry: res.status === 429 || res.status >= 500 });
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  let obj;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12), additionalData: AAD_RES }, key, buf.subarray(12));
    obj = JSON.parse(td.decode(pt));
  } catch {
    throw new ApiError('Could not read the server reply.');
  }
  if (!obj.ok) throw new ApiError(obj.error || 'Something went wrong.', { retry: !!obj.retry });
  return obj;
}

export async function callWithRetry(action, data, payload, tries = 4) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await call(action, data, payload); } catch (e) {
      last = e;
      if (!(e.network || e.retry)) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1) + Math.random() * 1000));
    }
  }
  throw last;
}
