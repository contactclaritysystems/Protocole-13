// Imite l'authentification de Supabase pour les tests ; la base et les règles d'accès sont réelles.
import http from 'node:http'; import crypto from 'node:crypto';
const U = { 'a@test.fr': '00000000-0000-0000-0000-00000000000a', 'b@test.fr': '00000000-0000-0000-0000-00000000000b', 'intrus@test.fr': '00000000-0000-0000-0000-00000000000c' };
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jeton = (id) => { const x = b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: id, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }); return x + '.' + crypto.createHmac('sha256', 'secret-de-test-secret-de-test-32car').update(x).digest('base64url'); };
http.createServer(async (q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, range, x-supabase-api-version', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  let c = ''; for await (const x of q) c += x;
  if (q.url.startsWith('/auth/v1/token')) { const { email, password } = JSON.parse(c), id = U[email]; if (!id || password !== 'mot-de-passe-test') { r.writeHead(400, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ code: 'invalid_credentials', msg: 'Invalid login credentials' })); } r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end(JSON.stringify({ access_token: jeton(id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'x', user: { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' } })); }
  if (q.url.startsWith('/rest/v1')) { const h = { ...q.headers }; delete h.host; delete h['content-length']; if (!/^Bearer ey/.test(h.authorization ?? '')) delete h.authorization; const p = http.request({ port: 3999, path: q.url.slice(8), method: q.method, headers: c ? { ...h, 'content-length': Buffer.byteLength(c) } : h }, (x) => { const k = { ...x.headers }; for (const n of Object.keys(k)) if (n.startsWith('access-control')) delete k[n]; r.writeHead(x.statusCode, { ...k, ...cors }); x.pipe(r); }); return p.end(c); }
  r.writeHead(q.url.startsWith('/auth') ? 204 : 404, cors); r.end();
}).listen(3998);
