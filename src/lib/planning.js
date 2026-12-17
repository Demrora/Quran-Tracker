import { aujourdhui, isoDate, parseIso } from './dates'
import { tempsRevision } from './revision'
import { corpusEnPages, valeursCompletes, genererChunks } from './chunks'

export const NB_JOURS_PLANNING = 30
const JOURS_DEFAUT = { '2x_semaine': [1, 4], '1x_semaine': [1] } // lun+jeu / lun

// Dates de session sur les 30 prochains jours.
// joursChoisis : numéros JS (0 = dimanche … 6 = samedi)
export function getJoursDeSessions(frequence, dateDebut, joursChoisis = null) {
  const attendu = frequence === '2x_semaine' ? 2 : 1
  const jours = frequence === 'quotidien' ? null
    : (joursChoisis?.length === attendu ? joursChoisis : JOURS_DEFAUT[frequence])
  const debut = parseIso(dateDebut)
  const res = []
  for (let i = 0; i < NB_JOURS_PLANNING; i++) {
    const date = new Date(debut)
    date.setDate(debut.getDate() + i)
    if (!jours || jours.includes(date.getDay())) res.push(isoDate(date))
  }
  return res
}

// Répartit les révisions (dans l'ordre du Coran) sur les jours de session, en cycles.
// Renvoie { erreur, message, planning: { 'YYYY-MM-DD': [rev, …] } }
export function genererPlanning(revisions, parametres, version = 'warsh') {
  const { unite_revision: unite, temps_session: tempsSession, frequence } = parametres
  const duree = rev => tempsRevision(rev, unite, version)

  if (revisions.length === 0) {
    return { erreur: true, message: 'Ton corpus est vide : ajoute des pages mémorisées dans Paramétrage.', planning: null }
  }

  const tempsTotalUneFois = revisions.reduce((acc, r) => acc + duree(r), 0)
  const joursDispo = getJoursDeSessions(frequence, aujourdhui(), parametres.jours_choisis)
  const tempsTotalDispo = joursDispo.length * tempsSession

  if (tempsTotalUneFois > tempsTotalDispo) {
    return {
      erreur: true,
      message: `Il te faut ${Math.round(tempsTotalUneFois)} min pour tout réviser une fois, mais tu n'as que ${Math.round(tempsTotalDispo)} min sur ${NB_JOURS_PLANNING} jours (${joursDispo.length} sessions × ${tempsSession} min). Augmente le temps de session ou la fréquence.`,
      planning: null,
    }
  }

  // Cible par jour = corpus réparti équitablement sur le nombre minimal de sessions d'un cycle
  const joursParCycle = Math.ceil(tempsTotalUneFois / tempsSession)
  const cibleJour = tempsTotalUneFois / joursParCycle
  const tolerance = cibleJour * 0.15

  const planning = {}
  let index = 0 // file circulaire : on repart du début à chaque fin de cycle
  for (const jour of joursDispo) {
    planning[jour] = []
    let dureeJour = 0
    const depart = index % revisions.length
    while (!(dureeJour > 0 && index % revisions.length === depart)) {
      const rev = revisions[index % revisions.length]
      const d = duree(rev)
      if (dureeJour === 0 && d > cibleJour) { // plus grand que la cible : jour entier pour lui
        planning[jour].push(rev)
        index++
        break
      }
      if (dureeJour + d > cibleJour + tolerance) break
      planning[jour].push(rev)
      dureeJour += d
      index++
      if (dureeJour >= cibleJour - 0.5) break
    }
  }
  return { erreur: false, message: null, planning }
}

// Construit les lignes `revisions` à insérer + le planning, en une seule passe (aucun aller-retour base)
export function construirePlanning(corpusRows, parametres, version = 'warsh') {
  const unite = parametres.unite_revision
  const pagesCorpus = corpusEnPages(corpusRows, version)
  const chunks = genererChunks(unite, valeursCompletes(unite, pagesCorpus, version), pagesCorpus, parametres.temps_session, version)
  const today = aujourdhui()

  const lignes = chunks.map(chunk => ({
    unite: chunk.unite,
    valeur: chunk.valeur,
    sourate_num: chunk.unite === 'sourate' ? chunk.valeur : null,
    score: 0, intervalle: 1, nb_revisions: 0,
    derniere_revision: null,
    prochaine_revision: today,
    version,
    partiel: chunk.partiel,
    pages_corpus: JSON.stringify(chunk.pages),
    chunk_label: chunk.label,
    chunk_label_court: chunk.labelCourt,
    chunk_est_groupe: chunk.estGroupe,
  }))

  const result = genererPlanning(lignes, parametres, version)
  if (!result.erreur) {
    // Chaque révision démarre à sa première date dans le planning
    const vues = new Set()
    for (const [date, revs] of Object.entries(result.planning)) {
      for (const rev of revs) {
        if (!vues.has(rev)) { rev.prochaine_revision = date; vues.add(rev) }
      }
    }
  }
  return { ...result, lignes }
}
