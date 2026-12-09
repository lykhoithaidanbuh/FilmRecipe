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

  // Tên máy đầy đủ cho tiêu đề lớn: "FUJIFILM X-T5" → "Fujifilm X-T5"
  function cameraName(info) {
    if (!info || !info.camera) return null;
    const model = cameraModel(info);
    return /^fujifilm/i.test(info.camera) && model !== info.camera ? `Fujifilm ${model}` : info.camera;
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
      recipe: String(t.recipe || "").trim(),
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
    ctx.fillText("FilmRecipe", x, y);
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
    probe.font = font(600, 26 * u);
    const recipeLine = t.recipe ? fitLine(probe, `“${t.recipe}”`, maxW) : "";
    probe.font = font(400, 22 * u);
    const tagLines = wrapText(probe, t.hashtags, maxW, 2);

    const rows = [];
    if (titleLines.length) rows.push({ kind: "title", h: 46 * u * titleLines.length });
    if (recipeLine) rows.push({ kind: "recipe", h: 40 * u });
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
    FujiFrames._lastLayout = { photo: box };

    const cx = W / 2;
    let y = box.y + box.h + gap;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const r of rows) {
      if (r.kind === "title") {
        ctx.font = font(600, 34 * u);
        ctx.fillStyle = th.ink;
        titleLines.forEach((line, i) => ctx.fillText(line, cx, y + 36 * u + i * 46 * u));
      } else if (r.kind === "recipe") {
        ctx.font = font(600, 26 * u);
        ctx.fillStyle = th.ink;
        ctx.fillText(recipeLine, cx, y + 30 * u);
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

  // ===== DÒNG CHỮ CHẢY (cho các đoạn "NHÃN: giá trị") =====
  // atoms: [{parts: [{text, font, color}]}]; mỗi atom không bị ngắt giữa chừng
  function layoutAtoms(ctx, atoms, maxWidth, gap) {
    const lines = [];
    let line = [], lineW = 0;
    for (const atom of atoms) {
      let w = 0;
      for (const part of atom.parts) { ctx.font = part.font; part.w = ctx.measureText(part.text).width; w += part.w; }
      atom.w = Math.min(w, maxWidth);
      atom.scale = w > maxWidth ? maxWidth / w : 1;
      const need = line.length ? gap + atom.w : atom.w;
      if (line.length && lineW + need > maxWidth) { lines.push(line); line = []; lineW = 0; }
      lineW += line.length ? gap + atom.w : atom.w;
      line.push(atom);
    }
    if (line.length) lines.push(line);
    return lines;
  }

  function drawAtomLines(ctx, lines, x, y, lineH, gap) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    lines.forEach((line, li) => {
      let dx = x;
      for (const atom of line) {
        ctx.save();
        ctx.translate(dx, y + li * lineH);
        ctx.scale(atom.scale, 1);
        let px = 0;
        for (const part of atom.parts) {
          ctx.font = part.font;
          ctx.fillStyle = part.color;
          ctx.fillText(part.text, px, 0);
          px += part.w;
        }
        ctx.restore();
        dx += atom.w + gap;
      }
    });
    ctx.restore();
  }

  // Mục công thức + ISO + bù sáng (để hiện đầy đủ trong khung)
  function allItems(info) {
    const items = recipeItems(info);
    const iso = exposureValue(info, "ISO");
    const ev = exposureValue(info, "Bù sáng");
    if (iso) items.push({ label: "ISO", value: iso });
    if (ev) items.push({ label: "Exposure", value: ev.replace(/\s*EV$/, "") + " EV" });
    return items;
  }

  // Kích thước ảnh lớn nhất trong ô (rộng tối đa maxW, cao tối đa maxH)
  function photoSize(photo, maxW, maxH) {
    const s = Math.min(maxW / photo.width, maxH / photo.height);
    return { w: photo.width * s, h: photo.height * s };
  }

  // ===== MẪU 2: THẺ BÊN =====
  function renderSide(opts) {
    const W = opts.width;
    const { info, photo } = opts;
    const t = textOf(opts);
    const u = W / 1000;
    const m = 40 * u, p = 22 * u, barH = 104 * u, barGap = 22 * u;
    const film = filmSim(info);
    const items = recipeItems(info);
    const list = film ? [{ label: "Film Simulation", value: film }, ...items] : items;
    // Ảnh ngang hoặc khổ story: xếp thông số dưới ảnh; ảnh dọc: cột thông số bên phải
    const stacked = opts.ratio === "9:16" || photo.width > photo.height * 1.1;
    const gridCols = opts.ratio === "9:16" ? 3 : 4;
    const cellH = 58 * u;
    const gridRows = splitRows(list, gridCols);
    const colW = list.length && !stacked ? 250 * u : 0;
    const hasBar = !!(t.recipe || t.title || t.hashtags || cameraModel(info) || opts.signature);

    let H;
    const chromeV = m * 2 + (hasBar ? barH + barGap : 0) + p * 2;
    if (opts.ratio === "original") {
      const photoW = W - m * 2 - p * 2 - (colW ? colW + p : 0);
      const extra = stacked ? gridRows.length * cellH + p : 0;
      H = Math.max(chromeV + (photoW * photo.height) / photo.width + extra, chromeV + (stacked ? 0 : list.length * 50 * u));
    } else {
      H = frameHeight(opts.ratio, W, photo, 0);
    }
    H = Math.round(H);

    const c = makeCanvas(W, H);
    const ctx = c.getContext("2d");
    drawBlurredBackground(ctx, photo, W, H, 0.38);

    // Thẻ chính
    const card = { x: m, y: m, w: W - m * 2, h: H - m * 2 - (hasBar ? barH + barGap : 0) };
    ctx.save();
    roundRectPath(ctx, card.x, card.y, card.w, card.h, 36 * u);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.restore();

    const inner = { x: card.x + p, y: card.y + p, w: card.w - p * 2, h: card.h - p * 2 };
    const labelColor = "rgba(255, 255, 255, 0.62)";

    if (!stacked) {
      const photoArea = { x: inner.x, y: inner.y, w: inner.w - (colW ? colW + p : 0), h: inner.h };
      const pbox = fitContain(photo.width, photo.height, photoArea.x, photoArea.y, photoArea.w, photoArea.h);
      drawPhoto(ctx, photo, pbox, 22 * u);
      FujiFrames._lastLayout = { photo: pbox };
      if (list.length) {
        const x = photoArea.x + photoArea.w + p;
        const rowH = Math.min(58 * u, inner.h / list.length);
        const k = rowH / (58 * u);
        let y = inner.y + (inner.h - rowH * list.length) / 2;
        for (const it of list) {
          ctx.textAlign = "left";
          ctx.font = font(400, 15 * u * Math.max(k, 0.75));
          ctx.fillStyle = labelColor;
          ctx.fillText(fitLine(ctx, it.label, colW), x, y + 19 * u * k);
          ctx.font = font(650, 21 * u * Math.max(k, 0.75));
          ctx.fillStyle = "#ffffff";
          ctx.fillText(fitLine(ctx, it.value, colW), x, y + 45 * u * k);
          y += rowH;
        }
      }
    } else {
      const gridH = gridRows.length * cellH;
      const photoArea = { x: inner.x, y: inner.y, w: inner.w, h: inner.h - (gridRows.length ? gridH + p : 0) };
      const pbox = fitContain(photo.width, photo.height, photoArea.x, photoArea.y, photoArea.w, photoArea.h);
      drawPhoto(ctx, photo, pbox, 22 * u);
      FujiFrames._lastLayout = { photo: pbox };
      // Mỗi hàng chia đều bề ngang
      gridRows.forEach((row, ri) => {
        const cellW = inner.w / row.length;
        row.forEach((it, i) => {
          const x = inner.x + i * cellW + 6 * u;
          const y = photoArea.y + photoArea.h + p + ri * cellH;
          ctx.textAlign = "left";
          ctx.font = font(400, 15 * u);
          ctx.fillStyle = labelColor;
          ctx.fillText(fitLine(ctx, it.label, cellW - 12 * u), x, y + 19 * u);
          ctx.font = font(650, 21 * u);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(fitLine(ctx, it.value, cellW - 12 * u), x, y + 45 * u);
        });
      });
    }

    // Dải dưới: tiêu đề + hashtag
    if (hasBar) {
      const bar = { x: m, y: H - m - barH, w: W - m * 2, h: barH };
      ctx.save();
      roundRectPath(ctx, bar.x, bar.y, bar.w, bar.h, barH / 2);
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2 * u;
      ctx.stroke();
      ctx.restore();
      const tx = bar.x + 38 * u;
      const textW = bar.w - 88 * u - (opts.signature ? 150 * u : 0);
      const iso = exposureValue(info, "ISO");
      const ev = exposureValue(info, "Bù sáng");
      const shot = [iso && `ISO ${iso}`, ev && ev.replace(/\s*EV$/, "") + " EV"].filter(Boolean).join(" · ");
      const mainText = t.recipe || t.title || cameraModel(info) || "";
      const sub = [t.recipe && t.title, t.location, t.hashtags].filter(Boolean).join("  ·  ") ||
        [mainText !== cameraModel(info) && cameraModel(info), dateText(info), shot].filter(Boolean).join("  ·  ");
      ctx.textAlign = "left";
      if (mainText) {
        ctx.font = font(700, 28 * u);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(fitLine(ctx, mainText, textW), tx, bar.y + (sub && mainText !== sub ? 46 : 62) * u);
      }
      if (sub && sub !== mainText) {
        ctx.font = font(400, 18 * u);
        ctx.fillStyle = labelColor;
        ctx.fillText(fitLine(ctx, sub, textW), tx, bar.y + 76 * u);
      }
      if (opts.signature) {
        const cx = bar.x + bar.w - 60 * u, cy = bar.y + bar.h / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 38 * u, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.font = font(800, 17 * u);
        ctx.fillText("FILM", cx, cy - 2 * u);
        ctx.font = font(600, 13 * u);
        ctx.fillStyle = "#e8913a";
        ctx.fillText("RECIPE", cx, cy + 16 * u);
      }
    }
    return c;
  }

  // ===== MẪU 3: LƯỚI Ô =====
  // Ảnh là phần chính; ô thông số nhỏ gọn, mỗi hàng luôn kín bề ngang
  function drawTile(ctx, x, y, w, h, value, label, u) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, Math.min(16 * u, h * 0.25));
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.textAlign = "center";
    const cx = x + w / 2;
    ctx.font = font(700, h * 0.32);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fitLine(ctx, value, w - 12 * u), cx, y + h * 0.52);
    ctx.font = font(400, h * 0.19);
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.fillText(fitLine(ctx, label, w - 10 * u), cx, y + h * 0.82);
    ctx.restore();
  }

  // Chia n ô thành các hàng đều nhau (tối đa maxPerRow ô một hàng)
  function splitRows(items, maxPerRow) {
    if (!items.length) return [];
    const rows = Math.ceil(items.length / maxPerRow);
    const base = Math.floor(items.length / rows);
    const extra = items.length % rows; // các hàng đầu có thêm 1 ô
    const out = [];
    let i = 0;
    for (let r = 0; r < rows; r++) {
      const n = base + (r < extra ? 1 : 0);
      out.push(items.slice(i, i + n));
      i += n;
    }
    return out;
  }

  function renderGrid(opts) {
    const W = opts.width;
    const { info, photo } = opts;
    const t = textOf(opts);
    const u = W / 1000;
    const m = 36 * u, gap = 10 * u;
    const film = filmSim(info);
    const items = recipeItems(info);
    const wb = items.find((i) => i.label === "White Balance");
    const shift = items.find((i) => i.label === "WB Shift");
    const grain = items.find((i) => i.label === "Grain Effect");
    const big = [];
    if (film) big.push({ value: film, label: "Film Simulation" });
    if (wb) big.push({ value: wb.value, label: shift ? `WB · ${shift.value}` : "White Balance" });
    if (grain) big.push({ value: grain.value, label: "Grain Effect" });
    const small = items.filter((i) => i !== wb && i !== shift && i !== grain);
    const rows = [];
    if (big.length) rows.push({ h: 78 * u, items: big });
    for (const r of splitRows(small.map((i) => ({ value: i.value, label: shortLabel(i.label), raw: i.label })), 6)) {
      rows.push({ h: 62 * u, items: r });
    }
    const tilesH = rows.reduce((sum, r) => sum + r.h, 0) + Math.max(0, rows.length - 1) * gap;

    const headerH = (t.recipe ? 124 : 92) * u;
    const photoGap = 18 * u;
    const footer = [t.title, t.location, t.hashtags].filter(Boolean).join("  ·  ");
    const footerH = footer ? 40 * u : 0;
    const chrome = m * 2 + headerH + (tilesH ? photoGap + tilesH : 0) + footerH;
    const H = opts.ratio === "original"
      ? Math.round(chrome + ((W - m * 2) * photo.height) / photo.width)
      : frameHeight(opts.ratio, W, photo, 0);

    const c = makeCanvas(W, H);
    const ctx = c.getContext("2d");
    drawBlurredBackground(ctx, photo, W, H, 0.3);

    // Ảnh lớn nhất có thể; cả cụm nội dung canh giữa theo chiều dọc
    const size = photoSize(photo, W - m * 2, Math.max(H - chrome, 100 * u));
    const contentH = headerH + size.h + (tilesH ? photoGap + tilesH : 0) + footerH;
    let y = Math.max(m, (H - contentH) / 2);

    // Tiêu đề
    const sigW = opts.signature ? 170 * u : 0;
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = font(800, 40 * u);
    const heading = cameraName(info) || film || "Film Recipe";
    ctx.fillText(fitLine(ctx, heading, W - m * 2 - sigW), m, y + 40 * u);
    let subY = y + 72 * u;
    if (t.recipe) {
      ctx.font = font(700, 24 * u);
      ctx.fillStyle = "#f0a35a";
      ctx.fillText(fitLine(ctx, t.recipe, W - m * 2 - sigW), m, y + 76 * u);
      subY = y + 106 * u;
    }
    const iso = exposureValue(info, "ISO");
    const ev = exposureValue(info, "Bù sáng");
    const subHead = [heading !== cameraName(info) && cameraModel(info), dateText(info), iso && `ISO ${iso}`, ev && ev.replace(/\s*EV$/, "") + " EV"]
      .filter(Boolean).join(" · ");
    ctx.font = font(400, 19 * u);
    ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    if (subHead) ctx.fillText(fitLine(ctx, subHead, W - m * 2 - sigW), m, subY);
    if (opts.signature) {
      ctx.textAlign = "right";
      ctx.font = font(800, 24 * u);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("FILM", W - m, y + 32 * u);
      ctx.fillStyle = "#e8913a";
      ctx.fillText("RECIPE", W - m, y + 60 * u);
    }
    y += headerH;

    // Ảnh
    const box = { x: (W - size.w) / 2, y, w: size.w, h: size.h };
    drawPhoto(ctx, photo, box, 22 * u);
    y += size.h + (tilesH ? photoGap : 0);

    // Ô thông số: mỗi hàng chia đều bề ngang
    const rowsInfo = [];
    for (const row of rows) {
      const n = row.items.length;
      const tw = (W - m * 2 - gap * (n - 1)) / n;
      row.items.forEach((it, i) => drawTile(ctx, m + i * (tw + gap), y, tw, row.h, it.value, it.label, u));
      rowsInfo.push({ left: m, right: m + n * tw + (n - 1) * gap });
      y += row.h + gap;
    }

    if (footer) {
      ctx.textAlign = "center";
      ctx.font = font(400, 19 * u);
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillText(fitLine(ctx, footer, W - m * 2), W / 2, y - gap + 30 * u);
    }
    FujiFrames._lastLayout = { photo: box, rows: rowsInfo, labels: small.map((i) => i.label) };
    return c;
  }

  // ===== MẪU 4: BẢNG MÀU =====
  function renderPalette(opts) {
    const W = opts.width;
    const th = THEMES[opts.theme] || THEMES.light;
    const panelBg = opts.theme === "dark" ? "#141413" : "#ffffff";
    const { info, photo } = opts;
    const t = textOf(opts);
    const u = W / 1000;
    const m = 52 * u;
    const innerW = W - m * 2;
    const film = filmSim(info);
    const items = allItems(info);
    const colors = extractPalette(photo, 4);

    const probe = makeCanvas(1, 1).getContext("2d");
    const atoms = items.map((it) => ({
      parts: [
        { text: it.label.toUpperCase() + ": ", font: font(700, 17 * u), color: th.ink },
        { text: it.value, font: font(400, 17 * u), color: th.muted },
      ],
    }));
    const flowGap = 16 * u, lineH = 30 * u;
    const flow = layoutAtoms(probe, atoms, innerW, flowGap);
    const meta = [dateText(info), t.title, t.location, t.hashtags].filter(Boolean).join("  ·  ");
    const heading = cameraName(info) || film || "Film Recipe";
    const filmLine = heading !== film ? film : null;

    const titleH = (t.recipe ? 110 : 74) * u;
    const filmH = filmLine ? 62 * u : 0;
    const flowH = flow.length ? flow.length * lineH + 18 * u : 0;
    const metaH = meta || opts.signature ? 56 * u : 0;
    const panelH = 36 * u + titleH + filmH + flowH + metaH + 24 * u;

    const H = opts.ratio === "original"
      ? Math.round((W * photo.height) / photo.width + panelH)
      : frameHeight(opts.ratio, W, photo, 0);
    const size = photoSize(photo, W, Math.max(H - panelH, 100 * u));
    const blockH = size.h + panelH;
    const top = Math.max(0, (H - blockH) / 2);

    const c = makeCanvas(W, H);
    const ctx = c.getContext("2d");
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);
    // Ảnh tràn ngang (nếu ảnh dọc quá cao thì thu lại, canh giữa)
    ctx.fillStyle = panelBg;
    ctx.fillRect(0, top, W, blockH);
    drawPhoto(ctx, photo, { x: (W - size.w) / 2, y: top, w: size.w, h: size.h });
    FujiFrames._lastLayout = { photo: { x: (W - size.w) / 2, y: top, w: size.w, h: size.h } };

    let y = top + size.h + 36 * u;
    // Tiêu đề + chấm màu
    const dotR = 22 * u, dotGap = 16 * u;
    const dotsW = colors.length * dotR * 2 + (colors.length - 1) * dotGap;
    ctx.textAlign = "left";
    ctx.font = font(800, 38 * u);
    ctx.fillStyle = th.ink;
    ctx.fillText(fitLine(ctx, heading, innerW - dotsW - 30 * u), m, y + 40 * u);
    if (t.recipe) {
      ctx.font = font(600, 24 * u);
      ctx.fillStyle = th.muted;
      ctx.fillText(fitLine(ctx, t.recipe, innerW - dotsW - 30 * u), m, y + 80 * u);
    }
    colors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(W - m - dotsW + dotR + i * (dotR * 2 + dotGap), y + 26 * u, dotR, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = th.line;
      ctx.lineWidth = 1.5 * u;
      ctx.stroke();
    });
    y += titleH;

    if (filmH) {
      ctx.strokeStyle = th.line;
      ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.moveTo(m, y); ctx.lineTo(W - m, y); ctx.stroke();
      ctx.fillStyle = th.ink;
      ctx.textAlign = "left";
      ctx.font = font(800, 27 * u);
      ctx.fillText(fitLine(ctx, filmLine.toUpperCase(), innerW), m, y + 42 * u);
      y += filmH;
      ctx.beginPath(); ctx.moveTo(m, y); ctx.lineTo(W - m, y); ctx.stroke();
    }

    if (flow.length) {
      drawAtomLines(ctx, flow, m, y + 36 * u, lineH, flowGap);
      y += flowH;
    }

    if (metaH) {
      ctx.textAlign = "left";
      ctx.font = font(400, 18 * u);
      ctx.fillStyle = th.muted;
      ctx.fillText(fitLine(ctx, meta, innerW - (opts.signature ? 160 * u : 0)), m, y + 36 * u);
      if (opts.signature) drawSignature(ctx, W - m, y + 36 * u, 17 * u, th.muted);
    }
    return c;
  }

  // ===== MẪU 5: CUỘN PHIM =====
  // Ảnh lớn trong dải phim; thông số in nhỏ dọc mép phim và 3 cột gọn bên dưới
  function renderFilm(opts) {
    const W = opts.width;
    const dark = opts.theme === "dark";
    const bg = dark ? "#0b0b0b" : "#ece6db";
    const ink = dark ? "#efe9df" : "#1d1a16";
    const muted = dark ? "#8f8a82" : "#7a7268";
    const strip = "#17130f";
    const hole = dark ? "#3a3530" : "#ece6db";
    const orange = "#f0913a";
    const { info, photo } = opts;
    const t = textOf(opts);
    const u = W / 1000;
    const m = 36 * u;
    const film = filmSim(info);
    const iso = exposureValue(info, "ISO");
    const ev = exposureValue(info, "Bù sáng");
    const items = recipeItems(info);
    const dr = items.find((i) => i.label === "Dynamic Range" || i.label === "D-Range Priority");
    const listItems = items.filter((i) => i !== dr);

    // Phần chữ bên dưới dải phim
    const probe = makeCanvas(1, 1).getContext("2d");
    probe.font = font(700, 28 * u);
    const titleLines = wrapText(probe, [t.recipe, t.title].filter(Boolean).join("  ·  "), W - m * 2, 1);
    const meta = [dateText(info), t.location, t.hashtags].filter(Boolean).join("  ·  ");
    const cols = 3, rowH = 26 * u;
    const listRows = Math.ceil(listItems.length / cols);
    const listH = listRows * rowH;
    const infoH = (titleLines.length ? 38 * u : 0) + (meta ? 30 * u : 0) + (listH ? listH + 14 * u : 0) + 12 * u;

    const holesH = 40 * u, edgeH = 30 * u, sideM = 24 * u, below = 22 * u;
    const stripChrome = holesH * 2 + edgeH * 2;
    const H = opts.ratio === "original"
      ? Math.round(stripChrome + ((W - sideM * 2) * photo.height) / photo.width + below + infoH + m * 2)
      : frameHeight(opts.ratio, W, photo, 0);
    const size = photoSize(photo, W - sideM * 2, Math.max(H - stripChrome - below - infoH - m * 2, 100 * u));
    const stripH = stripChrome + size.h;
    const blockH = stripH + below + infoH;
    const top = Math.max(m, (H - blockH) / 2);

    const c = makeCanvas(W, H);
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Dải phim + lỗ răng cưa
    ctx.fillStyle = strip;
    ctx.fillRect(0, top, W, stripH);
    const holeW = 24 * u, holeH = 17 * u, holeStep = 50 * u;
    ctx.fillStyle = hole;
    for (let x = 14 * u; x < W; x += holeStep) {
      roundRectPath(ctx, x, top + (holesH - holeH) / 2, holeW, holeH, 4 * u); ctx.fill();
      roundRectPath(ctx, x, top + stripH - (holesH + holeH) / 2, holeW, holeH, 4 * u); ctx.fill();
    }
    const box = { x: (W - size.w) / 2, y: top + holesH + edgeH, w: size.w, h: size.h };
    drawPhoto(ctx, photo, box);
    FujiFrames._lastLayout = { photo: box };

    // Chữ cam dọc mép phim
    ctx.font = font(700, 15 * u, MONO);
    ctx.fillStyle = orange;
    ctx.textAlign = "left";
    const edgeTop = ["FILMRECIPE", film && film.toUpperCase(), dr && dr.value, iso && `ISO ${iso}`, ev && ev.replace(/\s*EV$/, "") + " EV"]
      .filter(Boolean).join("  ▸  ");
    ctx.fillText(fitLine(ctx, edgeTop, W - sideM * 2), sideM, top + holesH + edgeH * 0.68);
    const edgeY = box.y + box.h + edgeH * 0.68;
    ctx.fillText("▸ 24A", sideM, edgeY);
    ctx.textAlign = "right";
    ctx.fillText(dateText(info) || "", W - sideM, edgeY);

    // Thông tin dưới dải phim
    let y = top + stripH + below;
    ctx.textAlign = "left";
    if (titleLines.length) {
      ctx.font = font(700, 28 * u);
      ctx.fillStyle = ink;
      ctx.fillText(titleLines[0], m, y + 28 * u);
      y += 38 * u;
    }
    if (meta) {
      ctx.font = font(400, 17 * u);
      ctx.fillStyle = muted;
      ctx.fillText(fitLine(ctx, meta, W - m * 2 - (opts.signature ? 140 * u : 0)), m, y + 20 * u);
      y += 30 * u;
    }
    if (listH) {
      y += 8 * u;
      const colW = (W - m * 2) / cols;
      listItems.forEach((it, i) => {
        const x = m + (i % cols) * colW;
        const yy = y + Math.floor(i / cols) * rowH + 18 * u;
        ctx.font = font(400, 14 * u, MONO);
        ctx.fillStyle = muted;
        const label = shortLabel(it.label).toUpperCase();
        ctx.fillText(fitLine(ctx, label, colW * 0.52), x, yy);
        ctx.font = font(700, 15 * u, MONO);
        ctx.fillStyle = ink;
        ctx.fillText(fitLine(ctx, it.value, colW * 0.44), x + colW * 0.54, yy);
      });
    }
    if (opts.signature) {
      drawSignature(ctx, W - m, top + stripH + below + (titleLines.length ? 38 * u : 0) + 20 * u, 15 * u, muted);
    }
    return c;
  }

  const RENDERERS = { minimal: renderMinimal, side: renderSide, grid: renderGrid, palette: renderPalette, film: renderFilm };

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
      filmSim, cameraModel, cameraName, dateText, exposureValue, recipeItems, shortLabel, textOf, frameHeight, drawSignature,
      drawRunsCentered, font, SANS, MONO, THEMES, RENDERERS, splitRows },
  };
})();
