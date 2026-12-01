/* ==========================================================================
   KAPDA MAFIA — 3D INTERACTIVE WEBGL GARMENT ATELIER
   Powered by Three.js (R128)
   ========================================================================== */

(function init3DAtelier() {
  const canvas = document.getElementById('atelier-canvas');
  if (!canvas) return;

  if (typeof THREE === 'undefined') {
    console.warn('Three.js not loaded, atelier fallback engaged.');
    return;
  }

  // ── Scene, Camera & WebGL Renderer ──
  const container = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    42,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(0, 0.4, 4.2);

  // ── Lighting Rig ──
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(4, 6, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
  rimLight.position.set(-4, 3, -4);
  scene.add(rimLight);

  // Kapda Mafia signature crimson tactical accent light
  const crimsonFill = new THREE.PointLight(0xc5312d, 2.8, 10);
  crimsonFill.position.set(-2.5, -1.8, 2.0);
  scene.add(crimsonFill);

  // ── Garment Materials ──
  const colorPalette = {
    obsidian: 0x111111,
    crimson: 0x8a1a18,
    tactical: 0x424446
  };

  let currentWireframe = false;
  let currentColorHex = colorPalette.obsidian;

  // Create procedural fabric weave normal canvas
  const fabricCanvas = document.createElement('canvas');
  fabricCanvas.width = 128;
  fabricCanvas.height = 128;
  const fCtx = fabricCanvas.getContext('2d');
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, 128, 128);
  fCtx.fillStyle = '#606060';
  for (let i = 0; i < 128; i += 4) {
    fCtx.fillRect(i, 0, 2, 128);
    fCtx.fillRect(0, i, 128, 2);
  }
  const fabricTexture = new THREE.CanvasTexture(fabricCanvas);
  fabricTexture.wrapS = THREE.RepeatWrapping;
  fabricTexture.wrapT = THREE.RepeatWrapping;
  fabricTexture.repeat.set(16, 16);

  const garmentMaterial = new THREE.MeshStandardMaterial({
    color: currentColorHex,
    roughness: 0.85,
    metalness: 0.08,
    bumpMap: fabricTexture,
    bumpScale: 0.008,
    wireframe: currentWireframe
  });

  const hardwareMaterial = new THREE.MeshStandardMaterial({
    color: 0xcccccc,
    roughness: 0.25,
    metalness: 0.95
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0xc5312d,
    roughness: 0.4,
    metalness: 0.2
  });

  // ── Garment Mesh Construction ──
  const garmentGroup = new THREE.Group();

  // Torso / Main Trench Coat Form
  const torsoGeo = new THREE.CylinderGeometry(0.85, 1.15, 2.4, 28, 8);
  const torso = new THREE.Mesh(torsoGeo, garmentMaterial);
  torso.position.y = -0.1;
  torso.castShadow = true;
  torso.receiveShadow = true;
  garmentGroup.add(torso);

  // Architectural Kimono Collar
  const collarGeo = new THREE.CylinderGeometry(0.55, 0.65, 0.5, 24, 2, true);
  const collar = new THREE.Mesh(collarGeo, garmentMaterial);
  collar.position.set(0, 1.25, 0);
  garmentGroup.add(collar);

  // Left Sculpted Drop-Shoulder Sleeve
  const sleeveLGeo = new THREE.CylinderGeometry(0.38, 0.28, 1.9, 20);
  const sleeveL = new THREE.Mesh(sleeveLGeo, garmentMaterial);
  sleeveL.position.set(-1.18, 0.25, 0);
  sleeveL.rotation.z = 0.22;
  sleeveL.castShadow = true;
  garmentGroup.add(sleeveL);

  // Right Sculpted Drop-Shoulder Sleeve
  const sleeveRGeo = new THREE.CylinderGeometry(0.38, 0.28, 1.9, 20);
  const sleeveR = new THREE.Mesh(sleeveRGeo, garmentMaterial);
  sleeveR.position.set(1.18, 0.25, 0);
  sleeveR.rotation.z = -0.22;
  sleeveR.castShadow = true;
  garmentGroup.add(sleeveR);

  // Tactical Cross-Chest Harness Strap
  const strapGeo = new THREE.BoxGeometry(1.6, 0.12, 0.06);
  const strap = new THREE.Mesh(strapGeo, accentMaterial);
  strap.position.set(0, 0.45, 0.88);
  strap.rotation.z = -0.28;
  garmentGroup.add(strap);

  // Magnetic Fidlock Buckle (Silver Hardware)
  const buckleGeo = new THREE.BoxGeometry(0.24, 0.18, 0.1);
  const buckle = new THREE.Mesh(buckleGeo, hardwareMaterial);
  buckle.position.set(0.15, 0.42, 0.94);
  garmentGroup.add(buckle);

  // Mafia Insignia Badge
  const badgeGeo = new THREE.BoxGeometry(0.32, 0.12, 0.04);
  const badge = new THREE.Mesh(badgeGeo, hardwareMaterial);
  badge.position.set(-0.45, 0.85, 0.82);
  garmentGroup.add(badge);

  scene.add(garmentGroup);

  // ── Orbit & Interaction Controls ──
  let isDragging = false;
  let prevMouseX = 0;
  let prevMouseY = 0;
  let targetRotationY = 0;
  let targetRotationX = 0;
  let autoRotate = true;

  canvas.addEventListener('mousedown', (e) => {
    isDragging = true;
    autoRotate = false;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
    setTimeout(() => { autoRotate = true; }, 3000);
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const deltaX = e.clientX - prevMouseX;
    const deltaY = e.clientY - prevMouseY;
    targetRotationY += deltaX * 0.008;
    targetRotationX += deltaY * 0.005;
    targetRotationX = Math.max(-0.4, Math.min(0.4, targetRotationX));
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;
  });

  // Touch Support for Mobile
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isDragging = true;
      autoRotate = false;
      prevMouseX = e.touches[0].clientX;
      prevMouseY = e.touches[0].clientY;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - prevMouseX;
    const deltaY = e.touches[0].clientY - prevMouseY;
    targetRotationY += deltaX * 0.01;
    targetRotationX += deltaY * 0.006;
    prevMouseX = e.touches[0].clientX;
    prevMouseY = e.touches[0].clientY;
  }, { passive: true });

  window.addEventListener('touchend', () => {
    isDragging = false;
    setTimeout(() => { autoRotate = true; }, 3000);
  });

  // UI Swatch Button Triggers
  document.querySelectorAll('.swatch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const colorKey = btn.dataset.color;
      if (colorPalette[colorKey]) {
        currentColorHex = colorPalette[colorKey];
        garmentMaterial.color.setHex(currentColorHex);
        
        // Update specs badge in UI
        const nameEl = document.getElementById('atelier-item-color');
        if (nameEl) nameEl.textContent = colorKey.toUpperCase();
      }
    });
  });

  // Wireframe / Render Mode Toggle
  document.querySelectorAll('.mode-pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      if (mode === 'wireframe') {
        currentWireframe = true;
        garmentMaterial.wireframe = true;
      } else {
        currentWireframe = false;
        garmentMaterial.wireframe = false;
      }
    });
  });

  // Resize Handler
  function onWindowResize() {
    if (!container) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  window.addEventListener('resize', onWindowResize);

  // Animation Loop
  function animate() {
    requestAnimationFrame(animate);

    if (autoRotate) {
      targetRotationY += 0.004;
    }

    // Smooth damping
    garmentGroup.rotation.y += (targetRotationY - garmentGroup.rotation.y) * 0.08;
    garmentGroup.rotation.x += (targetRotationX - garmentGroup.rotation.x) * 0.08;

    // Subtle breathing float animation
    const time = Date.now() * 0.0015;
    garmentGroup.position.y = Math.sin(time) * 0.04;

    renderer.render(scene, camera);
  }

  animate();
})();