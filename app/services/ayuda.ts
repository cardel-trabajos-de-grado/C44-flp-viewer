import type { Falla, Perfil, Pista, RespuestaMaterial, ServicioAyuda } from '@/app/types/ayuda'
import { stripExpressionComments, stripRacketComments } from '@/app/lib/strip-comments'

const SIN_CONEXION = 'No pude conectar con el servicio de ayuda. Intenta de nuevo.'
const NAVEGADOR = 'flp-invitado'

export class ErrorDeAyuda extends Error {
  constructor(mensaje: string, readonly motivo?: string) {
    super(mensaje)
  }
}

interface Peticion {
  metodo?: 'GET' | 'POST' | 'DELETE'
  permiso?: string | null
  cuerpo?: unknown
}

async function pedir<T>(direccion: string, { metodo = 'GET', permiso, cuerpo }: Peticion = {}): Promise<T> {
  const res = await fetch(direccion, {
    method: metodo,
    headers: {
      ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
      ...(permiso && { Authorization: `Bearer ${permiso}` }),
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }).catch(() => { throw new ErrorDeAyuda(SIN_CONEXION) })
  const datos = (await res.json().catch(() => ({}))) as T & { mensaje?: string; motivo?: string }
  if (!res.ok) throw new ErrorDeAyuda(datos.mensaje ?? SIN_CONEXION, datos.motivo)
  return datos
}

/** Pregunta al visor dónde está el servicio y al servicio qué ofrece. Null si no hay pistas. */
export async function buscarServicio(): Promise<ServicioAyuda | null> {
  try {
    const { url } = await pedir<{ url: string | null }>('/api/ayuda')
    if (!url) return null
    const servicio = { ...(await pedir<Omit<ServicioAyuda, 'url'>>(`${url}/estado`)), url }
    return servicio.activa ? servicio : null
  } catch {
    return null
  }
}

/** Un número al azar para contar las pistas de este navegador. No dice quién es. */
function navegador(): string {
  try {
    const guardado = localStorage.getItem(NAVEGADOR)
    if (guardado) return guardado
    const nuevo = crypto.randomUUID()
    localStorage.setItem(NAVEGADOR, nuevo)
    return nuevo
  } catch {
    return crypto.randomUUID()
  }
}

/** Pide una pista. Los comentarios se quitan aquí, antes de que el código salga del navegador. */
export function pedirPista(url: string, falla: Falla, permiso: string | null, ejemplo?: string): Promise<Pista> {
  return pedir<Pista>(`${url}/pista`, {
    metodo: 'POST',
    permiso,
    cuerpo: {
      archivos: falla.files.map((f) => ({ nombre: f.name, contenido: stripRacketComments(f.content) })),
      expresion: stripExpressionComments(falla.expression),
      error: falla.error,
      ...(permiso ? { ejemplo } : { invitado: navegador() }),
    },
  })
}

export const preguntarAlMaterial = (url: string, pregunta: string, permiso: string | null, anteriores: { pregunta: string; respuesta: string }[] = []) =>
  pedir<RespuestaMaterial>(`${url}/pregunta`, { metodo: 'POST', permiso, cuerpo: { pregunta, anteriores, ...(!permiso && { invitado: navegador() }) } })

export const anotarPaso = (url: string, permiso: string, id: string, paso: number) =>
  pedir(`${url}/paso`, { metodo: 'POST', permiso, cuerpo: { id, paso } }).catch(() => undefined)

export const leerCuenta = (url: string, permiso: string) => pedir<Perfil & { registrado: boolean }>(`${url}/cuenta`, { permiso })
export const registrarCuenta = (url: string, permiso: string) => pedir<Perfil>(`${url}/cuenta`, { metodo: 'POST', permiso, cuerpo: { acepto: true } })
export const borrarCuenta = (url: string, permiso: string) => pedir(`${url}/cuenta`, { metodo: 'DELETE', permiso })
