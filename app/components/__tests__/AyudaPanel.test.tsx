import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AyudaPanel from '../console/AyudaPanel'
import AyudaBarra from '../cuenta/AyudaBarra'
import CuentaModal from '../cuenta/CuentaModal'
import IngresoModal from '../cuenta/IngresoModal'
import PedirPista from '../console/PedirPista'
import PistasPanel from '../console/PistasPanel'
import { usePanelPistas } from '@/app/hooks/usePanelPistas'
import { useServicioAyuda } from '@/app/hooks/useServicioAyuda'
import { useCuenta } from '@/app/hooks/useCuenta'
import { usePista } from '@/app/hooks/usePista'
import type { Cuenta, Falla, Perfil, ServicioAyuda } from '@/app/types/ayuda'

const sesion = vi.hoisted(() => ({ lista: vi.fn(), entrar: vi.fn(), salir: vi.fn(), permiso: vi.fn() }))
vi.mock('@/app/services/sesion', async (original) => ({ ...(await original<object>()), abrirSesion: vi.fn(async () => sesion) }))

const falla: Falla = { id: '1', files: [{ name: 'main.rkt', content: '; Ana 123\n(f x)' }], expression: 'w % Ana', error: 'No se encuentra w' }
const pista = { pregunta: '¿Qué liga `w`?', concepto: 'El ambiente no la tiene.', lugar: 'Mira el let.', archivo: 'main.rkt', linea: 2, tema: 'ambientes', id: null as string | null, quedan: 1 }
const sections = [{ id: 'ambientes', icon: 'A', title: 'Ambientes', order: 1, md: '' }]
const servicio: ServicioAyuda = { url: 'http://pistas', activa: true, firebase: { apiKey: 'k', authDomain: 'd', projectId: 'p' }, porInvitado: 3, porPersona: 30, empresas: ['Google'] }
const perfil: Perfil = { nombre: 'Ana Ruiz', correo: 'ana@example.com', desde: '2026-12-18T12:00:00Z', pistas: 4, quedan: 12 }
const invitado: Cuenta = { disponible: true, perfil: null, entrar: vi.fn(), salir: vi.fn(), borrar: vi.fn(), permiso: async () => null, anotarQuedan: vi.fn() }

const responder = (cuerpo: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, json: async () => cuerpo }))
const peticion = (n = 0) => {
  const [url, init] = vi.mocked(fetch).mock.calls[n]
  return { url, init, cuerpo: init?.body ? JSON.parse(init.body as string) : undefined }
}

function montar(cuenta = invitado) {
  const props = { onOpenFile: vi.fn(), onOpenHelp: vi.fn(), onEntrar: vi.fn() }
  const Prueba = () => {
    const control = usePista(servicio, cuenta, falla, 'cierres')
    return <AyudaPanel servicio={servicio} control={control} cuenta={cuenta} sections={sections} {...props} />
  }
  render(<Prueba />)
  return props
}
const pulsar = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  const guardado = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v) })
  Object.values(sesion).forEach((f) => f.mockReset())
})
afterEach(() => vi.unstubAllGlobals())

describe('AyudaPanel', () => {
  it('sends nothing until asked, and then sends the code without comments', async () => {
    responder(pista)
    montar()
    expect(fetch).not.toHaveBeenCalled()
    expect(screen.getByText(/Se envían a Google tu código/)).toBeInTheDocument()
    await pulsar('Ayúdame a entender')
    const { url, init, cuerpo } = peticion()
    expect(url).toBe('http://pistas/pista')
    expect(init?.body).not.toContain('Ana')
    expect(init?.headers).not.toHaveProperty('Authorization')
    expect(cuerpo).toMatchObject({ expresion: 'w', error: 'No se encuentra w', invitado: localStorage.getItem('flp-invitado') })
  })

  it('reveals one hint at a time and opens the file and the help page', async () => {
    responder(pista)
    const props = montar()
    await pulsar('Ayúdame a entender')
    expect(await screen.findByText('¿Qué liga w?')).toBeInTheDocument()
    expect(screen.getByText('Te queda 1 consulta hoy.')).toBeInTheDocument()
    expect(screen.queryByText(pista.concepto)).not.toBeInTheDocument()
    await pulsar('Explícame el error')
    expect(screen.getByText(pista.concepto)).toBeInTheDocument()
    expect(screen.queryByText(pista.lugar)).not.toBeInTheDocument()
    await pulsar('Muéstrame dónde mirar')
    await pulsar('Abrir main.rkt, línea 2')
    await pulsar('Leer: Ambientes')
    expect(props.onOpenFile).toHaveBeenCalledWith('main.rkt')
    expect(props.onOpenHelp).toHaveBeenCalledWith('ambientes')
    // Los pasos de un invitado no se registran.
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('uses the account and records the step', async () => {
    responder({ ...pista, id: 'pista-01', quedan: 11 })
    const cuenta = { ...invitado, perfil, permiso: async () => 'token', anotarQuedan: vi.fn() }
    montar(cuenta)
    expect(screen.getByText('Te quedan 12 consultas hoy.')).toBeInTheDocument()
    await pulsar('Ayúdame a entender')
    expect(peticion().init?.headers).toMatchObject({ Authorization: 'Bearer token' })
    expect(peticion().cuerpo).toMatchObject({ ejemplo: 'cierres' })
    expect(peticion().cuerpo).not.toHaveProperty('invitado')
    expect(cuenta.anotarQuedan).toHaveBeenCalledWith(11)
    await pulsar('Explícame el error')
    await waitFor(() => expect(peticion(1).cuerpo).toEqual({ id: 'pista-01', paso: 2 }))
  })

  it('invites a guest without hints to sign in', async () => {
    responder({ mensaje: 'Ya usaste tus pistas.', motivo: 'invitado' }, false)
    const props = montar()
    await pulsar('Ayúdame a entender')
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya usaste tus pistas.')
    expect(screen.queryByRole('button', { name: 'Intentar de nuevo' })).not.toBeInTheDocument()
    await pulsar('Entrar para pedir más')
    expect(props.onEntrar).toHaveBeenCalled()
  })

  it('closes a session that the service no longer accepts and lets the student retry', async () => {
    responder({ mensaje: 'Tu sesión venció.', motivo: 'sesion' }, false)
    const cuenta = { ...invitado, perfil, permiso: async () => 'viejo', salir: vi.fn() }
    montar(cuenta)
    await pulsar('Ayúdame a entender')
    expect(await screen.findByRole('alert')).toHaveTextContent('venció')
    expect(cuenta.salir).toHaveBeenCalled()
    responder(pista)
    await pulsar('Intentar de nuevo')
    expect(await screen.findByRole('region', { name: 'Pista' })).toBeInTheDocument()
  })

  it('explains a connection failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')))
    montar()
    await pulsar('Ayúdame a entender')
    expect(await screen.findByRole('alert')).toHaveTextContent('No pude conectar')
  })

  it('forgets the hint when there is another error', async () => {
    responder(pista)
    const { result, rerender } = renderHook(({ f }) => usePista(servicio, invitado, f), { initialProps: { f: falla } })
    await act(() => result.current.pedir())
    expect(result.current.estado.fase).toBe('pista')
    rerender({ f: { ...falla, id: '2' } })
    expect(result.current.estado.fase).toBe('lista')
  })
})

describe('useServicioAyuda', () => {
  const servidor = (estado: object) => vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (url === '/api/ayuda' ? { url: 'http://pistas' } : estado) })))

  it('reads the address from the viewer and the offer from the service', async () => {
    servidor({ ...servicio, url: undefined })
    const { result } = renderHook(() => useServicioAyuda())
    await waitFor(() => expect(result.current).toEqual(servicio))
  })

  it('stays null when hints are off, not configured or unreachable', async () => {
    for (const preparar of [() => servidor({ ...servicio, activa: false }), () => responder({ url: null }), () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')))]) {
      preparar()
      const { result, unmount } = renderHook(() => useServicioAyuda())
      await waitFor(() => expect(fetch).toHaveBeenCalled())
      await act(async () => {})
      expect(result.current).toBeNull()
      unmount()
    }
  })
})

describe('useCuenta', () => {
  it('signs in, updates the count, erases and signs out', async () => {
    responder(perfil)
    const { result } = renderHook(() => useCuenta(servicio))
    await waitFor(() => expect(result.current.disponible).toBe(true))
    expect(await result.current.permiso()).toBeNull()
    sesion.permiso.mockResolvedValue('token')
    await act(() => result.current.entrar('github'))
    expect(sesion.entrar).toHaveBeenCalledWith('github')
    expect(peticion().cuerpo).toEqual({ acepto: true })
    expect(await result.current.permiso()).toBe('token')
    act(() => result.current.anotarQuedan(5))
    expect(result.current.perfil?.quedan).toBe(5)
    await act(() => result.current.borrar())
    expect(peticion(1).init?.method).toBe('DELETE')
    expect(sesion.salir).toHaveBeenCalled()
    expect(result.current.perfil).toBeNull()
  })

  it('restores a registered session and closes one without registration', async () => {
    sesion.permiso.mockResolvedValue('token')
    responder({ ...perfil, registrado: true })
    const primera = renderHook(() => useCuenta(servicio))
    await waitFor(() => expect(primera.result.current.perfil?.nombre).toBe('Ana Ruiz'))
    responder({ registrado: false })
    renderHook(() => useCuenta(servicio))
    await waitFor(() => expect(sesion.salir).toHaveBeenCalled())
  })

  it('signs out when the service rejects the registration', async () => {
    const { result } = renderHook(() => useCuenta(servicio))
    await waitFor(() => expect(result.current.disponible).toBe(true))
    sesion.permiso.mockResolvedValue('token')
    responder({ mensaje: 'Tu cuenta no puede pedir pistas.' }, false)
    await act(async () => { await expect(result.current.entrar('google')).rejects.toThrow('no puede') })
    expect(sesion.salir).toHaveBeenCalled()
  })
})

describe('account windows', () => {
  it('asks for consent before signing in and explains a failure', async () => {
    const entrar = vi.fn().mockRejectedValueOnce({ code: 'auth/popup-blocked' }).mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(<IngresoModal servicio={servicio} cuenta={{ ...invitado, entrar }} onClose={onClose} />)
    expect(screen.getByRole('button', { name: 'Entrar con Google' })).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox'))
    await pulsar('Entrar con Google')
    expect(await screen.findByRole('alert')).toHaveTextContent('bloqueó la ventana')
    await pulsar('Entrar con GitHub')
    expect(entrar).toHaveBeenLastCalledWith('github')
    expect(onClose).toHaveBeenCalled()
  })

  it('erases the account only after a second click', async () => {
    const props = { salir: vi.fn(), borrar: vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(undefined), onClose: vi.fn() }
    render(<CuentaModal perfil={perfil} {...props} />)
    await pulsar('Borrar mi cuenta')
    expect(props.borrar).not.toHaveBeenCalled()
    await pulsar(/^Confirmar/)
    expect(await screen.findByRole('alert')).toHaveTextContent('sin red')
    await pulsar(/^Confirmar/)
    expect(props.onClose).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(props.onClose).toHaveBeenCalledTimes(2)
  })

  it('offers an error to try and shows the account in the bar', async () => {
    const panel = {
      servicio, cuenta: invitado, sections, control: { estado: { fase: 'lista' as const }, pedir: vi.fn(), avanzar: vi.fn() },
      onOpenFile: vi.fn(), onOpenHelp: vi.fn(), onEntrar: vi.fn(), onProbar: vi.fn(), onClose: vi.fn(),
      vista: 'pista' as const, onVista: vi.fn(), pregunta: { hechas: [], ocupado: false, preguntar: vi.fn(), limpiar: vi.fn() },
    }
    const vista = render(<PistasPanel {...panel} falla={null} />)
    await pulsar('Probar con un error')
    expect(panel.onProbar).toHaveBeenCalled()
    vista.rerender(<PistasPanel {...panel} falla={falla} />)
    expect(screen.getByText('No se encuentra w')).toBeInTheDocument()
    await pulsar('Ayúdame a entender')
    expect(panel.control.pedir).toHaveBeenCalled()
    await pulsar('Cerrar la ayuda')
    expect(panel.onClose).toHaveBeenCalled()
    vista.unmount()
    const props = { abierto: true, hayError: true, onPista: vi.fn(), onCuenta: vi.fn() }
    const { rerender } = render(<AyudaBarra {...props} cuenta={invitado} />)
    await pulsar('Pista')
    await pulsar('Entrar')
    rerender(<AyudaBarra {...props} hayError={false} cuenta={{ ...invitado, perfil }} />)
    await pulsar('Ana')
    expect(props.onPista).toHaveBeenCalledTimes(1)
    expect(props.onCuenta).toHaveBeenCalledTimes(2)
  })

  it('asks from the console and says what is sent', async () => {
    const onPedir = vi.fn()
    render(<PedirPista empresas={['Google']} onPedir={onPedir} />)
    expect(screen.getByText(/Envía a Google tu código sin comentarios/)).toBeInTheDocument()
    await pulsar('Ayúdame a entender')
    expect(onPedir).toHaveBeenCalled()
  })

  it('remembers whether the panel is open', () => {
    const ancho = window.innerWidth
    window.innerWidth = 1400
    const primera = renderHook(() => usePanelPistas())
    expect(primera.result.current[0]).toBe(true)
    act(() => primera.result.current[1](false))
    expect(renderHook(() => usePanelPistas()).result.current[0]).toBe(false)
    localStorage.setItem('flp-panel-pistas', 'abierto')
    window.innerWidth = 600
    expect(renderHook(() => usePanelPistas()).result.current[0]).toBe(false)
    window.innerWidth = ancho
  })
})
