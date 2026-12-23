export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

export const OUTDATED = "O site foi atualizado enquanto esta página estava aberta. Recarregue a página e tente de novo.";
/** Página aberta desde antes de uma publicação: o servidor novo pode pedir um campo que esta tela não tem. */
export async function outdated() {
  const mine = document.querySelector('script[src^="/assets/"]')?.getAttribute("src");
  const html = mine && await fetch("/", { cache: "no-store" }).then(r => (r.ok ? r.text() : ""), () => "");
  return Boolean(html && !html.includes(mine!));
}

async function read<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (res.status === 400 && await outdated())
    throw new ApiError(OUTDATED, 400);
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
