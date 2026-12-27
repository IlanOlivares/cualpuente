import Storage from 'expo-sqlite/kv-store';

// Reads and writes never throw: with nothing remembered, the app still works.
export function read<T>(key: string): T | null {
  try { return JSON.parse(Storage.getItemSync(key) || 'null'); } catch { return null; }
}
export function write(key: string, value: unknown) {
  Storage.setItem(key, JSON.stringify(value)).catch(() => {});
}
