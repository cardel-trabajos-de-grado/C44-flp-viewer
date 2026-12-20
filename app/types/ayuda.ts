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
  id: string | null
  quedan: number
}

export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  /** Solo en desarrollo: dirección del simulador de inicio de sesión. */
  simulador?: string
}

/** Lo que ofrece el servicio de pistas. */
export interface ServicioAyuda {
  url: string
  activa: boolean
  firebase: FirebaseConfig | null
  porInvitado: number
  porPersona: number
  empresas: string[]
  /** Preguntas sobre el curso. Null si el servicio no las ofrece. */
  material?: { empresas: string[] } | null
}

export interface RespuestaMaterial {
  respuesta: string
  enMaterial: boolean
  fuentes: { id: number; tipo: string; titulo: string; tema: string; url: string | null }[]
  empresa: string | null
  quedan: number
}

export interface PreguntaHecha {
  id: string
  pregunta: string
  respuesta?: RespuestaMaterial
  falla?: { mensaje: string; motivo?: string }
}

export interface ControlPregunta {
  hechas: PreguntaHecha[]
  ocupado: boolean
  preguntar: (texto: string) => Promise<void>
  /** Empieza otra conversación. */
  limpiar: () => void
}

export type VistaAyuda = 'pista' | 'preguntar'

export interface Perfil {
  nombre: string
  correo: string
  desde: string
  pistas: number
  quedan: number
}

export type Proveedor = 'google' | 'github'

export interface Cuenta {
  disponible: boolean
  perfil: Perfil | null
  entrar: (proveedor: Proveedor) => Promise<void>
  salir: () => Promise<void>
  borrar: () => Promise<void>
  /** Permiso para el servicio, o null si entra como invitado. */
  permiso: () => Promise<string | null>
  anotarQuedan: (quedan: number) => void
}

export type AyudaEstado =
  | { fase: 'lista' }
  | { fase: 'cargando' }
  | { fase: 'pista'; pista: Pista; nivel: number }
  | { fase: 'falla'; mensaje: string; motivo?: string }

export interface ControlPista {
  estado: AyudaEstado
  pedir: () => Promise<void>
  avanzar: () => void
}
