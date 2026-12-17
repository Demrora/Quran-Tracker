-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — 1/2 : isolation des données par compte (Row Level Security)
--
-- POURQUOI : la clé « anon » est forcément publique (elle est dans le JS envoyé au navigateur).
-- Sans RLS, n'importe qui la récupérant peut lire, modifier ou supprimer toutes les lignes.
--
-- QUAND : une fois l'écran de connexion déployé (l'app ne fonctionne plus sans compte ensuite).
-- OÙ : Supabase → SQL Editor → coller ce fichier → Run. Le script peut être relancé sans risque.
-- ENSUITE : 002_rattacher_donnees.sql pour récupérer tes données existantes sur ton compte.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.utilisateur add column if not exists user_id uuid references auth.users (id) on delete cascade default auth.uid();
alter table public.corpus      add column if not exists user_id uuid references auth.users (id) on delete cascade default auth.uid();
alter table public.revisions   add column if not exists user_id uuid references auth.users (id) on delete cascade default auth.uid();

create index if not exists corpus_user_id_idx    on public.corpus (user_id);
create index if not exists revisions_user_id_idx on public.revisions (user_id);
create unique index if not exists utilisateur_user_id_key on public.utilisateur (user_id);

alter table public.utilisateur enable row level security;
alter table public.corpus      enable row level security;
alter table public.revisions   enable row level security;

-- Chaque utilisateur connecté ne voit et ne modifie que ses propres lignes
do $$
declare t text;
begin
  foreach t in array array['utilisateur', 'corpus', 'revisions'] loop
    execute format('drop policy if exists "proprietaire" on public.%I', t);
    execute format(
      'create policy "proprietaire" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Aucun accès pour les visiteurs non connectés
revoke all on public.utilisateur, public.corpus, public.revisions from anon;
