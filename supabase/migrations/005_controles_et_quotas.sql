-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — 5 : contrôles côté serveur et quotas par compte
--
-- POURQUOI : la clé anon est publique et chacun peut créer un compte. La RLS (001) empêche de
-- toucher aux données des autres, mais un compte malveillant pouvait encore écrire n'importe
-- quelle valeur, ou des millions de lignes, directement via l'API (sans passer par l'appli).
--
-- CE QUE FAIT CE SCRIPT :
--  1. supprime les doublons du corpus, puis interdit les nouveaux (même page × sourate deux fois) ;
--  2. refuse les valeurs impossibles (page 0, sourate 200, durée de 10 000 min, texte géant…) ;
--     les contrôles sont « not valid » : ils s'appliquent aux nouvelles écritures sans bloquer
--     le script si une ancienne ligne était hors limites ;
--  3. limite chaque compte à 1 000 lignes de corpus et 1 000 révisions
--     (le Coran entier = 668 entrées ; un planning en compte au plus quelques centaines).
--
-- OÙ : Supabase → SQL Editor → coller ce fichier → Run, après 001. Peut être relancé sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Corpus sans doublon
delete from public.corpus a
 using public.corpus b
 where a.user_id = b.user_id and a.valeur = b.valeur and a.sourate_num = b.sourate_num
   and a.id > b.id;

create unique index if not exists corpus_unique_entree on public.corpus (user_id, valeur, sourate_num);

-- 2. Valeurs plausibles
do $$
declare
  c record;
begin
  for c in select * from (values
    ('corpus',      'corpus_valeur_page',     'valeur between 1 and 604'),
    ('corpus',      'corpus_sourate',         'sourate_num between 1 and 114'),
    ('utilisateur', 'utilisateur_temps',      'temps_session is null or temps_session between 5 and 180'),
    ('utilisateur', 'utilisateur_frequence',  'frequence is null or frequence in (''quotidien'', ''2x_semaine'', ''1x_semaine'')'),
    ('utilisateur', 'utilisateur_unite',      'unite is null or unite in (''page'', ''sourate'', ''hizb'', ''quart'')'),
    ('utilisateur', 'utilisateur_unite_rev',  'unite_revision is null or unite_revision in (''page'', ''sourate'', ''hizb'', ''quart'')'),
    ('utilisateur', 'utilisateur_chevauch',   'mode_chevauchement is null or mode_chevauchement in (''aucun'', ''leger'', ''renforce'')'),
    ('revisions',   'revisions_unite',        'unite is null or unite in (''page'', ''sourate'', ''hizb'', ''quart'')'),
    ('revisions',   'revisions_intervalle',   'intervalle is null or intervalle between 0 and 365'),
    ('revisions',   'revisions_nb',           'nb_revisions is null or nb_revisions between 0 and 100000'),
    ('revisions',   'revisions_pages',        'pages_corpus is null or length(pages_corpus) <= 5000'),
    ('revisions',   'revisions_label',        'chunk_label is null or length(chunk_label) <= 300'),
    ('revisions',   'revisions_label_court',  'chunk_label_court is null or length(chunk_label_court) <= 60')
  ) as t(tbl, nom, expr) loop
    if not exists (select 1 from pg_constraint where conname = c.nom) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', c.tbl, c.nom, c.expr);
    end if;
  end loop;
end $$;

-- 3. Quotas par compte
create or replace function public.verifier_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= tg_argv[0]::int then
    raise exception 'Quota atteint : % lignes maximum dans %', tg_argv[0], tg_table_name
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_quota() from public, anon, authenticated;

drop trigger if exists quota_corpus on public.corpus;
create trigger quota_corpus before insert on public.corpus
  for each row execute function public.verifier_quota('1000');

drop trigger if exists quota_revisions on public.revisions;
create trigger quota_revisions before insert on public.revisions
  for each row execute function public.verifier_quota('1000');
