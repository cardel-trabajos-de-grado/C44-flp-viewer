'use client'

import { useState } from 'react'
import type { IngresoModalProps } from '@/app/types/props'
import type { Proveedor } from '@/app/types/ayuda'
import { mensajeDeIngreso } from '@/app/services/sesion'
import Dialogo from '../modals/Dialogo'

const boton = 'w-full py-2 rounded-lg border border-[#555] bg-[#2d2d2d] hover:bg-[#3a3a3a] text-zinc-100 font-medium transition-colors disabled:opacity-40 disabled:hover:bg-[#2d2d2d]'

export default function IngresoModal({ servicio, entrar, onClose }: Readonly<IngresoModalProps>) {
  const [acepto, setAcepto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const ingresar = async (proveedor: Proveedor) => {
    setOcupado(true)
    setError('')
    try {
      await entrar(proveedor)
      onClose()
    } catch (e) {
      setError(mensajeDeIngreso(e))
      setOcupado(false)
    }
  }

  return (
    <Dialogo titulo="Entrar para pedir más pistas" onClose={onClose}>
      <p>Con una cuenta tienes {servicio.porPersona} pistas al día en lugar de {servicio.porInvitado}. El resto del visor funciona igual sin ella.</p>
      <div className="rounded-lg border border-[#3c3c3c] bg-[#252526] p-3 text-xs space-y-2">
        <p><strong className="text-zinc-100">Qué se guarda:</strong> tu nombre y tu correo, cuándo entras y, por cada pista, la fecha, el ejemplo, la clase de error y hasta qué paso la abriste. Tu código no se guarda.</p>
        <p><strong className="text-zinc-100">Para qué:</strong> para repartir las pistas y saber qué errores cuestan más en el curso. No cuenta para la nota. Una IA de Groq puede leer los totales del grupo, sin nombres ni correos.</p>
        <p><strong className="text-zinc-100">Quién lo ve:</strong> Carlos Andrés Delgado, que administra este visor. Los datos quedan en servidores de Google fuera de Colombia.</p>
        <p>Puedes ver tus datos y borrar la cuenta desde el menú con tu nombre.</p>
      </div>
      <label className="flex gap-2 items-start text-xs">
        <input type="checkbox" className="mt-0.5" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
        <span>Soy mayor de 18 años y autorizo el uso de estos datos para lo que se describe aquí.</span>
      </label>
      {error && <p role="alert" className="text-amber-400 text-xs">{error}</p>}
      <div className="space-y-2">
        <button type="button" className={boton} disabled={!acepto || ocupado} onClick={() => ingresar('google')}>Entrar con Google</button>
        <button type="button" className={boton} disabled={!acepto || ocupado} onClick={() => ingresar('github')}>Entrar con GitHub</button>
      </div>
      <button type="button" onClick={onClose} className="w-full text-xs text-zinc-400 hover:text-zinc-200">Seguir como invitado</button>
    </Dialogo>
  )
}
