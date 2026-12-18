import type { Falla, Pista } from '@/app/types/ayuda'
import { stripExpressionComments, stripRacketComments } from '@/app/lib/strip-comments'

const SIN_CONEXION = 'No pude conectar con el servicio de pistas. Intenta de nuevo.'

export async function fetchAyudaUrl(): Promise<string | null> {
  try {
    const res = await fetch('/api/ayuda')
    return res.ok ? ((await res.json()) as { url: string | null }).url : null
  } catch {
    return null
  }
}

/** Pide una pista. Los comentarios se quitan aquí, antes de que el código salga del navegador. */
export async function pedirPista(url: string, falla: Falla): Promise<Pista> {
  const res = await fetch(`${url}/pista`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      archivos: falla.files.map((f) => ({ nombre: f.name, contenido: stripRacketComments(f.content) })),
      expresion: stripExpressionComments(falla.expression),
      error: falla.error,
    }),
  }).catch(() => { throw new Error(SIN_CONEXION) })
  const datos = (await res.json().catch(() => ({}))) as Pista & { mensaje?: string }
  if (!res.ok) throw new Error(datos.mensaje ?? SIN_CONEXION)
  return datos
}
