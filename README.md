# ⚡ Thor's Lightning Power — Face Transformation

A cinematic interactive web experience that uses AI-powered face tracking to transform you into Thor with glowing lightning eyes, procedural storm effects, and thunderous audio — all running in real time in your browser.

![Thor Lightning Preview](https://img.shields.io/badge/Status-Production_Ready-blue?style=for-the-badge)

## ✨ Features

- **Real-time Face Tracking** — MediaPipe FaceMesh with iris landmark detection (478 points)
- **Electric Eye Glow** — Layered radial gradients that track your iris positions naturally
- **Procedural Lightning** — Midpoint-displacement algorithm generates unique bolts every frame
- **Storm Background** — Three.js particle system with animated clouds and rain
- **Thunder Audio** — Web Audio API synthesises realistic thunder cracks and ambient rain
- **Cinematic Color Grading** — Dark contrast with blue highlights and vignette
- **Camera Shake** — Screen rumbles on lightning strikes
- **Power Mode** — Intensifies all effects for maximum spectacle
- **Fullscreen Support** — Immersive full-screen experience
- **Responsive** — Works on desktop and mobile

## 🚀 Running Locally

### Option 1 — Python (no install needed)
```bash
cd thor
python3 -m http.server 8000
```
Open [http://localhost:8000](http://localhost:8000)

### Option 2 — Node.js
```bash
npx -y serve .
```

### Option 3 — VS Code
Install the **Live Server** extension and click "Go Live".

> **Important:** The app requires a local HTTP server. Opening `index.html` directly via `file://` will not work due to browser security policies for webcam access and module loading.

## 🎮 Controls

| Button | Action |
|--------|--------|
| ⚡ Effects | Toggle all visual effects on/off |
| 🔱 Power | Activate Power Mode (intensified lightning & glow) |
| ⛶ Fullscreen | Enter/exit fullscreen |
| 🔊 Sound | Toggle thunder & ambient audio |

## 📁 Project Structure

```
thor/
├── index.html          # Main HTML structure & CDN imports
├── css/
│   └── styles.css      # Dark storm aesthetic, glassmorphism UI
├── js/
│   ├── main.js         # App orchestrator & render loop
│   ├── face-tracker.js # MediaPipe FaceMesh wrapper
│   ├── effects.js      # Eye glow, lightning, particles (Canvas 2D)
│   ├── storm.js        # Three.js storm background
│   └── audio.js        # Web Audio API thunder & rain
└── README.md
```

## 🛠 Technology Stack

| Tech | Purpose |
|------|---------|
| [MediaPipe FaceMesh](https://google.github.io/mediapipe/) | Real-time face & iris landmark detection |
| [Three.js](https://threejs.org/) | WebGL storm background rendering |
| [GSAP](https://greensock.com/gsap/) | Smooth UI animations |
| [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) | Procedural thunder sound synthesis |
| Canvas 2D | Eye glow, lightning, and particle effects |

## 📋 Requirements

- Modern browser (Chrome, Firefox, Edge, Safari 15+)
- Webcam access
- HTTPS or localhost (required for camera permission)

## 📄 License

MIT
