# 🌍 TP6 - Aeropuertos: Redis GEO + Popularidad + Mapa Leaflet

Aplicación full-stack para visualizar y analizar 5,881 aeropuertos mundiales usando **MongoDB**, **Redis GEO** (geolocalización), **Redis Popularidad** (ranking de visitas) y **Leaflet** con clustering de marcadores.

## 📋 Requisitos

- **Docker** y **Docker Compose** instalados
- Puertos disponibles: `5000` (backend), `8080` (frontend), `6379` (Redis GEO), `6380` (Redis Popularidad), `27017` (MongoDB)

## 🚀 Inicio Rápido

### 1. Levantar los servicios con Docker Compose

```bash
cd TP6-Aeropuertos
docker compose up -d
```

**Servicios que se inician:**
- `aeropuerto-mongo` → MongoDB en puerto 27017
- `aeropuerto-redis-geo` → Redis GEO en puerto 6379
- `aeropuerto-redis-pop` → Redis Popularidad en puerto 6380
- `aeropuerto-backend` → API Flask en puerto 5000
- `aeropuerto-frontend` → Nginx + Vite en puerto 8080

### 2. Cargar datos de aeropuertos

Una vez que el backend esté corriendo:

```bash
docker exec -it aeropuerto-backend python seed.py
```

**Salida esperada:**
```
Iniciando importación de aeropuertos en MongoDB y Redis...
Cargados 5881 aeropuertos en MongoDB y Redis GEO.
```

### 3. Acceder a la aplicación

**Frontend:** http://localhost:8080  
**Backend API:** http://localhost:5000/airports

---

## 🎯 Características TP6

### 📍 Redis GEO - Búsqueda por proximidad

- **Endpoint:** `GET /airports/nearby?lat=X&lng=Y&radius=km`
- Utiliza `GEOSEARCH` de Redis para encontrar aeropuertos en un radio
- Ejemplo: Aeropuertos a 100 km de Buenos Aires (-34.6037, -58.3816)

### 📊 Redis Popularidad - Ranking de visitas

- **Endpoint:** `GET /airports/popular`
- Usa `ZSET` en Redis para mantener contadores de visitas
- Cada clic en un marcador del mapa incrementa el contador con `ZINCRBY`
- Devuelve top 10 aeropuertos más visitados

### 🗺️ Interfaz Leaflet con Clustering

- Mapa interactivo centrado en Buenos Aires (zoom inicial: 3)
- Markers con clusters automáticos que se expanden al hacer zoom
- Popups con información del aeropuerto al hacer clic
- Búsqueda por código IATA (ej: EZE, JFK, LHR)

---

## 📡 API REST Endpoints

### Listar todos los aeropuertos
```bash
GET /airports?limit=10
```

### Obtener detalles de un aeropuerto
```bash
GET /airports/EZE
```
Incrementa automáticamente la popularidad.

### Búsqueda por proximidad (Redis GEO)
```bash
GET /airports/nearby?lat=-34.6037&lng=-58.3816&radius=100
```
Parámetros:
- `lat`: latitud
- `lng`: longitud
- `radius`: radio en km

### Ranking de popularidad
```bash
GET /airports/popular
```
Devuelve top 10 aeropuertos más visitados.

### Crear nuevo aeropuerto
```bash
POST /airports
Content-Type: application/json

{
	"name": "New Airport",
	"city": "Location",
	"iata_faa": "NEW",
	"icao": "NEWW",
	"lat": -34.6037,
	"lng": -58.3816,
	"alt": 20,
	"tz": "America/Argentina/Buenos_Aires"
}
```

### Actualizar aeropuerto
```bash
PUT /airports/EZE
Content-Type: application/json

{
	"name": "Ministro Pistarini - Updated"
}
```

### Eliminar aeropuerto
```bash
DELETE /airports/EZE
```

---

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│                  Frontend (Nginx + Vite)                    │
│              http://localhost:8080                          │
│        ├─ Leaflet.js v1.9.4 (Mapa)                          │
│        ├─ Leaflet MarkerCluster (Clustering)                │
│        └─ Custom Dark Theme CSS                             │
└──────────────────────┬──────────────────────────────────────┘
											 │ API REST
┌──────────────────────▼──────────────────────────────────────┐
│            Backend Flask (Python 3.9)                       │
│           http://localhost:5000                             │
│    ├─ Conecta a MongoDB (persistencia)                      │
│    ├─ Conecta a Redis GEO (geolocalización)                 │
│    └─ Conecta a Redis Popularidad (ranking)                 │
└──┬──────────────────┬──────────────────────┬────────────────┘
	 │                  │                      │
	 ▼                  ▼                      ▼
MongoDB            Redis GEO             Redis Popularidad
:27017             :6379                 :6380
(5881 docs)        (GEOADD/GEOSEARCH)    (ZSET)
```

---

## 📦 Dependencias

### Backend
- Flask 3.0
- flask-cors
- pymongo
- redis

### Frontend
- Vite 8.0
- Leaflet 1.9.4
- Leaflet.MarkerCluster 1.5.3

### Infraestructura
- MongoDB 7.0+
- Redis 7.0+
- Docker & Docker Compose

---

## 🔧 Desarrollo Local (sin Docker)

### Backend con Venv

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py  # Corre en http://localhost:5000
```

### Frontend con Vite

```bash
cd frontend
npm install
npm run dev  # Corre en http://localhost:5173
```

**Nota:** Requiere MongoDB y Redis ejecutándose localmente o en contenedores.

---

## 🐳 Gestión de Contenedores

### Ver logs
```bash
docker compose logs -f backend
docker compose logs -f frontend
```

### Detener servicios
```bash
docker compose down
```

### Detener y eliminar volúmenes (borrar datos)
```bash
docker compose down -v
```

### Reconstruir imágenes
```bash
docker compose up -d --build
```

---

## 🎨 Diseño Visual

- **Tema:** Oscuro elegante con acentos cyan/azul
- **Colores:**
	- Background: `#08101a`
	- Acento primario: `#22d3ee` (Cyan)
	- Acento secundario: `#0ea5e9` (Azul)
	- Texto: `#f8fafc`
- **Tipografía:** Inter, system-ui
- **Responsive:** Adapta a 960px y 640px

---

## 📝 Estructura de Archivos

```
TP6-Aeropuertos/
├── docker-compose.yml       # Orquestación de servicios
├── backend/
│   ├── app.py              # API Flask principal
│   ├── seed.py             # Script para cargar datos
│   ├── airports.json       # Dataset de 5881 aeropuertos
│   ├── requirements.txt     # Dependencias Python
│   └── Dockerfile          # Build backend
├── frontend/
│   ├── index.html          # Entrada HTML
│   ├── package.json        # Dependencias Node
│   ├── src/
│   │   ├── main.js         # Lógica principal (Leaflet, API)
│   │   └── style.css       # Estilos oscuros personalizados
│   ├── Dockerfile          # Build multietapa (Node + Nginx)
│   └── nginx.conf          # Configuración Nginx
└── README.md               # Este archivo
```

---

## 🐛 Solución de Problemas

### Error: "No se pueden conectar a MongoDB/Redis"
```bash
docker compose ps  # Verificar que los servicios estén corriendo
docker compose logs mongo-db  # Ver logs de MongoDB
```

### Error: "Puerto ya en uso"
```bash
# Cambiar puerto en docker-compose.yml y luego:
docker compose up -d
```

### API retorna error 500
```bash
docker compose logs aeropuerto-backend
# Verificar que seed.py haya cargado los datos
docker exec -it aeropuerto-backend python seed.py
```

### Frontend sin cargar
```bash
# Limpiar cache del navegador (Ctrl+Shift+Del)
# O acceder en incógnito
curl http://localhost:8080  # Verificar que Nginx responda
```

---

## ✅ Checklist de Funcionalidad

- [x] MongoDB almacena 5881 aeropuertos
- [x] Redis GEO indexa coordenadas para búsqueda por proximidad
- [x] Redis Popularidad mantiene ranking de visitas con ZSET
- [x] API REST con CRUD completo
- [x] Mapa Leaflet con clustering de marcadores
- [x] Búsqueda por IATA funcionando
- [x] Popups con información del aeropuerto
- [x] Contador de popularidad en tiempo real
- [x] Tema oscuro elegante implementado
- [x] Responsive design (mobile, tablet, desktop)

---

## 📚 Referencias

- [Leaflet.js Documentation](https://leafletjs.com/)
- [Redis GEO Commands](https://redis.io/commands/?group=geo)
- [Flask Documentation](https://flask.palletsprojects.com/)
- [MongoDB Documentation](https://docs.mongodb.com/)
- [Vite Documentation](https://vitejs.dev/)

---

## 👤 Autor

TP6 - Bases de Datos NoSQL (4to Año Sistemas)

## 📄 Licencia

Proyecto educativo

---

**Última actualización:** 2025-06-10  
**Versión:** 1.0 - Full Stack Completo

## Ejecución con Docker Compose
1. Levantar los servicios:

```bash
docker compose up --build -d
```

2. Cargar los datos desde el contenedor backend:

```bash
docker exec -it aeropuerto-backend python seed.py
```

3. Abrir la app frontend en el navegador:

```text
http://localhost:8080
```

4. Ver la API en backend:

```text
http://localhost:5000/airports
```

## Ejecución local de frontend
Si prefieres usar el frontend con Vite localmente:

```bash
cd frontend
npm install
npm run dev
```

> El frontend en desarrollo consulta el backend en `http://localhost:5000/airports`.

## Notas importantes
- `seed.py` carga `airports.json` en MongoDB y en Redis GEO.
- `GET /airports/{iata_code}` incrementa la popularidad en `redis-pop`.
- `GET /airports/nearby?lat=..&lng=..&radius=km` responde usando Redis GEO.
- `GET /airports/popular` devuelve el ranking de aeropuertos más visitados.

## Limpieza
Para detener y borrar los servicios:

```bash
docker compose down
```
