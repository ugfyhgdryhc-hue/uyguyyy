const $ = id => document.getElementById(id);
const video = $("camera"), canvas = $("stage"), g = canvas.getContext("2d");
const small = document.createElement("canvas");
const clamp = v => Math.max(0, Math.min(1, v));
const PRESETS = {
  space: { wave: "triangle", cut: 1600, trem: 0, echo: .25 },
  pulse: { wave: "sawtooth", cut: 900, trem: .5, echo: .1 },
  glass: { wave: "sine", cut: 3200, trem: 0, echo: .5 }
};
const SCALE = [0, 2, 4, 7, 9], NAMES = ["Do", "Re", "Mi", "Sol", "La"];
const voices = [0, 1].map(() => ({ on: false, x: 0, y: 0, open: 0, step: 0, seen: 0 }));
let audio, nodes, stream, loading, run = 0, running = false, last = 0;

function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error("audio");
  if (audio) return audio.resume();
  audio = new AC({ latencyHint: "interactive" });
  const master = audio.createGain(), comp = audio.createDynamicsCompressor(), bus = audio.createGain();
  const send = audio.createGain(), delay = audio.createDelay(), back = audio.createGain();
  delay.delayTime.value = .32; back.gain.value = .35;
  bus.connect(comp); bus.connect(send).connect(delay).connect(comp);
  delay.connect(back).connect(delay);
  comp.connect(master).connect(audio.destination);
  const parts = [0, 1].map(() => {
    const a = audio.createOscillator(), b = audio.createOscillator(), filter = audio.createBiquadFilter();
    const amp = audio.createGain(), trem = audio.createGain(), lfo = audio.createOscillator(), depth = audio.createGain();
    amp.gain.value = 0; lfo.frequency.value = 4; depth.gain.value = 0;
    a.connect(filter); b.connect(filter); filter.connect(amp).connect(trem).connect(bus);
    lfo.connect(depth).connect(trem.gain);
    a.start(); b.start(); lfo.start();
    return { a, b, filter, amp, depth };
  });
  nodes = { master, send, parts };
  setSound(); setVolume();
  return audio.resume();
}
function setSound() {
  if (!nodes) return;
  const p = PRESETS[$("sound").value];
  nodes.send.gain.value = p.echo;
  nodes.parts.forEach(n => { n.a.type = n.b.type = p.wave; n.depth.gain.value = p.trem; });
}
function setVolume() { nodes?.master.gain.setTargetAtTime($("volume").value / 100, audio.currentTime, .05); }

// Voice 0 (left side of screen) is bass, voice 1 (right) is melody.
function play(i, hand) {
  const v = voices[i], k = v.on ? .5 : 1;
  v.x += (hand.x - v.x) * k; v.y += (hand.y - v.y) * k; v.open += (hand.open - v.open) * k;
  const pos = clamp((.8 - v.y) / .62) * 9;
  if (!v.on || Math.abs(pos - v.step) > .65) v.step = Math.round(pos);
  v.on = true; v.seen = performance.now();
  if (!nodes) return;
  const semi = $("mode").value === "easy" ? SCALE[v.step % 5] + 12 * Math.floor(v.step / 5) : pos / 9 * 21;
  const f = (i ? 261.63 : 65.41) * 2 ** (semi / 12), t = audio.currentTime, n = nodes.parts[i];
  n.a.frequency.setTargetAtTime(f, t, .03);
  n.b.frequency.setTargetAtTime(f * (i ? 1.004 : 1.5), t, .03);
  n.filter.frequency.setTargetAtTime(PRESETS[$("sound").value].cut * (.4 + 2 * v.x), t, .06);
  n.amp.gain.setTargetAtTime(.012 + v.open * (i ? .16 : .13), t, .05);
}
function release(i) {
  voices[i].on = false;
  nodes?.parts[i].amp.gain.setTargetAtTime(0, audio.currentTime, .09);
}
function assign(hands) {
  if (hands.length > 1) return [...hands].sort((a, b) => a.x - b.x).slice(0, 2);
  const out = [], h = hands[0];
  if (!h) return out;
  const d = voices.map(v => v.on ? Math.hypot(h.x - v.x, h.y - v.y) : 9);
  out[Math.min(...d) < .25 ? (d[0] < d[1] ? 0 : 1) : (h.x < .5 ? 0 : 1)] = h;
  return out;
}

function draw() {
  const d = Math.min(devicePixelRatio || 1, 1.5), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = "#fff"; g.textAlign = "center";
  voices.forEach((v, i) => {
    if (!v.on) return;
    const x = v.x * w, y = v.y * h;
    g.globalAlpha = .5; g.lineWidth = 1; g.beginPath(); g.moveTo(i ? w / 2 : 0, y); g.lineTo(i ? w : w / 2, y); g.stroke();
    g.globalAlpha = 1; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 18 + v.open * 48, 0, 7); g.stroke();
    g.font = "700 18px Manrope,Arial";
    g.fillText((i ? "Melodi" : "Bas") + ($("mode").value === "easy" ? " · " + NAMES[v.step % 5] : ""), x, y - 28 - v.open * 48);
  });
}

function loadTracker() {
  return loading ||= (async () => {
    const cdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
    const vision = await import(`${cdn}/vision_bundle.mjs`);
    const files = await vision.FilesetResolver.forVisionTasks(`${cdn}/wasm`);
    const make = delegate => vision.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", delegate },
      runningMode: "VIDEO", numHands: 2, minHandDetectionConfidence: .55
    });
    return make("GPU").catch(() => make("CPU"));
  })().catch(e => { loading = null; throw e; });
}
function toHand(p) {
  const vw = video.videoWidth, vh = video.videoHeight, W = canvas.clientWidth, H = canvas.clientHeight;
  const s = Math.max(W / vw, H / vh);
  const dist = (a, b) => Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh);
  const reach = [8, 12, 16, 20].reduce((sum, i) => sum + dist(p[i], p[0]), 0) / 4;
  return {
    x: clamp(((W - vw * s) / 2 + (1 - p[9].x) * vw * s) / W),
    y: clamp(((H - vh * s) / 2 + p[9].y * vh * s) / H),
    open: clamp((reach / dist(p[9], p[0]) - 1) / .9)
  };
}
function loop(id, tracker) {
  const next = () => {
    if (id !== run) return;
    const now = performance.now();
    if (!document.hidden && video.videoWidth && now - last >= 1000 / $("track").value - 4) {
      last = now;
      let source = video;
      if (Math.min(video.videoWidth, video.videoHeight) > 720) {
        const s = 640 / Math.max(video.videoWidth, video.videoHeight);
        small.width = video.videoWidth * s; small.height = video.videoHeight * s;
        small.getContext("2d").drawImage(video, 0, 0, small.width, small.height);
        source = small;
      }
      try {
        const hands = assign((tracker.detectForVideo(source, now).landmarks || []).map(toHand));
        [0, 1].forEach(i => hands[i] ? play(i, hands[i]) : now - voices[i].seen > 220 && release(i));
        const n = voices.filter(v => v.on).length;
        $("status").textContent = n ? `${n} el algılandı` : "İki elini kameraya göster";
        draw();
      } catch (e) { console.warn(e); }
    }
    schedule();
  };
  const schedule = () => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(next) : requestAnimationFrame(next);
  schedule();
}

function closeCamera() {
  run++;
  stream?.getTracks().forEach(t => t.stop());
  stream = null; video.srcObject = null;
  release(0); release(1); draw();
}
async function openCamera() {
  closeCamera();
  const id = run, height = +$("quality").value || 720, fps = +$("fps").value;
  $("status").textContent = "Kamera ve el takibi hazırlanıyor…";
  try {
    const want = { facingMode: "user", width: { ideal: Math.round(height * 16 / 9) }, height: { ideal: height } };
    if (navigator.mediaDevices.getSupportedConstraints().frameRate) want.frameRate = { ideal: fps };
    const s = await navigator.mediaDevices.getUserMedia({ video: want, audio: false });
    if (id !== run) return s.getTracks().forEach(t => t.stop());
    stream = s; video.srcObject = s; await video.play();
    const track = s.getVideoTracks()[0], got = track.getSettings(), caps = track.getCapabilities?.();
    const short = Math.min(got.width, got.height), rate = Math.round(got.frameRate || 0);
    const limited = (+$("quality").value && short < height) || (rate && rate < fps - 1);
    $("actual").textContent = `Gerçek: ${got.width}×${got.height} · ${rate || "?"} fps` +
      (limited ? ". İstenen değer alınamadı, desteklenen ayar kullanılıyor." : "") +
      (caps?.frameRate?.max ? ` Cihaz üst sınırı: ${Math.round(caps.frameRate.max)} fps.` : "");
    const tracker = await loadTracker();
    if (id !== run) return;
    $("status").textContent = "İki elini kameraya göster";
    loop(id, tracker);
  } catch (e) {
    if (id !== run) return;
    console.error(e); stop();
    $("status").textContent = e.name === "NotAllowedError" ? "Kamera izni verilmedi. Tarayıcı ayarlarından izin ver." : "Başlatılamadı. Bağlantını ve kamerayı kontrol et.";
  }
}
function stop() {
  running = false; closeCamera(); audio?.suspend();
  $("start").textContent = "Başlat"; $("status").textContent = "Durduruldu";
}
$("start").onclick = () => {
  if (running) return stop();
  if (!navigator.mediaDevices?.getUserMedia) return $("status").textContent = "Kamera için siteyi HTTPS üzerinden aç.";
  try { initAudio(); } catch { return $("status").textContent = "Bu tarayıcı ses üretemiyor."; }
  running = true; $("start").textContent = "Durdur"; openCamera();
};
$("settings").onclick = () => { $("panel").hidden = !$("panel").hidden; $("settings").setAttribute("aria-expanded", !$("panel").hidden); };
$("quality").onchange = () => { $("fps").value = { 480: 24, 1080: 60, 1440: 60 }[$("quality").value] || 30; if (running) openCamera(); };
$("fps").onchange = () => { if (running) openCamera(); };
$("sound").onchange = setSound;
$("volume").oninput = setVolume;

// Without the camera, each finger on screen plays as a hand.
const touches = new Map();
function touch(e) {
  const i = touches.get(e.pointerId);
  if (running || i === undefined) return;
  play(i, { x: e.clientX / canvas.clientWidth, y: e.clientY / canvas.clientHeight, open: .7 }); draw();
}
canvas.onpointerdown = e => {
  if (running) return;
  initAudio(); canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, e.clientX < canvas.clientWidth / 2 ? 0 : 1); touch(e);
};
canvas.onpointermove = touch;
canvas.onpointerup = canvas.onpointercancel = e => {
  const i = touches.get(e.pointerId);
  touches.delete(e.pointerId);
  if (!running && i !== undefined) { release(i); draw(); }
};
document.addEventListener("visibilitychange", () => document.hidden ? audio?.suspend() : running && audio?.resume());
addEventListener("pagehide", () => { stop(); audio?.close(); audio = nodes = null; });
