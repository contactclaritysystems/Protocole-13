create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique);
create function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(nullif(current_setting('request.jwt.claim.sub',true),''), nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'),'')::uuid $$;
grant usage on schema public to anon, authenticated, service_role;
create publication supabase_realtime;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','a@test.fr'),('00000000-0000-0000-0000-00000000000b','b@test.fr'),('00000000-0000-0000-0000-00000000000c','intrus@test.fr');
