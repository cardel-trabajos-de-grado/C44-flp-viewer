import { createPublicKey, verify } from 'node:crypto'

const CLAVES_FIREBASE = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const CLAVES_GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs'
const PROVEEDORES = ['google.com', 'github.com']
const HOLGURA = 60

const decodificar = (parte) => JSON.parse(Buffer.from(parte, 'base64url').toString('utf8'))

function crearVerificador({ url, emisores, destinatario }, ahora = Date.now) {
  let claves = { lista: [], vence: 0 }

  async function buscarClave(kid) {
    if (ahora() >= claves.vence) {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (!res.ok) throw new Error(`claves de identidad: ${res.status}`)
      const segundos = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 300)
      claves = { lista: (await res.json()).keys, vence: ahora() + segundos * 1000 }
    }
    return claves.lista.find((k) => k.kid === kid)
  }

  // Devuelve los datos del token, o null si no es válido.
  return async (token) => {
    const partes = String(token ?? '').split('.')
    if (partes.length !== 3) return null
    let cabecera, datos
    try {
      [cabecera, datos] = partes.slice(0, 2).map(decodificar)
    } catch {
      return null
    }
    if (cabecera?.alg !== 'RS256' || !datos) return null
    const t = ahora() / 1000
    const vigente = datos.exp > t && datos.iat <= t + HOLGURA
    if (!vigente || datos.aud !== destinatario || !emisores.includes(datos.iss)) return null
    if (typeof datos.sub !== 'string' || !/^[\w-]{1,128}$/.test(datos.sub)) return null
    const clave = await buscarClave(cabecera.kid)
    if (!clave) return null
    const firma = Buffer.from(partes[2], 'base64url')
    const ok = verify('RSA-SHA256', Buffer.from(`${partes[0]}.${partes[1]}`), createPublicKey({ key: clave, format: 'jwk' }), firma)
    return ok ? datos : null
  }
}

export const aPersona = (datos) => datos && {
  uid: datos.sub,
  nombre: String(datos.name ?? '').slice(0, 120),
  correo: String(datos.email ?? '').slice(0, 200),
  proveedor: datos.firebase?.sign_in_provider ?? '',
}

/** Quien pide una pista con su cuenta. Con correo y contraseña cualquiera fabricaría cuentas: no se aceptan. */
export function verificadorDePersonas(proyecto, ahora) {
  const verificar = crearVerificador({ url: CLAVES_FIREBASE, emisores: [`https://securetoken.google.com/${proyecto}`], destinatario: proyecto }, ahora)
  return async (token) => {
    const datos = await verificar(token)
    return PROVEEDORES.includes(datos?.firebase?.sign_in_provider) ? aPersona(datos) : null
  }
}

/**
 * Quien administra. El panel usa un cliente de Google propio: un token tomado
 * del visor lleva otro destinatario y aquí no sirve.
 */
export function verificadorDelPanel({ cliente, correo }, ahora) {
  const verificar = crearVerificador({ url: CLAVES_GOOGLE, emisores: ['https://accounts.google.com', 'accounts.google.com'], destinatario: cliente }, ahora)
  return async (token) => {
    const datos = await verificar(token)
    return datos?.email_verified === true && datos.email?.toLowerCase() === correo.toLowerCase()
  }
}
