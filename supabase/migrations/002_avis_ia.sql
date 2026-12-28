-- LE PROTOCOLE 13 STUDIO : migration 002, avis de l'IA avec plafond de dépenses
begin;

create table public.avis_ia (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete restrict,
  entite_id uuid, -- vide : avis sur tout le projet
  version int,
  auteur uuid references auth.users(id) on delete set null,
  question text not null default '' check (length(question) <= 2000),
  etat text not null default 'en_cours' check (etat in ('en_cours','pret','echec')),
  contenu jsonb,
  modele text not null,
  cout numeric(10,6) not null check (cout >= 0), -- en dollars ; estimation haute tant que l'avis est en cours
  cree_le timestamptz not null default clock_timestamp(),
  foreign key (projet_id, entite_id) references public.entites (projet_id, id) on delete restrict
);
create index avis_ia_liste on public.avis_ia (projet_id, entite_id, cree_le desc);

-- Les membres lisent ; seule la fonction serveur écrit
alter table public.avis_ia enable row level security;
revoke all on public.avis_ia from public, anon, authenticated;
grant select on public.avis_ia to authenticated;
grant all on public.avis_ia to service_role;
create policy lecture_membres on public.avis_ia for select to authenticated using (interne.est_membre(projet_id));

-- Réserve la dépense avant l'appel : deux demandes simultanées ne peuvent pas dépasser le plafond
create function public.reserver_avis(p_projet uuid, p_entite uuid, p_version int, p_auteur uuid, p_question text, p_modele text, p_cout numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare plafond numeric; depense numeric; r uuid;
begin
  if not exists (select 1 from public.membres where projet_id = p_projet and user_id = p_auteur) then raise exception 'ACCES_REFUSE' using errcode = '42501'; end if;
  select plafond_ia_mensuel into plafond from public.projets where id = p_projet for update;
  if exists (select 1 from public.avis_ia where projet_id = p_projet and etat = 'en_cours' and cree_le > now() - interval '3 minutes') then raise exception 'AVIS_EN_COURS' using errcode = 'P0001'; end if;
  select coalesce(sum(cout),0) into depense from public.avis_ia where projet_id = p_projet and cree_le >= date_trunc('month', now());
  if depense + p_cout > plafond then raise exception 'PLAFOND_ATTEINT' using errcode = 'P0001'; end if;
  insert into public.avis_ia (projet_id, entite_id, version, auteur, question, modele, cout)
  values (p_projet, p_entite, p_version, p_auteur, p_question, p_modele, p_cout) returning id into r;
  return r;
end $$;
revoke execute on function public.reserver_avis(uuid,uuid,int,uuid,text,text,numeric) from public, anon, authenticated;
grant execute on function public.reserver_avis(uuid,uuid,int,uuid,text,text,numeric) to service_role;

insert into public.migrations_studio (numero, nom) values (2, 'avis_ia');
commit;

-- Contrôle : une seule ligne, « TOUT EST BON » attendu
select case when c.protegee and c.lecture and not c.ecriture and not c.visiteur and not c.fonction_ouverte then 'TOUT EST BON' else 'À VÉRIFIER' end as resultat, c.*
from (select
  (select relrowsecurity from pg_class where oid = 'public.avis_ia'::regclass) as protegee,
  has_table_privilege('authenticated','public.avis_ia','select') as lecture,
  has_table_privilege('authenticated','public.avis_ia','insert,update,delete') as ecriture,
  has_table_privilege('anon','public.avis_ia','select,insert,update,delete') as visiteur,
  has_function_privilege('authenticated','public.reserver_avis(uuid,uuid,int,uuid,text,text,numeric)','execute') as fonction_ouverte) c;
