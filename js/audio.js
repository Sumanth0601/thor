/* ============================================================
   AUDIO ENGINE
   Generates thunder rumbles and ambient storm sounds using
   the Web Audio API — no external audio files required.
   ============================================================ */

class AudioEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.masterGain = null;
        this.ambientSource = null;
        this.ambientGain = null;
        this.isAmbientPlaying = false;
        this.powerMode = false;
    }

    /** Initialise the AudioContext (must be called after a user gesture). */
    init() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.6;
        this.masterGain.connect(this.ctx.destination);
    }

    /** Resume AudioContext if suspended (browser autoplay policy). */
    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    /* ----------------------------------------------------------
       THUNDER CRACK
       A burst of filtered noise with a fast attack / slow decay
       to simulate a realistic thunder rumble.
    ---------------------------------------------------------- */
    playThunder() {
        if (!this.ctx || !this.enabled) return;
        this.resume();

        const now = this.ctx.currentTime;
        const duration = this.powerMode ? 3.5 : 2.5;
        const sampleRate = this.ctx.sampleRate;
        const length = duration * sampleRate;

        // Create noise buffer
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        // Low-pass filter for deep rumble
        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = this.powerMode ? 300 : 180;
        lowpass.Q.value = 1.5;

        // Envelope — sharp crack then rumble decay
        const env = this.ctx.createGain();
        const volume = this.powerMode ? 0.9 : 0.55;
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(volume, now + 0.02);
        env.gain.exponentialRampToValueAtTime(volume * 0.4, now + 0.15);
        env.gain.exponentialRampToValueAtTime(0.001, now + duration);

        // Optional crackle layer (high-frequency transient)
        this._playCrackle(now);

        source.connect(lowpass);
        lowpass.connect(env);
        env.connect(this.masterGain);
        source.start(now);
        source.stop(now + duration);
    }

    /** Short high-frequency crack that precedes the rumble. */
    _playCrackle(startTime) {
        const dur = 0.08;
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, dur * sr, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
            d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.01));
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2000;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(this.powerMode ? 0.35 : 0.2, startTime);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

        src.connect(hp);
        hp.connect(g);
        g.connect(this.masterGain);
        src.start(startTime);
        src.stop(startTime + dur);
    }

    /* ----------------------------------------------------------
       AMBIENT RAIN / WIND
       Continuous filtered noise to create an atmospheric backdrop.
    ---------------------------------------------------------- */
    startAmbient() {
        if (!this.ctx || this.isAmbientPlaying) return;
        this.resume();

        const bufferSize = 2 * this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const d = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) d[i] = Math.random() * 2 - 1;

        this.ambientSource = this.ctx.createBufferSource();
        this.ambientSource.buffer = noiseBuffer;
        this.ambientSource.loop = true;

        // Band-pass to isolate rain-like frequencies
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 800;
        bp.Q.value = 0.4;

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = 0;
        // Fade in
        this.ambientGain.gain.linearRampToValueAtTime(0.08, this.ctx.currentTime + 2);

        this.ambientSource.connect(bp);
        bp.connect(this.ambientGain);
        this.ambientGain.connect(this.masterGain);
        this.ambientSource.start();
        this.isAmbientPlaying = true;
    }

    stopAmbient() {
        if (!this.ambientSource || !this.isAmbientPlaying) return;
        const now = this.ctx.currentTime;
        this.ambientGain.gain.linearRampToValueAtTime(0, now + 1.5);
        const src = this.ambientSource;
        setTimeout(() => { try { src.stop(); } catch (_) {} }, 2000);
        this.ambientSource = null;
        this.isAmbientPlaying = false;
    }

    /* ----------------------------------------------------------
       CONTROLS
    ---------------------------------------------------------- */
    toggle() {
        this.enabled = !this.enabled;
        if (this.masterGain) {
            this.masterGain.gain.linearRampToValueAtTime(
                this.enabled ? 0.6 : 0, this.ctx.currentTime + 0.3
            );
        }
        return this.enabled;
    }

    setPowerMode(on) {
        this.powerMode = on;
        if (this.ambientGain && this.ctx) {
            this.ambientGain.gain.linearRampToValueAtTime(
                on ? 0.15 : 0.08, this.ctx.currentTime + 0.5
            );
        }
    }
}

// Expose globally
window.AudioEngine = AudioEngine;
