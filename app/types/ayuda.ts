import type { EditorFileLike } from './racket'

export interface Falla {
  id: string
  files: EditorFileLike[]
  expression: string
  error: string
}

export interface Pista {
  pregunta: string
  concepto: string
  lugar: string
  archivo: string | null
  linea: number | null
  tema: string | null
}

export type AyudaEstado =
  | { fase: 'lista' }
  | { fase: 'cargando' }
  | { fase: 'pista'; pista: Pista; nivel: number }
  | { fase: 'falla'; mensaje: string }
