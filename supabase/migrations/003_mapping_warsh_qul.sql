-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — 3 : passage au mapping Warsh issu de QUL / KFGQPC
--
-- Le nouveau mapping ajoute 48 entrées page × sourate : les pages où une sourate se termine
-- et la suivante commence (ex. p.106 = fin d'An-Nisa + début d'Al-Maida). L'ancien fichier ne
-- listait que la sourate qui commence. Sans ce script, une page cochée avant le changement
-- apparaîtrait à 50 %.
--
-- Règle : si un compte a coché au moins une entrée d'une de ces pages, on ajoute l'entrée manquante.
-- À exécuter une fois dans Supabase → SQL Editor (après 001 et 002). Relançable sans doublon.
-- ─────────────────────────────────────────────────────────────────────────────

insert into public.corpus (user_id, type, valeur, sourate_num, valide)
select distinct c.user_id, 'page', n.page, n.sourate_num, true
from (values
  (106, 4),
  (221, 10),
  (235, 11),
  (255, 13),
  (267, 15),
  (293, 17),
  (312, 19),
  (359, 24),
  (385, 27),
  (396, 28),
  (404, 29),
  (434, 34),
  (440, 35),
  (458, 38),
  (467, 39),
  (489, 42),
  (502, 45),
  (515, 48),
  (520, 50),
  (523, 51),
  (528, 53),
  (531, 54),
  (534, 55),
  (537, 56),
  (545, 58),
  (551, 60),
  (554, 62),
  (564, 67),
  (566, 68),
  (568, 69),
  (570, 70),
  (575, 73),
  (577, 74),
  (578, 75),
  (580, 76),
  (583, 78),
  (586, 80),
  (589, 83),
  (590, 84),
  (592, 87),
  (593, 88),
  (594, 89),
  (595, 90),
  (596, 92),
  (597, 94),
  (598, 96),
  (599, 98),
  (600, 100)
) as n(page, sourate_num)
join public.corpus c on c.valeur = n.page
where not exists (
  select 1 from public.corpus d
  where d.user_id = c.user_id and d.valeur = n.page and d.sourate_num = n.sourate_num
);
