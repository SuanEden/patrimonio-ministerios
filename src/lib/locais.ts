import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export interface Local { id: string; nome: string }

/** Locais prontos do ministério. `null` enquanto carrega ou se o banco ainda não tem a lista. */
export function useLocais(ministerio: string) {
  const [locais, setLocais] = useState<Local[] | null>(null)
  const [faltaBanco, setFaltaBanco] = useState(false)
  const recarregar = useCallback(async () => {
    const r = await supabase?.from('locais').select('id, nome').eq('ministerio_id', ministerio).order('nome')
    setFaltaBanco(!!r?.error && /locais|PGRST205|42P01/.test(`${r.error.code} ${r.error.message}`))
    setLocais(r && !r.error && Array.isArray(r.data) ? (r.data as Local[]) : null)
  }, [ministerio])
  useEffect(() => { void recarregar() }, [recarregar])
  return { locais, faltaBanco, recarregar }
}
