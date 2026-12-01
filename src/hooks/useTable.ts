import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

type Values = Record<string, unknown>

/**
 * Cache em memória: ao trocar de tela, os dados já carregados aparecem na hora
 * e são atualizados em segundo plano (em vez de a tela ficar em "Carregando…").
 */
const cache = new Map<string, unknown[]>()
export const clearTableCache = () => cache.clear()

/**
 * CRUD genérico para uma tabela do Supabase.
 * O user_id é preenchido no banco (default auth.uid()) e protegido por RLS.
 * Inserir, editar e excluir atualizam a lista local com a resposta do servidor,
 * sem baixar a tabela inteira de novo.
 */
export function useTable<T extends { id: string }>(table: string, orderBy = 'created_at', ascending = false) {
  const key = `${table}|${orderBy}|${ascending}`
  const cached = cache.get(key) as T[] | undefined

  const [rows, setRowsState] = useState<T[]>(cached ?? [])
  const [loading, setLoading] = useState(!cached)
  const [error, setError] = useState<string | null>(null)

  const rowsRef = useRef<T[]>(rows)

  const setRows = useCallback(
    (next: T[]) => {
      rowsRef.current = next
      cache.set(key, next)
      setRowsState(next)
    },
    [key],
  )

  const sortRows = useCallback(
    (list: T[]) =>
      [...list].sort((a, b) => {
        const x = (a as unknown as Record<string, string | number | null>)[orderBy]
        const y = (b as unknown as Record<string, string | number | null>)[orderBy]
        if (x === y) return 0
        if (x == null) return 1
        if (y == null) return -1
        return (x > y ? 1 : -1) * (ascending ? 1 : -1)
      }),
    [orderBy, ascending],
  )

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(table).select('*').order(orderBy, { ascending })
    if (error) {
      setError(error.message)
    } else {
      setError(null)
      setRows((data as T[]) ?? [])
    }
    setLoading(false)
  }, [table, orderBy, ascending, setRows])

  useEffect(() => {
    load()
  }, [load])

  /** Aceita um registro ou uma lista de registros */
  const insert = async (values: Values | Values[]) => {
    const { data, error } = await supabase.from(table).insert(values).select()
    if (error) {
      alert('Erro ao salvar: ' + error.message)
      return false
    }
    setRows(sortRows([...((data as T[]) ?? []), ...rowsRef.current]))
    return true
  }

  const update = async (id: string, values: Values) => {
    const { data, error } = await supabase.from(table).update(values).eq('id', id).select()
    if (error) {
      alert('Erro ao atualizar: ' + error.message)
      return false
    }
    const updated = (data as T[]) ?? []
    if (updated.length === 0) {
      // nada foi alterado (ex.: linha não existe mais): recarrega para mostrar a verdade
      await load()
      return false
    }
    setRows(sortRows(rowsRef.current.map((r) => (r.id === id ? updated[0] : r))))
    return true
  }

  const remove = async (id: string) => {
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) {
      alert('Erro ao excluir: ' + error.message)
      return false
    }
    setRows(rowsRef.current.filter((r) => r.id !== id))
    return true
  }

  return { rows, loading, error, reload: load, insert, update, remove }
}
