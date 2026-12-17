#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Génère src/data/mapping_warsh.json (page ↔ sourate ↔ hizb ↔ quart) en lecture Warsh.
//
// Deux sources, toutes deux issues du Complexe du Roi Fahd (KFGQPC) :
//  1. QUL / Tarteel — « Quran Script (Warsh) – Ayah by Ayah » (JSON, compte gratuit) :
//     https://qul.tarteel.ai/resources/quran-script/qpc-warsh-script-ayah
//     → les 6 214 versets Warsh et les marques de division ۞ (huitièmes de hizb, thumun)
//  2. KFGQPC Warsh v10 (JSON public) :
//     https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/main/warsh/data/warshData_v10.json
//     → la page (mushaf de Médine Warsh, 604 pages, 15 lignes), les lignes et le juz de chaque verset
//
// Usage : node scripts/import-qul.mjs <qpc-warsh-script-ayah.json> <warshData_v10.json>
//
// Méthode :
//  - un juz = 2 hizbs = 16 huitièmes ; le début de chaque juz est donné par la source 2 ;
//  - les autres débuts de huitième sont les versets marqués ۞ dans le texte QUL ;
//  - quand une division tombe au début d'une sourate, la marque est absente : on la place
//    sur un début de sourate du juz, en choisissant ceux qui équilibrent le mieux la
//    longueur des huitièmes (programmation dynamique). Ces divisions sont listées à la fin.
//  - quart = 2 huitièmes, hizb = 8 huitièmes ;
//  - une page appartient au hizb (et au quart) qui a commencé au plus tard sur cette page ;
//  - `lignes` = nombre de lignes de versets d'une sourate sur une page (hors titre et basmala),
//    pour pondérer les pages partagées entre deux sourates et estimer les durées.
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs'
import path from 'node:path'

const [, , fichierQul, fichierKfgqpc] = process.argv
if (!fichierQul || !fichierKfgqpc) {
  console.error('Usage : node scripts/import-qul.mjs <qpc-warsh-script-ayah.json> <warshData_v10.json>')
  process.exit(1)
}

const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const sortie = path.join(racine, 'src/data/mapping_warsh.json')
const noms = JSON.parse(fs.readFileSync(path.join(racine, 'src/data/sourates.json'), 'utf8'))
const MARQUE = '۞'

const qul = JSON.parse(fs.readFileSync(fichierQul, 'utf8'))
const texte = new Map(Object.values(qul).map(v => [`${v.surah}:${v.ayah}`, v.text]))
const kfgqpc = JSON.parse(fs.readFileSync(fichierKfgqpc, 'utf8'))

// Versets dans l'ordre, avec page (première page si le verset est à cheval) et juz
const LIGNES_PAR_PAGE = 15
const versets = kfgqpc
  .map(v => {
    const [page, pageFin = page] = String(v.page).split('-').map(n => parseInt(n, 10))
    return { s: v.sura_no, a: v.aya_no, juz: v.jozz, page, pageFin, ligneDebut: v.line_start, ligneFin: v.line_end, id: v.id }
  })
  .sort((x, y) => x.id - y.id)

// ── Contrôles de cohérence entre les deux sources ──
const erreurs = []
if (versets.length !== texte.size) erreurs.push(`${versets.length} versets KFGQPC contre ${texte.size} dans QUL`)
for (const v of versets) if (!texte.has(`${v.s}:${v.a}`)) { erreurs.push(`verset ${v.s}:${v.a} absent de QUL`); break }
if (new Set(versets.map(v => v.s)).size !== 114) erreurs.push('114 sourates attendues')
if (new Set(versets.map(v => v.juz)).size !== 30) erreurs.push('30 juz attendus')
const pages = [...new Set(versets.map(v => v.page))].sort((a, b) => a - b)
if (pages.some((p, i) => p !== i + 1)) erreurs.push('pages non contiguës depuis 1')
for (const v of versets) {
  const okLignes = v.ligneDebut >= 1 && v.ligneFin <= LIGNES_PAR_PAGE && (v.pageFin > v.page || v.ligneDebut <= v.ligneFin)
  if (!okLignes || v.pageFin - v.page > 1) { erreurs.push(`lignes invalides en ${v.s}:${v.a}`); break }
}
for (let i = 1; i < versets.length; i++) if (versets[i].page < versets[i - 1].page) { erreurs.push(`page décroissante en ${versets[i].s}:${versets[i].a}`); break }
if (erreurs.length) { console.error('Sources incohérentes :\n - ' + erreurs.join('\n - ')); process.exit(1) }

// Longueur cumulée du texte (sert à équilibrer les huitièmes déduits)
const cumul = [0]
for (const v of versets) cumul.push(cumul.at(-1) + texte.get(`${v.s}:${v.a}`).length)
const longueur = (i, j) => cumul[j] - cumul[i]

// ── Débuts des 480 huitièmes ──
const huitiemes = []
const deduits = []
for (let juz = 1; juz <= 30; juz++) {
  const idx = versets.map((v, i) => (v.juz === juz ? i : -1)).filter(i => i >= 0)
  const debut = idx[0], fin = idx.at(-1) + 1
  const fixes = [...new Set([debut, ...idx.filter(i => texte.get(`${versets[i].s}:${versets[i].a}`).includes(MARQUE))])].sort((a, b) => a - b)
  const manquants = 16 - fixes.length
  if (manquants < 0) { console.error(`juz ${juz} : ${fixes.length} divisions marquées (16 attendues)`); process.exit(1) }
  let choisis = fixes
  if (manquants > 0) {
    const estFixe = new Set(fixes)
    const candidats = idx.filter(i => versets[i].a === 1 && !estFixe.has(i))
    const points = [...new Set([...fixes, ...candidats])].sort((a, b) => a - b)
    const n = points.length
    // cout[i][c] : découpe optimale de debut → points[i] utilisant c candidats (somme des carrés des longueurs)
    const cout = Array.from({ length: n }, () => Array(manquants + 1).fill(Infinity))
    const prec = Array.from({ length: n }, () => Array(manquants + 1).fill(null))
    cout[0][0] = 0
    for (let i = 1; i < n; i++) {
      const cand = !estFixe.has(points[i])
      for (let c = 0; c <= manquants; c++) {
        const cc = cand ? c - 1 : c
        if (cc < 0) continue
        for (let p = i - 1; p >= 0; p--) {
          const l = longueur(points[p], points[i])
          if (cout[p][cc] + l * l < cout[i][c]) { cout[i][c] = cout[p][cc] + l * l; prec[i][c] = [p, cc] }
          if (estFixe.has(points[p])) break // on ne saute jamais une division marquée
        }
      }
    }
    const dernierFixe = fixes.at(-1)
    let meilleur = null
    for (let i = 0; i < n; i++) {
      if (points[i] < dernierFixe || cout[i][manquants] === Infinity) continue
      const l = longueur(points[i], fin)
      if (!meilleur || cout[i][manquants] + l * l < meilleur[0]) meilleur = [cout[i][manquants] + l * l, i]
    }
    choisis = []
    for (let i = meilleur[1], c = manquants; i !== null && i !== undefined;) {
      choisis.unshift(points[i])
      const p = prec[i][c]
      if (!p) break
      ;[i, c] = p
    }
    for (const i of choisis) if (!estFixe.has(i)) deduits.push(i)
  }
  if (choisis.length !== 16) { console.error(`juz ${juz} : ${choisis.length} huitièmes reconstruits`); process.exit(1) }
  huitiemes.push(...choisis)
}

// ── Page de début de chaque hizb / quart, puis hizb et quart de chaque page ──
const pageDebut = i => versets[i].page
const debutsQuart = Array.from({ length: 240 }, (_, q) => pageDebut(huitiemes[q * 2]))
for (let q = 1; q < 240; q++) {
  if (debutsQuart[q] <= debutsQuart[q - 1]) { console.error(`quarts ${q} et ${q + 1} commencent sur la même page`); process.exit(1) }
}
const quartDePage = p => { let q = 0; while (q + 1 < 240 && debutsQuart[q + 1] <= p) q++; return q + 1 }

// ── Entrées page × sourate ──
const parPage = new Map()
for (const v of versets) {
  if (!parPage.has(v.page)) parPage.set(v.page, new Map())
  const m = parPage.get(v.page)
  if (!m.has(v.s)) m.set(v.s, [])
  m.get(v.s).push(v.a)
}
// Lignes occupées par chaque sourate sur chaque page (un verset à cheval compte sur ses deux pages)
const lignesDe = new Map()
const marquer = (p, s, debut, fin) => {
  const cle = `${p}:${s}`
  if (!lignesDe.has(cle)) lignesDe.set(cle, new Set())
  for (let l = debut; l <= fin; l++) lignesDe.get(cle).add(l)
}
for (const v of versets) {
  if (v.pageFin === v.page) marquer(v.page, v.s, v.ligneDebut, v.ligneFin)
  else { marquer(v.page, v.s, v.ligneDebut, LIGNES_PAR_PAGE); marquer(v.pageFin, v.s, 1, v.ligneFin) }
}
const proprio = new Map()
for (const [cle, ls] of lignesDe) {
  const p = cle.split(':')[0]
  for (const l of ls) {
    if (proprio.has(`${p}:${l}`)) { console.error(`ligne ${l} de la page ${p} partagée entre deux sourates`); process.exit(1) }
    proprio.set(`${p}:${l}`, cle)
  }
}
for (const cle of lignesDe.keys()) {
  const [p, s] = cle.split(':').map(Number)
  if (!parPage.get(p)?.has(s)) { console.error(`sourate ${s} sur la page ${p} sans verset qui y commence`); process.exit(1) }
}

const mapping = []
for (const p of pages) {
  const quartGlobal = quartDePage(p)
  for (const [s, ayats] of parPage.get(p)) {
    mapping.push({
      version: 'warsh', page: p, sourate_num: s, sourate_nom: noms[s] ?? `Sourate ${s}`,
      hizb: Math.ceil(quartGlobal / 4), quart: ((quartGlobal - 1) % 4) + 1, quart_global: quartGlobal,
      premier_verset: Math.min(...ayats), dernier_verset: Math.max(...ayats),
      lignes: lignesDe.get(`${p}:${s}`).size,
    })
  }
}

fs.writeFileSync(sortie, JSON.stringify(mapping, null, 1) + '\n')
const debutsDeduits = deduits.filter(i => huitiemes.indexOf(i) % 2 === 0)
  .map(i => `Q${huitiemes.indexOf(i) / 2 + 1} = ${versets[i].s}:${versets[i].a} (p.${versets[i].page})`)
console.log(`✓ ${path.relative(racine, sortie)} : ${mapping.length} entrées, ${pages.length} pages, ${versets.length} versets, 60 hizbs, 240 quarts`)
console.log(`  ${huitiemes.length - deduits.length} huitièmes fixés (marque ۞ ou début de juz), ${deduits.length} déduits (début de sourate sans marque)`)
console.log(`  débuts de quart déduits : ${debutsDeduits.join(', ')}`)
