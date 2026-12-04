// Google Sheet se aaya result — notice mein snapshot ki tarah save hota hai

export interface ResultData {
  title: string; // Spreadsheet ka naam
  tab: string; // Sheet (tab) ka naam
  headers: string[];
  rows: string[][];
}

export const RESULT_MAX_ROWS = 500;
export const RESULT_MAX_COLS = 20;
export const RESULT_MAX_CELL = 100;

/** Google Sheet ke link (ya seedhe ID) se spreadsheet ID nikalo */
export function parseSheetId(input: string): string | null {
  const s = input.trim();
  const fromUrl = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
  if (fromUrl) return fromUrl[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return null;
}

/** Sheet ki values → saaf headers + rows (khaali rows/columns hatao, size limit) */
export function cleanSheetValues(values: unknown[][], title: string, tab: string): ResultData | null {
  const asText = (v: unknown) => String(v ?? "").trim().slice(0, RESULT_MAX_CELL);
  const rows = values.map((r) => (Array.isArray(r) ? r.map(asText) : [])).filter((r) => r.some(Boolean));
  if (rows.length === 0) return null;

  const [headerRow, ...body] = rows;
  // Jin columns mein header ya koi value ho, sirf wahi rakho
  const width = Math.min(
    RESULT_MAX_COLS,
    Math.max(headerRow.length, ...body.map((r) => r.length)),
  );
  const used = Array.from({ length: width }, (_, c) => headerRow[c] || body.some((r) => r[c]));
  const keep = used.map((u, i) => (u ? i : -1)).filter((i) => i >= 0);

  const headers = keep.map((c, i) => headerRow[c] || `Column ${i + 1}`);
  const cleanRows = body.slice(0, RESULT_MAX_ROWS).map((r) => keep.map((c) => r[c] ?? ""));
  return { title, tab, headers, rows: cleanRows };
}

/** Student ke phone pe result page ka link (QR code isi ka banta hai) */
export function resultPageUrl(noticeId: string, origin?: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || origin || "").replace(/\/$/, "");
  return `${base}/r/${noticeId}`;
}
