// Fills, reads and describes a whole database, whatever tables it has.
import type { SqlValue } from '@/db/types';

export type Row = Record<string, SqlValue>;

export const tablesOf = (sqlite: any): string[] =>
  sqlite
    .prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid`)
    .all()
    .map((r: any) => r.name);

export const schemaOf = (sqlite: any) =>
  Object.fromEntries(
    tablesOf(sqlite).map((t) => [
      t,
      {
        columns: sqlite
          .prepare(`SELECT name,type,"notnull",dflt_value,pk FROM pragma_table_info('${t}') ORDER BY cid`)
          .all()
          .map((r: object) => ({ ...r })),
        indexes: sqlite
          .prepare(
            `SELECT sql FROM sqlite_master WHERE type='index' AND tbl_name='${t}' AND sql IS NOT NULL ORDER BY sql`,
          )
          .all()
          .map((r: any) => r.sql),
        keys: sqlite
          .prepare(`SELECT "from","table","to" FROM pragma_foreign_key_list('${t}')`)
          .all()
          .map((r: object) => ({ ...r })),
      },
    ]),
  );

/** Two rows per table, one with every column filled and one with every nullable column NULL. Follows foreign keys. */
export function fill(sqlite: any) {
  const schema = schemaOf(sqlite);
  for (const [table, { columns, keys }] of Object.entries(schema)) {
    for (const k of [1, 2]) {
      const names = columns.map((c: any) => c.name);
      const values = columns.map((c: any, i: number) => {
        const key = keys.find((x: any) => x.from === c.name);
        if (key) return `${key.table}-${k}`;
        if (c.name === 'id') return `${table}-${k}`;
        if (k === 2 && !c.notnull && !c.pk) return null;
        if (c.type === 'INTEGER') return i + k;
        if (c.type === 'REAL') return i + k + 0.1 + 0.2; // not exactly representable
        return `${table}.${c.name} "quoted" 'é' ${k}`;
      });
      sqlite
        .prepare(`INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`)
        .run(...values);
    }
  }
}
export const dump = (sqlite: any): Record<string, Row[]> =>
  Object.fromEntries(
    tablesOf(sqlite).map((t) => [
      t,
      sqlite
        .prepare(`SELECT * FROM ${t} ORDER BY rowid`)
        .all()
        .map((r: object) => ({ ...r })),
    ]),
  );
