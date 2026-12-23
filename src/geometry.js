import * as THREE from 'three'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { landmarks } from './metrics.js'

export async function parseMesh(file, upAxis) {
  if (file.size > 25 * 1024 * 1024) throw new Error('Choose a mesh smaller than 25 MB.')
  const geometries = []
  const extension = file.name.toLowerCase().split('.').at(-1)
  if (extension === 'stl') geometries.push(new STLLoader().parse(await file.arrayBuffer()))
  else if (extension === 'obj') {
    const model = new OBJLoader().parse(await file.text())
    model.traverse(child => { if (child.isMesh) geometries.push(child.geometry) })
  } else throw new Error('Choose an OBJ or STL mesh.')

  const length = geometries.reduce((count, geometry) => count + geometry.attributes.position.count, 0)
  if (length < 12 || length > 1_800_000 || length % 3) throw new Error('Use a mesh with 4 to 600,000 triangles.')
  const vertices = new Float32Array(length * 3)
  const bounds = new THREE.Box3()
  const point = new THREE.Vector3()
  let cursor = 0
  for (const geometry of geometries) {
    const positions = geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i)
      if (upAxis === 'z') point.set(point.x, point.z, -point.y)
      if (!Number.isFinite(point.x + point.y + point.z)) throw new Error('The mesh contains invalid coordinates.')
      bounds.expandByPoint(point)
      point.toArray(vertices, cursor)
      cursor += 3
    }
    geometry.dispose()
  }
  const height = bounds.max.y - bounds.min.y
  if (!(height > 0)) throw new Error('The mesh has no height. Check the up axis.')
  const center = bounds.getCenter(new THREE.Vector3())
  for (let i = 0; i < vertices.length; i += 3) {
    vertices[i] = (vertices[i] - center.x) / height
    vertices[i + 1] = (vertices[i + 1] - bounds.min.y) / height
    vertices[i + 2] = (vertices[i + 2] - center.z) / height
  }
  return vertices
}

export function measureAt(vertices, fraction) {
  // Offset the plane slightly to avoid coinciding with vertices on exported mesh rows.
  const plane = fraction + 0.000001
  const nodes = new Map()
  const edges = new Set()
  const weld = 0.00005
  function node(x, z) {
    const key = Math.round(x / weld) + ',' + Math.round(z / weld)
    if (!nodes.has(key)) nodes.set(key, { x, z, neighbors: [] })
    return nodes.get(key)
  }
  for (let i = 0; i < vertices.length; i += 9) {
    const hits = []
    for (let j = 0; j < 3; j++) {
      const a = i + j * 3
      const b = i + ((j + 1) % 3) * 3
      const ay = vertices[a + 1], by = vertices[b + 1]
      if ((ay > plane) === (by > plane)) continue
      const t = (plane - ay) / (by - ay)
      hits.push(node(vertices[a] + t * (vertices[b] - vertices[a]), vertices[a + 2] + t * (vertices[b + 2] - vertices[a + 2])))
    }
    if (hits.length !== 2 || hits[0] === hits[1]) continue
    const [a, b] = hits
    const key = [a.x + ',' + a.z, b.x + ',' + b.z].sort().join(':')
    if (edges.has(key)) continue
    edges.add(key)
    a.neighbors.push(b)
    b.neighbors.push(a)
  }
  const visited = new Set()
  const loops = []
  let open = 0
  for (const start of nodes.values()) {
    if (visited.has(start) || !start.neighbors.length) continue
    const component = [start]
    visited.add(start)
    for (const point of component) {
      for (const next of point.neighbors) {
        if (visited.has(next)) continue
        visited.add(next)
        component.push(next)
      }
    }
    if (component.length < 3 || component.some(point => point.neighbors.length !== 2)) {
      open++
      continue
    }
    const ring = []
    let previous, current = start
    do {
      ring.push(current)
      const next = current.neighbors.find(point => point !== previous)
      previous = current
      current = next
    } while (current !== start)
    let length = 0, area = 0
    ring.forEach((point, index) => {
      const next = ring[(index + 1) % ring.length]
      length += Math.hypot(next.x - point.x, next.z - point.z)
      area += point.x * next.z - next.x * point.z
    })
    loops.push({ length, area: Math.abs(area), ring: ring.map(({ x, z }) => [x, plane, z]) })
  }
  loops.sort((a, b) => b.area - a.area)
  return { length: loops[0]?.length ?? null, ring: loops[0]?.ring ?? [], open, contours: loops.length }
}

export function measureMesh(vertices, height, positions = landmarks) {
  return Object.fromEntries(Object.entries(positions).map(([key, value]) => {
    const slice = measureAt(vertices, value / 100)
    return [key, { ...slice, cm: slice.length === null ? null : slice.length * height }]
  }))
}
