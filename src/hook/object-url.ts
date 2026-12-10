import { useEffect, useState } from 'react'

export function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    // The URL is an external resource and must be recreated after effect cleanup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next)
    return () => {
      URL.revokeObjectURL(next)
      setUrl(undefined)
    }
  }, [blob])
  return url
}
