'use client'

import { useEffect, useState } from 'react'
import type { ServicioAyuda } from '@/app/types/ayuda'
import { buscarServicio } from '@/app/services/ayuda'
import { ayudaPermitida } from '@/app/lib/ayuda-region'

// La dirección se pregunta al servidor y no se fija al compilar, para que la
// misma imagen funcione con o sin el servicio de pistas.
// Es undefined mientras no se sabe.
export function useServicioAyuda(): ServicioAyuda | null | undefined {
  const [servicio, setServicio] = useState<ServicioAyuda | null>()

  useEffect(() => {
    let vigente = true
    const permitida = ayudaPermitida(Intl.DateTimeFormat().resolvedOptions().timeZone)
    void (permitida ? buscarServicio() : Promise.resolve(null)).then((s) => { if (vigente) setServicio(s) })
    return () => { vigente = false }
  }, [])

  return servicio
}
