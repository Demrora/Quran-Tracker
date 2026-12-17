// Dates au format local YYYY-MM-DD (pas d'UTC : évite les décalages d'un jour)

export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function aujourdhui() {
  return isoDate(new Date())
}

export function dansNJours(n, depuis = new Date()) {
  const d = new Date(depuis)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

// Parse YYYY-MM-DD en date locale à midi (stable quel que soit le fuseau)
export function parseIso(s) {
  return new Date(`${s}T12:00:00`)
}

export function formatJour(s, options = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return parseIso(s).toLocaleDateString('fr-FR', options)
}
