-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — 4 : suppression de compte depuis l'appli
--
-- POURQUOI : Apple exige qu'une appli qui permet de créer un compte permette aussi
-- de le supprimer (App Store Review Guidelines 5.1.1(v)).
--
-- COMMENT : la fonction supprime l'utilisateur connecté de auth.users ; ses lignes
-- utilisateur / corpus / revisions partent avec (clé étrangère « on delete cascade », voir 001).
-- Elle ne peut supprimer que le compte de celui qui l'appelle (auth.uid()).
--
-- OÙ : Supabase → SQL Editor → coller ce fichier → Run, après 001. Peut être relancé sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.supprimer_mon_compte()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'non connecté';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
