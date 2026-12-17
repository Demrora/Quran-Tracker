#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Génère src/data/mapping_<version>.json depuis un fichier QUL (qul.tarteel.ai).
//
// Source : « Quran Script (Warsh) – Ayah by Ayah », format JSON
//   https://qul.tarteel.ai/resources/quran-script/qpc-warsh-script-ayah  (compte gratuit requis)
//   { "1:1": { verse_key, text, page_number, juz_number, hizb_number }, … }
//
// Usage : node scripts/import-qul.mjs <fichier-qul.json> [version=warsh]
//
// Sortie : une entrée par couple page × sourate (format attendu par src/lib/mapping.js) :
//   { version, page, sourate_num, sourate_nom, hizb, quart, quart_global, premier_verset, dernier_verset }
// Règle : une page appartient au hizb de son premier verset.
// Quarts : pris de `rub_number` / `rub_el_hizb_number` si présents, sinon chaque hizb est
// découpé en 4 blocs de pages d'un nombre de versets équilibré (approximation signalée).
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs'
import path from 'node:path'

const [, , source, version = 'warsh'] = process.argv
if (!source) {
  console.error('Usage : node scripts/import-qul.mjs <fichier-qul.json> [version]')
  process.exit(1)
}

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const sortie = path.join(racine, 'src/data', `mapping_${version}.json`)
const NOMS = path.join(racine, 'src/data/sourates.json')

const brut = JSON.parse(fs.readFileSync(source, 'utf8'))
const versets = (Array.isArray(brut) ? brut : Object.values(brut)).map(v => {
  const [s, a] = String(v.verse_key).split(':').map(Number)
  const rub = v.rub_number ?? v.rub_el_hizb_number ?? null
  if (!s || !a || !v.page_number || !v.hizb_number) throw new Error(`Verset invalide : ${JSON.stringify(v).slice(0, 120)}`)
  return { s, a, page: v.page_number, hizb: v.hizb_number, rub }
}).sort((x, y) => x.s - y.s || x.a - y.a)

// ── Contrôles de cohérence ──
const erreurs = []
const sourates = new Set(versets.map(v => v.s))
if (sourates.size !== 114) erreurs.push(`${sourates.size} sourates au lieu de 114`)
const pages = [...new Set(versets.map(v => v.page))].sort((a, b) => a - b)
if (pages[0] !== 1 || pages.some((p, i) => p !== i + 1)) erreurs.push('pages non contiguës depuis 1')
const hizbs = new Set(versets.map(v => v.hizb))
if (hizbs.size !== 60) erreurs.push(`${hizbs.size} hizbs au lieu de 60`)
for (let i = 1; i < versets.length; i++) {
  if (versets[i].page < versets[i - 1].page) erreurs.push(`page décroissante au verset ${versets[i].s}:${versets[i].a}`)
}
if (erreurs.length) {
  console.error('Fichier incohérent :\n - ' + erreurs.slice(0, 10).join('\n - '))
  process.exit(1)
}

// ── Hizb et quart de chaque page ──
const versetsParPage = new Map()
for (const v of versets) {
  if (!versetsParPage.has(v.page)) versetsParPage.set(v.page, [])
  versetsParPage.get(v.page).push(v)
}
const hizbPage = new Map(pages.map(p => [p, versetsParPage.get(p)[0].hizb]))

const quartPage = new Map()
const rubDisponible = versets.every(v => v.rub != null)
if (rubDisponible) {
  for (const p of pages) quartPage.set(p, versetsParPage.get(p)[0].rub) // rub global 1..240
} else {
  for (const h of hizbs) {
    const pagesH = pages.filter(p => hizbPage.get(p) === h)
    const total = pagesH.reduce((n, p) => n + versetsParPage.get(p).length, 0)
    let cumul = 0
    for (const p of pagesH) {
      const q = Math.min(3, Math.floor((cumul / total) * 4)) // 0..3
      quartPage.set(p, (h - 1) * 4 + q + 1)
      cumul += versetsParPage.get(p).length
    }
  }
  console.warn('⚠ Pas de numéro de rub dans la source : quarts approximés (4 blocs équilibrés par hizb).')
}

// ── Entrées page × sourate ──
const noms = fs.existsSync(NOMS) ? JSON.parse(fs.readFileSync(NOMS, 'utf8')) : {}
const mapping = []
for (const p of pages) {
  const parSourate = new Map()
  for (const v of versetsParPage.get(p)) {
    if (!parSourate.has(v.s)) parSourate.set(v.s, [])
    parSourate.get(v.s).push(v.a)
  }
  for (const [s, ayats] of parSourate) {
    const quartGlobal = quartPage.get(p)
    mapping.push({
      version, page: p, sourate_num: s, sourate_nom: noms[s] ?? `Sourate ${s}`,
      hizb: hizbPage.get(p), quart: ((quartGlobal - 1) % 4) + 1, quart_global: quartGlobal,
      premier_verset: Math.min(...ayats), dernier_verset: Math.max(...ayats),
    })
  }
}

fs.writeFileSync(sortie, JSON.stringify(mapping, null, 1) + '\n')
console.log(`✓ ${sortie} : ${mapping.length} entrées, ${pages.length} pages, ${versets.length} versets, 114 sourates, 60 hizbs`)
