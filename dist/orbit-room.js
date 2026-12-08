const field = document.querySelector('.field');
const opening = document.querySelector('.opening');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const objects = Array.from(field.querySelectorAll('[data-depth]'), element => ({
  element,
  depth: Number(element.dataset.depth)
})).sort((first, second) => first.depth - second.depth);
const origin = {x: 0, y: 0, z: 0};
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (from, to, fraction) => from + (to - from) * fraction;
const ease = value => value * value * (3 - 2 * value);
let exitCamera;
let sceneStart;
let sceneHeight;
let scrollDistance;
let cameraTravel = 0;
let cameraVelocity = 0;
let lastFrame;

function scrollTarget() {
  return clamp((window.scrollY - sceneStart) / scrollDistance);
}

function measureScene() {
  sceneStart = opening.getBoundingClientRect().top + window.scrollY;
  sceneHeight = opening.offsetHeight;
  scrollDistance = Math.max(1, sceneHeight - field.offsetHeight);
  const centerX = field.clientWidth / 2;
  const centerY = field.clientHeight / 2;
  const focusSize = Math.min(field.clientWidth, field.clientHeight) * .65;
  for (const object of objects) {
    const {element, depth} = object;
    object.x = element.offsetLeft + element.offsetWidth / 2 - centerX;
    object.y = element.offsetTop + element.offsetHeight / 2 - centerY;
    object.parallax = parseFloat(getComputedStyle(element).getPropertyValue('--depth'));
    const focusDistance = Math.min(depth - .09, Math.max(
      depth / 1.55,
      depth * Math.max(element.offsetWidth, element.offsetHeight) / focusSize
    ));
    object.camera = {x: object.x * depth, y: object.y * depth, z: depth - focusDistance};
  }
  const last = objects[objects.length - 1];
  exitCamera = {...last.camera, z: last.depth + .2};
}

function projectScene(travel) {
  const progress = travel * (objects.length + 1);
  const step = Math.floor(progress);
  const previous = objects[step - 1];
  const next = objects[step];
  const from = previous?.camera ?? origin;
  const to = next?.camera ?? exitCamera;
  // Finish each move early so the subject stays centered through part of the scroll.
  const stageTime = progress - step;
  const fraction = ease(clamp(stageTime / .75));
  const landing = clamp((stageTime - .58) / .17);
  const bounce = Math.sin(landing * 2 * Math.PI) * (1 - landing) * .18;
  const cameraX = mix(from.x, to.x, fraction);
  const cameraY = mix(from.y, to.y, fraction);
  const cameraZ = mix(from.z, to.z, fraction);
  const focus = Math.min(progress, objects.length);

  for (const [index, object] of objects.entries()) {
    const {element, depth, x, y, parallax} = object;
    const distance = depth - cameraZ;
    const emphasis = clamp(
      (object === previous ? 1 - fraction : 0) + (object === next ? fraction : 0)
    );
    const contextOpacity = element.classList.contains('artifact')
      ? .16 * clamp(1 - Math.abs(focus - index - 1) / 1.6)
      : mix(1, .15, clamp(progress));
    const opacity = mix(contextOpacity, 1, emphasis) * clamp((distance - .16) / .28)
      * (next ? 1 : 1 - fraction);
    element.style.visibility = opacity > .01 ? 'visible' : 'hidden';
    if (opacity <= .01) continue;

    const zoom = depth / distance * (object === next ? 1 + bounce : 1);
    const pointerWeight = 1 - emphasis * .92;
    element.style.setProperty('--zoom', zoom);
    element.style.setProperty('--offset-x', (x * depth - cameraX) / distance - x + pointerX * parallax * pointerWeight + 'px');
    element.style.setProperty('--offset-y', (y * depth - cameraY) / distance - y + pointerY * parallax * pointerWeight + 'px');
    element.style.setProperty('--visibility', opacity);
  }
}
let targetX = 0;
let targetY = 0;
let pointerX = 0;
let pointerY = 0;
let frameId;

function render(timestamp) {
  const target = scrollTarget();
  const elapsed = Math.min(.032, (timestamp - (lastFrame ?? timestamp)) / 1000);
  lastFrame = timestamp;
  if (window.scrollY < sceneStart + sceneHeight) {
    // A damped spring absorbs wheel and touch jumps while keeping the scene reversible.
    cameraVelocity += ((target - cameraTravel) * 145 - cameraVelocity * 17) * elapsed;
    cameraTravel = clamp(cameraTravel + cameraVelocity * elapsed);
    const pointerEase = 1 - Math.exp(-10 * elapsed);
    pointerX += (targetX - pointerX) * pointerEase;
    pointerY += (targetY - pointerY) * pointerEase;
    field.style.setProperty('--travel', cameraTravel);
    projectScene(cameraTravel);
  } else {
    cameraTravel = target;
    cameraVelocity = 0;
  }
  frameId = requestAnimationFrame(render);
}

document.querySelector('.explore').addEventListener('click', event => {
  if (reducedMotion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const progress = scrollTarget() * (objects.length + 1);
  const nextStop = Math.floor(progress + .3) + .75;
  if (nextStop >= objects.length) return;

  event.preventDefault();
  window.scrollTo({top: sceneStart + scrollDistance * nextStop / (objects.length + 1), behavior: 'smooth'});
});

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
    for (const {element} of objects) element.removeAttribute('style');
  } else {
    measureScene();
    cameraTravel = scrollTarget();
    cameraVelocity = 0;
    lastFrame = undefined;
    frameId = requestAnimationFrame(render);
  }
}

syncMotion();
reducedMotion.addEventListener('change', syncMotion);

window.addEventListener('resize', measureScene);


const moonCard = document.querySelector('.moon-card');
let moonTrigger;
let moonScrollPosition;
document.querySelectorAll('[data-open-moon]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    moonTrigger = link;
    moonScrollPosition = window.scrollY;
    moonCard.showModal();
  });
});
moonCard.addEventListener('click', event => {
  if (event.target === moonCard) moonCard.close();
});
moonCard.addEventListener('close', () => {
  moonTrigger.focus({preventScroll: true});
  window.scrollTo({top: moonScrollPosition, behavior: 'instant'});
});
