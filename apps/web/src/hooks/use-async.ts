import * as React from 'react'

import { errorMessage } from '#/lib/format'

type AsyncStatus = 'loading' | 'success' | 'error'

interface AsyncState<T> {
  status: AsyncStatus
  data: T | null
  error: string | null
  reload: () => void
}

export function useAsyncData<T>(
  loader: () => Promise<T>,
  fallbackMessage = 'Gagal memuat data.',
  key?: string,
): AsyncState<T> {
  const [status, setStatus] = React.useState<AsyncStatus>('loading')
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [tick, setTick] = React.useState(0)
  const loaderRef = React.useRef(loader)
  loaderRef.current = loader

  React.useEffect(() => {
    let active = true
    setStatus('loading')
    setError(null)
    loaderRef
      .current()
      .then((result) => {
        if (!active) return
        setData(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(errorMessage(err, fallbackMessage))
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [tick, fallbackMessage, key])

  const reload = React.useCallback(() => setTick((value) => value + 1), [])

  return { status, data, error, reload }
}
