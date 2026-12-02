(() => {
  'use strict';

  const stage = document.querySelector('.stage');
  const artwork = document.querySelector('#art');
  const lens = document.querySelector('#lens');
  const art = artwork.getContext('2d');
  const glass = lens.getContext('2d');
  const plate = document.createElement('canvas');
  const sampler = plate.getContext('2d', { willReadFrequently: true });
  if (!art || !glass || !sampler) return;

  const size = 192;
  plate.width = plate.height = lens.width = lens.height = size;
  const output = glass.createImageData(size, size);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  let width, height, diameter;
  let frame = 0, lastTime = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0, velocityX = 0, velocityY = 0;

  // Store each sample's address and fractional weights for bilinear interpolation.
  function sampleAddress(x, y) {
    x = clamp(x, 0, size - 1.001);
    y = clamp(y, 0, size - 1.001);
    const left = Math.floor(x), top = Math.floor(y);
    return [4 * (top * size + left), Math.round((x - left) * 255), Math.round((y - top) * 255)];
  }

  function buildRefractionMap() {
    const entries = [];
    const radius = size / 2;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const u = (col + .5 - radius) / radius, v = (row + .5 - radius) / radius;
        const r = Math.hypot(u, v);
        if (r >= 1) continue;
        // The shoulder bends light more sharply before tapering off at the rim.
        const shoulder = Math.exp(-(((r - .78) / .15) ** 2));
        const zoom = 1.30 - .17 * r * r + .135 * shoulder;
        const sx = radius + (col - radius) / zoom + radius * .011 * v * (1 - r);
        const sy = radius + (row - radius) / zoom - radius * .014 * u * (1 - r);
        const split = radius * (.0006 + .043 * r ** 2.75 + .004 * shoulder);
        const dx = (.78 + .39 * u) * split, dy = (-.15 + .29 * v) * split;
        const edge = clamp((1 - r) / .073, 0, 1);
        const angle = Math.atan2(v, u);
        const highlight = Math.exp(-(((r - .962) / .008) ** 2)) * (.14 + .86 * (.5 + .5 * Math.cos(angle + 2.05)) ** 12);
        const arc = Math.exp(-(((r - .9) / .031) ** 2)) * (.5 + .5 * Math.cos(angle - .95)) ** 14;
        entries.push(4 * (row * size + col),
          ...sampleAddress(sx - dx, sy - dy), ...sampleAddress(sx, sy), ...sampleAddress(sx + dx, sy + dy),
          Math.round(255 * edge * edge * (3 - 2 * edge)), Math.round(69 * highlight), Math.round(23 * arc));
      }
    }
    return new Int32Array(entries);
  }

  const map = buildRefractionMap();

  function refract() {
    const left = x - diameter / 2, top = y - diameter / 2;
    sampler.fillStyle = '#211a30';
    sampler.fillRect(0, 0, size, size);
    sampler.drawImage(artwork, left * artwork.width / width, top * artwork.height / height,
      diameter * artwork.width / width, diameter * artwork.height / height, 0, 0, size, size);
    const pixels = sampler.getImageData(0, 0, size, size).data;
    const rowStride = size * 4;
    function sample(address, wx, wy) {
      const top = pixels[address] * (255 - wx) + pixels[address + 4] * wx;
      const bottom = pixels[address + rowStride] * (255 - wx) + pixels[address + rowStride + 4] * wx;
      return (top * (255 - wy) + bottom * wy) / 65025;
    }
    const colors = output.data;
    for (let i = 0; i < map.length; i += 13) {
      const dest = map[i], mid = map[i + 4], wx = map[i + 5], wy = map[i + 6];
      const red = sample(mid, wx, wy), green = sample(mid + 1, wx, wy), blue = sample(mid + 2, wx, wy);
      const shiftR = sample(map[i + 1], map[i + 2], map[i + 3]) - red;
      const shiftB = sample(map[i + 7] + 2, map[i + 8], map[i + 9]) - blue;
      const light = map[i + 11], arc = map[i + 12];
      colors[dest] = red * 1.015 + shiftR * .66 + shiftB * .075 + light * .82 + arc * .95 + 1;
      colors[dest + 1] = green * 1.012 + shiftR * .08 + shiftB * .20 + light * .91 + arc * .37 + 1;
      colors[dest + 2] = blue * 1.023 + shiftR * .38 + shiftB * .58 + light + arc * .93 + 2;
      colors[dest + 3] = map[i + 10];
    }
    glass.putImageData(output, 0, 0);
    lens.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
  }

  function drawArtwork() {
    const background = art.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#171121');
    background.addColorStop(.54, '#33213d');
    background.addColorStop(1, '#20182b');
    art.fillStyle = background;
    art.fillRect(0, 0, width, height);
    const ink = art.createLinearGradient(0, 0, width, height * .35);
    ink.addColorStop(0, '#b7a2ff');
    ink.addColorStop(.46, '#ffadbb');
    ink.addColorStop(.63, '#ffeece');
    ink.addColorStop(1, '#8b8fe6');
    art.strokeStyle = ink;
    art.lineWidth = Math.max(.8, width / 1150);
    for (let i = 0; i < 100; i++) {
      const t = i / 99;
      art.beginPath();
      art.moveTo(-width * .08, height * (.15 + t * .48));
      art.bezierCurveTo(width * .30, height * (.85 + t * .65), width * .51,
        height * (-.60 + t * .85), width * 1.08, height * (.38 + t * .52));
      art.stroke();
    }
    art.fillStyle = '#fff5e6';
    art.font = 'italic ' + Math.min(width * .27, height * .59) + 'px Georgia, serif';
    art.textBaseline = 'middle';
    art.fillText('Glass', width * .07, height * .52);
  }

  function layout() {
    const fractionX = width ? x / width : .60;
    const fractionY = height ? y / height : .46;
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    artwork.width = Math.round(width * scale);
    artwork.height = Math.round(height * scale);
    art.setTransform(artwork.width / width, 0, 0, artwork.height / height, 0, 0);
    drawArtwork();
    diameter = Math.min(242, Math.max(110, width * .24));
    lens.style.width = lens.style.height = diameter + 'px';
    targetX = x = width * fractionX;
    targetY = y = height * fractionY;
    velocityX = velocityY = 0;
    refract();
    stage.classList.add('ready');
  }

  function animate(now) {
    frame = 0;
    const dt = Math.min((now - (lastTime || now - 16)) / 1000, .065);
    lastTime = now;
    const steps = Math.max(1, Math.ceil(dt / .01)), step = dt / steps;
    for (let i = 0; i < steps; i++) {
      velocityX += ((targetX - x) * 245 - velocityX * 25) * step;
      velocityY += ((targetY - y) * 245 - velocityY * 25) * step;
      x += velocityX * step;
      y += velocityY * step;
    }
    const moving = Math.hypot(targetX - x, targetY - y) > .12 || Math.hypot(velocityX, velocityY) > .8;
    if (moving) frame = requestAnimationFrame(animate);
    else {
      x = targetX; y = targetY; velocityX = velocityY = lastTime = 0;
    }
    refract();
  }

  function move(toX, toY, immediate = false) {
    targetX = clamp(toX, 0, width);
    targetY = clamp(toY, 0, height);
    if (immediate || reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = lastTime = velocityX = velocityY = 0;
      x = targetX; y = targetY;
      refract();
    } else if (!frame) frame = requestAnimationFrame(animate);
  }

  function pointer(event) {
    if (!event.isPrimary || (event.pointerType === 'touch' && !event.buttons)) return;
    const bounds = stage.getBoundingClientRect();
    move(event.clientX - bounds.left - stage.clientLeft, event.clientY - bounds.top - stage.clientTop,
      event.pointerType === 'touch');
  }

  stage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary) stage.setPointerCapture(event.pointerId);
    pointer(event);
  });
  stage.addEventListener('pointermove', pointer);
  const arrows = new Map([['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]]);
  stage.addEventListener('keydown', event => {
    const direction = arrows.get(event.key);
    if (!direction) return;
    event.preventDefault();
    move(targetX + direction[0] * 24, targetY + direction[1] * 24, true);
  });
  reducedMotion.addEventListener('change', () => move(targetX, targetY, true));
  new ResizeObserver(layout).observe(stage);
  layout();
})();
