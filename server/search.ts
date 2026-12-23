import { subcategoryById } from "../shared/categories";
import { PAGE_SIZE, PERIODS, searchParams, searchWords } from "../shared/listing";

const numeric = (v: unknown) => (typeof v === "string" && /^\d{1,9}([.,]\d{1,2})?$/.test(v) ? Number(v.replace(",", ".")) : undefined);

/** Traduz os parâmetros da URL em SQL parametrizado. Alias esperados: l, c (cities), r (regions). */
export function buildSearch(query: Record<string, unknown>) {
  const p = searchParams.parse(query);
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;
  const where = ["l.status = 'active'"];

  const words = searchWords(p.q ?? "");
  if (words.length) {
    const ts = `to_tsquery('portuguese', ${bind(words.map(w => `${w}:*`).join(" & "))})`;
    // Busca só com palavras vazias ("de", "para") não filtra nada em vez de não achar nada.
    where.push(`(numnode(${ts}) = 0 OR l.tsv @@ ${ts})`);
  }
  if (p.categoria) where.push(`l.category = ${bind(p.categoria)}`);
  if (p.sub) where.push(`l.subcategory = ${bind(p.sub)}`);
  for (const def of subcategoryById(p.categoria, p.sub)?.attrs ?? []) {
    if (def.type === "number") {
      const column = () => `replace(l.attrs ->> ${bind(def.key)}, ',', '.')::numeric`;
      for (const [suffix, op] of [["min", ">="], ["max", "<="]] as const) {
        const limit = numeric(query[`a_${def.key}_${suffix}`]);
        if (limit !== undefined) where.push(`${column()} ${op} ${bind(limit)}`);
      }
    }
    const chosen = [query[`a_${def.key}`]].flat().filter(v => def.options?.includes(v as string));
    if (!chosen.length) continue;
    // Escolha única: serve qualquer uma das marcadas. Itens múltiplos: precisa ter todos.
    if (def.type === "select") where.push(`l.attrs ->> ${bind(def.key)} = ANY(${bind(chosen)}::text[])`);
    if (def.type === "multi") where.push(`l.attrs -> ${bind(def.key)} ?& ${bind(chosen)}::text[]`);
  }
  // A localização mais específica já implica as demais.
  if (p.cidade) {
    where.push(`l.city_id = ${bind(p.cidade)}`);
    if (p.zona) where.push(`l.zone = ${bind(p.zona)}`);
    if (p.bairro) where.push(`lower(l.neighborhood) = lower(${bind(p.bairro)})`);
  } else if (p.regiao) where.push(`c.region_id = ${bind(p.regiao)}`);
  else if (p.uf) where.push(`r.uf = ${bind(p.uf.toLowerCase())}`);
  if (p.dono) where.push(`l.user_id = ${bind(p.dono)}`);
  if (p.entrega) where.push("l.delivery");
  if (p.anunciante) where.push(`l.user_id IN (SELECT id FROM users WHERE account_type = ${bind(p.anunciante)})`);

  const column = `l.${PERIODS.find(x => x.id === (p.periodo ?? "dia"))!.column}`;
  const price = p.taxas && p.periodo === "mes" ? `(${column}::bigint + coalesce(l.condo_fee, 0) + coalesce(l.iptu, 0))` : column;
  if (p.periodo) where.push(`${price} IS NOT NULL`);
  if (p.min !== undefined) where.push(`${price} >= ${bind(Math.round(p.min * 100))}`);
  if (p.max !== undefined) where.push(`${price} <= ${bind(Math.round(p.max * 100))}`);

  const recent = "l.created_at DESC, l.id DESC";
  const order = p.ordem === "menor" ? `${price} ASC NULLS LAST, ${recent}`
    : p.ordem === "maior" ? `${price} DESC NULLS LAST, ${recent}` : recent;
  const page = p.pagina ?? 1;
  return { where: where.join(" AND "), params, order, page, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
}
