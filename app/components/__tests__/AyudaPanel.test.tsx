import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AyudaPanel from '../console/AyudaPanel'
import { useAyudaUrl } from '@/app/hooks/useAyudaUrl'

const falla = { id: '1', files: [{ name: 'main.rkt', content: '; Ana 123\n(f x)' }], expression: 'w % Ana', error: 'No se encuentra w' }
const pista = { pregunta: '¿Qué liga `w`?', concepto: 'El ambiente no la tiene.', lugar: 'Mira el let.', archivo: 'main.rkt', linea: 2, tema: 'ambientes' }
const sections = [{ id: 'ambientes', icon: 'A', title: 'Ambientes', order: 1, md: '' }]

const responder = (cuerpo: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, json: async () => cuerpo }))

function montar() {
  const props = { onOpenFile: vi.fn(), onOpenHelp: vi.fn() }
  render(<AyudaPanel url="http://pistas" falla={falla} sections={sections} {...props} />)
  return props
}

afterEach(() => vi.unstubAllGlobals())

describe('AyudaPanel', () => {
  it('sends nothing until asked, and then sends the code without comments', async () => {
    responder(pista)
    montar()
    expect(fetch).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Ayúdame a entender' }))
    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('http://pistas/pista')
    expect(init?.body).not.toContain('Ana')
    expect(JSON.parse(init?.body as string)).toMatchObject({ expresion: 'w', error: 'No se encuentra w' })
  })

  it('reveals one hint at a time and opens the file and the help page', async () => {
    responder(pista)
    const props = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Ayúdame a entender' }))
    expect(await screen.findByText('¿Qué liga w?')).toBeInTheDocument()
    expect(screen.queryByText(pista.concepto)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Explícame el error' }))
    expect(screen.getByText(pista.concepto)).toBeInTheDocument()
    expect(screen.queryByText(pista.lugar)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Muéstrame dónde mirar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Abrir main.rkt, línea 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Leer: Ambientes' }))
    expect(props.onOpenFile).toHaveBeenCalledWith('main.rkt')
    expect(props.onOpenHelp).toHaveBeenCalledWith('ambientes')
  })

  it('shows the message of the service and lets the student retry', async () => {
    responder({ mensaje: 'Se acabaron las pistas de hoy.' }, false)
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Ayúdame a entender' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Se acabaron las pistas de hoy.')
    responder(pista)
    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
    expect(await screen.findByRole('region', { name: 'Pista' })).toBeInTheDocument()
  })

  it('explains a connection failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')))
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Ayúdame a entender' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pude conectar')
  })
})

describe('useAyudaUrl', () => {
  it('reads the address from the server', async () => {
    responder({ url: 'http://pistas' })
    const { result } = renderHook(() => useAyudaUrl())
    await waitFor(() => expect(result.current).toBe('http://pistas'))
  })

  it('stays null when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')))
    const { result } = renderHook(() => useAyudaUrl())
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(result.current).toBeNull()
  })
})
