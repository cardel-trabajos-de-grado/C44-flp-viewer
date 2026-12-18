'use client'

import type { PistasModalProps } from '@/app/types/props'
import Dialogo from '../modals/Dialogo'

/** Explica las pistas cuando todavía no hay un error que mirar. */
export default function PistasModal({ servicio, onProbar, onClose }: Readonly<PistasModalProps>) {
  return (
    <Dialogo titulo="Pistas con IA" onClose={onClose}>
      <p>Cuando una expresión da error, este botón te ayuda a encontrar la causa en tres pasos: una pregunta para pensar, qué significa el error y dónde mirar.</p>
      <p>La pista no trae la solución. La escribe una IA y puede equivocarse. Sin cuenta tienes {servicio.porInvitado} al día{servicio.firebase && `, y con cuenta ${servicio.porPersona}`}.</p>
      <button type="button" onClick={onProbar} className="w-full py-2 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors">
        Probar con un error
      </button>
      <button type="button" onClick={onClose} className="w-full text-xs text-zinc-400 hover:text-zinc-200">Cerrar</button>
    </Dialogo>
  )
}
