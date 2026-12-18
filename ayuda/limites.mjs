const MINUTO = 60_000
const DIA = 24 * 60 * MINUTO

// Un salón entero puede salir por la misma dirección, por eso el límite por
// dirección es amplio y el que acota el gasto es el total del día.
export function crearLimites({ porMinuto = 20, porDia = 150, total = 400, aLaVez = 4 } = {}, ahora = Date.now) {
  const cuentas = new Map()
  let dia = { inicio: ahora(), usadas: 0 }
  let activas = 0

  function cuentaDe(quien) {
    const t = ahora()
    const c = cuentas.get(quien) ?? { minuto: t, enMinuto: 0, enDia: 0 }
    if (t - c.minuto >= MINUTO) Object.assign(c, { minuto: t, enMinuto: 0 })
    cuentas.set(quien, c)
    return c
  }

  return {
    // Reserva un turno. Devuelve null si se puede seguir o el motivo si no.
    entrar(quien) {
      if (ahora() - dia.inicio >= DIA) {
        dia = { inicio: ahora(), usadas: 0 }
        cuentas.clear()
      }
      if (dia.usadas >= total) return 'dia'
      const c = cuentaDe(quien)
      if (c.enDia >= porDia) return 'dia'
      if (c.enMinuto >= porMinuto || activas >= aLaVez) return 'espera'
      c.enMinuto++
      c.enDia++
      dia.usadas++
      activas++
      return null
    },
    salir() {
      activas--
    },
  }
}
