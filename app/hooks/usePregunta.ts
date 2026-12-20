'use client'

import { useState } from 'react'
import type { ControlPregunta, Cuenta, PreguntaHecha, ServicioAyuda } from '@/app/types/ayuda'
import { ErrorDeAyuda, preguntarAlMaterial } from '@/app/services/ayuda'

/** Preguntas sobre el curso. Se conservan hasta recargar la página. */
export function usePregunta(servicio: ServicioAyuda | null, cuenta: Cuenta): ControlPregunta {
  const [hechas, setHechas] = useState<PreguntaHecha[]>([])
  const [ocupado, setOcupado] = useState(false)

  const preguntar = async (texto: string) => {
    const pregunta = texto.trim()
    if (!servicio || !pregunta || ocupado) return
    const id = crypto.randomUUID()
    const anteriores = hechas.flatMap((h) => (h.respuesta ? [{ pregunta: h.pregunta, respuesta: h.respuesta.respuesta }] : [])).slice(-2)
    const poner = (nueva: Partial<PreguntaHecha>) => setHechas((h) => h.map((p) => (p.id === id ? { ...p, ...nueva } : p)))
    setOcupado(true)
    setHechas((h) => [...h, { id, pregunta }])
    try {
      const respuesta = await preguntarAlMaterial(servicio.url, pregunta, await cuenta.permiso(), anteriores)
      cuenta.anotarQuedan(respuesta.quedan)
      poner({ respuesta })
    } catch (e) {
      const { message: mensaje, motivo } = e as ErrorDeAyuda
      if (motivo === 'sesion' || motivo === 'registro') await cuenta.salir()
      poner({ falla: { mensaje, motivo } })
    } finally {
      setOcupado(false)
    }
  }

  return { hechas, ocupado, preguntar, limpiar: () => setHechas([]) }
}
