import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { Ctx } from './ctx'
import { monthStart } from './lib'

export const q = async (p) => {
  const { data, error } = await p
  if (error) throw error
  return data
}

// جلب بيانات + إعادة الجلب عند أي تغيير لحظي أو عودة الاتصال أو العودة للتبويب
export function useLive(tables, fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const ref = useRef(fetcher)
  ref.current = fetcher
  const load = useCallback(async () => {
    try { setData(await ref.current()); setError(null) } catch (e) { setError(e.message || String(e)) }
  }, [])
  const key = JSON.stringify(deps)
  useEffect(() => { load() }, [key, load])
  const tkey = tables.join(',')
  useEffect(() => {
    let ch = supabase.channel('rt-' + tkey + '-' + Math.random().toString(36).slice(2))
    tables.forEach((t) => { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => load()) })
    ch.subscribe()
    const vis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('online', load)
    const poll = setInterval(load, 30000)
    return () => {
      supabase.removeChannel(ch)
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('online', load)
      clearInterval(poll)
    }
  }, [tkey, load])
  return { data, error, reload: load }
}

export function useSessions() {
  const since = monthStart(new Date(), -1).toISOString()
  return useLive(
    ['study_sessions'],
    () => q(supabase.from('study_sessions').select('*').gte('started_at', since).order('started_at', { ascending: false })),
    [since]
  )
}

// الوقت الحالي بتوقيت الخادم، يتحدث كل ثانية
export function useNow() {
  const { offset } = useContext(Ctx)
  const [t, setT] = useState(Date.now() + offset)
  useEffect(() => {
    setT(Date.now() + offset)
    const i = setInterval(() => setT(Date.now() + offset), 1000)
    return () => clearInterval(i)
  }, [offset])
  return t
}

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false)
    window.addEventListener('online', a); window.addEventListener('offline', b)
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) }
  }, [])
  return on
}
