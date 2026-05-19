/* ============================================================
   EFFECTS ENGINE
   Canvas 2D overlay that renders: webcam feed with cinematic
   color grading, eye glow, procedural lightning bolts, glowing
   particles, screen flash, and vignette.
   ============================================================ */

class EffectsEngine {
    constructor(canvas, video) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.video = video;

        this.enabled = true;
        this.powerMode = false;
        this.intensity = 0;         // 0→1 smooth ramp (face detected)
        this.flashAlpha = 0;        // screen flash
        this.time = 0;

        // Particle pool for face glow particles
        this.particles = [];
        this.maxParticles = 60;

        // Lightning bolt cache (regenerated periodically)
        this.bolts = [];
        this.boltTimer = 0;

        // Smoothed eye positions
        this.leftEye = null;
        this.rightEye = null;

        this._handleResize();
        window.addEventListener('resize', () => this._handleResize());
    }

    _handleResize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.w = this.canvas.width;
        this.h = this.canvas.height;
    }

    /* ----------------------------------------------------------
       MAIN RENDER — called every frame
       @param {Array|null} landmarks – MediaPipe 478 face landmarks
    ---------------------------------------------------------- */
    render(landmarks, dt) {
        this.time += dt;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.w, this.h);

        // ----- Draw webcam feed with mirror & color grading -----
        this._drawVideo(ctx);

        if (!this.enabled) {
            this.intensity *= 0.95;
            if (this.intensity < 0.01) this.intensity = 0;
        }

        if (landmarks && this.enabled) {
            // Ramp up intensity
            this.intensity += (1 - this.intensity) * dt * 3;

            // Extract eye centres (iris landmarks 468 = left, 473 = right)
            const le = this._landmarkToPixel(landmarks[468]);
            const re = this._landmarkToPixel(landmarks[473]);

            // Smooth eye positions
            if (!this.leftEye) {
                this.leftEye = { ...le };
                this.rightEye = { ...re };
            } else {
                this.leftEye.x += (le.x - this.leftEye.x) * 0.4;
                this.leftEye.y += (le.y - this.leftEye.y) * 0.4;
                this.rightEye.x += (re.x - this.rightEye.x) * 0.4;
                this.rightEye.y += (re.y - this.rightEye.y) * 0.4;
            }

            const faceCenter = this._landmarkToPixel(landmarks[1]); // nose tip

            // ----- Render effects -----
            ctx.save();
            ctx.globalAlpha = this.intensity;

            this._drawEyeGlow(ctx, this.leftEye);
            this._drawEyeGlow(ctx, this.rightEye);
            this._drawEyeArcs(ctx, this.leftEye);
            this._drawEyeArcs(ctx, this.rightEye);
            this._updateBolts(ctx, faceCenter, landmarks, dt);
            this._updateParticles(ctx, faceCenter, dt);
            this._drawColorGrade(ctx);
            this._drawVignette(ctx);

            ctx.restore();
        } else {
            // Ramp down intensity
            this.intensity *= 0.96;
            if (this.intensity > 0.01) {
                ctx.save();
                ctx.globalAlpha = this.intensity;
                if (this.leftEye) this._drawEyeGlow(ctx, this.leftEye);
                if (this.rightEye) this._drawEyeGlow(ctx, this.rightEye);
                this._drawColorGrade(ctx);
                this._drawVignette(ctx);
                ctx.restore();
            }
            // Decay particles
            this.particles = this.particles.filter(p => p.life > 0);
            this._renderParticles(ctx);
        }

        // Screen flash overlay
        if (this.flashAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = this.flashAlpha;
            ctx.fillStyle = '#d0e8ff';
            ctx.fillRect(0, 0, this.w, this.h);
            ctx.restore();
            this.flashAlpha *= 0.85;
        }
    }

    /* ----------------------------------------------------------
       VIDEO DRAWING with mirror and cinematic tone
    ---------------------------------------------------------- */
    _drawVideo(ctx) {
        if (!this.video.videoWidth) return;

        ctx.save();
        // Mirror horizontally
        ctx.translate(this.w, 0);
        ctx.scale(-1, 1);

        // Cover-fit the video
        const vw = this.video.videoWidth;
        const vh = this.video.videoHeight;
        const scale = Math.max(this.w / vw, this.h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (this.w - dw) / 2;
        const dy = (this.h - dh) / 2;

        ctx.drawImage(this.video, dx, dy, dw, dh);
        ctx.restore();

        // Darken base for cinematic contrast
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const darkness = 0.6 + 0.2 * this.intensity;
        ctx.fillStyle = `rgba(8, 8, 18, ${darkness})`;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
    }

    /* ----------------------------------------------------------
       EYE GLOW — layered radial gradients
    ---------------------------------------------------------- */
    _drawEyeGlow(ctx, eye) {
        const pulse = 1 + 0.15 * Math.sin(this.time * 8);
        const baseR = (this.powerMode ? 45 : 30) * pulse;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        // Outer glow (large, faint)
        const g3 = ctx.createRadialGradient(eye.x, eye.y, 0, eye.x, eye.y, baseR * 3);
        g3.addColorStop(0, 'rgba(77, 201, 246, 0.25)');
        g3.addColorStop(0.5, 'rgba(77, 201, 246, 0.08)');
        g3.addColorStop(1, 'rgba(77, 201, 246, 0)');
        ctx.fillStyle = g3;
        ctx.fillRect(eye.x - baseR * 3, eye.y - baseR * 3, baseR * 6, baseR * 6);

        // Mid glow (electric blue)
        const g2 = ctx.createRadialGradient(eye.x, eye.y, 0, eye.x, eye.y, baseR * 1.5);
        g2.addColorStop(0, 'rgba(168, 230, 255, 0.6)');
        g2.addColorStop(0.4, 'rgba(77, 201, 246, 0.3)');
        g2.addColorStop(1, 'rgba(77, 201, 246, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(eye.x - baseR * 2, eye.y - baseR * 2, baseR * 4, baseR * 4);

        // Core (bright white)
        const g1 = ctx.createRadialGradient(eye.x, eye.y, 0, eye.x, eye.y, baseR * 0.5);
        g1.addColorStop(0, 'rgba(240, 248, 255, 0.95)');
        g1.addColorStop(0.5, 'rgba(200, 230, 255, 0.5)');
        g1.addColorStop(1, 'rgba(77, 201, 246, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(eye.x - baseR, eye.y - baseR, baseR * 2, baseR * 2);

        ctx.restore();
    }

    /* ----------------------------------------------------------
       ELECTRIC ARCS around the eyes
    ---------------------------------------------------------- */
    _drawEyeArcs(ctx, eye) {
        const count = this.powerMode ? 8 : 4;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = 'rgba(168, 230, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.shadowColor = '#4dc9f6';
        ctx.shadowBlur = 8;

        for (let i = 0; i < count; i++) {
            const angle = (this.time * 3 + i * (Math.PI * 2 / count)) % (Math.PI * 2);
            const len = 15 + Math.random() * (this.powerMode ? 35 : 20);
            ctx.beginPath();
            ctx.moveTo(eye.x, eye.y);
            let px = eye.x, py = eye.y;
            const segments = 4 + Math.floor(Math.random() * 3);
            for (let s = 1; s <= segments; s++) {
                const t = s / segments;
                const nx = eye.x + Math.cos(angle) * len * t + (Math.random() - 0.5) * 12;
                const ny = eye.y + Math.sin(angle) * len * t + (Math.random() - 0.5) * 12;
                ctx.lineTo(nx, ny);
                px = nx; py = ny;
            }
            ctx.stroke();
        }
        ctx.restore();
    }

    /* ----------------------------------------------------------
       LIGHTNING BOLTS — procedural midpoint-displacement
    ---------------------------------------------------------- */
    _updateBolts(ctx, faceCenter, landmarks, dt) {
        this.boltTimer += dt;
        // Generate new bolts periodically
        const interval = this.powerMode ? 0.08 : 0.2;
        if (this.boltTimer > interval) {
            this.boltTimer = 0;
            const boltCount = this.powerMode ? 3 : 1;
            for (let b = 0; b < boltCount; b++) {
                this._spawnBolt(faceCenter, landmarks);
            }
        }

        // Render and age bolts
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        this.bolts = this.bolts.filter(bolt => {
            bolt.life -= dt * 3;
            if (bolt.life <= 0) return false;
            this._renderBolt(ctx, bolt);
            return true;
        });
        ctx.restore();
    }

    _spawnBolt(faceCenter, landmarks) {
        // Originate from around the head/shoulders
        const chin = this._landmarkToPixel(landmarks[152]);
        const angle = Math.random() * Math.PI * 2;
        const dist = 60 + Math.random() * 120;

        const sx = faceCenter.x + (Math.random() - 0.5) * 80;
        const sy = chin.y + 20 + Math.random() * 40;
        const ex = sx + Math.cos(angle) * dist;
        const ey = sy + Math.sin(angle) * dist * 0.7 + dist * 0.3;

        const points = this._generateBoltPath(sx, sy, ex, ey, 5);
        this.bolts.push({
            points,
            life: 1,
            width: 1 + Math.random() * 2,
            brightness: 0.5 + Math.random() * 0.5,
        });
    }

    /** Midpoint displacement recursive lightning path */
    _generateBoltPath(x1, y1, x2, y2, depth) {
        if (depth === 0) return [{ x: x1, y: y1 }, { x: x2, y: y2 }];

        const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * (x2 - x1) * 0.4;
        const my = (y1 + y2) / 2 + (Math.random() - 0.5) * (y2 - y1) * 0.4;

        const left = this._generateBoltPath(x1, y1, mx, my, depth - 1);
        const right = this._generateBoltPath(mx, my, x2, y2, depth - 1);

        return left.concat(right.slice(1));
    }

    _renderBolt(ctx, bolt) {
        const alpha = bolt.life * bolt.brightness;

        // Outer glow
        ctx.beginPath();
        ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
        for (let i = 1; i < bolt.points.length; i++) {
            ctx.lineTo(bolt.points[i].x, bolt.points[i].y);
        }
        ctx.strokeStyle = `rgba(77, 201, 246, ${alpha * 0.4})`;
        ctx.lineWidth = bolt.width * 4;
        ctx.shadowColor = '#4dc9f6';
        ctx.shadowBlur = 15;
        ctx.stroke();

        // Core
        ctx.beginPath();
        ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
        for (let i = 1; i < bolt.points.length; i++) {
            ctx.lineTo(bolt.points[i].x, bolt.points[i].y);
        }
        ctx.strokeStyle = `rgba(220, 240, 255, ${alpha * 0.9})`;
        ctx.lineWidth = bolt.width;
        ctx.shadowBlur = 6;
        ctx.stroke();

        ctx.shadowBlur = 0;
    }

    /* ----------------------------------------------------------
       GLOWING PARTICLES around the face
    ---------------------------------------------------------- */
    _updateParticles(ctx, center, dt) {
        // Spawn new particles
        const spawnRate = this.powerMode ? 4 : 2;
        for (let i = 0; i < spawnRate; i++) {
            if (this.particles.length < this.maxParticles * (this.powerMode ? 2 : 1)) {
                const angle = Math.random() * Math.PI * 2;
                const dist = 30 + Math.random() * 80;
                this.particles.push({
                    x: center.x + Math.cos(angle) * dist,
                    y: center.y + Math.sin(angle) * dist,
                    vx: (Math.random() - 0.5) * 40,
                    vy: -20 - Math.random() * 60,
                    life: 1,
                    decay: 0.5 + Math.random() * 1,
                    size: 1 + Math.random() * 3,
                    hue: 190 + Math.random() * 30,
                });
            }
        }

        // Update
        for (const p of this.particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= p.decay * dt;
            p.vy -= 10 * dt; // slight upward drift
        }
        this.particles = this.particles.filter(p => p.life > 0);

        this._renderParticles(ctx);
    }

    _renderParticles(ctx) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const p of this.particles) {
            const alpha = p.life * 0.8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${p.hue}, 80%, 75%, ${alpha})`;
            ctx.shadowColor = `hsla(${p.hue}, 90%, 60%, ${alpha})`;
            ctx.shadowBlur = 10;
            ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /* ----------------------------------------------------------
       CINEMATIC COLOR GRADE — blue highlights + dark contrast
    ---------------------------------------------------------- */
    _drawColorGrade(ctx) {
        ctx.save();
        // Blue highlight overlay
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(15, 40, 80, ${0.12 * this.intensity})`;
        ctx.fillRect(0, 0, this.w, this.h);

        // Slight blue tint
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = `rgba(30, 80, 160, ${0.06 * this.intensity})`;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
    }

    /* ----------------------------------------------------------
       VIGNETTE
    ---------------------------------------------------------- */
    _drawVignette(ctx) {
        const g = ctx.createRadialGradient(
            this.w / 2, this.h / 2, this.h * 0.25,
            this.w / 2, this.h / 2, this.h * 0.9
        );
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(1, `rgba(0, 0, 10, ${0.7 * this.intensity})`);
        ctx.save();
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
    }

    /* ----------------------------------------------------------
       SCREEN FLASH (called externally on thunder)
    ---------------------------------------------------------- */
    triggerFlash() {
        this.flashAlpha = this.powerMode ? 0.6 : 0.35;
    }

    /* ----------------------------------------------------------
       HELPERS
    ---------------------------------------------------------- */
    _landmarkToPixel(lm) {
        // Landmarks are normalised 0–1; mirror x because we mirror the video
        return {
            x: (1 - lm.x) * this.w,
            y: lm.y * this.h,
        };
    }

    setEnabled(on) { this.enabled = on; }
    setPowerMode(on) {
        this.powerMode = on;
        this.maxParticles = on ? 120 : 60;
    }
}

// Expose globally
window.EffectsEngine = EffectsEngine;
