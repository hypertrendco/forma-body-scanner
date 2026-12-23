const rows = { first: .375, last: .825, steps: 90, segments: 64 }

export function silhouette(pixels, width, height) {
  // Estimate the background from all four borders. Use a plain, contrasting backdrop.
  const samples = []
  const rgb = index => Array.from(pixels.subarray(index * 4, index * 4 + 3))
  for (let x = 0; x < width; x += 3) {
    samples.push(rgb(x), rgb((height - 1) * width + x))
  }
  for (let y = 0; y < height; y += 3) {
    samples.push(rgb(y * width), rgb(y * width + width - 1))
  }
  const background = [0, 1, 2].map(channel =>
    samples.map(color => color[channel]).sort((a, b) => a - b)[Math.floor(samples.length / 2)])
  const difference = ([r, g, b]) => Math.hypot(r - background[0], g - background[1], b - background[2])
  const noise = samples.map(difference).sort((a, b) => a - b)[Math.floor(samples.length * .90)]
  if (noise > 48) throw new Error('Use a plain, evenly lit backdrop with clear contrast around your body.')
  const cutoff = Math.max(44, noise * 2.15)
  const mask = new Uint8Array(width * height)
  for (let i = 0; i < mask.length; i++) {
    const offset = i * 4
    mask[i] = pixels[offset + 3] >= 128
      && Math.hypot(pixels[offset] - background[0], pixels[offset + 1] - background[1], pixels[offset + 2] - background[2]) >= cutoff ? 1 : 0
  }

  const queue = new Int32Array(mask.length)
  const labels = new Int32Array(mask.length)
  let label = 0, largest = 0, selected = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || labels[i]) continue
    const component = ++label
    let size = 1
    queue[0] = i
    labels[i] = component
    for (let head = 0; head < size; head++) {
      const p = queue[head]
      const x = p % width
      const neighbors = [x ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]
      for (const next of neighbors) {
        if (!mask[next] || labels[next]) continue
        labels[next] = component
        queue[size++] = next
      }
    }
    if (size > largest) { largest = size; selected = component }
  }

  const spans = []
  let top = height, bottom = -1, left = width, right = -1
  for (let y = 0; y < height; y++) {
    const intervals = []
    for (let x = 0; x < width; x++) {
      if (!selected || labels[y * width + x] !== selected) continue
      const start = x
      while (x + 1 < width && labels[y * width + x + 1] === selected) x++
      intervals.push([start, x])
      left = Math.min(left, start)
      right = Math.max(right, x)
    }
    if (intervals.length) { top = Math.min(top, y); bottom = y }
    spans.push(intervals)
  }
  const stature = bottom - top + 1
  if (stature < height * .55 || top < height * .012 || bottom > height * .988 || left < 2 || right > width - 3) {
    throw new Error('Frame your entire body from head to feet, with a little space on all sides.')
  }
  const middle = spans[Math.round(bottom - .55 * stature)]
  if (!middle.length) throw new Error('The torso outline is incomplete. Retake the photos with stronger contrast.')
  const largestSpan = middle.reduce((a, b) => a[1] - a[0] > b[1] - b[0] ? a : b)
  return { spans, bottom, stature, center: (largestSpan[0] + largestSpan[1]) * .5 }
}

function profile(photo, fraction) {
  const y = Math.round(photo.bottom - fraction * (photo.stature - 1))
  const widths = []
  for (let offset = -2; offset <= 2; offset++) {
    const intervals = photo.spans[y + offset]
    const torso = intervals?.find(([start, end]) => start <= photo.center && end >= photo.center)
    if (torso) widths.push((torso[1] - torso[0] + 1) / photo.stature)
  }
  if (widths.length < 3) throw new Error('A torso edge could not be traced. Center your body and use a contrasting backdrop.')
  return widths.sort((a, b) => a - b)[Math.floor(widths.length / 2)]
}

export function photoTorso(front, side) {
  const rings = Array.from({ length: rows.steps + 1 }, (_, row) => {
    const y = rows.first + row / rows.steps * (rows.last - rows.first)
    const rx = profile(front, y) / 2
    const rz = profile(side, y) / 2
    if (rx < .025 || rz < .022 || rx > .19 || rz > .145) {
      throw new Error('The outline is wider or narrower than expected. Keep your arms clear of the torso in both views.')
    }
    return Array.from({ length: rows.segments }, (_, i) => {
      const angle = i * Math.PI * 2 / rows.segments
      return [rx * Math.cos(angle), y, rz * Math.sin(angle)]
    })
  })
  const vertices = []
  for (let row = 0; row < rows.steps; row++) {
    const lower = rings[row], upper = rings[row + 1]
    for (let i = 0; i < rows.segments; i++) {
      const next = (i + 1) % rows.segments
      vertices.push(...lower[i], ...upper[i], ...lower[next], ...lower[next], ...upper[i], ...upper[next])
    }
  }
  const bottom = rings[0], top = rings.at(-1)
  for (let i = 0; i < rows.segments; i++) {
    const next = (i + 1) % rows.segments
    vertices.push(0, rows.first, 0, ...bottom[i], ...bottom[next], 0, rows.last, 0, ...top[next], ...top[i])
  }
  return Float32Array.from(vertices)
}

async function readPhoto(file) {
  if (!file.size || file.size > 15 * 1024 * 1024) throw new Error('Choose photos under 15 MB each.')
  let image
  try { image = await createImageBitmap(file) }
  catch { throw new Error('Use a browser-compatible JPEG, PNG, or WebP photo.') }
  try {
    const factor = Math.min(1, 600 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * factor)
    canvas.height = Math.round(image.height * factor)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return silhouette(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
  } finally { image.close() }
}

export async function scanPhotos(front, side) {
  const profiles = await Promise.all([readPhoto(front), readPhoto(side)])
  return photoTorso(...profiles)
}
