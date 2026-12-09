// ===== DANH SÁCH ẢNH =====
// Để thêm ảnh thật: tải ảnh vào thư mục "images" rồi điền tên tệp vào "src",
// ví dụ: src: "images/hoguom.jpg". Nếu để trống, trang sẽ hiện màu tạm thời.
const photos = [
  { src: "", title: "Phố cổ buổi sáng", place: "Hà Nội", category: "pho", recipe: "Classic Chrome", color: ["#c9a27e", "#5b4636"] },
  { src: "", title: "Nụ cười", place: "Sài Gòn", category: "chandung", recipe: "Classic Negative", color: ["#e6b8a2", "#7a4b3a"] },
  { src: "", title: "Đồi chè", place: "Mộc Châu", category: "phongcanh", recipe: "Velvia", color: ["#9fc48a", "#2f5b3a"] },
  { src: "", title: "Hẻm nhỏ", place: "Hội An", category: "pho", recipe: "Classic Chrome", color: ["#e2c46d", "#8a5a2b"] },
  { src: "", title: "Hoàng hôn biển", place: "Đà Nẵng", category: "phongcanh", recipe: "Kodachrome Vibe", color: ["#f2a65a", "#3b4a7a"] },
  { src: "", title: "Chân dung ánh cửa sổ", place: "Đà Lạt", category: "chandung", recipe: "Acros", color: ["#d9d9d9", "#3a3a3a"] },
];

// ===== CÔNG THỨC MÀU =====
const recipes = [
  {
    name: "Classic Chrome",
    base: "Classic Chrome",
    settings: {
      "Dynamic Range": "DR200",
      "Highlight": "-1",
      "Shadow": "+1",
      "Color": "+2",
      "Sharpness": "-1",
      "Grain": "Weak, Small",
      "White Balance": "Auto, R+2 B-4",
      "ISO": "Auto, tối đa 6400",
    },
  },
  {
    name: "Classic Negative",
    base: "Classic Negative",
    settings: {
      "Dynamic Range": "DR400",
      "Highlight": "+1",
      "Shadow": "+2",
      "Color": "+3",
      "Sharpness": "-2",
      "Grain": "Strong, Small",
      "White Balance": "Auto, R+1 B-2",
      "ISO": "Auto, tối đa 6400",
    },
  },
  {
    name: "Kodachrome Vibe",
    base: "Classic Chrome",
    settings: {
      "Dynamic Range": "DR200",
      "Highlight": "0",
      "Shadow": "+0.5",
      "Color": "+2",
      "Color Chrome Effect": "Strong",
      "Grain": "Weak, Small",
      "White Balance": "Daylight, R+2 B-5",
      "ISO": "Auto, tối đa 3200",
    },
  },
  {
    name: "Acros đen trắng",
    base: "Acros + R Filter",
    settings: {
      "Dynamic Range": "DR200",
      "Highlight": "+1",
      "Shadow": "+2",
      "Sharpness": "+1",
      "Grain": "Strong, Large",
      "ISO": "Auto, tối đa 12800",
    },
  },
];

// ===== HIỂN THỊ ẢNH =====
const grid = document.getElementById("grid");

function photoBackground(p) {
  return p.src
    ? `url("${p.src}")`
    : `linear-gradient(135deg, ${p.color[0]}, ${p.color[1]})`;
}

function renderPhotos(filter) {
  grid.innerHTML = "";
  photos
    .filter((p) => filter === "all" || p.category === filter)
    .forEach((p) => {
      const item = document.createElement("button");
      item.className = "photo";
      item.style.backgroundImage = photoBackground(p);
      item.setAttribute("aria-label", `Xem ảnh ${p.title}`);
      item.innerHTML = `<span class="label"><strong>${p.title}</strong>${p.place} · ${p.recipe}</span>`;
      item.addEventListener("click", () => openLightbox(p));
      grid.appendChild(item);
    });
}

document.querySelectorAll(".filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderPhotos(btn.dataset.filter);
  });
});

// ===== XEM ẢNH PHÓNG TO =====
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxCaption = document.getElementById("lightbox-caption");

function openLightbox(p) {
  lightboxImage.style.backgroundImage = photoBackground(p);
  lightboxImage.classList.toggle("placeholder", !p.src);
  lightboxCaption.textContent = `${p.title} — ${p.place} · ${p.recipe}`;
  lightbox.hidden = false;
}

function closeLightbox() {
  lightbox.hidden = true;
}

document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

// ===== HIỂN THỊ CÔNG THỨC =====
const recipesList = document.getElementById("recipes-list");

recipes.forEach((r) => {
  const card = document.createElement("article");
  card.className = "recipe";
  const rows = Object.entries(r.settings)
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join("");
  card.innerHTML = `
    <h3>${r.name}</h3>
    <p class="base">Giả lập phim: ${r.base}</p>
    <dl>${rows}</dl>
    <button class="copy">Sao chép</button>
  `;
  card.querySelector(".copy").addEventListener("click", async (e) => {
    const text = `${r.name} (${r.base})\n` +
      Object.entries(r.settings).map(([k, v]) => `${k}: ${v}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      e.target.textContent = "Đã sao chép ✓";
    } catch {
      e.target.textContent = "Không sao chép được";
    }
    setTimeout(() => (e.target.textContent = "Sao chép"), 2000);
  });
  recipesList.appendChild(card);
});

document.getElementById("year").textContent = new Date().getFullYear();
renderPhotos("all");
