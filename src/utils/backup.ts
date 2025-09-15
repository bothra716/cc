import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const SQLITE_DIR = 'SQLite/';
const DB_NAME = 'costcalc.db';
const DB_PATH = SQLITE_DIR + DB_NAME;

export async function exportDatabase(): Promise<string> {
  // Ensure DB exists
  const info = await FileSystem.getInfoAsync(DB_PATH);
  if (!info.exists) {
    throw new Error('Database file not found yet. Open the app once to initialize.');
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(DB_PATH, { mimeType: 'application/octet-stream', dialogTitle: 'Share backup' });
  }
  return DB_PATH;
}

export async function importDatabase(fromUri: string): Promise<void> {
  // Ensure SQLite directory exists
  const dirInfo = await FileSystem.getInfoAsync(SQLITE_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(SQLITE_DIR, { intermediates: true });
  }
  // Copy provided file to app SQLite directory
  await FileSystem.copyAsync({ from: fromUri, to: DB_PATH });
}
