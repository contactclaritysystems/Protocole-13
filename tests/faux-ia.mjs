// Fait tourner la vraie fonction avis-ia sous Node, face à une fausse API Anthropic qui garde ce qu'elle reçoit
import http from 'node:http'; import crypto from 'node:crypto'; import fs from 'node:fs';
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), x = b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ role: 'service_role', exp: 4e9 });
const service = x + '.' + crypto.createHmac('sha256', 'secret-de-test-secret-de-test-32car').update(x).digest('base64url');
const E = { SUPABASE_URL: 'http://localhost:3998', SUPABASE_ANON_KEY: 'sb_publishable_test', SUPABASE_SERVICE_ROLE_KEY: service, ANTHROPIC_API_KEY: 'cle-de-test', ANTHROPIC_URL: 'http://localhost:3997' };
let traiter; globalThis.Deno = { env: { get: (n) => E[n] }, serve: (f) => { traiter = f; } };
await import('../supabase/functions/avis-ia/index.ts');
http.createServer(async (q, r) => { const l = []; for await (const c of q) l.push(c); const a = await traiter(new Request('http://x/', { method: q.method, headers: { authorization: q.headers.authorization ?? '', 'content-type': 'application/json' }, body: q.method === 'POST' ? Buffer.concat(l) : undefined })); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(await a.text()); }).listen(3996);
http.createServer(async (q, r) => { const l = []; for await (const c of q) l.push(c); const t = Buffer.concat(l).toString(); fs.writeFileSync('/tmp/envoye.json', t);
  await new Promise((f) => setTimeout(f, 1500));
  if (t.includes('PANNE')) { r.writeHead(529); return r.end('{}'); }
  const coupe = t.includes('COUPEE');
  r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ stop_reason: coupe ? 'max_tokens' : 'end_turn', usage: { input_tokens: 20000, output_tokens: 3000 }, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: coupe ? '{"ver' : JSON.stringify({ verdict: 'Elle est claire, mais trop parfaite pour qu’on s’y attache.', note: 3, bien: ['On comprend son rôle tout de suite.'], pas_bien: [{ point: 'Elle réussit tout du premier coup. Du coup, on n’a jamais peur pour elle et on s’ennuie vite.', idees: ['Elle fait confiance à un inconnu qui ment. À cause de lui, un de ses amis est enlevé, et elle doit réparer son erreur.', 'Son pouvoir la fait vieillir un peu à chaque usage.'] }], manque: [{ point: 'Une peur qu’on comprend tout de suite.', idees: ['Elle a peur du silence, et son pouvoir fige tous les sons.'] }], idee: 'Elle fait rire tout le monde, sauf quand elle utilise son pouvoir.', a_faire: 'Écrire en une phrase ce qui lui fait peur.' }) }] })); }).listen(3997);
