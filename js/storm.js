/* ============================================================
   STORM SCENE
   Three.js background with procedural storm clouds, rain
   particles, and sky-level lightning flashes.
   ============================================================ */

class StormScene {
    constructor(canvas) {
        this.canvas = canvas;
        this.active = false;
        this.powerMode = false;
        this.intensity = 0;          // 0 → 1 smooth ramp
        this.flashIntensity = 0;     // for lightning sky flash
        this.clock = new THREE.Clock();

        this._initScene();
        this._initClouds();
        this._initRain();
        this._handleResize();
        window.addEventListener('resize', () => this._handleResize());
    }

    /* ----------------------------------------------------------
       SCENE SETUP
    ---------------------------------------------------------- */
    _initScene() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: false,
            alpha: true,
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x05050a, 1);

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x05050a, 0.0015);

        // Orthographic camera for fullscreen quad
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 10, 30);
        this.camera.lookAt(0, 10, 0);

        // Ambient light
        this.ambientLight = new THREE.AmbientLight(0x0a0a20, 0.3);
        this.scene.add(this.ambientLight);

        // Flash light (simulates lightning illumination)
        this.flashLight = new THREE.PointLight(0x4dc9f6, 0, 500);
        this.flashLight.position.set(0, 60, 10);
        this.scene.add(this.flashLight);
    }

    /* ----------------------------------------------------------
       PROCEDURAL CLOUDS (particle system)
    ---------------------------------------------------------- */
    _initClouds() {
        const count = 120;
        const positions = new Float32Array(count * 3);
        const opacities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3]     = (Math.random() - 0.5) * 200;   // x
            positions[i * 3 + 1] = 25 + Math.random() * 35;       // y (high up)
            positions[i * 3 + 2] = (Math.random() - 0.5) * 100 - 20;  // z
            opacities[i] = 0.15 + Math.random() * 0.35;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

        // Custom shader material for soft cloud puffs
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime:   { value: 0 },
                uFlash:  { value: 0 },
                uColor:  { value: new THREE.Color(0x1a1a2e) },
                uFlashColor: { value: new THREE.Color(0x4dc9f6) },
            },
            vertexShader: `
                attribute float opacity;
                varying float vOpacity;
                uniform float uTime;
                void main() {
                    vOpacity = opacity;
                    vec3 pos = position;
                    pos.x += sin(uTime * 0.05 + position.z * 0.1) * 2.0;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
                    gl_PointSize = 180.0 / gl_Position.w;
                }
            `,
            fragmentShader: `
                varying float vOpacity;
                uniform float uFlash;
                uniform vec3 uColor;
                uniform vec3 uFlashColor;
                void main() {
                    float dist = length(gl_PointCoord - 0.5);
                    if (dist > 0.5) discard;
                    float alpha = smoothstep(0.5, 0.0, dist) * vOpacity;
                    vec3 col = mix(uColor, uFlashColor, uFlash * 0.6);
                    gl_FragColor = vec4(col, alpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });

        this.clouds = new THREE.Points(geo, mat);
        this.scene.add(this.clouds);
    }

    /* ----------------------------------------------------------
       RAIN PARTICLE SYSTEM
    ---------------------------------------------------------- */
    _initRain() {
        this.rainCount = 3000;
        const positions = new Float32Array(this.rainCount * 3);
        this.rainSpeeds = new Float32Array(this.rainCount);

        for (let i = 0; i < this.rainCount; i++) {
            positions[i * 3]     = (Math.random() - 0.5) * 160;
            positions[i * 3 + 1] = Math.random() * 80;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
            this.rainSpeeds[i] = 0.4 + Math.random() * 0.6;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0x6688cc,
            size: 0.15,
            transparent: true,
            opacity: 0.35,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });

        this.rain = new THREE.Points(geo, mat);
        this.scene.add(this.rain);
    }

    /* ----------------------------------------------------------
       RESIZE HANDLER
    ---------------------------------------------------------- */
    _handleResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.renderer.setSize(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    /* ----------------------------------------------------------
       LIGHTNING SKY FLASH
    ---------------------------------------------------------- */
    triggerFlash() {
        this.flashIntensity = 1;
        this.flashLight.intensity = this.powerMode ? 4 : 2.5;
    }

    /* ----------------------------------------------------------
       ACTIVATE / DEACTIVATE (face detected / lost)
    ---------------------------------------------------------- */
    activate() {
        this.active = true;
    }

    deactivate() {
        this.active = false;
    }

    setPowerMode(on) {
        this.powerMode = on;
        this.rain.material.opacity = on ? 0.55 : 0.35;
        this.rain.material.size = on ? 0.2 : 0.15;
        this.scene.fog.density = on ? 0.001 : 0.0015;
    }

    /* ----------------------------------------------------------
       UPDATE (called every frame)
    ---------------------------------------------------------- */
    update() {
        const dt = this.clock.getDelta();
        const elapsed = this.clock.getElapsedTime();

        // Smooth intensity ramp
        const target = this.active ? 1 : 0;
        this.intensity += (target - this.intensity) * dt * 2;

        // Decay flash
        this.flashIntensity *= 0.88;
        if (this.flashIntensity < 0.01) this.flashIntensity = 0;
        this.flashLight.intensity *= 0.88;

        // Update cloud uniforms
        this.clouds.material.uniforms.uTime.value = elapsed;
        this.clouds.material.uniforms.uFlash.value = this.flashIntensity;

        // Animate rain
        const positions = this.rain.geometry.attributes.position.array;
        for (let i = 0; i < this.rainCount; i++) {
            const idx = i * 3;
            positions[idx + 1] -= this.rainSpeeds[i] * this.intensity * (this.powerMode ? 1.8 : 1);
            positions[idx]     -= 0.05 * this.intensity; // slight wind
            if (positions[idx + 1] < -5) {
                positions[idx + 1] = 75 + Math.random() * 10;
                positions[idx]     = (Math.random() - 0.5) * 160;
            }
        }
        this.rain.geometry.attributes.position.needsUpdate = true;

        // Rain visibility
        this.rain.material.opacity = 0.35 * this.intensity * (this.powerMode ? 1.5 : 1);

        // Ambient light modulation
        this.ambientLight.intensity = 0.15 + 0.15 * this.intensity + this.flashIntensity * 0.5;

        // Scene bg brightness during flash
        const bg = Math.floor(5 + this.flashIntensity * 30);
        this.renderer.setClearColor(new THREE.Color(`rgb(${bg}, ${bg}, ${bg + 10})`), 1);

        this.renderer.render(this.scene, this.camera);
    }
}

// Expose globally
window.StormScene = StormScene;
