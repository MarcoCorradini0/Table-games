export const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`

const oneDecimal = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const decimal = (value: number): string => (Number.isFinite(value) ? oneDecimal.format(value) : '–')

export const percent = (part: number, whole: number): string => (whole ? `${Math.round((part / whole) * 100)}%` : '–')

/** 272 secondi = 4:32; oltre l'ora 1:04:32. */
export function clock(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  const two = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}
