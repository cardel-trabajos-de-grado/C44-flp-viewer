// El nivel gratuito del modelo no se puede ofrecer en la Unión Europea, el
// Reino Unido ni Suiza, así que ahí el botón no aparece.
export function ayudaPermitida(zona: string): boolean {
  return !/^(Europe|Atlantic\/(Azores|Canary|Madeira|Faroe|Reykjavik)|Arctic)(\/|$)/.test(zona)
}
