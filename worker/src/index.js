// Lift Log push server: sends a "rest's up" notification to your phone at a set time.
// Runs on Cloudflare Workers (free plan). One Durable Object per phone holds the next pending
// notification and fires it with an alarm. A separate Durable Object generates and keeps the
// VAPID key pair, so no secret ever has to be pasted anywhere.
// It stores only: the phone's push address, the time to notify and the notification text.

const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const MAX_DELAY_MS = 60 * 60 * 1000; // never schedule more than an hour ahead

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || '',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    const url = new URL(req.url);

    try {
      if (url.pathname === '/' && req.method === 'GET') return reply({ ok: true, app: 'liftlog-push' });

      if (url.pathname === '/vapid' && req.method === 'GET') {
        const keys = await keyStub(env).fetch('https://do/public').then((r) => r.json());
        return reply({ publicKey: keys.publicKey });
      }

      if ((url.pathname === '/schedule' || url.pathname === '/cancel' || url.pathname === '/test') && req.method === 'POST') {
        if (!allowed.includes(origin)) return reply({ error: 'origin not allowed' }, 403);
        const body = await req.json().catch(() => null);
        const sub = body && body.sub;
        if (!validSub(sub, env)) return reply({ error: 'bad subscription' }, 400);
        const id = env.TIMERS.idFromName('sub:' + (await sha256hex(sub.endpoint)));
        const stub = env.TIMERS.get(id);
        if (url.pathname === '/cancel') return reply(await stub.fetch('https://do/cancel', { method: 'POST' }).then((r) => r.json()));
        let at = Number(body.at);
        if (url.pathname === '/test') at = Date.now() + 3000;
        if (!Number.isFinite(at) || at > Date.now() + MAX_DELAY_MS) return reply({ error: 'bad time' }, 400);
        const job = {
          sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          at: Math.max(at, Date.now() + 500),
          title: String(body.title || 'Lift Log').slice(0, 80),
          body: String(body.body || (url.pathname === '/test' ? 'Notifications are working.' : 'Rest is over.')).slice(0, 200),
        };
        return reply(await stub.fetch('https://do/schedule', { method: 'POST', body: JSON.stringify(job) }).then((r) => r.json()));
      }
      return reply({ error: 'not found' }, 404);
    } catch (e) {
      return reply({ error: 'server error' }, 500);
    }
  },
};

const keyStub = (env) => env.TIMERS.get(env.TIMERS.idFromName('vapid-keys'));

function validSub(sub, env) {
  if (!sub || typeof sub.endpoint !== 'string' || !sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return false;
  let u;
  try { u = new URL(sub.endpoint); } catch { return false; }
  if (env.DEV_PUSH_HOST && u.host === env.DEV_PUSH_HOST) return true; // local testing only
  return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname));
}

export class PushTimer {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch(req) {
    const p = new URL(req.url).pathname;
    const st = this.state.storage;
    if (p === '/public' || p === '/private') {
      // only the 'vapid-keys' object answers these; the private key never leaves the Worker
      let k = await st.get('vapid');
      if (!k) {
        const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        k = { jwk: await crypto.subtle.exportKey('jwk', pair.privateKey), publicKey: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
        await st.put('vapid', k);
      }
      return Response.json(p === '/public' ? { publicKey: k.publicKey } : k);
    }
    if (p === '/schedule') {
      const job = await req.json();
      await st.put('job', job);
      await st.setAlarm(job.at);
      return Response.json({ ok: true, at: job.at });
    }
    if (p === '/cancel') {
      await st.deleteAlarm();
      await st.delete('job');
      return Response.json({ ok: true });
    }
    return Response.json({ error: 'not found' }, { status: 404 });
  }

  async alarm() {
    const job = await this.state.storage.get('job');
    if (!job) return;
    await this.state.storage.delete('job');
    const keys = await keyStub(this.env).fetch('https://do/private').then((r) => r.json());
    const res = await sendPush(job.sub, JSON.stringify({ title: job.title, body: job.body, tag: 'liftlog-rest' }), keys, this.env);
    // 404/410 = phone unsubscribed; other errors are not retried (a late rest alert is useless)
    if (!res.ok) console.log('push failed', res.status, await res.text().catch(() => ''));
  }
}

/* ---------- Web Push (RFC 8291 aes128gcm encryption + RFC 8292 VAPID) ---------- */
const enc = new TextEncoder();
function b64u(buf) { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
function concat(...parts) { const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; }
async function sha256hex(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8));
}

export async function encryptPayload(sub, payload) {
  const uaPublic = unb64u(sub.keys.p256dh), authSecret = unb64u(sub.keys.auth);
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plain = concat(enc.encode(payload), new Uint8Array([2])); // single record, 0x02 = last-record delimiter
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

async function vapidHeader(endpoint, keys, env) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'https://bendsparks.github.io/LiftLog/' })));
  const key = await crypto.subtle.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(header + '.' + claims));
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${keys.publicKey}`;
}

async function sendPush(sub, payload, keys, env) {
  const body = await encryptPayload(sub, payload);
  return fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint, keys, env),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '120',
      Urgency: 'high',
      Topic: 'liftlog-rest',
    },
    body,
  });
}
