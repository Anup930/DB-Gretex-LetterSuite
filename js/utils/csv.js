/**
 * Gretex LetterSuite - CSV Template Generator & CSV/XLSX File Parser
 */

/**
 * Generates and downloads a sample CSV file with the given headers.
 * @param {string} filename
 * @param {string[]} headers
 */
export function downloadCsvTemplate(filename, headers) {
  const escaped = headers.map(escapeCsvCell).join(',');
  const sampleRow = headers.map((h) => escapeCsvCell(getSamplePlaceholder(h))).join(',');
  const csv = `${escaped}\n${sampleRow}\n`;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getSamplePlaceholder(header) {
  const lower = header.toLowerCase();
  if (lower.includes('emp_id')) return 'EMP-1001';
  if (lower.includes('email')) return 'employee@gretex.com';
  if (lower.includes('date') || lower.includes('from')) return '10th Jul 2026';
  if (lower.includes('ctc')) return '1200000';
  if (lower.includes('name')) return 'Aarav Sharma';
  return '';
}

/**
 * Parses an uploaded .csv, .xlsx, or .xls file into { headers, rows }.
 * Uses SheetJS (window.XLSX) for Excel files and a clean RFC-4180 parser for CSV.
 * @param {File} file
 * @return {Promise<{ headers: string[], rows: Object[] }>}
 */
export async function parseSpreadsheetFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  if (ext === 'csv') {
    const text = await file.text();
    return parseCsvText(text);
  }

  if (ext === 'xlsx' || ext === 'xls') {
    if (typeof window.XLSX === 'undefined') {
      throw new Error('Excel parser (SheetJS) failed to load. Check internet connection or upload a .csv file.');
    }
    const buffer = await file.arrayBuffer();
    const workbook = window.XLSX.read(buffer, { type: 'array', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) throw new Error('Uploaded workbook has no sheets.');
    const sheet = workbook.Sheets[firstSheetName];
    const jsonRows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
    if (jsonRows.length === 0) return { headers: [], rows: [] };
    const headers = Object.keys(jsonRows[0]).map((h) => h.trim());
    const rows = jsonRows.map((r) => {
      const normalized = {};
      for (const [k, v] of Object.entries(r)) {
        normalized[k.trim()] = v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').trim();
      }
      return normalized;
    });
    return { headers, rows };
  }

  throw new Error('Unsupported file format. Please upload .csv, .xlsx, or .xls.');
}

function parseCsvText(text) {
  const rows2D = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows2D.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows2D.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows2D.push(row);
  }

  const nonEmpty = rows2D.filter((r) => r.some((c) => c !== ''));
  if (nonEmpty.length === 0) return { headers: [], rows: [] };

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = r[idx] !== undefined ? r[idx] : '';
    });
    return obj;
  });

  return { headers, rows };
}
