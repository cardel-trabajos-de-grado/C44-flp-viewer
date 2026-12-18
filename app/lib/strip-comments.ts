// Tramos de código Racket en los que un `;` o un `#|` no abre un comentario,
// seguidos de los comentarios. El orden de las alternativas importa. `#;` anula
// el dato que sigue, que es código: se conserva.
const TOKENS = /"(?:\\[\s\S]|[^"\\])*"|#\\[\s\S]|#;|;[^\n]*|#\||[^"#;]+|[\s\S]/g

const soloSaltos = (texto: string) => texto.replaceAll(/[^\n]/g, '')

// Los comentarios `#| |#` se anidan, así que se busca el cierre contando.
function finDeBloque(codigo: string, inicio: number): number {
  let nivel = 0
  for (const m of codigo.slice(inicio).matchAll(/#\||\|#/g)) {
    nivel += m[0] === '#|' ? 1 : -1
    if (nivel === 0) return inicio + m.index + 2
  }
  return codigo.length
}

/** Quita los comentarios de un archivo Racket y conserva el número de líneas. */
export function stripRacketComments(codigo: string): string {
  let salida = ''
  TOKENS.lastIndex = 0
  for (let m = TOKENS.exec(codigo); m; m = TOKENS.exec(codigo)) {
    if (m[0] === '#|') {
      const fin = finDeBloque(codigo, m.index)
      salida += soloSaltos(codigo.slice(m.index, fin))
      TOKENS.lastIndex = fin
    } else if (!m[0].startsWith(';')) {
      salida += m[0]
    }
  }
  return salida
}

/** Quita los comentarios `%` de una expresión del lenguaje del curso. */
export function stripExpressionComments(expresion: string): string {
  return expresion.replaceAll(/"(?:\\.|[^"\\\n])*"|%[^\n]*/g, (m) => (m.startsWith('%') ? '' : m)).trim()
}
