import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

afterEach(() => vi.unstubAllEnvs())

describe('GET /api/ayuda', () => {
  it('returns the configured address', async () => {
    vi.stubEnv('AYUDA_URL', 'https://pistas.example')
    expect(await GET().json()).toEqual({ url: 'https://pistas.example' })
  })

  it('returns null when there is none', async () => {
    vi.stubEnv('AYUDA_URL', '')
    expect(await GET().json()).toEqual({ url: null })
  })
})
