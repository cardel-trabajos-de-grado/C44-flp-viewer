'use client'

import { useState } from 'react'
import type { AyudaEstado, ControlPista, Cuenta, Falla, ServicioAyuda } from '@/app/types/ayuda'
import { anotarPaso, ErrorDeAyuda, pedirPista } from '@/app/services/ayuda'

const LISTA: AyudaEstado = { fase: 'lista' }

/** La pista del error actual. Con otro error empieza de cero. */
export function usePista(servicio: ServicioAyuda | null, cuenta: Cuenta, falla: Falla | null, ejemplo?: string): ControlPista {
  const [guardado, setGuardado] = useState<{ falla: string; estado: AyudaEstado }>({ falla: '', estado: LISTA })
  const estado = falla && guardado.falla === falla.id ? guardado.estado : LISTA

  const pedir = async () => {
    if (!servicio || !falla || estado.fase === 'cargando' || estado.fase === 'pista') return
    // Si mientras tanto salió otro error, esta respuesta ya no interesa.
    const poner = (nuevo: AyudaEstado) =>
      setGuardado((actual) => (actual.falla === falla.id ? { falla: falla.id, estado: nuevo } : actual))
    setGuardado({ falla: falla.id, estado: { fase: 'cargando' } })
    try {
      const pista = await pedirPista(servicio.url, falla, await cuenta.permiso(), ejemplo)
      cuenta.anotarQuedan(pista.quedan)
      poner({ fase: 'pista', pista, nivel: 1 })
    } catch (e) {
      const { message: mensaje, motivo } = e as ErrorDeAyuda
      if (motivo === 'sesion' || motivo === 'registro') await cuenta.salir()
      poner({ fase: 'falla', mensaje, motivo })
    }
  }

  const avanzar = () => {
    if (!servicio || !falla || estado.fase !== 'pista') return
    const { pista } = estado
    const nivel = estado.nivel + 1
    setGuardado({ falla: falla.id, estado: { ...estado, nivel } })
    if (pista.id) void cuenta.permiso().then((p) => p && anotarPaso(servicio.url, p, pista.id as string, nivel))
  }

  return { estado, pedir, avanzar }
}
