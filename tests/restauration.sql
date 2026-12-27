\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on
\set j `cat /tmp/p13export.json`
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','ana@neuf.fr'),('00000000-0000-0000-0000-0000000000b1','bob@neuf.fr');
insert into projets(id,titre) values ('90000000-0000-0000-0000-000000000000','Neuf');
insert into membres values ('90000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000a1','Ana'),('90000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000b1','Bob');
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
select restaurer_projet('90000000-0000-0000-0000-000000000000', :'j'::jsonb);
with n as (select exporter_projet('90000000-0000-0000-0000-000000000000') x), o as (select :'j'::jsonb x)
select k, (select jsonb_agg(e - 'projet_id' - 'auteur' - 'cree_par' - 'modifie_par' order by e->>'id', e->>'entite_id') from n, jsonb_array_elements(n.x->k) e)
  = (select jsonb_agg(e - 'projet_id' - 'auteur' - 'cree_par' - 'modifie_par' order by e->>'id', e->>'entite_id') from o, jsonb_array_elements(o.x->k) e) as identique
from unnest(array['entites','entites_privees','liens','revisions','discussions','messages']) k;
select m.nom, count(*) from revisions r join membres m on m.user_id=r.auteur group by 1 order by 1;
