'use client'

import { useEffect, useState } from 'react'
import { fetchAyudaUrl } from '@/app/services/ayuda'
import { ayudaPermitida } from '@/app/lib/ayuda-region'

// La dirección se pregunta al servidor y no se fija al compilar, para que la
// misma imagen funcione con o sin el servicio de pistas.
export function useAyudaUrl(): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!ayudaPermitida(Intl.DateTimeFormat().resolvedOptions().timeZone)) return
    let vigente = true
    void fetchAyudaUrl().then((u) => { if (vigente) setUrl(u) })
    return () => { vigente = false }
  }, [])

  return url
}
