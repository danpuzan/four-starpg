// Four-StaRPG 3D test: the village rebuilt in 3D (Three.js) with painted 2D characters standing in it,
// HD-2D style. Click to move with pathfinding, camera presets, zoom and 90-degree rotation.
// 1 world unit = 1 map tile. Map tile (x, y) sits at world (x + 0.5, 0, y + 0.5); north = -Z.

(function () {
  const params = new URLSearchParams(location.search);
  const TEST_MODE = params.has('test');   // headless tests: drive frames with timers instead of the screen refresh

  const PRESETS = {
    arpg: { pitch: 55, dist: 13, fov: 38 },
    hd2d: { pitch: 28, dist: 11, fov: 30 },
    top: { pitch: 82, dist: 15, fov: 38 },
  };
  const HERO_SPEED = 4.5;   // tiles per second
  const WATER_LEVEL = -0.45;

  const isBlocked = (x, y) =>
    x < 0 || y < 0 || x >= MAP_W || y >= MAP_H || !WALKABLE.has(MAP[y][x]) || (x === ELDER.x && y === ELDER.y);
  const isWater = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && MAP[y][x] === '~';

  loadEmbeddedImages((images) => {
    try {
      start(images);
    } catch (err) {
      // most often WebGL is off (remote desktop, old GPU driver) - say so instead of showing a blank screen
      document.body.insertAdjacentHTML('beforeend',
        '<div style="position:absolute;top:50%;width:100%;text-align:center;color:#ff8a8a">' +
        '3D could not start: ' + err.message + '<br>Try Chrome or Edge on your own PC (not over remote desktop).</div>');
    }
  });

  function start(images) {
    document.getElementById('loading').remove();

    // ---------- art (same recolored art as the 2D game) ----------
    const worldSheet = recolorImage(images.Overworld, PALETTES.twilight);
    const heroSheet = recolorImage(images.character, PALETTES.hero);
    const stumpSheet = recolorImage(images.log, PALETTES.shadowStump);

    const crop = (sheet, x, y, w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(sheet, x, y, w, h, 0, 0, w, h);
      return c;
    };
    const tileCanvas = (frame) => crop(worldSheet, (frame % 40) * TILE, Math.floor(frame / 40) * TILE, TILE, TILE);
    const compositeCanvas = ([c, r, w, h]) => crop(worldSheet, c * TILE, r * TILE, w * TILE, h * TILE);

    const texture = (canvas) => {
      const t = new THREE.CanvasTexture(canvas);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      t.encoding = THREE.sRGBEncoding;
      return t;
    };

    // ---------- renderer, scene, lights ----------
    const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: TEST_MODE });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.body.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1026);
    scene.fog = new THREE.Fog(0x0b1026, 16, 38);

    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 200);

    scene.add(new THREE.AmbientLight(0x6a72c8, 0.55));
    scene.add(new THREE.HemisphereLight(0x8fa0ff, 0x1a2a20, 0.35));
    const moon = new THREE.DirectionalLight(0xc8d6ff, 0.85);
    moon.position.set(MAP_W / 2 - 10, 16, MAP_H / 2 + 8);
    moon.target.position.set(MAP_W / 2, 0, MAP_H / 2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 60 });
    moon.shadow.bias = -0.0015;
    scene.add(moon, moon.target);

    // ---------- ground with holes where the water is ----------
    const ground = document.createElement('canvas');
    ground.width = MAP_W * TILE;
    ground.height = MAP_H * TILE;
    const g = ground.getContext('2d');
    const pick = (frames, x, y) => frames[(x * 7 + y * 13) % frames.length];
    const drawTile = (frame, x, y) =>
      g.drawImage(worldSheet, (frame % 40) * TILE, Math.floor(frame / 40) * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
    const flowers = [];
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '~') return;                                  // left transparent -> a hole down to the water
      drawTile(pick(GROUND.grass, x, y), x, y);
      if (ch === ',') drawTile(GROUND.tufts, x, y);
      if (ch === '*') {
        drawTile(pick(GROUND.flowers, x, y), x, y);
        flowers.push({ x, y });
      }
      if (ch === '=') drawTile(GROUND.path, x, y);
    }));
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_W, MAP_H),
      new THREE.MeshLambertMaterial({ map: texture(ground), alphaTest: 0.5 }));
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(MAP_W / 2, 0, MAP_H / 2);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Water sits below ground level; its texture slowly drifts.
    const waterTex = texture(tileCanvas(GROUND.water[0]));
    waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
    waterTex.repeat.set(MAP_W, MAP_H);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_W, MAP_H),
      new THREE.MeshLambertMaterial({ map: waterTex, emissive: 0x0a1640 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(MAP_W / 2, WATER_LEVEL, MAP_H / 2);
    water.receiveShadow = true;
    scene.add(water);

    // Earth banks wherever land meets water
    const bankMat = new THREE.MeshLambertMaterial({ map: texture(tileCanvas(OW(5, 12))) });
    const bankGeo = new THREE.PlaneGeometry(1, -WATER_LEVEL);
    const sides = [[0, -1, Math.PI], [0, 1, 0], [-1, 0, -Math.PI / 2], [1, 0, Math.PI / 2]];   // dx, dy, facing
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '~') return;
      for (const [dx, dy, rot] of sides) {
        if (!isWater(x + dx, y + dy)) continue;
        const bank = new THREE.Mesh(bankGeo, bankMat);
        bank.position.set(x + 0.5 + dx * 0.5, WATER_LEVEL / 2, y + 0.5 + dy * 0.5);
        bank.rotation.y = rot;
        bank.receiveShadow = true;
        scene.add(bank);
      }
    }));

    // Stone walls are real 3D blocks
    const wallMat = new THREE.MeshLambertMaterial({ map: texture(tileCanvas(GROUND.wall)) });
    const wallGeo = new THREE.BoxGeometry(1, 0.7, 1);
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '#') return;
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(x + 0.5, 0.35, y + 0.5);
      wall.castShadow = wall.receiveShadow = true;
      scene.add(wall);
    }));

    // ---------- billboards: flat painted art that turns to face the camera ----------
    const billboards = [];
    const materialFor = (tex) => ({
      mat: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }),
      depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 }),
    });
    function billboard(materials, w, h, x, z, y = 0) {
      const geo = new THREE.PlaneGeometry(w, h);
      geo.translate(0, h / 2, 0);                              // stand on the ground at its base
      const mesh = new THREE.Mesh(geo, materials.mat);
      mesh.customDepthMaterial = materials.depth;               // shadow follows the painted shape
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      scene.add(mesh);
      billboards.push(mesh);
      return mesh;
    }
    // A sheet texture showing one frame; frame changes move the visible window.
    function sheetMaterials(sheet, frameW, frameH) {
      const tex = texture(sheet);
      tex.repeat.set(frameW / sheet.width, frameH / sheet.height);
      const m = materialFor(tex);
      m.cols = Math.floor(sheet.width / frameW);
      m.setFrame = (n) => {
        const col = n % m.cols;
        const row = Math.floor(n / m.cols);
        tex.offset.set(col * frameW / sheet.width, 1 - (row + 1) * frameH / sheet.height);
      };
      return m;
    }

    const treeMats = materialFor(texture(compositeCanvas(COMPOSITES.tree)));
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === 'T') billboard(treeMats, 2.2, 2.2, x + 0.5, y + 0.8);
    }));

    billboard(materialFor(texture(compositeCanvas(COMPOSITES.statue))), 2, 2, SHRINE.x + 0.5, SHRINE.y + 0.9);
    const elder = billboard(materialFor(texture(elderCanvas(images.NPC_test))), 1, 2, ELDER.x + 0.5, ELDER.y + 0.8);

    // The house is a real box with a pitched roof, painted with the house art.
    const houseArt = compositeCanvas(COMPOSITES.house);
    const houseW = 4.4;
    const houseD = 3.4;
    const wallH = 1.7;
    const front = materialFor(texture(crop(houseArt, 0, 44, 80, 36))).mat;
    const plank = new THREE.MeshLambertMaterial({ map: texture(crop(houseArt, 4, 50, 14, 14)) });
    const house = new THREE.Mesh(new THREE.BoxGeometry(houseW, wallH, houseD),
      [plank, plank, plank, plank, front, plank]);
    const hx = HOUSE.x + 2.5;
    const hz = HOUSE.y + 2.9;
    house.position.set(hx, wallH / 2, hz);
    house.castShadow = house.receiveShadow = true;
    scene.add(house);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-houseW / 2 - 0.3, 0);
    roofShape.lineTo(houseW / 2 + 0.3, 0);
    roofShape.lineTo(0, 1.6);
    roofShape.lineTo(-houseW / 2 - 0.3, 0);
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: houseD + 0.5, bevelEnabled: false });
    const roofTex = texture(crop(houseArt, 10, 2, 30, 26));
    roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
    roofTex.repeat.set(0.4, 0.4);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ map: roofTex }));
    roof.position.set(hx, wallH, hz - (houseD + 0.5) / 2);
    roof.castShadow = roof.receiveShadow = true;
    scene.add(roof);

    // ---------- glowing things (all unique to this game) ----------
    const glowTex = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.4)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      return c;
    })());
    const glows = [];
    function glow(color, size, x, y, z) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8,
      }));
      sprite.scale.set(size, size, 1);
      sprite.position.set(x, y, z);
      sprite.userData.phase = Math.random() * 6;
      scene.add(sprite);
      glows.push(sprite);
      return sprite;
    }

    const crystalMats = materialFor(texture(pixelCanvas(CRYSTAL)));
    for (const c of CRYSTALS) {
      billboard(crystalMats, 0.7, 0.77, c.x + 0.5, c.y + 0.6);
      glow(0x7fd8ff, 1.6, c.x + 0.5, 0.45, c.y + 0.6);
      const light = new THREE.PointLight(0x7fd8ff, 1.1, 4.5, 2);
      light.position.set(c.x + 0.5, 0.8, c.y + 0.6);
      scene.add(light);
    }
    for (const f of flowers) glow(Math.random() < 0.5 ? 0xb98cff : 0x7fffd4, 0.7, f.x + 0.5, 0.15, f.y + 0.5);

    const shrineStar = billboard(materialFor(texture(pixelCanvas({
      palette: { y: '#ffd84a' }, rows: STAR_PATTERN,
    }))), 0.6, 0.6, SHRINE.x + 0.5, SHRINE.y + 0.9, 2.3);
    glow(0xffd84a, 2.6, SHRINE.x + 0.5, 2.6, SHRINE.y + 0.9);
    const shrineLight = new THREE.PointLight(0xffd84a, 1.4, 7, 2);
    shrineLight.position.set(SHRINE.x + 0.5, 2.4, SHRINE.y + 1.4);
    scene.add(shrineLight);

    // Fireflies
    const flyCount = 90;
    const flyPos = new Float32Array(flyCount * 3);
    const flyVel = [];
    for (let i = 0; i < flyCount; i++) {
      flyPos.set([Math.random() * MAP_W, 0.3 + Math.random() * 1.8, Math.random() * MAP_H], i * 3);
      flyVel.push([(Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.4]);
    }
    const flyGeo = new THREE.BufferGeometry();
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
    const fireflies = new THREE.Points(flyGeo, new THREE.PointsMaterial({
      map: glowTex, color: 0xf4ff9a, size: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    scene.add(fireflies);

    // ---------- creatures (visual only in this test) ----------
    const stumps = [];
    const wisps = [];
    for (const spawn of SPAWNS) {
      if (spawn.type === 'stump') {
        const mats = sheetMaterials(stumpSheet, 32, 32);
        stumps.push({ mats, mesh: billboard(mats, 2, 2, spawn.x + 0.5, spawn.y + 0.7, -0.05) });
      } else {
        const mesh = billboard(materialFor(texture(pixelCanvas(WISP))), 1, 1, spawn.x + 0.5, spawn.y + 0.5, 0.5);
        const light = new THREE.PointLight(0x5fd3ff, 1.2, 4, 2);
        scene.add(light);
        wisps.push({ mesh, light, glow: glow(0x5fd3ff, 1.6, 0, 0, 0), baseY: 0.5, phase: Math.random() * 6 });
      }
    }

    // ---------- hero ----------
    const heroMats = sheetMaterials(heroSheet, 16, 32);
    const hero = billboard(heroMats, 1, 2, START.x + 0.5, START.y + 0.5, -0.06);
    heroMats.setFrame(0);
    const heroLight = new THREE.PointLight(0xffd9a0, 0.9, 5, 2);
    scene.add(heroLight);
    const walkRow = { down: 0, right: 1, up: 2, left: 3 };
    let heroDir = 'down';
    let walkTime = 0;
    let path = [];

    const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0, depthWrite: false }));
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.02;
    scene.add(marker);

    // ---------- pathfinding (A* on the tile grid, 8 directions, no corner cutting) ----------
    function findPath(sx, sy, tx, ty) {
      const key = (x, y) => y * MAP_W + x;
      const open = [{ x: sx, y: sy, g: 0, f: 0 }];
      const came = new Map();
      const cost = new Map([[key(sx, sy), 0]]);
      while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        if (cur.x === tx && cur.y === ty) {
          const out = [];
          let k = key(tx, ty);
          while (k !== key(sx, sy)) {
            out.unshift({ x: k % MAP_W, y: Math.floor(k / MAP_W) });
            k = came.get(k);
          }
          return out;
        }
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            if (!dx && !dy) continue;
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (isBlocked(nx, ny)) continue;
            if (dx && dy && (isBlocked(cur.x + dx, cur.y) || isBlocked(cur.x, cur.y + dy))) continue;
            const g2 = cur.g + (dx && dy ? 1.414 : 1);
            const k = key(nx, ny);
            if (cost.has(k) && cost.get(k) <= g2) continue;
            cost.set(k, g2);
            came.set(k, key(cur.x, cur.y));
            open.push({ x: nx, y: ny, g: g2, f: g2 + Math.hypot(tx - nx, ty - ny) });
          }
        }
      }
      return null;
    }

    function moveTo(point) {
      const tx = Math.floor(point.x);
      const ty = Math.floor(point.z);
      if (isBlocked(tx, ty)) return false;
      const route = findPath(Math.floor(hero.position.x), Math.floor(hero.position.z), tx, ty);
      if (!route) return false;
      path = route.map(t => new THREE.Vector3(t.x + 0.5, 0, t.y + 0.5));
      if (path.length) path[path.length - 1].set(point.x, 0, point.z);   // end exactly where clicked
      else path = [new THREE.Vector3(point.x, 0, point.z)];
      marker.position.set(point.x, 0.02, point.z);
      marker.material.opacity = 1;
      return true;
    }

    // ---------- camera ----------
    const cam = { yaw: 0, yawTarget: 0, pitch: 55, pitchTarget: 55, dist: 13, distTarget: 13, fov: 38 };
    const lookAt = new THREE.Vector3(hero.position.x, 0, hero.position.z);
    function setPreset(name) {
      const p = PRESETS[name];
      cam.pitchTarget = p.pitch;
      cam.distTarget = p.dist;
      cam.fov = p.fov;
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === name));
    }
    setPreset('arpg');

    // ---------- input ----------
    let wasdMode = false;
    const keys = {};
    const moveButton = document.getElementById('moveMode');
    const moveHint = document.getElementById('moveHint');
    const setMoveMode = (wasd) => {
      wasdMode = wasd;
      moveButton.textContent = wasd ? 'WASD' : 'Click to move';
      moveHint.textContent = wasd ? '(WASD moves relative to the camera)' : '(press V to switch to WASD)';
      path = [];
    };
    setMoveMode(false);
    moveButton.addEventListener('click', () => setMoveMode(!wasdMode));
    document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.preset)));
    document.getElementById('panel').addEventListener('pointerdown', e => e.stopPropagation());

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === 'z') cam.yawTarget -= Math.PI / 2;
      if (k === 'c') cam.yawTarget += Math.PI / 2;
      if (k === 'v') setMoveMode(!wasdMode);
    });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
    // Losing focus while a key is held must not leave the hero walking forever.
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    window.addEventListener('wheel', (e) => {
      cam.distTarget = THREE.MathUtils.clamp(cam.distTarget + Math.sign(e.deltaY) * 1.2, 5, 24);
    });

    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let mouseHeld = false;
    let mouse = new THREE.Vector2();
    let lastRetarget = 0;
    function groundPointAt(clientX, clientY) {
      mouse.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(mouse, camera);
      const hit = new THREE.Vector3();
      return raycaster.ray.intersectPlane(groundPlane, hit) ? hit : null;
    }
    let pointer = { x: 0, y: 0 };
    renderer.domElement.addEventListener('pointerdown', (e) => {
      mouseHeld = true;
      pointer = { x: e.clientX, y: e.clientY };
      if (!wasdMode) {
        const p = groundPointAt(e.clientX, e.clientY);
        if (p) moveTo(p);
      }
    });
    window.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('pointerup', () => { mouseHeld = false; });
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // ---------- every frame ----------
    // Which way the hero faces depends on movement compared to where the camera is looking.
    function facingFor(dx, dz) {
      const toward = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw);      // + = walking toward the camera
      const right = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw);       // + = walking to screen-right
      if (Math.abs(right) > Math.abs(toward)) return right > 0 ? 'right' : 'left';
      return toward > 0 ? 'down' : 'up';
    }

    function stepHero(dt, now) {
      let dx = 0;
      let dz = 0;
      if (wasdMode) {
        const f = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
        const r = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
        dx = -Math.sin(cam.yaw) * f + Math.cos(cam.yaw) * r;
        dz = -Math.cos(cam.yaw) * f - Math.sin(cam.yaw) * r;
      } else {
        if (mouseHeld && now - lastRetarget > 150) {        // PoE-style: hold the mouse to keep walking
          lastRetarget = now;
          const p = groundPointAt(pointer.x, pointer.y);
          if (p) moveTo(p);
        }
        if (path.length) {
          dx = path[0].x - hero.position.x;
          dz = path[0].z - hero.position.z;
          if (Math.hypot(dx, dz) < 0.08) {
            path.shift();
            dx = dz = 0;
          }
        }
      }
      const len = Math.hypot(dx, dz);
      if (len > 0.001) {
        const step = Math.min(HERO_SPEED * dt, len);
        const nx = hero.position.x + dx / len * step;
        const nz = hero.position.z + dz / len * step;
        // Slide along walls: try each axis separately.
        if (!isBlocked(Math.floor(nx), Math.floor(hero.position.z))) hero.position.x = nx;
        if (!isBlocked(Math.floor(hero.position.x), Math.floor(nz))) hero.position.z = nz;
        heroDir = facingFor(dx, dz);
        walkTime += dt;
        heroMats.setFrame(walkRow[heroDir] * 17 + Math.floor(walkTime * 8) % 4);
        hero.position.y = -0.06 + Math.abs(Math.sin(walkTime * 9)) * 0.08;   // a little step bounce
      } else {
        heroMats.setFrame(walkRow[heroDir] * 17);
        hero.position.y = -0.06;
      }
    }

    let last = performance.now();
    function frame() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;

      stepHero(dt, now);

      // camera eases toward its targets and follows the hero
      cam.yaw += (cam.yawTarget - cam.yaw) * Math.min(1, dt * 8);
      cam.pitch += (cam.pitchTarget - cam.pitch) * Math.min(1, dt * 6);
      cam.dist += (cam.distTarget - cam.dist) * Math.min(1, dt * 8);
      camera.fov += (cam.fov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
      lookAt.lerp(new THREE.Vector3(hero.position.x, 0, hero.position.z), Math.min(1, dt * 6));
      const pitch = THREE.MathUtils.degToRad(cam.pitch);
      camera.position.set(
        lookAt.x + Math.sin(cam.yaw) * Math.cos(pitch) * cam.dist,
        Math.sin(pitch) * cam.dist,
        lookAt.z + Math.cos(cam.yaw) * Math.cos(pitch) * cam.dist);
      camera.lookAt(lookAt.x, 0.8, lookAt.z);

      for (const b of billboards) b.rotation.y = cam.yaw;
      heroLight.position.set(hero.position.x, 1.3, hero.position.z + 0.3);

      for (const s of stumps) s.mats.setFrame([4, 10, 16, 22][Math.floor(t * 2) % 4]);   // sleeping
      for (const w of wisps) {
        w.mesh.position.y = w.baseY + Math.sin(t * 2 + w.phase) * 0.15;
        w.light.position.set(w.mesh.position.x, w.mesh.position.y + 0.5, w.mesh.position.z);
        w.glow.position.copy(w.light.position);
      }
      for (const gl of glows) gl.material.opacity = 0.55 + Math.sin(t * 1.6 + gl.userData.phase) * 0.3;
      shrineStar.position.y = 2.3 + Math.sin(t * 1.5) * 0.12;

      const pos = flyGeo.attributes.position;
      for (let i = 0; i < flyCount; i++) {
        const v = flyVel[i];
        pos.array[i * 3] = (pos.array[i * 3] + v[0] * dt + MAP_W) % MAP_W;
        pos.array[i * 3 + 1] = THREE.MathUtils.clamp(pos.array[i * 3 + 1] + v[1] * dt + Math.sin(t + i) * 0.003, 0.2, 2.2);
        pos.array[i * 3 + 2] = (pos.array[i * 3 + 2] + v[2] * dt + MAP_H) % MAP_H;
      }
      pos.needsUpdate = true;
      fireflies.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;

      waterTex.offset.x = (t * 0.03) % 1;
      waterTex.offset.y = Math.sin(t * 0.4) * 0.02;
      marker.material.opacity = Math.max(0, marker.material.opacity - dt * 1.5);

      renderer.render(scene, camera);
      if (TEST_MODE) setTimeout(frame, 16);
      else requestAnimationFrame(frame);
    }
    frame();

    // Hooks for automated tests (no effect on normal play).
    window.proto = { hero, moveTo, setPreset, cam, setMoveMode, get path() { return path; }, renderer };
  }
})();
