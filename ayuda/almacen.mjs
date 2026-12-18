// Dos almacenes con las mismas operaciones: Firestore por su API REST y uno en
// memoria. Una ruta es "coleccion/documento".

const aValor = (v) => {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return { integerValue: String(v) }
  return { stringValue: String(v) }
}
const deValor = (v) => ('integerValue' in v ? Number(v.integerValue) : v.stringValue ?? v.booleanValue ?? null)
const deDocumento = (d) => ({ id: d.name.split('/').at(-1), ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, deValor(v)])) })

const METADATOS = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token'

export function credencialDeCloudRun(ahora = Date.now) {
  let credencial = { token: '', vence: 0 }
  return async () => {
    if (ahora() >= credencial.vence) {
      const res = await fetch(METADATOS, { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(5000) })
      if (!res.ok) throw new Error(`credencial: ${res.status}`)
      const { access_token: token, expires_in: segundos } = await res.json()
      credencial = { token, vence: ahora() + (segundos - 120) * 1000 }
    }
    return credencial.token
  }
}

export function almacenFirestore({
  proyecto, credencial,
  firestore = 'https://firestore.googleapis.com', identidad = 'https://identitytoolkit.googleapis.com',
}) {
  const base = `projects/${proyecto}/databases/(default)/documents`

  async function pedir(url, opciones = {}) {
    const res = await fetch(url, {
      ...opciones,
      headers: { Authorization: `Bearer ${await credencial()}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': proyecto },
      signal: AbortSignal.timeout(8000),
    })
    if (res.status === 404 && !opciones.method) return null
    if (!res.ok) throw new Error(`almacén: ${res.status} ${(await res.text()).slice(0, 200)}`)
    return res.json()
  }
  const enviar = (accion, cuerpo) => pedir(`${firestore}/v1/${base}:${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) })

  async function consultar(coleccion, { donde = null, orden = '', limite = 100 }) {
    const filas = await enviar('runQuery', {
      structuredQuery: {
        from: [{ collectionId: coleccion }],
        ...(donde && { where: { fieldFilter: { field: { fieldPath: donde[0] }, op: 'EQUAL', value: aValor(donde[1]) } } }),
        ...(orden && { orderBy: [{ field: { fieldPath: orden }, direction: 'DESCENDING' }] }),
        limit: limite,
      },
    })
    return filas.filter((f) => f.document).map((f) => deDocumento(f.document))
  }

  return {
    consultar,
    async leer(ruta) {
      const d = await pedir(`${firestore}/v1/${base}/${ruta}`)
      return d && deDocumento(d)
    },
    // Fusiona datos y suma contadores en una sola operación. Devuelve los contadores nuevos.
    async guardar(ruta, datos = {}, sumas = {}) {
      const contadores = Object.keys(sumas)
      const { writeResults: [r] } = await enviar('commit', {
        writes: [{
          update: { name: `${base}/${ruta}`, fields: Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, aValor(v)])) },
          updateMask: { fieldPaths: Object.keys(datos) },
          ...(contadores.length && { updateTransforms: contadores.map((c) => ({ fieldPath: c, increment: aValor(sumas[c]) })) }),
        }],
      })
      return Object.fromEntries(contadores.map((c, i) => [c, deValor(r.transformResults[i])]))
    },
    async borrar(rutas) {
      for (let i = 0; i < rutas.length; i += 400) {
        await enviar('commit', { writes: rutas.slice(i, i + 400).map((r) => ({ delete: `${base}/${r}` })) })
      }
    },
    // Quita también la cuenta del servicio de inicio de sesión.
    async borrarIdentidad(uid) {
      await pedir(`${identidad}/v1/projects/${proyecto}/accounts:delete`, { method: 'POST', body: JSON.stringify({ localId: uid }) })
        .catch((e) => { if (!e.message.includes('USER_NOT_FOUND')) throw e })
    },
  }
}

export function almacenEnMemoria() {
  const datos = new Map()
  const conId = ([ruta, d]) => ({ id: ruta.split('/').at(-1), ...d })
  return {
    async consultar(coleccion, { donde = null, orden = '', limite = 100 }) {
      let filas = [...datos].filter(([r]) => r.startsWith(`${coleccion}/`)).map(conId)
      if (donde) filas = filas.filter((f) => f[donde[0]] === donde[1])
      if (orden) filas = filas.filter((f) => f[orden] !== undefined).toSorted((a, b) => (a[orden] < b[orden] ? 1 : -1))
      return filas.slice(0, limite)
    },
    async leer(ruta) {
      return datos.has(ruta) ? conId([ruta, datos.get(ruta)]) : null
    },
    async guardar(ruta, nuevos = {}, sumas = {}) {
      const d = { ...datos.get(ruta), ...nuevos }
      for (const [c, n] of Object.entries(sumas)) d[c] = (d[c] ?? 0) + n
      datos.set(ruta, d)
      return Object.fromEntries(Object.keys(sumas).map((c) => [c, d[c]]))
    },
    async borrar(rutas) {
      rutas.forEach((r) => datos.delete(r))
    },
    async borrarIdentidad() {},
  }
}
