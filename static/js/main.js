// Three.js Setup
const container = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Sky blue
scene.fog = new THREE.Fog(0x87CEEB, 10, 50);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040); // Soft white light
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -20;
dirLight.shadow.camera.left = -20;
dirLight.shadow.camera.right = 20;
scene.add(dirLight);

// Ground
const groundGeometry = new THREE.PlaneGeometry(100, 100);
const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x228B22 }); // Forest Green
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grid Helper
const gridHelper = new THREE.GridHelper(100, 50);
scene.add(gridHelper);

// Car
const carGeometry = new THREE.BoxGeometry(1, 0.5, 2);
const carMaterial = new THREE.MeshStandardMaterial({ color: 0xff0000 });
const car = new THREE.Mesh(carGeometry, carMaterial);
car.position.y = 0.25;
car.castShadow = true;
car.receiveShadow = true;
scene.add(car);

// Attach Camera to Car
// Position camera slightly above and behind the car center, or "inside" for FPV
// User requested "camera attached to front of car occupying whole screen"
// So let's put it right at the front
camera.position.set(0, 0.5, 0.8); // Slightly up and forward
car.add(camera);

// Obstacles
function createObstacle(x, z) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
}

// Create some random obstacles
for (let i = 0; i < 20; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    // Avoid spawning too close to center
    if (Math.abs(x) > 5 || Math.abs(z) > 5) {
        createObstacle(x, z);
    }
}

// Resize Handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Input Handling ---

const state = {
    speed: 0,
    steering: 0,
    camPan: 0,
    camTilt: 0
};

function setupJoystick(zoneId, stickId, onUpdate) {
    const zone = document.getElementById(zoneId);
    const stick = document.getElementById(stickId);
    const maxDist = 40; // Max movement radius in pixels

    let active = false;
    let startX = 0;
    let startY = 0;

    function handleStart(clientX, clientY) {
        active = true;
        startX = clientX;
        startY = clientY;
        stick.style.transition = 'none';
    }

    function handleMove(clientX, clientY) {
        if (!active) return;

        let dx = clientX - startX;
        let dy = clientY - startY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > maxDist) {
            const ratio = maxDist / dist;
            dx *= ratio;
            dy *= ratio;
        }

        stick.style.transform = `translate(${dx}px, ${dy}px)`;

        // Normalize to -1 to 1
        const xVal = dx / maxDist;
        const yVal = -dy / maxDist; // Invert Y so up is positive

        onUpdate(xVal, yVal);
    }

    function handleEnd() {
        active = false;
        stick.style.transition = 'transform 0.1s ease-out';
        stick.style.transform = `translate(0px, 0px)`;
        onUpdate(0, 0);
    }

    // Mouse Events
    zone.addEventListener('mousedown', e => handleStart(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => handleMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', handleEnd);

    // Touch Events
    zone.addEventListener('touchstart', e => {
        e.preventDefault();
        const touch = e.touches[0];
        handleStart(touch.clientX, touch.clientY);
    });
    zone.addEventListener('touchmove', e => {
        e.preventDefault();
        // Find the touch that started here? Or just take the first one in this zone?
        // Simple approach: just take the first changed touch
        const touch = e.changedTouches[0];
        handleMove(touch.clientX, touch.clientY);
    });
    zone.addEventListener('touchend', handleEnd);
}

// Left Stick: Car Control (Y=Speed, X=Steering)
setupJoystick('left-controls', 'stick-left', (x, y) => {
    state.steering = x * 0.05; // Rotation speed
    state.speed = y * 0.2;      // Movement speed

    // Send to backend
    sendCarControl(y, x);
});

// Right Stick: Camera Control (Y=Tilt, X=Pan)
setupJoystick('right-controls', 'stick-right', (x, y) => {
    // Direct mapping to rotation
    state.camPan = x * -1.0; // Invert for natural feel?
    state.camTilt = y * 1.0;

    // Send to backend
    sendCameraControl(x, y);
});

// --- Keyboard Controls ---
const keyState = {
    w: false, a: false, s: false, d: false,
    ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false
};

window.addEventListener('keydown', (e) => {
    if (keyState.hasOwnProperty(e.key)) {
        keyState[e.key] = true;
    }
});

window.addEventListener('keyup', (e) => {
    if (keyState.hasOwnProperty(e.key)) {
        keyState[e.key] = false;
    }
});

function handleKeyboardInput() {
    // Car Controls (WASD)
    let speed = 0;
    let steering = 0;
    let carKeysPressed = false;

    if (keyState.w) { speed += 1.0; carKeysPressed = true; }
    if (keyState.s) { speed -= 1.0; carKeysPressed = true; }
    if (keyState.a) { steering -= 1.0; carKeysPressed = true; }
    if (keyState.d) { steering += 1.0; carKeysPressed = true; }

    if (carKeysPressed) {
        state.speed = speed;
        state.steering = steering;
        sendCarControl(speed, steering);
        handleKeyboardInput.wasCarUsingKeys = true;
    } else if (handleKeyboardInput.wasCarUsingKeys) {
        // Keys just released
        state.speed = 0;
        state.steering = 0;
        sendCarControl(0, 0);
        handleKeyboardInput.wasCarUsingKeys = false;
    }

    // Camera Controls (Arrows)
    let pan = 0;
    let tilt = 0;
    let camKeysPressed = false;

    if (keyState.ArrowLeft) { pan += 1.0; camKeysPressed = true; }
    if (keyState.ArrowRight) { pan -= 1.0; camKeysPressed = true; }
    if (keyState.ArrowUp) { tilt += 1.0; camKeysPressed = true; }
    if (keyState.ArrowDown) { tilt -= 1.0; camKeysPressed = true; }

    if (camKeysPressed) {
        state.camPan = pan * -1.0;
        state.camTilt = tilt * 1.0;
        sendCameraControl(pan, tilt);
        handleKeyboardInput.wasCamUsingKeys = true;
    } else if (handleKeyboardInput.wasCamUsingKeys) {
        // Keys just released
        state.camPan = 0;
        state.camTilt = 0;
        sendCameraControl(0, 0);
        handleKeyboardInput.wasCamUsingKeys = false;
    }
}
// Initialize static flags
handleKeyboardInput.wasCarUsingKeys = false;
handleKeyboardInput.wasCamUsingKeys = false;

// --- Networking ---
// Throttle requests to avoid flooding
let lastCarSend = 0;
let lastCamSend = 0;
const throttleMs = 100;

function sendCarControl(speed, steering) {
    const now = Date.now();
    if (now - lastCarSend < throttleMs && (speed !== 0 || steering !== 0)) return;
    lastCarSend = now;

    fetch('/api/car', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speed: speed, steering: steering })
    }).catch(err => console.error(err));
}

function sendCameraControl(pan, tilt) {
    const now = Date.now();
    if (now - lastCamSend < throttleMs && (pan !== 0 || tilt !== 0)) return;
    lastCamSend = now;

    fetch('/api/camera', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pan: pan, tilt: tilt })
    }).catch(err => console.error(err));
}

// --- Game Loop ---

function animate() {
    requestAnimationFrame(animate);

    handleKeyboardInput();

    // Update Car Physics (Simple)
    car.rotation.y -= state.steering;
    car.translateZ(-state.speed); // Move forward relative to rotation

    // Update Camera
    // We want the camera to look around, but stay attached to car
    // Camera is child of car, so rotation is local
    // Limit tilt
    camera.rotation.y = state.camPan;
    camera.rotation.x = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, state.camTilt));

    renderer.render(scene, camera);
}

animate();
