import { createBackup, parseBackup, restoreBackup, type EnumerableStorage } from '../store/backup';

/** `localStorage`, or null when the browser blocks it. */
export function browserBackupStorage(): EnumerableStorage {
  return window.localStorage;
}

export function backupFileName(now = new Date()): string {
  return `kandle-backup-${now.toISOString().slice(0, 10)}.json`;
}

/** Saves a backup of `storage` as a JSON file download. */
export function downloadBackup(storage: EnumerableStorage): void {
  const blob = new Blob([JSON.stringify(createBackup(storage), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Reads a backup file and, once `confirm` agrees, writes it into `storage`. Returns the number
 * of keys written, or null when the user said no. Throws with a readable message for a bad file.
 */
export async function readBackupFile(file: File, storage: EnumerableStorage, confirm: () => boolean): Promise<number | null> {
  const backup = parseBackup(await file.text());
  if (!confirm()) return null;
  return restoreBackup(storage, backup);
}
