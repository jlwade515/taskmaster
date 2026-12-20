// Minimal reader for MySQL dump files: CREATE TABLE column names + INSERT row values.
export function parseValues(src, start = 0) {
  // Parses "(v, v, ...), (...);" starting at src[start]; returns { rows, end }.
  const rows = [];
  let i = start;
  const n = src.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(src[i])) i++;
    if (src[i] === ';' || i >= n) return { rows, end: i + 1 };
    if (src[i] !== '(') throw new Error(`Expected ( at ${i}: ${src.slice(i, i + 40)}`);
    i++;
    const row = [];
    for (;;) {
      while (src[i] === ' ' || src[i] === '\n') i++;
      if (src[i] === "'") {
        let s = '';
        i++;
        for (;;) {
          const c = src[i];
          if (c === '\\') {
            const e = src[i + 1];
            s += e === 'n' ? '\n' : e === 'r' ? '\r' : e === 't' ? '\t' : e === '0' ? '\0' : e;
            i += 2;
          } else if (c === "'") {
            if (src[i + 1] === "'") { s += "'"; i += 2; } else { i++; break; }
          } else if (c === undefined) {
            throw new Error('Unterminated string');
          } else { s += c; i++; }
        }
        row.push(s);
      } else {
        let j = i;
        while (src[j] !== ',' && src[j] !== ')') j++;
        const raw = src.slice(i, j).trim();
        row.push(raw === 'NULL' ? null : Number(raw));
        i = j;
      }
      while (src[i] === ' ') i++;
      if (src[i] === ',') { i++; continue; }
      if (src[i] === ')') { i++; break; }
      throw new Error(`Bad row at ${i}: ${src.slice(i, i + 40)}`);
    }
    rows.push(row);
  }
  return { rows, end: i };
}

export function readTable(sql) {
  const create = sql.match(/CREATE TABLE `(\w+)` \(([\s\S]*?)\n\)/);
  if (!create) throw new Error('No CREATE TABLE');
  const cols = [...create[2].matchAll(/^\s*`(\w+)`/gm)].map((m) => m[1]);
  const out = [];
  const re = /INSERT INTO `\w+` \([^)]*\) VALUES\s*/g;
  let m;
  while ((m = re.exec(sql))) {
    const { rows, end } = parseValues(sql, m.index + m[0].length);
    for (const r of rows) {
      if (r.length !== cols.length) throw new Error(`${create[1]}: row has ${r.length} values, table has ${cols.length} columns`);
      out.push(Object.fromEntries(cols.map((c, k) => [c, r[k]])));
    }
    re.lastIndex = end;
  }
  return { name: create[1], cols, rows: out };
}
