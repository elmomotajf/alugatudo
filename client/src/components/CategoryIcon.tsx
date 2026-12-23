import {
  ArmchairIcon, BabyCarriageIcon, BicycleIcon, BuildingsIcon, BulldozerIcon, CameraIcon, CarIcon, ConfettiIcon, GuitarIcon, HammerIcon, PackageIcon, TShirtIcon, WheelchairIcon,
  type Icon,
} from "@phosphor-icons/react";

/** Cada categoria tem a sua cor, a mesma em todas as telas. As classes ficam por extenso para o Tailwind achar. */
const LOOK: Record<string, { Icon: Icon; color: string; tile: string }> = {
  veiculos: { Icon: CarIcon, color: "text-sky-400", tile: "bg-sky-400/15" },
  maquinas: { Icon: BulldozerIcon, color: "text-amber-400", tile: "bg-amber-400/15" },
  ferramentas: { Icon: HammerIcon, color: "text-orange-400", tile: "bg-orange-400/15" },
  festas: { Icon: ConfettiIcon, color: "text-pink-400", tile: "bg-pink-400/15" },
  eletronicos: { Icon: CameraIcon, color: "text-violet-400", tile: "bg-violet-400/15" },
  moveis: { Icon: ArmchairIcon, color: "text-teal-300", tile: "bg-teal-300/15" },
  imoveis: { Icon: BuildingsIcon, color: "text-emerald-400", tile: "bg-emerald-400/15" },
  esportes: { Icon: BicycleIcon, color: "text-lime-400", tile: "bg-lime-400/15" },
  musica: { Icon: GuitarIcon, color: "text-red-400", tile: "bg-red-400/15" },
  moda: { Icon: TShirtIcon, color: "text-fuchsia-400", tile: "bg-fuchsia-400/15" },
  bebes: { Icon: BabyCarriageIcon, color: "text-yellow-300", tile: "bg-yellow-300/15" },
  saude: { Icon: WheelchairIcon, color: "text-cyan-300", tile: "bg-cyan-300/15" },
  outros: { Icon: PackageIcon, color: "text-indigo-300", tile: "bg-indigo-300/15" },
};
const look = (id: string) => LOOK[id] ?? LOOK.outros!;

export function CategoryIcon({ id, className = "" }: { id: string; className?: string }) {
  const { Icon, color } = look(id);
  return <Icon weight="duotone" className={`duotone shrink-0 ${color} ${className}`} aria-hidden />;
}

/** Ícone sobre um quadrado da mesma cor. */
export function CategoryTile({ id, size = "size-12" }: { id: string; size?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-xl ${look(id).tile} ${size}`}><CategoryIcon id={id} className="size-[62%]" /></span>;
}
