export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

async function read<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.error?.message ?? "Não foi possível falar com o servidor.", res.status, body?.error?.fields);
  return body as T;
}
const offline = () => { throw new ApiError("Sem conexão. Verifique sua internet e tente de novo.", 0); };

export function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  return fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(offline).then(r => read<T>(r));
}
export const uploadPhoto = <T,>(file: Blob, path = "/uploads", method = "POST") =>
  fetch(`/api${path}`, { method, headers: { "Content-Type": file.type }, body: file }).catch(offline).then(r => read<T>(r));
