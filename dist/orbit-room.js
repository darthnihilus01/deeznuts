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
  updatePetScene(timestamp);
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


const pet = document.querySelector('.pet');
const petToggle = pet.querySelector('.pet-toggle');
const petGreeting = pet.querySelector('.pet-greeting');
const petGrips = Array.from(field.querySelectorAll('.pet-grip'));
const petWelcomeKey = 'ram-cat-welcome-seen';
const petMargin = 14;
const petTop = 98;
const petRestTime = 15000;
const petRestVariation = 3500;
let petPosition;
let petRun;
let petJump;
let petGrip;
let petApproachGrip;
let lastPetGrip;
let petRoamTimer;
let petGroomTimer;
let petWelcomeTimer;
let petSpeechTimer;

function boundPet(x, y) {
  const maxX = Math.max(petMargin, field.clientWidth - petToggle.offsetWidth - petMargin);
  const maxY = Math.max(petTop, field.clientHeight - petToggle.offsetHeight - petMargin);
  return {x: Math.min(maxX, Math.max(petMargin, x)), y: Math.min(maxY, Math.max(petTop, y))};
}

function placePet(x, y) {
  petPosition = {x, y};
  pet.style.transform = `translate(${petPosition.x}px, ${petPosition.y}px)`;

  const bubbleWidth = Math.min(258, field.clientWidth - petMargin * 2);
  const catCenter = petPosition.x + petToggle.offsetWidth / 2;
  const bubbleLeft = Math.min(field.clientWidth - petMargin - bubbleWidth, Math.max(petMargin, catCenter - bubbleWidth / 2));
  pet.style.setProperty('--pet-dialog-width', bubbleWidth + 'px');
  pet.style.setProperty('--pet-dialog-x', bubbleLeft - petPosition.x + 'px');
  pet.style.setProperty('--pet-dialog-arrow', catCenter - bubbleLeft - 7 + 'px');
  pet.toggleAttribute('data-bubble-below', petPosition.y < 178);
}

function stopPet() {
  window.clearTimeout(petRoamTimer);
  window.clearTimeout(petGroomTimer);
  petRoamTimer = undefined;
  pet.removeAttribute('data-grooming');
  if (petJump) finishPetJump();
  if (!petRun) return;
  const petBounds = pet.getBoundingClientRect();
  const fieldBounds = field.getBoundingClientRect();
  petRun.cancel();
  petRun = undefined;
  pet.removeAttribute('data-running');
  placePet(petBounds.left - fieldBounds.left, petBounds.top - fieldBounds.top);
}

function gripPosition(grip) {
  const edge = grip.getBoundingClientRect();
  const scene = field.getBoundingClientRect();
  return {
    x: edge.left - scene.left - petToggle.offsetWidth / 2 + (grip.dataset.side ? -2 : 5),
    y: edge.top - scene.top - 9
  };
}

function finishPetJump() {
  petJump = undefined;
  pet.removeAttribute('data-jumping');
  pet.removeAttribute('data-crouching');
  pet.removeAttribute('data-reaching');
  pet.style.removeProperty('--pet-lift');
  pet.style.removeProperty('--pet-shadow-size');
  pet.style.removeProperty('--pet-shadow-opacity');
}

function jumpPet(destination, grip) {
  const dropping = Boolean(petGrip && !grip);
  const rise = petPosition.y - destination.y;
  const height = dropping ? 5 : Math.max(24, rise + 25) + Math.random() * 18;
  const gravity = 1500;
  const up = Math.sqrt(2 * height / gravity);
  const down = Math.sqrt(2 * Math.max(0, height - rise) / gravity);
  petJump = {
    from: petPosition,
    destination,
    grip,
    launch: performance.now() + (dropping ? 70 : 145),
    duration: 1000 * (up + down),
    arc: gravity * (up + down) ** 2 / 2
  };
  pet.dataset.facing = destination.x < petPosition.x ? 'left' : 'right';
  pet.dataset.jumpEdge = grip?.dataset.side || '';
  pet.removeAttribute('data-landing');
  if (!dropping) pet.setAttribute('data-crouching', '');
}

function updatePetScene(timestamp) {
  updatePetVisibility();
  if (pet.hidden) return;
  if (petGrip) {
    const {x, y} = gripPosition(petGrip);
    placePet(x, y);
  }
  if (!petJump) return;
  const {destination, grip, launch, duration, arc} = petJump;
  if (timestamp < launch) return;
  if (!pet.hasAttribute('data-jumping')) {
    petJump.from = petPosition;
    petGrip = undefined;
    pet.removeAttribute('data-perched');
    pet.removeAttribute('data-crouching');
    pet.setAttribute('data-jumping', '');
  }
  const {from} = petJump;
  const to = grip ? gripPosition(grip) : destination;
  const t = clamp((timestamp - launch) / duration);
  const lift = arc * t * (1 - t);
  placePet(mix(from.x, to.x, t), mix(from.y, to.y, t) - lift);
  pet.toggleAttribute('data-reaching', Boolean(grip && t > .73));
  pet.style.setProperty('--pet-lift', lift + 'px');
  pet.style.setProperty('--pet-shadow-size', 1 - lift / 160);
  pet.style.setProperty('--pet-shadow-opacity', 1 - lift / 115);
  if (t < 1) return;
  finishPetJump();
  petGrip = grip;
  if (grip) {
    lastPetGrip = grip;
    pet.dataset.perched = grip.dataset.side || 'bottom';
  }
  pet.dataset.landing = grip ? 'grip' : 'ground';
}

function updatePetVisibility() {
  const onHome = window.scrollY <= 1 && (reducedMotion.matches ||
    (cameraTravel * scrollDistance < 2 && Math.abs(cameraVelocity) * scrollDistance < 14));
  if (pet.hidden === !onHome) return;
  if (onHome) {
    pet.hidden = false;
    const {x, y} = boundPet(petPosition.x, petPosition.y);
    placePet(x, y);
    schedulePetRoam();
    return;
  }
  if (!petGreeting.hidden) setPetGreeting(false);
  stopPet();
  pet.hidden = true;
  petGrip = undefined;
  petApproachGrip = undefined;
  pet.removeAttribute('data-perched');
  pet.removeAttribute('data-landing');
}

function movePet(x, y, duration, onArrival = schedulePetRoam) {
  const start = pet.style.transform;
  pet.dataset.facing = x < petPosition.x ? 'left' : 'right';
  placePet(x, y);
  pet.setAttribute('data-running', '');
  petRun = pet.animate([{transform: start}, {transform: pet.style.transform}], {
    duration, easing: 'cubic-bezier(.2,.36,.7,1)'
  });
  petRun.onfinish = () => {
    petRun = undefined;
    pet.removeAttribute('data-running');
    onArrival();
  };
}

function choosePetMovement() {
  if (petGrip) {
    const direction = petGrip.dataset.side === 'right' || Math.random() < .5 ? 1 : -1;
    jumpPet(boundPet(petPosition.x + direction * (42 + Math.random() * 65), petPosition.y + 44 + Math.random() * 65));
    return;
  }

  const availableGrips = petGrips.filter(grip => {
    const {x, y} = gripPosition(grip);
    return x >= 4 && x + petToggle.offsetWidth <= field.clientWidth - 4 &&
      y >= 86 && y + petToggle.offsetHeight <= field.clientHeight - 8;
  });
  const approachGrip = petApproachGrip;
  petApproachGrip = undefined;
  if (availableGrips.includes(approachGrip)) {
    const target = gripPosition(approachGrip);
    if (Math.hypot(target.x - petPosition.x, target.y - petPosition.y) < 160) {
      jumpPet(target, approachGrip);
      return;
    }
  }

  const move = Math.random();
  if (move < .36 && availableGrips.length) {
    const nearby = availableGrips.filter(grip => grip !== lastPetGrip);
    const choices = nearby.length && Math.random() < .7 ? nearby : availableGrips;
    const grip = choices[Math.floor(Math.random() * choices.length)];
    const {x, y} = gripPosition(grip);
    const side = grip.dataset.side === 'right' || x < petPosition.x ? 1 : -1;
    const approach = boundPet(x + side * (45 + Math.random() * 45), y + 54 + Math.random() * 44);
    const distance = Math.hypot(approach.x - petPosition.x, approach.y - petPosition.y);
    const leap = () => jumpPet(gripPosition(grip), grip);
    if (distance > 32) {
      movePet(approach.x, approach.y, Math.max(240, distance * 2.7), () => {
        petApproachGrip = grip;
        schedulePetRoam();
      });
    } else leap();
    return;
  }

  const hopping = move < .64;
  const distance = hopping ? 48 + Math.random() * 55 : 115 + Math.random() * 205;
  const vertical = (Math.random() - .5) * (hopping ? 34 : 130);
  const direction = Math.random() < .5 ? -1 : 1;
  let target = boundPet(petPosition.x + direction * distance, petPosition.y + vertical);
  if (Math.abs(target.x - petPosition.x) < distance * .5) {
    target = boundPet(petPosition.x - direction * distance, petPosition.y + vertical);
  }
  if (hopping) {
    jumpPet(target);
    return;
  }
  const runLength = Math.hypot(target.x - petPosition.x, target.y - petPosition.y);
  movePet(target.x, target.y, Math.max(320, runLength * 3.2));
}

function schedulePetRoam() {
  if (pet.hidden || petRoamTimer || petRun || petJump || petWelcomeTimer || reducedMotion.matches ||
      pet.hasAttribute('data-landing') ||
      !petGreeting.hidden || petToggle.matches(':hover, :focus-visible') || document.hidden ||
      document.querySelector('dialog[open]')) return;
  if (!petGrip) {
    petGroomTimer = window.setTimeout(() => {
      pet.dataset.grooming = Math.random() < .5 ? 'left' : 'right';
    }, 4500 + Math.random() * 3000);
  }
  petRoamTimer = window.setTimeout(() => {
    petRoamTimer = undefined;
    choosePetMovement();
  }, petRestTime + Math.random() * petRestVariation);
}

function setPetGreeting(open) {
  window.clearTimeout(petWelcomeTimer);
  window.clearTimeout(petSpeechTimer);
  petWelcomeTimer = undefined;
  if (open) {
    if (!petJump) stopPet();
    try {
      localStorage.setItem(petWelcomeKey, '1');
    } catch {
      // The greeting still works when the browser blocks storage.
    }
    petSpeechTimer = window.setTimeout(() => setPetGreeting(false), 7500);
  }
  petGreeting.hidden = !open;
  petToggle.setAttribute('aria-expanded', String(open));
  if (!open) schedulePetRoam();
}

pet.hidden = false;
const petHomePosition = () => boundPet(petMargin, field.clientHeight);
const petHome = petHomePosition();
placePet(petHome.x, petHome.y);
updatePetVisibility();
petToggle.addEventListener('animationend', event => {
  if (event.animationName === 'pet-groom') pet.removeAttribute('data-grooming');
  if (event.animationName === 'pet-land' || event.animationName === 'pet-catch') {
    pet.removeAttribute('data-landing');
    schedulePetRoam();
  }
});
petToggle.addEventListener('click', () => setPetGreeting(petGreeting.hidden));
petToggle.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse' && !petWelcomeTimer && !petJump) stopPet();
});
petToggle.addEventListener('pointerleave', schedulePetRoam);
petToggle.addEventListener('focus', () => {
  if (petToggle.matches(':focus-visible') && !petJump) stopPet();
});
petToggle.addEventListener('blur', schedulePetRoam);
field.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || pet.hidden || petRun || petJump || reducedMotion.matches) return;
  const bounds = petToggle.getBoundingClientRect();
  const offset = event.clientX - (bounds.left + bounds.width / 2);
  const gaze = offset < -24 ? 'left' : offset > 24 ? 'right' : 'center';
  if (pet.dataset.gaze !== gaze) pet.dataset.gaze = gaze;
});
field.addEventListener('pointerleave', () => delete pet.dataset.gaze);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !petGreeting.hidden && !document.querySelector('dialog[open]')) setPetGreeting(false);
});

let showPetWelcome = true;
try {
  showPetWelcome = !localStorage.getItem(petWelcomeKey);
} catch {
  // The cat still works when the browser blocks storage.
}
if (showPetWelcome && !location.hash) {
  if (!reducedMotion.matches && !pet.hidden) {
    const {x, y} = boundPet(petHome.x + 110 + Math.random() * 155, petHome.y - Math.random() * 36);
    placePet(x, y);
    movePet(petHome.x, petHome.y, 935);
  }
  petWelcomeTimer = window.setTimeout(() => {
    petWelcomeTimer = undefined;
    if (!pet.hidden && !document.querySelector('dialog[open]')) setPetGreeting(true);
    else schedulePetRoam();
  }, reducedMotion.matches ? 0 : 1000);
} else {
  schedulePetRoam();
}

window.addEventListener('scroll', updatePetVisibility, {passive: true});
window.addEventListener('resize', () => {
  stopPet();
  if (pet.hidden) return;
  const {x, y} = boundPet(petPosition.x, petPosition.y);
  placePet(x, y);
  schedulePetRoam();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPet();
  else schedulePetRoam();
});
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    stopPet();
    petGrip = undefined;
    petApproachGrip = undefined;
    pet.removeAttribute('data-perched');
    pet.removeAttribute('data-landing');
    const {x, y} = petHomePosition();
    placePet(x, y);
  }
  updatePetVisibility();
  schedulePetRoam();
});

const aboutCard = document.querySelector('.about-card');
const knitCard = document.querySelector('.knit-card');
const projectCards = {about: aboutCard, knit: knitCard};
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
    if (!petGreeting.hidden) setPetGreeting(false);
    stopPet();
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
    schedulePetRoam();
  });
}
