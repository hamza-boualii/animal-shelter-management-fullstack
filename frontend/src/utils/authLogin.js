import { ROLES } from './constantes.js'

export const AUTH_MESSAGES = Object.freeze({
  IDENTIFIANTS_INVALIDE: 'Identifiant ou mot de passe incorrect.',
  PERSONNEL_INVALIDE: "Nom d'utilisateur ou mot de passe incorrect.",
  ADOPTANT_INVALIDE: 'Email ou mot de passe incorrect.',
  PERSONNEL_INDISPONIBLE:
    "Le service d'authentification du personnel est temporairement indisponible.",
  ADOPTANT_INDISPONIBLE:
    "Le service d'authentification des adoptants est temporairement indisponible.",
  AUTH_INDISPONIBLE: "Le service d'authentification est temporairement indisponible.",
})

function estEchecIdentifiants(erreur) {
  return erreur?.status === 400 || erreur?.status === 401
}

function messageRole(role, erreur) {
  if (estEchecIdentifiants(erreur)) {
    return role === ROLES.PERSONNEL
      ? AUTH_MESSAGES.PERSONNEL_INVALIDE
      : AUTH_MESSAGES.ADOPTANT_INVALIDE
  }
  return role === ROLES.PERSONNEL
    ? AUTH_MESSAGES.PERSONNEL_INDISPONIBLE
    : AUTH_MESSAGES.ADOPTANT_INDISPONIBLE
}

function erreurPublique(message) {
  const erreur = new Error(message)
  erreur.name = 'AuthError'
  return erreur
}

function messageApresEchecs(echecs) {
  if (echecs.every(({ erreur }) => estEchecIdentifiants(erreur))) {
    return AUTH_MESSAGES.IDENTIFIANTS_INVALIDE
  }
  const indisponibles = echecs.filter(({ erreur }) => !estEchecIdentifiants(erreur))
  if (indisponibles.length === 1) {
    return messageRole(indisponibles[0].role, indisponibles[0].erreur)
  }
  return AUTH_MESSAGES.AUTH_INDISPONIBLE
}

export async function connecterCompte({ identifiant, motDePasse, typeCompte, authApi }) {
  const tentatives = {
    [ROLES.PERSONNEL]: authApi.connecterPersonnel,
    [ROLES.ADOPTANT]: authApi.connecterAdoptant,
  }

  if (typeCompte === ROLES.PERSONNEL || typeCompte === ROLES.ADOPTANT) {
    try {
      return await tentatives[typeCompte](identifiant, motDePasse)
    } catch (erreur) {
      throw erreurPublique(messageRole(typeCompte, erreur))
    }
  }

  const ordre =
    identifiant.includes('@')
      ? [ROLES.ADOPTANT, ROLES.PERSONNEL]
      : [ROLES.PERSONNEL, ROLES.ADOPTANT]

  const echecs = []
  for (const role of ordre) {
    try {
      return await tentatives[role](identifiant, motDePasse)
    } catch (erreur) {
      echecs.push({ role, erreur })
    }
  }

  throw erreurPublique(messageApresEchecs(echecs))
}
