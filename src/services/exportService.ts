import * as XLSX from 'xlsx';

/**
 * تصدير صفوف إلى ملف Excel (.xlsx) داخل المتصفح.
 * لا يُرسل أي شيء إلى الخادم: الملف يُنشأ محلياً ثم يُحمَّل.
 * الأعمدة تُعرّف بالعربية، والترتيب حسب مفاتيح الكائن المعطاة.
 */
export interface ExportColumn<T> {
  header: string;            // اسم العمود بالعربية
  value: (row: T) => string | number;
}

export function exportToExcel<T>(
  fileName: string,
  sheetName: string,
  columns: ExportColumn<T>[],
  rows: T[],
): void {
  const data = [
    columns.map(c => c.header),
    ...rows.map(r => columns.map(c => c.value(r))),
  ];
  const sheet = XLSX.utils.aoa_to_sheet(data);
  // عرض أعمدة معقول حتى يكون الملف مقروءاً عند الفتح
  sheet['!cols'] = columns.map(c => ({
    wch: Math.max(12, c.header.length + 4),
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName.slice(0, 31));
  // اتجاه من اليمين لليسار للمصنف كله (العربية)
  book.Workbook = { ...(book.Workbook || {}), Views: [{ RTL: true }] };
  XLSX.writeFile(book, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
