import { dateLabel } from './metrics.js'

export function drawChart(canvas, scans, metric) {
  const context = canvas.getContext('2d')
  const update = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (width < 100 || height < 100) return
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.scale(ratio, ratio)
    const data = scans.map(scan => scan[metric] ?? null)
    const values = data.filter(Number.isFinite)
    if (!values.length) return
    const span = Math.max(...values) - Math.min(...values)
    const step = Math.max(.5, Math.ceil((span + .3) / 3 * 2) / 2)
    const min = Math.floor((Math.min(...values) - .15) / step) * step
    const max = Math.max(min + step * 3, Math.ceil((Math.max(...values) + .12) / step) * step)
    const left = 37, right = width - 17, top = 13, bottom = height - 31
    const x = i => data.length === 1 ? (left + right) / 2 : left + i * (right - left) / (data.length - 1)
    const y = value => bottom - (value - min) / (max - min) * (bottom - top)
    context.font = '11px "IBM Plex Mono", monospace'
    context.fillStyle = '#637574'
    for (let value = min; value <= max + .001; value += step) {
      context.strokeStyle = '#e4ebe7'
      context.beginPath()
      context.moveTo(left, y(value))
      context.lineTo(right, y(value))
      context.stroke()
      context.textAlign = 'right'
      context.textBaseline = 'middle'
      context.fillText(String(value), left - 9, y(value))
    }
    const stride = Math.max(1, Math.ceil(scans.length / Math.max(2, Math.floor(width / 79))))
    scans.forEach((scan, i) => {
      if (i !== 0 && i !== scans.length - 1 && (i % stride || i + stride > scans.length - 1)) return
      context.textAlign = i === 0 ? 'left' : i === scans.length - 1 ? 'right' : 'center'
      context.fillText(dateLabel(scan.date, { month: 'short', day: 'numeric' }), x(i), bottom + 20)
    })
    const gradient = context.createLinearGradient(0, top, 0, bottom)
    gradient.addColorStop(0, 'rgba(12,151,122,.22)')
    gradient.addColorStop(1, 'rgba(12,151,122,.015)')
    const segments = []
    let segment = []
    data.forEach((value, i) => {
      if (Number.isFinite(value)) segment.push([x(i), y(value)])
      else if (segment.length) { segments.push(segment); segment = [] }
    })
    if (segment.length) segments.push(segment)
    for (const points of segments) {
      context.beginPath()
      points.forEach(([px, py]) => context.lineTo(px, py))
      context.lineTo(points.at(-1)[0], bottom)
      context.lineTo(points[0][0], bottom)
      context.closePath()
      context.fillStyle = gradient
      context.fill()
      context.beginPath()
      points.forEach(([px, py]) => context.lineTo(px, py))
      context.strokeStyle = '#0b9277'
      context.lineWidth = 2
      context.lineJoin = 'round'
      context.stroke()
      points.forEach(([px, py]) => {
        context.beginPath()
        context.arc(px, py, 3.3, 0, Math.PI * 2)
        context.fillStyle = 'white'
        context.fill()
        context.stroke()
      })
    }
  }
  const observer = new ResizeObserver(update)
  observer.observe(canvas)
  update()
  return () => observer.disconnect()
}
