const API_URL = import.meta.env.VITE_API_URL ?? '/api';

function lireSession() {
  try {
    const raw = localStorage.getItem('rafiq_session');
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

async function requete(path, options = {}) {
  const { headers = {}, ...reste } = options;

  const headersFinaux = { ...headers };
  if (reste.body instanceof FormData) {
    delete headersFinaux['Content-Type'];
  } else if (!headersFinaux['Content-Type']) {
    headersFinaux['Content-Type'] = 'application/json';
  }

  const user = lireSession();
  if (user?.role === 'PERSONNEL' && user?.id) {
    if (!headersFinaux['X-Personnel-Id']) {
      headersFinaux['X-Personnel-Id'] = String(user.id);
    }
    if (!headersFinaux['X-User-Role']) {
      headersFinaux['X-User-Role'] = 'PERSONNEL';
    }
  }

  const reponse = await fetch(`${API_URL}${path}`, {
    ...reste,
    headers: headersFinaux,
  });

  if (reponse.status === 204) {
    return null;
  }

  const texte = await reponse.text();
  const donnees = analyserReponse(texte);

  if (!reponse.ok) {
    const message = donnees?.erreur ?? texte ?? `Erreur HTTP ${reponse.status}`;
    throw new Error(message);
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