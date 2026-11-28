import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Values = Record<string, unknown>

/**
 * CRUD genérico para uma tabela do Supabase.
 * O user_id é preenchido no banco (default auth.uid()) e protegido por RLS.
 */
export function useTable<T extends { id: string }>(table: string, orderBy = 'created_at', ascending = false) {
  const [rows, setRows] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('*').order(orderBy, { ascending })
    if (error) setError(error.message)
    else setError(null)
    setRows((data as T[]) ?? [])
    setLoading(false)
  }, [table, orderBy, ascending])

  useEffect(() => {
    load()
  }, [load])

  /** Aceita um registro ou uma lista de registros */
  const insert = async (values: Values | Values[]) => {
    const { error } = await supabase.from(table).insert(values)
    if (error) {
      alert('Erro ao salvar: ' + error.message)
      return false
    }
    await load()
    return true
  }

  const update = async (id: string, values: Values) => {
    const { error } = await supabase.from(table).update(values).eq('id', id)
    if (error) {
      alert('Erro ao atualizar: ' + error.message)
      return false
    }
    await load()
    return true
  }

  const remove = async (id: string) => {
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) {
      alert('Erro ao excluir: ' + error.message)
      return false
    }
    await load()
    return true
  }

  return { rows, loading, error, reload: load, insert, update, remove }
}
