import {
  BarChart3,
  Bell,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  MessageSquareQuote,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { DashboardLayout, type DashboardNavItem } from '@/components/layouts/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';

const NAV: DashboardNavItem[] = [
  { label: 'Tableau de bord', path: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Utilisateurs & comptes', path: '/admin/users', icon: Users },
  { label: 'Établissements', path: '/admin/businesses', icon: Store },
  { label: 'Annonces & modération', path: '/admin/listings', icon: Tag },
  { label: 'Avis clients', path: '/admin/reviews', icon: MessageSquareQuote },
  { label: 'Abonnements & essais', path: '/admin/subscriptions', icon: CalendarClock },
  { label: 'Paiements', path: '/admin/payments', icon: CreditCard },
  { label: 'Statistiques', path: '/admin/stats', icon: BarChart3 },
  { label: 'Notifications', path: '/admin/notifications', icon: Bell },
  { label: 'Sécurité', path: '/admin/security', icon: ShieldCheck },
  { label: 'Paramètres généraux', path: '/admin/settings', icon: Settings },
];

export function AdminShell() {
  const { profile } = useAuth();
  return (
    <DashboardLayout
      navItems={NAV}
      spaceLabel="Super Admin"
      spaceName="Mozice Admin"
      subtitle={profile?.email ?? undefined}
      breadcrumb="Administration"
      headerActions={
        <span className="hidden items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary md:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" /> Accès super administrateur
        </span>
      }
    >
      <Outlet />
    </DashboardLayout>
  );
}
