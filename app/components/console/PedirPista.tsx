'use client'

import type { PedirPistaProps } from '@/app/types/props'

/** Debajo del error en la consola. La pista sale en el panel de la derecha. */
export default function PedirPista({ empresas, onPedir }: Readonly<PedirPistaProps>) {
  return (
    <div className="pl-8 py-1 flex flex-wrap items-center gap-2 font-sans">
      <button type="button" onClick={onPedir} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors">Ayúdame a entender</button>
      <span className="text-[11px] text-zinc-400">Envía a {empresas.join(' o a ')} tu código sin comentarios, la expresión y el error. Para mayores de 18 años.</span>
    </div>
  )
}
