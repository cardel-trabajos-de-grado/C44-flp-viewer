import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AcercaModal from '../modals/AcercaModal'

describe('AcercaModal', () => {
  it('credits the authors of both works and the advisor', async () => {
    const onClose = vi.fn()
    render(<AcercaModal conAyuda conChat onClose={onClose} />)
    for (const n of ['Jota Emilio López Ramírez', 'Esmeralda Rivas Guzmán', 'Juan Camilo Henao Gallego', 'Carlos Andrés Delgado Saavedra']) {
      expect(screen.getByText(n)).toBeInTheDocument()
    }
    await userEvent.click(screen.getAllByRole('button', { name: 'Cerrar' })[1])
    expect(onClose).toHaveBeenCalled()
  })

  it('leaves out the chat when the service does not offer it', () => {
    render(<AcercaModal conAyuda={false} conChat={false} onClose={vi.fn()} />)
    expect(screen.queryByText('Juan Camilo Henao Gallego')).toBeNull()
    expect(screen.getByText('Director del trabajo:')).toBeInTheDocument()
  })
})
