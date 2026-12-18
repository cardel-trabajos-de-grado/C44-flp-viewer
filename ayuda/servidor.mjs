import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { armarPeticion, cargarTemas, leerConsulta, revisarPista } from './pista.mjs'
import { crearLimites } from './limites.mjs'
import { leerCadena, preguntar as preguntarAlModelo } from './modelo.mjs'

const MAX_CUERPO = 80_000
const MENSAJES = {
  espera: 'Hay muchas consultas en este momento. Intenta de nuevo en un minuto.',
  dia: 'Se acabaron las pistas de hoy. La ayuda de la barra superior sigue disponible.',
  falla: 'No pude armar una pista para este error. Intenta de nuevo o abre la ayuda.',
}

async function leerCuerpo(req) {
  const partes = []
  let total = 0
  for await (const parte of req) {
    total += parte.length
    if (total > MAX_CUERPO) return null
    partes.push(parte)
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'))
  } catch {
    return null
  }
}

// Cloud Run agrega la dirección real al final; lo anterior lo puede escribir cualquiera.
const direccion = (req) => req.headers['x-forwarded-for']?.split(',').at(-1).trim() ?? req.socket.remoteAddress

export function crearServidor({ origen, temas, modelos, limites = crearLimites(), preguntar = preguntarAlModelo }) {
  async function buscarPista(consulta) {
    const peticion = armarPeticion(consulta, temas)
    for (const modelo of modelos) {
      const registro = { modelo: modelo.nombre }
      try {
        const { respuesta, ...uso } = await preguntar(modelo, peticion)
        const pista = revisarPista(respuesta, consulta, temas)
        console.log(JSON.stringify({ ...registro, ...uso, sirve: pista !== null }))
        if (pista) return pista
      } catch (e) {
        console.log(JSON.stringify({ ...registro, falla: e.message }))
      }
    }
    return null
  }

  return createServer(async (req, res) => {
    const responder = (codigo, cuerpo) => {
      res.writeHead(codigo, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': origen,
        'Access-Control-Allow-Headers': 'Content-Type',
        Vary: 'Origin',
      })
      res.end(cuerpo ? JSON.stringify(cuerpo) : undefined)
    }
    if (req.method === 'OPTIONS') return responder(204)
    if (req.method === 'GET' && req.url === '/') return responder(200, { estado: 'ok' })
    if (req.method !== 'POST' || req.url !== '/pista') return responder(404, { mensaje: 'No existe.' })
    if (req.headers.origin !== origen) return responder(403, { mensaje: 'Origen no permitido.' })

    const consulta = leerConsulta(await leerCuerpo(req))
    if (!consulta) return responder(400, { mensaje: 'La consulta no es válida o el código es muy largo.' })

    const motivo = limites.entrar(direccion(req))
    if (motivo) return responder(429, { mensaje: MENSAJES[motivo] })
    try {
      const pista = await buscarPista(consulta)
      return pista ? responder(200, pista) : responder(502, { mensaje: MENSAJES.falla })
    } finally {
      limites.salir()
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const temas = cargarTemas(process.env.AYUDA_TEMAS ?? 'app/content/help')
  const modelos = leerCadena(process.env.AYUDA_MODELOS)
  if (modelos.length === 0) throw new Error('Falta GEMINI_API_KEY o GROQ_API_KEY.')
  const total = Number(process.env.AYUDA_TOTAL_DIA) || 400
  crearServidor({ origen: process.env.AYUDA_ORIGEN ?? 'http://localhost:3000', temas, modelos, limites: crearLimites({ total }) })
    .listen(Number(process.env.PORT) || 8080, () => console.log(`Ayuda lista: ${temas.length} temas, ${modelos.map((m) => m.nombre).join(', ')}`))
}
