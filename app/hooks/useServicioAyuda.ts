'use client'

import { useEffect, useState } from 'react'
import type { ServicioAyuda } from '@/app/types/ayuda'
import { buscarServicio } from '@/app/services/ayuda'
import { ayudaPermitida } from '@/app/lib/ayuda-region'

// La dirección se pregunta al servidor y no se fija al compilar, para que la
// misma imagen funcione con o sin el servicio de pistas.
export function useServicioAyuda(): ServicioAyuda | null {
  const [servicio, setServicio] = useState<ServicioAyuda | null>(null)

  useEffect(() => {
    if (!ayudaPermitida(Intl.DateTimeFormat().resolvedOptions().timeZone)) return
    let vigente = true
    void buscarServicio().then((s) => { if (vigente) setServicio(s) })
    return () => { vigente = false }
  }, [])

  return servicio
}
