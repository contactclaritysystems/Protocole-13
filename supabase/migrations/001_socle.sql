-- LE PROTOCOLE 13 STUDIO : migration 001, le socle
-- Tout ou rien : si une ligne échoue, rien n'est créé.
begin;

create schema if not exists interne;
revoke all on schema interne from public, anon;
grant usage on schema interne to authenticated;

-- Journal des migrations -------------------------------------------------
create table public.migrations_studio (
  numero int primary key,
  nom text not null,
  appliquee_le timestamptz not null default now()
);

-- Projet et membres ------------------------------------------------------
create table public.projets (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (length(titre) between 1 and 200),
  donnees jsonb not null default '{}',
  plafond_ia_mensuel numeric(8,2) not null default 5 check (plafond_ia_mensuel >= 0),
  cree_le timestamptz not null default now()
);

create table public.membres (
  projet_id uuid not null references public.projets(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 60),
  primary key (projet_id, user_id)
);

-- La seule question qui compte : cette personne est-elle membre du projet ?
create function interne.est_membre(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m where m.projet_id = p and m.user_id = (select auth.uid()));
$$;

-- Types de contenu : ajouter un type = ajouter une ligne --------------------
create table public.types_contenu (
  code text primary key,
  nom text not null,
  parent text references public.types_contenu(code)
);
insert into public.types_contenu (code, nom, parent) values
  ('personnage','Personnage',null), ('univers','Univers',null), ('saison','Saison',null),
  ('chapitre','Chapitre','saison'), ('episode','Épisode','chapitre'), ('scene','Scène','episode'),
  ('video','Vidéo',null), ('decision','Décision',null), ('tache','Tâche',null);

-- Fiches ------------------------------------------------------------------
create table public.entites (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete restrict,
  type text not null references public.types_contenu(code),
  parent_id uuid,
  titre text not null check (length(btrim(titre)) between 1 and 300),
  resume text not null default '',
  donnees jsonb not null default '{}' check (jsonb_typeof(donnees) = 'object'),
  tags text[] not null default '{}',
  statut text not null default 'idee' check (statut in ('idee','a_verifier','proposition','discussion','a_valider','valide','refuse','archive')),
  visibilite text not null default 'createurs' check (visibilite in ('public','createurs')),
  ordre double precision not null default 0,
  version int not null default 1,
  cree_par uuid references auth.users(id) on delete set null,
  modifie_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now(),
  maj timestamptz not null default clock_timestamp(),
  supprime_le timestamptz,
  unique (projet_id, id),
  foreign key (projet_id, parent_id) references public.entites (projet_id, id) on delete restrict,
  check (parent_id is distinct from id)
);
create index entites_liste on public.entites (projet_id, type, ordre) where supprime_le is null;
create index entites_parent on public.entites (projet_id, parent_id);
create index entites_maj on public.entites (projet_id, maj);

-- Informations strictement privées (prénoms réels) : jamais dans entites
create table public.entites_privees (
  entite_id uuid primary key,
  projet_id uuid not null,
  donnees jsonb not null default '{}' check (jsonb_typeof(donnees) = 'object'),
  maj timestamptz not null default clock_timestamp(),
  foreign key (projet_id, entite_id) references public.entites (projet_id, id) on delete restrict
);

-- Liens entre fiches ----------------------------------------------------
create table public.liens (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  source_id uuid not null,
  cible_id uuid not null,
  nature text not null check (length(nature) between 1 and 60),
  donnees jsonb not null default '{}',
  cree_le timestamptz not null default now(),
  unique (source_id, cible_id, nature),
  foreign key (projet_id, source_id) references public.entites (projet_id, id) on delete restrict,
  foreign key (projet_id, cible_id) references public.entites (projet_id, id) on delete restrict,
  check (source_id <> cible_id)
);
create index liens_cible on public.liens (cible_id);

-- Historique : on ajoute, on ne réécrit jamais ------------------------------
create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  entite_id uuid not null,
  version int not null,
  action text not null,
  avant jsonb,
  apres jsonb not null,
  auteur uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default clock_timestamp(),
  import_id uuid, -- relie la modification à l'import qui l'a produite (table ajoutée à l'étape 2)
  unique (entite_id, version),
  foreign key (projet_id, entite_id) references public.entites (projet_id, id) on delete restrict
);
create index revisions_date on public.revisions (projet_id, cree_le desc);
create index revisions_import on public.revisions (import_id) where import_id is not null;

-- Discussion ----------------------------------------------------------------
create table public.discussions (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete restrict,
  entite_id uuid,
  titre text not null,
  cree_le timestamptz not null default now(),
  unique (projet_id, id),
  foreign key (projet_id, entite_id) references public.entites (projet_id, id) on delete restrict
);
create unique index discussion_generale on public.discussions (projet_id) where entite_id is null;
create unique index discussion_fiche on public.discussions (entite_id) where entite_id is not null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  discussion_id uuid not null,
  auteur uuid references auth.users(id) on delete set null,
  texte text not null check (length(btrim(texte)) between 1 and 10000),
  cree_le timestamptz not null default clock_timestamp(),
  foreign key (projet_id, discussion_id) references public.discussions (projet_id, id) on delete restrict
);
create index messages_fil on public.messages (discussion_id, cree_le desc);

-- Sauvegardes effectuées (pour le rappel) ------------------------------------
create table public.sauvegardes (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete restrict,
  auteur uuid references auth.users(id) on delete set null,
  empreinte text not null,
  nombre_fiches int not null,
  cree_le timestamptz not null default now()
);

-- Écriture des fiches : uniquement par ces fonctions --------------------------
create function interne.image(e public.entites) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('titre',e.titre,'resume',e.resume,'donnees',e.donnees,'tags',to_jsonb(e.tags),
    'statut',e.statut,'visibilite',e.visibilite,'parent_id',e.parent_id,'ordre',e.ordre,'corbeille',e.supprime_le is not null);
$$;

create function interne.verifier_parent(p_projet uuid, p_type text, p_parent uuid) returns void
language plpgsql set search_path = '' as $$
declare attendu text; trouve text; corbeille timestamptz;
begin
  if p_parent is null then return; end if;
  select parent into attendu from public.types_contenu where code = p_type;
  select type, supprime_le into trouve, corbeille from public.entites where id = p_parent and projet_id = p_projet for share;
  if trouve is null or trouve is distinct from attendu then
    raise exception 'PARENT_INVALIDE' using errcode = 'P0001';
  end if;
  if corbeille is not null then raise exception 'PARENT_CORBEILLE' using errcode = 'P0001'; end if;
end $$;

create function public.creer_fiche(p_projet uuid, p_type text, p_champs jsonb) returns public.entites
language plpgsql security definer set search_path = '' as $$
declare e public.entites;
begin
  if not interne.est_membre(p_projet) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  perform interne.verifier_parent(p_projet, p_type, (p_champs->>'parent_id')::uuid);
  insert into public.entites (projet_id, type, parent_id, titre, resume, donnees, tags, statut, visibilite, ordre, cree_par, modifie_par)
  values (p_projet, p_type, (p_champs->>'parent_id')::uuid, p_champs->>'titre', coalesce(p_champs->>'resume',''),
    coalesce(p_champs->'donnees','{}'), coalesce(array(select jsonb_array_elements_text(p_champs->'tags')),'{}'),
    coalesce(p_champs->>'statut','idee'), coalesce(p_champs->>'visibilite','createurs'),
    coalesce((p_champs->>'ordre')::float8, (select coalesce(max(ordre),0)+1 from public.entites where projet_id=p_projet and type=p_type)),
    auth.uid(), auth.uid())
  returning * into e;
  insert into public.revisions (projet_id, entite_id, version, action, apres, auteur)
  values (e.projet_id, e.id, 1, 'creation', interne.image(e), auth.uid());
  return e;
end $$;

create function public.modifier_fiche(p_id uuid, p_version int, p_champs jsonb, p_action text default 'modification') returns public.entites
language plpgsql security definer set search_path = '' as $$
declare a public.entites; e public.entites;
begin
  select * into a from public.entites where id = p_id for update;
  if a.id is null or not interne.est_membre(a.projet_id) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  if a.version <> p_version then raise exception 'CONFLIT' using errcode = 'P0001'; end if;
  if p_action not in ('modification','restauration') then raise exception 'ACTION_INVALIDE' using errcode = 'P0001'; end if;
  if p_champs ? 'parent_id' then perform interne.verifier_parent(a.projet_id, a.type, (p_champs->>'parent_id')::uuid); end if;
  update public.entites set
    titre = coalesce(p_champs->>'titre', titre),
    resume = coalesce(p_champs->>'resume', resume),
    donnees = coalesce(p_champs->'donnees', donnees),
    tags = case when p_champs ? 'tags' then array(select jsonb_array_elements_text(p_champs->'tags')) else tags end,
    statut = coalesce(p_champs->>'statut', statut),
    visibilite = coalesce(p_champs->>'visibilite', visibilite),
    parent_id = case when p_champs ? 'parent_id' then (p_champs->>'parent_id')::uuid else parent_id end,
    ordre = coalesce((p_champs->>'ordre')::float8, ordre),
    version = version + 1, modifie_par = auth.uid(), maj = clock_timestamp()
  where id = p_id returning * into e;
  insert into public.revisions (projet_id, entite_id, version, action, avant, apres, auteur)
  values (e.projet_id, e.id, e.version, p_action, interne.image(a), interne.image(e), auth.uid());
  return e;
end $$;

create function public.corbeille_fiche(p_id uuid, p_version int, p_jeter boolean) returns public.entites
language plpgsql security definer set search_path = '' as $$
declare a public.entites; e public.entites;
begin
  select * into a from public.entites where id = p_id for update;
  if a.id is null or not interne.est_membre(a.projet_id) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  if a.version <> p_version then raise exception 'CONFLIT' using errcode = 'P0001'; end if;
  if p_jeter and exists (select 1 from public.entites where parent_id = p_id and supprime_le is null) then
    raise exception 'CONTIENT_DES_FICHES' using errcode = 'P0001';
  end if;
  if not p_jeter then perform interne.verifier_parent(a.projet_id, a.type, a.parent_id); end if;
  update public.entites set supprime_le = case when p_jeter then now() end,
    version = version + 1, modifie_par = auth.uid(), maj = clock_timestamp()
  where id = p_id returning * into e;
  insert into public.revisions (projet_id, entite_id, version, action, avant, apres, auteur)
  values (e.projet_id, e.id, e.version, case when p_jeter then 'corbeille' else 'sortie_corbeille' end, interne.image(a), interne.image(e), auth.uid());
  return e;
end $$;

create function public.ouvrir_discussion(p_projet uuid, p_entite uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare d uuid;
begin
  if not interne.est_membre(p_projet) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  select id into d from public.discussions where projet_id = p_projet and entite_id is not distinct from p_entite;
  if d is null then
    insert into public.discussions (projet_id, entite_id, titre)
    values (p_projet, p_entite, coalesce((select titre from public.entites where id = p_entite and projet_id = p_projet),'Général'))
    on conflict do nothing returning id into d;
    if d is null then select id into d from public.discussions where projet_id = p_projet and entite_id is not distinct from p_entite; end if;
  end if;
  return d;
end $$;

-- Sauvegarde complète et restauration dans un projet vide -----------------------
create function public.exporter_projet(p_projet uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not interne.est_membre(p_projet) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  return jsonb_build_object(
    'format','protocole13-studio','migration',(select max(numero) from public.migrations_studio),'date',now(),
    'projet',(select to_jsonb(p) from public.projets p where p.id = p_projet),
    'membres',(select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'nom',nom)),'[]') from public.membres where projet_id = p_projet),
    'entites',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.entites t where projet_id = p_projet),
    'entites_privees',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.entites_privees t where projet_id = p_projet),
    'liens',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.liens t where projet_id = p_projet),
    'revisions',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.revisions t where projet_id = p_projet),
    'discussions',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.discussions t where projet_id = p_projet),
    'messages',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.messages t where projet_id = p_projet));
end $$;

create function public.restaurer_projet(p_projet uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare corr jsonb;
begin
  if not interne.est_membre(p_projet) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  if p->>'format' is distinct from 'protocole13-studio' then raise exception 'FORMAT_INCONNU' using errcode = 'P0001'; end if;
  if (p->>'migration')::int > (select max(numero) from public.migrations_studio) then raise exception 'VERSION_TROP_RECENTE' using errcode = 'P0001'; end if;
  if exists (select 1 from public.entites where projet_id = p_projet) or exists (select 1 from public.messages where projet_id = p_projet) then
    raise exception 'PROJET_NON_VIDE' using errcode = 'P0001';
  end if;
  delete from public.discussions where projet_id = p_projet;
  -- Les auteurs sont retrouvés par leur nom : les comptes peuvent avoir changé
  select coalesce(jsonb_object_agg(a->>'user_id', m.user_id),'{}') into corr
  from jsonb_array_elements(p->'membres') a join public.membres m on m.projet_id = p_projet and lower(m.nom) = lower(a->>'nom');
  update public.projets set titre = p->'projet'->>'titre', donnees = p->'projet'->'donnees',
    plafond_ia_mensuel = (p->'projet'->>'plafond_ia_mensuel')::numeric where id = p_projet;
  -- Une seule instruction : les liens parent-enfant sont vérifiés à la fin
  insert into public.entites
  select r.id, p_projet, r.type, r.parent_id, r.titre, r.resume, r.donnees, r.tags, r.statut, r.visibilite, r.ordre, r.version,
    (corr->>(r.cree_par::text))::uuid, (corr->>(r.modifie_par::text))::uuid, r.cree_le, r.maj, r.supprime_le
  from jsonb_populate_recordset(null::public.entites, p->'entites') r;
  insert into public.entites_privees select r.entite_id, p_projet, r.donnees, r.maj from jsonb_populate_recordset(null::public.entites_privees, p->'entites_privees') r;
  insert into public.liens select r.id, p_projet, r.source_id, r.cible_id, r.nature, r.donnees, r.cree_le from jsonb_populate_recordset(null::public.liens, p->'liens') r;
  insert into public.revisions select r.id, p_projet, r.entite_id, r.version, r.action, r.avant, r.apres, (corr->>(r.auteur::text))::uuid, r.cree_le, r.import_id from jsonb_populate_recordset(null::public.revisions, p->'revisions') r;
  insert into public.discussions select r.id, p_projet, r.entite_id, r.titre, r.cree_le from jsonb_populate_recordset(null::public.discussions, p->'discussions') r;
  insert into public.messages select r.id, p_projet, r.discussion_id, (corr->>(r.auteur::text))::uuid, r.texte, r.cree_le from jsonb_populate_recordset(null::public.messages, p->'messages') r;
  return jsonb_build_object('fiches',jsonb_array_length(p->'entites'),'versions',jsonb_array_length(p->'revisions'),'messages',jsonb_array_length(p->'messages'));
end $$;

-- Règles d'accès : aucune table n'est lisible sans être membre -------------------
do $$ declare t text; begin
  foreach t in array array['migrations_studio','projets','membres','types_contenu','entites','entites_privees','liens','revisions','discussions','messages','sauvegardes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['membres','entites','entites_privees','liens','revisions','discussions','messages','sauvegardes'] loop
    execute format('create policy lecture_membres on public.%I for select to authenticated using (interne.est_membre(projet_id))', t);
  end loop;
end $$;
create policy lecture_membres on public.projets for select to authenticated using (interne.est_membre(id));
create policy lecture on public.types_contenu for select to authenticated using (true);
create policy lecture on public.migrations_studio for select to authenticated using (true);

grant update (titre, donnees, plafond_ia_mensuel) on public.projets to authenticated;
create policy modification_membres on public.projets for update to authenticated using (interne.est_membre(id)) with check (interne.est_membre(id));

grant insert (projet_id, entite_id, donnees), update (donnees, maj) on public.entites_privees to authenticated;
create policy ajout_membres on public.entites_privees for insert to authenticated with check (interne.est_membre(projet_id));
create policy modification_membres on public.entites_privees for update to authenticated using (interne.est_membre(projet_id)) with check (interne.est_membre(projet_id));

grant insert (projet_id, source_id, cible_id, nature, donnees), delete on public.liens to authenticated;
create policy ajout_membres on public.liens for insert to authenticated with check (interne.est_membre(projet_id));
create policy retrait_membres on public.liens for delete to authenticated using (interne.est_membre(projet_id));

grant insert (id, projet_id, discussion_id, auteur, texte) on public.messages to authenticated;
create policy ajout_membres on public.messages for insert to authenticated with check (interne.est_membre(projet_id) and auteur = (select auth.uid()));

grant insert (projet_id, auteur, empreinte, nombre_fiches) on public.sauvegardes to authenticated;
create policy ajout_membres on public.sauvegardes for insert to authenticated with check (interne.est_membre(projet_id) and auteur = (select auth.uid()));

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema interne from public, anon;
grant execute on function interne.est_membre(uuid) to authenticated;
grant execute on function public.creer_fiche(uuid,text,jsonb), public.modifier_fiche(uuid,int,jsonb,text), public.corbeille_fiche(uuid,int,boolean),
  public.ouvrir_discussion(uuid,uuid), public.exporter_projet(uuid), public.restaurer_projet(uuid,jsonb) to authenticated;

-- Images privées : dossier fermé, rangé par projet, réservé aux membres
create function interne.membre_du_dossier(chemin text) returns boolean
language plpgsql stable set search_path = '' as $$
begin
  return interne.est_membre(split_part(chemin, '/', 1)::uuid);
exception when invalid_text_representation then return false;
end $$;
revoke execute on function interne.membre_du_dossier(text) from public, anon;
grant execute on function interne.membre_du_dossier(text) to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medias-prives', 'medias-prives', false, 10485760, array['image/webp','image/jpeg','image/png']);
create policy studio_lecture on storage.objects for select to authenticated using (bucket_id = 'medias-prives' and interne.membre_du_dossier(name));
create policy studio_ajout on storage.objects for insert to authenticated with check (bucket_id = 'medias-prives' and interne.membre_du_dossier(name));

-- Temps réel
alter publication supabase_realtime add table public.entites, public.messages;

insert into public.migrations_studio (numero, nom) values (1, 'socle');
commit;
