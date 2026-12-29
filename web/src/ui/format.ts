export const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`

const oneDecimal = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const decimal = (value: number): string => (Number.isFinite(value) ? oneDecimal.format(value) : '–')

export const percent = (part: number, whole: number): string => (whole ? `${Math.round((part / whole) * 100)}%` : '–')
