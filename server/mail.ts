import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { config } from "./config";

/** Texto puro: chega melhor, não tem imagem nem rastreio. */
export type Mail = { to: string; subject: string; text: string };

/** Envia pela API do Resend. Sem chave, em desenvolvimento, mostra o e-mail no terminal. */
export async function sendMail({ to, subject, text }: Mail) {
  // Em produção o log não pode receber o link de troca de senha.
  if (!config.mail && config.production) throw new Error("e-mail não enviado: falta configurar o Resend");
  if (!config.mail) return void console.log(`\n--- e-mail para ${to}\n${subject}\n\n${text}\n---\n`);
  // A mesma chave em todas as tentativas impede e-mail repetido.
  const key = `alugatudo/${randomUUID()}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${config.mail.baseUrl}/emails`, {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${config.mail.apiKey}`, "Content-Type": "application/json", "User-Agent": "alugatudo", "Idempotency-Key": key },
      body: JSON.stringify({ from: config.mail.from, to: [to], subject, text }),
    }).catch((err: unknown) => err as Error);
    if (res instanceof Response && res.ok) return;
    const temporary = !(res instanceof Response) || res.status === 429 || res.status >= 500;
    if (!temporary || attempt === 3)
      throw new Error(`e-mail não enviado: ${res instanceof Response ? `${res.status} ${(await res.text()).slice(0, 300)}` : res.message}`);
    await wait(attempt * 1000);
  }
}
