import type { CsvResourceRow, KnowledgeBaseData } from '../types';

export const KB_JSON_URL = './assets/aistudio/gemini-code-1798079183915_988204ac.json';
export const KB_CSV_URL = './assets/aistudio/gemini-code-1798079198461_d9bd666a.txt';

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

export function parseResourceCsv(csvText: string): CsvResourceRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);
  const rows: CsvResourceRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] ?? '';
    });
    rows.push({
      id: record.id ?? '',
      tang_nguon: record.tang_nguon ?? '',
      ten_nen_tang: record.ten_nen_tang ?? '',
      url_chinh: record.url_chinh ?? '',
      khoi_lop: record.khoi_lop ?? '',
      mon_hoc_the_manh: record.mon_hoc_the_manh ?? '',
      dinh_dang_chinh: record.dinh_dang_chinh ?? '',
      mo_hinh_chi_phi: record.mo_hinh_chi_phi ?? '',
      chi_phi_tham_khao_2026: record.chi_phi_tham_khao_2026 ?? '',
      do_tin_cay: record.do_tin_cay ?? '',
      luu_y_quan_trong: record.luu_y_quan_trong ?? '',
    });
  }
  return rows;
}

export async function loadVerifiedKnowledgeBase(): Promise<{
  kb: KnowledgeBaseData;
  csvRows: CsvResourceRow[];
}> {
  const [jsonRes, csvRes] = await Promise.all([fetch(KB_JSON_URL), fetch(KB_CSV_URL)]);

  if (!jsonRes.ok) {
    throw new Error(`Không thể tải tệp dữ liệu JSON (${jsonRes.status}).`);
  }
  if (!csvRes.ok) {
    throw new Error(`Không thể tải tệp danh mục nguồn (${csvRes.status}).`);
  }

  const [kb, csvText] = await Promise.all([
    jsonRes.json() as Promise<KnowledgeBaseData>,
    csvRes.text(),
  ]);

  return {
    kb,
    csvRows: parseResourceCsv(csvText),
  };
}
