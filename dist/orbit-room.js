const field = document.querySelector('.field');
const opening = document.querySelector('.opening');
const planet = document.querySelector('.planet');
const context = planet.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let targetX = 0;
let targetY = 0;
let pointerX = 0;
let pointerY = 0;
let lastPaint = -Infinity;
let frameId;

function paintPlanet(angle) {
  const size = planet.width;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const horizontal = (x - size / 2 + .5) / (size * .47);
      const vertical = (y - size / 2 + .5) / (size * .47);
      const radius = horizontal ** 2 + vertical ** 2;
      if (radius > 1) continue;
      const depth = Math.sqrt(1 - radius);
      const longitude = Math.atan2(horizontal, depth) + angle;
      const noise = Math.sin(longitude * 19 + vertical * 28) * Math.cos(vertical * 38 + longitude * 6);
      const band = Math.sin(vertical * 15 + Math.sin(longitude * 7) * 2);
      const shade = 138 + depth * 69 - horizontal * 19 + noise * 49 + band * 19;
      const index = (y * size + x) * 4;
      image.data.set([shade - 9, shade - 2, shade + 5, Math.min(255, 120 + depth * 450)], index);
    }
  }
  context.putImageData(image, 0, 0);
}

function render(timestamp) {
  if (!reducedMotion.matches && opening.getBoundingClientRect().bottom > 0) {
    const distance = Math.max(1, opening.offsetHeight - field.offsetHeight);
    const travel = Math.max(0, Math.min(1, window.scrollY / distance));
    pointerX += (targetX - pointerX) * .08;
    pointerY += (targetY - pointerY) * .08;
    field.style.setProperty('--travel', travel);
    field.style.setProperty('--px', pointerX);
    field.style.setProperty('--py', pointerY);
    if (timestamp - lastPaint > 75) {
      paintPlanet(timestamp * .00034 + travel * 1.3);
      lastPaint = timestamp;
    }
  }
  frameId = requestAnimationFrame(render);
}

field.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  const bounds = field.getBoundingClientRect();
  targetX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
  targetY = (event.clientY - bounds.top) / bounds.height * 2 - 1;
});
field.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });

function syncMotion() {
  cancelAnimationFrame(frameId);
  if (reducedMotion.matches) {
    field.style.removeProperty('--travel');
    paintPlanet(0);
  } else {
    frameId = requestAnimationFrame(render);
  }
}

paintPlanet(0);
syncMotion();
reducedMotion.addEventListener('change', syncMotion);
