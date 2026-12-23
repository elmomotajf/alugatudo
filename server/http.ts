import type { NextFunction, Request, Response } from "express";
import pg from "pg";
import { ZodError, type z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const i of result.error.issues) fields[i.path.join(".")] ??= i.message;
  throw new HttpError(400, "Confira os campos destacados.", fields);
}

/** Id numérico de rota; fora do int4 o Postgres daria erro 500. */
export function idParam(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) throw new HttpError(404, "Não encontrado.");
  return id;
}

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError)
    return void res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
  // Caracteres que o Postgres não armazena (nulo, surrogate solto): o pedido é que está errado.
  if (err instanceof pg.DatabaseError && ["22021", "22P02", "22P05"].includes(err.code ?? ""))
    return void res.status(400).json({ error: { message: "O texto tem caracteres inválidos. Digite de novo sem colar." } });
  const status = err instanceof ZodError ? 400 : (err as { status?: number }).status;
  if (status === 413) return void res.status(413).json({ error: { message: "Arquivo grande demais." } });
  if (status && status >= 400 && status < 500) return void res.status(status).json({ error: { message: "Requisição inválida." } });
  console.error(err);
  res.status(500).json({ error: { message: "Algo deu errado do nosso lado. Tente de novo." } });
}
