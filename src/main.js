import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/400.css'
import './styles.css'
import { icon } from './icons.js'
import { measurements, demo, landmarks, dateLabel, number, signed, waistHeight, bmi } from './metrics.js'
import { readScans, saveScan, deleteScan } from './storage.js'
import { createViewer } from './viewer.js'
import { drawChart } from './chart.js'
import { measureMesh, parseMesh } from './geometry.js'
import { scanPhotos } from './photos.js'

const app = document.querySelector('#app')
const state = {
  page: 'overview', dataset: 'demo', scans: [], selected: null, compare: null, metric: 'waist', range: '8',
  mode: 'surface', rings: true, view: 'front', menu: false,
}
const pages = [
  ['overview', 'layout-dashboard', 'Overview'],
  ['history', 'clock-3', 'Scan history'],
  ['insights', 'activity', 'Health insights'],
  ['settings', 'settings-2', 'Settings'],
]
let disposeViewer, disposeChart, disposeReview, wizard
const currentScans = () => state.dataset === 'demo' ? demo : state.scans
const currentScan = () => currentScans().find(scan => scan.id === state.selected) ?? currentScans().at(-1)
const selectedComparison = () => currentScans().find(scan => scan.id === state.compare && scan.id !== currentScan()?.id)
const sourceName = { demo: 'Sample', mesh: '3D mesh', manual: 'Manual', photos: 'Photo estimate' }
const order = (a, b) => a.date.localeCompare(b.date) || (a.created ?? 0) - (b.created ?? 0)
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

function sidebar() {
  return `<aside class="sidebar ${state.menu ? 'is-open' : ''}">
    <a class="brand" href="#overview" aria-label="Forma overview"><span class="brand-icon">${icon('aperture')}</span>forma<span class="brand-dot">.</span></a>
    <div class="workspace"><span class="workspace-icon">${icon('scan-line')}</span><div><strong>Body journal</strong><small>Personal workspace</small></div></div>
    <div class="nav-label">WORKSPACE</div>
    <nav aria-label="Workspace">
      ${pages.map(([id, glyph, name]) => `<a href="#${id}" class="nav-link ${id === state.page ? 'active' : ''}" ${id === state.page ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${name}</span></a>`).join('')}
    </nav>
    <div class="sidebar-bottom">
      <button class="nav-link" data-action="help">${icon('circle-help')}<span>Scan guide</span></button>
      <div class="privacy">${icon('lock-keyhole')}<div><strong>Private by design</strong><small>Scans stay on this device</small></div></div>
    </div>
  </aside>`
}

function header() {
  const active = pages.find(([id]) => id === state.page)
  return `<header class="topbar">
    <div class="breadcrumb"><button class="icon-button mobile-menu" data-action="menu" aria-label="Toggle navigation" aria-expanded="${state.menu}">${icon('menu')}</button><span>Workspace</span>${icon('chevron-right')}<strong>${active[2]}</strong></div>
    <div class="header-controls">
      <label class="dataset ${state.dataset}"><span class="status-dot"></span><select aria-label="Scan workspace" id="dataset"><option value="demo" ${state.dataset === 'demo' ? 'selected' : ''}>Demo data</option><option value="personal" ${state.dataset === 'personal' ? 'selected' : ''}>My scans</option></select>${icon('chevron-down')}</label>
      <button class="profile" aria-label="Workspace settings" data-action="settings">F</button>
    </div>
  </header>`
}

function title(label, description, actions = '') {
  return `<div class="page-title"><div><h1>${label}</h1><p>${description}</p></div><div class="title-actions">${actions}</div></div>`
}

const newButton = `<button class="button primary" data-action="new">${icon('plus')} New scan</button>`
const exportButton = `<button class="button secondary" data-action="export">${icon('download')} Export</button>`

function viewer(scan) {
  const compare = selectedComparison()
  const list = currentScans().filter(item => item.id !== scan.id && item.source === scan.source)
  return `<section class="card viewer-card" aria-label="3D scan viewer">
    <div class="card-heading"><div class="heading-icon">${icon('box')}</div><div><h2>Body model</h2><p>Captured ${dateLabel(scan.date)}</p></div>
      <label class="compare-control">${icon('layers-2')}<select aria-label="Compare with another scan" id="comparison" ${list.length ? '' : 'disabled'}><option value="">Compare</option>
      ${list.toReversed().map(item => `<option value="${item.id}" ${compare?.id === item.id ? 'selected' : ''}>${dateLabel(item.date)}${item.date === scan.date ? ' · ' + (currentScans().indexOf(item) + 1) : ''}</option>`).join('')}</select>${icon('chevron-down')}</label>
    </div>
    <div class="scan-stage" id="viewer">
      <div class="stage" role="img" aria-label="Interactive three-dimensional body model"></div>
      <span class="stage-label"><span></span>${scan.source === 'demo' ? 'SAMPLE MESH' : scan.source === 'photos' ? 'PHOTO ESTIMATE' : 'IMPORTED MESH'}</span>
      <div class="stage-tools" aria-label="Display controls"><button class="dark-button ${state.rings ? 'on' : ''}" data-action="rings" aria-label="Toggle measurement rings" aria-pressed="${state.rings}" title="Measurement rings">${icon('scan')}</button><button class="dark-button" data-action="mode" aria-label="Change model display. Current: ${state.mode}" title="Display: ${state.mode}">${icon(state.mode === 'points' ? 'focus' : 'box')}</button><button class="dark-button" data-action="reset" aria-label="Reset viewer" title="Reset view">${icon('rotate-ccw')}</button></div>
      <div class="viewer-fallback" hidden>WebGL is unavailable on this device.</div>
      ${compare ? `<div class="overlay-legend"><span></span> ${dateLabel(compare.date)} overlay</div>` : ''}
      <div class="view-tabs" aria-label="Model rotation">${['front','side','back'].map(view => `<button class="${view === state.view ? 'selected' : ''}" data-view="${view}" aria-pressed="${view === state.view}">${view}</button>`).join('')}</div>
      <span class="drag-hint">${icon('orbit')} Drag to rotate</span>
    </div>
    <div class="viewer-footer"><span>${icon('calendar-days')} <span>${dateLabel(scan.date)}</span></span><span class="model-note"><i></i>${scan.source === 'demo' ? 'Illustrative scan' : scan.source === 'photos' ? 'Elliptical torso model' : 'Scaled by entered height'}</span></div>
  </section>`
}

function measurementPanel(scan) {
  const scans = currentScans()
  const previous = selectedComparison() ?? scans.slice(0, scans.indexOf(scan)).findLast(item => item.source === scan.source)
  return `<section class="measurements" aria-label="Body measurements">
    <div class="section-heading"><div><h2>Measurements</h2><p>${previous ? 'Compared with ' + dateLabel(previous.date, { month: 'short', day: 'numeric' }) : 'Latest recorded values'}</p></div><span class="units">METRIC</span></div>
    <div class="stats-grid">${measurements.map(({ key, label, unit, icon: glyph }) => {
      const change = previous?.[key] != null && scan?.[key] != null ? scan[key] - previous[key] : null
      return `<button class="card stat ${state.metric === key ? 'stat-selected' : ''}" data-metric="${key}" aria-pressed="${state.metric === key}">
        <span class="stat-label"><i>${icon(glyph)}</i>${label}</span><span class="stat-value">${number(scan?.[key])} <small>${unit}</small></span>
        <span class="stat-change ${change === null ? 'quiet' : ''}">${change === null ? '—' : icon(change < 0 ? 'arrow-down-right' : 'arrow-up-right') + ' ' + signed(change) + ' ' + unit}</span>
      </button>`
    }).join('')}</div>
  </section>`
}

function trends() {
  const scans = chartScans()
  const metric = measurements.find(item => item.key === state.metric)
  const values = scans.filter(scan => scan[metric.key] != null)
  const total = values.length > 1 ? values.at(-1)[metric.key] - values[0][metric.key] : null
  return `<section class="card trend-card" aria-label="Measurement trends">
    <div class="trend-heading"><div><h2>Trends</h2><p>${metric.label} over time <span>·</span> ${metric.unit}</p></div>
    <label class="range"><select id="range" aria-label="Trend period"><option value="8" ${state.range === '8' ? 'selected' : ''}>8 weeks</option><option value="4" ${state.range === '4' ? 'selected' : ''}>4 weeks</option><option value="all" ${state.range === 'all' ? 'selected' : ''}>All time</option></select>${icon('chevron-down')}</label></div>
    ${values.length ? `<div class="chart-row"><span class="chart-key"><i></i>${metric.label}</span>${total === null ? '' : `<span class="chart-delta">${signed(total)} ${metric.unit} overall</span>`}</div><canvas id="trend-chart" aria-label="${metric.label} trend across ${values.length} entries" role="img"></canvas>` : '<div class="chart-empty">Add a measurement to start this trend.</div>'}
  </section>`
}

function chartScans() {
  const scans = currentScans()
  if (state.range === 'all' || !scans.length) return scans
  const firstDay = new Date(scans.at(-1).date)
  firstDay.setUTCDate(firstDay.getUTCDate() - Number(state.range) * 7)
  return scans.filter(scan => new Date(scan.date) >= firstDay)
}

function historyTable(scans) {
  return scans.length ? `<div class="table-scroll"><table><thead><tr><th scope="col">Scan date</th><th scope="col">Source</th><th scope="col">Waist</th><th scope="col">Chest</th><th scope="col">Hips</th><th scope="col">Weight</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
  ${scans.map(scan => `<tr><th scope="row"><button class="text-button" data-scan="${scan.id}">${dateLabel(scan.date)}</button></th><td><span class="source-pill">${sourceName[scan.source]}</span></td>
    ${measurements.map(({ key, unit }) => `<td>${number(scan[key])}${scan[key] != null ? ' ' + unit : ''}</td>`).join('')}
    <td><div class="row-actions"><button class="icon-button" data-scan="${scan.id}" aria-label="View scan from ${dateLabel(scan.date)}">${icon('chevron-right')}</button>${scan.source === 'demo' ? '' : `<button class="icon-button" data-delete="${scan.id}" aria-label="Delete scan from ${dateLabel(scan.date)}">${icon('trash-2')}</button>`}</div></td></tr>`).join('')}
  </tbody></table></div>` : '<div class="empty-compact">Your saved scans will appear here.</div>'
}

function overview() {
  const scan = currentScan()
  return title('Body overview', 'Track your measurements and see how your body changes over time.', exportButton + newButton)
    + (scan ? `<div class="dashboard">
      ${scan.source === 'manual' ? `<section class="card no-model">${icon('ruler')}<h2>Manual entry</h2><p>Recorded ${dateLabel(scan.date)}. Import a 3D mesh to use the body viewer.</p>${newButton}</section>` : viewer(scan)}
      <div class="dashboard-right">${measurementPanel(scan)}${trends()}</div></div>
      <section class="card recent"><div class="recent-heading"><div><h2>Recent scans</h2><p>Your latest entries</p></div><a href="#history" class="text-button">View history ${icon('chevron-right')}</a></div>${historyTable(currentScans().slice(-3).reverse())}</section>`
    : `<section class="card empty"><div class="empty-icon">${icon('scan-line')}</div><h2>Add your first scan</h2><p>Import a 3D mesh, estimate your torso shape from photos, or log tape measurements.</p>${newButton}<button class="text-button" data-action="demo">Explore demo data ${icon('chevron-right')}</button></section>`)
}

function insights() {
  const scan = currentScan()
  return title('Health insights', 'Put your measurements in context with screening ratios.')
    + `<div class="insight-grid">
    <section class="card insight"><div class="heading-icon">${icon('ruler')}</div><h2>Waist-to-height ratio</h2><strong class="insight-value">${number(waistHeight(scan), 2)}</strong><p>Waist circumference divided by height. Use a consistent waist landmark and verify mesh estimates with a tape before interpreting this ratio.</p><a href="https://www.nice.org.uk/guidance/ng246/chapter/Recommendations" target="_blank" rel="noopener noreferrer">NICE guidance ${icon('arrow-up-right')}</a></section>
    <section class="card insight"><div class="heading-icon">${icon('weight')}</div><h2>Body mass index</h2><strong class="insight-value">${number(bmi(scan))} ${bmi(scan) === null ? '' : '<small>kg/m²</small>'}</strong><p>Entered weight divided by height squared. BMI is a screening measure and cannot distinguish body fat from muscle or bone.</p><a href="https://www.cdc.gov/bmi/about/index.html" target="_blank" rel="noopener noreferrer">CDC guidance ${icon('arrow-up-right')}</a></section>
    </div><section class="card insight guidance"><div class="heading-icon">${icon('shield-check')}</div><div><h2>Make scans comparable</h2><p>Repeat with the same scan method, upright pose, fitted clothing, units, and height landmarks for each session. Repeat a scan before interpreting small changes. These measures are for personal tracking. Clinical assessment depends on additional information.</p><button class="text-button" data-action="help">Read the scan guide ${icon('chevron-right')}</button></div></section>`
}

function settings() {
  return title('Settings', 'Manage your scan workspace and stored measurements.')
    + `<section class="card settings-card"><div class="setting-row"><div><h2>Data workspace</h2><p>Switch between illustrative scans and your personal journal.</p></div><button class="button secondary" data-action="${state.dataset === 'demo' ? 'personal' : 'demo'}">${state.dataset === 'demo' ? 'Open my scans' : 'Open demo data'}</button></div>
    <div class="setting-row"><div><h2>Export measurements</h2><p>Download the current workspace as a CSV file.</p></div>${exportButton}</div>
    <div class="setting-row"><div><h2>Local storage</h2><p>Mesh geometry and measurements stay in this browser. Clearing site data removes your journal. Keep original mesh files and export values you want to keep.</p></div>${icon('lock-keyhole')}</div></section>`
}

function render() {
  disposeViewer?.()
  disposeChart?.()
  const content = {
    overview, insights, settings,
    history: () => title('Scan history', 'Browse and revisit your saved body scans.', exportButton + newButton)
      + `<section class="card recent history-card"><div class="recent-heading"><div><h2>All scans</h2><p>${currentScans().length} saved ${currentScans().length === 1 ? 'entry' : 'entries'}</p></div></div>${historyTable(currentScans().toReversed())}</section>`,
  }
  app.innerHTML = `${sidebar()}<div class="shell">${header()}<main id="main">${content[state.page]()}</main></div>`
  const stage = document.querySelector('#viewer')
  const chart = document.querySelector('#trend-chart')
  disposeViewer = stage ? createViewer(stage, currentScan(), selectedComparison(), state.rings, state.mode) : null
  disposeChart = chart ? drawChart(chart, chartScans(), state.metric) : null
}

const dialog = document.createElement('dialog')
dialog.className = 'dialog'
document.body.append(dialog)
const notice = document.createElement('div')
notice.className = 'toast'
notice.setAttribute('role', 'status')
document.body.append(notice)
let noticeTimeout
function toast(message) {
  notice.textContent = message
  clearTimeout(noticeTimeout)
  noticeTimeout = setTimeout(() => { notice.textContent = '' }, 4000)
}
function showDialog(titleText, subtitle, body) {
  disposeReview?.()
  disposeReview = null
  dialog.innerHTML = `<div class="dialog-head"><div><h2>${titleText}</h2><p>${subtitle}</p></div><button class="icon-button" data-action="close" aria-label="Close">${icon('x')}</button></div>${body}`
  if (!dialog.open) dialog.showModal()
}
dialog.addEventListener('close', () => {
  disposeReview?.()
  disposeReview = null
  wizard = null
})

function fields(method) {
  const height = '<label>Height (cm)<input type="number" name="height" min="40" max="260" step="0.1" required placeholder="178"></label>'
  const weight = '<label>Weight (kg) <small>optional</small><input type="number" name="weight" min="1" max="700" step="0.1" placeholder="74.8"></label>'
  return `<div class="form-grid"><label>Scan date<input type="date" name="date" value="${today()}" required></label>${height}${weight}
    ${method === 'manual' ? measurements.filter(item => item.key !== 'weight').map(({ key, label }) => `<label>${label} (cm) <small>optional</small><input name="${key}" type="number" min="1" max="400" step="0.1"></label>`).join('') : method === 'mesh' ? '<label>Mesh up axis<select name="axis"><option value="y">Y up</option><option value="z">Z up</option></select></label>' : ''}</div>`
}

function newScan(method = 'mesh') {
  showDialog('New scan', 'Choose how to record your measurements.', `
    <div class="method-tabs"><button class="${method === 'mesh' ? 'selected' : ''}" data-method="mesh" aria-pressed="${method === 'mesh'}">${icon('box')} Import mesh</button>
    <button class="${method === 'photos' ? 'selected' : ''}" data-method="photos" aria-pressed="${method === 'photos'}">${icon('aperture')} Two photos</button>
    <button class="${method === 'manual' ? 'selected' : ''}" data-method="manual" aria-pressed="${method === 'manual'}">${icon('ruler')} Manual entry</button></div>
    <form id="new-form" data-method="${method}">
      ${method === 'mesh' ? `<label class="dropzone">${icon('upload')}<strong>Choose a body mesh</strong><small>OBJ or STL · up to 25 MB</small><input type="file" name="mesh" accept=".obj,.stl" aria-label="Body mesh file" required></label>` : ''}
      ${method === 'photos' ? `<p class="photo-help">Capture full height from the front and side at torso level. Use fitted clothing, a plain contrasting wall and even lighting. Keep your arms clear of the torso.</p>
      <div class="form-grid photo-files"><label>Front photo<input name="front" type="file" accept="image/*" capture="environment" required></label><label>Side photo<input name="side" type="file" accept="image/*" capture="environment" required></label></div>` : ''}
      ${fields(method)}
      <p class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" class="button secondary" data-action="close">Cancel</button><button class="button primary" type="submit">${method === 'manual' ? 'Save entry' : 'Review measurements'}</button></div>
    </form>`)
}

function review() {
  showDialog('Review your scan', 'Align each measurement plane with the same landmark you use for tape measurements.', `
    <div class="review-layout"><div class="scan-stage review-stage" id="review-viewer"><div class="stage"></div><div class="viewer-fallback" hidden>WebGL is unavailable.</div></div>
    <div class="landmark-controls">${Object.entries(wizard.levels).map(([key, value]) => `<label for="level-${key}">${measurements.find(item => item.key === key).label}<output id="reading-${key}"></output><input id="level-${key}" data-level="${key}" type="range" min="${wizard.scan.source === 'photos' ? 38 : 36}" max="${wizard.scan.source === 'photos' ? 82 : 88}" step=".5" value="${value}"></label>`).join('')}
    <small>Plane heights are a percentage of the full mesh height.</small></div></div>
    <p id="slice-warning" class="slice-warning" role="status"></p><p class="form-error" role="alert"></p>
    <div class="dialog-actions"><button class="button secondary" data-action="close">Cancel</button><button class="button primary" data-action="save-mesh">Save scan</button></div>`)
  updateReview()
}
function updateReview() {
  wizard.scan.slices = measureMesh(wizard.scan.vertices, wizard.scan.height, wizard.levels)
  for (const [key, item] of Object.entries(wizard.scan.slices)) {
    wizard.scan[key] = item.cm === null ? null : Math.round(item.cm * 10) / 10
    dialog.querySelector('#reading-' + key).textContent = item.cm === null ? 'No closed contour' : number(item.cm) + ' cm'
  }
  const problem = Object.values(wizard.scan.slices).some(item => item.open || item.contours !== 1)
  dialog.querySelector('#slice-warning').textContent = wizard.scan.source === 'photos' ? 'Photo measurements approximate elliptical cross-sections. Verify them with tape before making health interpretations.' : problem ? 'A plane crosses multiple contours or an open edge. Forma uses the largest closed contour. Check that the highlighted ring follows the torso.' : 'Check that each ring follows the intended landmark before saving.'
  disposeReview?.()
  disposeReview = createViewer(dialog.querySelector('#review-viewer'), wizard.scan, null, true, 'surface')
}

async function finish(scan) {
  await saveScan(scan)
  state.scans = [...state.scans, scan].sort(order)
  state.dataset = 'personal'
  state.selected = scan.id
  state.compare = null
  dialog.close()
  navigate('overview')
  toast('Scan saved to this browser.')
}

dialog.addEventListener('submit', async event => {
  if (event.target.id !== 'new-form') return
  event.preventDefault()
  const form = event.target
  const submit = form.querySelector('[type="submit"]')
  const data = new FormData(form)
  const get = key => data.get(key) ? Number(data.get(key)) : null
  const scan = {
    id: crypto.randomUUID(), date: data.get('date'), height: get('height'), weight: get('weight'), created: Date.now(),
    source: form.dataset.method,
  }
  submit.disabled = true
  form.querySelector('.form-error').textContent = ''
  try {
    if (scan.source === 'manual') {
      for (const key of Object.keys(landmarks)) scan[key] = get(key)
      if (![scan.waist, scan.chest, scan.hips, scan.weight].some(Number.isFinite)) throw new Error('Enter at least one measurement.')
      await finish(scan)
    } else {
      scan.vertices = scan.source === 'photos' ? await scanPhotos(data.get('front'), data.get('side')) : await parseMesh(data.get('mesh'), data.get('axis'))
      if (!form.isConnected || !dialog.open) return
      wizard = { scan, levels: { ...landmarks } }
      review()
    }
  } catch (error) {
    form.querySelector('.form-error').textContent = error.message || 'The scan could not be saved.'
  } finally {
    submit.disabled = false
  }
})

function downloadCsv() {
  const scans = currentScans()
  if (!scans.length) { toast('Add a scan before exporting.'); return }
  const rows = scans.map(scan => [scan.date, scan.source, scan.height, scan.waist, scan.chest, scan.hips, scan.weight, waistHeight(scan)?.toFixed(3), bmi(scan)?.toFixed(2)])
  const csv = [['date','source','height_cm','waist_cm','chest_cm','hips_cm','weight_kg','waist_height_ratio','bmi'], ...rows].map(row => row.join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  link.download = 'forma-' + state.dataset + '-measurements.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  toast('Measurement export downloaded.')
}

function navigate(page) {
  if (location.hash === '#' + page) render()
  else location.hash = page
}
function setDataset(value) {
  state.dataset = value
  state.selected = null
  state.compare = null
  render()
}
function onRoute() {
  const route = location.hash.slice(1)
  state.page = pages.some(([id]) => id === route) ? route : 'overview'
  state.menu = false
  render()
}
window.addEventListener('hashchange', onRoute)

document.addEventListener('change', event => {
  const target = event.target
  if (target.id === 'dataset') setDataset(target.value)
  if (target.id === 'comparison') { state.compare = target.value || null; render() }
  if (target.id === 'range') { state.range = target.value; render() }
  if (target.dataset.level && wizard) {
    wizard.levels[target.dataset.level] = Number(target.value)
    updateReview()
  }
})

document.addEventListener('click', async event => {
  const button = event.target.closest('button')
  if (!button) return
  const { action, method, metric, scan, view, delete: remove } = button.dataset
  if (view) state.view = view
  if (method) newScan(method)
  if (metric) { state.metric = metric; render(); document.querySelector('[data-metric="' + metric + '"]')?.focus({ preventScroll: true }) }
  if (scan) { state.selected = scan; state.compare = null; navigate('overview') }
  if (remove) {
    const entry = state.scans.find(item => item.id === remove)
    showDialog('Delete scan?', 'This removes the entry and its mesh from this browser.', `<p>${dateLabel(entry.date)}</p><div class="dialog-actions"><button class="button secondary" data-action="close">Cancel</button><button class="button danger" data-action="confirm-delete" data-id="${entry.id}">Delete scan</button></div>`)
  }
  switch (action) {
    case 'new': newScan(); break
    case 'close': dialog.close(); break
    case 'export': downloadCsv(); break
    case 'settings': navigate('settings'); break
    case 'demo': case 'personal': setDataset(action); break
    case 'menu': state.menu = !state.menu; render(); break
    case 'rings': state.rings = !state.rings; render(); break
    case 'mode': state.mode = { surface: 'wire', wire: 'points', points: 'surface' }[state.mode]; render(); break
    case 'reset': state.view = 'front'; render(); break
    case 'help':
      showDialog('Scan guide', 'Prepare a repeatable full-body scan.', `<ol class="guide-list"><li>Export a full-body OBJ or STL from a compatible 3D scanner. Stand upright with your arms clear of your torso.</li><li>Enter your measured standing height and choose the up axis so the model is upright.</li><li>Place the chest, waist, and hip rings at repeatable landmarks. Use tape measurements if clothing, holes, or joined limbs distort a ring. For photo scans, the model estimates torso shape from two silhouettes.</li><li>Review trends and use Compare to overlay a previous mesh. Overlays are aligned by bounding box and normalized to the same height.</li></ol><div class="dialog-actions"><button class="button primary" data-action="close">Done</button></div>`)
      break
    case 'save-mesh':
      if (!wizard) break
      button.disabled = true
      try { await finish(wizard.scan) }
      catch { dialog.querySelector('.form-error').textContent = 'Could not write to browser storage.'; button.disabled = false }
      break
    case 'confirm-delete':
      button.disabled = true
      try {
        await deleteScan(button.dataset.id)
        state.scans = state.scans.filter(item => item.id !== button.dataset.id)
        dialog.close()
        render()
        toast('Scan deleted.')
      } catch { toast('Could not delete this scan.'); button.disabled = false }
      break
  }
})

onRoute()
readScans().then(scans => {
  state.scans = scans.sort(order)
  if (scans.length) state.dataset = 'personal'
  render()
}).catch(() => toast('Browser storage is unavailable. Demo data is still available.'))
