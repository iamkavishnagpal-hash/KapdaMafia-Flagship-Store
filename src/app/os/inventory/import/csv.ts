const requiredColumns = ['sku', 'name', 'hsnSac', 'gstRateBps', 'taxMode', 'unitPricePaise', 'unitCostPaise'];
const numericColumns = new Set(['gstRateBps', 'unitPricePaise', 'unitCostPaise', 'openingQty']);
export const csvHeader = [...requiredColumns, 'openingQty', 'barcode', 'brandLabel', 'category', 'label'].join(',');

export function readCatalogCsv(source: string): Record<string, string | number>[] {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let state: 'value' | 'quoted' | 'closed' = 'value';

  function endField() {
    record.push(field.trim());
    field = '';
    state = 'value';
  }

  function endRecord() {
    endField();
    if (record.some(Boolean)) records.push(record);
    record = [];
  }

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (state === 'quoted') {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        state = 'closed';
      } else {
        field += char;
      }
    } else if (char === ',') {
      endField();
    } else if (char === '\n') {
      endRecord();
    } else if (state === 'closed') {
      if (char !== ' ' && char !== '\t') throw new Error('A quoted field must end with a comma or a new line.');
    } else if (char === '"') {
      if (field.trim()) throw new Error('Double quotes inside a field must be escaped.');
      field = '';
      state = 'quoted';
    } else {
      field += char;
    }
  }

  if (state === 'quoted') throw new Error('The CSV contains an unfinished quoted field.');
  endRecord();
  const [header, ...rows] = records;
  if (!header || !rows.length) throw new Error('Add a header and at least one SKU to the CSV.');
  if (rows.length > 100) throw new Error('Import up to 100 SKUs per file.');

  const missing = requiredColumns.filter((column) => !header.includes(column));
  const allowed = csvHeader.split(',');
  const unknown = header.filter((column) => !allowed.includes(column));
  if (missing.length) throw new Error(`Missing columns: ${missing.join(', ')}.`);
  if (unknown.length) throw new Error(`Unrecognized columns: ${unknown.join(', ')}.`);
  if (new Set(header).size !== header.length) throw new Error('The header contains duplicate columns.');

  return rows.map((cells, index) => {
    if (cells.length !== header.length) throw new Error(`Data row ${index + 1} has the wrong number of columns.`);
    return Object.fromEntries(header.flatMap((column, cellIndex) => {
      const value = cells[cellIndex];
      if (!value) return [];
      return [[column, numericColumns.has(column) && /^\d+$/.test(value) ? Number(value) : value]];
    }));
  });
}
