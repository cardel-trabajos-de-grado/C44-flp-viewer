import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { armarPeticion, cargarTemas, leerConsulta, revisarPista } from './pista.mjs'
import { armarPregunta, cargarMaterial, leerPregunta, leerTurnos, revisarRespuesta } from './material.mjs'
import { crearLimites } from './limites.mjs'
import { CADENA, leerCadena, preguntar as preguntarAlModelo } from './modelo.mjs'
import { almacenEnMemoria, almacenFirestore, credencialDeCloudRun } from './almacen.mjs'
import { crearCuentas } from './cuentas.mjs'
import { armarAnalisis, MINIMO, resumir, revisarAnalisis } from './analisis.mjs'
import { verificadorDelPanel, verificadorDePersonas } from './identidad.mjs'

const MAX_CUERPO = 80_000
const MENSAJES = {
  espera: 'Hay muchas consultas en este momento. Intenta de nuevo en un minuto.',
  dia: 'Se acabaron las consultas a la IA de hoy. La ayuda de la barra superior sigue disponible.',
  falla: 'No pude armar una pista para este error. Intenta de nuevo o abre la ayuda.',
  sinRespuesta: 'No pude responder esta pregunta. Intenta de nuevo o abre la ayuda.',
  invitado: 'Ya usaste tus consultas de hoy como invitado. Con una cuenta tienes más.',
  invitados: 'Se acabaron por hoy las consultas para invitados. Con una cuenta puedes seguir.',
  persona: 'Ya usaste tus consultas de hoy. Mañana tienes más; la ayuda de la barra superior sigue disponible.',
  bloqueado: 'Tu cuenta no puede hacer consultas. Habla con tu docente.',
  registro: 'Falta terminar tu registro. Cierra la sesión y entra de nuevo.',
  apagada: 'La ayuda con IA está apagada en este momento.',
  sesion: 'Tu sesión venció. Entra de nuevo.',
}
const ESPERA_ANALISIS = 30_000
const EMPRESAS = { google: 'Google', groq: 'Groq' }
const empresaDe = (modelo) => EMPRESAS[modelo.nombre.split(':')[0]]
const empresas = (modelos) => [...new Set(modelos.map(empresaDe).filter(Boolean))]
const ES_ID = /^[\w-]{8,64}$/
const ES_EJEMPLO = /^[\w-]{1,60}$/

const carpeta = dirname(fileURLToPath(import.meta.url))
const PANEL = {
  '/panel': ['panel.html', 'text/html; charset=utf-8'],
  '/panel.js': ['panel.js', 'text/javascript; charset=utf-8'],
}
const SEGURIDAD_PANEL = {
  'Content-Security-Policy': [
    "default-src 'none'", 'img-src data:', "script-src 'self' https://accounts.google.com/gsi/client", "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "connect-src 'self' https://accounts.google.com/gsi/", 'frame-src https://accounts.google.com/gsi/', "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
  ].join('; '),
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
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
const permiso = (req) => /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]

export function crearServidor({
  origen, temas, modelos,
  material = null, // { buscar, modelos }: sin esto no hay preguntas sobre el curso
  limites = crearLimites(),
  preguntar = preguntarAlModelo,
  cuentas = crearCuentas(almacenEnMemoria()),
  acceso = null, // { firebase, verificarPersona }: sin esto solo hay invitados
  panel = null, // { cliente, verificar }: sin esto no hay panel
  analista = null, // modelo que lee los conteos del panel
}) {
  // Prueba los modelos en orden hasta que uno dé algo que sirva.
  async function consultar(tipo, cadena, peticion, revisar) {
    for (const modelo of cadena) {
      const registro = { tipo, modelo: modelo.nombre }
      try {
        const { respuesta, ...uso } = await preguntar(modelo, peticion)
        const hallada = revisar(respuesta)
        console.log(JSON.stringify({ ...registro, ...uso, sirve: hallada !== null }))
        if (hallada) return { ...hallada, modelo }
      } catch (e) {
        console.log(JSON.stringify({ ...registro, falla: e.message }))
      }
    }
    return null
  }

  const negar = (codigo, motivo) => [codigo, { motivo, mensaje: MENSAJES[motivo] }]

  // Pistas y preguntas gastan del mismo cupo. Si nadie responde, se devuelve.
  async function conCupo(persona, navegador, req, sinNada, buscar) {
    if (!(await cuentas.activa())) return negar(503, 'apagada')
    const motivo = limites.entrar(direccion(req))
    if (motivo) return negar(429, motivo)
    try {
      const cupo = await cuentas.reservar({ persona, navegador })
      if (cupo.motivo) return negar(['bloqueado', 'registro'].includes(cupo.motivo) ? 403 : 429, cupo.motivo)
      const hallada = await buscar()
      if (hallada) return [200, { ...hallada, quedan: cupo.quedan }]
      await cuentas.soltar(cupo.tomados)
      return negar(502, sinNada)
    } finally {
      limites.salir()
    }
  }
  const identificado = (cuerpo, persona) => persona || ES_ID.test(cuerpo?.invitado ?? '')

  async function darPista(cuerpo, persona, req) {
    const consulta = leerConsulta(cuerpo)
    if (!consulta || !identificado(cuerpo, persona)) return [400, { mensaje: 'La consulta no es válida o el código es muy largo.' }]
    return conCupo(persona, cuerpo.invitado, req, 'falla', async () => {
      const hallada = await consultar('pista', modelos, armarPeticion(consulta, temas), (r) => revisarPista(r, consulta, temas))
      if (!hallada) return null
      const { modelo, ...pista } = hallada
      const ejemplo = ES_EJEMPLO.test(cuerpo.ejemplo ?? '') ? cuerpo.ejemplo : null
      const id = persona ? await cuentas.anotar(persona, { ejemplo, error: consulta.error, modelo: modelo.nombre }) : null
      return { ...pista, id }
    })
  }

  // De las preguntas no se guarda nada: solo gastan cupo.
  async function responder(cuerpo, persona, req) {
    const pregunta = leerPregunta(cuerpo)
    if (!pregunta || !identificado(cuerpo, persona)) return [400, { mensaje: 'Escribe una pregunta de hasta 500 caracteres.' }]
    return conCupo(persona, cuerpo.invitado, req, 'sinRespuesta', async () => {
      const turnos = leerTurnos(cuerpo)
      const fragmentos = material.buscar(pregunta, turnos.at(-1)?.pregunta)
      const hallada = await consultar('pregunta', material.modelos, armarPregunta(pregunta, fragmentos, turnos), (r) => revisarRespuesta(r, fragmentos))
      return hallada && { ...hallada, modelo: undefined, empresa: empresaDe(hallada.modelo) ?? null }
    })
  }

  // Lo que usa el visor. Devuelve [código, cuerpo].
  async function atenderVisor(req) {
    const ruta = `${req.method} ${req.url}`
    if (ruta === 'GET /estado') {
      return [200, {
        activa: await cuentas.activa(),
        firebase: acceso?.firebase ?? null,
        porInvitado: cuentas.porInvitado,
        porPersona: cuentas.porPersona,
        empresas: empresas(modelos),
        material: material && { empresas: empresas(material.modelos) },
      }]
    }
    const consulta = ruta === 'POST /pista' || (ruta === 'POST /pregunta' && material)
    if (!consulta && !['POST /paso', 'GET /cuenta', 'POST /cuenta', 'DELETE /cuenta'].includes(ruta)) return [404, { mensaje: 'No existe.' }]
    if (req.headers.origin !== origen) return [403, { mensaje: 'Origen no permitido.' }]

    const token = permiso(req)
    const persona = token && acceso ? await acceso.verificarPersona(token) : null
    if ((token || !consulta) && !persona) return negar(401, 'sesion')
    if (ruta === 'GET /cuenta') return [200, await cuentas.leer(persona)]
    if (ruta === 'DELETE /cuenta') {
      await cuentas.borrar(persona.uid)
      return [200, {}]
    }
    const cuerpo = await leerCuerpo(req)
    if (ruta === 'POST /pista') return darPista(cuerpo, persona, req)
    if (ruta === 'POST /pregunta') return responder(cuerpo, persona, req)
    if (ruta === 'POST /paso') {
      if (!ES_ID.test(cuerpo?.id ?? '') || ![2, 3].includes(cuerpo.paso)) return [400, { mensaje: 'Paso no válido.' }]
      await cuentas.avanzar(persona, cuerpo.id, cuerpo.paso)
      return [200, {}]
    }
    if (cuerpo?.acepto !== true) return [400, { mensaje: 'Falta aceptar las condiciones.' }]
    const perfil = await cuentas.registrar(persona)
    return perfil ? [200, perfil] : negar(403, 'bloqueado')
  }

  async function analizar() {
    if (!analista) return [503, { mensaje: 'El análisis no está configurado.' }]
    const conteo = resumir(await cuentas.ultimasPistas())
    if (conteo.pistas < MINIMO) return [409, { mensaje: `Hacen falta al menos ${MINIMO} pistas con cuenta en los últimos ${conteo.dias} días. Van ${conteo.pistas}.` }]
    try {
      const { respuesta, ...uso } = await preguntar(analista, armarAnalisis(conteo), ESPERA_ANALISIS)
      const analisis = revisarAnalisis(respuesta, conteo)
      console.log(JSON.stringify({ analisis: analista.nombre, ...uso, sirve: analisis !== null }))
      if (analisis) return [200, { ...analisis, pistas: conteo.pistas, personas: conteo.personas, dias: conteo.dias }]
    } catch (e) {
      console.log(JSON.stringify({ analisis: analista.nombre, falla: e.message }))
    }
    return [502, { mensaje: 'No se pudo hacer el análisis. Intenta de nuevo.' }]
  }

  async function atenderPanel(req) {
    const ruta = `${req.method} ${req.url}`
    if (ruta === 'GET /panel/cliente') return [200, { cliente: panel.cliente }]
    if (!(await panel.verificar(permiso(req)))) return [403, { mensaje: 'Esta cuenta no administra el visor.' }]
    if (ruta === 'GET /panel/datos') return [200, { ...(await cuentas.resumen()), analisis: analista !== null }]
    if (req.method !== 'POST') return [404, { mensaje: 'No existe.' }]
    if (ruta === 'POST /panel/analizar') return analizar()
    const { uid, bloqueado, activa } = (await leerCuerpo(req)) ?? {}
    if (ruta === 'POST /panel/activar' && typeof activa === 'boolean') await cuentas.activar(activa)
    else if (ruta === 'POST /panel/bloquear' && ES_ID.test(uid ?? '') && typeof bloqueado === 'boolean') await cuentas.bloquear(uid, bloqueado)
    else if (ruta === 'POST /panel/borrar' && ES_ID.test(uid ?? '')) await cuentas.borrar(uid)
    else return [400, { mensaje: 'Petición no válida.' }]
    return [200, {}]
  }

  return createServer(async (req, res) => {
    const enviar = (codigo, cabeceras, cuerpo) => {
      res.writeHead(codigo, { 'Cache-Control': 'no-store', ...cabeceras })
      res.end(cuerpo)
    }
    const json = (cabeceras, [codigo, cuerpo]) => enviar(codigo, { 'Content-Type': 'application/json; charset=utf-8', ...cabeceras }, JSON.stringify(cuerpo))
    const delPanel = req.url === '/panel' || req.url.startsWith('/panel/') || req.url === '/panel.js'
    const cabeceras = delPanel ? SEGURIDAD_PANEL : {
      'Access-Control-Allow-Origin': origen,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE',
      'Access-Control-Max-Age': '3600',
      Vary: 'Origin',
    }
    try {
      if (delPanel) {
        if (!panel) return json(cabeceras, [404, { mensaje: 'No existe.' }])
        const archivo = PANEL[req.url]
        if (archivo) return enviar(200, { ...cabeceras, 'Content-Type': archivo[1] }, readFileSync(join(carpeta, archivo[0])))
        return json(cabeceras, await atenderPanel(req))
      }
      if (req.method === 'OPTIONS') return enviar(204, cabeceras)
      if (req.method === 'GET' && req.url === '/') return json(cabeceras, [200, { estado: 'ok' }])
      return json(cabeceras, await atenderVisor(req))
    } catch (e) {
      console.error(JSON.stringify({ severity: 'ERROR', message: e.message }))
      if (!res.headersSent) json(cabeceras, negar(500, 'falla'))
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = process.env
  const temas = cargarTemas(e.AYUDA_TEMAS ?? 'app/content/help')
  const modelos = leerCadena(e.AYUDA_MODELOS)
  if (modelos.length === 0) throw new Error('Falta GEMINI_API_KEY o GROQ_API_KEY.')
  const modelosChat = leerCadena(e.AYUDA_MODELOS_CHAT || CADENA)
  const total = Number(e.AYUDA_TOTAL_DIA) || 400
  const proyecto = e.AYUDA_PROYECTO
  const almacen = proyecto ? almacenFirestore({ proyecto, credencial: credencialDeCloudRun() }) : almacenEnMemoria()
  crearServidor({
    origen: e.AYUDA_ORIGEN ?? 'http://localhost:3000',
    temas,
    modelos,
    material: { buscar: cargarMaterial(e.AYUDA_MATERIAL ?? 'ayuda/material'), modelos: modelosChat },
    limites: crearLimites({ total }),
    cuentas: crearCuentas(almacen, { total }),
    acceso: proyecto && e.AYUDA_FIREBASE_CLAVE
      ? { firebase: { apiKey: e.AYUDA_FIREBASE_CLAVE, authDomain: `${proyecto}.firebaseapp.com`, projectId: proyecto }, verificarPersona: verificadorDePersonas(proyecto) }
      : null,
    analista: leerCadena(e.AYUDA_ANALISTA ?? 'groq:openai/gpt-oss-120b')[0] ?? null,
    panel: e.AYUDA_PANEL_CLIENTE && e.AYUDA_ADMIN
      ? { cliente: e.AYUDA_PANEL_CLIENTE, verificar: verificadorDelPanel({ cliente: e.AYUDA_PANEL_CLIENTE, correo: e.AYUDA_ADMIN }) }
      : null,
  }).listen(Number(e.PORT) || 8080, () => console.log(`Ayuda lista: ${temas.length} temas. Pistas: ${modelos.map((m) => m.nombre).join(', ')}. Preguntas: ${modelosChat.map((m) => m.nombre).join(', ')}`))
}
