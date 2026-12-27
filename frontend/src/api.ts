export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = sessionStorage.getItem('token')
  const r = await fetch(import.meta.env.VITE_API_URL + path, { method, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    headers: { ...(!(body instanceof FormData) && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) } })
  if (r.status === 401 && token) { sessionStorage.clear(); location.assign('/admin') }
  if (!r.ok) throw new Error(r.status === 401 ? 'Wrong email or password.' : r.status === 429 ? 'Too many attempts. Wait a minute.' : (await r.json().catch(() => null))?.error ?? 'Request failed.')
  return r.status === 204 ? undefined as T : r.json()
}
