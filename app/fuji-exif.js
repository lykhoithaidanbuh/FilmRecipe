// Đọc thông số chụp và "công thức màu" mà máy Fujifilm ghi vào ảnh (EXIF + MakerNote).
// Hỗ trợ ảnh JPEG chụp từ máy, và tệp RAW .RAF (đọc ảnh JPEG nhúng bên trong).
// Bảng giải mã dựa theo tài liệu thẻ FujiFilm của ExifTool.

(function () {
  const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };

  // ===== BẢNG GIẢI MÃ =====
  const FILM_MODE = {
    0x000: "Provia / Standard",
    0x100: "Studio Portrait",
    0x110: "Studio Portrait (tăng bão hòa)",
    0x120: "Astia / Soft",
    0x130: "Studio Portrait (tăng nét)",
    0x200: "Velvia / Vivid",
    0x300: "Studio Portrait Ex",
    0x400: "Velvia / Vivid",
    0x500: "Pro Neg. Std",
    0x501: "Pro Neg. Hi",
    0x600: "Classic Chrome",
    0x700: "Eterna / Cinema",
    0x800: "Classic Neg.",
    0x900: "Eterna Bleach Bypass",
    0xa00: "Nostalgic Neg.",
    0xb00: "Reala Ace",
  };

  // Thẻ Saturation vừa là "Color", vừa cho biết các giả lập đen trắng.
  const MONO_MODE = {
    0x300: "Monochrome",
    0x301: "Monochrome + R",
    0x302: "Monochrome + Ye",
    0x303: "Monochrome + G",
    0x310: "Sepia",
    0x500: "Acros",
    0x501: "Acros + R",
    0x502: "Acros + Ye",
    0x503: "Acros + G",
  };

  const COLOR = {
    0x0e0: "+4", 0x0c0: "+3", 0x100: "+2", 0x080: "+1", 0x000: "0",
    0x180: "-1", 0x400: "-2", 0x4c0: "-3", 0x4e0: "-4", 0x200: "Thấp",
  };

  const SHARPNESS = {
    0: "-4", 1: "-3", 2: "-2", 0x82: "-1", 3: "0", 0x84: "+1", 4: "+2", 5: "+3", 6: "+4",
  };

  const NOISE_REDUCTION = {
    0x1e0: "+4", 0x1c0: "+3", 0x100: "+2", 0x180: "+1", 0x000: "0",
    0x280: "-1", 0x200: "-2", 0x2c0: "-3", 0x2e0: "-4",
  };

  const WHITE_BALANCE = {
    0x000: "Auto",
    0x001: "Auto (White Priority)",
    0x002: "Auto (Ambience Priority)",
    0x100: "Daylight",
    0x200: "Shade",
    0x300: "Fluorescent 1",
    0x301: "Fluorescent 2",
    0x302: "Fluorescent 3",
    0x303: "Fluorescent (Warm White)",
    0x304: "Fluorescent (Living Room)",
    0x400: "Incandescent",
    0x500: "Flash",
    0x600: "Underwater",
    0xf00: "Custom 1",
    0xf01: "Custom 2",
    0xf02: "Custom 3",
    0xf03: "Custom 4",
    0xf04: "Custom 5",
    0xff0: "Kelvin",
  };

  const STRENGTH = { 0: "Off", 32: "Weak", 64: "Strong" };
  const GRAIN_SIZE = { 16: "Small", 32: "Large" };

  // ===== ĐỌC CẤU TRÚC TỆP =====
  function findExifInJpeg(view) {
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return -1;
    let off = 2;
    while (off + 4 <= view.byteLength) {
      const marker = view.getUint16(off);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda || marker === 0xffd9) return -1;
      const len = view.getUint16(off + 2);
      if (marker === 0xffe1 && off + 10 <= view.byteLength &&
          view.getUint32(off + 4) === 0x45786966 && view.getUint16(off + 8) === 0) {
        return off + 10; // vị trí bắt đầu phần TIFF
      }
      off += 2 + len;
    }
    return -1;
  }

  // Đọc một IFD. base: mốc tính offset; ifdOff: vị trí IFD (tuyệt đối).
  function readIFD(view, base, ifdOff, little) {
    const tags = new Map();
    if (ifdOff < 0 || ifdOff + 2 > view.byteLength) return tags;
    const n = view.getUint16(ifdOff, little);
    for (let i = 0; i < n; i++) {
      const e = ifdOff + 2 + i * 12;
      if (e + 12 > view.byteLength) break;
      const tag = view.getUint16(e, little);
      const type = view.getUint16(e + 2, little);
      const count = view.getUint32(e + 4, little);
      const size = (TYPE_SIZE[type] || 1) * count;
      const dataOff = size <= 4 ? e + 8 : base + view.getUint32(e + 8, little);
      if (dataOff < 0 || dataOff + size > view.byteLength) continue;
      tags.set(tag, { type, count, dataOff, size });
    }
    return tags;
  }

  function readValue(view, entry, little) {
    if (!entry) return undefined;
    const { type, count, dataOff } = entry;
    const one = (i) => {
      const o = dataOff + i * TYPE_SIZE[type];
      switch (type) {
        case 1: case 7: return view.getUint8(o);
        case 6: return view.getInt8(o);
        case 3: return view.getUint16(o, little);
        case 8: return view.getInt16(o, little);
        case 4: return view.getUint32(o, little);
        case 9: return view.getInt32(o, little);
        case 5: { const d = view.getUint32(o + 4, little); return d ? view.getUint32(o, little) / d : 0; }
        case 10: { const d = view.getInt32(o + 4, little); return d ? view.getInt32(o, little) / d : 0; }
        case 11: return view.getFloat32(o, little);
        case 12: return view.getFloat64(o, little);
        default: return undefined;
      }
    };
    if (type === 2) {
      let s = "";
      for (let i = 0; i < count; i++) {
        const c = view.getUint8(dataOff + i);
        if (c === 0) break;
        s += String.fromCharCode(c);
      }
      return s.trim();
    }
    if (count === 1) return one(0);
    const out = [];
    for (let i = 0; i < Math.min(count, 64); i++) out.push(one(i));
    return out;
  }

  // Tệp RAF: lấy ảnh JPEG nhúng bên trong.
  function extractJpegFromRaf(buffer) {
    const view = new DataView(buffer);
    const magic = new TextDecoder("ascii").decode(new Uint8Array(buffer, 0, Math.min(16, buffer.byteLength)));
    if (!magic.startsWith("FUJIFILMCCD-RAW")) return null;
    const off = view.getUint32(84);
    const len = view.getUint32(88);
    if (!off || off + len > buffer.byteLength) return null;
    return buffer.slice(off, off + len);
  }

  // ===== ĐỊNH DẠNG =====
  const signed = (v) => (v > 0 ? `+${v}` : `${v}`);

  function toneValue(raw) {
    // Highlight / Shadow: -16 = +1, 16 = -1, -8 = +0.5 ...
    const v = -raw / 16;
    return signed(Number.isInteger(v) ? v : v.toFixed(1));
  }

  function formatShutter(t) {
    if (!t) return null;
    if (t >= 1) return `${Math.round(t * 10) / 10}s`;
    return `1/${Math.round(1 / t)}s`;
  }

  function formatEV(v) {
    if (v === undefined || v === null) return null;
    const thirds = Math.round(v * 3);
    if (thirds === 0) return "0";
    const sign = thirds > 0 ? "+" : "-";
    const a = Math.abs(thirds);
    const whole = Math.floor(a / 3), rem = a % 3;
    return sign + (whole ? String(whole) : "") + (rem ? (whole ? " " : "") + `${rem}/3` : "");
  }

  function formatDate(s) {
    // "2024:05:01 14:30:00" -> "01/05/2024 14:30"
    const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(s || "");
    return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : null;
  }

  // ===== HÀM CHÍNH =====
  function readFujiInfo(buffer) {
    const result = {
      hasExif: false, isFuji: false, hasRecipe: false,
      camera: null, lens: null, date: null, dateObj: null,
      recipe: [], exposure: [], jpeg: null,
    };

    const rafJpeg = extractJpegFromRaf(buffer);
    if (rafJpeg) { buffer = rafJpeg; result.jpeg = rafJpeg; }

    const view = new DataView(buffer);
    const tiff = findExifInJpeg(view);
    if (tiff < 0) return result;
    result.hasExif = true;

    const bo = view.getUint16(tiff);
    const little = bo === 0x4949;
    if (!little && bo !== 0x4d4d) return result;
    const ifd0 = readIFD(view, tiff, tiff + view.getUint32(tiff + 4, little), little);

    const make = readValue(view, ifd0.get(0x010f), little) || "";
    const model = readValue(view, ifd0.get(0x0110), little) || "";
    result.isFuji = /fuji/i.test(make);
    result.camera = [make.replace(/FUJIFILM/i, "Fujifilm"), model].filter(Boolean).join(" ").trim() || null;

    const exifPtr = readValue(view, ifd0.get(0x8769), little);
    const exif = exifPtr ? readIFD(view, tiff, tiff + exifPtr, little) : new Map();
    const ev = (tag) => readValue(view, exif.get(tag), little);

    result.lens = ev(0xa434) || null;
    const dto = ev(0x9003);
    result.date = formatDate(dto);
    const dm = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/.exec(dto || "");
    if (dm) result.dateObj = new Date(+dm[1], +dm[2] - 1, +dm[3], +dm[4], +dm[5]);

    const fnum = ev(0x829d), shutter = ev(0x829a), iso = ev(0x8827);
    const focal = ev(0x920a), focal35 = ev(0xa405), bias = ev(0x9204);
    const exposure = [];
    if (fnum) exposure.push(["Khẩu độ", `f/${Math.round(fnum * 10) / 10}`]);
    if (shutter) exposure.push(["Tốc độ", formatShutter(shutter)]);
    if (iso) exposure.push(["ISO", String(Array.isArray(iso) ? iso[0] : iso)]);
    if (bias !== undefined) exposure.push(["Bù sáng", `${formatEV(bias)} EV`]);
    if (focal) exposure.push(["Tiêu cự", `${Math.round(focal)}mm` + (focal35 ? ` (≈${focal35}mm)` : "")]);
    result.exposure = exposure;

    // MakerNote của Fuji
    const mnEntry = exif.get(0x927c);
    if (!mnEntry || mnEntry.size < 12) return result;
    const mn = mnEntry.dataOff;
    const header = new TextDecoder("ascii").decode(new Uint8Array(buffer, mn, 8));
    if (header !== "FUJIFILM") return result;
    const mnTags = readIFD(view, mn, mn + view.getUint32(mn + 8, true), true);
    const m = (tag) => readValue(view, mnTags.get(tag), true);

    const recipe = [];
    const add = (label, value) => { if (value !== undefined && value !== null && value !== "") recipe.push([label, value]); };

    // Giả lập phim
    const sat = m(0x1003);
    const mono = sat !== undefined ? MONO_MODE[sat] : undefined;
    const filmMode = m(0x1401);
    add("Giả lập phim", mono || (filmMode !== undefined ? FILM_MODE[filmMode] || `Mã ${filmMode}` : undefined));

    // Hạt phim
    const grain = m(0x1047);
    if (grain !== undefined) {
      const size = GRAIN_SIZE[m(0x104c)];
      add("Grain Effect", grain === 0 ? "Off" : [STRENGTH[grain] || grain, size].filter(Boolean).join(", "));
    }

    const cce = m(0x1048);
    if (cce !== undefined) add("Color Chrome Effect", STRENGTH[cce] || cce);
    const cceBlue = m(0x104e);
    if (cceBlue !== undefined) add("Color Chrome FX Blue", STRENGTH[cceBlue] || cceBlue);

    // Cân bằng trắng
    const wb = m(0x1002);
    if (wb !== undefined) {
      let text = WHITE_BALANCE[wb] || `Mã ${wb}`;
      if (wb === 0xff0 && m(0x1005)) text = `${m(0x1005)}K`;
      add("White Balance", text);
    }
    const shift = m(0x100a);
    if (Array.isArray(shift) && shift.length >= 2) {
      let [r, b] = shift;
      if (Math.abs(r) > 9 || Math.abs(b) > 9) { r = Math.round(r / 20); b = Math.round(b / 20); }
      add("WB Shift", `R${signed(r)} B${signed(b)}`);
    }

    // Dải tương phản động
    const drPriority = m(0x1443);
    if (drPriority !== undefined && (m(0x1444) || m(0x1445))) {
      const level = drPriority === 0
        ? `Auto (${{ 1: "Weak", 2: "Strong", 3: "Plus" }[m(0x1444)] || "?"})`
        : { 1: "Weak", 2: "Strong" }[m(0x1445)] || "?";
      add("D-Range Priority", level);
    } else {
      const drSetting = m(0x1402);
      const drDev = m(0x1403);
      if (drSetting === 0) add("Dynamic Range", "DR Auto" + (drDev ? ` (DR${drDev})` : ""));
      else if (drDev) add("Dynamic Range", `DR${drDev}`);
      else if (drSetting === 0x100) add("Dynamic Range", "DR100");
      else if (drSetting === 0x200) add("Dynamic Range", "DR200");
      else if (drSetting === 0x201) add("Dynamic Range", "DR400");
    }

    // Tông màu
    const hl = m(0x1041), sh = m(0x1040);
    if (hl !== undefined) add("Highlight", toneValue(hl));
    if (sh !== undefined) add("Shadow", toneValue(sh));

    if (mono) {
      const wc = m(0x1049), mg = m(0x104b);
      if (wc !== undefined) add("Monochromatic Color (WC)", signed(wc));
      if (mg !== undefined) add("Monochromatic Color (MG)", signed(mg));
    } else if (sat !== undefined && sat !== 0x8000) {
      add("Color", COLOR[sat] || `Mã ${sat}`);
    }

    const sharp = m(0x1001);
    if (sharp !== undefined && sharp !== 0x8000 && sharp !== 0xffff) add("Sharpness", SHARPNESS[sharp] || `Mã ${sharp}`);
    const nr = m(0x100e);
    if (nr !== undefined) add("High ISO NR", NOISE_REDUCTION[nr] || `Mã ${nr}`);
    const clarity = m(0x100f);
    if (clarity !== undefined) add("Clarity", signed(Math.round(clarity / 1000)));

    result.recipe = recipe;
    result.hasRecipe = recipe.length > 0;
    return result;
  }

  // Văn bản để sao chép / chia sẻ
  function recipeToText(info) {
    const lines = [];
    if (info.camera) lines.push(`📷 ${info.camera}` + (info.lens ? ` · ${info.lens}` : ""));
    info.recipe.forEach(([k, v]) => lines.push(`${k}: ${v}`));
    const iso = info.exposure.find(([k]) => k === "ISO");
    const ev = info.exposure.find(([k]) => k === "Bù sáng");
    if (iso) lines.push(`ISO: ${iso[1]}`);
    if (ev) lines.push(`Exposure Compensation: ${ev[1]}`);
    return lines.join("\n");
  }

  window.FujiExif = { readFujiInfo, recipeToText };
})();
