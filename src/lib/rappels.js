import { LocalNotifications } from '@capacitor/local-notifications'
import { estNatif } from './plateforme'
import { getJoursDeSessions } from './planning'
import { aujourdhui, parseIso } from './dates'

// ─────────────────────────────────────────────
// Rappels de révision (appli iOS uniquement) : une notification locale à l'heure choisie,
// chaque jour de session des 30 prochains jours. Aucun serveur : tout reste sur l'iPhone.
// Les rappels sont reprogrammés à chaque ouverture de l'appli et à chaque changement
// de fréquence, pour toujours couvrir les 30 jours suivants.
// ─────────────────────────────────────────────

const CLE = 'quran-tracker:rappel'
const DEFAUT = { actif: false, heure: '08:00' }
const ID_BASE = 1000 // identifiants réservés aux rappels : 1000 à 1029

export function lireReglageRappel() {
  try {
    return { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') }
  } catch {
    return DEFAUT
  }
}

export function enregistrerReglageRappel(reglage) {
  localStorage.setItem(CLE, JSON.stringify(reglage))
}

// Dates précises des prochains rappels (pure, testable)
export function datesRappels(parametres, heure, maintenant = new Date()) {
  if (!parametres?.frequence) return []
  const [h, m] = heure.split(':').map(Number)
  return getJoursDeSessions(parametres.frequence, aujourdhui(), parametres.jours_choisis)
    .map(jour => {
      const d = parseIso(jour)
      d.setHours(h, m, 0, 0)
      return d
    })
    .filter(d => d > maintenant)
}

// Demande l'autorisation iOS ; renvoie true si les notifications sont permises
export async function autoriserNotifications() {
  if (!estNatif) return false
  let { display } = await LocalNotifications.checkPermissions()
  if (display === 'prompt' || display === 'prompt-with-rationale') {
    ({ display } = await LocalNotifications.requestPermissions())
  }
  return display === 'granted'
}

async function annulerRappels() {
  const { notifications } = await LocalNotifications.getPending()
  const nos = notifications.filter(n => n.id >= ID_BASE && n.id < ID_BASE + 100)
  if (nos.length) await LocalNotifications.cancel({ notifications: nos.map(n => ({ id: n.id })) })
}

// Reprogramme tous les rappels selon les paramètres de révision du compte.
// Sans effet dans le navigateur ; n'affiche jamais de demande d'autorisation.
export async function planifierRappels(parametres) {
  if (!estNatif) return
  try {
    await annulerRappels()
    const reglage = lireReglageRappel()
    if (!reglage.actif) return
    const { display } = await LocalNotifications.checkPermissions()
    if (display !== 'granted') return
    const dates = datesRappels(parametres, reglage.heure)
    if (dates.length === 0) return
    await LocalNotifications.schedule({
      notifications: dates.map((at, i) => ({
        id: ID_BASE + i,
        title: 'Révision du jour',
        body: 'Tes blocs de révision t’attendent. Bismillah !',
        schedule: { at, allowWhileIdle: true },
      })),
    })
  } catch (e) {
    console.warn('Rappels non programmés :', e)
  }
}
