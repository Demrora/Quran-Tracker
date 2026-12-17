import mappingWarsh from '../data/mapping_warsh.json'

// ─────────────────────────────────────────────
// Le mapping est une liste d'entrées { page, sourate_num, sourate_nom, hizb, quart, quart_global, lignes }
// (une entrée par couple page × sourate ; `lignes` = lignes de versets de la sourate sur la page). On construit une fois pour toutes des index
// pour éviter de refiltrer les ~620 entrées à chaque rendu.
// ─────────────────────────────────────────────

export const UNITES = ['page', 'sourate', 'hizb', 'quart']

// Mushaf de Médine Warsh : 15 lignes par page
export const LIGNES_PAR_PAGE = 15

// Poids d'une entrée : ses lignes (une page entière si l'info manque)
export const lignesEntree = e => e.lignes ?? LIGNES_PAR_PAGE

const CLE_UNITE = { page: 'page', sourate: 'sourate_num', hizb: 'hizb', quart: 'quart_global' }

export const valeurUnite = (entree, unite) => entree[CLE_UNITE[unite]]
export const cleEntree = (page, sourate_num) => `${page}:${sourate_num}`

function construireIndex(mapping) {
  const entreesPar = { page: new Map(), sourate: new Map(), hizb: new Map(), quart: new Map() }
  const nomSourate = new Map()
  for (const e of mapping) {
    for (const u of UNITES) {
      const v = valeurUnite(e, u)
      if (!entreesPar[u].has(v)) entreesPar[u].set(v, [])
      entreesPar[u].get(v).push(e)
    }
    if (!nomSourate.has(e.sourate_num)) nomSourate.set(e.sourate_num, e.sourate_nom)
  }
  // pages triées et première page de chaque valeur d'unité
  const pagesPar = {}
  const premierePage = {}
  for (const u of UNITES) {
    pagesPar[u] = new Map()
    premierePage[u] = new Map()
    for (const [v, entrees] of entreesPar[u]) {
      const pages = [...new Set(entrees.map(e => e.page))].sort((a, b) => a - b)
      pagesPar[u].set(v, pages)
      premierePage[u].set(v, pages[0])
    }
  }
  // valeurs de chaque unité dans l'ordre du Coran
  const valeursPar = {}
  for (const u of UNITES) {
    valeursPar[u] = [...entreesPar[u].keys()].sort((a, b) => premierePage[u].get(a) - premierePage[u].get(b))
  }
  return { mapping, entreesPar, pagesPar, premierePage, valeursPar, nomSourate }
}

const INDEX = { warsh: construireIndex(mappingWarsh) }

// Nombre de pages du mushaf (604 en Médine Warsh)
export const NB_PAGES = INDEX.warsh.valeursPar.page.length

// Toutes les fonctions acceptent `version` pour préparer Hafs (roadmap V2)
export function getIndex(version = 'warsh') {
  return INDEX[version] ?? INDEX.warsh
}

export function getMapping(version = 'warsh') {
  return getIndex(version).mapping
}

export function getEntrees(unite, valeur, version = 'warsh') {
  return getIndex(version).entreesPar[unite].get(valeur) ?? []
}

export function getPages(unite, valeur, version = 'warsh') {
  return getIndex(version).pagesPar[unite].get(valeur) ?? []
}

export function getValeurs(unite, version = 'warsh') {
  return getIndex(version).valeursPar[unite]
}

export function premierePage(unite, valeur, version = 'warsh') {
  return getIndex(version).premierePage[unite].get(valeur) ?? Infinity
}

export function nomSourate(num, version = 'warsh') {
  return getIndex(version).nomSourate.get(num) ?? `Sourate ${num}`
}

// Sourates présentes sur un ensemble de pages, dans l'ordre
export function souratesDesPages(pages, version = 'warsh') {
  const noms = []
  for (const p of pages) {
    for (const e of getEntrees('page', p, version)) {
      if (!noms.includes(e.sourate_nom)) noms.push(e.sourate_nom)
    }
  }
  return noms
}

export function getSourates(version = 'warsh') {
  return getValeurs('sourate', version).map(num => ({ num, nom: nomSourate(num, version) }))
}

export function getHizbs() {
  return Array.from({ length: 60 }, (_, i) => i + 1)
}

// Lignes de versets sur des pages, éventuellement limitées aux sourates acceptées par `garderSourate(num, page)`
export function lignesPages(pages, garderSourate = null, version = 'warsh') {
  let total = 0
  for (const p of pages) {
    for (const e of getEntrees('page', p, version)) {
      if (!garderSourate || garderSourate(e.sourate_num, p)) total += lignesEntree(e)
    }
  }
  return total
}

// Part mémorisée, pondérée par les lignes : sur une page partagée, chaque sourate compte pour sa part.
// corpus = Set de clés `${page}:${sourate_num}` (voir cleEntree)
export function calculerPourcentage(entrees, corpusSet) {
  let total = 0, validees = 0
  for (const e of entrees) {
    const l = lignesEntree(e)
    total += l
    if (corpusSet.has(cleEntree(e.page, e.sourate_num))) validees += l
  }
  if (total === 0) return 0
  const pct = Math.round((validees / total) * 100)
  // jamais 100 % s'il manque une entrée, jamais 0 % s'il y en a une
  if (pct === 100 && validees < total) return 99
  if (pct === 0 && validees > 0) return 1
  return pct
}

// Regroupe des nombres en intervalles consécutifs : [2,3,4,7,8] → [[2,4],[7,8]]
export function enIntervalles(nombres) {
  if (!nombres || nombres.length === 0) return []
  const tries = [...nombres].sort((a, b) => a - b)
  const res = []
  let debut = tries[0], fin = tries[0]
  for (let i = 1; i < tries.length; i++) {
    if (tries[i] === fin + 1) fin = tries[i]
    else { res.push([debut, fin]); debut = fin = tries[i] }
  }
  res.push([debut, fin])
  return res
}

// [2,3,4,7,8] → "p.2–4, p.7–8"
export function labelPages(pages) {
  return enIntervalles(pages).map(([d, f]) => (d === f ? `p.${d}` : `p.${d}–${f}`)).join(', ')
}
