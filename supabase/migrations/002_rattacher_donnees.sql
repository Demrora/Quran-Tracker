-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — 2/2 : rattacher les données créées avant la connexion à TON compte
--
-- Après 001, les lignes existantes ont user_id NULL : la RLS les cache à tout le monde.
-- 1. Crée ton compte dans l'app (et confirme ton e-mail).
-- 2. Remplace ton-email@exemple.com ci-dessous par l'adresse de ce compte.
-- 3. Supabase → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────────────

do $$
declare
  proprietaire uuid := (select id from auth.users where email = 'ton-email@exemple.com');
begin
  if proprietaire is null then
    raise exception 'Aucun compte avec cet e-mail : crée-le dans l''app puis remplace l''adresse dans ce script.';
  end if;

  -- Paramètres : on garde les anciens (les plus récents sans propriétaire) plutôt que
  -- ceux éventuellement recréés depuis la connexion ; une seule ligne par compte.
  if exists (select 1 from public.utilisateur where user_id is null) then
    delete from public.utilisateur where user_id = proprietaire;
    delete from public.utilisateur
     where user_id is null and id <> (select max(id) from public.utilisateur where user_id is null);
  end if;

  -- Corpus : pas de doublon si la même page × sourate a été recochée depuis la connexion
  delete from public.corpus c
   where c.user_id is null
     and exists (select 1 from public.corpus d
                  where d.user_id = proprietaire and d.valeur = c.valeur and d.sourate_num = c.sourate_num);

  -- Révisions : l'ancien planning garde ton historique (intervalles, scores) ; un planning
  -- régénéré depuis la connexion ferait doublon avec lui
  if exists (select 1 from public.revisions where user_id is null) then
    delete from public.revisions where user_id = proprietaire;
  end if;

  update public.utilisateur set user_id = proprietaire where user_id is null;
  update public.corpus      set user_id = proprietaire where user_id is null;
  update public.revisions   set user_id = proprietaire where user_id is null;

  raise notice 'Données rattachées au compte %', proprietaire;
end $$;

-- Plus aucune ligne ne peut être créée sans propriétaire
alter table public.utilisateur alter column user_id set not null;
alter table public.corpus      alter column user_id set not null;
alter table public.revisions   alter column user_id set not null;
