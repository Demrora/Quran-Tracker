import {
  getIndex, getPages, getValeurs, premierePage, nomSourate,
  souratesDesPages, enIntervalles, labelPages, valeurUnite
} from './mapping'
import { dureeBloc } from './revision'

// ─────────────────────────────────────────────
// Découpage du corpus en « chunks » de révision adaptés au temps de session.
//
// Un chunk = { unite, valeur, pages, partiel, label, labelCourt, sourates, pagesLabel, estGroupe, duree }
//  - unite/valeur : l'unité d'origine (pour la répétition espacée)
//  - pages        : pages effectives à réciter
//  - partiel      : true si l'unité n'est pas entièrement dans le corpus
//  - label        : affichage complet, ex. "Hizb 2–3" ou "Al-Kahf"
//  - labelCourt   : pour le calendrier, ex. "H2–3"
//  - duree        : minutes estimées, calculées à la ligne (voir dureeBloc)
// ─────────────────────────────────────────────

// Quand une unité dépasse le temps de session on descend d'un niveau
const SOUS_UNITES = { sourate: 'hizb', hizb: 'quart', quart: 'page', page: null }

// Pages du corpus : une page compte dès qu'une de ses entrées (page × sourate) est mémorisée.
// corpusRows = lignes de la table corpus { valeur: page, sourate_num }
export function corpusEnPages(corpusRows, version = 'warsh') {
  const { entreesPar } = getIndex(version)
  const pages = new Set()
  for (const c of corpusRows) {
    if ((entreesPar.page.get(c.valeur) ?? []).some(e => e.sourate_num === c.sourate_num)) pages.add(c.valeur)
  }
  return pages
}

// Valeurs de l'unité entièrement couvertes par le corpus
export function valeursCompletes(unite, pagesCorpus, version = 'warsh') {
  return getValeurs(unite, version).filter(v => {
    const pages = getPages(unite, v, version)
    return pages.length > 0 && pages.every(p => pagesCorpus.has(p))
  })
}

// Valeurs d'une unité présentes sur un ensemble de pages, dans l'ordre du Coran
function valeursSurPages(unite, pages, version) {
  const { entreesPar } = getIndex(version)
  const vals = []
  for (const p of pages) {
    for (const e of entreesPar.page.get(p) ?? []) {
      const v = valeurUnite(e, unite)
      if (!vals.includes(v)) vals.push(v)
    }
  }
  return vals.sort((a, b) => premierePage(unite, a, version) - premierePage(unite, b, version))
}

// ── Libellés ──

// Si les pages correspondent exactement à des valeurs entières de l'unité, renvoie ces valeurs
function valeursExactes(pageSet, unite, version) {
  const vals = valeursSurPages(unite, [...pageSet].sort((a, b) => a - b), version)
  for (const v of vals) {
    if (!getPages(unite, v, version).every(p => pageSet.has(p))) return null
  }
  return vals
}

function labelValeurs(unite, valeurs, version) {
  if (unite === 'sourate') {
    if (valeurs.length <= 3) return valeurs.map(v => nomSourate(v, version)).join(' · ')
    return `${nomSourate(valeurs[0], version)} → ${nomSourate(valeurs.at(-1), version)}`
  }
  if (unite === 'page') return labelPages(valeurs)
  const prefixe = unite === 'hizb' ? 'Hizb' : 'Quart'
  return `${prefixe} ${enIntervalles(valeurs).map(([d, f]) => (d === f ? `${d}` : `${d}–${f}`)).join(', ')}`
}

function labelCourtValeurs(unite, valeurs, version) {
  if (unite === 'sourate') {
    if (valeurs.length === 1) return nomSourate(valeurs[0], version).slice(0, 6)
    return `${nomSourate(valeurs[0], version).slice(0, 4)}–${nomSourate(valeurs.at(-1), version).slice(0, 4)}`
  }
  const prefixe = unite === 'hizb' ? 'H' : unite === 'quart' ? 'Q' : 'p.'
  const intervalles = enIntervalles(valeurs)
  const [d, f] = intervalles[0]
  return `${prefixe}${d === f ? d : `${d}–${f}`}${intervalles.length > 1 ? '…' : ''}`
}

// Représentation la plus compacte : sourate → hizb → quart → page (la page correspond toujours)
export function labelOptimal(pages, version = 'warsh') {
  const pageSet = new Set(pages)
  for (const unite of ['sourate', 'hizb', 'quart', 'page']) {
    const valeurs = valeursExactes(pageSet, unite, version)
    if (valeurs) {
      return { label: labelValeurs(unite, valeurs, version), labelCourt: labelCourtValeurs(unite, valeurs, version) }
    }
  }
}

function creerChunk(unite, valeur, pages, partiel, version) {
  const pagesTriees = [...new Set(pages)].sort((a, b) => a - b)
  return {
    unite, valeur,
    pages: pagesTriees,
    partiel,
    ...labelOptimal(pagesTriees, version),
    sourates: souratesDesPages(pagesTriees, version),
    pagesLabel: labelPages(pagesTriees),
    estGroupe: false,
    duree: dureeBloc(pagesTriees, unite, valeur, false, version),
  }
}

function fusionnerChunks(chunks, version) {
  const pages = [...new Set(chunks.flatMap(c => c.pages))].sort((a, b) => a - b)
  return {
    unite: chunks[0].unite,
    valeur: chunks[0].valeur,
    valeurs_groupees: chunks.map(c => ({ unite: c.unite, valeur: c.valeur })),
    pages,
    partiel: chunks.some(c => c.partiel),
    ...labelOptimal(pages, version),
    sourates: [...new Set(chunks.flatMap(c => c.sourates))],
    pagesLabel: labelPages(pages),
    estGroupe: true,
    duree: dureeBloc(pages, chunks[0].unite, chunks[0].valeur, true, version),
  }
}

// ─────────────────────────────────────────────
// GÉNÉRATION DES CHUNKS
// ─────────────────────────────────────────────
export function genererChunks(unite, valeurs, pagesCorpus, tempsSession, version = 'warsh') {
  // ── 1. Unités brutes : complètes, puis partiellement présentes dans le corpus ──
  const unitesBrutes = []
  const valeursSet = new Set(valeurs)
  for (const valeur of valeurs) {
    const toutes = getPages(unite, valeur, version)
    const pages = toutes.filter(p => pagesCorpus.has(p))
    if (pages.length > 0) unitesBrutes.push({ valeur, pages, partiel: pages.length < toutes.length })
  }
  if (unite !== 'page') {
    for (const valeur of getValeurs(unite, version)) {
      if (valeursSet.has(valeur)) continue
      const toutes = getPages(unite, valeur, version)
      const pages = toutes.filter(p => pagesCorpus.has(p))
      if (pages.length > 0 && pages.length < toutes.length) unitesBrutes.push({ valeur, pages, partiel: true })
    }
  }
  unitesBrutes.sort((a, b) => a.pages[0] - b.pages[0]) // ordre du Coran (pages déjà triées)

  // ── 2. Découper les unités trop longues par sous-unité ──
  const chunks = []
  for (const { valeur, pages, partiel } of unitesBrutes) {
    const sousUnite = SOUS_UNITES[unite]
    const duree = p => dureeBloc(p, unite, valeur, false, version)
    if (duree(pages) <= tempsSession || !sousUnite) {
      chunks.push(creerChunk(unite, valeur, pages, partiel, version))
      continue
    }
    const pagesSet = new Set(pages)
    let groupe = []
    for (const sv of valeursSurPages(sousUnite, pages, version)) {
      const pagesSv = getPages(sousUnite, sv, version).filter(p => pagesSet.has(p))
      if (groupe.length === 0 || duree([...groupe, ...pagesSv]) <= tempsSession) {
        groupe = [...groupe, ...pagesSv]
      } else {
        chunks.push(creerChunk(unite, valeur, groupe, partiel, version))
        groupe = pagesSv
      }
    }
    if (groupe.length > 0) chunks.push(creerChunk(unite, valeur, groupe, partiel, version))
  }

  // ── 3. Regrouper les chunks vraiment petits (< 1/3 de session) tant que ça tient ──
  const seuilPetit = tempsSession / 3
  const finaux = []
  let groupe = []
  let dureeGroupe = 0
  for (const chunk of chunks) {
    const d = chunk.duree
    if (d < seuilPetit && (groupe.length === 0 || dureeGroupe + d <= tempsSession)) {
      groupe.push(chunk)
      dureeGroupe += d
    } else {
      if (groupe.length > 0) finaux.push(fusionnerChunks(groupe, version))
      if (d < seuilPetit) { groupe = [chunk]; dureeGroupe = d }
      else { groupe = []; dureeGroupe = 0; finaux.push(chunk) }
    }
  }
  if (groupe.length > 0) finaux.push(fusionnerChunks(groupe, version))
  return finaux
}
