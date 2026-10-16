import { UserRole } from '../types';

let currentRole: UserRole = 'CFO_ADMIN';
let currentUserId = 'usr-cfo-1';

export function setActiveRole(role: UserRole, userId = 'usr-cfo-1') {
  currentRole = role;
  currentUserId = userId;
  localStorage.setItem('upvolt_role', role);
  localStorage.setItem('upvolt_userId', userId);
}

export function getActiveRole(): UserRole {
  return (localStorage.getItem('upvolt_role') as UserRole) || currentRole;
}

export function getActiveUserId(): string {
  return localStorage.getItem('upvolt_userId') || currentUserId;
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('x-user-role', getActiveRole());
  headers.set('x-user-id', getActiveUserId());

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}: Request failed`);
  }

  return data as T;
}
