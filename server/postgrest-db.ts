// PostgREST-backed data layer that mimics the subset of the Drizzle query
// builder used by this app (select/insert/update/delete with eq/and/or/inArray/
// like/desc/orderBy/limit/innerJoin/leftJoin/groupBy + sql`count(*)`) so all
// routers keep working unchanged against Supabase. Used when
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured; otherwise db.ts
// falls back to a direct Postgres (pg) connection via DATABASE_URL.

type Row = Record<string, any>;

function tableName(table: any): string {
  return table?.[Symbol.for("drizzle:Name")] ?? table?._?.name ?? table?.name;
}

// Map a Drizzle table object to { tableName, columnMap: prop -> columnName }
function tableMeta(table: any) {
  const cols: Record<string, any> = {};
  for (const key of Object.keys(table)) {
    const col = table[key];
    if (col && typeof col === "object" && "name" in col && col.columnType) cols[key] = col;
  }
  return { name: tableName(table), cols };
}

function colName(table: any, prop: string): string {
  const meta = tableMeta(table);
  return meta.cols[prop]?.name ?? prop;
}

function propForColumn(table: any, columnName: string): string {
  const meta = tableMeta(table);
  for (const [prop, col] of Object.entries(meta.cols)) {
    if ((col as any).name === columnName) return prop;
  }
  return columnName;
}

// ---- condition parsing -------------------------------------------------
// Conditions come from drizzle-orm SQL wrappers. We inspect their internal
// structure (queryChunks) best-effort and fall back to parameterized SQL
// execution through PostgREST filters.

interface Cond { column: string; op: string; value: any; table?: any; prop?: string; orGroup?: number; }

function flattenChunks(node: any, out: any[] = []): any[] {
  if (node == null) return out;
  if (Array.isArray(node)) { node.forEach(n => flattenChunks(n, out)); return out; }
  if (typeof node === "object") {
    if (Array.isArray(node.queryChunks)) { node.queryChunks.forEach((c: any) => flattenChunks(c, out)); return out; }
    out.push(node);
  }
  return out;
}

function extractParam(node: any): any {
  if (node == null) return node;
  if (typeof node !== "object") return node;
  if ("value" in node && ("type" in node || "decoder" in node)) return node.value;
  if (node.constructor?.name === "Param" || node.constructor?.name === "Placeholder") return node.value;
  return node;
}

function parseCondition(node: any, ctx: { table: any }): Cond[] {
  const chunks = flattenChunks(node);
  // Drizzle chunks: Column objects (name+columnType+table), Param {value},
  // StringChunk {value: string[]} holding operator SQL text.
  const colsFound: Array<{ prop: string; table: any }> = [];
  const params: any[] = [];
  const textParts: string[] = [];
  // Track connective sequence: for and(or(a,b), c) chunks are
  // '(' a 'or' b ')' 'and' c — conds before the top-level AND belong to the
  // OR group, conds after it are AND conds. For or(a, b) alone all conds
  // are OR-group. For and(a, b) all conds are AND-group (no 'or' text).
  const connectives: string[] = [];
  let pendingOp = "eq";
  const colOps: string[] = [];
  for (const c of chunks) {
    if (c == null) continue;
    if (typeof c === "string") { textParts.push(c); continue; }
    if (typeof c === "object" && c.constructor?.name === "StringChunk") {
      const v = Array.isArray(c.value) ? c.value.join(" ") : String(c.value ?? "");
      textParts.push(v);
      const lower = v.toLowerCase();
      if (/\bor\b/.test(lower)) connectives.push("or");
      if (/\band\b/.test(lower)) connectives.push("and");
      // Per-column operator detection from this chunk's text
      if (/is not null/i.test(v)) pendingOp = "notnull";
      else if (/is null/i.test(v)) pendingOp = "isnull";
      else if (/ilike|like/i.test(v)) pendingOp = "ilike";
      else if (/<>|!=/.test(v)) pendingOp = "neq";
      else if (/>=/.test(v)) pendingOp = "gte";
      else if (/<=/.test(v)) pendingOp = "lte";
      else if (/in\s*\(/i.test(v)) pendingOp = "in";
      else if (/>/.test(v)) pendingOp = "gt";
      else if (/</.test(v)) pendingOp = "lt";
      else if (/=/.test(v)) pendingOp = "eq";
      continue;
    }
    if (typeof c === "object" && c.constructor?.name === "Param") {
      params.push(c.value);
      continue;
    }
    if (typeof c === "object" && "name" in c && c.columnType && c.table) {
      const meta = tableMeta(c.table);
      const prop = propForColumn(c.table, c.name);
      colsFound.push({ prop, table: c.table });
      colOps.push(pendingOp);
      pendingOp = "eq";
      continue;
    }
    if (typeof c === "object" && "value" in c && !c.columnType) {
      const v = extractParam(c);
      if (v !== undefined && typeof v !== "object") params.push(v);
      else if (v !== undefined) params.push(v);
    }
  }
  const hasOr = connectives.includes("or");
  const hasAnd = connectives.includes("and");
  // Split index: if both present, conds before the first 'and' connective
  // belong to the OR group only when the arg begins with an OR group
  // (and(or(...), ...)). If arg is or(...) nested differently this still
  // matches app usage.
  let orCount = 0;
  if (hasOr && hasAnd) {
    const firstAndIdx = connectives.indexOf("and");
    const orsBeforeAnd = connectives.slice(0, firstAndIdx).filter(x => x === "or").length;
    orCount = orsBeforeAnd + 1; // or(a, b) has one 'or' connective joining 2 conds
  } else if (hasOr) {
    orCount = colsFound.length;
  }
  const conds: Cond[] = [];
  colsFound.forEach((cf, i) => {
    const op = colOps[i] ?? "eq";
    const value = op === "isnull" || op === "notnull" ? null : params[i];
    conds.push({ column: colName(cf.table, cf.prop), op, value, table: cf.table, prop: cf.prop, orGroup: i < orCount ? 1 : 0 });
  });
  return conds;
}

function postgrestValue(v: any): string {
  if (v === null || v === undefined) return "null";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "boolean") return v ? "true" : "false";
  return String(v);
}

export function createPostgrestDb(opts: { url: string; key: string }) {
  const base = opts.url.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    apikey: opts.key,
    Authorization: `Bearer ${opts.key}`,
    "Content-Type": "application/json",
  };

  async function req(path: string, init: RequestInit = {}): Promise<any> {
    const res = await fetch(`${base}/rest/v1/${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers as any) },
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`PostgREST ${res.status}: ${text.slice(0, 400)}`);
    return text ? JSON.parse(text) : null;
  }

  function toRow(table: any, row: Row): Row {
    const out: Row = {};
    for (const [k, v] of Object.entries(row)) {
      const prop = propForColumn(table, k);
      // Convert timestamp strings back to Date for app code expecting Date
      out[prop] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v;
    }
    return out;
  }

  function toPayload(table: any, values: Row): Row {
    const out: Row = {};
    for (const [k, v] of Object.entries(values)) {
      if (v === undefined) continue;
      out[colName(table, k)] = v instanceof Date ? v.toISOString() : v;
    }
    return out;
  }

  class SelectBuilder {
    private table: any;
    private selection: any;
    private joins: Array<{ type: string; table: any; on: any }> = [];
    private conds: Cond[] = [];
    private orderSpec: Array<{ prop: string; table: any; desc: boolean }> = [];
    private limitN?: number;
    private groupByCols: string[] = [];

    constructor(table: any, selection?: any) { this.table = table; this.selection = selection; }
    from(table: any) { this.table = table; return this; }
    innerJoin(table: any, on: any) { this.joins.push({ type: "inner", table, on }); return this; }
    leftJoin(table: any, on: any) { this.joins.push({ type: "left", table, on }); return this; }
    where(...conds: any[]) {
      for (const c of conds.flat()) {
        if (c == null) continue;
        this.conds.push(...parseCondition(c, { table: this.table }));
      }
      return this;
    }
    orderBy(...specs: any[]) {
      for (const s of specs.flat()) {
        const chunks = flattenChunks(s);
        // Operator/direction text lives in StringChunk values.
        const descText = chunks
          .filter(c => typeof c === "string")
          .join(" ") + " " + chunks
          .filter(c => c && typeof c === "object" && c.constructor?.name === "StringChunk")
          .map(c => (Array.isArray(c.value) ? c.value.join(" ") : String(c.value ?? "")))
          .join(" ");
        const isDesc = /desc/i.test(descText);
        for (const c of chunks) {
          if (c && typeof c === "object" && "name" in c && c.columnType && c.table) {
            this.orderSpec.push({ prop: propForColumn(c.table, c.name), table: c.table, desc: isDesc });
          }
        }
        // plain column objects passed directly
        if (s && typeof s === "object" && "name" in s && s.columnType) {
          this.orderSpec.push({ prop: propForColumn(s.table ?? this.table, s.name), table: s.table ?? this.table, desc: false });
        }
      }
      return this;
    }
    limit(n: number) { this.limitN = n; return this; }
    groupBy(...cols: any[]) {
      for (const c of cols.flat()) {
        if (c && typeof c === "object" && "name" in c) this.groupByCols.push(c.name);
      }
      return this;
    }

    private isCountQuery() {
      // Count queries are detected by groupBy presence (app only uses
      // sql`count(*)` together with groupBy). Avoid JSON.stringify on
      // Drizzle selection objects (circular column/table refs).
      return this.groupByCols.length > 0;
    }

    async execute(): Promise<any[]> {
      const meta = tableMeta(this.table);
      const params = new URLSearchParams();

      // Handle count/groupBy queries with a single group column via RPC-less
      // approach: fetch id columns and count client-side.
      if (this.isCountQuery() && this.groupByCols.length === 1) {
        params.set("select", this.groupByCols[0]);
        this.applyConds(params);
        const rows: Row[] = await req(`${meta.name}?${params.toString()}`);
        const counts = new Map<any, number>();
        for (const r of rows) {
          const k = r[this.groupByCols[0]];
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
        const prop = propForColumn(this.table, this.groupByCols[0]);
        return [...counts.entries()].map(([k, count]) => ({ [prop]: k, count }));
      }

      // Build select list
      let selectList: string | null = null;
      const sel = this.selection;
      const hasJoins = this.joins.length > 0;
      // A "full table" selection is { alias: <whole table object> } where the
      // value IS the table (has getSQL / Symbol(drizzle:Name) via tableName
      // helper) — column selections have columnType instead. Guard against
      // Drizzle column objects whose .table points back at the same table.
      const isFullTableValue = (v: any) => v && typeof v === "object" && !("columnType" in v) && tableName(v) && typeof v === "object" && ("id" in v || "slug" in v || "name" in v) && !("name" in v && v.columnType);
      const isFull = !sel || (typeof sel === "object" && Object.values(sel).length > 0 && Object.values(sel).every((v: any) => isFullTableValue(v)));
      if (sel && !isFull && typeof sel === "object" && !hasJoins) {
        const parts: string[] = [];
        for (const [alias, val] of Object.entries(sel)) {
          if (val && typeof val === "object" && "name" in val && (val as any).table) {
            const t = (val as any).table;
            const tName = tableName(t);
            const rel = tName === meta.name ? null : tName;
            const col = (val as any).name;
            // Always alias back to the JS prop name so mapping is 1:1.
            parts.push(rel ? `${alias}:${rel}(${col})` : `${alias}:${col}`);
          } else if (val && typeof val === "object" && "name" in val) {
            parts.push(`${alias}:${(val as any).name}`);
          }
        }
        // For full-table aliases like { user: users } PostgREST embeds too.
        if (parts.length) selectList = parts.join(",");
      }
      // With joins we fetch base rows only and resolve joined tables with
      // follow-up queries (PostgREST embeds need FK relationships, which
      // this schema does not declare by name).
      if (!selectList) selectList = "*";
      params.set("select", selectList);
      this.applyConds(params);
      for (const o of this.orderSpec) {
        params.append("order", `${colName(o.table, o.prop)}.${o.desc ? "desc" : "asc"}`);
      }
      if (this.limitN != null) params.set("limit", String(this.limitN));

      const rows: Row[] = await req(`${meta.name}?${params.toString()}`);
      if (hasJoins) return this.resolveJoins(rows, sel, isFull);
      return rows.map(row => {
        if (sel && typeof sel === "object" && !isFull) {
          const out: Row = {};
          for (const [alias, val] of Object.entries(sel)) {
            // Columns were requested as alias:column (same table) or
            // alias:relation(column) (joined tables); in both cases the
            // response key is the alias. Embedded relations come back as
            // objects keyed by the relation name.
            const raw = alias in row ? row[alias] : (val && typeof val === "object" && "name" in val ? row[(val as any).name] : undefined);
            if (raw && typeof raw === "object" && !Array.isArray(raw) && !(raw instanceof Date) && val && typeof val === "object" && "table" in val) {
              out[alias] = toRow((val as any).table, raw);
            } else if (Array.isArray(raw)) {
              const first = raw[0];
              out[alias] = first ? toRow((val as any)?.table ?? this.table, first) : null;
            } else {
              out[alias] = typeof raw === "string" && /^\d{4}-\d{2}-\d{2}T/.test(raw) ? new Date(raw) : raw;
            }
          }
          return out;
        }
        if (sel && typeof sel === "object" && isFull) {
          const out: Row = {};
          for (const [alias, val] of Object.entries(sel)) {
            const tName = tableName(val);
            if (tName === meta.name) out[alias] = toRow(this.table, row);
            else {
              const emb = row[tName];
              const embRow = Array.isArray(emb) ? emb[0] : emb;
              out[alias] = embRow ? toRow(val, embRow) : null;
            }
          }
          return out;
        }
        return toRow(this.table, row);
      });
    }

    private applyConds(params: URLSearchParams) {
      // Parse eq(joinTable.col, baseTable.col) pairs from join conditions.
      // resolveJoins is defined below applyConds; see class body.
      // Conditions arrive as separate where() arguments: and(a, b) flattens
      // into one SQL node whose chunks interleave AND/OR text, so a flat
      // parse loses grouping. The app's shapes are: single eq, and(...) of
      // eqs, or(...) of eqs, and(or(...), eq...), and(eq, eq). Heuristic:
      // the FIRST top-level connective in each where-arg decides its group.
      // We stored orGroup=1 only for args containing OR; but when an arg is
      // and(or(...), eq) BOTH kinds of conds land in one arg. Fix by using
      // arg boundaries: parseCondition is called per where-arg, and we mark
      // conds from an arg that STARTS with OR... Drizzle and() wraps chunks
      // as: '(' or-chunk ')' 'and' '(' eq ')' — the first connective seen
      // in textParts order tells the outer structure. Simpler robust rule
      // used here: conds parsed from an arg containing OR are split by
      // position — OR applies only until the matching close of the or(...)
      // group. Without paren tracking we approximate: if the arg has both
      // 'or' and 'and', treat conds after the first AND as AND-group.
      // parseCondition encodes this via orGroup on each cond (see there).
      const orConds = this.conds.filter(c => c.orGroup === 1);
      const andConds = this.conds.filter(c => c.orGroup !== 1);
      for (const c of andConds) {
        if (c.op === "isnull") params.set(`${c.column}`, "is.null");
        else if (c.op === "notnull") params.set(`${c.column}`, "not.is.null");
        else if (c.op === "in") {
          const vals = Array.isArray(c.value) ? c.value : [c.value];
          params.set(`${c.column}`, `in.(${vals.map(v => postgrestValue(v)).join(",")})`);
        } else params.set(`${c.column}`, `${c.op}.${postgrestValue(c.value)}`);
      }
      if (orConds.length) {
        const parts = orConds.map(c => `${c.column}.${c.op}.${postgrestValue(c.value)}`);
        params.set("or", `(${parts.join(",")})`);
      }
    }

    private parseJoinPairs(): Array<{ baseCol: string; joinCol: string; joinTable: any; joinType: string }> {
      const pairs: Array<{ baseCol: string; joinCol: string; joinTable: any; joinType: string }> = [];
      for (const j of this.joins) {
        const chunks = flattenChunks(j.on);
        const cols = chunks.filter((c: any) => c && typeof c === "object" && "name" in c && c.columnType && c.table);
        if (cols.length >= 2) {
          const a = cols[0], b = cols[1];
          const aIsJoin = tableName(a.table) === tableName(j.table);
          const left = aIsJoin ? b : a;
          const right = aIsJoin ? a : b;
          pairs.push({
            baseCol: left.name,
            joinCol: right.name,
            joinTable: j.table,
            joinType: j.type,
          });
        }
      }
      return pairs;
    }

    private async resolveJoins(rows: Row[], sel: any, isFull: boolean): Promise<any[]> {
      const pairs = this.parseJoinPairs();
      // Fetch each joined table once (full rows; app datasets are small).
      const joinedData = new Map<string, Row[]>();
      for (const p of pairs) {
        const jt = tableName(p.joinTable);
        if (!joinedData.has(jt)) {
          const data: Row[] = await req(`${jt}?select=*`);
          joinedData.set(jt, data);
        }
      }
      return rows.map(row => {
        const base = toRow(this.table, row);
        const out: Row = {};
        if (sel && typeof sel === "object" && isFull) {
          for (const [alias, val] of Object.entries(sel)) {
            const tName = tableName(val);
            if (tName === tableName(this.table)) { out[alias] = base; continue; }
            const pair = pairs.find(p => tableName(p.joinTable) === tName);
            if (!pair) { out[alias] = null; continue; }
            const key = row[pair.baseCol];
            const match = (joinedData.get(tName) ?? []).find(r => r[pair.joinCol] === key);
            out[alias] = match ? toRow(pair.joinTable, match) : null;
          }
          return out;
        }
        if (sel && typeof sel === "object") {
          // Column selection with joins: group columns by source table.
          for (const [alias, val] of Object.entries(sel)) {
            if (!val || typeof val !== "object" || !("name" in val)) continue;
            const colTable = (val as any).table;
            const colNameStr = (val as any).name;
            if (!colTable || tableName(colTable) === tableName(this.table)) {
              const prop = propForColumn(this.table, colNameStr);
              out[alias] = base[prop] ?? row[colNameStr];
            } else {
              const tName = tableName(colTable);
              const pair = pairs.find(p => tableName(p.joinTable) === tName);
              if (!pair) { out[alias] = null; continue; }
              const key = row[pair.baseCol];
              const match = (joinedData.get(tName) ?? []).find(r => r[pair.joinCol] === key);
              const v = match ? match[colNameStr] : null;
              out[alias] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v;
            }
          }
          return out;
        }
        // No selection shape matched: return base row plus joined rows by table name.
        for (const p of pairs) {
          const tName = tableName(p.joinTable);
          const key = row[p.baseCol];
          const match = (joinedData.get(tName) ?? []).find(r => r[p.joinCol] === key);
          (base as any)[tName] = match ? toRow(p.joinTable, match) : null;
        }
        return base;
      });
    }

    then(onfulfilled: any, onrejected: any) { return this.execute().then(onfulfilled, onrejected); }
    catch(onrejected: any) { return this.execute().catch(onrejected); }
    finally(onfinally: any) { return this.execute().finally(onfinally); }
  }

  class InsertBuilder {
    private table: any;
    private valuesData: Row | Row[] = [];
    private conflict: any = null;
    private returningCols: any = null;
    constructor(table: any) { this.table = table; }
    values(v: Row | Row[]) { this.valuesData = v; return this; }
    onConflictDoUpdate(cfg: any) { this.conflict = cfg; return this; }
    onConflictDoNothing() { this.conflict = { doNothing: true }; return this; }
    returning(cols?: any) { this.returningCols = cols ?? true; return this; }
    async execute(): Promise<any> {
      const meta = tableMeta(this.table);
      const rows = (Array.isArray(this.valuesData) ? this.valuesData : [this.valuesData]).map(v => toPayload(this.table, v));
      const headers: Record<string, string> = {};
      let path = meta.name;
      if (this.conflict && !this.conflict.doNothing) {
        const targets = this.conflict.target;
        const targetCols = (Array.isArray(targets) ? targets : [targets]).map((t: any) => {
          if (t && typeof t === "object" && "name" in t) return t.name;
          return String(t);
        });
        path += `?on_conflict=${targetCols.join(",")}`;
        headers["Prefer"] = "resolution=merge-duplicates,return=representation";
      } else if (this.conflict?.doNothing) {
        headers["Prefer"] = "resolution=ignore-duplicates,return=representation";
      } else if (this.returningCols) {
        headers["Prefer"] = "return=representation";
      }
      const data = await req(path, { method: "POST", headers, body: JSON.stringify(rows) });
      const inserted = (Array.isArray(data) ? data : []).map((r: Row) => toRow(this.table, r));
      if (this.returningCols && typeof this.returningCols === "object") {
        return inserted.map((r: Row) => {
          const out: Row = {};
          for (const [alias, col] of Object.entries(this.returningCols)) {
            const prop = col && typeof col === "object" && "name" in col ? propForColumn(this.table, (col as any).name) : alias;
            out[alias] = r[prop];
          }
          return out;
        });
      }
      return inserted;
    }
    then(onfulfilled: any, onrejected: any) { return this.execute().then(onfulfilled, onrejected); }
    catch(onrejected: any) { return this.execute().catch(onrejected); }
    finally(onfinally: any) { return this.execute().finally(onfinally); }
  }

  class UpdateBuilder {
    private table: any;
    private setData: Row = {};
    private conds: Cond[] = [];
    constructor(table: any) { this.table = table; }
    set(v: Row) { this.setData = v; return this; }
    where(...conds: any[]) {
      for (const c of conds.flat()) if (c != null) this.conds.push(...parseCondition(c, { table: this.table }));
      return this;
    }
    async execute() {
      const meta = tableMeta(this.table);
      const params = new URLSearchParams();
      for (const c of this.conds) params.set(`${c.column}`, `${c.op}.${postgrestValue(c.value)}`);
      return req(`${meta.name}?${params.toString()}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(toPayload(this.table, this.setData)),
      });
    }
    then(onfulfilled: any, onrejected: any) { return this.execute().then(onfulfilled, onrejected); }
    catch(onrejected: any) { return this.execute().catch(onrejected); }
    finally(onfinally: any) { return this.execute().finally(onfinally); }
  }

  class DeleteBuilder {
    private table: any;
    private conds: Cond[] = [];
    constructor(table: any) { this.table = table; }
    where(...conds: any[]) {
      for (const c of conds.flat()) if (c != null) this.conds.push(...parseCondition(c, { table: this.table }));
      return this;
    }
    async execute() {
      const meta = tableMeta(this.table);
      const params = new URLSearchParams();
      for (const c of this.conds) params.set(`${c.column}`, `${c.op}.${postgrestValue(c.value)}`);
      return req(`${meta.name}?${params.toString()}`, { method: "DELETE" });
    }
    then(onfulfilled: any, onrejected: any) { return this.execute().then(onfulfilled, onrejected); }
    catch(onrejected: any) { return this.execute().catch(onrejected); }
    finally(onfinally: any) { return this.execute().finally(onfinally); }
  }

  return {
    select(selection?: any) {
      return {
        from(table: any) { return new SelectBuilder(table, selection); },
      };
    },
    insert(table: any) { return new InsertBuilder(table); },
    update(table: any) { return new UpdateBuilder(table); },
    delete(table: any) { return new DeleteBuilder(table); },
    execute: async (q: any) => q,
  };
}
