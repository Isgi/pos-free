import { useCallback, useEffect, useRef, useState } from 'react'

// Loads data for a screen: { data, error, loading, reload }.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const id = ++latest.current // a slower, older response must not overwrite a newer one
    setLoading(true)
    setError(null)
    try {
      const result = await run()
      if (id === latest.current) setData(result)
    } catch (e) {
      if (id === latest.current) setError(e)
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [run])

  useEffect(() => { void reload() }, [reload])
  return { data, setData, error, loading, reload }
}
