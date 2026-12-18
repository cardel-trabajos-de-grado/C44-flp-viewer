'use client'

import type { PistasPanelProps } from '@/app/types/props'
import AyudaPanel from './AyudaPanel'

/** Columna de pistas. En pantallas angostas se abre por encima del editor. */
export default function PistasPanel({ falla, onProbar, onClose, ...ayuda }: Readonly<PistasPanelProps>) {
  const { servicio } = ayuda
  return (
    <aside
      aria-label="Pistas con IA"
      className="flex flex-col w-80 max-w-full shrink-0 border-l border-[#3c3c3c] bg-[#1e1e1e] text-xs max-lg:fixed max-lg:top-10 max-lg:bottom-0 max-lg:right-0 max-lg:z-40 max-lg:shadow-2xl"
    >
      <div className="flex items-center px-3 py-1.5 bg-[#252526] border-b border-[#3c3c3c] shrink-0">
        <h2 className="font-medium text-zinc-400 uppercase tracking-wide">Pistas</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar las pistas" className="ml-auto px-1.5 text-base leading-none text-zinc-400 hover:text-zinc-200 rounded hover:bg-white/5">×</button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {falla ? (
          <>
            <div className="space-y-1 font-mono break-words">
              <p className="text-sky-300 line-clamp-3">{falla.expression}</p>
              <p className="text-red-400 line-clamp-4">{falla.error}</p>
            </div>
            <AyudaPanel key={falla.id} {...ayuda} />
          </>
        ) : (
          <div className="space-y-3 text-zinc-300 leading-relaxed">
            <p>Cuando una expresión da error, aquí pides ayuda para encontrar la causa en tres pasos: una pregunta para pensar, qué significa el error y dónde mirar.</p>
            <p>La pista no trae la solución. La escribe una IA y puede equivocarse.</p>
            <p className="text-zinc-400">Sin cuenta tienes {servicio.porInvitado} al día{servicio.firebase && `, y con cuenta ${servicio.porPersona}`}.</p>
            <button type="button" onClick={onProbar} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors">Probar con un error</button>
          </div>
        )}
      </div>
    </aside>
  )
}
