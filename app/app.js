// FilmRecipe: chỉnh màu ảnh kiểu phim, xử lý hoàn toàn trên máy.

// ===== CÔNG THỨC (PRESET) =====
// Mỗi công thức là một bộ thông số. Có thể thêm công thức mới ở đây.
//   exposure: độ sáng (-1..1)      contrast: tương phản (-0.5..0.8)
//   saturation: bão hòa (-1..1)    temperature: ấm/lạnh (-1..1)   tint: xanh lá/hồng (-1..1)
//   fade: nâng vùng tối (0..0.25)  grain: hạt (0..1)              vignette: viền tối (0..1)
//   shadows / hilite: màu pha vào vùng tối / vùng sáng [R, G, B]   bw: đen trắng (0 hoặc 1)
const NEUTRAL = {
  exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0,
  fade: 0, grain: 0, vignette: 0, shadows: [0, 0, 0], hilite: [0, 0, 0], bw: 0,
};

const PRESETS = [
  { name: "Gốc", params: {} },
  {
    name: "Chrome Cổ Điển",
    params: { contrast: 0.28, saturation: -0.25, temperature: 0.08, fade: 0.03,
      shadows: [-0.03, 0.0, 0.04], hilite: [0.03, 0.015, -0.02], vignette: 0.15, grain: 0.12 },
  },
  {
    name: "Âm Bản Xưa",
    params: { contrast: 0.4, saturation: -0.12, temperature: 0.12, fade: 0.06,
      shadows: [-0.02, 0.035, 0.03], hilite: [0.06, 0.02, -0.04], grain: 0.2 },
  },
  {
    name: "Rực Rỡ",
    params: { contrast: 0.32, saturation: 0.38, exposure: 0.03, hilite: [0.01, 0.01, 0] },
  },
  {
    name: "Nắng Vàng",
    params: { temperature: 0.45, tint: -0.05, contrast: 0.15, saturation: 0.1, fade: 0.04,
      hilite: [0.06, 0.03, -0.04], vignette: 0.2 },
  },
  {
    name: "Xanh Mát",
    params: { temperature: -0.35, saturation: -0.12, contrast: 0.12, fade: 0.05,
      shadows: [-0.02, 0.01, 0.05], hilite: [0, 0.01, 0.02] },
  },
  {
    name: "Hoài Niệm",
    params: { temperature: 0.3, contrast: -0.12, saturation: -0.3, fade: 0.11,
      shadows: [0.02, 0.0, 0.03], hilite: [0.05, 0.03, -0.02], grain: 0.35, vignette: 0.35 },
  },
  {
    name: "Đen Trắng Hạt",
    params: { bw: 1, contrast: 0.45, fade: 0.02, grain: 0.5, vignette: 0.25 },
  },
];

// ===== THANH CHỈNH TAY =====
const SLIDERS = [
  { key: "exposure", label: "Độ sáng", min: -100, max: 100, scale: 0.01 },
  { key: "contrast", label: "Tương phản", min: -100, max: 100, scale: 0.006 },
  { key: "saturation", label: "Bão hòa", min: -100, max: 100, scale: 0.01 },
  { key: "temperature", label: "Nhiệt độ màu", min: -100, max: 100, scale: 0.01 },
  { key: "tint", label: "Sắc độ", min: -100, max: 100, scale: 0.01 },
  { key: "fade", label: "Mờ phim", min: 0, max: 100, scale: 0.002 },
  { key: "grain", label: "Hạt phim", min: 0, max: 100, scale: 0.01 },
  { key: "vignette", label: "Viền tối", min: 0, max: 100, scale: 0.01 },
];

const PREVIEW_MAX = 1400;          // cạnh dài của ảnh xem trước
const EXPORT_MAX_PIXELS = 12e6;    // giới hạn kích thước khi lưu (an toàn cho iPad)

// ===== TRẠNG THÁI =====
const state = {
  image: null,
  fileDate: new Date(),
  preset: 0,
  strength: 1,
  adjust: Object.fromEntries(SLIDERS.map((s) => [s.key, 0])),
  fx: { date: false, border: false, leak: false },
  showOriginal: false,
  info: null,
  frame: {
    enabled: false,
    template: "minimal",
    ratio: "4:5",
    theme: "light",
    text: { recipe: "", title: "", location: "", hashtags: "" },
    signature: true,
  },
};

const FRAME_PREVIEW_WIDTH = 1080;
const FRAME_EXPORT_WIDTH = 2160;

const $ = (id) => document.getElementById(id);
const view = $("view");
const previewSrc = document.createElement("canvas");

// ===== XỬ LÝ MÀU =====
function lerp(a, b, t) { return a + (b - a) * t; }

function currentParams() {
  const preset = { ...NEUTRAL, ...PRESETS[state.preset].params };
  const t = state.strength;
  const p = {};
  for (const key of Object.keys(NEUTRAL)) {
    const a = NEUTRAL[key], b = preset[key];
    p[key] = Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t);
  }
  for (const s of SLIDERS) p[s.key] += state.adjust[s.key] * s.scale;
  return p;
}

// Bảng tra màu (LUT) cho từng kênh R, G, B: độ sáng, nhiệt độ, tương phản, mờ phim.
function buildLUT(p) {
  const gains = [
    1 + 0.12 * p.temperature,
    1 - 0.08 * p.tint,
    1 - 0.12 * p.temperature,
  ];
  const expo = Math.pow(2, p.exposure);
  const k = Math.max(-0.9, p.contrast);
  const lift = Math.max(0, Math.min(0.3, p.fade));
  return gains.map((g) => {
    const lut = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      let v = Math.min(1, Math.max(0, (i / 255) * g * expo));
      v = v < 0.5 ? 0.5 * Math.pow(2 * v, 1 + k) : 1 - 0.5 * Math.pow(2 * (1 - v), 1 + k);
      v = lift + v * (1 - lift);
      lut[i] = v;
    }
    return lut;
  });
}

function hash(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function processPixels(imageData, p, grainScale) {
  const { data, width: w, height: h } = imageData;
  const [lr, lg, lb] = buildLUT(p);
  const sat = 1 + p.saturation;
  const bw = Math.max(0, Math.min(1, p.bw));
  const [sr, sg, sb] = p.shadows;
  const [hr, hg, hb] = p.hilite;
  const vig = Math.max(0, p.vignette);
  const grain = Math.max(0, p.grain) * 0.22;
  const cx = w / 2, cy = h / 2;

  for (let y = 0, i = 0; y < h; y++) {
    const dy = (y - cy) / cy;
    const gy = (y / grainScale) | 0;
    for (let x = 0; x < w; x++, i += 4) {
      let r = lr[data[i]], g = lg[data[i + 1]], b = lb[data[i + 2]];
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;

      r = lum + (r - lum) * sat;
      g = lum + (g - lum) * sat;
      b = lum + (b - lum) * sat;

      if (bw > 0) {
        const bl = 0.45 * r + 0.42 * g + 0.13 * b;
        r += (bl - r) * bw; g += (bl - g) * bw; b += (bl - b) * bw;
        lum = bl;
      }

      const sh = (1 - lum) * (1 - lum), hl = lum * lum;
      r += sr * sh + hr * hl;
      g += sg * sh + hg * hl;
      b += sb * sh + hb * hl;

      if (vig > 0) {
        const dx = (x - cx) / cx;
        const d = (dx * dx + dy * dy) / 2;
        const f = 1 - vig * 0.85 * Math.pow(d, 1.3);
        r *= f; g *= f; b *= f;
      }

      if (grain > 0) {
        const n = (hash((x / grainScale) | 0, gy) - 0.5) * grain * (1.2 - Math.abs(lum - 0.5));
        r += n; g += n; b += n;
      }

      data[i] = r * 255;
      data[i + 1] = g * 255;
      data[i + 2] = b * 255;
    }
  }
  return imageData;
}

// ===== HIỆU ỨNG =====
function formatStamp(date) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `'${yy} ${mm} ${dd}`;
}

function drawEffects(ctx, w, h) {
  const unit = Math.min(w, h) / 1000;

  if (state.fx.leak) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const grad = ctx.createRadialGradient(0, h * 0.25, 0, 0, h * 0.25, Math.max(w, h) * 0.75);
    grad.addColorStop(0, "rgba(255, 80, 30, 0.65)");
    grad.addColorStop(0.35, "rgba(255, 150, 60, 0.28)");
    grad.addColorStop(1, "rgba(255, 180, 90, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (state.fx.date) {
    const size = 42 * unit;
    ctx.save();
    ctx.font = `700 ${size}px "Courier New", Menlo, monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.shadowColor = "rgba(255, 90, 0, 0.9)";
    ctx.shadowBlur = size * 0.45;
    ctx.fillStyle = "#ff9a3c";
    const text = formatStamp(state.fileDate);
    ctx.fillText(text, w - 48 * unit, h - 40 * unit);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 214, 160, 0.85)";
    ctx.fillText(text, w - 48 * unit, h - 40 * unit);
    ctx.restore();
  }
}

// Ghép ảnh đã xử lý vào canvas kết quả (có thể thêm khung viền).
function compose(srcCanvas, original, plain = false) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const work = document.createElement("canvas");
  work.width = w; work.height = h;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  wctx.drawImage(srcCanvas, 0, 0);

  if (!original) {
    const data = wctx.getImageData(0, 0, w, h);
    const grainScale = Math.max(1, Math.round(Math.max(w, h) / PREVIEW_MAX));
    wctx.putImageData(processPixels(data, currentParams(), grainScale), 0, 0);
    if (!plain) drawEffects(wctx, w, h);
  }

  if (!state.fx.border || original || plain) return work;

  const pad = Math.round(Math.min(w, h) * 0.045);
  const bottom = pad * 3;
  const out = document.createElement("canvas");
  out.width = w + pad * 2;
  out.height = h + pad + bottom;
  const octx = out.getContext("2d");
  octx.fillStyle = "#f7f4ee";
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(work, pad, pad);
  octx.fillStyle = "#8b857c";
  octx.font = `500 ${Math.round(pad * 0.55)}px -apple-system, "Segoe UI", sans-serif`;
  octx.textBaseline = "middle";
  octx.fillText(`FilmRecipe · ${PRESETS[state.preset].name}`, pad, h + pad + bottom / 2);
  return out;
}

// ===== HIỂN THỊ =====
let frame = 0;
// Ảnh có khung thông số
function frameCanvas(src, width, photo, template = state.frame.template) {
  return FujiFrames.render({
    template,
    ratio: state.frame.ratio,
    theme: state.frame.theme,
    text: state.frame.text,
    signature: state.frame.signature,
    width,
    photo: photo || compose(src, false, true),
    info: state.info,
  });
}

function render() {
  if (!state.image) return;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const result = state.frame.enabled && !state.showOriginal
      ? frameCanvas(previewSrc, FRAME_PREVIEW_WIDTH)
      : compose(previewSrc, state.showOriginal, state.frame.enabled);
    view.width = result.width;
    view.height = result.height;
    view.getContext("2d").drawImage(result, 0, 0);
  });
}

function drawScaled(img, maxEdge, maxPixels) {
  let scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
  if (maxPixels) scale = Math.min(scale, Math.sqrt(maxPixels / (img.width * img.height)));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function buildThumbnails() {
  const strip = $("strip");
  strip.innerHTML = "";
  const size = 160;
  const img = state.image;
  const side = Math.min(img.width, img.height);
  const thumbSrc = document.createElement("canvas");
  thumbSrc.width = thumbSrc.height = size;
  thumbSrc.getContext("2d").drawImage(
    img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size,
  );
  const base = thumbSrc.getContext("2d").getImageData(0, 0, size, size);

  PRESETS.forEach((preset, index) => {
    const btn = document.createElement("button");
    btn.className = "preset" + (index === state.preset ? " active" : "");
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const data = new ImageData(new Uint8ClampedArray(base.data), size, size);
    const params = { ...NEUTRAL, ...preset.params };
    c.getContext("2d").putImageData(processPixels(data, params, 1), 0, 0);
    btn.append(c, preset.name);
    btn.addEventListener("click", () => {
      state.preset = index;
      state.strength = 1;
      $("strength").value = 100;
      $("strength-out").value = 100;
      strip.querySelectorAll(".preset").forEach((b, i) => b.classList.toggle("active", i === index));
      render();
    });
    strip.appendChild(btn);
  });
}

// ===== MỞ ẢNH =====
async function loadFile(file) {
  if (!file) return;
  let info = null;
  try {
    info = FujiExif.readFujiInfo(await file.arrayBuffer());
  } catch (err) {
    console.error(err);
  }
  // Tệp RAF: hiển thị ảnh JPEG nhúng bên trong
  const source = info && info.jpeg ? new Blob([info.jpeg], { type: "image/jpeg" }) : file;
  const url = URL.createObjectURL(source);
  const img = new Image();
  img.onload = () => {
    state.image = img;
    state.fileDate = (info && info.dateObj) || (file.lastModified ? new Date(file.lastModified) : new Date());
    $("fx-date-value").value = toDateInput(state.fileDate);
    const scaled = drawScaled(img, PREVIEW_MAX);
    previewSrc.width = scaled.width;
    previewSrc.height = scaled.height;
    previewSrc.getContext("2d").drawImage(scaled, 0, 0);

    $("empty").hidden = true;
    view.hidden = false;
    $("hint").hidden = false;
    $("panel").hidden = false;
    $("save").disabled = false;
    document.body.classList.add("editing");
    state.info = info;
    renderRecipe(info, file.name);
    showTab("info");
    buildThumbnails();
    render();
  };
  img.onerror = () => {
    if (info && info.hasRecipe) {
      toast("Không hiển thị được ảnh, nhưng vẫn đọc được thông số");
    } else {
      toast("Không mở được tệp này");
    }
  };
  img.src = url;
}

// ===== HIỂN THỊ CÔNG THỨC TỪ MÁY =====
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderRecipe(info, fileName) {
  const box = $("recipe");
  if (!info || !info.hasExif) {
    box.innerHTML = `
      <div class="notice">
        <p><strong>Ảnh này không còn thông tin máy ảnh.</strong></p>
        <p>Thông tin thường bị xóa khi ảnh được gửi qua Zalo, Messenger, Facebook, hoặc khi chụp màn hình.</p>
        <p>Hãy dùng ảnh gốc chuyển thẳng từ máy (qua app của Fujifilm hoặc đầu đọc thẻ nhớ). Nếu chọn từ app Ảnh không được, thử chọn qua mục <b>Chọn tệp</b> (app Tệp).</p>
      </div>`;
    return;
  }
  if (!info.isFuji) {
    box.innerHTML = `
      <div class="notice">
        <p><strong>Ảnh này không phải chụp bằng máy Fujifilm.</strong></p>
        <p>Máy chụp: ${escapeHtml(info.camera || "không rõ")}</p>
      </div>`;
    return;
  }

  const film = info.recipe.find(([k]) => k === "Giả lập phim");
  const rows = info.recipe
    .filter(([k]) => k !== "Giả lập phim")
    .map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`)
    .join("");
  const chips = info.exposure
    .map(([k, v]) => `<span class="chip"><b>${escapeHtml(k)}</b>${escapeHtml(v)}</span>`)
    .join("");
  const meta = [info.lens, info.date].filter(Boolean).map(escapeHtml).join(" · ");

  box.innerHTML = `
    <div class="recipe-head">
      <p class="recipe-camera">📷 ${escapeHtml(info.camera || "Fujifilm")}</p>
      ${meta ? `<p class="recipe-meta">${meta}</p>` : ""}
      ${film ? `<span class="recipe-film">${escapeHtml(film[1])}</span>` : ""}
    </div>
    ${info.hasRecipe ? `<dl class="recipe-list">${rows}</dl>` : `
      <div class="notice"><p>Ảnh có thông tin máy nhưng thiếu phần thông số màu của Fuji
      (có thể đã bị xóa khi chỉnh sửa hoặc chuyển ảnh).</p></div>`}
    ${chips ? `<div class="chips">${chips}</div>` : ""}
    ${info.hasRecipe ? `<div class="recipe-actions">
      <button class="btn small primary" id="copy-recipe">Sao chép công thức</button>
    </div>` : ""}`;

  const copyBtn = $("copy-recipe");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const text = FujiExif.recipeToText(info);
      try {
        await navigator.clipboard.writeText(text);
        toast("Đã sao chép công thức");
      } catch {
        if (navigator.share) navigator.share({ text }).catch(() => {});
        else toast("Không sao chép được");
      }
    });
  }
}

function toDateInput(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

["pick", "pick2", "pick3"].forEach((id) => {
  $(id).addEventListener("change", (e) => {
    loadFile(e.target.files[0]);
    e.target.value = "";
  });
});

// ===== LƯU ẢNH =====
async function save() {
  if (!state.image) return;
  const btn = $("save");
  btn.disabled = true;
  btn.textContent = "Đang xử lý…";
  await new Promise((r) => setTimeout(r, 30));

  try {
    const full = drawScaled(state.image, Infinity, EXPORT_MAX_PIXELS);
    const result = state.frame.enabled ? frameCanvas(full, FRAME_EXPORT_WIDTH) : compose(full, false);
    const blob = await new Promise((r) => result.toBlob(r, "image/jpeg", 0.92));
    const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    const name = `FilmRecipe_${stamp}.jpg`;
    const file = new File([blob], name, { type: "image/jpeg" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        toast("Xong! Chọn \"Lưu hình ảnh\" để cất vào Ảnh");
      } catch (err) {
        if (err.name !== "AbortError") downloadBlob(blob, name);
      }
    } else {
      downloadBlob(blob, name);
    }
  } catch (err) {
    console.error(err);
    toast("Lưu không thành công, hãy thử lại");
  } finally {
    btn.disabled = false;
    btn.textContent = "Lưu ảnh";
  }
}

function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Đã tải ảnh về");
}

$("save").addEventListener("click", save);

// ===== GIAO DIỆN ĐIỀU KHIỂN =====
function showTab(name) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((t) => (t.hidden = t.dataset.panel !== name));
  const wasFrame = state.frame.enabled;
  state.frame.enabled = name === "frame";
  if (state.frame.enabled) buildFrameOptions();
  if (wasFrame !== state.frame.enabled) render();
}

// ===== TAB KHUNG =====
function buildFrameOptions() {
  if (!state.image) return;
  const strip = $("frame-strip");
  const photo = compose(previewSrc, false, true);
  const small = drawScaled(photo, 480);
  strip.innerHTML = "";
  FujiFrames.TEMPLATES.forEach((tpl) => {
    const btn = document.createElement("button");
    btn.className = "frame-option" + (tpl.id === state.frame.template ? " active" : "");
    btn.dataset.template = tpl.id;
    const c = frameCanvas(null, 240, small, tpl.id);
    btn.append(c, tpl.name);
    btn.addEventListener("click", () => {
      state.frame.template = tpl.id;
      strip.querySelectorAll(".frame-option").forEach((b) => b.classList.toggle("active", b === btn));
      updateThemeVisibility();
      render();
    });
    strip.appendChild(btn);
  });
  updateThemeVisibility();
}

function updateThemeVisibility() {
  const tpl = FujiFrames.TEMPLATES.find((t) => t.id === state.frame.template);
  $("frame-theme").hidden = !(tpl && tpl.usesTheme);
}

function bindSeg(selector, key) {
  document.querySelectorAll(selector).forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(selector).forEach((b) => b.classList.toggle("active", b === btn));
      state.frame[key] = btn.dataset[key];
      buildFrameOptions();
      render();
    });
  });
}
bindSeg(".ratio-btn", "ratio");
bindSeg(".theme-btn", "theme");

let frameTextTimer = 0;
[["frame-recipe", "recipe"], ["frame-title", "title"], ["frame-location", "location"], ["frame-hashtags", "hashtags"]].forEach(([id, key]) => {
  $(id).addEventListener("input", (e) => {
    state.frame.text[key] = e.target.value;
    clearTimeout(frameTextTimer);
    frameTextTimer = setTimeout(() => { buildFrameOptions(); render(); }, 200);
  });
});
$("frame-signature").addEventListener("change", (e) => {
  state.frame.signature = e.target.checked;
  buildFrameOptions();
  render();
});
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => showTab(btn.dataset.tab));
});

$("strength").addEventListener("input", (e) => {
  state.strength = e.target.value / 100;
  $("strength-out").value = e.target.value;
  render();
});

const slidersBox = $("sliders");
SLIDERS.forEach((s) => {
  const label = document.createElement("label");
  label.className = "slider";
  label.innerHTML = `
    <span class="slider-head"><span>${s.label}</span><output>0</output></span>
    <input type="range" min="${s.min}" max="${s.max}" value="0" data-key="${s.key}">`;
  const input = label.querySelector("input");
  const out = label.querySelector("output");
  input.addEventListener("input", () => {
    state.adjust[s.key] = Number(input.value);
    out.value = input.value;
    render();
  });
  input.addEventListener("dblclick", () => {
    input.value = 0;
    input.dispatchEvent(new Event("input"));
  });
  slidersBox.appendChild(label);
});

$("reset").addEventListener("click", () => {
  slidersBox.querySelectorAll("input").forEach((input) => {
    input.value = 0;
    input.dispatchEvent(new Event("input"));
  });
});

["date", "border", "leak"].forEach((key) => {
  $(`fx-${key}`).addEventListener("change", (e) => {
    state.fx[key] = e.target.checked;
    render();
  });
});

$("fx-date-value").addEventListener("change", (e) => {
  if (e.target.value) {
    const [y, m, d] = e.target.value.split("-").map(Number);
    state.fileDate = new Date(y, m - 1, d);
    render();
  }
});

// Giữ ngón tay trên ảnh để so sánh với ảnh gốc
function setOriginal(show) {
  if (state.showOriginal === show) return;
  state.showOriginal = show;
  render();
}
view.addEventListener("pointerdown", () => setOriginal(true));
["pointerup", "pointercancel", "pointerleave"].forEach((ev) =>
  view.addEventListener(ev, () => setOriginal(false)));
view.addEventListener("contextmenu", (e) => e.preventDefault());

let toastTimer = 0;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2800);
}

// ===== CHẠY NHƯ APP (dùng được cả khi không có mạng) =====
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
