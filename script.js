const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const form = document.getElementById("orderForm");
const statusBox = document.getElementById("status");
const submitBtn = document.getElementById("submitBtn");
const photosInput = document.getElementById("photos");
const previewList = document.getElementById("previewList");
const dropzone = document.getElementById("dropzone");
const descriptionInput = document.getElementById("description");
const descCount = document.getElementById("descCount");
const sensorPill = document.getElementById("sensorPill");

let selectedFiles = [];

const gravity = {
  x: 0,
  y: 1,
  tx: 0,
  ty: 1,
  sensorActive: false,
  orientationSeen: false,
  permissionNeeded: false,
  permissionGranted: false
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(current, target, amount) {
  return current + (target - current) * amount;
}

function setStatus(type, message) {
  if (!statusBox) return;
  statusBox.className = "status" + (type ? " " + type : "");
  statusBox.textContent = message || "";
}

function updateCharCount() {
  if (!descriptionInput || !descCount) return;
  descCount.textContent = `${descriptionInput.value.length} / 1800`;
}

function syncPhotoInput() {
  if (!photosInput) return;
  const transfer = new DataTransfer();
  selectedFiles.forEach((file) => transfer.items.add(file));
  photosInput.files = transfer.files;
}

function renderPreviews() {
  if (!previewList) return;
  previewList.innerHTML = "";
  if (!selectedFiles.length) {
    previewList.hidden = true;
    return;
  }
  previewList.hidden = false;
  selectedFiles.forEach((file, index) => {
    const item = document.createElement("li");
    item.className = "preview-item";
    const img = document.createElement("img");
    img.alt = `Vista previa de ${file.name}`;
    img.src = URL.createObjectURL(file);
    img.addEventListener("load", () => URL.revokeObjectURL(img.src), { once: true });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.setAttribute("aria-label", `Quitar ${file.name}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      syncPhotoInput();
      renderPreviews();
    });
    item.append(img, remove);
    previewList.append(item);
  });
}

function validateIncomingFiles(fileList) {
  const files = Array.from(fileList || []);
  if (files.length > 3) {
    return "Puedes adjuntar como máximo 3 fotografías.";
  }
  if (files.some((file) => !file.type.startsWith("image/"))) {
    return "Adjunta únicamente imágenes.";
  }
  if (files.some((file) => file.size > 8 * 1024 * 1024)) {
    return "Cada imagen debe ocupar como máximo 8 MB.";
  }
  return "";
}

function applySelectedFiles(fileList) {
  const error = validateIncomingFiles(fileList);
  if (error) {
    setStatus("err", error);
    if (photosInput) photosInput.value = "";
    selectedFiles = [];
    renderPreviews();
    return;
  }
  selectedFiles = Array.from(fileList || []).slice(0, 3);
  syncPhotoInput();
  renderPreviews();
  setStatus("", "");
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

if (descriptionInput) {
  descriptionInput.addEventListener("input", updateCharCount);
  updateCharCount();
}

if (photosInput) {
  photosInput.addEventListener("change", () => applySelectedFiles(photosInput.files));
}

if (dropzone) {
  ["dragenter", "dragover"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove("is-dragover");
    });
  });
  dropzone.addEventListener("drop", (event) => {
    applySelectedFiles(event.dataTransfer.files);
  });
}

if (form && submitBtn) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("", "");
    submitBtn.classList.remove("is-success", "is-error");

    const webhook = window.DISCORD_WEBHOOK_URL;
    if (!webhook || webhook.includes("PEGA_AQUI")) {
      setStatus("err", "Falta configurar el webhook de Discord.");
      submitBtn.classList.add("is-error");
      return;
    }

    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const description = document.getElementById("description").value.trim();
    const dimensions = document.getElementById("dimensions").value.trim();
    const color = document.getElementById("color").value.trim();
    const modelLink = document.getElementById("modelLink").value.trim();
    const consent = document.getElementById("consent").checked;
    const files = selectedFiles.slice();

    if (!name || !phone || !description) {
      setStatus("err", "El nombre, el teléfono y la descripción son obligatorios.");
      submitBtn.classList.add("is-error");
      return;
    }
    if (!consent) {
      setStatus("err", "Debes aceptar el uso de datos para enviar la solicitud.");
      submitBtn.classList.add("is-error");
      return;
    }
    if (modelLink && !isValidHttpUrl(modelLink)) {
      setStatus("err", "El enlace al archivo 3D debe ser una URL http o https válida.");
      submitBtn.classList.add("is-error");
      return;
    }

    const fileError = validateIncomingFiles(files);
    if (fileError) {
      setStatus("err", fileError);
      submitBtn.classList.add("is-error");
      return;
    }

    const fields = [
      { name: "Nombre", value: name },
      { name: "Teléfono", value: phone },
      { name: "Medidas", value: dimensions || "No indicadas" },
      { name: "Color", value: color || "No indicado" },
      { name: "Fotografías", value: files.length ? `${files.length} imagen(es) adjunta(s)` : "No adjuntas" }
    ];

    if (modelLink) {
      fields.splice(4, 0, { name: "Archivo 3D", value: modelLink });
    }

    const payload = {
      username: "3DMATRIX OFICIAL · Pedidos",
      embeds: [{
        title: "🆕 NUEVO PEDIDO",
        description: description.slice(0, 4096),
        color: 10181046,
        fields: fields.map((field) => ({ name: field.name, value: field.value.slice(0, 1024), inline: false })),
        footer: { text: "Solicitud enviada desde la web de 3DMATRIX OFICIAL" },
        timestamp: new Date().toISOString()
      }]
    };

    const body = new FormData();
    body.append("payload_json", JSON.stringify(payload));
    files.forEach((file, index) => body.append(`files[${index}]`, file, file.name));

    submitBtn.disabled = true;
    submitBtn.classList.add("is-loading");
    submitBtn.querySelector(".btn-label").textContent = "ENVIANDO...";

    try {
      const response = await fetch(webhook + "?wait=true", { method: "POST", body });
      if (!response.ok) throw new Error(`Discord respondió ${response.status}`);
      form.reset();
      selectedFiles = [];
      renderPreviews();
      updateCharCount();
      submitBtn.classList.add("is-success");
      setStatus("ok", "¡Pedido enviado correctamente! Nos pondremos en contacto contigo.");
    } catch (error) {
      console.error(error);
      submitBtn.classList.add("is-error");
      setStatus("err", "No se pudo confirmar el envío. Inténtalo de nuevo más tarde.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove("is-loading");
      submitBtn.querySelector(".btn-label").textContent = "ENVIAR PEDIDO";
    }
  });
}

function setupReveal() {
  const items = [...document.querySelectorAll(".reveal")];
  const show = (item) => item.classList.add("is-visible");
  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    items.forEach(show);
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        show(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
  items.forEach((item) => {
    const rect = item.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) show(item);
    else observer.observe(item);
  });
  window.setTimeout(() => items.forEach(show), 1800);
}

function setupTilt() {
  if (prefersReducedMotion || window.matchMedia("(pointer: coarse)").matches) return;
  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const rotateY = (x - 0.5) * 10;
      const rotateX = (0.5 - y) * 10;
      card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

function sensorPermissionRequired() {
  const orientationNeeds = typeof DeviceOrientationEvent !== "undefined"
    && typeof DeviceOrientationEvent.requestPermission === "function";
  const motionNeeds = typeof DeviceMotionEvent !== "undefined"
    && typeof DeviceMotionEvent.requestPermission === "function";
  return orientationNeeds || motionNeeds;
}

function updateSensorPill(mode) {
  if (!sensorPill) return;
  if (mode === "hidden") {
    sensorPill.hidden = true;
    return;
  }
  sensorPill.hidden = false;
  if (mode === "active") {
    sensorPill.classList.add("is-active");
    sensorPill.innerHTML = '<span aria-hidden="true">◈</span> Sensor 3D activo';
    sensorPill.setAttribute("aria-pressed", "true");
  } else {
    sensorPill.classList.remove("is-active");
    sensorPill.innerHTML = '<span aria-hidden="true">◈</span> Activar sensor 3D';
    sensorPill.setAttribute("aria-pressed", "false");
  }
}

function applyOrientationGravity(event) {
  if (event.beta == null && event.gamma == null) return;
  gravity.orientationSeen = true;
  gravity.sensorActive = true;
  const beta = ((event.beta || 0) * Math.PI) / 180;
  const gamma = ((event.gamma || 0) * Math.PI) / 180;
  gravity.tx = clamp(Math.sin(gamma) * 1.45, -1.6, 1.6);
  gravity.ty = clamp(Math.sin(beta) * 1.45, -1.6, 1.6);
  if (Math.abs(gravity.tx) < 0.04 && Math.abs(gravity.ty) < 0.04) {
    gravity.ty = 0.28;
  }
}

function applyMotionGravity(event) {
  if (gravity.orientationSeen) return;
  const accel = event.accelerationIncludingGravity;
  if (!accel || (accel.x == null && accel.y == null)) return;
  gravity.sensorActive = true;
  gravity.tx = clamp((accel.x || 0) / 9.8, -1.6, 1.6);
  gravity.ty = clamp(-(accel.y || 0) / 9.8, -1.6, 1.6);
  if (Math.abs(gravity.tx) < 0.04 && Math.abs(gravity.ty) < 0.04) {
    gravity.ty = 0.28;
  }
}

function attachSensorListeners() {
  window.addEventListener("deviceorientation", applyOrientationGravity, { passive: true });
  window.addEventListener("devicemotion", applyMotionGravity, { passive: true });
}

async function requestSensorPermission() {
  if (gravity.permissionGranted) return true;
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      const orientationResult = await DeviceOrientationEvent.requestPermission();
      if (orientationResult !== "granted") {
        updateSensorPill("prompt");
        return false;
      }
    }
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      await DeviceMotionEvent.requestPermission();
    }
    gravity.permissionGranted = true;
    attachSensorListeners();
    updateSensorPill("active");
    window.setTimeout(() => updateSensorPill("hidden"), 2200);
    return true;
  } catch (error) {
    console.error(error);
    updateSensorPill("prompt");
    return false;
  }
}

function isTouchLikeDevice() {
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function setupGravityInput() {
  if (prefersReducedMotion) {
    updateSensorPill("hidden");
    return;
  }

  gravity.permissionNeeded = sensorPermissionRequired() && isTouchLikeDevice();

  if (gravity.permissionNeeded) {
    updateSensorPill("prompt");
  } else {
    attachSensorListeners();
    updateSensorPill("hidden");
  }

  window.addEventListener("pointermove", (event) => {
    if (gravity.sensorActive) return;
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = (event.clientY / window.innerHeight) * 2 - 1;
    gravity.tx = nx * 0.55;
    gravity.ty = 1 + ny * 0.18;
  });

  if (sensorPill) {
    sensorPill.addEventListener("click", (event) => {
      event.preventDefault();
      requestSensorPermission();
    });
  }
}

function requestSensorPermissionFromGesture() {
  if (!gravity.permissionNeeded || gravity.permissionGranted) return;
  requestSensorPermission();
}

function setupBackgroundCanvas() {
  const canvas = document.getElementById("bgCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let particles = [];
  let flakes = [];
  let pointer = { x: 0, y: 0 };
  let frame = 0;

  function makeFlake() {
    const depth = Math.random() * 0.75 + 0.25;
    const cyan = Math.random() > 0.45;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0,
      vy: 0,
      size: (Math.random() * 7 + 5) * depth,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.02,
      depth,
      alpha: 0.35 + depth * 0.5,
      line: 0.8 + depth * 0.7,
      color: cyan ? "rgba(154, 243, 255, 0.95)" : "rgba(198, 162, 255, 0.95)",
      glow: cyan ? "rgba(62, 224, 255, 0.9)" : "rgba(168, 121, 239, 0.9)"
    };
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const particleCount = Math.min(70, Math.floor(width / 18));
    particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      z: Math.random() * 0.8 + 0.2,
      r: Math.random() * 1.6 + 0.4
    }));
    const flakeCount = Math.min(64, Math.max(28, Math.floor(width / 22)));
    flakes = Array.from({ length: flakeCount }, makeFlake);
  }

  function drawGrid() {
    const horizon = height * 0.42;
    const vanishX = width / 2 + pointer.x * 18 + gravity.x * 22;
    ctx.save();
    ctx.strokeStyle = "rgba(62, 224, 255, 0.12)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 18; i += 1) {
      const t = i / 18;
      const y = horizon + Math.pow(t, 1.55) * (height - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    for (let i = -12; i <= 12; i += 1) {
      ctx.beginPath();
      ctx.moveTo(vanishX, horizon);
      ctx.lineTo(vanishX + i * (width / 10), height);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach((particle) => {
      const px = particle.x + pointer.x * 16 * particle.z + gravity.x * 10 * particle.z;
      const py = particle.y + pointer.y * 12 * particle.z + gravity.y * 6 * particle.z;
      ctx.beginPath();
      ctx.fillStyle = particle.z > 0.6 ? "rgba(198, 162, 255, 0.8)" : "rgba(62, 224, 255, 0.55)";
      ctx.arc(px, py, particle.r * particle.z, 0, Math.PI * 2);
      ctx.fill();
      if (!prefersReducedMotion) {
        particle.y -= 0.18 * particle.z;
        if (particle.y < -4) {
          particle.y = height + 4;
          particle.x = Math.random() * width;
        }
      }
    });
  }

  function drawSnowflake(flake) {
    ctx.save();
    ctx.translate(flake.x, flake.y);
    ctx.rotate(flake.rot);
    ctx.strokeStyle = flake.color;
    ctx.shadowColor = flake.glow;
    ctx.shadowBlur = 10 + flake.depth * 10;
    ctx.lineWidth = flake.line;
    ctx.globalAlpha = flake.alpha;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -flake.size);
      ctx.moveTo(0, -flake.size * 0.42);
      ctx.lineTo(flake.size * 0.24, -flake.size * 0.62);
      ctx.moveTo(0, -flake.size * 0.42);
      ctx.lineTo(-flake.size * 0.24, -flake.size * 0.62);
      ctx.moveTo(0, -flake.size * 0.74);
      ctx.lineTo(flake.size * 0.16, -flake.size * 0.88);
      ctx.moveTo(0, -flake.size * 0.74);
      ctx.lineTo(-flake.size * 0.16, -flake.size * 0.88);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, flake.size * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function recycleFlake(flake) {
    const mag = Math.hypot(gravity.x, gravity.y) || 1;
    const nx = gravity.x / mag;
    const ny = gravity.y / mag;
    flake.x = width / 2 - nx * (width * 0.55) + (Math.random() - 0.5) * width;
    flake.y = height / 2 - ny * (height * 0.55) + (Math.random() - 0.5) * height;
    flake.vx = 0;
    flake.vy = 0;
    if (flake.x < -20) flake.x = width + 10;
    if (flake.x > width + 20) flake.x = -10;
    if (flake.y < -20) flake.y = height + 10;
    if (flake.y > height + 20) flake.y = -10;
  }

  function updateFlakes() {
    gravity.x = lerp(gravity.x, gravity.tx, 0.08);
    gravity.y = lerp(gravity.y, gravity.ty, 0.08);
    flakes.forEach((flake) => {
      flake.vx += gravity.x * 0.045 * flake.depth;
      flake.vy += gravity.y * 0.045 * flake.depth;
      flake.vx *= 0.96;
      flake.vy *= 0.96;
      flake.x += flake.vx;
      flake.y += flake.vy;
      flake.rot += flake.spin + gravity.x * 0.004;
      if (flake.x < -30 || flake.x > width + 30 || flake.y < -30 || flake.y > height + 30) {
        recycleFlake(flake);
      }
    });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawGrid();
    drawParticles();
    if (!prefersReducedMotion) updateFlakes();
    flakes.forEach(drawSnowflake);
    if (!prefersReducedMotion) {
      frame = requestAnimationFrame(draw);
    }
  }

  window.addEventListener("resize", () => {
    resize();
    if (prefersReducedMotion) draw();
  });
  window.addEventListener("pointermove", (event) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
    } else if (!prefersReducedMotion) {
      draw();
    }
  });

  resize();
  draw();
}

function setupHeroCanvas() {
  const canvas = document.getElementById("heroCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = 520;
  canvas.width = size;
  canvas.height = size;
  let angle = 0;
  let raf = 0;

  const vertices = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ];

  function project(point, rotX, rotY) {
    let [x, y, z] = point;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const dx = x * cosY - z * sinY;
    const dz = x * sinY + z * cosY;
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const dy = y * cosX - dz * sinX;
    const dz2 = y * sinX + dz * cosX;
    const depth = 3.4 + dz2;
    const scale = 150 / depth;
    return [size / 2 + dx * scale * 1.15, size / 2 + dy * scale * 1.15, depth];
  }

  function drawCube(scale, rotX, rotY, color, glow) {
    const projected = vertices.map((vertex) => project(vertex.map((n) => n * scale), rotX, rotY));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 1.6;
    edges.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(projected[a][0], projected[a][1]);
      ctx.lineTo(projected[b][0], projected[b][1]);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawLayers(rotX, rotY) {
    ctx.save();
    ctx.strokeStyle = "rgba(62, 224, 255, 0.28)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      const y = -0.9 + i * 0.3;
      const ring = [
        project([-0.72, y, -0.72], rotX, rotY),
        project([0.72, y, -0.72], rotX, rotY),
        project([0.72, y, 0.72], rotX, rotY),
        project([-0.72, y, 0.72], rotX, rotY)
      ];
      ctx.beginPath();
      ctx.moveTo(ring[0][0], ring[0][1]);
      ring.slice(1).forEach((point) => ctx.lineTo(point[0], point[1]));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, size, size);
    const rotX = 0.55;
    const rotY = angle;
    drawLayers(rotX, rotY);
    drawCube(1.15, rotX, rotY, "rgba(168, 121, 239, 0.95)", "rgba(168, 121, 239, 0.8)");
    drawCube(0.62, rotX, -rotY * 1.3, "rgba(62, 224, 255, 0.95)", "rgba(62, 224, 255, 0.85)");
    if (!prefersReducedMotion) {
      angle += 0.008;
      raf = requestAnimationFrame(draw);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!prefersReducedMotion) draw();
  });

  draw();
}

const music = {
  player: null,
  ready: false,
  unlocked: false,
  pendingUnmute: false,
  playBtn: document.getElementById("musicPlay"),
  muteBtn: document.getElementById("musicMute"),
  expandBtn: document.getElementById("musicExpand"),
  frame: document.getElementById("youtubeFrame"),
  state: document.getElementById("musicState"),
  root: document.getElementById("musicPlayer")
};

function setMusicState(text) {
  if (music.state) music.state.textContent = text;
}

function updateMusicUi() {
  if (!music.root || !music.playBtn || !music.muteBtn) return;
  if (!music.player || !music.ready || typeof music.player.getPlayerState !== "function") return;
  const playing = music.player.getPlayerState() === 1;
  const muted = music.player.isMuted();
  music.root.classList.toggle("is-paused", !playing);
  music.root.classList.toggle("is-muted", muted);
  music.playBtn.textContent = playing ? "❚❚" : "▶";
  music.playBtn.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  music.muteBtn.textContent = muted ? "🔇" : "🔊";
  music.muteBtn.setAttribute("aria-label", muted ? "Activar sonido" : "Silenciar música");
  if (!playing) setMusicState("En pausa");
  else if (muted) setMusicState("Reproduciendo en silencio");
  else setMusicState("Reproduciendo");
}

function tryUnmutedPlay() {
  if (!music.player) return;
  try {
    music.player.unMute();
    music.player.setVolume(72);
    music.player.playVideo();
  } catch (error) {
    console.error(error);
  }
}

function fallbackMutedPlay() {
  if (!music.player) return;
  try {
    music.player.mute();
    music.player.playVideo();
    music.pendingUnmute = true;
    setMusicState("Toca para activar el sonido");
  } catch (error) {
    console.error(error);
  }
}

function unlockAudio() {
  if (!music.player || !music.ready) return;
  music.unlocked = true;
  if (music.pendingUnmute || music.player.isMuted()) {
    tryUnmutedPlay();
    music.pendingUnmute = false;
  } else if (music.player.getPlayerState() !== 1) {
    tryUnmutedPlay();
  }
  updateMusicUi();
}

function bindUnlockGestures() {
  const events = ["pointerdown", "click", "keydown", "touchstart"];
  const handler = () => {
    requestSensorPermissionFromGesture();
    unlockAudio();
    events.forEach((eventName) => {
      window.removeEventListener(eventName, handler, true);
    });
  };
  events.forEach((eventName) => {
    window.addEventListener(eventName, handler, { capture: true, passive: true });
  });
}

function onPlayerReady() {
  music.ready = true;
  tryUnmutedPlay();
  let attempts = 0;
  const settle = () => {
    if (!music.player) return;
    attempts += 1;
    const playing = music.player.getPlayerState() === 1;
    if (playing && !music.player.isMuted()) {
      music.unlocked = true;
      setMusicState("Reproduciendo");
      updateMusicUi();
      return;
    }
    if (attempts < 4) {
      tryUnmutedPlay();
      window.setTimeout(settle, 450);
      return;
    }
    fallbackMutedPlay();
    window.setTimeout(() => {
      if (!music.player) return;
      if (music.player.getPlayerState() !== 1) fallbackMutedPlay();
      updateMusicUi();
    }, 500);
  };
  window.setTimeout(settle, 500);
}

function onPlayerStateChange() {
  updateMusicUi();
}

window.onYouTubeIframeAPIReady = function onYouTubeIframeAPIReady() {
  if (!window.YT || !document.getElementById("youtubeMusic")) return;
  music.player = new YT.Player("youtubeMusic", {
    events: {
      onReady: onPlayerReady,
      onStateChange: onPlayerStateChange
    }
  });
};

if (music.playBtn) {
  music.playBtn.addEventListener("click", () => {
    if (!music.player || !music.ready) return;
    if (music.player.getPlayerState() === 1) music.player.pauseVideo();
    else {
      music.player.playVideo();
      if (music.pendingUnmute) unlockAudio();
    }
    updateMusicUi();
  });
}

if (music.muteBtn) {
  music.muteBtn.addEventListener("click", () => {
    if (!music.player || !music.ready) return;
    if (music.player.isMuted()) {
      music.player.unMute();
      music.player.setVolume(72);
      music.pendingUnmute = false;
    } else {
      music.player.mute();
    }
    updateMusicUi();
  });
}

if (music.expandBtn && music.frame) {
  music.expandBtn.addEventListener("click", () => {
    const collapsed = music.frame.classList.toggle("is-collapsed");
    music.expandBtn.setAttribute("aria-expanded", String(!collapsed));
    music.expandBtn.textContent = collapsed ? "▴" : "▾";
    music.expandBtn.setAttribute("aria-label", collapsed ? "Expandir reproductor" : "Contraer reproductor");
  });
}

setupGravityInput();
bindUnlockGestures();
setupReveal();
setupTilt();
setupBackgroundCanvas();
setupHeroCanvas();
