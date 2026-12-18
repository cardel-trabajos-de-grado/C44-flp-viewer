'use client'

import { useEffect, useRef } from 'react'
import type { DialogoProps } from '@/app/types/props'

/** Ventana sobre la página. Escape y el fondo la cierran. */
export default function Dialogo({ titulo, onClose, children }: Readonly<DialogoProps>) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    ref.current?.focus()
    return () => previo?.focus()
  }, [])

  // En el documento: al desactivar un botón el foco sale de la ventana.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Cerrar" tabIndex={-1} className="absolute inset-0 bg-black/40 backdrop-blur-[3px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className="relative w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[#3c3c3c] bg-[#1e1e1e] p-6 text-sm text-zinc-300 shadow-2xl focus:outline-none space-y-4"
      >
        <h2 className="text-base font-semibold text-zinc-100">{titulo}</h2>
        {children}
      </div>
    </div>
  )
}
