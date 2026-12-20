import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PistasPanel from '../console/PistasPanel'
import PreguntarPanel from '../console/PreguntarPanel'
import AyudaBarra from '../cuenta/AyudaBarra'
import { usePregunta } from '@/app/hooks/usePregunta'
import type { Cuenta, ServicioAyuda } from '@/app/types/ayuda'

const servicio: ServicioAyuda = { url: 'http://ayuda', activa: true, firebase: null, porInvitado: 3, porPersona: 30, empresas: ['Google'], material: { empresas: ['Google', 'Groq'] } }
const cuenta: Cuenta = { disponible: true, perfil: null, entrar: vi.fn(), salir: vi.fn(), borrar: vi.fn(), permiso: async () => null, anotarQuedan: vi.fn() }
const buena = {
  respuesta: 'Guarda el **ambiente**. [clic](https://malo.example) ![x](https://malo.example/x.png)',
  enMaterial: true, empresa: 'Groq', quedan: 2,
  fuentes: [{ id: 1, tipo: 'video', titulo: 'Clausuras', tema: 'T', url: 'https://video.example' }, { id: 2, tipo: 'codigo', titulo: 'ejemplo.rkt', tema: 'T', url: null }],
}
const responder = (...r: [unknown, boolean][]) => {
  const f = vi.fn()
  r.forEach(([cuerpo, ok]) => f.mockResolvedValueOnce({ ok, json: async () => cuerpo }))
  vi.stubGlobal('fetch', f)
}
const enviado = (n: number) => JSON.parse(vi.mocked(fetch).mock.calls[n][1]?.body as string)
const pulsar = (name: string) => userEvent.click(screen.getByRole('button', { name }))

function Prueba({ onEntrar = vi.fn() }) {
  const control = usePregunta(servicio, cuenta)
  return <PreguntarPanel servicio={servicio} control={control} cuenta={cuenta} onEntrar={onEntrar} />
}

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => 'navegador-1', setItem: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

describe('PreguntarPanel', () => {
  it('answers with the sources and without links written by the model', async () => {
    responder([buena, true])
    render(<Prueba />)
    expect(screen.getByText(/se envían a Google o a Groq/)).toBeInTheDocument()
    await pulsar('¿Qué guarda una clausura?')
    expect(await screen.findByText('ambiente')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Clausuras' })).toHaveAttribute('href', 'https://video.example')
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText('Respondió una IA de Groq.')).toBeInTheDocument()
    expect(screen.getByText(/Te quedan 2 consultas hoy/)).toBeInTheDocument()
  })

  it('sends the previous turn and starts over', async () => {
    responder([buena, true], [{ ...buena, enMaterial: false, fuentes: [], quedan: 1 }, true], [buena, true])
    render(<Prueba />)
    const caja = screen.getByRole('textbox', { name: 'Tu pregunta' })
    await userEvent.type(caja, 'uno{Enter}')
    await screen.findByText('ambiente')
    await userEvent.type(caja, 'dos{Enter}')
    expect(await screen.findByText('Esta respuesta no sale del material del curso.')).toBeInTheDocument()
    expect(enviado(0)).toEqual({ pregunta: 'uno', anteriores: [], invitado: 'navegador-1' })
    expect(enviado(1).anteriores).toEqual([{ pregunta: 'uno', respuesta: buena.respuesta }])
    await pulsar('Nuevo chat')
    expect(screen.queryByText('uno')).toBeNull()
    await userEvent.type(caja, 'tres{Enter}')
    expect(enviado(2).anteriores).toEqual([])
  })

  it('offers an account when the guest runs out', async () => {
    responder([{ mensaje: 'Ya usaste tus consultas', motivo: 'invitado' }, false])
    const onEntrar = vi.fn()
    render(<Prueba onEntrar={onEntrar} />)
    await pulsar('¿Qué guarda una clausura?')
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya usaste tus consultas')
    await pulsar('Entrar para pedir más')
    expect(onEntrar).toHaveBeenCalled()
  })

  it('sits next to the hints and only when the service offers it', async () => {
    const base = {
      cuenta, sections: [], falla: null, control: { estado: { fase: 'lista' as const }, pedir: vi.fn(), avanzar: vi.fn() },
      onOpenFile: vi.fn(), onOpenHelp: vi.fn(), onEntrar: vi.fn(), onProbar: vi.fn(), onClose: vi.fn(),
      onVista: vi.fn(), pregunta: { hechas: [], ocupado: false, preguntar: vi.fn(), limpiar: vi.fn() },
    }
    const { rerender } = render(<PistasPanel {...base} servicio={servicio} vista="pista" />)
    await pulsar('Preguntar')
    expect(base.onVista).toHaveBeenCalledWith('preguntar')
    rerender(<PistasPanel {...base} servicio={servicio} vista="preguntar" />)
    expect(screen.getByRole('textbox', { name: 'Tu pregunta' })).toBeInTheDocument()
    rerender(<PistasPanel {...base} servicio={{ ...servicio, material: null }} vista="preguntar" />)
    expect(screen.queryByRole('textbox')).toBeNull()
    const onPreguntar = vi.fn()
    rerender(<AyudaBarra hayError={false} abierto cuenta={cuenta} onPista={vi.fn()} onPreguntar={onPreguntar} onCuenta={vi.fn()} />)
    await pulsar('Preguntar')
    expect(onPreguntar).toHaveBeenCalled()
  })
})
