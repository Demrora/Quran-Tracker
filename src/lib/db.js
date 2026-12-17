import { supabase } from './supabase'

// ─────────────────────────────────────────────
// Accès aux données : toutes les requêtes Supabase passent par ici.
// Chaque fonction lève une erreur si Supabase en renvoie une.
//
// Isolation par compte : la RLS (supabase/migrations/001_auth_rls.sql) filtre
// chaque requête sur auth.uid(), et la colonne user_id prend auth.uid() par défaut
// à l'insertion. Les « delete … neq('id', 0) » n'effacent donc que tes propres lignes.
// ─────────────────────────────────────────────

function verifier({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

// ── Utilisateur (une seule ligne de paramètres en V1) ──

export async function chargerUtilisateur() {
  return verifier(await supabase.from('utilisateur').select('*').order('id').limit(1).maybeSingle())
}

// Met à jour la ligne existante ou la crée (ne perd plus les autres paramètres)
export async function enregistrerUtilisateur(patch) {
  const actuel = await chargerUtilisateur()
  if (actuel) {
    return verifier(await supabase.from('utilisateur').update(patch).eq('id', actuel.id).select().single())
  }
  return verifier(await supabase.from('utilisateur').insert(patch).select().single())
}

// ── Corpus : une ligne par couple (page, sourate) mémorisé ──

export async function chargerCorpus() {
  const rows = verifier(await supabase.from('corpus').select('valeur, sourate_num'))
  return rows ?? []
}

export async function ajouterAuCorpus(entrees) {
  if (entrees.length === 0) return
  verifier(await supabase.from('corpus').insert(
    entrees.map(e => ({ type: 'page', valeur: e.page, sourate_num: e.sourate_num, valide: true }))
  ))
}

// Les entrées d'une unité = toutes les entrées de ses pages (filtrées par sourate pour l'unité sourate),
// donc filtrer par pages × sourates supprime exactement ces entrées, en une requête.
export async function retirerDuCorpus(entrees) {
  if (entrees.length === 0) return
  const pages = [...new Set(entrees.map(e => e.page))]
  const sourates = [...new Set(entrees.map(e => e.sourate_num))]
  verifier(await supabase.from('corpus').delete().in('valeur', pages).in('sourate_num', sourates))
}

// ── Révisions ──

export async function chargerRevisions() {
  const rows = verifier(await supabase.from('revisions').select('*').order('id'))
  return rows ?? []
}

export async function supprimerRevisions() {
  verifier(await supabase.from('revisions').delete().neq('id', 0))
}

// Remplace tout le planning en 2 requêtes (au lieu d'un insert + un update par révision)
export async function remplacerRevisions(lignes) {
  await supprimerRevisions()
  if (lignes.length === 0) return []
  return verifier(await supabase.from('revisions').insert(lignes).select())
}

export async function mettreAJourRevision(id, patch) {
  verifier(await supabase.from('revisions').update(patch).eq('id', id))
}

// ── Réinitialisation complète ──

export async function toutSupprimer() {
  await Promise.all([
    supabase.from('corpus').delete().neq('id', 0).then(verifier),
    supprimerRevisions(),
    supabase.from('utilisateur').delete().neq('id', 0).then(verifier),
  ])
}
