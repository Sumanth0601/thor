/* ============================================================
   FACE TRACKER
   Wraps MediaPipe FaceMesh to provide real-time face landmark
   detection from the webcam feed.
   ============================================================ */

class FaceTracker {
    constructor() {
        this.faceMesh = null;
        this.camera = null;
        this.latestLandmarks = null;
        this.faceDetected = false;
        this.onFaceDetected = null;   // callback(landmarks)
        this.onFaceLost = null;       // callback()
        this._wasDetected = false;
        this._lostFrames = 0;
        this._lostThreshold = 8;      // frames before declaring "lost"
    }

    /**
     * Initialise MediaPipe FaceMesh and start the camera.
     * @param {HTMLVideoElement} videoEl – the hidden <video> element
     * @param {Function} onProgress – progress callback (0–1)
     * @returns {Promise<void>}
     */
    async init(videoEl, onProgress) {
        onProgress && onProgress(0.1);

        // Create FaceMesh instance
        this.faceMesh = new FaceMesh({
            locateFile: (file) =>
                `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`,
        });

        this.faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,   // enables iris landmarks (468–477)
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5,
        });

        onProgress && onProgress(0.3);

        // Results handler
        this.faceMesh.onResults((results) => this._onResults(results));

        onProgress && onProgress(0.5);

        // Initialize – this downloads the WASM + model files
        await this.faceMesh.initialize();

        onProgress && onProgress(0.75);

        // Start the camera
        this.camera = new Camera(videoEl, {
            onFrame: async () => {
                await this.faceMesh.send({ image: videoEl });
            },
            width: 1280,
            height: 720,
        });

        await this.camera.start();

        onProgress && onProgress(1);
    }

    /** Process results from FaceMesh */
    _onResults(results) {
        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            this.latestLandmarks = results.multiFaceLandmarks[0];
            this.faceDetected = true;
            this._lostFrames = 0;

            if (!this._wasDetected) {
                this._wasDetected = true;
                this.onFaceDetected && this.onFaceDetected(this.latestLandmarks);
            }
        } else {
            this._lostFrames++;
            if (this._lostFrames > this._lostThreshold && this._wasDetected) {
                this._wasDetected = false;
                this.faceDetected = false;
                this.latestLandmarks = null;
                this.onFaceLost && this.onFaceLost();
            }
        }
    }

    /** Get the latest landmarks (or null) */
    getLandmarks() {
        return this.faceDetected ? this.latestLandmarks : null;
    }
}

// Expose globally
window.FaceTracker = FaceTracker;
