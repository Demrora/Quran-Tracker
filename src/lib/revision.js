import { getPages, NB_PAGES, LIGNES_PAR_PAGE, lignesPages } from './mapping'
import { aujourdhui } from './dates'

// Durée moyenne de récitation d'une page pleine (minutes), soit 6 s par ligne
export const DUREE_PAGE = 1.5
export const DUREE_LIGNE = DUREE_PAGE / LIGNES_PAR_PAGE

// Durée de repli quand une révision n'a pas de pages stockées (anciennes données)
const DUREE_UNITE = { page: DUREE_PAGE, quart: 4, hizb: 15 }

// ─────────────────────────────────────────────
// Répétition espacée : prochain intervalle en jours selon le ressenti
// ─────────────────────────────────────────────
export const NIVEAUX = ['fluide', 'hesitant', 'erreurs', 'bloque']

export function calculerProchainIntervalle(intervalleActuel, niveau, nbRevisions) {
  switch (niveau) {
    case 'fluide':
      if (nbRevisions === 1) return 3
      if (nbRevisions === 2) return 7
      return Math.min(Math.round(intervalleActuel * 2), 30)
    case 'hesitant':
      return Math.min(Math.round(intervalleActuel * 1.5), 30)
    case 'erreurs':
      return Math.min(intervalleActuel, 30)
    default:
      return 1
  }
}

export function nouveauScore(score, niveau) {
  if (niveau === 'fluide') return score + 1
  if (niveau === 'hesitant') return score
  if (niveau === 'erreurs') return Math.max(0, score - 0.5)
  return 0
}

export function getRevisionsDuJour(revisions) {
  const today = aujourdhui()
  return revisions.filter(r => r.prochaine_revision <= today)
}

// Pages stockées sur une révision (colonne JSON texte `pages_corpus`)
export function pagesRevision(rev) {
  if (!rev?.pages_corpus) return []
  try {
    const pages = typeof rev.pages_corpus === 'string' ? JSON.parse(rev.pages_corpus) : rev.pages_corpus
    return Array.isArray(pages) ? pages : []
  } catch {
    return []
  }
}

// Durée d'un bloc de révision, calculée à la ligne.
// En hizb, quart ou page, toutes les sourates des pages comptent (une page n'est jamais coupée).
// En sourate, seules les lignes de la sourate du bloc comptent : sur une page partagée, la fin
// de la sourate précédente et le début de la suivante sont révisés dans leur propre bloc.
// Un bloc groupé couvre plusieurs sourates à partir de `valeur` ; une sourate qui ne fait que
// commencer sur sa dernière page et continue après appartient au bloc suivant.
export function dureeBloc(pages, unite, valeur, estGroupe = false, version = 'warsh') {
  if (pages.length === 0) return 0
  let garder = null
  if (unite === 'sourate') {
    if (!estGroupe) garder = s => s === valeur
    else {
      const derniere = Math.max(...pages)
      garder = s => {
        if (s === valeur) return true
        if (s < valeur) return false
        const ps = getPages('sourate', s, version)
        return !(ps[0] === derniere && ps.at(-1) > derniere)
      }
    }
  }
  return lignesPages(pages, garder, version) * DUREE_LIGNE
}

export function tempsRevision(rev, unite, version = 'warsh') {
  const pages = pagesRevision(rev)
  if (pages.length > 0) return dureeBloc(pages, unite, rev.valeur, !!rev.chunk_est_groupe, version)
  if (unite === 'sourate') return dureeBloc(getPages('sourate', rev.valeur, version), unite, rev.valeur, false, version)
  return DUREE_UNITE[unite] ?? 5
}

// Pages du corpus juste avant / après le bloc révisé (chevauchement)
export function getChevauchement(pages, mode, pagesCorpus) {
  if (mode === 'aucun' || pages.length === 0) return []
  const rayon = mode === 'leger' ? 2 : 5
  const pageMin = Math.min(...pages)
  const pageMax = Math.max(...pages)
  const result = []
  for (let i = 1; i <= rayon; i++) {
    if (pageMin - i >= 1 && pagesCorpus.has(pageMin - i)) result.unshift({ page: pageMin - i, position: 'avant' })
    if (pageMax + i <= NB_PAGES && pagesCorpus.has(pageMax + i)) result.push({ page: pageMax + i, position: 'apres' })
  }
  return result
}
