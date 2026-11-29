import { supabase } from './supabase';

type ApiResponse<T = any> = { data: T };

async function request<T = any>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
  const { data, error } = await supabase.functions.invoke('trade-desk-api', {
    body: { method, path, body },
  });

  if (error) {
    let message = error.message || 'Trade Desk request failed.';
    try {
      const response = (error as any).context;
      if (response instanceof Response) {
        const payload = await response.clone().json();
        message = payload.error || message;
      }
    } catch { /* Keep the original SDK error message. */ }
    throw Object.assign(new Error(message), { response: { data: { error: message } } });
  }

  if (data?.error) {
    throw Object.assign(new Error(data.error), { response: { data } });
  }
  return { data: data as T };
}

export const api = {
  get: <T = any>(path: string) => request<T>('GET', path),
  post: <T = any>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T = any>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T = any>(path: string) => request<T>('DELETE', path),
};
