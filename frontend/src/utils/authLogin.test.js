import test from 'node:test'
import assert from 'node:assert/strict'
import { connecterCompte, AUTH_MESSAGES } from './authLogin.js'
import { ROLES } from './constantes.js'

function erreurHttp(status, message = 'detail interne sensible') {
  const erreur = new Error(message)
  erreur.status = status
  return erreur
}

function apiFactice({ personnel, adoptant, ordre = [] }) {
  return {
    connecterPersonnel: async () => {
      ordre.push('PERSONNEL')
      if (personnel instanceof Error) throw personnel
      return personnel
    },
    connecterAdoptant: async () => {
      ordre.push('ADOPTANT')
      if (adoptant instanceof Error) throw adoptant
      return adoptant
    },
  }
}

test('connexion personnel explicite ne tente jamais adoptant', async () => {
  const ordre = []
  const reponse = { role: ROLES.PERSONNEL, id: 4 }
  const authApi = apiFactice({ personnel: reponse, ordre })

  const resultat = await connecterCompte({
    identifiant: 'agent',
    motDePasse: 'mot-de-passe-test',
    typeCompte: ROLES.PERSONNEL,
    authApi,
  })

  assert.deepEqual(resultat, reponse)
  assert.deepEqual(ordre, ['PERSONNEL'])
})

test('connexion adoptant explicite ne tente jamais personnel', async () => {
  const ordre = []
  const reponse = { role: ROLES.ADOPTANT, id: 8 }
  const authApi = apiFactice({ adoptant: reponse, ordre })

  const resultat = await connecterCompte({
    identifiant: 'adoptant@example.test',
    motDePasse: 'mot-de-passe-test',
    typeCompte: ROLES.ADOPTANT,
    authApi,
  })

  assert.deepEqual(resultat, reponse)
  assert.deepEqual(ordre, ['ADOPTANT'])
})

test('un email personnel bascule vers le endpoint personnel quand adoptant echoue', async () => {
  const ordre = []
  const reponse = { role: ROLES.PERSONNEL, id: 3 }
  const authApi = apiFactice({
    personnel: reponse,
    adoptant: erreurHttp(400, 'Email ou mot de passe incorrect.'),
    ordre,
  })

  const resultat = await connecterCompte({
    identifiant: 'agent@shelter.tn',
    motDePasse: 'mot-de-passe-test',
    authApi,
  })

  assert.deepEqual(resultat, reponse)
  assert.deepEqual(ordre, ['ADOPTANT', 'PERSONNEL'])
})

test('un nom utilisateur bascule vers adoptant seulement si personnel echoue', async () => {
  const ordre = []
  const reponse = { role: ROLES.ADOPTANT, id: 9 }
  const authApi = apiFactice({
    personnel: erreurHttp(401, 'invalide'),
    adoptant: reponse,
    ordre,
  })

  const resultat = await connecterCompte({
    identifiant: 'adoptant',
    motDePasse: 'mot-de-passe-test',
    authApi,
  })

  assert.deepEqual(resultat, reponse)
  assert.deepEqual(ordre, ['PERSONNEL', 'ADOPTANT'])
})

test('deux echecs identifiants donnent un message neutre sans masquer le second role', async () => {
  const ordre = []
  const authApi = apiFactice({
    personnel: erreurHttp(401, "Nom d'utilisateur ou mot de passe incorrect."),
    adoptant: erreurHttp(400, 'Email ou mot de passe incorrect.'),
    ordre,
  })

  await assert.rejects(
    connecterCompte({
      identifiant: 'agent@shelter.tn',
      motDePasse: 'mauvais-mot-de-passe',
      authApi,
    }),
    (erreur) => {
      assert.equal(erreur.message, AUTH_MESSAGES.IDENTIFIANTS_INVALIDE)
      assert.ok(!erreur.message.includes('Email ou mot de passe incorrect.'))
      return true
    }
  )
  assert.deepEqual(ordre, ['ADOPTANT', 'PERSONNEL'])
})

test('une panne personnel est visible sans exposer le detail backend', async () => {
  const ordre = []
  const detailInterne = 'SQLException: colonne mot_de_passe_hash absente'
  const authApi = apiFactice({
    personnel: erreurHttp(503, detailInterne),
    adoptant: erreurHttp(400, 'Email ou mot de passe incorrect.'),
    ordre,
  })

  await assert.rejects(
    connecterCompte({
      identifiant: 'agent@shelter.tn',
      motDePasse: 'mot-de-passe-test',
      authApi,
    }),
    (erreur) => {
      assert.equal(erreur.message, AUTH_MESSAGES.PERSONNEL_INDISPONIBLE)
      assert.ok(!erreur.message.includes(detailInterne))
      return true
    }
  )
  assert.deepEqual(ordre, ['ADOPTANT', 'PERSONNEL'])
})

test('un echec reseau ne divulgue pas le message brut', async () => {
  const erreurReseau = new Error('ECONNREFUSED 127.0.0.1:8081 secret-interne')
  const authApi = apiFactice({
    personnel: erreurReseau,
    adoptant: erreurReseau,
  })

  await assert.rejects(
    connecterCompte({
      identifiant: 'agent@shelter.tn',
      motDePasse: 'mot-de-passe-test',
      authApi,
    }),
    (erreur) => {
      assert.equal(erreur.message, AUTH_MESSAGES.AUTH_INDISPONIBLE)
      assert.ok(!erreur.message.includes('ECONNREFUSED'))
      return true
    }
  )
})

test('un role explicite en erreur ne bascule pas vers un autre role', async () => {
  const ordre = []
  const authApi = apiFactice({
    personnel: erreurHttp(401, 'invalide'),
    adoptant: { role: ROLES.ADOPTANT, id: 8 },
    ordre,
  })

  await assert.rejects(
    connecterCompte({
      identifiant: 'agent@shelter.tn',
      motDePasse: 'mot-de-passe-test',
      typeCompte: ROLES.PERSONNEL,
      authApi,
    }),
    (erreur) => erreur.message === AUTH_MESSAGES.PERSONNEL_INVALIDE
  )
  assert.deepEqual(ordre, ['PERSONNEL'])
})
