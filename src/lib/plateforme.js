import { Capacitor } from '@capacitor/core'

// true dans l'appli iOS (Capacitor), false dans le navigateur
export const estNatif = Capacitor.isNativePlatform()

// Schéma d'URL de l'appli iOS : les liens des e-mails (confirmation, mot de passe oublié)
// rouvrent l'appli au lieu de Safari. À ajouter dans Supabase → Authentication → URL Configuration.
export const SCHEMA_APPLI = 'com.demrora.qurantracker'
export const URL_RETOUR_APPLI = `${SCHEMA_APPLI}://auth`
