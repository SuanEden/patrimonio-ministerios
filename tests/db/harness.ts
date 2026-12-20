import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Simula o necessário do Supabase (auth.uid/auth.email, papel authenticated)
// para rodar as migrações reais e testar RLS sem rede e sem dados reais.
const STUB = `
create role authenticated nologin;
create role anon nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function auth.email() returns text language sql stable as
  $$ select nullif(current_setting('test.email', true), '') $$;
grant usage on schema auth to authenticated, anon;
grant execute on all functions in schema auth to authenticated, anon;
`

const GRANTS = `
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
`

export async function novoBanco() {
  const db = new PGlite()
  await db.exec(STUB)
  const dir = join(import.meta.dirname, '../../supabase/migrations')
  for (const f of readdirSync(dir).sort()) {
    if (f.includes('fotos')) continue // storage é testado no Supabase local
    await db.exec(readFileSync(join(dir, f), 'utf8'))
  }
  await db.exec(GRANTS)
  return db
}

export async function criarUsuario(db: PGlite, id: string, email: string) {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email])
}

/** Executa fn como usuário logado (papel authenticated + RLS). */
export async function como<T>(db: PGlite, uid: string | null, email: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated`)
  await db.query(`select set_config('test.uid', $1, false), set_config('test.email', $2, false)`, [uid ?? '', email ?? ''])
  try {
    return await fn()
  } finally {
    await db.exec(`reset role`)
    await db.query(`select set_config('test.uid', '', false), set_config('test.email', '', false)`)
  }
}
