'use client'

import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { PreguntarPanelProps } from '@/app/types/props'
import type { RespuestaMaterial } from '@/app/types/ayuda'
import { mdComponents } from '../help/MarkdownComponents'

const FLP_CHAT = 'https://cardel-trabajos-de-grado.github.io/C24-flp-chat-web/'
const EJEMPLOS = ['¿Qué guarda una clausura?', '¿En qué se diferencian let y letrec?', '¿Cómo funciona el paso por referencia?']
const TIPOS: Record<string, string> = { video: 'Video', notas: 'Notas', pdf: 'Presentación', codigo: 'Código' }
const SIN_CUPO = ['invitado', 'invitados', 'persona']
const enlace = 'underline hover:text-zinc-200'

function Respuesta({ r }: Readonly<{ r: RespuestaMaterial }>) {
  return (
    <>
      <div className="break-words">
        {/* Los enlaces solo salen de las fuentes, nunca de lo que escribe el modelo. */}
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents} disallowedElements={['a', 'img']} unwrapDisallowed>{r.respuesta}</ReactMarkdown>
      </div>
      {r.enMaterial ? (
        <div>
          <h4 className="text-[11px] font-semibold text-sky-300">Fuentes</h4>
          <ul className="space-y-0.5 text-[11px] text-zinc-400">
            {r.fuentes.map((f) => (
              <li key={f.id}>
                {TIPOS[f.tipo] ?? f.tipo}: {f.url ? <a href={f.url} target="_blank" rel="noopener noreferrer" className={enlace}>{f.titulo}</a> : f.titulo}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-[11px] text-amber-400">Esta respuesta no sale del material del curso.</p>
      )}
      {r.empresa && <p className="text-[11px] text-zinc-400">Respondió una IA de {r.empresa}.</p>}
    </>
  )
}

/** Preguntas sobre el curso, respondidas con el material de FLP Chat. */
export default function PreguntarPanel({ servicio, control, cuenta, onEntrar }: Readonly<PreguntarPanelProps>) {
  const { hechas, ocupado, preguntar, limpiar } = control
  const [texto, setTexto] = useState('')
  const ultima = useRef<HTMLElement>(null)
  const listas = hechas.filter((h) => h.respuesta || h.falla).length
  const puedeEntrar = cuenta.disponible && !cuenta.perfil
  const empresas = servicio.material?.empresas ?? []
  const quedan = cuenta.perfil?.quedan ?? hechas.findLast((h) => h.respuesta)?.respuesta?.quedan ?? servicio.porInvitado

  useEffect(() => {
    ultima.current?.scrollIntoView?.({ block: 'start' })
  }, [hechas.length, listas])

  const enviar = (pregunta: string) => {
    if (ocupado || !pregunta.trim()) return
    setTexto('')
    void preguntar(pregunta)
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto p-3 space-y-4" aria-live="polite">
        {hechas.length === 0 && (
          <div className="space-y-3 text-zinc-300 leading-relaxed">
            <p>Pregunta sobre un tema del curso. La respuesta sale de los videos, notas, presentaciones y código de clase, y enlaza las fuentes.</p>
            <div className="flex flex-col items-start gap-1.5">
              {EJEMPLOS.map((e) => (
                <button key={e} type="button" onClick={() => enviar(e)} className="text-left px-2 py-1 rounded border border-[#3c3c3c] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors">{e}</button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-400">
              Usa el material que reunió Juan Camilo Henao Gallego en su trabajo de grado,{' '}
              <a href={FLP_CHAT} target="_blank" rel="noopener noreferrer" className={enlace}>FLP Chat</a>. Ahí también puedes explorarlo por temas.
            </p>
          </div>
        )}
        {hechas.map((h, i) => (
          <article key={h.id} ref={i === hechas.length - 1 ? ultima : undefined} className="space-y-2">
            <h3 className="p-2 rounded bg-[#2d2d2d] text-zinc-100 break-words">{h.pregunta}</h3>
            {h.respuesta && <Respuesta r={h.respuesta} />}
            {h.falla && (
              <div className="space-y-2">
                <p role="alert" className="text-amber-400">{h.falla.mensaje}</p>
                {puedeEntrar && SIN_CUPO.includes(h.falla.motivo ?? '') && (
                  <button type="button" onClick={onEntrar} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors">Entrar para pedir más</button>
                )}
              </div>
            )}
            {!h.respuesta && !h.falla && <p role="status" className="text-zinc-400 animate-pulse">Buscando en el material…</p>}
          </article>
        ))}
      </div>
      <form className="shrink-0 p-3 space-y-2 border-t border-[#3c3c3c]" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
        <textarea
          aria-label="Tu pregunta"
          placeholder="Escribe tu pregunta"
          rows={2}
          maxLength={500}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(texto) } }}
          className="w-full resize-none rounded border border-[#555] bg-[#252526] p-2 text-zinc-100 placeholder:text-zinc-400"
        />
        <div className="flex items-center gap-2">
          <button type="submit" disabled={ocupado || !texto.trim()} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-medium transition-colors disabled:opacity-40">Preguntar</button>
          {hechas.length > 0 && <button type="button" disabled={ocupado} onClick={limpiar} className="whitespace-nowrap px-2 py-1 rounded border border-[#3c3c3c] text-zinc-300 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-40">Nuevo chat</button>}
          <span className="text-[11px] text-zinc-400">
            {quedan === 1 ? 'Te queda 1 consulta hoy.' : `Te quedan ${quedan} consultas hoy.`}
            {puedeEntrar && <>{' '}<button type="button" onClick={onEntrar} className={enlace}>Entra y tienes {servicio.porPersona}</button>.</>}
          </span>
        </div>
        <p className="text-[11px] text-zinc-400">
          La IA puede equivocarse. Tu pregunta y las dos anteriores se envían a {empresas.join(' o a ')}
          {empresas.includes('Google') && ', y Google puede usarlas para mejorar sus productos'}. No incluyas datos personales. Para mayores de 18 años.
        </p>
      </form>
    </div>
  )
}
