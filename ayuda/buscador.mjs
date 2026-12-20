// Búsqueda en el material del curso. Es la de FLP Chat, versión web:
// https://github.com/cardel-trabajos-de-grado/C24-flp-chat-web (sitio/motor.js)
const DIM = 768
const SEMILLAS = 3

const VACIAS = new Set(("a al algo ante asi aun bien cada como con cual cuales cuando de del desde donde dos el ella en entre era es esa ese eso esta este esto estos explica explicame fue ha hace hacer hacia hay la las le les lo los mas me mi muy necesito no nos o para pero por porque puede puedo que quien quiero saber se ser si sin sirve sobre son su sus tambien te tengo tiene todo tu un una uno unos usa usar y ya yo the of to").split(" "))
const singular = (p) => (p.length > 5 && p.endsWith("es") && !p.endsWith("ses") ? p.slice(0, -2) : p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p)
// Une las formas de un mismo verbo: currificar, currificada y currificación.
const raiz = (p) => singular(p).replace(/(?<=.{4})(acion|ando|ad[ao]?|ar)$/, "").replace(/(?<=.{3})[aeo]$/, "")
export const palabras = (t) => (t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((p) => p.length > 1 && !VACIAS.has(p)).map(raiz)

const norma = (v) => Math.hypot(...v)
const normalizar = (v) => { const n = norma(v); return n > 0 ? v.map((x) => x / n) : v; }
const punto = (a, b) => { let s = 0; for (let i = 0; i < DIM; i++) s += a[i] * b[i]; return s; }
function promedio(vectores, pesos = vectores.map(() => 1)) {
  if (!vectores.length) return null
  const r = new Float64Array(DIM), total = pesos.reduce((s, p) => s + p, 0)
  vectores.forEach((v, k) => { for (let i = 0; i < DIM; i++) r[i] += v[i] * pesos[k] / total; })
  return r
}

export function crearMotor(fragmentos, bytes) {
  const vector = new Map()
  fragmentos.forEach((f, k) => vector.set(f.id, normalizar(Float64Array.from(bytes.subarray(k * DIM, (k + 1) * DIM)))))
  // Índice de palabras. El título y las palabras clave cuentan más que el texto.
  const indice = new Map(), largos = new Map()
  for (const f of fragmentos) {
    const lista = [...palabras(f.texto), ...Array(3).fill(palabras(`${f.titulo} ${f.claves.join(" ")}`)).flat()]
    largos.set(f.id, lista.length)
    for (const p of lista) {
      if (!indice.has(p)) indice.set(p, new Map())
      const m = indice.get(p)
      m.set(f.id, (m.get(f.id) ?? 0) + 1)
    }
  }
  const medio = [...largos.values()].reduce((a, b) => a + b, 0) / fragmentos.length
  const pasa = (f, { fuente, dificultad } = {}) => (!fuente || f.fuente === fuente) && (!dificultad || f.dificultad === dificultad)

  /** BM25: cuánto coinciden las palabras de la pregunta con cada fragmento. */
  function coincidencias(pregunta) {
    const r = new Map()
    for (const p of new Set(palabras(pregunta))) {
      const m = indice.get(p)
      if (!m) continue
      const peso = Math.log(1 + (fragmentos.length - m.size + 0.5) / (m.size + 0.5))
      for (const [id, n] of m) r.set(id, (r.get(id) ?? 0) + peso * n * 2.2 / (n + 1.2 * (0.25 + 0.75 * largos.get(id) / medio)))
    }
    return r
  }

  /**
   * Busca por palabras y luego por significado. El original calcula el vector de la pregunta con Gemini.
   * Aquí se aproxima con el promedio de los fragmentos que más coinciden, las semillas.
   */
  function buscar(pregunta, { cuantos = 5, ...filtro } = {}) {
    const puntos = coincidencias(pregunta)
    if (!puntos.size) return { semillas: [], resultados: [] }
    const semillas = [...puntos].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, SEMILLAS).map(([id]) => id)
    const v = normalizar(promedio(semillas.map((id) => vector.get(id)))), mayor = Math.max(...puntos.values())
    const resultados = fragmentos.filter((f) => pasa(f, filtro)).map((f) => ({ fragmento: f, coincide: puntos.has(f.id), puntaje: 0.6 * (puntos.get(f.id) ?? 0) / mayor + 0.4 * punto(v, vector.get(f.id)) }))
      .sort((a, b) => b.puntaje - a.puntaje).slice(0, cuantos)
    return { semillas, resultados }
  }

  return { buscar }
}
