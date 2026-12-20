// El nombre y el correo los escribe cada persona: todo entra con textContent.
(() => {
  const $ = (id) => document.getElementById(id)
  let token = ''

  const crear = (tipo, props = {}, ...hijos) => {
    const e = Object.assign(document.createElement(tipo), props)
    e.append(...hijos)
    return e
  }
  const fecha = (t) => (t ? new Date(t).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '')
  const avisar = (texto) => { $('aviso').textContent = texto }

  async function pedir(ruta, cuerpo) {
    const res = await fetch(ruta, {
      method: cuerpo ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: cuerpo && JSON.stringify(cuerpo),
    })
    const datos = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(datos.mensaje ?? 'No se pudo completar.')
    return datos
  }

  const boton = (texto, accion, clase = '') => {
    const b = crear('button', { type: 'button', textContent: texto, className: clase })
    b.onclick = async () => {
      b.disabled = true
      try {
        await accion(b)
      } catch (e) {
        avisar(e.message)
      }
      b.disabled = false
    }
    return b
  }

  // Borrar pide un segundo clic en el mismo botón.
  const botonBorrar = (uid) => {
    let seguro = false
    return boton('Borrar', async (b) => {
      if (!seguro) {
        seguro = true
        b.textContent = 'Confirmar borrado'
        return
      }
      await pedir('/panel/borrar', { uid })
      await cargar('Cuenta y registros borrados.')
    }, 'peligro')
  }

  const tabla = (titulos, filas, vacia) => {
    if (filas.length === 0) return crear('p', { className: 'suave', textContent: vacia })
    const celda = (c) => crear('td', { className: typeof c === 'number' ? 'num' : '' }, c instanceof Node ? c : String(c ?? ''))
    return crear('div', { className: 'tabla' }, crear('table', {},
      crear('thead', {}, crear('tr', {}, ...titulos.map((t) => crear('th', { scope: 'col', textContent: t })))),
      crear('tbody', {}, ...filas.map((f) => crear('tr', {}, ...f.map(celda))))))
  }
  const cifra = (n, texto) => crear('div', { className: 'cifra' }, crear('b', { textContent: n }), crear('span', { className: 'suave', textContent: texto }))

  // Lo que cada persona repite. Se calcula aquí: el modelo no recibe quién es quién.
  const seTraba = (pistas, uid) => {
    const cuenta = new Map()
    for (const p of pistas) if (p.uid === uid) cuenta.set(p.clase, (cuenta.get(p.clase) ?? 0) + 1)
    const [clase, veces] = [...cuenta].toSorted((a, b) => b[1] - a[1])[0] ?? []
    return veces >= 3 ? `${clase} (${veces})` : ''
  }

  const verAnalisis = (a) => crear('div', { className: 'analisis' },
    crear('p', { textContent: a.resumen }),
    crear('ul', {}, ...a.hallazgos.map((h) => crear('li', {}, h.observacion, crear('span', { className: 'suave', textContent: ` ${h.datos}` })))),
    ...(a.sugerencias.length ? [crear('h3', { textContent: 'Para la próxima clase' }), crear('ul', {}, ...a.sugerencias.map((s) => crear('li', { textContent: s })))] : []),
    crear('p', { className: 'suave', textContent: `Lo escribió una IA a partir de ${a.pistas} pistas de ${a.personas} personas en ${a.dias} días, y puede equivocarse. Recibió solo totales, sin nombres ni correos. Quien no pidió pistas no aparece.` }))

  const analisis = () => {
    const salida = crear('div', { ariaLive: 'polite' })
    return crear('section', {}, crear('h2', { textContent: 'Qué está pasando' }),
      boton('Analizar con IA', async () => {
        avisar('')
        salida.replaceChildren(crear('p', { className: 'suave', textContent: 'Leyendo los totales…' }))
        try {
          salida.replaceChildren(verAnalisis(await pedir('/panel/analizar', {})))
        } catch (e) {
          salida.replaceChildren(crear('p', { className: 'suave', textContent: e.message }))
        }
      }), salida)
  }

  async function cargar(mensaje = '') {
    const d = await pedir('/panel/datos')
    const nombres = new Map(d.usuarios.map((u) => [u.id, u.nombre || u.correo]))
    const usuarios = d.usuarios.toSorted((a, b) => String(b.ultimo ?? '').localeCompare(String(a.ultimo ?? '')))
    $('entrar').replaceChildren()
    $('acciones').replaceChildren(
      boton(d.activa ? 'Apagar la ayuda con IA' : 'Encender la ayuda con IA', async () => {
        await pedir('/panel/activar', { activa: !d.activa })
        await cargar(d.activa ? 'Pistas apagadas.' : 'Pistas encendidas.')
      }), ' ', boton('Actualizar', () => cargar()))
    $('contenido').replaceChildren(
      crear('div', { className: 'cifras' },
        cifra(d.activa ? 'Encendida' : 'Apagada', 'ayuda con IA'),
        cifra(`${d.hoy.total} / ${d.topes.total}`, 'consultas hoy'),
        cifra(`${d.hoy.invitados} / ${d.topes.invitados}`, 'de invitados hoy'),
        cifra(d.usuarios.filter((u) => u.correo).length, 'cuentas')),
      ...(d.analisis ? [analisis()] : []),
      crear('h2', { textContent: 'Cuentas' }),
      tabla(['Nombre', 'Correo', 'Entra con', 'Desde', 'Última vez', 'Pistas', 'Se repite', ''], usuarios.map((u) => [
        u.nombre || '(cuenta borrada)', u.correo, (u.proveedor ?? '').replace('.com', ''), fecha(u.desde), fecha(u.ultimo), u.pistas ?? 0, seTraba(d.pistas, u.id),
        crear('span', {}, boton(u.bloqueado ? 'Desbloquear' : 'Bloquear', async () => {
          await pedir('/panel/bloquear', { uid: u.id, bloqueado: !u.bloqueado })
          await cargar(u.bloqueado ? 'Cuenta desbloqueada.' : 'Cuenta bloqueada.')
        }), ' ', u.correo ? botonBorrar(u.id) : ''),
      ]), 'Todavía no hay cuentas.'),
      crear('h2', { textContent: 'Últimas pistas con cuenta' }),
      tabla(['Fecha', 'Quién', 'Ejemplo', 'Error', 'Paso abierto'], d.pistas.map((p) => [fecha(p.fecha), nombres.get(p.uid) ?? '', p.ejemplo, p.clase, p.paso]), 'Todavía no hay pistas.'))
    avisar(mensaje)
  }

  async function iniciar() {
    const { cliente } = await pedir('/panel/cliente')
    const entrar = (credencial) => {
      token = credencial
      return cargar().catch((e) => avisar(e.message))
    }
    if (cliente === 'local') {
      $('entrar').append(boton('Entrar al panel local', () => entrar('local')))
      return
    }
    const guion = crear('script', { src: 'https://accounts.google.com/gsi/client', async: true })
    guion.onload = () => {
      google.accounts.id.initialize({ client_id: cliente, callback: (r) => entrar(r.credential) })
      google.accounts.id.renderButton($('entrar'), { theme: 'filled_black', text: 'signin_with' })
    }
    guion.onerror = () => avisar('No se pudo cargar el ingreso con Google.')
    document.head.append(guion)
  }
  iniciar().catch((e) => avisar(e.message))
})()
