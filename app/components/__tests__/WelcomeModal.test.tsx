import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import WelcomeModal from '../modals/WelcomeModal'
import type { Cuenta } from '@/app/types/ayuda'

describe('WelcomeModal', () => {
  it('renders the modal by default', () => {
    render(<WelcomeModal />)
    expect(screen.getByText('Bienvenido a FLP Assistant')).toBeInTheDocument()
  })

  it('renders the three how-to steps', () => {
    render(<WelcomeModal />)
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('closes when clicking the "¡Empezar!" button', async () => {
    render(<WelcomeModal />)
    await userEvent.click(screen.getByRole('button', { name: '¡Empezar!' }))
    expect(screen.queryByText('Bienvenido a FLP Assistant')).not.toBeInTheDocument()
  })

  it('closes when clicking the backdrop', async () => {
    render(<WelcomeModal />)
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar modal' }))
    expect(screen.queryByText('Bienvenido a FLP Assistant')).not.toBeInTheDocument()
  })

  it('shows the subtitle with university name', () => {
    render(<WelcomeModal />)
    expect(screen.getByText(/Universidad del Valle/)).toBeInTheDocument()
  })

  describe('with accounts', () => {
    const cuenta: Cuenta = { disponible: true, perfil: null, entrar: vi.fn(), salir: vi.fn(), borrar: vi.fn(), permiso: async () => null, anotarQuedan: vi.fn() }
    const boton = (name: string) => screen.getByRole('button', { name })
    const cerrado = () => expect(screen.queryByText('Bienvenido a FLP Assistant')).not.toBeInTheDocument()

    it('lets a guest in even before accounts load', async () => {
      render(<WelcomeModal cuenta={{ ...cuenta, disponible: false }} />)
      await userEvent.click(screen.getByRole('checkbox'))
      expect(boton('Entrar con Google')).toBeDisabled()
      expect(screen.getByRole('status')).toHaveTextContent('Cargando')
      await userEvent.click(boton('Entrar como invitado'))
      cerrado()
    })

    it('signs in after consent and closes', async () => {
      render(<WelcomeModal cuenta={cuenta} />)
      expect(boton('Entrar con GitHub')).toBeDisabled()
      await userEvent.click(screen.getByRole('checkbox'))
      await userEvent.click(boton('Entrar con GitHub'))
      expect(cuenta.entrar).toHaveBeenCalledWith('github')
      cerrado()
    })

    it('greets who is already signed in', async () => {
      render(<WelcomeModal cuenta={{ ...cuenta, perfil: { nombre: 'Ana', correo: '', desde: '', pistas: 0, quedan: 30 } }} />)
      expect(screen.getByText('Entraste como Ana.')).toBeInTheDocument()
      await userEvent.click(boton('¡Empezar!'))
      cerrado()
    })
  })
})
