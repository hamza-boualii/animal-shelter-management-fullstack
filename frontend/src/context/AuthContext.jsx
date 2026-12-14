import { useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/authApi';
import { ROLES } from '../utils/constantes';
import { AuthContext } from './AuthContextDefinition';

const STORAGE_KEY = 'rafiq_session';
const SESSION_EXPIRED_EVENT = 'rafiq:session-expired';

function estExpiree(session) {
  if (!session || session.role !== ROLES.PERSONNEL) return false;
  if (!session.token || !session.expiresAt) return true;
  const expiration = Date.parse(session.expiresAt);
  return !Number.isFinite(expiration) || expiration <= Date.now();
}

function lireSessionStockee() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const session = raw ? JSON.parse(raw) : null;
    if (estExpiree(session)) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(lireSessionStockee);

  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    if (!utilisateur) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(utilisateur));
    } catch {
      return;
    }
  }, [utilisateur]);

  useEffect(() => {
    const gererExpiration = () => {
      setUtilisateur(null);
      setErreur(null);
      localStorage.removeItem(STORAGE_KEY);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, gererExpiration);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, gererExpiration);
  }, []);

  useEffect(() => {
    const session = lireSessionStockee();
    if (session?.role !== ROLES.PERSONNEL || !session.token) return undefined;

    let annule = false;
    authApi
      .sessionPersonnel()
      .then((profil) => {
        if (!annule && profil) {
          setUtilisateur((ancien) => (ancien ? { ...ancien, ...profil } : ancien));
        }
      })
      .catch(() => {
        // A 401 is handled centrally by the API client.
      });

    return () => {
      annule = true;
    };
  }, []);

  const connecter = useCallback(async (identifiant, motDePasse, typeCompte) => {
    setChargement(true);
    setErreur(null);
    try {
      let reponse;
      if (typeCompte === ROLES.PERSONNEL) {
        reponse = await authApi.connecterPersonnel(identifiant, motDePasse);
      } else if (typeCompte === ROLES.ADOPTANT) {
        reponse = await authApi.connecterAdoptant(identifiant, motDePasse);
      } else {
        const tentatives = identifiant.includes('@')
          ? [authApi.connecterAdoptant, authApi.connecterPersonnel]
          : [authApi.connecterPersonnel, authApi.connecterAdoptant];
        try {
          reponse = await tentatives[0](identifiant, motDePasse);
        } catch (erreurPrincipale) {
          try {
            reponse = await tentatives[1](identifiant, motDePasse);
          } catch {
            throw erreurPrincipale;
          }
        }
      }
      setUtilisateur(reponse);
      return reponse;
    } catch (err) {
      setErreur(err.message);
      throw err;
    } finally {
      setChargement(false);
    }
  }, []);

  const inscrire = useCallback(async (donnees) => {
    setChargement(true);
    setErreur(null);
    try {
      const reponse = await authApi.inscrireAdoptant(donnees);
      return reponse;
    } catch (err) {
      setErreur(err.message);
      throw err;
    } finally {
      setChargement(false);
    }
  }, []);

  const deconnecter = useCallback(async () => {
    const session = utilisateur;
    try {
      if (session?.role === ROLES.PERSONNEL && session?.token) {
        await authApi.deconnecterPersonnel();
      }
    } catch {
      // Local state must be cleared even if the revocation request fails.
    } finally {
      setUtilisateur(null);
      setErreur(null);
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [utilisateur]);

  const valeur = {
    utilisateur,
    estConnecte: Boolean(utilisateur) && !estExpiree(utilisateur),
    estPersonnel: utilisateur?.role === ROLES.PERSONNEL,
    estAdoptant: utilisateur?.role === ROLES.ADOPTANT,
    chargement,
    erreur,
    connecter,
    inscrire,
    deconnecter,
    reinitialiserErreur: () => setErreur(null),
  };

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>;
}
