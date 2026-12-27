\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
create function public.t_refuse(q text, attendu text) returns text language plpgsql as $$
begin execute q; raise exception 'AURAIT DU ETRE REFUSE: %', q;
exception when others then if sqlerrm like 'AURAIT%' or sqlerrm not like '%'||attendu||'%' then raise exception 'mauvais refus: % / %', sqlerrm, q; end if; return 'refus ok : '||attendu; end $$;
insert into projets(id,titre) values ('10000000-0000-0000-0000-000000000000','Test'),('30000000-0000-0000-0000-000000000000','Autre');
insert into membres values ('10000000-0000-0000-0000-000000000000',:'A','Ana'),('10000000-0000-0000-0000-000000000000',:'B','Bob'),('30000000-0000-0000-0000-000000000000',:'C','Intrus');
set role authenticated; select set_config('request.jwt.claim.sub',:'A',false);
select id as s from creer_fiche('10000000-0000-0000-0000-000000000000','saison','{"titre":"Saison 1"}') \gset
select id as ch from creer_fiche('10000000-0000-0000-0000-000000000000','chapitre',jsonb_build_object('titre','Ch 1','parent_id',:'s')) \gset
select id as p from creer_fiche('10000000-0000-0000-0000-000000000000','personnage','{"titre":"Heros","tags":["x"]}') \gset
insert into entites_privees(projet_id,entite_id,donnees) values ('10000000-0000-0000-0000-000000000000',:'p','{"prenom_reel":"SECRET"}');
insert into liens(projet_id,source_id,cible_id,nature) values ('10000000-0000-0000-0000-000000000000',:'p',:'ch','apparait');
select set_config('request.jwt.claim.sub',:'B',false);
select titre, version from modifier_fiche(:'p',1,'{"titre":"Heros B","statut":"valide"}');
select set_config('request.jwt.claim.sub',:'A',false);
select t_refuse(format('select modifier_fiche(%L,1,''{"titre":"Ecrase"}'')',:'p'),'CONFLIT');
select t_refuse(format('select creer_fiche(''10000000-0000-0000-0000-000000000000'',''episode'',jsonb_build_object(''titre'',''E'',''parent_id'',%L::text))',:'s'),'PARENT_INVALIDE');
select t_refuse(format('select corbeille_fiche(%L,1,true)',:'s'),'CONTIENT_DES_FICHES');
select t_refuse('update entites set titre=''x''','permission denied');
select t_refuse('delete from revisions','permission denied');
select t_refuse('delete from entites','permission denied');
select 'jete', (corbeille_fiche(:'ch',1,true)).supprime_le is not null;
select 'recupere', (corbeille_fiche(:'ch',2,false)).supprime_le is null;
select ouvrir_discussion('10000000-0000-0000-0000-000000000000',null) as d \gset
select 'meme discussion', ouvrir_discussion('10000000-0000-0000-0000-000000000000',null) = :'d';
insert into messages(projet_id,discussion_id,auteur,texte) values ('10000000-0000-0000-0000-000000000000',:'d',:'A','Salut');
select t_refuse(format('insert into messages(projet_id,discussion_id,auteur,texte) values (''10000000-0000-0000-0000-000000000000'',%L,%L,''faux'')',:'d',:'B'),'row-level security');
select t_refuse('select restaurer_projet(''10000000-0000-0000-0000-000000000000'', exporter_projet(''10000000-0000-0000-0000-000000000000''))','PROJET_NON_VIDE');
insert into storage.objects(bucket_id,name) values ('medias-prives','10000000-0000-0000-0000-000000000000/affiche.jpg');
select set_config('request.jwt.claim.sub',:'B',false);
select 'image vue par le cousin :', count(*) from storage.objects;
select set_config('request.jwt.claim.sub',:'C',false);
select 'image vue par un intrus :', count(*) from storage.objects;
select t_refuse('insert into storage.objects(bucket_id,name) values (''medias-prives'',''10000000-0000-0000-0000-000000000000/x.jpg'')','row-level security');
select t_refuse('insert into storage.objects(bucket_id,name) values (''medias-prives'',''nimporte/x.jpg'')','row-level security');
select 'vu par un intrus :', (select count(*) from entites)+(select count(*) from entites_privees)+(select count(*) from messages)+(select count(*) from revisions)+(select count(*) from liens)+(select count(*) from membres where projet_id::text like '1%')+(select count(*) from projets where titre='Test');
select t_refuse('select exporter_projet(''10000000-0000-0000-0000-000000000000'')','ACCES_REFUSE');
select t_refuse(format('select modifier_fiche(%L,2,''{}'')',:'p'),'ACCES_REFUSE');
select t_refuse('select creer_fiche(''10000000-0000-0000-0000-000000000000'',''univers'',''{"titre":"x"}'')','ACCES_REFUSE');
select t_refuse(format('select ouvrir_discussion(''30000000-0000-0000-0000-000000000000'',%L)',:'p'),'foreign key');
select t_refuse(format('insert into entites_privees(projet_id,entite_id) values (''30000000-0000-0000-0000-000000000000'',%L)',:'s'),'foreign key');
select t_refuse('insert into membres values (''10000000-0000-0000-0000-000000000000'',''00000000-0000-0000-0000-00000000000c'',''X'')','permission denied');
update projets set titre='pirate' where titre='Test';
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
select t_refuse('select * from entites','permission denied');
select 'image vue sans compte :', count(*) from storage.objects;
select t_refuse('select exporter_projet(''10000000-0000-0000-0000-000000000000'')','permission denied');
reset role;
select 'titre intact :', titre from projets where id::text like '1%';
set role authenticated; select set_config('request.jwt.claim.sub',:'A',false);
\o /tmp/p13export.json
select exporter_projet('10000000-0000-0000-0000-000000000000');
\o
