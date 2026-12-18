// Modelos con nivel gratuito, en orden de uso. Cuando uno agota su cupo, tarda
// o está saturado, sigue el próximo. La clave de Google debe ser de un proyecto
// sin facturación y la de Groq de una cuenta gratuita: así no hay cobro posible.
export const CADENA = 'google:gemini-3.1-flash-lite,groq:openai/gpt-oss-120b,google:gemini-3.5-flash-lite'

const ESPERA_MS = 12_000

const minusculas = (esquema) => {
  const salida = { ...esquema, type: esquema.type.toLowerCase() }
  if (esquema.items) return { ...salida, items: minusculas(esquema.items) }
  if (!esquema.properties) return salida
  delete salida.propertyOrdering
  return {
    ...salida,
    additionalProperties: false,
    properties: Object.fromEntries(Object.entries(esquema.properties).map(([k, v]) => [k, minusculas(v)])),
  }
}

const PROVEEDORES = {
  google: {
    clave: 'GEMINI_API_KEY',
    armar: (modelo, peticion, clave) => ({
      url: `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
      cabeceras: { 'x-goog-api-key': clave },
      cuerpo: peticion,
    }),
    leer: (d) => ({
      texto: (d.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join(''),
      entrada: d.usageMetadata?.promptTokenCount ?? 0,
      salida: (d.usageMetadata?.candidatesTokenCount ?? 0) + (d.usageMetadata?.thoughtsTokenCount ?? 0),
    }),
  },
  groq: {
    clave: 'GROQ_API_KEY',
    armar: (modelo, peticion, clave) => ({
      url: 'https://api.groq.com/openai/v1/chat/completions',
      cabeceras: { Authorization: `Bearer ${clave}` },
      cuerpo: {
        model: modelo,
        temperature: peticion.generationConfig.temperature,
        max_completion_tokens: 3500,
        reasoning_effort: 'medium',
        messages: [
          { role: 'system', content: peticion.systemInstruction.parts[0].text },
          { role: 'user', content: peticion.contents[0].parts[0].text },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'respuesta', strict: true, schema: minusculas(peticion.generationConfig.responseSchema) },
        },
      },
    }),
    leer: (d) => ({
      texto: d.choices?.[0]?.message?.content ?? '',
      entrada: d.usage?.prompt_tokens ?? 0,
      salida: d.usage?.completion_tokens ?? 0,
    }),
  },
}

// Deja solo los modelos cuya clave está puesta.
/** @param {string} [texto] @param {Record<string, string | undefined>} [entorno] */
export function leerCadena(texto = CADENA, entorno = process.env) {
  return texto.split(',').map((par) => {
    const corte = par.indexOf(':')
    const nombre = par.slice(0, corte).trim()
    const proveedor = PROVEEDORES[nombre]
    if (!proveedor) throw new Error(`Proveedor desconocido: ${nombre}`)
    return { nombre: par.trim(), modelo: par.slice(corte + 1).trim(), proveedor, clave: entorno[proveedor.clave] }
  }).filter((m) => m.clave)
}

export async function preguntar({ modelo, proveedor, clave }, peticion, espera = Number(process.env.AYUDA_ESPERA_MS) || ESPERA_MS) {
  const { url, cabeceras, cuerpo } = proveedor.armar(modelo, peticion, clave)
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...cabeceras },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(espera),
  })
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).replaceAll(/\s+/g, ' ').slice(0, 200)}`)
  const { texto, entrada, salida } = proveedor.leer(await r.json())
  let respuesta = null
  try {
    respuesta = JSON.parse(texto)
  } catch {
    // Respuesta cortada o vacía: la revisión la descarta.
  }
  return { respuesta, entrada, salida }
}
