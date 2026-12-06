import type { AdminConfig, UserProfile } from '../types/akrmna.ts';

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function safeHref(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function assetUrl(rawUrl: string | undefined | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const cleanPath = trimmed.replace(/^\/+/, '');
  if (base && cleanPath.startsWith(`${base.replace(/^\//, '')}/`)) {
    return `/${cleanPath}`;
  }
  return `${base}/${cleanPath}`;
}

export function apiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function isUserAdmin(user: UserProfile | null, adminConfig: AdminConfig): boolean {
  if (!user) return false;
  const isPrimary =
    !adminConfig.primaryAdminAbsent &&
    user.email.toLowerCase() === adminConfig.primaryAdminEmail.toLowerCase();
  const isActing = adminConfig.primaryAdminAbsent && adminConfig.actingPrimaryAdminId === user.id;
  const isDelegated = adminConfig.delegatedAdminIds.includes(user.id);
  return isPrimary || isActing || isDelegated;
}

export function isPrimaryAuthority(user: UserProfile | null, adminConfig: AdminConfig): boolean {
  if (!user) return false;
  if (!adminConfig.primaryAdminAbsent && user.email.toLowerCase() === adminConfig.primaryAdminEmail.toLowerCase()) {
    return true;
  }
  if (adminConfig.primaryAdminAbsent && adminConfig.actingPrimaryAdminId === user.id) {
    return true;
  }
  return false;
}

export function hasActivePlatformAccess(
  user: UserProfile | null,
  adminConfig?: AdminConfig
): { canWrite: boolean; reason: string; statusLabel: string } {
  if (!user) {
    return { canWrite: false, reason: 'Sign in with Google to create or participate.', statusLabel: 'Guest (Read Only)' };
  }
  if (user.status === 'blocked') {
    return { canWrite: false, reason: 'Your account is blocked by administration.', statusLabel: 'Blocked' };
  }
  if (user.status === 'frozen') {
    if (!user.frozenUntil || new Date(user.frozenUntil).getTime() > Date.now()) {
      return {
        canWrite: false,
        reason: `Account frozen${user.frozenUntil ? ` until ${user.frozenUntil.slice(0, 10)}` : ''}.`,
        statusLabel: 'Frozen (Read Only)',
      };
    }
  }
  if (adminConfig && isUserAdmin(user, adminConfig)) {
    return { canWrite: true, reason: '', statusLabel: 'Admin Authority' };
  }
  const now = Date.now();
  if (user.freeGrantFrom && user.freeGrantTo) {
    const from = new Date(user.freeGrantFrom).getTime();
    const to = new Date(user.freeGrantTo).getTime() + 86400 * 1000;
    if (now >= from && now <= to) {
      return { canWrite: true, reason: '', statusLabel: 'Admin Free Grant Active' };
    }
  }
  if (user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt).getTime() > now) {
    return { canWrite: true, reason: '', statusLabel: 'Annual Subscription Active' };
  }
  // 3-day monthly free trial check
  const trialStart = new Date(user.trialStartedAt).getTime();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  if (now - trialStart <= threeDaysMs) {
    const daysLeft = Math.max(1, Math.ceil((threeDaysMs - (now - trialStart)) / (24 * 60 * 60 * 1000)));
    return { canWrite: true, reason: '', statusLabel: `Monthly Free Trial (${daysLeft}d left)` };
  }
  return {
    canWrite: false,
    reason: 'Your 3-day monthly free trial ended. Pay the annual platform fee via Alirada Pay to unlock participation.',
    statusLabel: 'Read Only (Trial Ended)',
  };
}

export type DateFilterPreset = 'all' | 'today' | 'week' | 'month' | 'custom' | 'ymd';

export function matchesDateFilter(
  isoDate: string,
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string,
  yearFilter?: string,
  monthFilter?: string,
  dayFilter?: string
): boolean {
  if (preset === 'all') return true;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return true;
  const now = new Date();

  if (preset === 'today') {
    return target.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
  }
  if (preset === 'week') {
    return now.getTime() - target.getTime() <= 7 * 86400 * 1000;
  }
  if (preset === 'month') {
    return target.getUTCFullYear() === now.getUTCFullYear() && target.getUTCMonth() === now.getUTCMonth();
  }
  if (preset === 'custom') {
    const dayStr = target.toISOString().slice(0, 10);
    if (customStart && dayStr < customStart) return false;
    if (customEnd && dayStr > customEnd) return false;
    return true;
  }
  if (preset === 'ymd') {
    const y = String(target.getUTCFullYear());
    const m = String(target.getUTCMonth() + 1).padStart(2, '0');
    const d = String(target.getUTCDate()).padStart(2, '0');
    if (yearFilter && y !== yearFilter) return false;
    if (monthFilter && m !== monthFilter.padStart(2, '0')) return false;
    if (dayFilter && d !== dayFilter.padStart(2, '0')) return false;
    return true;
  }
  return true;
}

export function getLocalEmergencyNumbers(country: string): {
  police: string;
  ambulance: string;
  fire: string;
  unified: string;
} {
  const c = country.toLowerCase();
  if (c.includes('saudi')) return { police: '999', ambulance: '997', fire: '998', unified: '911' };
  if (c.includes('emirates') || c.includes('uae')) return { police: '999', ambulance: '998', fire: '997', unified: '999' };
  if (c.includes('united kingdom') || c.includes('uk')) return { police: '999', ambulance: '999', fire: '999', unified: '112' };
  if (c.includes('japan')) return { police: '110', ambulance: '119', fire: '119', unified: '110' };
  if (c.includes('egypt')) return { police: '122', ambulance: '123', fire: '180', unified: '112' };
  if (c.includes('united states') || c.includes('usa')) return { police: '911', ambulance: '911', fire: '911', unified: '911' };
  return { police: '112', ambulance: '112', fire: '112', unified: '112' };
}
