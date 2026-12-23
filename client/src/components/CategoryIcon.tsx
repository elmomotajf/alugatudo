import { Accessibility, Armchair, Baby, Bike, Building2, Camera, Car, Drill, Guitar, Package, PartyPopper, Shirt, Tractor, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  veiculos: Car, maquinas: Tractor, ferramentas: Drill, festas: PartyPopper, eletronicos: Camera, moveis: Armchair, imoveis: Building2,
  esportes: Bike, musica: Guitar, moda: Shirt, bebes: Baby, saude: Accessibility, outros: Package,
};
export function CategoryIcon({ id, className }: { id: string; className?: string }) {
  const Icon = ICONS[id] ?? Package;
  return <Icon className={className} strokeWidth={1.5} aria-hidden />;
}
