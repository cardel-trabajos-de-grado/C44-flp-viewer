'use client'

import { useEffect, useRef, useState } from 'react'
import type { AyudaEstado } from '@/app/types/ayuda'
import type { AyudaPanelProps } from '@/app/types/props'
import { pedirPista } from '@/app/services/ayuda'

const boton = 'px-2 py-1 rounded border border-[#3c3c3c] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors'

export default function AyudaPanel({ url, falla, sections, onOpenFile, onOpenHelp }: Readonly<AyudaPanelProps>) {
  const [estado, setEstado] = useState<AyudaEstado>({ fase: 'lista' })
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [estado])

  const pedir = async () => {
    setEstado({ fase: 'cargando' })
    try {
      setEstado({ fase: 'pista', pista: await pedirPista(url, falla), nivel: 1 })
    } catch (e) {
      setEstado({ fase: 'falla', mensaje: (e as Error).message })
    }
  }

  if (estado.fase === 'cargando') {
    return <div ref={panelRef} role="status" className="pl-8 py-1 text-zinc-400 animate-pulse">Buscando una pista…</div>
  }

  if (estado.fase !== 'pista') {
    return (
      <div ref={panelRef} className="pl-8 py-1 space-y-1 font-sans">
        {estado.fase === 'falla' && <p role="alert" className="text-amber-400">{estado.mensaje}</p>}
        <button type="button" onClick={pedir} className={boton}>
          {estado.fase === 'falla' ? 'Intentar de nuevo' : 'Ayúdame a entender'}
        </button>
        <p className="text-[11px] text-zinc-400 max-w-prose">
          La pista la escribe una IA y puede equivocarse. Se envían tu código sin comentarios, la expresión y el error a
          Google o a Groq; Google puede usarlos para mejorar sus productos. No incluyas datos personales. Para mayores de 18 años.
        </p>
      </div>
    )
  }

  const { pista, nivel } = estado
  const tema = sections.find((s) => s.id === pista.tema)
  const pasos = [
    { titulo: 'Para pensar', texto: pista.pregunta },
    { titulo: 'Qué significa', texto: pista.concepto },
    { titulo: 'Dónde mirar', texto: pista.lugar },
  ]

  return (
    <section ref={panelRef} aria-label="Pista" aria-live="polite" className="ml-8 my-1 p-3 space-y-2 rounded border border-[#3c3c3c] bg-[#252526] font-sans max-w-prose">
      {pasos.slice(0, nivel).map((p) => (
        <div key={p.titulo}>
          <h3 className="text-[11px] font-semibold text-sky-300">{p.titulo}</h3>
          <p className="text-zinc-200 leading-relaxed">{p.texto.replaceAll('`', '')}</p>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {nivel < pasos.length && (
          <button type="button" className={boton} onClick={() => setEstado({ fase: 'pista', pista, nivel: nivel + 1 })}>
            {nivel === 1 ? 'Explícame el error' : 'Muéstrame dónde mirar'}
          </button>
        )}
        {nivel === pasos.length && pista.archivo && (
          <button type="button" className={boton} onClick={() => onOpenFile(pista.archivo as string)}>
            Abrir {pista.archivo}{pista.linea ? `, línea ${pista.linea}` : ''}
          </button>
        )}
        {nivel > 1 && tema && (
          <button type="button" className={boton} onClick={() => onOpenHelp(tema.id)}>Leer: {tema.title}</button>
        )}
      </div>
    </section>
  )
}
