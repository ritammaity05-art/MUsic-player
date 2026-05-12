// --- Three.js Setup ---
const canvasContainer = document.getElementById('canvas-container');

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050510, 0.02);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 15, 30);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
canvasContainer.appendChild(renderer.domElement);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0x222222);
scene.add(ambientLight);

const pointLight = new THREE.PointLight(0x00f0ff, 1, 100);
pointLight.position.set(0, 20, 0);
scene.add(pointLight);

// --- 3D Visualizer Objects ---
const bars = [];
const numBars = 128; // Circular arrangement
const radius = 12;

// Central pulsing sphere
const sphereGeo = new THREE.SphereGeometry(3, 32, 32);
const sphereMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x002244,
    roughness: 0.1,
    metalness: 0.8,
    wireframe: true // Cyberspace aesthetic
});
const centerSphere = new THREE.Mesh(sphereGeo, sphereMat);
scene.add(centerSphere);

const barGeometry = new THREE.BoxGeometry(0.5, 1, 0.5);
const barMaterial = new THREE.MeshStandardMaterial({
    color: 0xff00ff,
    emissive: 0x220044,
    roughness: 0.2,
    metalness: 0.8
});

for (let i = 0; i < numBars; i++) {
    const angle = (i / numBars) * Math.PI * 2;
    const mesh = new THREE.Mesh(barGeometry, barMaterial.clone());
    
    // Position in a circle
    mesh.position.x = Math.cos(angle) * radius;
    mesh.position.z = Math.sin(angle) * radius;
    
    // Rotate so they face outward from the center
    mesh.rotation.y = -angle;
    
    scene.add(mesh);
    bars.push(mesh);
}

// Add a glowing floating particle field
const particlesGeo = new THREE.BufferGeometry();
const particleCount = 600;
const posArray = new Float32Array(particleCount * 3);
for(let i=0; i < particleCount * 3; i++) {
    posArray[i] = (Math.random() - 0.5) * 80; // Spread out
}
particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
const particlesMat = new THREE.PointsMaterial({
    size: 0.15,
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.6
});
const particlesMesh = new THREE.Points(particlesGeo, particlesMat);
scene.add(particlesMesh);

// --- Web Audio API Setup ---
let audioContext;
let analyser;
let dataArray;
let isUsingMic = false;
const audioElement = document.getElementById('audio-element');

async function initAudio(useMic = false) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (!analyser) {
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
    }
    const bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);
    
    if (useMic) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            isUsingMic = true;
            isPlaying = true;
            updatePlayState();
        } catch (err) {
            console.error("Microphone access denied:", err);
            alert("Microphone access is needed for this feature!");
        }
    } else {
        const source = audioContext.createMediaElementSource(audioElement);
        source.connect(analyser);
        analyser.connect(audioContext.destination);
    }
}

// --- UI Interaction Logic ---
const startBtn = document.getElementById('start-btn');
const startOverlay = document.getElementById('start-overlay');
const playerUI = document.getElementById('player-ui');
const playPauseBtn = document.getElementById('play-pause-btn');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const vinyl = document.getElementById('vinyl');

let isPlaying = false;

function hideOverlay() {
    startOverlay.style.opacity = '0';
    setTimeout(() => {
        startOverlay.style.display = 'none';
        playerUI.classList.remove('hidden');
    }, 500);
}

startBtn.addEventListener('click', () => {
    hideOverlay();
    initAudio(false);
    
    // Attempt to play
    audioElement.play().then(() => {
        isPlaying = true;
        updatePlayState();
    }).catch(err => {
        console.error("Audio playback failed:", err);
        alert("Please make sure you have an audio.mp3 file in the folder.");
    });
});

const micBtn = document.getElementById('mic-btn');
if (micBtn) {
    micBtn.addEventListener('click', () => {
        hideOverlay();
        initAudio(true);
    });
}

playPauseBtn.addEventListener('click', () => {
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
    
    if (isUsingMic) {
        isPlaying = !isPlaying;
    } else {
        if (isPlaying) {
            audioElement.pause();
        } else {
            audioElement.play();
        }
        isPlaying = !isPlaying;
    }
    updatePlayState();
});

function updatePlayState() {
    if (isPlaying) {
        iconPlay.style.display = 'none';
        iconPause.style.display = 'block';
        vinyl.classList.add('spinning');
        vinyl.style.animationPlayState = 'running';
    } else {
        iconPlay.style.display = 'block';
        iconPause.style.display = 'none';
        vinyl.style.animationPlayState = 'paused';
    }
}

// --- Animation Loop ---
const clock = new THREE.Clock();
let targetCameraY = 15;

function animate() {
    requestAnimationFrame(animate);
    
    const time = clock.getElapsedTime();

    // Slowly rotate camera and particles for dynamic feel
    camera.position.x = Math.sin(time * 0.1) * 35;
    camera.position.z = Math.cos(time * 0.1) * 35;
    camera.position.y += (targetCameraY - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    particlesMesh.rotation.y = time * 0.05;
    centerSphere.rotation.x += 0.005;
    centerSphere.rotation.y += 0.005;

    // Audio Visualizer Logic
    if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
        
        let avgBass = 0;

        // Map frequency data to bars
        for (let i = 0; i < bars.length; i++) {
            // Distribute frequency evenly, avoiding very high empty ranges
            const dataIndex = Math.floor(i * (dataArray.length / bars.length) * 0.7); 
            const value = dataArray[dataIndex];
            
            // Gather bass average for the center sphere
            if (i < 10) avgBass += value;

            // Map value (0-255) to scale (1-18)
            const scaleY = Math.max(0.1, (value / 255) * 18);
            
            // Smoothly interpolate scale (ease out)
            bars[i].scale.y += (scaleY - bars[i].scale.y) * 0.2;
            bars[i].position.y = (bars[i].scale.y / 2) - 0.5;

            const intensity = value / 255;
            
            // Each bar gets its own unique meaning (color hue) based on its frequency position!
            const hue = i / bars.length; 
            const lightness = 0.2 + (intensity * 0.4);
            
            bars[i].material.color.setHSL(hue, 1.0, lightness);
            bars[i].material.emissive.setHSL(hue, 1.0, intensity * 0.8);
        }
        
        // Pulse center sphere
        avgBass = avgBass / 10;
        const sphereScale = 1 + (avgBass / 255) * 1.5;
        centerSphere.scale.set(sphereScale, sphereScale, sphereScale);
        
        // Dynamically change sphere color based on bass
        centerSphere.material.emissive.setRGB((avgBass/255)*0.8, 0.1, (avgBass/255)*0.5);
        
        // Dynamic camera based on bass hits
        if (avgBass > 210) {
            targetCameraY = 12 + Math.random() * 6; // Jitter camera slightly
        } else {
            targetCameraY = 20; // Float back up
        }

    } else {
        // Idle animation
        for (let i = 0; i < bars.length; i++) {
            const angle = (i / bars.length) * Math.PI * 2;
            const scaleY = Math.sin(time * 3 + angle * 4) * 2 + 3;
            
            bars[i].scale.y += (scaleY - bars[i].scale.y) * 0.1;
            bars[i].position.y = (bars[i].scale.y / 2) - 0.5;
            
            const hue = i / bars.length;
            bars[i].material.color.setHSL(hue, 1.0, 0.2);
            bars[i].material.emissive.setHSL(hue, 1.0, 0.1);
        }
        
        centerSphere.scale.set(1, 1, 1);
        targetCameraY = 15;
    }

    renderer.render(scene, camera);
}

// --- Window Resize ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start loop
animate();
