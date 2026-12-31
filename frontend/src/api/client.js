const API_URL = import.meta.env.VITE_API_URL ?? '/api';
const STORAGE_KEY = 'rafiq_session';
const SESSION_EXPIRED_EVENT = 'rafiq:session-expired';

function lireSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function analyserReponse(texte) {
  if (!texte) return null;
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

function estRequeteDeConnexion(path) {
  return path === '/auth/personnels/login' || path === '/auth/adoptants/login';
}

function signalerSessionExpiree() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

async function requete(path, options = {}) {
  const { headers = {}, ...reste } = options;

  const headersFinaux = { ...headers };
  if (reste.body instanceof FormData) {
    delete headersFinaux['Content-Type'];
  } else if (!headersFinaux['Content-Type']) {
    headersFinaux['Content-Type'] = 'application/json';
  }

  const user = lireSession();
  if (user?.role === 'PERSONNEL' && user?.token && !headersFinaux['Authorization']) {
    headersFinaux['Authorization'] = `Bearer ${user.token}`;
  }

  const reponse = await fetch(`${API_URL}${path}`, {
    ...reste,
    headers: headersFinaux,
  });

  if (reponse.status === 401 && user?.role === 'PERSONNEL' && !estRequeteDeConnexion(path)) {
    signalerSessionExpiree();
  }

  if (reponse.status === 204) {
    return null;
  }

  const texte = await reponse.text();
  const donnees = analyserReponse(texte);

  if (!reponse.ok) {
    const message = donnees?.erreur ?? texte ?? `Erreur HTTP ${reponse.status}`;
    const erreur = new Error(message);
    erreur.status = reponse.status;
    throw erreur;
  }

  return donnees;
}

export const api = {
  get: (path, options) => requete(path, { ...options, method: 'GET' }),
  post: (path, body, options) =>
    requete(path, { ...options, method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: (path, body, options) =>
    requete(path, { ...options, method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: (path, options) => requete(path, { ...options, method: 'DELETE' }),
  upload: (path, formData, options) =>
    requete(path, { ...options, method: 'POST', body: formData }),
};
