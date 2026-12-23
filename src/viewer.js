import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const tint = '#78ead5'

function loft(rings, segments = 48) {
  const points = [], indices = []
  for (const [y, x, z, rx, rz] of rings) {
    for (let i = 0; i < segments; i++) {
      const a = i / segments * Math.PI * 2
      points.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz)
    }
  }
  for (let row = 0; row < rings.length - 1; row++) {
    for (let i = 0; i < segments; i++) {
      const a = row * segments + i, b = row * segments + (i + 1) % segments
      indices.push(a, a + segments, b, b, a + segments, b + segments)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function avatar(scan) {
  const waist = (scan?.waist || 82) / 82
  const chest = (scan?.chest || 103) / 103
  const hips = (scan?.hips || 98) / 98
  const shapes = [
    [[.45,0,0,.042,.033],[.48,0,-.002,.076,.056],[.51,0,-.004,.090*hips,.059*hips],
      [.55,0,-.003,.083*hips,.057],[.60,0,0,.071*waist,.048*waist],[.64,0,0,.070*waist,.047*waist],
      [.68,0,0,.080*chest,.052],[.72,0,0,.093*chest,.060*chest],[.76,0,0,.105*chest,.054],
      [.79,0,0,.112,.042],[.81,0,0,.085,.034],[.83,0,0,.039,.026],[.86,0,0,.025,.023],
      [.89,0,0,.026,.026]],
    [[.852,0,.006,.003,.009],[.868,0,.010,.021,.023],[.886,0,.006,.035,.035],
      [.909,0,.002,.041,.041],[.934,0,-.004,.042,.043],[.962,0,-.007,.037,.036],
      [.983,0,-.008,.024,.027],[.993,0,-.008,.001,.001]],
  ]
  for (const side of [-1, 1]) {
    shapes.push([[.388,.176*side,.008,.006,.013],[.407,.177*side,.008,.013,.023],
      [.439,.174*side,.006,.017,.029],[.464,.165*side,.002,.015,.019],[.501,.159*side,0,.019,.023],
      [.553,.148*side,-.006,.023,.025],[.597,.136*side,-.010,.022,.024],[.623,.132*side,-.009,.023,.026],
      [.665,.123*side,-.005,.029,.031],[.712,.113*side,-.002,.035,.035],
      [.756,.105*side,0,.037,.039],[.784,.095*side,0,.023,.027],[.792,.092*side,0,.004,.008]])
    shapes.push([[.005,.059*side,.034,.023,.043],[.020,.059*side,.034,.028,.058],
      [.038,.057*side,.030,.026,.057],[.062,.057*side,.002,.019,.027],[.089,.057*side,-.004,.017,.022],
      [.143,.055*side,-.008,.021,.028],[.195,.053*side,-.013,.027,.033],[.243,.051*side,-.009,.026,.030],
      [.270,.050*side,.001,.025,.032],[.307,.049*side,.004,.027,.035],[.354,.047*side,.003,.033,.040],
      [.406,.046*side,-.001,.038,.047],[.456,.043*side,-.006,.042,.053],
      [.503,.041*side,-.007,.043,.051],[.535,.042*side,-.006,.030,.029]])
    shapes.push([[.899,.038*side,-.006,.001,.004],[.911,.041*side,-.007,.007,.009],[.926,.041*side,-.007,.006,.008],[.933,.038*side,-.007,.001,.003]])
  }
  return shapes.map(rings => loft(rings))
}

export function createViewer(host, scan, compare, showRings, mode) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    host.querySelector('.viewer-fallback').hidden = false
    return () => {}
  }
  const stage = host.querySelector('.stage')
  stage.append(renderer.domElement)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, .05, 20)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.enableDamping = true
  controls.minDistance = scan?.source === 'photos' ? .58 : 1.1
  controls.maxDistance = 2.7
  controls.minPolarAngle = .45
  controls.maxPolarAngle = Math.PI * .78
  controls.target.set(0, scan?.source === 'photos' ? .60 : .51, 0)
  const model = new THREE.Group()
  scene.add(model)
  scene.add(new THREE.HemisphereLight(0xa7fff0, 0x0a2d28, 2.2))
  const light = new THREE.DirectionalLight(0xafefe8, 2.7)
  light.position.set(-2, 3, 4)
  scene.add(light)
  const rim = new THREE.DirectionalLight(0x19e1c6, 2.4)
  rim.position.set(1, 1, -3)
  scene.add(rim)

  function addBody(item, ghost = false) {
    let parts
    if (item?.vertices) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(item.vertices, 3))
      geometry.computeVertexNormals()
      parts = [geometry]
    } else parts = avatar(item)
    const color = ghost ? '#e2b27b' : tint
    for (const geometry of parts) {
      if (mode === 'points' && !ghost) {
        model.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color, size: .005, opacity: .92, transparent: true })))
      } else {
        model.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
          color: ghost ? '#a06932' : '#258a7c', roughness: .73, metalness: .18, side: THREE.DoubleSide,
          transparent: ghost, opacity: ghost ? .17 : 1, depthWrite: !ghost, polygonOffset: true, polygonOffsetFactor: 1,
        })))
        if (!item?.vertices || mode === 'wire' || ghost) {
          const wire = new THREE.WireframeGeometry(geometry)
          model.add(new THREE.LineSegments(wire, new THREE.LineBasicMaterial({
            color, opacity: ghost ? .3 : mode === 'wire' ? .55 : .27, transparent: true, depthWrite: false,
          })))
        }
      }
    }
  }

  addBody(scan)
  if (compare) addBody(compare, true)

  if (showRings) {
    const levels = { chest: [.72, .097, .063], waist: [.60, .075, .052], hips: [.512, .093, .063] }
    Object.entries(levels).forEach(([key, [y, rx, rz]]) => {
      if (scan?.vertices && !scan.slices?.[key]?.ring.length) return
      const ring = scan?.vertices ? scan.slices[key].ring.map(([x, level, z]) => new THREE.Vector3(x * 1.018, level, z * 1.018))
        : Array.from({ length: 97 }, (_, i) => new THREE.Vector3(rx * Math.cos(i * Math.PI / 48), y, rz * Math.sin(i * Math.PI / 48)))
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring),
        new THREE.LineBasicMaterial({ color: 0x83fae7, transparent: true, opacity: .92, depthTest: false }))
      line.renderOrder = 2
      scene.add(line)
    })
  }

  const grid = new THREE.GridHelper(2.8, 32, 0x27695b, 0x173b34)
  grid.position.y = -.007
  grid.material.transparent = true
  grid.material.opacity = .6
  scene.add(grid)
  for (const radius of [.22, .32, .45]) {
    const points = Array.from({ length: 100 }, (_, i) => new THREE.Vector3(
      radius * Math.cos(i * Math.PI / 50), -.002, radius * Math.sin(i * Math.PI / 50)))
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x276458 })))
  }

  function setView(view) {
    const angle = { front: .10, side: Math.PI / 2, back: Math.PI }[view] ?? .19
    const distance = scan?.source === 'photos' ? 1.04 : 2.05
    camera.position.set(Math.sin(angle) * distance, .74, Math.cos(angle) * distance)
    controls.update()
  }
  const click = event => {
    const view = event.target.closest('[data-view]')?.dataset.view
    if (!view) return
    host.querySelectorAll('[data-view]').forEach(button => {
      button.classList.toggle('selected', button.dataset.view === view)
      button.setAttribute('aria-pressed', String(button.dataset.view === view))
    })
    setView(view)
  }
  setView(host.querySelector('[data-view].selected')?.dataset.view)
  host.addEventListener('click', click)
  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = stage
    if (!clientWidth || !clientHeight) return
    camera.aspect = clientWidth / clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(clientWidth, clientHeight)
  })
  resize.observe(stage)
  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
  })
  return () => {
    resize.disconnect()
    host.removeEventListener('click', click)
    renderer.setAnimationLoop(null)
    controls.dispose()
    scene.traverse(object => {
      object.geometry?.dispose()
      object.material?.dispose()
    })
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
}
