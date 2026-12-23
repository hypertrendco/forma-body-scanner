export const measurements = [
  { key: 'waist', label: 'Waist', unit: 'cm', icon: 'ruler' },
  { key: 'chest', label: 'Chest', unit: 'cm', icon: 'scan-line' },
  { key: 'hips', label: 'Hips', unit: 'cm', icon: 'move-horizontal' },
  { key: 'weight', label: 'Weight', unit: 'kg', icon: 'weight' },
]

export const landmarks = { chest: 73, waist: 60, hips: 51 }

export const demo = [
  ['2026-02-16', 87.6, 101.2, 100.5, 76.9],
  ['2026-02-23', 87.9, 101.4, 100.1, 77.2],
  ['2026-03-02', 86.3, 101.8, 99.6, 76.1],
  ['2026-03-09', 86.6, 102.1, 99.4, 76.4],
  ['2026-03-16', 84.5, 102.4, 98.4, 75.7],
  ['2026-03-23', 82.4, 103.2, 97.6, 74.8],
].map(([date, waist, chest, hips, weight], index) => ({
  id: 'sample-' + index, date, waist, chest, hips, weight, height: 178, source: 'demo',
}))

export const number = (value, digits = 1) => Number.isFinite(value) ? value.toFixed(digits) : '—'
export const dateLabel = (date, options = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'))
export const signed = (value, digits = 1) => (value < 0 ? '−' : value > 0 ? '+' : '') + number(Math.abs(value), digits)
export const waistHeight = scan => scan?.waist && scan.height ? scan.waist / scan.height : null
export const bmi = scan => scan?.weight && scan.height ? scan.weight / (scan.height / 100) ** 2 : null
