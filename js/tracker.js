/* Camera + Google MediaPipe pose tracking. It runs in a worker on this computer; no video leaves it.
   The library version is pinned to the same one Glow Keys uses. */
const SRC = Object.assign({
  lib: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21',
  model: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
}, window.__skiTracker || {});

const WORKER = `let pl=null;onmessage=async e=>{const m=e.data;
 if(m.init){try{self.exports={};self.module={exports:self.exports};
   if(m.bundle)importScripts(m.bundle);else{const r=await fetch(m.lib+'/vision_bundle.cjs');if(!r.ok)throw new Error('download '+r.status);
   importScripts(URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'})))}const V=self.module.exports;let err;
   for(const d of m.delegates){try{pl=await V.PoseLandmarker.createFromOptions({wasmLoaderPath:m.lib+'/wasm/vision_wasm_internal.js',wasmBinaryPath:m.lib+'/wasm/vision_wasm_internal.wasm'},{baseOptions:{modelAssetPath:m.model,delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minTrackingConfidence:.5});break}catch(x){err=x}}
   if(!pl)throw err;postMessage({ready:1})}catch(x){postMessage({fail:String(x&&x.message||x)})}
 }else{let l=null;try{const r=pl.detectForVideo(m.bmp,m.t).landmarks[0];if(r)l=r.map(q=>[q.x,q.y,q.visibility])}catch(x){}m.bmp.close();postMessage({t:m.t,l})}}`;

export class Tracker {
  constructor() { this.video = null; this.stream = null; this.worker = null; this.ready = false; this.busy = false; this.err = ''; this.lm = null; this.t = 0; this.fps = 0; this.onpose = null; }
  get aspect() { return this.video?.videoWidth ? this.video.videoWidth / this.video.videoHeight : 4 / 3; }
  get on() { return !!this.stream; }

  async start(deviceId) {
    this.err = ''; if (this.stream) return true; if (this.starting) return false; this.starting = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NoCamera' };
      const v = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, facingMode: 'user' };
      if (deviceId) v.deviceId = { ideal: deviceId };
      const st = await navigator.mediaDevices.getUserMedia({ video: v, audio: false });
      this.stream = st;
      this.video ||= Object.assign(document.createElement('video'), { muted: true, playsInline: true });
      this.video.srcObject = st; await this.video.play();
      st.getVideoTracks()[0].onended = () => { this.stop(); this.err = 'The camera was disconnected.'; };
      if (!this.worker) {
        this.worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
        this.worker.onmessage = e => this.msg(e.data);
        this.worker.onerror = e => { this.err = 'Body tracking stopped working: ' + e.message; this.busy = false; };
        this.worker.postMessage({ init: 1, lib: SRC.lib, bundle: SRC.bundle, model: SRC.model, delegates: SRC.delegates || ['GPU', 'CPU'] });
      }
      clearInterval(this.timer); this.timer = setInterval(() => this.grab(), 8);
      return true;
    } catch (e) {
      this.stop();
      this.err = e.name === 'NotAllowedError' ? 'The camera is not allowed yet. Allow it when the browser asks, or with the icon in the address bar, then try again.'
        : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it (Teams, Zoom, Camera) and try again.'
        : e.name === 'NoCamera' || e.name === 'NotFoundError' ? 'No camera found. Plug one in, or play with the keyboard.'
        : 'The camera did not start: ' + (e.message || e.name);
      return false;
    } finally { this.starting = false; }
  }
  stop() { clearInterval(this.timer); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.lm = null; this.busy = false; }

  async grab() {
    const v = this.video;
    if (!this.ready || this.busy || !this.stream || v.readyState < 2 || v.currentTime === this.vt) return;
    this.busy = true; this.vt = v.currentTime; const t = performance.now();
    try {
      const b = await createImageBitmap(v, { resizeWidth: 384, resizeHeight: Math.round(384 / this.aspect) });
      this.worker.postMessage({ bmp: b, t }, [b]);
    } catch { this.busy = false; }
  }
  msg(m) {
    if (m.ready) { this.ready = true; return; }
    if (m.fail) { this.err = 'Body tracking could not load (' + m.fail.split(/[\n;]/)[0].slice(0, 90) + '). Check the internet connection and try again.'; this.worker.terminate(); this.worker = null; return; }
    this.busy = false; if (!this.stream) return; this.grab();
    if (this.t) this.fps += .1 * (1000 / Math.max(1, m.t - this.t) - this.fps);
    this.t = m.t; this.lm = m.l; this.onpose?.(m.l, m.t, this.aspect);
  }
}
