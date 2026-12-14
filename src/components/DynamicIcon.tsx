import {
  Armchair,
  CakeSlice,
  Calculator,
  ClipboardList,
  Coffee,
  Cookie,
  FileSpreadsheet,
  Flame,
  Gift,
  HandCoins,
  History,
  LayoutDashboard,
  Menu,
  Package,
  PackagePlus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  TicketPercent,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideProps } from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  Store,
  ClipboardList,
  Search,
  LayoutDashboard,
  ShoppingBag,
  Calculator,
  PackagePlus,
  Package,
  Users,
  HandCoins,
  Wallet,
  Armchair,
  FileSpreadsheet,
  Settings,
  QrCode,
  TicketPercent,
  Menu,
  ShieldCheck,
  History,
  Cookie,
  CakeSlice,
  Coffee,
  Flame,
  Gift,
};

export function DynamicIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] || Store;
  return <Icon className={className} aria-hidden="true" />;
}
