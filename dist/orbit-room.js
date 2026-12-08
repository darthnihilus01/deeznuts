const field = document.querySelector('.field');
const opening = document.querySelector('.opening');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const knitChip = field.querySelector('.memory');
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
  knitChip.inert = progress < .73 || progress > 1.12;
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
    knitChip.inert = true;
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
  knitChip.inert = !reducedMotion.matches;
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


const aboutCard = document.querySelector('.about-card');
const knitCard = document.querySelector('.knit-card');
const projectCards = {
  about: aboutCard,
  knit: knitCard,
  moon: document.querySelector('.moon-card')
};
const aboutLoading = aboutCard.querySelector('.about-loading');
const aboutBody = aboutCard.querySelector('.about-body');
const aboutQuick = aboutCard.querySelector('.about-quick');
const aboutViewLink = aboutCard.querySelector('.about-view-link');
const aboutViewport = aboutCard.querySelector('.about-viewport');
const aboutLoadMessage = aboutLoading.querySelector('[role="status"]');
let aboutEntrance;
let knitEntrance;
let activeCard;
let cardTrigger;
let cardScrollPosition;

function setAboutLoading(loading) {
  aboutLoading.hidden = !loading;
  aboutBody.hidden = loading || !aboutQuick.hidden;
  aboutViewLink.hidden = loading;
  if (loading) {
    aboutLoading.dataset.stage = 'insert';
    aboutLoadMessage.textContent = 'Inserting disk into A:…';
  }
}

function showQuickBio(quick) {
  aboutQuick.hidden = !quick;
  aboutBody.hidden = quick;
  aboutViewport.scrollTop = 0;
  aboutViewLink.textContent = quick ? '← Full bio' : 'Low attention span!!!!';
  aboutViewLink.href = quick ? '#about' : '#about-quick';
}

aboutViewLink.addEventListener('click', event => {
  event.preventDefault();
  const quick = aboutQuick.hidden;
  showQuickBio(quick);
  if (quick) aboutQuick.querySelector('h3').focus({preventScroll: true});
});

function unfoldAbout(shutter) {
  const bounds = aboutCard.getBoundingClientRect();
  const x = shutter.left + shutter.width / 2 - (bounds.left + bounds.width / 2);
  const y = shutter.top + shutter.height / 2 - (bounds.top + bounds.height / 2);
  const scale = Math.max(.035, Math.min(.15, shutter.width / bounds.width));
  aboutEntrance = aboutCard.animate([
    {transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: .35, offset: 0},
    {transform: `translate(${x * .12}px, ${y * .12}px) scale(1.023)`, opacity: 1, offset: .78},
    {transform: 'none', opacity: 1}
  ], {duration: 500, easing: 'cubic-bezier(.22,.71,.33,1)'});
}

function liftKnitChip(source) {
  const chip = knitCard.querySelector('.knit-card-chip');
  chip.getAnimations().forEach(animation => animation.cancel());
  const target = chip.querySelector('.chip').getBoundingClientRect();
  const x = source.left + source.width / 2 - (target.left + target.width / 2);
  const y = source.top + source.height / 2 - (target.top + target.height / 2);
  const scale = source.width / target.width;
  knitEntrance = chip.animate([
    {transform: `translate(${x}px, ${y}px) scale(${scale})`},
    {transform: 'translateY(-7px) scale(1.025)', offset: .82},
    {transform: 'none'}
  ], {duration: 460, easing: 'cubic-bezier(.2,.72,.3,1)'});
}

aboutLoading.querySelector('.about-drive-disk').addEventListener('animationend', () => {
  aboutLoading.dataset.stage = 'read';
  aboutLoadMessage.textContent = 'Spinning disk · reading about-me.html…';
});
aboutCard.querySelector('.about-load-fill').addEventListener('animationend', () => setAboutLoading(false));
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    aboutEntrance?.cancel();
    knitEntrance?.cancel();
    setAboutLoading(false);
  }
});

for (const link of document.querySelectorAll('[data-open-card]')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const card = projectCards[link.dataset.openCard];
    if (typeof card.showModal !== 'function') return;
    event.preventDefault();

    const previousCard = activeCard;
    if (!previousCard) {
      cardTrigger = link;
      cardScrollPosition = window.scrollY;
    }
    activeCard = card;
    previousCard?.close();

    const shutter = card === aboutCard && !reducedMotion.matches
      ? link.querySelector('.floppy-shutter').getBoundingClientRect()
      : null;
    const chip = link === knitChip && !reducedMotion.matches
      ? knitChip.querySelector('.chip').getBoundingClientRect()
      : null;
    if (card === aboutCard) {
      showQuickBio(false);
      setAboutLoading(Boolean(shutter));
    }
    card.showModal();
    if (chip) window.scrollTo({top: cardScrollPosition, behavior: 'instant'});
    if (shutter) unfoldAbout(shutter);
    if (chip) liftKnitChip(chip);
  });
}

for (const card of Object.values(projectCards)) {
  card.addEventListener('click', event => {
    if (event.target === card) card.close();
  });
  card.addEventListener('close', () => {
    if (card === aboutCard && !card.open) aboutEntrance?.cancel();
    if (card === knitCard && !card.open) knitEntrance?.cancel();
    if (card !== activeCard || card.open) return;
    activeCard = undefined;
    window.scrollTo({top: cardScrollPosition, behavior: 'instant'});
    if (cardTrigger === knitChip && !reducedMotion.matches) {
      cameraTravel = scrollTarget();
      cameraVelocity = 0;
      projectScene(cameraTravel);
    }
    cardTrigger.focus({preventScroll: true});
  });
}
