-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — isolation des données par utilisateur (roadmap V2 « Authentification »)
--
-- POURQUOI : la clé « anon » est forcément publique (elle est dans le JS envoyé au navigateur).
-- Sans Row Level Security, n'importe qui qui la récupère peut lire, modifier ou supprimer
-- toutes les lignes de corpus / revisions / utilisateur.
--
-- QUAND L'APPLIQUER : en même temps que la connexion Supabase Auth dans l'app.
-- Appliquée seule, l'app (encore sans login) ne verra plus aucune donnée.
--
-- Les lignes existantes ont user_id NULL : après ta première connexion, rattache-les avec
--   update public.corpus      set user_id = '<ton-uuid>' where user_id is null;
--   update public.revisions   set user_id = '<ton-uuid>' where user_id is null;
--   update public.utilisateur set user_id = '<ton-uuid>' where user_id is null;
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
