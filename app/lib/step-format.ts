import type { LogLevel } from '@/app/types/console'
import type { TraceResult } from '@/app/types/racket'

export function classifyStepOutput(output: string | null): { message: string; level: LogLevel } {
  if (output === null || output === '"void"' || output === 'null') {
    return { message: 'void', level: 'info' }
  }
  if (output.startsWith('"✕ ') && output.endsWith('"')) {
    return { message: output.slice(3, -1), level: 'error' }
  }
  return { message: output, level: 'output' }
}

/** El error que se mostró al estudiante en una ejecución, o null si no hubo. */
export function findError(result: Pick<TraceResult, 'stderr' | 'steps'>): string | null {
  if (result.stderr) return result.stderr
  for (const step of result.steps) {
    const { message, level } = classifyStepOutput(step.output)
    if (level === 'error') return message
  }
  return null
}
