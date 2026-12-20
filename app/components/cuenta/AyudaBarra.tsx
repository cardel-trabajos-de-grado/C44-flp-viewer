'use client'

import type { AyudaBarraProps } from '@/app/types/props'

/** Pistas y cuenta en la barra superior. */
export default function AyudaBarra({ hayError, abierto, cuenta, onPista, onPreguntar, onCuenta }: Readonly<AyudaBarraProps>) {
  return (
    <>
      <button
        type="button"
        onClick={onPista}
        title={hayError ? 'Pide una pista para el último error' : 'Muestra u oculta las pistas'}
        aria-expanded={abierto}
        className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded transition-colors ${
          hayError ? 'bg-sky-700 hover:bg-sky-600 text-white font-medium' : 'text-zinc-400 hover:text-white hover:bg-white/10'
        }`}
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1.8a4.2 4.2 0 00-2.4 7.65c.5.36.8.9.8 1.5v.25h3.2v-.25c0-.6.3-1.14.8-1.5A4.2 4.2 0 008 1.8zM6.6 13.6h2.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Pista
      </button>
      {onPreguntar && (
        <button type="button" onClick={onPreguntar} title="Pregunta sobre un tema del curso" className="text-xs px-2.5 py-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors">Preguntar</button>
      )}
      {cuenta.disponible && (
        <button
          type="button"
          onClick={onCuenta}
          title={cuenta.perfil ? 'Tu cuenta' : 'Entrar con Google o GitHub'}
          className="text-xs px-2.5 py-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors max-w-32 truncate"
        >
          {cuenta.perfil ? cuenta.perfil.nombre.split(' ')[0] || 'Mi cuenta' : 'Entrar'}
        </button>
      )}
    </>
  )
}
