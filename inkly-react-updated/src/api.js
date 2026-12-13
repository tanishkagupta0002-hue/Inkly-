// Small wrapper around fetch. It adds the session token and turns server errors into exceptions.
const SESSION_KEY = 'inkly-session';

export function getToken() {
  try {
    return JSON.parse(window.localStorage.getItem(SESSION_KEY))?.token ?? null;
  } catch {
    return null;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.problems = data.problems;
    throw error;
  }
  return data;
}
