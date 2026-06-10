import './style.css'
import L from 'leaflet'
import 'leaflet.markercluster'

document.querySelector('#app').innerHTML = `
<nav class="navbar navbar-expand-lg navbar-dark bg-primary shadow sticky-top">
    <div class="container">
        <a class="navbar-brand fw-bold" href="#">REDIS AIRPORTS</a>
        <div class="d-flex gap-2 w-50">
            <input class="form-control" type="search" placeholder="Buscar por código IATA (ej: GKA)..." id="buscador">
            <button class="btn btn-warning fw-bold" id="btn-popular">TOP POPULARES</button>
        </div>
    </div>
</nav>

<div class="container-fluid mt-3">
    <div class="row" style="height: calc(100vh - 90px);">
        <div class="col-md-9 h-100">
            <div id="map" class="w-100 h-100 rounded shadow border border-secondary" style="background: #222;"></div>
        </div>
        <div class="col-md-3 h-100 overflow-auto">
            <div id="panel-popular" class="card bg-dark text-white p-3 shadow d-none">
                <h5 class="fw-bold border-bottom pb-2 text-warning">Ranking Popularidad (Redis)</h5>
                <ol id="lista-popular" class="list-group list-group-numbered bg-transparent"></ol>
            </div>
        </div>
    </div>
</div>
`

const map = L.map('map').setView([-34.6037, -58.3816], 3) 

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO'
}).addTo(map)

const markersGroup = L.markerClusterGroup()
map.addLayer(markersGroup)

// Diccionario en memoria para asociar códigos IATA con sus objetos marcadores de Leaflet rápidamente
const marcadoresIndex = {}
const apiURL = 'http://localhost:5000/airports' // Cambiado a /airports directo según la consigna

async function cargarMapa() {
    try {
        const res = await fetch(apiURL)
        const aeropuertos = await res.json()
        
        markersGroup.clearLayers()
        
        aeropuertos.forEach(a => {
            if (a.lat && a.lng) {
                const marker = L.marker([a.lat, a.lng])
                
                // Guardamos la referencia del marcador indexado por su código IATA
                marcadoresIndex[a.iata_faa.toUpperCase()] = marker
                
                marker.on('click', () => verDetalleYVisita(a.iata_faa, marker))
                markersGroup.addLayer(marker)
            }
        })
    } catch (e) {
        console.error("Error cargando marcadores:", e)
    }
}

async function verDetalleYVisita(iata, markerObj = null) {
    try {
        const res = await fetch(`${apiURL}/${iata}`)
        if (!res.ok) return;
        const a = await res.json()
        
        const popupContenido = `
            <div class="text-dark" style="min-width: 200px;">
                <h6 class="fw-bold text-primary mb-1">${a.name}</h6>
                <p class="my-1"><strong>IATA:</strong> <span class="badge bg-dark">${a.iata_faa}</span></p>
                <p class="my-1"><strong>Ciudad:</strong> ${a.city}</p>
                <p class="my-1"><strong>Altitud:</strong> ${a.alt} ft</p>
                <p class="my-1"><strong>Zona Horaria:</strong> ${a.tz}</p>
                <button class="btn btn-xs btn-danger w-100 mt-2 text-white fw-bold" id="pop-btn-${a.iata_faa}">🔍 Buscar Cercanos (300km)</button>
            </div>
        `;

        if (markerObj) {
            markerObj.bindPopup(popupContenido).openPopup()
            // Escuchamos el click del botón adentro del popup una vez que se renderiza en el mapa
            setTimeout(() => {
                const btn = document.getElementById(`pop-btn-${a.iata_faa}`)
                if (btn) btn.onclick = () => buscarCercanos(a.lat, a.lng)
            }, 100);
        }
    } catch (e) {
        console.error("Error al traer detalle:", e)
    }
}

async function buscarCercanos(lat, lng) {
    try {
        const res = await fetch(`${apiURL}/nearby?lat=${lat}&lng=${lng}&radius=300`)
        const cercanos = await res.json()
        map.setView([lat, lng], 7)
        alert(`Redis GEO detectó ${cercanos.length} aeropuertos en un radio de 300km.`);
    } catch (e) {
        console.error("Error buscando cercanos:", e)
    }
}

async function cargarRankingPopularidad() {
    try {
        const res = await fetch(`${apiURL}/popular`)
        const populares = await res.json()
        
        const lista = document.getElementById('lista-popular')
        lista.innerHTML = ''
        
        populares.forEach(a => {
            const li = document.createElement('li')
            li.className = 'list-group-item d-flex justify-content-between align-items-start bg-secondary text-white mb-1 rounded border-0'
            li.innerHTML = `
                <div class="ms-2 me-auto">
                    <div class="fw-bold">${a.iata_faa}</div>
                    <small>${a.name.slice(0,20)}...</small>
                </div>
                <span class="badge bg-warning text-dark fw-bold rounded-pill">${a.visitas}</span>
            `;
            lista.appendChild(li)
        })
        
        document.getElementById('panel-popular').classList.remove('d-none')
    } catch (e) {
        console.error("Error al cargar ranking:", e)
    }
}

// BUSCADOR CORREGIDO (.toUpperCase())
document.getElementById('buscador').onkeypress = async (e) => {
    if (e.key === 'Enter') {
        const iata = e.target.value.trim().toUpperCase(); // <-- CORREGIDO AQUÍ
        if (iata) {
            const marker = marcadoresIndex[iata]
            if (marker) {
                // Si Leaflet agrupó el marcador en un cluster, lo expande automáticamente para enfocarlo
                markersGroup.zoomToShowLayer(marker, () => {
                    marker.openPopup()
                    verDetalleYVisita(iata, marker)
                })
            } else {
                alert(`El código IATA "${iata}" no existe en las bases de datos.`);
            }
        }
    }
}

document.getElementById('btn-popular').onclick = () => cargarRankingPopularidad()

cargarMapa()