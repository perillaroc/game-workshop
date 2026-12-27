// Shared by the importer, the browser and the regression tests. Table serials
// are decimal indices, record IDs and chapter numbers always stay strings.
export const gameId = 'fantasy-life-i-the-girl-who-steals-time';
export const home = '/games/' + gameId + '/';
export const resources = '/guides/fli/';
export const normalize = (value) => value.normalize('NFKC').toLowerCase().trim();
export const tableCode = (n) => 'CDEF'[Math.floor(+n / 100)] + String(n).padStart(2, '0').slice(-2);
export const isSpoiler = (row) =>
  row[0] === 'B50' || /^E1(?:3\d|4\d|5[01])$/.test(row[0]) || row.some((v) => v.includes('尤利娅'));

export function toTool(route, values = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
  }
  const q = params.toString();
  return home + route + '/' + (q ? '?' + q : '');
}

export function tableUrl(t, q = '', c = -1, from, row) {
  return toTool('library', { t, q: q === '全表' ? '' : q, c: +c === -1 ? undefined : c, from, row });
}

export function rowText(row) {
  return normalize(row.filter((x) => !x.startsWith('http')).join(' '));
}

export function selection(table, query = '', mode = -1) {
  const q = query === '全表' ? '' : query;
  if (!q) return () => true;
  if (mode === -3) {
    const set = new Set(table.presets?.[q]);
    return (_, index) => set.has(index);
  }
  if (mode <= -10 || mode >= 0) return (row) => row[mode >= 0 ? mode : -mode - 10] === q;
  if (mode === -2) return (row) => normalize(row[table.cols[0]]) === normalize(q);
  const words = normalize(q).split(/\s+/);
  return (row) => {
    const line = rowText(row);
    return words.every((word) => line.includes(word));
  };
}

export function asTsv(rows) {
  // Preserve the literal string in spreadsheet readers, including free notes.
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((v) => {
            const s = String(v ?? '').replace(/[\t\r\n]+/g, ' ');
            return /^\s*[=+@-]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s;
          })
          .join('\t')
      )
      .join('\r\n') +
    '\r\n'
  );
}
