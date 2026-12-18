'use client'

import type { IngresoModalProps } from '@/app/types/props'
import Dialogo from '../modals/Dialogo'
import FormularioIngreso from './FormularioIngreso'

export default function IngresoModal({ servicio, cuenta, onClose }: Readonly<IngresoModalProps>) {
  return (
    <Dialogo titulo="Entrar para pedir más pistas" onClose={onClose}>
      <p>Con una cuenta tienes {servicio.porPersona} pistas al día en lugar de {servicio.porInvitado}. El resto del visor funciona igual sin ella.</p>
      <FormularioIngreso cuenta={cuenta} onListo={onClose} onInvitado={onClose} />
    </Dialogo>
  )
}
