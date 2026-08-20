import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { ReportResult } from '../../shared/types';

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

export function reportCsv(report: ReportResult): Buffer {
  const output = [['Report', report.title], ['Period', `${report.from} to ${report.to}`], ['Generated', report.generatedAt], [], ['Currency', 'Account', 'Class', 'Amount']];
  for (const section of report.sections) { for (const row of section.rows) output.push([section.currency, row.name, row.class ?? '', row.amount]); output.push([section.currency, 'Total', '', section.total]); }
  if (report.trend?.length) { output.push([], ['Month', 'Currency', 'Income', 'Expenses']); for (const point of report.trend) output.push([point.month, point.currency, point.income, point.expenses]); }
  return Buffer.from(output.map((values) => values.map((value) => csvCell(String(value))).join(',')).join('\r\n'), 'utf8');
}

export async function reportXlsx(report: ReportResult): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook(); workbook.creator = 'Arham Ledger'; const sheet = workbook.addWorksheet(report.title.slice(0, 31));
  sheet.addRow([report.title]); sheet.addRow([`${report.from} to ${report.to}`]); sheet.addRow([]); sheet.addRow(['Currency', 'Account', 'Class', 'Amount']);
  for (const section of report.sections) { for (const item of section.rows) sheet.addRow([section.currency, item.name, item.class ?? '', item.amount]); const total = sheet.addRow([section.currency, 'Total', '', section.total]); total.font = { bold: true }; }
  if (report.trend?.length) { sheet.addRow([]); sheet.addRow(['Month', 'Currency', 'Income', 'Expenses']); for (const point of report.trend) sheet.addRow([point.month, point.currency, point.income, point.expenses]); }
  sheet.columns = [{ width: 14 }, { width: 38 }, { width: 16 }, { width: 20 }]; sheet.getRow(1).font = { bold: true, size: 16 };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function reportPdf(report: ReportResult): Promise<Buffer> {
  const document = await PDFDocument.create(); const font = await document.embedFont(StandardFonts.Helvetica); const bold = await document.embedFont(StandardFonts.HelveticaBold);
  let page = document.addPage([595, 842]); let y = 800;
  const draw = (text: string, size = 10, isBold = false) => { if (y < 45) { page = document.addPage([595, 842]); y = 800; } page.drawText(text.replace(/[^\x20-\x7E]/g, '-'), { x: 42, y, size, font: isBold ? bold : font, color: rgb(0.12, 0.16, 0.22) }); y -= size + 7; };
  draw(report.title, 18, true); draw(`${report.from} to ${report.to}`, 10); y -= 8;
  for (const section of report.sections) { draw(section.currency, 12, true); for (const item of section.rows) draw(`${item.name} (${item.class ?? ''})    ${item.amount}`); draw(`Total    ${section.total}`, 11, true); y -= 8; }
  if (report.trend?.length) { draw('Monthly trend', 12, true); for (const point of report.trend) draw(`${point.month} · ${point.currency}    Income ${point.income}    Expenses ${point.expenses}`); }
  if (report.excludesDeleted) draw('Disclosure: soft-deleted entries are excluded.', 9);
  return Buffer.from(await document.save());
}
