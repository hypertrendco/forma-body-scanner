import assert from 'node:assert/strict'
import { test } from 'node:test'
import { measureAt, measureMesh, parseMesh } from '../src/geometry.js'
import { photoTorso, silhouette } from '../src/photos.js'

const box = `v -1 0 -1
v 1 0 -1
v 1 0 1
v -1 0 1
v -1 10 -1
v 1 10 -1
v 1 10 1
v -1 10 1
f 1 2 6 5
f 2 3 7 6
f 3 4 8 7
f 4 1 5 8
`

test('scales closed OBJ contours to standing height', async () => {
  const vertices = await parseMesh(new File([box], 'body.obj'), 'y')
  const slices = measureMesh(vertices, 180)
  for (const slice of Object.values(slices)) {
    assert.ok(Math.abs(slice.cm - 144) < .001)
    assert.equal(slice.open, 0)
    assert.equal(slice.contours, 1)
  }
})

test('withholds a circumference when a cross-section is open', async () => {
  const vertices = await parseMesh(new File([box.replace('f 4 1 5 8', '')], 'open.obj'), 'y')
  const slice = measureAt(vertices, .60)
  assert.equal(slice.length, null)
  assert.equal(slice.contours, 0)
  assert.equal(slice.open, 1)
})

function mockPhoto(span, crop = false) {
  const width = 160, height = 240
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let y = crop ? 0 : 20; y < 220; y++) {
    for (let x = 80 - Math.floor(span / 2); x < 80 + Math.ceil(span / 2); x++) {
      const i = 4 * (y * width + x)
      pixels.fill(20, i, i + 3)
    }
  }
  return silhouette(pixels, width, height)
}

test('calibrates the photo torso against the independent front and side silhouettes', () => {
  const scan = photoTorso(mockPhoto(34), mockPhoto(24))
  const slice = measureMesh(scan, 180).waist
  const a = 180 * 34 / 400, b = 180 * 24 / 400
  const expected = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))
  assert.ok(Math.abs(slice.cm - expected) < .1)
  assert.throws(() => mockPhoto(34, true), /Frame your entire body/)
})
