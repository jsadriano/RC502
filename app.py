from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

# Global state to store car and camera values (simulating the hardware state)
# In a real scenario, this would interface with GPIO or other hardware libraries.
car_state = {
    'speed': 0,      # -1.0 to 1.0
    'steering': 0    # -1.0 (left) to 1.0 (right)
}

camera_state = {
    'pan': 0,        # -1.0 (left) to 1.0 (right)
    'tilt': 0        # -1.0 (down) to 1.0 (up)
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/car', methods=['POST'])
def control_car():
    global car_state
    data = request.json
    # Update state based on received command
    # Expected keys: 'action' (forward, backward, left, right, stop) or direct values
    # For this implementation, let's assume we receive direct control values or deltas
    
    # Simple protocol: {"speed": 0.5, "steering": 0.0}
    if 'speed' in data:
        car_state['speed'] = float(data['speed'])
    if 'steering' in data:
        car_state['steering'] = float(data['steering'])
        
    print(f"Car Control: {car_state}")
    return jsonify(car_state)

@app.route('/api/camera', methods=['POST'])
def control_camera():
    global camera_state
    data = request.json
    
    # Simple protocol: {"pan": 0.1, "tilt": -0.1}
    if 'pan' in data:
        camera_state['pan'] = float(data['pan'])
    if 'tilt' in data:
        camera_state['tilt'] = float(data['tilt'])

    print(f"Camera Control: {camera_state}")
    return jsonify(camera_state)

@app.route('/api/state', methods=['GET'])
def get_state():
    return jsonify({
        'car': car_state,
        'camera': camera_state
    })

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)
