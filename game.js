const TYPES = {
  rung:  { name: 'Rừng',   price: 50,   income: 2 },
  lua:   { name: 'Lửa',    price: 150,  income: 5 },
  nuoc:  { name: 'Nước',   price: 400,  income: 12 },
  phale: { name: 'Pha lê', price: 900,  income: 25 },
  bang:  { name: 'Băng',   price: 2000, income: 50 },
  cokhi: { name: 'Cơ khí', price: 5000, income: 110 },
};
const SIZE = 6;            // bản đồ SIZE x SIZE mảnh đất
const W = 260, H = 130;    // kích thước một mảnh (góc nhìn chéo)

// plots["x,y"] = null (đất trống) hoặc loại môi trường
let state = { gold: 200, plots: { '2,2': 'rung', '3,2': null } };
try { state = JSON.parse(localStorage.getItem('daobay-map')) || state; } catch {}

const canvas = document.getElementById('map'), ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const images = {};
for (const id in TYPES) {
  images[id] = new Image();
  images[id].onload = () => draw();
  images[id].src = `images/${id}.png`;
}

const center = (x, y) => [(x - y) * W / 2, (x + y) * H / 2];
const owned = k => k in state.plots;
const nextToOwned = (x, y) => [[1,0],[-1,0],[0,1],[0,-1]].some(([a,b]) => owned(`${x+a},${y+b}`));
const landPrice = () => 100 * (Object.keys(state.plots).length - 1);

let cam = { x: innerWidth / 2, y: innerHeight / 2 - center(2.5, 2.5)[1] * 0.7, z: 0.7 };
let tool = null;     // loại đang chọn để đặt
let moving = null;   // mảnh đang được dời đi

function diamond(cx, cy, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - H/2); ctx.lineTo(cx + W/2, cy);
  ctx.lineTo(cx, cy + H/2); ctx.lineTo(cx - W/2, cy);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke();
}

function draw() {
  const d = devicePixelRatio || 1;
  canvas.width = innerWidth * d; canvas.height = innerHeight * d;
  ctx.setTransform(d * cam.z, 0, 0, d * cam.z, d * cam.x, d * cam.y);
  ctx.textAlign = 'center'; ctx.font = '600 22px system-ui';
  // vẽ từ xa tới gần để hình không đè sai
  for (let s = 0; s <= (SIZE - 1) * 2; s++)
    for (let x = 0; x < SIZE; x++) {
      const y = s - x, k = `${x},${y}`;
      if (y < 0 || y >= SIZE) continue;
      const [cx, cy] = center(x, y);
      if (owned(k)) {
        diamond(cx, cy, k === moving ? '#ffe27a' : '#8fcf5a', '#5e9a37');
        const img = images[state.plots[k]];
        if (img && img.width) {
          const w = W * 0.8, h = w * img.height / img.width;
          ctx.drawImage(img, cx - w/2, cy + H * 0.3 - h, w, h);
        }
      } else if (nextToOwned(x, y)) {
        diamond(cx, cy, '#ffffffaa', '#fff');
        ctx.fillStyle = '#1d3a52';
        ctx.fillText(`Mua ${landPrice()} vàng`, cx, cy + 8);
      } else diamond(cx, cy, '#ffffff33', '#ffffff55');
    }
  $('gold').textContent = Math.floor(state.gold);
}

const say = t => $('msg').textContent = t;
function pay(price) {
  if (state.gold < price) { say(`Cần ${price} vàng`); return false; }
  state.gold -= price; return true;
}

function tap(px, py) {
  const u = (px - cam.x) / cam.z / (W/2), v = (py - cam.y) / cam.z / (H/2);
  const x = Math.round((u + v) / 2), y = Math.round((v - u) / 2), k = `${x},${y}`;
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  if (!owned(k)) {
    if (nextToOwned(x, y) && pay(landPrice())) { state.plots[k] = null; say('Đã mua đất'); }
  } else if (moving) {
    if (!state.plots[k]) { state.plots[k] = state.plots[moving]; state.plots[moving] = null; moving = null; say('Đã dời'); }
    else if (k === moving) { moving = null; say(''); }
    else say('Chọn một mảnh đất trống');
  } else if (state.plots[k]) {
    moving = k; say('Chạm đất trống để dời, chạm lại để hủy');
  } else if (tool && pay(TYPES[tool].price)) {
    state.plots[k] = tool; say(`Đã đặt môi trường ${TYPES[tool].name}`);
  } else if (!tool) say('Chọn môi trường ở thanh dưới trước');
  draw();
}

// Kéo để di chuyển bản đồ, chạm để thao tác
let drag = null;
canvas.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 6) drag.moved = true;
  if (drag.moved) { cam.x = drag.cx + dx; cam.y = drag.cy + dy; draw(); }
};
canvas.onpointerup = e => { if (drag && !drag.moved) tap(e.clientX, e.clientY); drag = null; };
canvas.onpointercancel = () => drag = null;

function zoom(f, px = innerWidth/2, py = innerHeight/2) {
  const z = Math.min(1.5, Math.max(0.3, cam.z * f));
  cam.x = px - (px - cam.x) * z / cam.z;
  cam.y = py - (py - cam.y) * z / cam.z;
  cam.z = z; draw();
}
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY); }, { passive: false });
document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => zoom(+b.dataset.zoom));

for (const id in TYPES) {
  const t = TYPES[id], b = document.createElement('button');
  b.innerHTML = `<img src="images/${id}.png" alt="">${t.name}: ${t.price}`;
  b.onclick = () => {
    tool = id; moving = null;
    [...$('bar').children].forEach(c => c.classList.toggle('on', c === b));
    say(`Môi trường ${t.name}: ${t.income} vàng mỗi giây`); draw();
  };
  $('bar').append(b);
}

setInterval(() => {
  Object.values(state.plots).forEach(t => t && (state.gold += TYPES[t].income));
  try { localStorage.setItem('daobay-map', JSON.stringify(state)); } catch {}
  $('gold').textContent = Math.floor(state.gold);
}, 1000);
onresize = draw;
draw();
