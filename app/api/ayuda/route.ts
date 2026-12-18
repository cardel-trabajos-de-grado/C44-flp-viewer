export const dynamic = 'force-dynamic'

// Sin AYUDA_URL el visor funciona igual y no ofrece pistas.
export function GET() {
  return Response.json({ url: process.env.AYUDA_URL || null })
}
