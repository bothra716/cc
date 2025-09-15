import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import XLSX from 'xlsx';
import { getJournalDetail } from '../db';

export async function exportJournalAsXlsx(journalId: number): Promise<string> {
  const detail = await getJournalDetail(journalId);

  const data = [
    ['Journal', `#${detail.journal.id}`],
    ['Date', detail.journal.created_at ?? ''],
    [],
    ['Consumption'],
    ['Material', 'Qty', 'Unit', 'Rate', 'Amount'],
    ...detail.consumption.map((l) => [l.name, l.qty, l.unit, l.rate, l.amount]),
    [],
    ['Production'],
    ['Product', 'Qty'],
    ...detail.production.map((l) => [l.name, l.qty]),
    [],
    ['Total Consumption', detail.journal.total_consumption],
    ['Produced Qty', detail.journal.produced_qty],
    ['Cost per Unit', detail.journal.cost_per_unit],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Journal');
  const wbout = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });

  // Use type assertion to resolve TypeScript compatibility issues
  const fs: any = FileSystem;
  const dirUri = fs.documentDirectory || fs.cacheDirectory || './';

  const fileUri = `${dirUri}journal_${journalId}.xlsx`;

  await FileSystem.writeAsStringAsync(fileUri, wbout, {
    encoding: 'base64'
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  return fileUri;
}
