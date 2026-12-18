import { randomUUID } from 'node:crypto'

const LOTE = 1000
const fechaLocal = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' })

// Del error solo se guarda la clase: el texto puede traer código.
const CLASES = [
  [/parsing:/i, 'sintaxis'],
  [/scanning:|lexical/i, 'léxico'],
  [/no se encuentra la variable|unbound|undefined|not defined/i, 'variable'],
  [/read-syntax|expected a|unexpected|bad syntax/i, 'código Racket'],
  [/tiempo|timeout|memoria/i, 'tiempo o memoria'],
  [/contract|expected:|arity|not a procedure|procedimiento|procedure/i, 'tipos o aplicación'],
]
export const claseDeError = (error) => CLASES.find(([p]) => p.test(error))?.[1] ?? 'otro'

export function crearCuentas(almacen, { porInvitado = 3, invitados = 60, porPersona = 30, total = 400 } = {}, ahora = () => new Date()) {
  const hoy = () => fechaLocal.format(ahora())
  let limpio = ''

  // Los cupos de otros días se borran: ahí quedan identificadores de navegador.
  async function limpiarCupos(dia) {
    if (limpio === dia) return
    limpio = dia
    const viejos = (await almacen.consultar('cupos', { limite: LOTE })).filter((c) => !c.id.startsWith(dia))
    await almacen.borrar(viejos.map((c) => `cupos/${c.id}`))
  }

  // Suma primero y compara después, para que dos consultas simultáneas no pasen con el mismo cupo.
  async function tomar(cupos) {
    const tomados = []
    for (const { ruta, campo, tope, motivo } of cupos) {
      const { [campo]: n } = await almacen.guardar(ruta, {}, { [campo]: 1 })
      tomados.push({ ruta, campo })
      if (n > tope) {
        await soltar(tomados)
        return { motivo }
      }
      if (campo === 'n') tomados.quedan = tope - n
    }
    return { tomados, quedan: tomados.quedan }
  }
  async function soltar(tomados) {
    for (const { ruta, campo } of tomados) await almacen.guardar(ruta, {}, { [campo]: -1 })
  }

  const perfil = async (u) => ({
    registrado: true,
    nombre: u.nombre,
    correo: u.correo,
    desde: u.desde,
    pistas: u.pistas ?? 0,
    quedan: Math.max(0, porPersona - ((await almacen.leer(`cupos/${hoy()}_u_${u.id}`))?.n ?? 0)),
  })

  async function borrar(uid) {
    const u = await almacen.leer(`usuarios/${uid}`)
    for (;;) {
      const pistas = await almacen.consultar('pistas', { donde: ['uid', uid], limite: LOTE })
      if (pistas.length === 0) break
      await almacen.borrar(pistas.map((p) => `pistas/${p.id}`))
    }
    await almacen.borrar([`usuarios/${uid}`])
    // Un bloqueo sobrevive al borrado, sin nombre ni correo.
    if (u?.bloqueado) await almacen.guardar(`usuarios/${uid}`, { bloqueado: true })
    await almacen.borrarIdentidad(uid)
  }

  return {
    porInvitado,
    porPersona,
    soltar,
    borrar,
    async activa() {
      return (await almacen.leer('ajustes/pistas'))?.activa !== false
    },
    async activar(activa) {
      await almacen.guardar('ajustes/pistas', { activa })
    },

    /**
     * Devuelve { tomados, quedan } o { motivo }.
     * @param {{ persona?: any, navegador?: string }} quien
     */
    async reservar({ persona, navegador }) {
      const dia = hoy()
      await limpiarCupos(dia)
      const delDia = { ruta: `dias/${dia}`, campo: 'total', tope: total, motivo: 'dia' }
      if (!persona) {
        return tomar([
          { ruta: `cupos/${dia}_i_${navegador}`, campo: 'n', tope: porInvitado, motivo: 'invitado' },
          { ruta: `dias/${dia}`, campo: 'invitados', tope: invitados, motivo: 'invitados' },
          delDia,
        ])
      }
      const u = await almacen.leer(`usuarios/${persona.uid}`)
      if (u?.bloqueado) return { motivo: 'bloqueado' }
      if (!u) return { motivo: 'registro' }
      return tomar([{ ruta: `cupos/${dia}_u_${persona.uid}`, campo: 'n', tope: porPersona, motivo: 'persona' }, delDia])
    },

    async anotar(persona, { ejemplo, error, modelo }) {
      const id = randomUUID()
      await almacen.guardar(`pistas/${id}`, { uid: persona.uid, fecha: ahora().toISOString(), ejemplo, clase: claseDeError(error), modelo, paso: 1 })
      await almacen.guardar(`usuarios/${persona.uid}`, { ultimo: ahora().toISOString() }, { pistas: 1 })
      return id
    },
    async avanzar(persona, id, paso) {
      const p = await almacen.leer(`pistas/${id}`)
      if (p?.uid === persona.uid && paso > p.paso) await almacen.guardar(`pistas/${id}`, { paso })
    },

    async leer(persona) {
      const u = await almacen.leer(`usuarios/${persona.uid}`)
      return u && !u.bloqueado ? perfil(u) : { registrado: false }
    },
    async registrar(persona) {
      const u = await almacen.leer(`usuarios/${persona.uid}`)
      if (u?.bloqueado) return null
      const t = ahora().toISOString()
      const { uid, ...datos } = persona
      await almacen.guardar(`usuarios/${uid}`, { ...datos, ultimo: t, ...(!u && { desde: t, acepto: t, bloqueado: false }) })
      return perfil(await almacen.leer(`usuarios/${uid}`))
    },
    misPistas: (persona) => almacen.consultar('pistas', { donde: ['uid', persona.uid], limite: LOTE }),

    ultimasPistas: () => almacen.consultar('pistas', { orden: 'fecha', limite: LOTE }),
    async resumen() {
      const [usuarios, pistas, dia, ajustes] = await Promise.all([
        almacen.consultar('usuarios', { limite: LOTE }),
        almacen.consultar('pistas', { orden: 'fecha', limite: 500 }),
        almacen.leer(`dias/${hoy()}`),
        almacen.leer('ajustes/pistas'),
      ])
      return { usuarios, pistas, hoy: { total: dia?.total ?? 0, invitados: dia?.invitados ?? 0 }, topes: { total, invitados }, activa: ajustes?.activa !== false }
    },
    async bloquear(uid, bloqueado) {
      if (await almacen.leer(`usuarios/${uid}`)) await almacen.guardar(`usuarios/${uid}`, { bloqueado })
    },
  }
}
