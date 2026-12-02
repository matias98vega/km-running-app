// Capa de datos. Con las variables de Supabase configuradas usa la nube;
// sin ellas funciona en "modo demo" guardando todo en el navegador (localStorage).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { TableMap, TableName } from './types';

type Row<T extends TableName> = TableMap[T];
type NewRow<T extends TableName> = Omit<Row<T>, 'id' | 'created_at'> & Partial<Pick<Row<T>, 'id'>>;
type Filter = Record<string, string | number | boolean | null>;

export interface Db {
  mode: 'supabase' | 'demo';
  list<T extends TableName>(table: T, eq?: Filter): Promise<Row<T>[]>;
  listIn<T extends TableName>(table: T, column: string, values: string[]): Promise<Row<T>[]>;
  get<T extends TableName>(table: T, id: string): Promise<Row<T> | null>;
  insert<T extends TableName>(table: T, rows: NewRow<T>[]): Promise<Row<T>[]>;
  update<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>): Promise<Row<T>>;
  remove<T extends TableName>(table: T, id: string): Promise<void>;
  removeWhere<T extends TableName>(table: T, eq: Filter): Promise<void>;
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

function supabaseDb(sb: SupabaseClient): Db {
  return {
    mode: 'supabase',
    async list(table, eq = {}) {
      let q = sb.from(table).select('*');
      for (const [k, v] of Object.entries(eq)) q = v === null ? q.is(k, null) : q.eq(k, v);
      return check(await q.order('created_at'));
    },
    async listIn(table, column, values) {
      if (values.length === 0) return [];
      return check(await sb.from(table).select('*').in(column, values));
    },
    async get(table, id) {
      return check(await sb.from(table).select('*').eq('id', id).maybeSingle());
    },
    async insert(table, rows) {
      if (rows.length === 0) return [];
      return check(await sb.from(table).insert(rows as never).select());
    },
    async update(table, id, patch) {
      return check(await sb.from(table).update(patch as never).eq('id', id).select().single());
    },
    async remove(table, id) {
      check(await sb.from(table).delete().eq('id', id));
    },
    async removeWhere(table, eq) {
      let q = sb.from(table).delete();
      for (const [k, v] of Object.entries(eq)) q = q.eq(k, v as string);
      check(await q);
    },
  };
}

// ── Modo demo (localStorage) ──
const LS_KEY = 'km-running-demo-v1';
type Store = { [K in TableName]: Row<K>[] };
const empty = (): Store => ({ athletes: [], goals: [], workout_templates: [], week_plans: [], plan_items: [] });

function load(): Store {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}
function save(s: Store) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    /* sin almacenamiento: los datos viven solo en memoria */
  }
}
const matches = (row: object, eq: Filter) =>
  Object.entries(eq).every(([k, v]) => ((row as Record<string, unknown>)[k] ?? null) === v);

// Borrado en cascada igual que en la base real.
const children: Partial<Record<TableName, [TableName, string][]>> = {
  athletes: [['goals', 'athlete_id'], ['week_plans', 'athlete_id']],
  week_plans: [['plan_items', 'plan_id']],
};

function demoDb(): Db {
  let s = load();
  const cascade = (store: Store, table: TableName, ids: string[]) => {
    for (const [child, col] of children[table] ?? []) {
      const rows = (store[child] as { id: string }[]).filter((r) => ids.includes((r as unknown as Record<string, string>)[col]));
      (store[child] as unknown[]) = (store[child] as { id: string }[]).filter((r) => !rows.includes(r));
      cascade(store, child, rows.map((r) => r.id));
    }
  };
  const db: Db = {
    mode: 'demo',
    async list(table, eq = {}) {
      return s[table].filter((r) => matches(r, eq));
    },
    async listIn(table, column, values) {
      return s[table].filter((r) => values.includes((r as unknown as Record<string, string>)[column]));
    },
    async get(table, id) {
      return s[table].find((r) => r.id === id) ?? null;
    },
    async insert(table, rows) {
      const out = rows.map((r) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r })) as Row<typeof table>[];
      (s[table] as unknown[]) = [...s[table], ...out];
      save(s);
      return out;
    },
    async update(table, id, patch) {
      let updated: Row<typeof table> | undefined;
      (s[table] as unknown[]) = s[table].map((r) => (r.id === id ? (updated = { ...r, ...patch }) : r));
      if (!updated) throw new Error('No encontrado');
      save(s);
      return updated;
    },
    async remove(table, id) {
      (s[table] as unknown[]) = s[table].filter((r) => r.id !== id);
      cascade(s, table, [id]);
      save(s);
    },
    async removeWhere(table, eq) {
      const gone = s[table].filter((r) => matches(r, eq)).map((r) => r.id);
      (s[table] as unknown[]) = s[table].filter((r) => !gone.includes(r.id));
      cascade(s, table, gone);
      save(s);
    },
  };
  // Si otra pestaña cambia los datos, recargar.
  window.addEventListener('storage', (e) => {
    if (e.key === LS_KEY) s = load();
  });
  return db;
}

export const db: Db = supabase ? supabaseDb(supabase) : demoDb();

export function isDemoEmpty() {
  return db.mode === 'demo' && load().athletes.length === 0 && load().workout_templates.length === 0;
}
