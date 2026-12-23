import http from "node:http";

/** Imita a API do Resend: guarda o que o servidor enviou para os testes lerem. */
const sent: { from: string; to: string[]; subject: string; text: string }[] = [];
http.createServer((req, res) => {
  const json = (status: number, body: unknown) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.method === "GET") return json(200, sent);
  let body = "";
  req.on("data", c => { body += c; }).on("end", () => {
    if (req.url !== "/emails" || req.headers.authorization !== "Bearer chave-de-teste" || !req.headers["idempotency-key"]) return json(401, { message: "recusado" });
    sent.push(JSON.parse(body));
    json(200, { id: String(sent.length) });
  });
}).listen(Number(process.env.PORT));
