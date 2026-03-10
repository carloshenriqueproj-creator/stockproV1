const API_BASE = import.meta.env.VITE_API_BASE_URL?.trim() || '';

function getUrl(path) {
  if (!API_BASE) return '';
  return `${API_BASE}${path}`;
}

export function isSyncApiEnabled() {
  return !!API_BASE;
}

export async function fetchServerState() {
  if (!isSyncApiEnabled()) {
    throw new Error('API de sincronização não configurada');
  }

  const response = await fetch(getUrl('/api/state'));
  if (!response.ok) {
    throw new Error('Falha ao obter estado do servidor');
  }

  return response.json();
}

export async function pushServerState({ baseVersion, payload, deviceId }) {
  if (!isSyncApiEnabled()) {
    throw new Error('API de sincronização não configurada');
  }

  const response = await fetch(getUrl('/api/state/sync'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseVersion, payload, deviceId }),
  });

  const json = await response.json();
  if (!response.ok) {
    const error = new Error(json.message || 'Falha na sincronização');
    error.status = response.status;
    error.payload = json;
    throw error;
  }

  return json;
}
