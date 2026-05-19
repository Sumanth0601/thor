/* ============================================================
   MAIN APPLICATION
   Orchestrates all subsystems: FaceTracker, StormScene,
   EffectsEngine, AudioEngine, and UI controls.
   ============================================================ */

(function () {
    'use strict';

    /* ---------- DOM references ---------- */
    const $loading      = document.getElementById('loading-screen');
    const $status       = document.getElementById('loading-status');
    const $progress     = document.getElementById('progress-fill');
    const $app          = document.getElementById('app');
    const $stormCanvas  = document.getElementById('storm-canvas');
    const $effectsCanvas= document.getElementById('effects-canvas');
    const $webcam       = document.getElementById('webcam');
    const $fpsValue     = document.getElementById('fps-value');
    const $faceIndicator= document.getElementById('face-indicator');
    const $faceText     = document.getElementById('face-status-text');
    const $powerOverlay = document.getElementById('power-overlay');

    const $btnToggle    = document.getElementById('btn-toggle');
    const $btnPower     = document.getElementById('btn-power');
    const $btnFullscreen= document.getElementById('btn-fullscreen');
    const $btnSound     = document.getElementById('btn-sound');

    /* ---------- State ---------- */
    let effectsOn   = true;
    let powerMode   = false;
    let soundOn     = true;

    /* ---------- Subsystems ---------- */
    const audio   = new AudioEngine();
    const storm   = new StormScene($stormCanvas);
    const effects = new EffectsEngine($effectsCanvas, $webcam);
    const tracker = new FaceTracker();

    /* ---------- FPS tracking ---------- */
    let frameCount = 0;
    let fpsTime = 0;

    /* ---------- Thunder scheduling ---------- */
    let thunderTimer = 0;
    let nextThunder  = 2 + Math.random() * 3;

    /* ==========================================================
       INITIALISATION
    ========================================================== */
    async function init() {
        setProgress(5, 'Summoning Asgardian power...');

        // Initialise FaceTracker (downloads models)
        tracker.onFaceDetected = onFaceDetected;
        tracker.onFaceLost     = onFaceLost;

        try {
            setProgress(10, 'Loading FaceMesh AI model...');
            await tracker.init($webcam, (p) => {
                const pct = 10 + Math.round(p * 70);
                setProgress(pct, p < 0.5
                    ? 'Downloading neural network...'
                    : p < 1 ? 'Calibrating face tracking...'
                    : 'Face tracking ready.');
            });
        } catch (err) {
            console.error('FaceTracker init failed:', err);
            setProgress(100, 'Camera access required — please allow and reload.');
            return;
        }

        setProgress(90, 'Preparing storm environment...');

        // Audio init (needs user gesture — we'll resume on first click)
        audio.init();

        setProgress(100, 'All systems online.');

        // Reveal app after brief delay
        await delay(600);
        $loading.classList.add('fade-out');
        setTimeout(() => {
            $loading.classList.add('hidden');
            $app.classList.remove('hidden');
        }, 800);

        // Start render loop
        requestAnimationFrame(tick);
    }

    /* ==========================================================
       RENDER LOOP
    ========================================================== */
    let lastTime = performance.now();

    function tick(now) {
        requestAnimationFrame(tick);

        const dt = Math.min((now - lastTime) / 1000, 0.1); // cap delta
        lastTime = now;

        // FPS counter
        frameCount++;
        fpsTime += dt;
        if (fpsTime >= 1) {
            $fpsValue.textContent = frameCount;
            frameCount = 0;
            fpsTime = 0;
        }

        // Get face landmarks
        const landmarks = tracker.getLandmarks();

        // Update storm background
        storm.update();

        // Update effects overlay
        effects.render(landmarks, dt);

        // Thunder scheduling (only when face detected & effects on)
        if (tracker.faceDetected && effectsOn) {
            thunderTimer += dt;
            if (thunderTimer >= nextThunder) {
                thunderTimer = 0;
                nextThunder = powerMode
                    ? 0.5 + Math.random() * 1.5
                    : 2 + Math.random() * 4;
                triggerThunder();
            }
        }
    }

    /* ==========================================================
       THUNDER EVENT (synchronised flash + sound + shake)
    ========================================================== */
    function triggerThunder() {
        storm.triggerFlash();
        effects.triggerFlash();

        if (soundOn) {
            audio.resume();
            audio.playThunder();
        }

        // Camera shake
        $app.classList.add('shake');
        setTimeout(() => $app.classList.remove('shake'), 200);
    }

    /* ==========================================================
       FACE DETECTION CALLBACKS
    ========================================================== */
    function onFaceDetected() {
        $faceIndicator.className = 'indicator-active';
        $faceText.textContent = 'Target Acquired';

        storm.activate();

        if (soundOn) {
            audio.resume();
            audio.startAmbient();
        }

        // Animate indicator with GSAP
        gsap.fromTo($faceIndicator, { scale: 0.9 }, {
            scale: 1, duration: 0.4, ease: 'back.out(2)',
        });
    }

    function onFaceLost() {
        $faceIndicator.className = 'indicator-idle';
        $faceText.textContent = 'Awaiting Target';

        storm.deactivate();
        audio.stopAmbient();
        thunderTimer = 0;

        gsap.to($faceIndicator, {
            scale: 1, duration: 0.3, ease: 'power2.out',
        });
    }

    /* ==========================================================
       UI EVENT HANDLERS
    ========================================================== */
    $btnToggle.addEventListener('click', () => {
        audio.resume();
        effectsOn = !effectsOn;
        effects.setEnabled(effectsOn);
        $btnToggle.classList.toggle('active', effectsOn);

        if (!effectsOn) {
            storm.deactivate();
            audio.stopAmbient();
        } else if (tracker.faceDetected) {
            storm.activate();
            audio.startAmbient();
        }
    });
    $btnToggle.classList.add('active'); // starts on

    $btnPower.addEventListener('click', () => {
        audio.resume();
        powerMode = !powerMode;
        effects.setPowerMode(powerMode);
        storm.setPowerMode(powerMode);
        audio.setPowerMode(powerMode);
        $btnPower.classList.toggle('active', powerMode);

        if (powerMode) {
            // Show power overlay text briefly
            $powerOverlay.classList.remove('hidden');
            triggerThunder();
            setTimeout(() => $powerOverlay.classList.add('hidden'), 700);
        }
    });

    $btnFullscreen.addEventListener('click', () => {
        audio.resume();
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
            $btnFullscreen.classList.add('active');
        } else {
            document.exitFullscreen();
            $btnFullscreen.classList.remove('active');
        }
    });

    document.addEventListener('fullscreenchange', () => {
        $btnFullscreen.classList.toggle('active', !!document.fullscreenElement);
    });

    $btnSound.addEventListener('click', () => {
        audio.resume();
        soundOn = audio.toggle();
        $btnSound.classList.toggle('active', soundOn);
        $btnSound.querySelector('.btn-icon').textContent = soundOn ? '🔊' : '🔇';

        if (soundOn && tracker.faceDetected && effectsOn) {
            audio.startAmbient();
        } else {
            audio.stopAmbient();
        }
    });
    $btnSound.classList.add('active'); // starts on

    /* ==========================================================
       HELPERS
    ========================================================== */
    function setProgress(pct, msg) {
        $progress.style.width = pct + '%';
        if (msg) $status.textContent = msg;
    }

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /* ---------- Kick off ---------- */
    init();
})();
