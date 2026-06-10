from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient
import redis

app = Flask(__name__)
CORS(app)

mongo_client = MongoClient('mongodb://mongo-db:27017/')
db = mongo_client.airport_db
collection = db.airports

redis_geo = redis.Redis(host='redis-geo', port=6379, decode_responses=True)
redis_pop = redis.Redis(host='redis-pop', port=6379, decode_responses=True)

@app.route('/airports', methods=['GET'])
def get_airports():
    airports = list(collection.find({}, {'_id': 0}))
    return jsonify(airports), 200

@app.route('/airports', methods=['POST'])
def create_airport():
    data = request.json
    iata = data.get('iata_faa')
    if not iata:
        return jsonify({"error": "El código iata_faa es obligatorio"}), 400
    if collection.find_one({"iata_faa": iata}):
        return jsonify({"error": "El aeropuerto ya existe"}), 400

    collection.insert_one(data.copy())
    redis_geo.geoadd('airports-geo', (float(data['lng']), float(data['lat']), iata))
    return jsonify({"status": "success"}), 201

@app.route('/airports/nearby', methods=['GET'])
def get_nearby_airports():
    lat = request.args.get('lat')
    lng = request.args.get('lng')
    radius = request.args.get('radius', default=100, type=int)
    if not lat or not lng:
        return jsonify({"error": "Faltan parámetros"}), 400
    try:
        nearby_members = redis_geo.geosearch(
            name='airports-geo', longitude=float(lng), latitude=float(lat), radius=radius, unit='km', withdist=True
        )
        resultado = []
        for item in nearby_members:
            code, distance = item[0], item[1]
            airport_data = collection.find_one({"iata_faa": code}, {'_id': 0})
            if airport_data:
                airport_data['distancia_km'] = round(distance, 2)
                resultado.append(airport_data)
        return jsonify(resultado), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/airports/popular', methods=['GET'])
def get_popular_airports():
    popular_list = redis_pop.zrevrange('airport_popularity', 0, 9, withscores=True)
    resultado = []
    for item in popular_list:
        code, score = item[0], item[1]
        airport_data = collection.find_one({"iata_faa": code}, {'_id': 0})
        if airport_data:
            airport_data['visitas'] = int(score)
            resultado.append(airport_data)
    return jsonify(resultado), 200

@app.route('/airports/<iata_code>', methods=['GET'])
def get_airport(iata_code):
    iata_code = iata_code.upper()
    airport = collection.find_one({"iata_faa": iata_code}, {'_id': 0})
    if not airport:
        return jsonify({"error": "No encontrado"}), 404

    redis_pop.zincrby('airport_popularity', 1, iata_code)
    if redis_pop.ttl('airport_popularity') == -1:
        redis_pop.expire('airport_popularity', 86400)

    return jsonify(airport), 200

@app.route('/airports/<iata_code>', methods=['PUT'])
def update_airport(iata_code):
    iata_code = iata_code.upper()
    data = request.json
    result = collection.update_one({"iata_faa": iata_code}, {"$set": data})
    if result.matched_count == 0:
        return jsonify({"error": "No encontrado"}), 404

    if 'lat' in data or 'lng' in data:
        airport_updated = collection.find_one({"iata_faa": iata_code})
        if airport_updated and 'lat' in airport_updated and 'lng' in airport_updated:
            redis_geo.geoadd('airports-geo', (float(airport_updated['lng']), float(airport_updated['lat']), iata_code))

    return jsonify({"status": "success"}), 200

@app.route('/airports/<iata_code>', methods=['DELETE'])
def delete_airport(iata_code):
    iata_code = iata_code.upper()
    result = collection.delete_one({"iata_faa": iata_code})
    if result.deleted_count == 0:
        return jsonify({"error": "No encontrado"}), 404

    redis_geo.zrem('airports-geo', iata_code)
    redis_pop.zrem('airport_popularity', iata_code)
    return jsonify({"status": "success"}), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
