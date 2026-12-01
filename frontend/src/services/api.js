const API_BASE = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detalhes = Array.isArray(data.detalhes) ? ` ${data.detalhes.join(' ')}` : '';
    throw new Error((data.erro || 'Erro na requisição.') + detalhes);
  }
  return data;
}

export function fetchRecursos() {
  return request('/recursos');
}

export function fetchConsumos(recurso = '') {
  const query = recurso ? `?recurso=${encodeURIComponent(recurso)}` : '';
  return request(`/consumos${query}`);
}

export function criarConsumo(payload) {
  return request('/consumos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function removerConsumo(id) {
  return request(`/consumos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function popularSeed() {
  return request('/seed', { method: 'POST' });
}
