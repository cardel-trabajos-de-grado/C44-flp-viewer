// Servicio de pistas para desarrollo, contra los simuladores de Firebase.
// Acepta identidades sin firma y un panel sin contraseña: no va en la imagen.
// Uso: pnpm simuladores  y en otra terminal  GEMINI_API_KEY=... node ayuda/local.mjs
import { almacenFirestore } from './almacen.mjs'
import { crearCuentas } from './cuentas.mjs'
import { aPersona } from './identidad.mjs'
import { cargarMaterial } from './material.mjs'
import { CADENA, leerCadena } from './modelo.mjs'
import { cargarTemas } from './pista.mjs'
import { crearServidor } from './servidor.mjs'

const proyecto = 'demo-flp'
const identidad = 'http://127.0.0.1:9099'
const almacen = almacenFirestore({
  proyecto,
  credencial: async () => 'owner',
  firestore: 'http://127.0.0.1:8085',
  identidad: `${identidad}/identitytoolkit.googleapis.com`,
})

crearServidor({
  origen: process.env.AYUDA_ORIGEN ?? 'http://localhost:3000',
  temas: cargarTemas('app/content/help'),
  modelos: leerCadena(process.env.AYUDA_MODELOS),
  material: { buscar: cargarMaterial('ayuda/material'), modelos: leerCadena(process.env.AYUDA_MODELOS_CHAT || CADENA) },
  cuentas: crearCuentas(almacen),
  acceso: {
    firebase: { apiKey: 'local', authDomain: `${proyecto}.firebaseapp.com`, projectId: proyecto, simulador: identidad },
    verificarPersona: async (token) => aPersona(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))),
  },
  analista: leerCadena('groq:openai/gpt-oss-120b')[0] ?? null,
  panel: { cliente: 'local', verificar: async (token) => token === 'local' },
}).listen(8080, '127.0.0.1', () => console.log('Pistas y panel locales: http://localhost:8080/panel'))
