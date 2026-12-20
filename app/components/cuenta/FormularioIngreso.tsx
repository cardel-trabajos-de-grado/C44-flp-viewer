'use client'

import { useState } from 'react'
import type { FormularioIngresoProps } from '@/app/types/props'
import type { Proveedor } from '@/app/types/ayuda'
import { mensajeDeIngreso } from '@/app/services/sesion'

const boton = 'w-full py-2 rounded-lg border border-[#555] bg-[#2d2d2d] hover:bg-[#3a3a3a] text-sm text-zinc-100 font-medium transition-colors disabled:opacity-40 disabled:hover:bg-[#2d2d2d]'

/** Ingreso con cuenta o como invitado. Con cuenta hay que aceptar antes. */
export default function FormularioIngreso({ cuenta, onListo, onInvitado }: Readonly<FormularioIngresoProps>) {
  const [acepto, setAcepto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const ingresar = async (proveedor: Proveedor) => {
    setOcupado(true)
    setError('')
    try {
      await cuenta.entrar(proveedor)
      onListo()
    } catch (e) {
      setError(mensajeDeIngreso(e))
      setOcupado(false)
    }
  }

  const listo = acepto && cuenta.disponible && !ocupado

  return (
    <div className="space-y-3 text-zinc-300">
      <div className="rounded-lg border border-[#3c3c3c] bg-[#252526] p-3 text-xs space-y-2">
        <p><strong className="text-zinc-100">Qué se guarda:</strong> tu nombre y tu correo, cuándo entras y, por cada pista, la fecha, el ejemplo, la clase de error y hasta qué paso la abriste. Tu código y lo que preguntas sobre el curso no se guardan.</p>
        <p><strong className="text-zinc-100">Para qué:</strong> para repartir las consultas y saber qué errores cuestan más en el curso. No cuenta para la nota. Una IA de Groq puede leer los totales del grupo, sin nombres ni correos.</p>
        <p><strong className="text-zinc-100">Quién lo ve:</strong> Carlos Andrés Delgado, que administra este visor. Los datos quedan en servidores de Google fuera de Colombia.</p>
        <p><strong className="text-zinc-100">Tus derechos:</strong> conocer, actualizar y corregir tus datos, y retirar el consentimiento. Puedes verlos y borrar la cuenta desde el menú con tu nombre.</p>
        <p>Las pistas y el chat son para mayores de 18 años.</p>
      </div>
      <label className="flex gap-2 items-start text-xs">
        <input type="checkbox" className="mt-0.5" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
        <span>Doy mi consentimiento para el tratamiento de mis datos personales como se describe aquí, según la Ley 1581 de 2012 de Colombia.</span>
      </label>
      {error && <p role="alert" className="text-amber-400 text-xs">{error}</p>}
      <div className="space-y-2">
        <button type="button" className={boton} disabled={!listo} onClick={() => ingresar('google')}>Entrar con Google</button>
        <button type="button" className={boton} disabled={!listo} onClick={() => ingresar('github')}>Entrar con GitHub</button>
        {acepto && !cuenta.disponible && <p role="status" className="text-xs text-zinc-400">Cargando el ingreso…</p>}
      </div>
      <button type="button" onClick={onInvitado} className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors">
        Entrar como invitado
      </button>
    </div>
  )
}
