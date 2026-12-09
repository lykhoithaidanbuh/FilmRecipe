// Vẽ khung có thông số cho ảnh (để đăng Facebook / Instagram).
// FujiFrames.render(opts) trả về một <canvas> đã vẽ xong.

(function () {
  const TEMPLATES = [
    { id: "minimal", name: "Tối giản", usesTheme: true },
    { id: "side", name: "Thẻ bên", usesTheme: false },
    { id: "grid", name: "Lưới ô", usesTheme: false },
    { id: "palette", name: "Bảng màu", usesTheme: true },
    { id: "film", name: "Cuộn phim", usesTheme: true },
  ];

  const SANS = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif';
  const MONO = '"SF Mono", Menlo, Consolas, "Courier New", monospace';
  const font = (weight, size, family = SANS) => `${weight} ${Math.max(1, Math.round(size))}px ${family}`;

  const THEMES = {
    light: { bg: "#f7f5f0", ink: "#1b1a18", muted: "#8a857c", line: "#dcd7ce", card: "#ffffff" },
    dark: { bg: "#101010", ink: "#f2efe9", muted: "#8f8a82", line: "#2c2a27", card: "#1a1918" },
  };

  // ===== TIỆN ÍCH =====
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.round(w);
    c.height = Math.round(h);
    return c;
  }

  // Khung lớn nhất có tỉ lệ của ảnh, nằm giữa ô (bx, by, bw, bh)
  function fitContain(sw, sh, bx, by, bw, bh) {
    const s = Math.min(bw / sw, bh / sh);
    const w = sw * s, h = sh * s;
    return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w, h };
  }

  // Phủ kín ô, cắt phần thừa
  function drawCover(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPhoto(ctx, photo, box, radius = 0) {
    ctx.save();
    if (radius > 0) { roundRectPath(ctx, box.x, box.y, box.w, box.h, radius); ctx.clip(); }
    ctx.drawImage(photo, box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  // Ngắt dòng theo chiều rộng; quá số dòng thì thêm "…"
  function wrapText(ctx, text, maxWidth, maxLines = 1) {
    text = String(text || "").trim();
    if (!text) return [];
    const words = text.split(/\s+/);
    const lines = [];
    let line = "";
    for (let i = 0; i < words.length; i++) {
      let word = words[i];
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width <= maxWidth) { line = test; continue; }
      if (line) { lines.push(line); line = ""; }
      // Từ quá dài so với một dòng: cắt theo ký tự
      while (ctx.measureText(word).width > maxWidth && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && ctx.measureText(word.slice(0, n)).width > maxWidth) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
      if (lines.length >= maxLines) break;
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines.length = maxLines;
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
      lines[maxLines - 1] = last.trimEnd() + "…";
    }
    return lines;
  }

  // Một dòng, rút gọn nếu dài
  function fitLine(ctx, text, maxWidth) {
    return wrapText(ctx, text, maxWidth, 1)[0] || "";
  }

  // Nền là chính tấm ảnh làm mờ (thu nhỏ rồi phóng to, chạy được cả trên Safari cũ)
  function drawBlurredBackground(ctx, photo, w, h, darken = 0.35) {
    const small = makeCanvas(Math.max(8, w / 48), Math.max(8, h / 48));
    const sctx = small.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    drawCover(sctx, photo, 0, 0, small.width, small.height);
    const mid = makeCanvas(small.width * 4, small.height * 4);
    const mctx = mid.getContext("2d");
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = "high";
    mctx.drawImage(small, 0, 0, mid.width, mid.height);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(mid, 0, 0, w, h);
    ctx.fillStyle = `rgba(0, 0, 0, ${darken})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // ===== DỮ LIỆU TỪ THÔNG SỐ =====
  function get(info, label) {
    if (!info || !info.recipe) return null;
    const item = info.recipe.find(([k]) => k === label);
    return item ? item[1] : null;
  }

  function filmSim(info) { return get(info, "Giả lập phim"); }

  function cameraModel(info) {
    if (!info || !info.camera) return null;
    return info.camera.replace(/^fujifilm\s*/i, "").trim() || info.camera;
  }

  function dateText(info) {
    const d = info && info.dateObj;
    if (!d) return null;
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
  }

  function exposureValue(info, label) {
    if (!info || !info.exposure) return null;
    const item = info.exposure.find(([k]) => k === label);
    return item ? item[1] : null;
  }

  // Các mục công thức (trừ giả lập phim) dạng {label, value}
  function recipeItems(info) {
    if (!info || !info.recipe) return [];
    return info.recipe
      .filter(([k, v]) => k !== "Giả lập phim" && v !== null && v !== undefined && v !== "")
      .map(([label, value]) => ({ label, value: String(value) }));
  }

  // Tên ngắn cho ô nhỏ
  const SHORT = {
    "Grain Effect": "Grain",
    "Color Chrome Effect": "Color Chrome",
    "Color Chrome FX Blue": "CC FX Blue",
    "White Balance": "WB",
    "WB Shift": "WB Shift",
    "Dynamic Range": "DR",
    "D-Range Priority": "D-Range",
    "Monochromatic Color (WC)": "Mono WC",
    "Monochromatic Color (MG)": "Mono MG",
    "High ISO NR": "Noise Red.",
  };
  const shortLabel = (label) => SHORT[label] || label;

  function textOf(opts) {
    const t = opts.text || {};
    return {
      title: String(t.title || "").trim(),
      location: String(t.location || "").trim(),
      hashtags: String(t.hashtags || "").trim(),
    };
  }

  // ===== MÀU CHỦ ĐẠO =====
  function hex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }

  function extractPalette(source, count = 4) {
    const size = 64;
    const c = makeCanvas(size, size);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    drawCover(ctx, source, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
      let b = buckets.get(key);
      if (!b) { b = { n: 0, r: 0, g: 0, b: 0 }; buckets.set(key, b); }
      b.n++; b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2];
    }
    const sorted = [...buckets.values()]
      .sort((a, b) => b.n - a.n)
      .map((b) => [b.r / b.n, b.g / b.n, b.b / b.n]);
    const chosen = [];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const col of sorted) {
      if (chosen.every((c2) => dist(c2, col) > 40)) chosen.push(col);
      if (chosen.length === count) break;
    }
    // Ảnh ít màu: thêm sắc sáng/tối của màu đầu tiên cho đủ số lượng
    const baseCol = chosen[0] || [128, 128, 128];
    let k = 1;
    while (chosen.length < count) {
      const f = k % 2 ? 1 + 0.25 * k : 1 - 0.2 * k;
      chosen.push(baseCol.map((v) => v * f));
      k++;
    }
    // Xếp từ tối đến sáng cho dễ nhìn
    const lum = (c2) => 0.299 * c2[0] + 0.587 * c2[1] + 0.114 * c2[2];
    return chosen.sort((a, b) => lum(a) - lum(b)).map((c2) => hex(c2[0], c2[1], c2[2]));
  }

  // ===== KÍCH THƯỚC =====
  // Trả về chiều cao khung; với "original", tính theo ảnh + phần khung (chromeH) + phần lề ngang (sideW)
  function frameHeight(ratio, W, photo, chromeH, sideW = 0) {
    if (ratio === "1:1") return W;
    if (ratio === "9:16") return Math.round((W * 16) / 9);
    if (ratio === "original") return Math.round(((W - sideW) * photo.height) / photo.width + chromeH);
    return Math.round((W * 5) / 4);
  }

  function drawSignature(ctx, x, y, size, color, align = "right") {
    ctx.save();
    ctx.font = font(600, size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText("FujiReceip", x, y);
    ctx.restore();
  }

  // Vẽ các mảnh chữ nối nhau trên một dòng, canh giữa
  function drawRunsCentered(ctx, runs, cx, y, maxWidth) {
    let total = 0;
    for (const r of runs) { ctx.font = r.font; total += ctx.measureText(r.text).width; }
    const scale = total > maxWidth ? maxWidth / total : 1;
    let x = cx - (total * scale) / 2;
    ctx.save();
    ctx.textAlign = "left";
    ctx.translate(x, y);
    ctx.scale(scale, 1);
    let dx = 0;
    for (const r of runs) {
      ctx.font = r.font;
      ctx.fillStyle = r.color;
      ctx.fillText(r.text, dx, 0);
      dx += ctx.measureText(r.text).width;
    }
    ctx.restore();
  }

  // ===== MẪU 1: TỐI GIẢN =====
  function renderMinimal(opts) {
    const W = opts.width;
    const th = THEMES[opts.theme] || THEMES.light;
    const { info, photo } = opts;
    const t = textOf(opts);
    const u = W / 1000;
    const pad = 55 * u;
    const maxW = W - pad * 2;

    const model = cameraModel(info);
    const film = filmSim(info);
    const meta = [dateText(info), t.location].filter(Boolean).join("  ·  ");

    // Đo phần chữ để biết phần khung dưới cao bao nhiêu
    const probe = makeCanvas(1, 1).getContext("2d");
    probe.font = font(600, 34 * u);
    const titleLines = wrapText(probe, t.title, maxW, 2);
    probe.font = font(400, 22 * u);
    const tagLines = wrapText(probe, t.hashtags, maxW, 2);

    const rows = [];
    if (titleLines.length) rows.push({ kind: "title", h: 46 * u * titleLines.length });
    if (model || film) rows.push({ kind: "main", h: 40 * u });
    if (meta) rows.push({ kind: "meta", h: 34 * u });
    if (tagLines.length) rows.push({ kind: "tags", h: 32 * u * tagLines.length });
    const textH = rows.reduce((s, r) => s + r.h, 0);
    const infoH = Math.max(130 * u, textH + 90 * u);

    const H = frameHeight(opts.ratio, W, photo, pad + infoH, pad * 2);
    const c = makeCanvas(W, H);
    const ctx = c.getContext("2d");
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    const area = { x: pad, y: pad, w: maxW, h: H - pad - infoH };
    const box = fitContain(photo.width, photo.height, area.x, area.y, area.w, area.h);
    // Canh cả cụm (ảnh + chữ) vào giữa khung theo chiều dọc
    const gap = 50 * u;
    const groupH = box.h + gap + textH;
    box.y = Math.max(pad, (H - groupH) / 2 - 10 * u);
    drawPhoto(ctx, photo, box);

    const cx = W / 2;
    let y = box.y + box.h + gap;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const r of rows) {
      if (r.kind === "title") {
        ctx.font = font(600, 34 * u);
        ctx.fillStyle = th.ink;
        titleLines.forEach((line, i) => ctx.fillText(line, cx, y + 36 * u + i * 46 * u));
      } else if (r.kind === "main") {
        const runs = [];
        if (model) runs.push({ text: model, font: font(800, 26 * u), color: th.ink });
        if (model && film) runs.push({ text: "   |   ", font: font(300, 26 * u), color: th.muted });
        if (film) runs.push({ text: film.toUpperCase(), font: font(500, 26 * u), color: th.ink });
        drawRunsCentered(ctx, runs, cx, y + 30 * u, maxW);
      } else if (r.kind === "meta") {
        ctx.font = font(400, 22 * u);
        ctx.fillStyle = th.muted;
        ctx.fillText(fitLine(ctx, meta, maxW), cx, y + 26 * u);
      } else if (r.kind === "tags") {
        ctx.font = font(400, 22 * u);
        ctx.fillStyle = th.muted;
        tagLines.forEach((line, i) => ctx.fillText(line, cx, y + 24 * u + i * 32 * u));
      }
      y += r.h;
    }

    if (opts.signature) drawSignature(ctx, W - pad, H - 24 * u, 16 * u, th.muted);
    return c;
  }

  const RENDERERS = { minimal: renderMinimal };

  function render(opts) {
    const o = {
      template: "minimal", ratio: "4:5", theme: "light", width: 1080, info: null, signature: true, text: {},
      ...opts,
    };
    if (!o.photo || !o.photo.width) throw new Error("Thiếu ảnh");
    const fn = RENDERERS[o.template];
    if (!fn) throw new Error(`Chưa có mẫu "${o.template}"`);
    return fn(o);
  }

  window.FujiFrames = {
    TEMPLATES, render, extractPalette,
    // dùng chung cho các mẫu khác
    _util: { makeCanvas, fitContain, drawCover, roundRectPath, drawPhoto, wrapText, fitLine, drawBlurredBackground,
      filmSim, cameraModel, dateText, exposureValue, recipeItems, shortLabel, textOf, frameHeight, drawSignature,
      drawRunsCentered, font, SANS, MONO, THEMES, RENDERERS },
  };
})();
