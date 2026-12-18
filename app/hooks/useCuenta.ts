'use client'

import { useEffect, useRef, useState } from 'react'
import type { Cuenta, Perfil, Proveedor, ServicioAyuda } from '@/app/types/ayuda'
import { borrarCuenta, leerCuenta, registrarCuenta } from '@/app/services/ayuda'
import { abrirSesion, type Sesion } from '@/app/services/sesion'

/** Cuenta de quien usa el visor. Sin cuenta todo funciona como invitado. */
export function useCuenta(servicio: ServicioAyuda | null): Cuenta {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [disponible, setDisponible] = useState(false)
  const sesionRef = useRef<Sesion | null>(null)

  useEffect(() => {
    if (!servicio?.firebase) return
    const { firebase, url } = servicio
    let vigente = true
    const restaurar = async () => {
      const sesion = await abrirSesion(firebase)
      await sesion.lista()
      if (!vigente) return
      sesionRef.current = sesion
      setDisponible(true)
      const permiso = await sesion.permiso()
      if (!permiso) return
      const cuenta = await leerCuenta(url, permiso)
      if (!cuenta.registrado) await sesion.salir()
      else if (vigente) setPerfil(cuenta)
    }
    // Si el ingreso no carga, quedan las pistas de invitado.
    restaurar().catch(() => undefined)
    return () => { vigente = false }
  }, [servicio])

  const permiso = async () => (perfil ? (await sesionRef.current?.permiso()) ?? null : null)

  const salir = async () => {
    await sesionRef.current?.salir()
    setPerfil(null)
  }

  const entrar = async (proveedor: Proveedor) => {
    const sesion = sesionRef.current
    if (!sesion || !servicio) return
    await sesion.entrar(proveedor)
    try {
      setPerfil(await registrarCuenta(servicio.url, (await sesion.permiso()) ?? ''))
    } catch (e) {
      await sesion.salir()
      throw e
    }
  }

  const borrar = async () => {
    const p = await permiso()
    if (!p || !servicio) return
    await borrarCuenta(servicio.url, p)
    await salir()
  }

  return {
    disponible, perfil, entrar, salir, borrar, permiso,
    anotarQuedan: (quedan) => setPerfil((actual) => actual && { ...actual, quedan, pistas: actual.pistas + 1 }),
  }
}
