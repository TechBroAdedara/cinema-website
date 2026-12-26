export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  const headers = new Headers(init?.headers);
  if (typeof init?.body === 'string' && init.body.length > 0 && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if ((init?.body == null || init.body === '') && headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
    headers.delete('Content-Type');
  }
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    cache: init?.cache ?? 'no-store',
    credentials: 'include',
    headers,
  });

  let payload: {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  };
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    throw new Error(`Request failed with status ${response.status}`);
  }

  if (!response.ok || !payload.success) {
    throw new Error(payload.error?.message ?? `Request failed with status ${response.status}`);
  }

  return payload.data as T;
}
