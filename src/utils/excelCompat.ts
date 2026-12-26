import ExcelJS from "exceljs";
import { downloadWorkbookBuffer } from "./excelHelper";

/**
 * Lightweight, zero-CVE SheetJS-compatible facade backed by `exceljs`.
 * Replaces vulnerable `xlsx@0.18.5` across legacy export/import screens.
 */
interface CompatSheet {
  __rows: any[][];
  __cols?: Array<{ wch?: number }>;
  [key: string]: any;
}

interface CompatWorkbook {
  SheetNames: string[];
  Sheets: Record<string, CompatSheet>;
}

export const utils = {
  book_new(): CompatWorkbook {
    return { SheetNames: [], Sheets: {} };
  },

  json_to_sheet(data: Record<string, any>[]): CompatSheet {
    if (!Array.isArray(data) || data.length === 0) {
      return { __rows: [] };
    }
    const headers: string[] = [];
    const headerSet = new Set<string>();
    for (const row of data) {
      if (row && typeof row === "object") {
        for (const k of Object.keys(row)) {
          if (!headerSet.has(k)) {
            headerSet.add(k);
            headers.push(k);
          }
        }
      }
    }
    const rows: any[][] = [headers];
    for (const row of data) {
      rows.push(headers.map((h) => row?.[h] ?? ""));
    }
    return { __rows: rows };
  },

  aoa_to_sheet(aoa: any[][]): CompatSheet {
    return { __rows: Array.isArray(aoa) ? aoa : [] };
  },

  book_append_sheet(wb: CompatWorkbook, ws: CompatSheet, name: string): void {
    const safeName = String(name || "Sheet")
      .replace(/[\\/?*[\]]/g, "_")
      .slice(0, 31);
    wb.SheetNames.push(safeName);
    wb.Sheets[safeName] = ws;
  },

  sheet_to_json(ws: any, _opts?: any): Record<string, any>[] {
    if (!ws || !Array.isArray(ws.__rows) || ws.__rows.length === 0) return [];
    const headers = ws.__rows[0].map((h: any) => String(h ?? "").trim());
    const out: Record<string, any>[] = [];
    for (let i = 1; i < ws.__rows.length; i++) {
      const r = ws.__rows[i] || [];
      const obj: Record<string, any> = {};
      let hasVal = false;
      headers.forEach((h: string, idx: number) => {
        if (!h) return;
        const v = r[idx] ?? "";
        if (v !== "") hasVal = true;
        obj[h] = v;
      });
      if (hasVal) out.push(obj);
    }
    return out;
  },
};

export function writeFile(wb: CompatWorkbook, filename: string): void {
  const workbook = new ExcelJS.Workbook();
  for (const name of wb.SheetNames) {
    const compat = wb.Sheets[name];
    const ws = workbook.addWorksheet(name || "Sheet");
    const rows = compat?.__rows || [];
    for (const r of rows) {
      ws.addRow(r);
    }
    if (rows.length > 0) {
      ws.getRow(1).font = { bold: true };
    }
    const cols = compat?.["!cols"] || compat?.__cols;
    if (Array.isArray(cols)) {
      cols.forEach((c: any, idx: number) => {
        if (c?.wch) ws.getColumn(idx + 1).width = Number(c.wch);
      });
    }
  }
  void downloadWorkbookBuffer(workbook, filename);
}

export function read(_data: any, _opts?: any): CompatWorkbook {
  throw new Error(
    "Use async readExcelFileToJson() from '@/utils/excelHelper' for reading Excel uploads."
  );
}
