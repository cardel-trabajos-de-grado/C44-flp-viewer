import { createSign, generateKeyPairSync } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { almacenEnMemoria, almacenFirestore, credencialDeCloudRun } from '../almacen.mjs'
import { claseDeError, crearCuentas } from '../cuentas.mjs'
import { verificadorDelPanel, verificadorDePersonas } from '../identidad.mjs'
import { armarAnalisis, resumir, revisarAnalisis } from '../analisis.mjs'
import { cargarTemas } from '../pista.mjs'
import { crearServidor } from '../servidor.mjs'

const ORIGEN = 'https://visor.example'
const ana = { uid: 'uid-de-ana', nombre: 'Ana', correo: 'ana@example.com', proveedor: 'google.com' }
const consulta = { archivos: [{ nombre: 'main.rkt', contenido: '(define secreto 1)' }], expresion: '(f 1)', error: 'apply-env: No se encuentra la variable f', ejemplo: 'cierres' }
const buena = { origen: 'expresion', pregunta: '¿Qué es f?', concepto: 'No está.', lugar: 'Mira el ambiente.', archivo: null, linea: null, tema: null }

describe('cuentas', () => {
  let t: Date
  let almacen: ReturnType<typeof almacenEnMemoria>
  const crear = (topes = {}) => crearCuentas(almacen, topes, () => t)
  beforeEach(() => { t = new Date('2026-12-18T20:00:00Z'); almacen = almacenEnMemoria() })

  it('gives guests a few hints by browser and a total for all of them', async () => {
    const c = crear({ porInvitado: 2, invitados: 3 })
    expect(await c.reservar({ navegador: 'a' })).toMatchObject({ quedan: 1 })
    expect(await c.reservar({ navegador: 'a' })).toMatchObject({ quedan: 0 })
    expect(await c.reservar({ navegador: 'a' })).toEqual({ motivo: 'invitado' })
    expect(await c.reservar({ navegador: 'b' })).toMatchObject({ quedan: 1 })
    expect(await c.reservar({ navegador: 'c' })).toEqual({ motivo: 'invitados' })
    // Lo que se negó no gasta el total.
    expect((await c.resumen()).hoy).toEqual({ total: 3, invitados: 3 })
  })

  it('does not let simultaneous requests share the last hint', async () => {
    const c = crear({ porInvitado: 1 })
    const r = await Promise.all([1, 2, 3, 4].map(() => c.reservar({ navegador: 'a' })))
    expect(r.filter((x) => 'tomados' in x && x.tomados)).toHaveLength(1)
  })

  it('starts over at midnight in Colombia and forgets the browsers', async () => {
    const c = crear({ porInvitado: 1 })
    await c.reservar({ navegador: 'a' })
    t = new Date('2026-12-19T04:59:00Z')
    expect(await c.reservar({ navegador: 'a' })).toEqual({ motivo: 'invitado' })
    t = new Date('2026-12-19T05:01:00Z')
    expect(await c.reservar({ navegador: 'b' })).toMatchObject({ quedan: 0 })
    expect((await almacen.consultar('cupos', { limite: 10 })).map((x) => x.id)).toEqual(['2026-12-19_i_b'])
  })

  it('requires registration, counts by person and returns a failed hint', async () => {
    const c = crear({ porPersona: 1 })
    expect(await c.reservar({ persona: ana })).toEqual({ motivo: 'registro' })
    expect(await c.registrar(ana)).toMatchObject({ nombre: 'Ana', quedan: 1, pistas: 0 })
    const { tomados } = await c.reservar({ persona: ana })
    await c.soltar(tomados)
    expect(await c.reservar({ persona: ana })).toMatchObject({ quedan: 0 })
    expect(await c.reservar({ persona: ana })).toEqual({ motivo: 'persona' })
  })

  it('stops everyone at the daily total', async () => {
    const c = crear({ total: 1 })
    await c.registrar(ana)
    await c.reservar({ navegador: 'a' })
    expect(await c.reservar({ persona: ana })).toEqual({ motivo: 'dia' })
  })

  it('records the kind of error and the step, never the code', async () => {
    const c = crear()
    await c.registrar(ana)
    const id = await c.anotar(ana, { ejemplo: 'cierres', error: 'No se encuentra la variable secreta', modelo: 'm' })
    await c.avanzar(ana, id, 3)
    await c.avanzar(ana, id, 2)
    await c.avanzar({ ...ana, uid: 'otra' }, id, 3)
    const { pistas, usuarios } = await c.resumen()
    expect(pistas).toEqual([{ id, uid: ana.uid, fecha: t.toISOString(), ejemplo: 'cierres', clase: 'variable', modelo: 'm', paso: 3 }])
    expect(usuarios[0]).toMatchObject({ pistas: 1 })
  })

  it('erases a person, and keeps only the block if there was one', async () => {
    const c = crear()
    await c.registrar(ana)
    await c.anotar(ana, { ejemplo: null, error: 'x', modelo: 'm' })
    await c.borrar(ana.uid)
    expect(await c.resumen()).toMatchObject({ usuarios: [], pistas: [] })
    await c.registrar(ana)
    await c.bloquear(ana.uid, true)
    await c.borrar(ana.uid)
    expect((await c.resumen()).usuarios).toEqual([{ id: ana.uid, bloqueado: true }])
    expect(await c.registrar(ana)).toBeNull()
    expect(await c.reservar({ persona: ana })).toEqual({ motivo: 'bloqueado' })
  })

  it.each([
    ['parsing: at line 1', 'sintaxis'], ['scanning: x', 'léxico'], ['No se encuentra la variable w', 'variable'],
    ["read-syntax: expected a `)`", 'código Racket'], ['car: contract violation', 'tipos o aplicación'], ['raro', 'otro'],
  ])('classifies %s', (error, clase) => expect(claseDeError(error)).toBe(clase))
})

describe('identidad', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const ahora = () => 1_800_000_000_000
  const firmar = (datos: object, alg = 'RS256', clave = privateKey) => {
    const cuerpo = [{ alg, kid: 'k' }, datos].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')
    return `${cuerpo}.${createSign('RSA-SHA256').update(cuerpo).sign(clave, 'base64url')}`
  }
  const base = { sub: ana.uid, iat: 1_799_999_000, exp: 1_800_003_000 }
  const deFirebase = { ...base, iss: 'https://securetoken.google.com/p', aud: 'p', name: 'Ana', email: ana.correo, firebase: { sign_in_provider: 'google.com' } }
  const dePanel = { ...base, iss: 'https://accounts.google.com', aud: 'panel', email: 'Admin@example.com', email_verified: true }
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k' }] }), { headers: { 'cache-control': 'max-age=100' } }))))
  afterEach(() => vi.unstubAllGlobals())

  it('accepts a signed token and keeps the keys', async () => {
    const verificar = verificadorDePersonas('p', ahora)
    expect(await verificar(firmar(deFirebase))).toEqual(ana)
    await verificar(firmar(deFirebase))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('rejects tokens that are forged, expired, unsigned or for someone else', async () => {
    const verificar = verificadorDePersonas('p', ahora)
    const otra = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
    const malos = [
      firmar(deFirebase, 'RS256', otra), firmar(deFirebase, 'none'), firmar({ ...deFirebase, exp: 1_799_999_999 }), firmar({ ...deFirebase, iat: 1_800_001_000 }),
      firmar({ ...deFirebase, aud: 'otro' }), firmar({ ...deFirebase, iss: 'https://otro' }), firmar({ ...deFirebase, sub: '../x' }), firmar({ ...deFirebase, sub: '' }),
      firmar({ ...deFirebase, firebase: { sign_in_provider: 'password' } }), firmar({ ...deFirebase, firebase: undefined }),
      'a.b.c', 'nada', undefined,
    ]
    for (const malo of malos) expect(await verificar(malo)).toBeNull()
  })

  it('opens the panel only to the administrator and only with its own client', async () => {
    const verificar = verificadorDelPanel({ cliente: 'panel', correo: 'admin@example.com' }, ahora)
    expect(await verificar(firmar(dePanel))).toBe(true)
    // El ingreso del visor, aunque sea de la misma persona, no abre el panel.
    expect(await verificar(firmar({ ...deFirebase, email: 'admin@example.com', email_verified: true }))).toBe(false)
    expect(await verificar(firmar({ ...dePanel, aud: 'visor' }))).toBe(false)
    expect(await verificar(firmar({ ...dePanel, email: 'otro@example.com' }))).toBe(false)
    expect(await verificar(firmar({ ...dePanel, email_verified: false }))).toBe(false)
  })
})

describe('servidor con cuentas', () => {
  let cerrar = () => {}
  afterEach(() => cerrar())
  async function levantar(opciones = {}) {
    const s = crearServidor({
      origen: ORIGEN, temas: cargarTemas('app/content/help'), modelos: [{ nombre: 'google:uno' }],
      preguntar: async () => ({ respuesta: buena }),
      acceso: { firebase: { projectId: 'p' }, verificarPersona: async (x: string) => (x === 'ana' ? ana : null) },
      panel: { cliente: 'c', verificar: async (x: string) => x === 'admin' },
      ...opciones,
    } as never)
    await new Promise<void>((r) => { s.listen(0, '127.0.0.1', () => r()) })
    cerrar = () => s.close()
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
    return async (method: string, ruta: string, quien?: string, cuerpo?: unknown, origen = ORIGEN) => {
      const r = await fetch(url + ruta, { method, headers: { Origin: origen, ...(quien && { Authorization: `Bearer ${quien}` }) }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) })
      const texto = await r.text()
      return { codigo: r.status, cabeceras: r.headers, datos: texto.startsWith('{') ? JSON.parse(texto) : texto }
    }
  }

  it('walks through the life of an account', async () => {
    const ir = await levantar()
    expect((await ir('GET', '/estado')).datos).toEqual({ activa: true, material: null, firebase: { projectId: 'p' }, porInvitado: 3, porPersona: 30, empresas: ['Google'] })
    expect((await ir('GET', '/cuenta', 'ana')).datos).toEqual({ registrado: false })
    expect((await ir('POST', '/pista', 'ana', consulta)).datos.motivo).toBe('registro')
    expect((await ir('POST', '/cuenta', 'ana', {})).codigo).toBe(400)
    expect((await ir('POST', '/cuenta', 'ana', { acepto: true })).datos).toMatchObject({ nombre: 'Ana', quedan: 30 })
    const { datos: pista } = await ir('POST', '/pista', 'ana', consulta)
    expect(pista).toMatchObject({ quedan: 29, pregunta: buena.pregunta })
    expect((await ir('POST', '/paso', 'ana', { id: pista.id, paso: 3 })).codigo).toBe(200)
    expect((await ir('POST', '/paso', 'ana', { id: pista.id, paso: 9 })).codigo).toBe(400)
    const { datos } = await ir('GET', '/panel/datos', 'admin')
    expect(datos.pistas).toMatchObject([{ ejemplo: 'cierres', clase: 'variable', paso: 3 }])
    expect(JSON.stringify(datos)).not.toContain('secreto')
    expect((await ir('DELETE', '/cuenta', 'ana')).codigo).toBe(200)
    expect((await ir('GET', '/panel/datos', 'admin')).datos).toMatchObject({ usuarios: [], pistas: [] })
  })

  it('refuses bad sessions, other origins and requests without a browser', async () => {
    const ir = await levantar()
    expect((await ir('POST', '/pista', 'falso', consulta)).codigo).toBe(401)
    expect((await ir('GET', '/cuenta')).codigo).toBe(401)
    expect((await ir('GET', '/cuenta', 'ana', undefined, 'https://otro')).codigo).toBe(403)
    expect((await ir('POST', '/pista', undefined, consulta)).codigo).toBe(400)
    expect((await ir('PUT', '/cuenta', 'ana')).codigo).toBe(404)
  })

  it('keeps the panel closed to everyone else, the viewer included', async () => {
    const ir = await levantar()
    for (const quien of [undefined, 'ana']) {
      expect((await ir('GET', '/panel/datos', quien)).codigo).toBe(403)
      expect((await ir('POST', '/panel/activar', quien, { activa: false })).codigo).toBe(403)
    }
    const pagina = await ir('GET', '/panel')
    expect(pagina.datos).toContain('Panel de FLP Assistant')
    expect(pagina.cabeceras.get('access-control-allow-origin')).toBeNull()
    expect(pagina.cabeceras.get('content-security-policy')).toContain("frame-ancestors 'none'")
    cerrar()
    expect((await (await levantar({ panel: null }))('GET', '/panel')).codigo).toBe(404)
  })

  it('lets the administrator turn hints off, block and erase', async () => {
    const ir = await levantar()
    await ir('POST', '/cuenta', 'ana', { acepto: true })
    expect((await ir('POST', '/panel/activar', 'admin', { activa: false })).codigo).toBe(200)
    expect((await ir('GET', '/estado')).datos.activa).toBe(false)
    expect((await ir('POST', '/pista', 'ana', consulta)).datos.motivo).toBe('apagada')
    await ir('POST', '/panel/activar', 'admin', { activa: true })
    await ir('POST', '/panel/bloquear', 'admin', { uid: ana.uid, bloqueado: true })
    expect((await ir('POST', '/pista', 'ana', consulta)).codigo).toBe(403)
    expect((await ir('POST', '/cuenta', 'ana', { acepto: true })).codigo).toBe(403)
    expect((await ir('POST', '/panel/borrar', 'admin', { uid: ana.uid })).codigo).toBe(200)
    expect((await ir('POST', '/panel/borrar', 'admin', { uid: '../x' })).codigo).toBe(400)
  })

  it('analyses only for the administrator, with enough data and without names', async () => {
    const cuentas = crearCuentas(almacenEnMemoria())
    const preguntar = vi.fn(async () => ({ respuesta: { resumen: 'Todo es de una clase.', hallazgos: [{ observacion: 'Piden por variables.', datos: '10 pistas.' }], sugerencias: [] } }))
    const ir = await levantar({ cuentas, preguntar, analista: { nombre: 'groq:x' } })
    await cuentas.registrar(ana)
    expect((await ir('POST', '/panel/analizar', 'ana', {})).codigo).toBe(403)
    expect((await ir('POST', '/panel/analizar', 'admin', {})).codigo).toBe(409)
    for (let i = 0; i < 10; i++) await cuentas.anotar(ana, { ejemplo: 'cierres', error: consulta.error, modelo: 'm' })
    expect((await ir('POST', '/panel/analizar', 'admin', {})).datos).toMatchObject({ pistas: 10, personas: 1, hallazgos: [{ datos: '10 pistas.' }] })
    const enviado = JSON.stringify(preguntar.mock.calls)
    for (const dato of [ana.uid, ana.correo, '"Ana']) expect(enviado).not.toContain(dato)
    cerrar()
    expect((await (await levantar())('POST', '/panel/analizar', 'admin', {})).codigo).toBe(503)
  })

  it('does not charge a hint that could not be written, and hides internal errors', async () => {
    const ir = await levantar({ preguntar: async () => { throw new Error('503') } })
    await ir('POST', '/cuenta', 'ana', { acepto: true })
    expect((await ir('POST', '/pista', 'ana', consulta)).codigo).toBe(502)
    expect((await ir('GET', '/cuenta', 'ana')).datos.quedan).toBe(30)
    cerrar()
    const roto = await levantar({ cuentas: { activa: async () => { throw new Error('clave interna') } } })
    expect(JSON.stringify(await roto('GET', '/estado'))).not.toContain('clave interna')
  })
})

describe('firestore', () => {
  afterEach(() => vi.unstubAllGlobals())
  const almacen = almacenFirestore({ proyecto: 'p', credencial: async () => 'c' })
  const responder = (cuerpo: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(cuerpo), { status })))

  it('reads, adds in one write and reports failures', async () => {
    responder({ name: 'x/usuarios/a', fields: { n: { integerValue: '2' }, s: { stringValue: 'z' }, b: { booleanValue: false }, v: { nullValue: null } } })
    expect(await almacen.leer('usuarios/a')).toEqual({ id: 'a', n: 2, s: 'z', b: false, v: null })
    responder({ writeResults: [{ transformResults: [{ integerValue: '5' }] }] })
    expect(await almacen.guardar('cupos/a', { x: null }, { n: 1 })).toEqual({ n: 5 })
    responder({}, 404)
    expect(await almacen.leer('usuarios/a')).toBeNull()
    responder({ error: 'USER_NOT_FOUND' }, 400)
    await expect(almacen.borrarIdentidad('a')).resolves.toBeUndefined()
    await expect(almacen.borrar(['a/b'])).rejects.toThrow('400')
  })

  it('reuses the Cloud Run credential until it expires', async () => {
    let t = 0
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ access_token: 'c', expires_in: 3600 })))
    const credencial = credencialDeCloudRun(() => t)
    expect([await credencial(), await credencial()]).toEqual(['c', 'c'])
    expect(fetch).toHaveBeenCalledTimes(1)
    t = 3_500_000
    await credencial()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('analisis', () => {
  const ahora = new Date('2026-12-18T20:00:00Z')
  const fila = (uid: string, clase: string, paso = 1, fecha = '2026-12-18T15:00:00Z') => ({ id: 'x', uid, clase, paso, fecha, ejemplo: 'cierres' })
  const pistas = [...Array(4)].map(() => fila('uid-secreto', 'sintaxis', 3)).concat(fila('otra', 'variable'), fila('vieja', 'otro', 1, '2026-10-01T00:00:00Z'))
  const conteo = resumir(pistas, ahora)

  it('counts recent hints without saying who asked', () => {
    expect(conteo).toMatchObject({ pistas: 5, personas: 2, por_franja: [{ nombre: 'mañana', pistas: 5 }], personas_con_el_mismo_error_3_veces_o_mas: [{ nombre: 'sintaxis', personas: 1 }] })
    expect(conteo.por_error[0]).toEqual({ nombre: 'sintaxis', pistas: 4, personas: 1, llegaron_al_ultimo_paso: 4 })
    expect(JSON.stringify(armarAnalisis(conteo))).not.toContain('secreto')
  })

  it('drops what brings a number that is not in the counts', () => {
    const bueno = { observacion: 'Domina la sintaxis.', datos: '4 de 5 pistas.' }
    const r = revisarAnalisis({ resumen: 'El 80 % es sintaxis.', hallazgos: [bueno, { observacion: 'x', datos: '77 pistas' }], sugerencias: ['Repasar la gramática.', 'Dedicar 45 minutos.'] }, conteo)
    expect(r).toEqual({ resumen: '', hallazgos: [bueno], sugerencias: ['Repasar la gramática.'] })
    expect(revisarAnalisis(null, conteo)).toBeNull()
  })
})
