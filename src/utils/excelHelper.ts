import ExcelJS from "exceljs";

/**
 * Safe Excel helper built on `exceljs` (replaces vulnerable `xlsx@0.18.5`).
 */
export async function downloadWorkbookBuffer(
  workbook: ExcelJS.Workbook,
  filename: string
): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportJsonToExcel(
  rows: Record<string, any>[],
  sheetName: string,
  filename: string,
  columnWidths?: number[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(sheetName.slice(0, 31) || "Sheet1");

  if (rows.length > 0) {
    const headers = Object.keys(rows[0]);
    ws.addRow(headers);
    for (const row of rows) {
      ws.addRow(headers.map((h) => row[h] ?? ""));
    }
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true };
    if (columnWidths && columnWidths.length > 0) {
      columnWidths.forEach((w, idx) => {
        ws.getColumn(idx + 1).width = w;
      });
    } else {
      headers.forEach((h, idx) => {
        ws.getColumn(idx + 1).width = Math.max(h.length + 4, 14);
      });
    }
  } else {
    ws.addRow(["No Data"]);
  }

  await downloadWorkbookBuffer(workbook, filename);
}

export async function exportMultiSheetJsonToExcel(
  sheets: Array<{ name: string; rows: Record<string, any>[] }>,
  filename: string
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  for (const sheet of sheets) {
    const ws = workbook.addWorksheet(sheet.name.slice(0, 31) || "Sheet");
    if (sheet.rows.length > 0) {
      const headers = Object.keys(sheet.rows[0]);
      ws.addRow(headers);
      ws.getRow(1).font = { bold: true };
      for (const row of sheet.rows) {
        ws.addRow(headers.map((h) => row[h] ?? ""));
      }
      headers.forEach((h, idx) => {
        ws.getColumn(idx + 1).width = Math.max(h.length + 4, 14);
      });
    } else {
      ws.addRow(["No Data"]);
    }
  }
  await downloadWorkbookBuffer(workbook, filename);
}

export async function exportAoaToExcel(
  rows: any[][],
  sheetName: string,
  filename: string,
  columnWidths?: number[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(sheetName.slice(0, 31) || "Sheet1");
  for (const row of rows) {
    ws.addRow(row);
  }
  if (columnWidths && columnWidths.length > 0) {
    columnWidths.forEach((w, idx) => {
      ws.getColumn(idx + 1).width = w;
    });
  }
  await downloadWorkbookBuffer(workbook, filename);
}

export async function readExcelFileToJson(
  file: File
): Promise<Record<string, any>[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  const ws = workbook.worksheets[0];
  if (!ws) return [];

  const headers: string[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? "").trim();
  });

  const results: Record<string, any>[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj: Record<string, any> = {};
    let hasValue = false;
    headers.forEach((header, colNumber) => {
      if (!header) return;
      const val = row.getCell(colNumber).value;
      if (val !== null && val !== undefined && val !== "") {
        hasValue = true;
      }
      obj[header] =
        val && typeof val === "object" && "text" in val ? (val as any).text : val ?? "";
    });
    if (hasValue) results.push(obj);
  });
  return results;
}
