import { useState, useEffect } from 'react'

const KEY = 'crg_api_key'

export function useApiKey() {
  const [key, setKey] = useState(() => localStorage.getItem(KEY) || '')

  useEffect(() => {
    if (key) {
      localStorage.setItem(KEY, key)
      window.__CRG_API_KEY__ = key
    }
  }, [key])

  useEffect(() => {
    const stored = localStorage.getItem(KEY)
    if (stored) window.__CRG_API_KEY__ = stored
  }, [])

  return [key, setKey]
}
