'use client'

import type { AcercaModalProps } from '@/app/types/props'
import Dialogo from './Dialogo'

const ORGANIZACION = 'https://github.com/cardel-trabajos-de-grado'

const VISOR = {
  nombre: 'FLP Viewer',
  aporte: 'El visor: editor, árbol de sintaxis, ambientes y ejecución paso a paso.',
  titulo: 'Prototipo web para apoyar la enseñanza de Fundamentos de Interpretación y Compilación de Lenguajes de Programación mediante lenguajes orientados por sintaxis',
  autores: ['Jota Emilio López Ramírez', 'Esmeralda Rivas Guzmán'],
  enlaces: [['Código original', 'https://github.com/Esmeralda-RG/flp-viewer'], ['Código de esta versión', `${ORGANIZACION}/C44-flp-viewer/tree/ayuda-ia`]],
  color: 'border-l-sky-500',
}
const CHAT = {
  nombre: 'FLP Chat',
  aporte: 'El material del curso y la búsqueda que usa la pestaña Preguntar.',
  titulo: 'Sistema de recomendación de materiales didácticos para el curso de Fundamentos de Compilación e Interpretación de Lenguajes de Programación',
  autores: ['Juan Camilo Henao Gallego'],
  enlaces: [['Abrir FLP Chat', 'https://cardel-trabajos-de-grado.github.io/C24-flp-chat-web/'], ['Código original', `${ORGANIZACION}/C24-FLP_RAG_GEMINI`]],
  color: 'border-l-amber-400',
}

function Trabajo({ nombre, aporte, titulo, autores, enlaces, color }: Readonly<typeof VISOR>) {
  return (
    <section className={`rounded-lg border border-[#3c3c3c] border-l-2 ${color} bg-[#252526] p-4 space-y-2`}>
      <h3 className="text-xs text-zinc-400">{nombre}</h3>
      <p className="text-sm font-semibold text-zinc-100 leading-snug">
        {autores.map((a) => <span key={a} className="block">{a}</span>)}
      </p>
      <p className="text-xs leading-relaxed">{aporte}</p>
      <p className="text-xs text-zinc-400 leading-relaxed">Trabajo de grado, 2026: <cite>{titulo}</cite>.</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {enlaces.map(([texto, url]) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200 underline underline-offset-2">{texto}</a>
        ))}
      </p>
    </section>
  )
}

/** Quiénes hicieron la aplicación. Lo del chat sale solo si el servicio lo ofrece. */
export default function AcercaModal({ conAyuda, conChat, onClose }: Readonly<AcercaModalProps>) {
  return (
    <Dialogo titulo="Acerca de FLP Assistant" onClose={onClose}>
      <p className="text-xs leading-relaxed">
        Aplicación para aprender cómo funciona un intérprete. {conChat ? 'Une dos trabajos' : 'Parte de un trabajo'} de grado de Ingeniería de Sistemas de la Universidad del Valle, sede Tuluá.
      </p>
      <Trabajo {...VISOR} />
      {conChat && <Trabajo {...CHAT} />}
      <div className="border-t border-[#3c3c3c] pt-4 text-xs space-y-1">
        <p><span className="text-zinc-400">{conChat ? 'Director de los dos trabajos' : 'Director del trabajo'}:</span> <strong className="font-semibold text-zinc-100">Carlos Andrés Delgado Saavedra</strong></p>
        {conAyuda && <p className="text-zinc-400">También está a cargo de esta versión, que agrega las pistas{conChat && ', el chat'} y las cuentas.</p>}
        <p className="pt-1"><a href="https://cardel.github.io/proyectos.html" target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200 underline underline-offset-2">Otros trabajos dirigidos</a></p>
      </div>
      <button type="button" onClick={onClose} className="w-full py-2 rounded-lg border border-[#555] text-zinc-200 hover:bg-white/10 transition-colors">Cerrar</button>
    </Dialogo>
  )
}
