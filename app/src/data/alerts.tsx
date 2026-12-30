// The person's alert. The server keeps it and decides when it fires; the phone
// remembers a copy, so the screens can show it at once and offline.
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { Lang, Mode } from '../shared';
import { WORKER } from './api';
import { askPermission, pushToken } from './push';
import { read, write } from './storage';

export const THRESHOLDS = [15, 30, 45, 60];
// Any other time, from 5 minutes to 3 hours: what the server accepts.
export const TIMES = Array.from({ length: 36 }, (_, i) => (i + 1) * 5);

export type Wish = { bridge: string; mode: Mode; below: number; lang: Lang };
export type Alert = Omit<Wish, 'lang'> & { id: string; already: boolean; expires: string };
type Kept = { token: string; alert: Alert } | null;
type Outcome = { is: 'set' | 'denied' | 'failed' } | { is: 'taken'; alert: Alert };

async function call(method: string, path: string, token: string, body?: object) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  try {
    const res = await fetch(`${WORKER}/alerts${path}`, {
      method, signal: stop.signal, cache: 'no-store',
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: res.status === 204 ? null : await res.json() };
  } finally { clearTimeout(timer); }
}

function useAlertValue() {
  const [kept, setKept] = useState<Kept>(() => read<Kept>('alert'));
  const [now, setNow] = useState(Date.now);
  const turn = useRef(0); // counts what the person does, so a slow answer from before it is dropped
  const keep = useCallback((next: Kept) => { setKept(next); write('alert', next); }, []);

  // Whether it is still there: it may have fired. Without an alert, nothing is asked.
  const token = kept?.token;
  const check = useCallback(async () => {
    setNow(Date.now());
    if (!token) return;
    const asked = turn.current;
    const res = await call('GET', '', token).catch(() => null);
    if (res?.status !== 200 || asked !== turn.current) return;
    const alert: Alert | undefined = res.data.alerts[0];
    keep(alert ? { token, alert } : null);
  }, [token, keep]);

  useEffect(() => {
    check();
    const back = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    const arrived = Notifications.addNotificationReceivedListener(() => { check(); });
    const often = setInterval(() => { if (AppState.currentState === 'active') setNow(Date.now()); }, 30000);
    return () => { back.remove(); arrived.remove(); clearInterval(often); };
  }, [check]);

  const set = useCallback(async (wish: Wish, replace?: string): Promise<Outcome> => {
    try {
      if (!(await askPermission(wish.lang))) return { is: 'denied' };
      const mine = await pushToken();
      turn.current += 1;
      const { status, data } = await call('POST', '', mine, { ...wish, replace });
      turn.current += 1;
      if (status === 201) { keep({ token: mine, alert: data }); return { is: 'set' }; }
      if (status === 409 && data.alerts?.[0]) { keep({ token: mine, alert: data.alerts[0] }); return { is: 'taken', alert: data.alerts[0] }; }
    } catch { /* said on the screen */ }
    return { is: 'failed' };
  }, [keep]);

  const remove = useCallback(async (): Promise<boolean> => {
    if (!kept) return true;
    turn.current += 1;
    const res = await call('DELETE', `/${kept.alert.id}`, kept.token).catch(() => null);
    turn.current += 1;
    const gone = res?.status === 204 || res?.status === 404;
    if (gone) keep(null);
    return gone;
  }, [kept, keep]);

  const alert = kept && Date.parse(kept.alert.expires) > now ? kept.alert : null;
  return useMemo(() => ({ alert, set, remove }), [alert, set, remove]);
}

const Alerts = createContext<ReturnType<typeof useAlertValue> | null>(null);
export function AlertsProvider({ children }: { children: ReactNode }) {
  return <Alerts.Provider value={useAlertValue()}>{children}</Alerts.Provider>;
}
export function useAlert() {
  const value = useContext(Alerts);
  if (!value) throw new Error('useAlert needs an AlertsProvider');
  return value;
}

// Tapping a notification opens its bridge, also when that starts the app.
export function OpenFromNotification() {
  const router = useRouter();
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = tapped?.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    Notifications.clearLastNotificationResponse();
    const link = /^\/bridge\/([a-z-]+)\?lane=([a-z]+)$/.exec(url);
    if (link) router.push({ pathname: '/bridge/[id]', params: { id: link[1], lane: link[2] } });
  }, [tapped, router]);
  return null;
}
