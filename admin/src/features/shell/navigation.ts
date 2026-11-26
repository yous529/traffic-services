import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  FileBadge,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Permission } from '../../domain/enums';
import type { NavCounts } from '../../domain/models';
import type { TKey } from '../../i18n';

export interface NavItem {
  path: string;
  label: TKey;
  icon: LucideIcon;
  permission: Permission;
  count?: keyof NavCounts;
}

/** Sidebar order follows spec §3.1. */
export const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard, permission: 'view_dashboard' },
  { path: '/accounts', label: 'nav.accounts', icon: UserCheck, permission: 'manage_accounts', count: 'accounts' },
  { path: '/licenses', label: 'nav.licenses', icon: ClipboardList, permission: 'manage_license_requests', count: 'licenses' },
  { path: '/exams', label: 'nav.exams', icon: CalendarCheck, permission: 'manage_exams', count: 'exams' },
  { path: '/issuance', label: 'nav.issuance', icon: FileBadge, permission: 'manage_issuance', count: 'issuance' },
  { path: '/violations', label: 'nav.violations', icon: Receipt, permission: 'view_violations', count: 'violations' },
  { path: '/incidents', label: 'nav.incidents', icon: ShieldAlert, permission: 'manage_incidents', count: 'incidents' },
  { path: '/laws', label: 'nav.laws', icon: BookOpen, permission: 'manage_laws' },
  { path: '/users', label: 'nav.users', icon: Users, permission: 'manage_users' },
  { path: '/reports', label: 'nav.reports', icon: BarChart3, permission: 'view_reports' },
  { path: '/settings', label: 'nav.settings', icon: Settings, permission: 'manage_settings' },
];

export function firstAllowedPath(permissions: Permission[]): string {
  return NAV_ITEMS.find((item) => permissions.includes(item.permission))?.path ?? '/login';
}
