import json
from pymongo import MongoClient
import redis

def importar_datos():
    print("Iniciando importación de aeropuertos en MongoDB y Redis...")

    mongo_client = MongoClient('mongodb://mongo-db:27017/')
    db = mongo_client.airport_db
    collection = db.airports

    redis_geo = redis.Redis(host='redis-geo', port=6379, decode_responses=True)
    redis_pop = redis.Redis(host='redis-pop', port=6379, decode_responses=True)

    collection.delete_many({})
    redis_geo.delete('airports-geo')
    redis_pop.delete('airport_popularity')

    try:
        with open('airports.json', 'r', encoding='utf-8') as f:
            contenido = f.read()
        
        # Reemplazar saltos de línea y espacios
        contenido = contenido.replace('\n', '').replace('   ', '').replace('  ', '')
        
        # Agregar comas entre objetos JSON: }{ -> },{
        contenido = contenido.replace('}{', '},{')
        
        # Envolverlo en un array
        if not contenido.strip().startswith('['):
            contenido = '[' + contenido + ']'
        
        registros = json.loads(contenido)

        aeropuertos_a_insertar = []
        for data in registros:
            if not data or 'iata_faa' not in data or not data.get('iata_faa'):
                continue
            try:
                lat = float(data['lat'])
                lng = float(data['lng'])
            except (TypeError, ValueError):
                continue

            aeropuertos_a_insertar.append(data)
            redis_geo.geoadd('airports-geo', (lng, lat, data['iata_faa']))

        if aeropuertos_a_insertar:
            collection.insert_many(aeropuertos_a_insertar)
            print(f"Cargados {len(aeropuertos_a_insertar)} aeropuertos en MongoDB y Redis GEO.")
        else:
            print("No se encontraron aeropuertos válidos para cargar.")

    except json.JSONDecodeError:
        print("Error: el archivo airports.json no es JSON válido.")
    except Exception as e:
        print(f"Error crítico al leer el archivo: {e}")

if __name__ == '__main__':
    importar_datos()
