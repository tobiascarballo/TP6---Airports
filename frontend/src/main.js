import './style.css'
import L from 'leaflet'
import 'leaflet.markercluster'

const apiURL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/airports'

document.querySelector('#app').innerHTML = `
  <header class="topbar">
    <div class="topbar__brand">
      <h1>TP6 Aeropuertos</h1>
      <p>Mapa de aeropuertos y popularidad.</p>
    </div>
    <div class="topbar__actions">
      <div class="search-box">
        <input id="buscador" type="search" placeholder="Buscar IATA, por ejemplo EZE" />
      </div>
      <button id="btn-popular" class="btn btn-primary">TOP populares</button>
    </div>
  </header>

  <main class="layout">
    <section class="map-panel">
      <div id="map" class="map-container"></div>
    </section>

    <aside class="info-panel">
      <div class="card info-card">
        <h2>Guía rápida</h2>
        <p>Haz clic en un marcador para obtener datos reales del aeropuerto y sumar una visita.</p>
        <p>Pulsa <strong>TOP populares</strong> para ver los aeropuertos con más accesos.</p>
      </div>

      <div id="panel-popular" class="card popular-card hidden">
        <h3>Ranking de Popularidad</h3>
        <ol id="lista-popular" class="popular-list"></ol>
      </div>

      <div id="message-box" class="card message-card hidden"></div>
    </aside>
  </main>
`

const map = L.map('map', { zoomControl: false }).setView([-34.6037, -58.3816], 3)

L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 18,
}).addTo(map)

L.control.zoom({ position: 'bottomright' }).addTo(map)

const markersGroup = L.markerClusterGroup({ showCoverageOnHover: false, spiderfyOnMaxZoom: true })
map.addLayer(markersGroup)

const marcadoresIndex = {}

function showMessage(text, isError = false) {
  const box = document.getElementById('message-box')
  box.textContent = text
  box.classList.remove('hidden')
  box.classList.toggle('message-card--error', isError)
}

function hideMessage() {
  document.getElementById('message-box').classList.add('hidden')
}

async function cargarMapa() {
  try {
    const res = await fetch(apiURL)
    const aeropuertos = await res.json()

    markersGroup.clearLayers()
    Object.keys(marcadoresIndex).forEach(key => delete marcadoresIndex[key])

    aeropuertos.forEach(a => {
      if (a.lat && a.lng) {
        const iata = a.iata_faa.toUpperCase()
        const marker = L.marker([a.lat, a.lng], { title: iata })
        marcadoresIndex[iata] = marker
        marker.on('click', () => verDetalleYVisita(iata, marker))
        markersGroup.addLayer(marker)
      }
    })

    if (!aeropuertos.length) {
      showMessage('No se encontraron aeropuertos en el backend.', true)
    } else {
      hideMessage()
    }
  } catch (error) {
    console.error('Error cargando marcadores:', error)
    showMessage('No se pudo cargar el mapa. Verifica que el backend esté corriendo en http://localhost:5000.', true)
  }
}

async function verDetalleYVisita(iata, markerObj = null) {
  try {
    const res = await fetch(`${apiURL}/${iata}`)
    if (!res.ok) {
      showMessage(`Aeropuerto ${iata} no encontrado.`, true)
      return
    }

    const a = await res.json()
    const popupContenido = `
      <div class="popup-content">
        <strong class="popup-title">${a.name}</strong>
        <span class="popup-tag">${iata}</span>
        <div class="popup-row"><span>Ciudad:</span>${a.city || 'N/D'}</div>
        <div class="popup-row"><span>Altitud:</span>${a.alt || 'N/D'} ft</div>
        <div class="popup-row"><span>Zona:</span>${a.tz || 'N/D'}</div>
        <button class="btn btn-secondary popup-btn" id="pop-btn-${iata}">Buscar cercanos 300 km</button>
      </div>`

    if (markerObj) {
      markerObj.bindPopup(popupContenido, { minWidth: 220 }).openPopup()
      setTimeout(() => {
        const btn = document.getElementById(`pop-btn-${iata}`)
        if (btn) btn.onclick = () => buscarCercanos(a.lat, a.lng)
      }, 80)
    }
  } catch (error) {
    console.error('Error al traer detalle:', error)
    showMessage('Error al cargar detalle del aeropuerto.', true)
  }
}

async function buscarCercanos(lat, lng) {
  try {
    const res = await fetch(`${apiURL}/nearby?lat=${lat}&lng=${lng}&radius=300`)
    const cercanos = await res.json()
    map.setView([lat, lng], 7)
    showMessage(`Redis GEO encontró ${cercanos.length} aeropuerto(s) en 300 km.`)
  } catch (error) {
    console.error('Error buscando cercanos:', error)
    showMessage('Error en la búsqueda de aeropuertos cercanos.', true)
  }
}

async function cargarRankingPopularidad() {
  try {
    const res = await fetch(`${apiURL}/popular`)
    const populares = await res.json()
    const lista = document.getElementById('lista-popular')

    lista.innerHTML = populares.length
      ? populares.map(a => `
          <li class="popular-item">
            <span class="popular-code">${a.iata_faa}</span>
            <span class="popular-name">${a.name}</span>
            <span class="popular-score">${a.visitas}</span>
          </li>
        `).join('')
      : '<li class="popular-empty">No hay aeropuertos populares aún.</li>'

    document.getElementById('panel-popular').classList.remove('hidden')
  } catch (error) {
    console.error('Error al cargar ranking:', error)
    showMessage('No se pudo cargar el ranking de popularidad.', true)
  }
}

document.getElementById('buscador').addEventListener('keypress', async event => {
  if (event.key !== 'Enter') return

  const iata = event.target.value.trim().toUpperCase()
  if (!iata) return

  const marker = marcadoresIndex[iata]
  if (marker) {
    markersGroup.zoomToShowLayer(marker, () => {
      marker.openPopup()
      verDetalleYVisita(iata, marker)
    })
  } else {
    showMessage(`El código IATA «${iata}» no existe.`, true)
  }
})

document.getElementById('btn-popular').onclick = cargarRankingPopularidad

cargarMapa()
