'use client'

import { useState } from 'react'

const CLAVE = 'flp-panel-pistas'
const ANCHO_COMODO = 1280

function inicial(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const guardado = localStorage.getItem(CLAVE)
    if (guardado) return guardado === 'abierto' && window.innerWidth >= 1024
  } catch {
    // Sin almacenamiento decide el ancho.
  }
  return window.innerWidth >= ANCHO_COMODO
}

/** Panel de pistas abierto o cerrado. Recuerda lo que eligió la persona. */
export function usePanelPistas(): [boolean, (abierto: boolean) => void] {
  const [abierto, setAbierto] = useState(inicial)
  const cambiar = (nuevo: boolean) => {
    setAbierto(nuevo)
    try {
      localStorage.setItem(CLAVE, nuevo ? 'abierto' : 'cerrado')
    } catch {
      // No se recuerda, pero funciona.
    }
  }
  return [abierto, cambiar]
}
