'use client'

import { useEffect, useRef } from 'react'
import type { AyudaPanelProps } from '@/app/types/props'

const boton = 'px-2 py-1 rounded border border-[#3c3c3c] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors'
const botonPrincipal = 'px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors'

const restantes = (n: number) => (n === 1 ? 'Te queda 1 pista hoy.' : `Te quedan ${n} pistas hoy.`)

export default function AyudaPanel({ servicio, control, cuenta, sections, onOpenFile, onOpenHelp, onEntrar }: Readonly<AyudaPanelProps>) {
  const { estado, pedir, avanzar } = control
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [estado])

  if (estado.fase === 'cargando') {
    return <div ref={panelRef} role="status" className="pl-8 py-1 text-zinc-400 animate-pulse">Buscando una pista…</div>
  }

  const puedeEntrar = cuenta.disponible && !cuenta.perfil

  if (estado.fase !== 'pista') {
    const sinCupo = estado.fase === 'falla' && ['invitado', 'invitados', 'persona', 'dia', 'bloqueado', 'apagada'].includes(estado.motivo ?? '')
    const empresas = servicio.empresas.join(' o a ')
    return (
      <div ref={panelRef} className="pl-8 py-1 space-y-1.5 font-sans">
        {estado.fase === 'falla' && <p role="alert" className="text-amber-400">{estado.mensaje}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {!sinCupo && (
            <button type="button" onClick={pedir} className={botonPrincipal}>
              {estado.fase === 'falla' ? 'Intentar de nuevo' : 'Ayúdame a entender'}
            </button>
          )}
          {sinCupo && puedeEntrar && estado.motivo !== 'dia' && estado.motivo !== 'apagada' && (
            <button type="button" onClick={onEntrar} className={botonPrincipal}>Entrar para pedir más</button>
          )}
          {!sinCupo && (
            <span className="text-[11px] text-zinc-400">
              {cuenta.perfil ? restantes(cuenta.perfil.quedan) : `Como invitado tienes ${servicio.porInvitado} al día.`}
              {puedeEntrar && (
                <>{' '}<button type="button" onClick={onEntrar} className="underline hover:text-zinc-200">Entra y tienes {servicio.porPersona}</button>.</>
              )}
            </span>
          )}
        </div>
        {!sinCupo && (
          <p className="text-[11px] text-zinc-400 max-w-prose">
            La pista la escribe una IA y puede equivocarse. Se envían a {empresas} tu código sin comentarios, la expresión y
            el error{servicio.empresas.includes('Google') && ', y Google puede usarlos para mejorar sus productos'}. No incluyas
            datos personales. Para mayores de 18 años.
          </p>
        )}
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
      <div className="flex flex-wrap items-center gap-2">
        {nivel < pasos.length && (
          <button type="button" className={boton} onClick={avanzar}>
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
        <span className="text-[11px] text-zinc-400">{restantes(pista.quedan)}</span>
      </div>
    </section>
  )
}
