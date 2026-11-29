// Giả lập D1Database trên node:sqlite để test lớp dữ liệu với đúng drizzle-orm/d1 + đúng migration SQL.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

type Row = Record<string, unknown>;

function toInput(v: unknown): SQLInputValue {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  return v as SQLInputValue;
}

class Stmt {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private params: unknown[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new Stmt(this.db, this.sql, values);
  }
  private prepared() {
    return this.db.prepare(this.sql);
  }
  private args() {
    return this.params.map(toInput);
  }
  runSync() {
    const s = this.prepared();
    if (s.columns().length > 0) {
      const results = s.all(...this.args()) as Row[];
      return { results, success: true, meta: { changes: 0, last_row_id: 0, duration: 0 } };
    }
    const r = s.run(...this.args());
    return {
      results: [] as Row[],
      success: true,
      meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid), duration: 0 },
    };
  }
  async all() {
    return this.runSync();
  }
  async run() {
    return this.runSync();
  }
  async first(col?: string) {
    const row = (this.prepared().get(...this.args()) as Row | undefined) ?? null;
    if (row && col) return row[col] ?? null;
    return row;
  }
  async raw() {
    const s = this.prepared();
    s.setReturnArrays(true);
    return s.all(...this.args()) as unknown as unknown[][];
  }
}

export function createTestD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  const dir = join(process.cwd(), "migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(dir, f), "utf8");
    for (const part of sql.split("--> statement-breakpoint")) {
      if (part.trim()) db.exec(part);
    }
  }
  const api = {
    prepare: (sql: string) => new Stmt(db, sql),
    async batch(stmts: Stmt[]) {
      // D1 batch chạy trong một transaction: lỗi một câu ⇒ rollback cả lô.
      db.exec("BEGIN");
      try {
        const out = stmts.map((s) => s.runSync());
        db.exec("COMMIT");
        return out;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 0, duration: 0 };
    },
    dump() {
      throw new Error("not supported");
    },
    withSession() {
      return api;
    },
  };
  return api as unknown as D1Database;
}
