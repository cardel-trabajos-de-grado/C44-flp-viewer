'use client'

import { useState } from 'react'
import type { CuentaModalProps } from '@/app/types/props'
import Dialogo from '../modals/Dialogo'

const boton = 'px-3 py-1.5 rounded border border-[#555] text-zinc-200 hover:bg-white/10 transition-colors disabled:opacity-40'

export default function CuentaModal({ perfil, salir, borrar, onClose }: Readonly<CuentaModalProps>) {
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true)
    try {
      await accion()
      onClose()
    } catch (e) {
      setError((e as Error).message)
      setOcupado(false)
    }
  }

  return (
    <Dialogo titulo="Tu cuenta" onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        <dt className="text-zinc-400">Nombre</dt><dd>{perfil.nombre || 'Sin nombre'}</dd>
        <dt className="text-zinc-400">Correo</dt><dd className="break-all">{perfil.correo || 'Sin correo'}</dd>
        <dt className="text-zinc-400">Desde</dt><dd>{new Date(perfil.desde).toLocaleDateString('es-CO', { dateStyle: 'long' })}</dd>
        <dt className="text-zinc-400">Pistas pedidas</dt><dd>{perfil.pistas}</dd>
        <dt className="text-zinc-400">Consultas que quedan hoy</dt><dd>{perfil.quedan}</dd>
      </dl>
      <p className="text-xs text-zinc-400">De cada pista se guarda la fecha, el ejemplo, la clase de error y hasta qué paso la abriste. Las preguntas sobre el curso no se guardan.</p>
      {error && <p role="alert" className="text-amber-400 text-xs">{error}</p>}
      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" className={boton} disabled={ocupado} onClick={() => hacer(salir)}>Salir</button>
        <button
          type="button"
          className={`${boton} border-red-700 text-red-300`}
          disabled={ocupado}
          onClick={() => (confirmar ? hacer(borrar) : setConfirmar(true))}
        >
          {confirmar ? 'Confirmar: borrar mi cuenta y mis datos' : 'Borrar mi cuenta'}
        </button>
      </div>
    </Dialogo>
  )
}
