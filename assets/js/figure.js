/* Fig. 0 on the About page: the gravitational potential Ψ drawn as a surface,
   with galaxies gathering in its wells. Decorative; the equation and caption carry
   the meaning. If three.js or WebGL is unavailable the canvas simply stays hidden. */
const canvas = document.querySelector('[data-scene]');
if (canvas) start().catch(() => { canvas.hidden = true; });

async function start() {
  const THREE = await import('./vendor/three.module.min.js');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 2.9, 5.1);
  camera.lookAt(0, -0.5, 0);
  const world = new THREE.Group();
  scene.add(world);

  // The potential: a few wells that drift slowly.
  const wells = [
    { x: -0.25, z: 0.1, depth: 1.25, width: 0.62, phase: 0.0 },
    { x: 1.05, z: -0.75, depth: 0.7, width: 0.45, phase: 1.7 },
    { x: -1.2, z: -0.9, depth: 0.55, width: 0.4, phase: 3.1 },
    { x: 0.75, z: 1.1, depth: 0.6, width: 0.42, phase: 4.4 },
    { x: -1.05, z: 1.05, depth: 0.4, width: 0.35, phase: 5.6 },
  ];
  const centres = wells.map(() => [0, 0]);
  const potential = (x, z) => {
    let y = 0;
    wells.forEach((well, i) => {
      const dx = x - centres[i][0], dz = z - centres[i][1];
      y -= well.depth * Math.exp(-(dx * dx + dz * dz) / (2 * well.width * well.width));
    });
    return y;
  };
  const drift = (time) => wells.forEach((well, i) => {
    centres[i][0] = well.x + 0.16 * Math.sin(time * 0.25 + well.phase);
    centres[i][1] = well.z + 0.16 * Math.cos(time * 0.2 + well.phase);
  });

  // Grid lines only (no triangle diagonals), fading into the page towards the rim.
  const half = 2.3, cells = 54, side = cells + 1;
  const gridPositions = new Float32Array(side * side * 3);
  const gridColors = new Float32Array(side * side * 3);
  const edges = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      const index = row * side + column;
      gridPositions[index * 3] = (column / cells - 0.5) * 2 * half;
      gridPositions[index * 3 + 2] = (row / cells - 0.5) * 2 * half;
      if (column < cells) edges.push(index, index + 1);
      if (row < cells) edges.push(index, index + side);
    }
  }
  const gridGeometry = new THREE.BufferGeometry();
  gridGeometry.setAttribute('position', new THREE.BufferAttribute(gridPositions, 3));
  gridGeometry.setAttribute('color', new THREE.BufferAttribute(gridColors, 3));
  gridGeometry.setIndex(edges);
  world.add(new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({ vertexColors: true })));

  // Galaxies: more of them where the potential is deep. Seeded, so the figure is the same on every visit.
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  drift(0);
  const galaxies = [];
  while (galaxies.length < 300 * 2) {
    const x = (random() - 0.5) * 2 * half, z = (random() - 0.5) * 2 * half;
    if (Math.hypot(x, z) < half * 0.88 && random() < 0.05 - potential(x, z) * 0.9) galaxies.push(x, z);
  }
  const galaxyPositions = new Float32Array((galaxies.length / 2) * 3);
  for (let i = 0; i < galaxies.length / 2; i += 1) {
    galaxyPositions[i * 3] = galaxies[i * 2];
    galaxyPositions[i * 3 + 2] = galaxies[i * 2 + 1];
  }
  const galaxyGeometry = new THREE.BufferGeometry();
  galaxyGeometry.setAttribute('position', new THREE.BufferAttribute(galaxyPositions, 3));
  const disc = document.createElement('canvas');
  disc.width = disc.height = 32;
  const pen = disc.getContext('2d');
  pen.fillStyle = '#fff';
  pen.arc(16, 16, 14, 0, Math.PI * 2);
  pen.fill();
  const galaxyMaterial = new THREE.PointsMaterial({ size: 0.085, map: new THREE.CanvasTexture(disc), alphaTest: 0.5, transparent: true });
  world.add(new THREE.Points(galaxyGeometry, galaxyMaterial));

  // Colours come from the page's CSS variables, so the figure follows the theme.
  // Lines fade into the page towards the rim and darken with depth, so the wells read at a glance.
  const rim = new Float32Array(side * side);
  for (let index = 0; index < side * side; index += 1) {
    const radius = Math.hypot(gridPositions[index * 3], gridPositions[index * 3 + 2]) / half;
    rim[index] = Math.min(1, Math.max(0, (1 - radius) / 0.45));
  }
  let paper, ink, base, gain;
  const paint = () => {
    const style = getComputedStyle(document.documentElement);
    paper = new THREE.Color(style.getPropertyValue('--paper').trim());
    ink = new THREE.Color(style.getPropertyValue('--ink').trim());
    // On a dark page bright lines drown the galaxies, so the grid steps back and the points grow.
    const dark = paper.getHSL({}).l < 0.5;
    [base, gain] = dark ? [0.2, 0.22] : [0.34, 0.6];
    galaxyMaterial.color.set(style.getPropertyValue('--accent').trim());
    galaxyMaterial.size = dark ? 0.26 : 0.24;
  };

  let tilt = 0, turn = 0, targetTilt = 0, targetTurn = 0, frame = 0, visible = true;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = (now) => {
    frame = 0;
    const time = still ? 0 : now / 1000;
    drift(time);
    for (let index = 0; index < side * side; index += 1) {
      const y = potential(gridPositions[index * 3], gridPositions[index * 3 + 2]);
      const strength = rim[index] * (base + gain * Math.min(1, -y / 1.2));
      gridPositions[index * 3 + 1] = y;
      gridColors[index * 3] = paper.r + (ink.r - paper.r) * strength;
      gridColors[index * 3 + 1] = paper.g + (ink.g - paper.g) * strength;
      gridColors[index * 3 + 2] = paper.b + (ink.b - paper.b) * strength;
    }
    for (let i = 0; i < galaxyPositions.length / 3; i += 1) {
      galaxyPositions[i * 3 + 1] = potential(galaxyPositions[i * 3], galaxyPositions[i * 3 + 2]) + 0.06;
    }
    gridGeometry.attributes.position.needsUpdate = true;
    gridGeometry.attributes.color.needsUpdate = true;
    galaxyGeometry.attributes.position.needsUpdate = true;
    turn += (targetTurn - turn) * 0.05;
    tilt += (targetTilt - tilt) * 0.05;
    world.rotation.set(tilt, time * 0.05 + turn, 0);
    renderer.render(scene, camera);
    if (!still && visible) frame = requestAnimationFrame(draw);
  };
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };

  canvas.hidden = false;
  paint();
  new ResizeObserver(() => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    redraw();
  }).observe(canvas);

  const repaint = () => { paint(); redraw(); };
  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (still) return;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) redraw(); }).observe(canvas);
  window.addEventListener('pointermove', (event) => {
    targetTurn = (event.clientX / window.innerWidth - 0.5) * 0.5;
    targetTilt = (event.clientY / window.innerHeight - 0.5) * 0.12;
  }, { passive: true });
}
