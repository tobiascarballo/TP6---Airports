import json
from pymongo import MongoClient
import redis

def importar_datos():
    print("Iniciando importación masiva analizando bloques de objetos...")
    
    # 1. Conexiones
    mongo_client = MongoClient('mongodb://mongo-db:27017/')
    db = mongo_client.airport_db
    collection = db.airports
    
    redis_client = redis.Redis(host='redis-cache', port=6379, decode_responses=True)
    
    # Limpieza previa
    collection.delete_many({})
    redis_client.delete('airports-geo')
    redis_client.delete('airport_popularity')
    
    aeropuertos_a_insertar = []

    # 2. Leer todo el contenido y extraer los JSON independientes
    try:
        with open('airports.json', 'r', encoding='utf-8') as f:
            contenido = f.read()

        # Usamos un decodificador iterativo nativo de Python para cazar objetos sueltos
        decoder = json.JSONDecoder()
        posicion = 0
        contenido_limpio = contenido.strip()
        
        while posicion < len(contenido_limpio):
            # Buscamos el próximo inicio de un objeto JSON
            try:
                # Quitamos espacios en blanco previos
                while posicion < len(contenido_limpio) and contenido_limpio[posicion].isspace():
                    posicion += 1
                
                if posicion >= len(contenido_limpio):
                    break
                
                # Intentamos decodificar el objeto que arranca en la posición actual
                data, indice_final = decoder.raw_decode(contenido_limpio, posicion)
                posicion = indice_final
                
                # Validamos y agregamos el objeto obtenido
                if 'iata_faa' in data and data['iata_faa']:
                    aeropuertos_a_insertar.append(data)
                    
                    # Carga en Redis GEO (Longitud, Latitud, Miembro)
                    redis_client.geoadd('airports-geo', (float(data['lng']), float(data['lat']), data['iata_faa']))
                    
            except json.JSONDecodeError:
                # Si hay algún caracter extraño o coma entre objetos, avanzamos uno y seguimos
                posicion += 1
            except Exception as e:
                posicion += 1

        # 3. Guardar en bloque dentro de MongoDB
        if aeropuertos_a_insertar:
            collection.insert_many(aeropuertos_a_insertar)
            print(f"\n¡Éxito total! Se procesaron y cargaron {len(aeropuertos_a_insertar)} aeropuertos en MongoDB y Redis GEO.")
        else:
            print("\nError: No se pudieron extraer registros válidos del archivo.")

    except Exception as e:
        print(f"\nError crítico al leer el archivo: {e}")

if __name__ == '__main__':
    importar_datos()