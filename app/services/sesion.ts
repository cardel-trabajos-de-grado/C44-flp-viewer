import type { Auth } from 'firebase/auth'
import type { FirebaseConfig, Proveedor } from '@/app/types/ayuda'

const MENSAJES: Record<string, string> = {
  'auth/popup-closed-by-user': 'Cerraste la ventana antes de terminar.',
  'auth/cancelled-popup-request': 'Cerraste la ventana antes de terminar.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana de ingreso. Permítela e intenta de nuevo.',
  'auth/account-exists-with-different-credential': 'Ya entraste antes con ese correo por el otro servicio. Usa ese.',
  'auth/network-request-failed': 'No hay conexión con el servicio de ingreso.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
}

export const mensajeDeIngreso = (e: unknown) =>
  MENSAJES[(e as { code?: string }).code ?? ''] ?? ((e as { code?: string }).code ? 'No se pudo entrar. Intenta de nuevo.' : (e as Error).message)

/** Firebase se descarga solo cuando el servicio de pistas ofrece cuentas. */
export async function abrirSesion({ simulador, ...config }: FirebaseConfig) {
  const [{ initializeApp, getApps }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')])
  const existente = getApps()[0]
  const sesion: Auth = auth.getAuth(existente ?? initializeApp(config))
  sesion.languageCode = 'es'
  if (simulador && !existente) auth.connectAuthEmulator(sesion, simulador, { disableWarnings: true })
  return {
    lista: () => sesion.authStateReady(),
    entrar: async (proveedor: Proveedor) => {
      await auth.signInWithPopup(sesion, proveedor === 'google' ? new auth.GoogleAuthProvider() : new auth.GithubAuthProvider())
    },
    salir: () => auth.signOut(sesion),
    permiso: async () => (sesion.currentUser ? sesion.currentUser.getIdToken() : null),
  }
}

export type Sesion = Awaited<ReturnType<typeof abrirSesion>>
