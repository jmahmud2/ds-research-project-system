/** Spreadsheet types staff may upload, plus sample-file download. */
export const SPREADSHEET_ACCEPT =
  ".csv,.tsv,.xlsx,.xlsm,.xls,.ods,text/csv,text/tab-separated-values,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet";

export const SPREADSHEET_HINT = "Drop a CSV, Excel, or OpenDocument file here OR";

export type SampleFormat = "csv" | "xlsx" | "xls" | "ods";

export function isSpreadsheetFile(name: string) {
  return /\.(csv|tsv|xlsx|xlsm|xls|ods)$/i.test(name);
}

function parseCsvText(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim()));
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadSpreadsheetSample(csv: string, filename: string, format: SampleFormat) {
  if (format === "csv") {
    saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
    return;
  }
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(parseCsvText(csv)), "Sample");
  const buffer = XLSX.write(workbook, { bookType: format, type: "array" }) as ArrayBuffer;
  const mime =
    format === "xlsx"
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : format === "xls"
        ? "application/vnd.ms-excel"
        : "application/vnd.oasis.opendocument.spreadsheet";
  saveBlob(new Blob([buffer], { type: mime }), `${filename}.${format}`);
}
