import map from "./brazil-map.json";

/** Mesma projeção de scripts/gerar-localidades.mjs. */
const K = 12.5, X0 = -74.2, Y0 = 5.5;
/** Folga para praia e ilha, que o desenho simplificado do mapa deixa de fora: cerca de 60 km. */
const MARGIN = 0.55 * K;

type Point = [number, number];
let shapes: { uf: string; rings: Point[][] }[] | undefined;
const parse = () => map.map(s => ({
  uf: s.uf,
  rings: s.d.slice(1, -1).split("ZM").map(r => r.split("L").map(p => p.split(" ").map(Number) as Point)),
}))
  // O contorno de Goiás passa por cima do Distrito Federal, então o DF é testado antes.
  .sort((a, b) => Number(b.uf === "df") - Number(a.uf === "df"));

function inside([x, y]: Point, ring: Point[]) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]!, [bx, by] = ring[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}
function distance([x, y]: Point, ring: Point[]) {
  let min = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j]!, [bx, by] = ring[i]!, dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return min;
}

/** Estado em que o ponto está, ou nada se for fora do Brasil. Perto da divisa pode errar: o mapa é simplificado. */
export function stateAt(latitude: number, longitude: number): string | undefined {
  const p: Point = [(longitude - X0) * K, (Y0 - latitude) * K];
  shapes ??= parse();
  const hit = shapes.find(s => s.rings.some(r => inside(p, r)));
  if (hit) return hit.uf;
  const near = shapes.map(s => ({ uf: s.uf, d: Math.min(...s.rings.map(r => distance(p, r))) })).sort((a, b) => a.d - b.d)[0]!;
  return near.d <= MARGIN ? near.uf : undefined;
}

/** Pede a posição ao navegador e a troca pelo estado aqui mesmo: a posição não sai do aparelho nem é guardada. */
export const locateState = () => new Promise<string>((ok, fail) => {
  if (!navigator.geolocation) return fail(new Error("Este navegador não informa a localização. Escolha o estado na lista."));
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const uf = stateAt(coords.latitude, coords.longitude);
      if (uf) ok(uf); else fail(new Error("Você parece estar fora do Brasil. Escolha o estado na lista."));
    },
    e => fail(new Error(e.code === e.PERMISSION_DENIED
      ? "A localização está bloqueada para este site. Libere nas configurações do navegador ou escolha na lista."
      : "Não conseguimos descobrir onde você está. Escolha o estado na lista.")),
    // Para saber o estado basta a posição aproximada, que é mais rápida e não liga o GPS.
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 });
});

const ASKED = "lugar-perguntado";
/** O site pergunta sozinho uma vez só. Depois disso, quem quiser usa o botão em "Onde você quer alugar?". */
export function firstAsk() {
  try {
    if (localStorage.getItem(ASKED)) return false;
    localStorage.setItem(ASKED, "1");
    return true;
  } catch { return false; } // sem armazenamento, perguntaria a cada visita
}
