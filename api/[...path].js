const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const { sendMail, welcomeEmail, resetEmail, changedEmail } = require('./_mail.js');

/* Env is read lazily so the same file runs on Vercel (env at load) and Cloudflare Workers (env arrives per request). */
let db;
const sql = (...a) => (db ||= neon(process.env.DATABASE_URL || 'postgres://x:x@localhost/x'))(...a);
const secret = () => process.env.AUTH_SECRET || '';
const MEDIA_MIMES = ['image/jpeg', 'audio/webm', 'audio/mp4', 'audio/ogg'];
const REPORT_REASONS = ['Harassment or bullying', 'Spam or scam', 'Inappropriate photos or messages', 'Fake account or impersonation', 'Other'];
const ALERT_KINDS = ['flood', 'landslide', 'fire', 'accident', 'medical', 'robbery', 'emergency'];
const KIND_TEXT = { flood: 'Flood', landslide: 'Landslide', fire: 'Fire', accident: 'Accident', medical: 'Medical emergency', robbery: 'Robbery', emergency: 'Emergency' };
const RADIUS_KM = 15;          // only people within this distance are told about an alert
const CONFIRM_AT = 3;          // an alert shows as Confirmed once this many nearby residents confirm it
const km = (aLat, aLng, bLat, bLng) => {
  const r = Math.PI / 180, x = Math.sin((bLat - aLat) * r / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin((bLng - aLng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
};
const statusOf = a => a.resolved_at ? 'resolved'
  : (a.official || (a.confirms >= CONFIRM_AT && a.confirms > a.denies)) ? 'confirmed'
  : (a.denies >= CONFIRM_AT && a.denies > a.confirms) ? 'disputed' : 'unconfirmed';
let ready;
const init = () => (ready ||= (async () => {
  await sql`create table if not exists users(id serial primary key, username text unique not null, pass text not null, share_loc boolean not null default false, lat double precision, lng double precision, loc_at timestamptz, created_at timestamptz not null default now())`;
  await sql`create table if not exists friends(id serial primary key, a int not null references users(id) on delete cascade, b int not null references users(id) on delete cascade, status text not null default 'pending', unique(a,b))`;
  await sql`create table if not exists messages(id bigserial primary key, from_id int not null references users(id) on delete cascade, to_id int not null references users(id) on delete cascade, body text not null, read boolean not null default false, created_at timestamptz not null default now())`;
  await sql`create index if not exists messages_pair on messages(to_id, from_id, id)`;
  await sql`create table if not exists alerts(id serial primary key, user_id int not null references users(id) on delete cascade, username text not null, kind text not null, note text, lat double precision not null, lng double precision not null, active boolean not null default true, created_at timestamptz not null default now(), ended_at timestamptz)`;
  await sql`alter table users add column if not exists email text`;
  await sql`alter table users add column if not exists avatar_id int`;
  await sql`create unique index if not exists users_email_key on users(lower(email)) where email is not null`;
  await sql`alter table messages add column if not exists kind text not null default 'text'`;
  await sql`alter table messages add column if not exists media_id int`;
  await sql`alter table alerts add column if not exists media_ids int[]`;
  await sql`create table if not exists blocks(blocker int not null references users(id) on delete cascade, blocked int not null references users(id) on delete cascade, created_at timestamptz not null default now(), primary key(blocker, blocked))`;
  await sql`create table if not exists reports(id serial primary key, reporter int not null references users(id) on delete cascade, reported int not null references users(id) on delete cascade, reason text not null, details text, created_at timestamptz not null default now())`;
  await sql`alter table alerts add column if not exists resolved_at timestamptz`;
  await sql`alter table alerts add column if not exists official boolean not null default false`;
  await sql`create table if not exists alert_votes(alert_id int not null references alerts(id) on delete cascade, user_id int not null references users(id) on delete cascade, vote text not null, created_at timestamptz not null default now(), primary key(alert_id, user_id))`;
  await sql`create table if not exists safe_checks(alert_id int not null references alerts(id) on delete cascade, user_id int not null references users(id) on delete cascade, created_at timestamptz not null default now(), primary key(alert_id, user_id))`;
  await sql`create table if not exists password_resets(id serial primary key, user_id int not null references users(id) on delete cascade, token_hash text not null unique, expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now())`;
  await sql`create table if not exists mod_tries(id serial primary key, ip text not null, at timestamptz not null default now())`;
  await sql`create table if not exists media(id serial primary key, owner int not null, mime text not null, data text not null, created_at timestamptz not null default now())`;
})().catch(e => { ready = null; throw e; }));

const hash = pw => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 64).toString('hex'); };
const check = (pw, st) => { const [s, h] = st.split(':'); return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(pw, s, 64)); };
const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');
const mac = b => crypto.createHmac('sha256', secret()).update(b).digest('base64url');
const sign = p => { const b = Buffer.from(JSON.stringify(p)).toString('base64url'); return b + '.' + mac(b); };
const verify = t => {
  try {
    const [b, s] = t.split('.'); const e = mac(b);
    if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
    const p = JSON.parse(Buffer.from(b, 'base64url')); return p.exp > Date.now() ? p : null;
  } catch { return null; }
};

module.exports = async (req, res) => {
  const send = (c, d) => res.status(c).json(d);
  try {
    if (!process.env.DATABASE_URL || !secret()) return send(500, { error: 'Server is missing DATABASE_URL or AUTH_SECRET' });
    await init();
    const url = new URL(req.url, 'http://x');
    const route = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '').replace(/^(friends|location|alerts|mod)-/, '$1/');
    const q = url.searchParams, m = req.method;
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const str = (v, n) => String(v ?? '').trim().slice(0, n);
    const appUrl = () => (process.env.APP_URL || `${/^(localhost|127\.)/.test(req.headers.host || '') ? 'http' : 'https'}://${req.headers.host}`).replace(/\/$/, '');

    if (m === 'POST' && (route === 'register' || route === 'login')) {
      const u = str(b.username, 254).toLowerCase(), pw = String(b.password || '');
      if (pw.length > 100) return send(401, { error: 'Wrong username or password' });
      if (route === 'register') {
        const email = str(b.email, 254).toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(u)) return send(400, { error: 'Username: 3 to 20 letters, numbers or underscores' });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(400, { error: 'Enter a valid email address' });
        if (pw.length < 6) return send(400, { error: 'Password must be at least 6 characters' });
        const r = await sql`insert into users(username, email, pass, share_loc) values(${u}, ${email}, ${hash(pw)}, false) on conflict do nothing returning id`;
        if (!r.length) {
          const mailTaken = (await sql`select 1 from users where lower(email)=${email}`).length > 0;
          return send(409, { error: mailTaken ? 'That email is already registered' : 'That username is taken' });
        }
        // Welcome email. A mail failure must never block sign-up.
        try { await sendMail({ to: email, ...welcomeEmail({ username: u, url: appUrl() }) }); } catch (e) { console.error('[mail] welcome failed', e.message); }
        return send(200, { token: sign({ id: r[0].id, exp: Date.now() + 30 * 864e5 }) });
      }
      // Slow down password guessing: failed tries are counted per IP address, and per account from that address.
      const ip = str(String(req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip'] || 'local').split(',')[0], 64);
      const who = `login:${ip}:`, key = who + u;
      const tries = (await sql`select count(*) filter (where ip=${key})::int as account, count(*)::int as total from mod_tries where starts_with(ip, ${who}) and at > now() - interval '15 minutes'`)[0];
      if (tries.account >= 8 || tries.total >= 40) return send(429, { error: 'Too many attempts. Try again in 15 minutes.' });
      // log in with either the username or the email
      const r = u.includes('@') ? await sql`select id, pass from users where lower(email)=${u}` : await sql`select id, pass from users where username=${u}`;
      if (!r.length || !check(pw, r[0].pass)) {
        await sql`insert into mod_tries(ip) values(${key})`;
        return send(401, { error: 'Wrong username or password' });
      }
      return send(200, { token: sign({ id: r[0].id, exp: Date.now() + 30 * 864e5 }) });
    }

    /* Forgot password: always answers the same way, so nobody can use it to find out which emails have accounts. */
    if (m === 'POST' && route === 'forgot') {
      const email = str(b.email, 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return send(400, { error: 'Enter a valid email address' });
      if (!process.env.RESEND_API_KEY) return send(400, { error: 'Password reset email is not set up on this server.' });
      const u = await sql`select id, username from users where lower(email)=${email}`;
      if (u.length && (await sql`select count(*)::int as n from password_resets where user_id=${u[0].id} and created_at > now() - interval '1 hour'`)[0].n < 3) {
        const raw = crypto.randomBytes(32).toString('base64url');
        await sql`insert into password_resets(user_id, token_hash, expires_at) values(${u[0].id}, ${sha(raw)}, now() + interval '1 hour')`;
        try { await sendMail({ to: email, ...resetEmail({ username: u[0].username, url: `${appUrl()}/?reset=${raw}` }) }); } catch (e) { console.error('[mail] reset failed', e.message); }
      }
      return send(200, { ok: 1 });
    }
    /* Reset password: the link works once (the update below claims it atomically) and expires after an hour. */
    if (m === 'POST' && route === 'reset') {
      const pw = String(b.password || '');
      if (pw.length < 6 || pw.length > 100) return send(400, { error: 'Password must be at least 6 characters' });
      const c = await sql`update password_resets set used_at=now() where token_hash=${sha(b.token || '')} and used_at is null and expires_at > now() returning user_id`;
      if (!c.length) return send(400, { error: 'This reset link is invalid or has expired. Request a new one.' });
      const uid = c[0].user_id;
      await sql`update users set pass=${hash(pw)} where id=${uid}`;
      await sql`update password_resets set used_at=now() where user_id=${uid} and used_at is null`;
      const u = (await sql`select username, email from users where id=${uid}`)[0];
      if (u && u.email) { try { await sendMail({ to: u.email, ...changedEmail({ username: u.username, url: appUrl() }) }); } catch (e) { console.error('[mail] changed failed', e.message); } }
      return send(200, { token: sign({ id: uid, exp: Date.now() + 30 * 864e5 }) });
    }

    /* Moderator login: one shared password in MOD_PASSWORD. Attempts are counted per IP so it cannot be guessed quickly. */
    if (m === 'POST' && route === 'mod/login') {
      const want = process.env.MOD_PASSWORD || '';
      if (!want) return send(503, { error: 'Moderator access is not set up on this server.' });
      const ip = str(String(req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip'] || 'local').split(',')[0], 64);
      if ((await sql`select count(*)::int as n from mod_tries where ip=${ip} and at > now() - interval '15 minutes'`)[0].n >= 8) return send(429, { error: 'Too many attempts. Try again in 15 minutes.' });
      const d = s => crypto.createHash('sha256').update(String(s)).digest();
      if (!crypto.timingSafeEqual(d(b.password || ''), d(want))) { await sql`insert into mod_tries(ip) values(${ip})`; return send(401, { error: 'Wrong password' }); }
      return send(200, { token: sign({ mod: true, exp: Date.now() + 8 * 36e5 }) });
    }

    const tok = verify((req.headers.authorization || '').slice(7));
    if (!tok) return send(401, { error: 'Log in to continue' });

    /* Moderator tools: need a moderator token, which ordinary user tokens can never be. */
    if (route.startsWith('mod/')) {
      if (!tok.mod) return send(401, { error: 'Moderator login needed' });
      const aid = parseInt(b.id) || 0;
      if (route === 'mod/alerts' && m === 'GET') {
        const rows = await sql`select a.id, a.kind, a.note, a.lat, a.lng, a.created_at, a.resolved_at, a.official,
            (select count(*) from alert_votes v where v.alert_id=a.id and v.vote='confirm')::int as confirms,
            (select count(*) from alert_votes v where v.alert_id=a.id and v.vote='deny')::int as denies
          from alerts a where a.active and a.created_at > now() - interval '24 hours' order by a.created_at desc limit 100`;
        return send(200, rows.map(a => ({ ...a, status: statusOf(a) })));
      }
      if (route === 'mod/official' && m === 'POST') { await sql`update alerts set official=${b.official !== false} where id=${aid}`; return send(200, { ok: 1 }); }
      if (route === 'mod/resolve' && m === 'POST') { await sql`update alerts set resolved_at=now() where id=${aid} and resolved_at is null`; return send(200, { ok: 1 }); }
      if (route === 'mod/remove' && m === 'POST') { await sql`update alerts set active=false, ended_at=now() where id=${aid}`; return send(200, { ok: 1 }); }
      return send(404, { error: 'Not found' });
    }
    if (!tok.id) return send(401, { error: 'Log in to continue' });
    const me = tok.id;
    const isFriend = async id => (await sql`select 1 from friends where status='accepted' and ((a=${me} and b=${id}) or (a=${id} and b=${me}))`).length > 0;

    if (route === 'me') {
      const r = await sql`select id, username, email, share_loc, avatar_id from users where id=${me}`;
      return r.length ? send(200, r[0]) : send(401, { error: 'Log in to continue' });
    }

    if (route === 'users') {
      const s = str(q.get('q'), 20).toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!s) return send(200, []);
      return send(200, await sql`select u.id, u.username, u.avatar_id, exists(select 1 from blocks where blocker=${me} and blocked=u.id) as blocked from users u
        where u.username like ${s + '%'} and u.id<>${me} and not exists(select 1 from blocks where blocker=u.id and blocked=${me}) order by u.username limit 8`);
    }

    if (route === 'friends' && m === 'GET') {
      const [friends, incoming, outgoing] = await Promise.all([
        sql`select u.id, u.username, u.avatar_id,
              case when u.share_loc then u.lat end as lat, case when u.share_loc then u.lng end as lng, case when u.share_loc then u.loc_at end as loc_at,
              (select count(*) from messages m where m.from_id=u.id and m.to_id=${me} and not m.read)::int as unread,
              (select row_to_json(l) from (select m.body, m.kind, m.from_id, m.created_at from messages m where (m.from_id=u.id and m.to_id=${me}) or (m.from_id=${me} and m.to_id=u.id) order by m.id desc limit 1) l) as last
            from friends f join users u on u.id = case when f.a=${me} then f.b else f.a end
            where (f.a=${me} or f.b=${me}) and f.status='accepted' order by u.username`,
        sql`select f.id, u.username, u.avatar_id from friends f join users u on u.id=f.a where f.b=${me} and f.status='pending'`,
        sql`select f.id, u.username, u.avatar_id from friends f join users u on u.id=f.b where f.a=${me} and f.status='pending'`
      ]);
      return send(200, { friends, incoming, outgoing });
    }

    if (route === 'friends/request' && m === 'POST') {
      const tid = parseInt(b.id);
      if (!tid || tid === me) return send(400, { error: 'Pick someone else' });
      if (!(await sql`select id from users where id=${tid}`).length) return send(404, { error: 'User not found' });
      if ((await sql`select 1 from blocks where (blocker=${me} and blocked=${tid}) or (blocker=${tid} and blocked=${me})`).length) return send(403, { error: 'You cannot add this user.' });
      const ex = await sql`select id, a, status from friends where (a=${me} and b=${tid}) or (a=${tid} and b=${me})`;
      if (ex.length) {
        const f = ex[0];
        if (f.status === 'pending' && f.a === tid) { await sql`update friends set status='accepted' where id=${f.id}`; return send(200, { ok: 1 }); }
        return send(409, { error: f.status === 'accepted' ? 'Already friends' : 'Request already sent' });
      }
      await sql`insert into friends(a, b) values(${me}, ${tid})`;
      return send(200, { ok: 1 });
    }

    if (route === 'friends/respond' && m === 'POST') {
      const id = parseInt(b.id);
      if (!id) return send(400, { error: 'Bad request' });
      if (b.accept) await sql`update friends set status='accepted' where id=${id} and b=${me} and status='pending'`;
      else await sql`delete from friends where id=${id} and b=${me} and status='pending'`;
      return send(200, { ok: 1 });
    }

    if (route === 'block' && m === 'POST') {
      const tid = parseInt(b.id);
      if (!tid || tid === me) return send(400, { error: 'Pick someone else' });
      if (b.block === false) { await sql`delete from blocks where blocker=${me} and blocked=${tid}`; return send(200, { ok: 1 }); }
      if (!(await sql`select id from users where id=${tid}`).length) return send(404, { error: 'User not found' });
      await sql`insert into blocks(blocker, blocked) values(${me}, ${tid}) on conflict do nothing`;
      await sql`delete from friends where (a=${me} and b=${tid}) or (a=${tid} and b=${me})`;
      return send(200, { ok: 1 });
    }

    if (route === 'report' && m === 'POST') {
      const tid = parseInt(b.id), reason = String(b.reason || '');
      if (!tid || tid === me || !REPORT_REASONS.includes(reason)) return send(400, { error: 'Pick a reason for the report.' });
      if (!(await sql`select id from users where id=${tid}`).length) return send(404, { error: 'User not found' });
      if ((await sql`select count(*)::int as n from reports where reporter=${me} and created_at > now() - interval '1 hour'`)[0].n >= 10) return send(429, { error: 'Too many reports. Try again later.' });
      await sql`insert into reports(reporter, reported, reason, details) values(${me}, ${tid}, ${reason}, ${str(b.details, 300) || null})`;
      return send(200, { ok: 1 });
    }

    if (route === 'messages' && m === 'GET') {
      const w = parseInt(q.get('with')), after = parseInt(q.get('after')) || 0;
      if (!w || !(await isFriend(w))) return send(403, { error: 'You can only message friends' });
      const rows = await sql`select * from (select id, from_id, body, kind, media_id, created_at from messages where ((from_id=${me} and to_id=${w}) or (from_id=${w} and to_id=${me})) and id>${after} order by id desc limit 200) t order by id`;
      await sql`update messages set read=true where from_id=${w} and to_id=${me} and not read`;
      return send(200, rows);
    }

    if (route === 'messages' && m === 'POST') {
      const to = parseInt(b.to), body = str(b.body, 1000), md = b.media;
      if (!to || (!body && !md) || !(await isFriend(to))) return send(403, { error: 'You can only message friends' });
      if (md) {
        const mime = String(md.mime || ''), data = String(md.data || '');
        if (!MEDIA_MIMES.includes(mime) || !data || data.length > 2.6e6 || !/^[A-Za-z0-9+/=]+$/.test(data)) return send(400, { error: 'That file cannot be sent.' });
        const [row] = await sql`insert into media(owner, mime, data) values(${me}, ${mime}, ${data}) returning id`;
        await sql`insert into messages(from_id, to_id, body, kind, media_id) values(${me}, ${to}, '', ${mime.startsWith('image') ? 'image' : 'audio'}, ${row.id})`;
        return send(200, { ok: 1 });
      }
      await sql`insert into messages(from_id, to_id, body) values(${me}, ${to}, ${body})`;
      return send(200, { ok: 1 });
    }

    if (route === 'media' && m === 'GET') {
      const r = await sql`select md.mime, md.data from media md where md.id=${parseInt(q.get('id')) || 0} and (
        exists(select 1 from users au where au.avatar_id=md.id)
        or exists(select 1 from messages ms where ms.media_id=md.id and (ms.from_id=${me} or ms.to_id=${me}))
        or exists(select 1 from alerts al where md.id = any(al.media_ids) and (al.user_id=${me} or (al.active and al.created_at > now() - interval '6 hours'))))`;
      return r.length ? send(200, r[0]) : send(404, { error: 'Not found' });
    }

    if (route === 'avatar' && m === 'POST') {
      const old = (await sql`select avatar_id from users where id=${me}`)[0]?.avatar_id;
      let id = null;
      if (!b.remove) {
        const data = String(b.data || '');
        if (!data || data.length > 4e5 || !/^[A-Za-z0-9+/=]+$/.test(data)) return send(400, { error: 'That photo cannot be used.' });
        id = (await sql`insert into media(owner, mime, data) values(${me}, 'image/jpeg', ${data}) returning id`)[0].id;
      }
      await sql`update users set avatar_id=${id} where id=${me}`;
      if (old) await sql`delete from media where id=${old} and owner=${me}`;
      return send(200, { avatar_id: id });
    }

    if (route === 'location' && m === 'POST') {
      const lat = Number(b.lat), lng = Number(b.lng);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return send(400, { error: 'Bad location' });
      await sql`update users set share_loc=true, lat=${lat}, lng=${lng}, loc_at=now() where id=${me}`;
      return send(200, { ok: 1 });
    }
    if (route === 'location/off' && m === 'POST') {
      await sql`update users set share_loc=false, lat=null, lng=null, loc_at=null where id=${me}`;
      return send(200, { ok: 1 });
    }

    /* A position the caller sent along with the request, or null. */
    const here = () => {
      const lat = Number(b.lat ?? q.get('lat')), lng = Number(b.lng ?? q.get('lng'));
      return (b.lat ?? q.get('lat')) != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
    };
    /* An alert the caller can act on: live (not removed, under 6 hours old, not resolved) and within RADIUS_KM of them. */
    const nearbyLive = async (id, p) => {
      const r = await sql`select id, kind, lat, lng, user_id from alerts where id=${id} and active and resolved_at is null and created_at > now() - interval '6 hours'`;
      if (!r.length) return { err: [404, 'That alert is no longer active.'] };
      if (!p) return { err: [400, 'Turn on location to do this.'] };
      if (km(p.lat, p.lng, r[0].lat, r[0].lng) > RADIUS_KM) return { err: [403, `You can only do this within ${RADIUS_KM} km of the alert.`] };
      return { a: r[0] };
    };

    if (route === 'alerts' && m === 'GET') {
      const p = here();
      if (q.get('lat') && !p) return send(400, { error: 'Bad location' });
      const rows = await sql`select a.id, a.kind, a.note, a.media_ids, a.lat, a.lng, a.created_at, a.resolved_at, a.official, a.user_id=${me} as mine,
          (select count(*) from alert_votes v where v.alert_id=a.id and v.vote='confirm')::int as confirms,
          (select count(*) from alert_votes v where v.alert_id=a.id and v.vote='deny')::int as denies,
          (select vote from alert_votes v where v.alert_id=a.id and v.user_id=${me}) as my_vote,
          exists(select 1 from safe_checks s where s.alert_id=a.id and s.user_id=${me}) as safe_sent
        from alerts a
        where a.active and a.created_at > now() - interval '6 hours' and (a.resolved_at is null or a.resolved_at > now() - interval '1 hour')
        order by a.created_at desc limit 200`;
      // Only people within RADIUS_KM are told. Without a position you only see your own alerts.
      const out = [];
      for (const a of rows) {
        const d = p ? km(p.lat, p.lng, a.lat, a.lng) : null;
        if (!a.mine && (d == null || d > RADIUS_KM)) continue;
        out.push({ ...a, km: d, status: statusOf(a) });
      }
      return send(200, out.slice(0, 50));
    }

    if (route === 'alerts' && m === 'POST') {
      const lat = Number(b.lat), lng = Number(b.lng), kind = ALERT_KINDS.includes(b.kind) ? b.kind : 'emergency', note = str(b.note, 140);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return send(400, { error: 'Bad location' });
      const n = await sql`select count(*)::int as n from alerts where user_id=${me} and created_at > now() - interval '10 minutes'`;
      if (n[0].n >= 3) return send(429, { error: 'You can send 3 alerts every 10 minutes. Wait a few minutes.' });
      const photos = Array.isArray(b.photos) ? b.photos : [];
      if (photos.length > 3 || !photos.every(d => typeof d === 'string' && d.length <= 1.2e6 && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(d))) return send(400, { error: 'Those photos cannot be sent. Try fewer or smaller ones.' });
      const ids = [];
      for (const data of photos) ids.push((await sql`insert into media(owner, mime, data) values(${me}, 'image/jpeg', ${data}) returning id`)[0].id);
      const u = await sql`select username from users where id=${me}`;
      await sql`insert into alerts(user_id, username, kind, note, lat, lng, media_ids) values(${me}, ${u[0].username}, ${kind}, ${note || null}, ${lat}, ${lng}, ${ids})`;
      return send(200, { ok: 1 });
    }

    // The reporter marks their own alert Resolved. It then shows as Resolved (and "All clear") for an hour, then disappears.
    if ((route === 'alerts/resolve' || route === 'alerts/stop') && m === 'POST') {
      await sql`update alerts set resolved_at=now() where id=${parseInt(b.id) || 0} and user_id=${me} and resolved_at is null`;
      return send(200, { ok: 1 });
    }

    // "I can confirm" / "Not true": only residents within RADIUS_KM, never the reporter, one vote each (changeable).
    if (route === 'alerts/vote' && m === 'POST') {
      const vote = b.vote === 'confirm' || b.vote === 'deny' ? b.vote : null;
      if (!vote) return send(400, { error: 'Bad request' });
      const { a, err } = await nearbyLive(parseInt(b.id) || 0, here());
      if (err) return send(err[0], { error: err[1] });
      if (a.user_id === me) return send(403, { error: 'You cannot confirm your own alert.' });
      await sql`insert into alert_votes(alert_id, user_id, vote) values(${a.id}, ${me}, ${vote}) on conflict (alert_id, user_id) do update set vote=excluded.vote, created_at=now()`;
      const c = (await sql`select (count(*) filter (where vote='confirm'))::int as confirms, (count(*) filter (where vote='deny'))::int as denies from alert_votes where alert_id=${a.id}`)[0];
      const off = (await sql`select official from alerts where id=${a.id}`)[0].official;
      return send(200, { ...c, my_vote: vote, status: statusOf({ ...c, official: off }) });
    }

    // "Are you safe?": one tap tells every friend in your circle that you are safe. Sent once per alert.
    if (route === 'alerts/safe' && m === 'POST') {
      const { a, err } = await nearbyLive(parseInt(b.id) || 0, here());
      if (err) return send(err[0], { error: err[1] });
      const ins = await sql`insert into safe_checks(alert_id, user_id) values(${a.id}, ${me}) on conflict do nothing returning alert_id`;
      if (!ins.length) return send(200, { ok: 1, already: true, sent: 0 });
      const fr = await sql`select case when a=${me} then b else a end as id from friends where status='accepted' and (a=${me} or b=${me})`;
      const ids = fr.map(f => f.id);
      if (ids.length) await sql`insert into messages(from_id, to_id, body, kind) select ${me}::int, x, ${`I\u2019m safe. ${KIND_TEXT[a.kind] || 'An alert'} was reported near me.`}::text, 'safe' from unnest(${ids}::int[]) as x`;
      return send(200, { ok: 1, sent: ids.length });
    }

    return send(404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    return send(500, { error: 'Server error. Try again.' });
  }
};
