import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

export interface ReportPayload {
  title: string;
  subtitle: string;
  columns: Array<{ key: string; header: string; width: number }>;
  rows: Array<Record<string, string | number>>;
  summary: Array<{ label: string; value: string }>;
}

export async function generateExcelBuffer(report: ReportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Sistem Informasi Tahfidz Pesantren';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Laporan Tahfidz', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  const colCount = report.columns.length;
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = report.title;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 28;

  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = `${report.subtitle}  |  Dicetak: ${new Date().toLocaleDateString('id-ID')}`;
  subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FF64748B' } };
  sheet.getRow(2).height = 18;

  sheet.mergeCells(3, 1, 3, colCount);
  const summaryCell = sheet.getCell(3, 1);
  summaryCell.value = report.summary.map((s) => `${s.label}: ${s.value}`).join('   •   ');
  summaryCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F6B4B' } };
  sheet.getRow(3).height = 20;

  sheet.getRow(4).height = 8;

  const headerRow = sheet.getRow(5);
  headerRow.height = 24;
  report.columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F6B4B' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF0B533A' } },
      bottom: { style: 'thin', color: { argb: 'FF0B533A' } },
      left: { style: 'thin', color: { argb: 'FF0B533A' } },
      right: { style: 'thin', color: { argb: 'FF0B533A' } },
    };
    sheet.getColumn(i + 1).width = col.width;
  });

  report.rows.forEach((rowData, rowIdx) => {
    const row = sheet.getRow(6 + rowIdx);
    row.height = 20;
    const isAlt = rowIdx % 2 === 1;
    report.columns.forEach((col, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = rowData[col.key] ?? '-';
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
      if (isAlt) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: typeof rowData[col.key] === 'number' ? 'right' : 'left',
      };
    });
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generatePdfBuffer(report: ReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      layout: 'landscape',
      size: 'A4',
      margin: 32,
      info: {
        Title: report.title,
        Author: 'Sistem Informasi Tahfidz Pesantren',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const startX = doc.page.margins.left;

    // Header
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0F172A').text(report.title, startX, 32);
    doc.font('Helvetica').fontSize(9.5).fillColor('#64748B').text(
      `${report.subtitle}  |  Dicetak: ${new Date().toLocaleDateString('id-ID')}`,
      startX,
      54
    );

    // Summary line
    const summaryText = report.summary.map((s) => `${s.label}: ${s.value}`).join('    |    ');
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0F6B4B').text(summaryText, startX, 72);

    // Divider
    doc.moveTo(startX, 90).lineTo(startX + pageWidth, 90).strokeColor('#CBD5E1').lineWidth(0.75).stroke();

    // Calculate column widths proportionally
    const totalDeclaredWidth = report.columns.reduce((acc, c) => acc + c.width, 0);
    const colWidths = report.columns.map((c) => (c.width / totalDeclaredWidth) * pageWidth);

    const drawHeader = (y: number): number => {
      doc.rect(startX, y, pageWidth, 22).fill('#0F6B4B');
      let x = startX;
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
      report.columns.forEach((col, i) => {
        doc.text(col.header, x + 5, y + 7, { width: colWidths[i] - 10, lineBreak: false, ellipsis: true });
        x += colWidths[i];
      });
      return y + 22;
    };

    let y = drawHeader(100);
    const rowHeight = 19;
    const bottomLimit = doc.page.height - doc.page.margins.bottom - 20;

    if (report.rows.length === 0) {
      doc.font('Helvetica').fontSize(9).fillColor('#64748B').text('Tidak ada data untuk filter yang dipilih.', startX + 6, y + 12);
    } else {
      report.rows.forEach((row, rIdx) => {
        if (y + rowHeight > bottomLimit) {
          doc.addPage({ layout: 'landscape', size: 'A4', margin: 32 });
          y = drawHeader(36);
        }

        if (rIdx % 2 === 1) {
          doc.rect(startX, y, pageWidth, rowHeight).fill('#F8FAFC');
        }

        let x = startX;
        doc.font('Helvetica').fontSize(7.8).fillColor('#1E293B');
        report.columns.forEach((col, i) => {
          const val = row[col.key] ?? '-';
          doc.text(String(val), x + 5, y + 5, {
            width: colWidths[i] - 10,
            lineBreak: false,
            ellipsis: true,
            align: typeof val === 'number' ? 'right' : 'left',
          });
          x += colWidths[i];
        });

        doc.moveTo(startX, y + rowHeight).lineTo(startX + pageWidth, y + rowHeight).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
        y += rowHeight;
      });
    }

    doc.end();
  });
}
