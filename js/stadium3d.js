import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import {
  STAND_BLOCKS,
  TIER_CONFIG,
  degToRad,
  getSeatWorldPosition,
  getRowLabel
} from './stadiumData.js';

export class EdenGardens3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.3,
      900
    );
    this.camera.position.set(148, 98, 158);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 38;
    this.controls.maxDistance = 310;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.target.set(0, 4, 0);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-999, -999);
    this.pointerDownPos = { x: 0, y: 0 };

    // State
    this.sectionMeshes = []; // clickable block+tier meshes
    this.hoveredKey = null;
    this.selectedKey = null;
    this.lightingMode = 'twilight'; // 'day' | 'twilight' | 'night'
    this.viewMode = 'overview'; // 'overview' | 'seat'
    this.currentMatch = null;
    this.seatMarker = null;
    this.floodlightSprites = [];
    this.floodlightPanels = [];
    this.floodlights = [];
    this.ledBoardMesh = null;
    this.scoreboardMesh = null;

    // Camera transition state
    this.animatingCam = false;
    this.camStartPos = new THREE.Vector3();
    this.camEndPos = new THREE.Vector3();
    this.targetStart = new THREE.Vector3();
    this.targetEnd = new THREE.Vector3();
    this.camAnimProgress = 0;
    this.camAnimDuration = 0.95;

    // First-person seat look-around state
    this.seatBasePos = new THREE.Vector3();
    this.seatBaseYaw = 0;
    this.seatBasePitch = 0;
    this.seatYawOffset = 0;
    this.seatPitchOffset = 0;
    this.isLookingAround = false;
    this.lookLast = { x: 0, y: 0 };

    this.clock = new THREE.Clock();

    this._initLights();
    this._buildSkyAndGround();
    this._buildCricketField();
    this._buildOuterBowlStructure();
    this._buildStandSections();
    this._buildClubHousePavilion();
    this._buildFloodlightTowers();
    this._buildScoreboard();
    this._buildSeatMarker();
    this._bindEvents();

    this.setLightingMode(this.lightingMode);
    this._animate();
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x1e3322, 0.7);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 1.35);
    this.sunLight.position.set(110, 145, 75);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    const d = 145;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Subtle pitch rim light
    this.pitchGlow = new THREE.PointLight(0xffffff, 0.6, 220, 1.2);
    this.pitchGlow.position.set(0, 55, 0);
    this.scene.add(this.pitchGlow);
  }

  _buildSkyAndGround() {
    // Surrounding Kolkata Maidan plaza ground
    const plazaGeo = new THREE.CircleGeometry(460, 64);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0x0f1722,
      roughness: 0.95,
      metalness: 0.05
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = -0.35;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Subtle outer promenade ring around stadium
    const ringGeo = new THREE.RingGeometry(132, 162, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.15;
    ring.receiveShadow = true;
    this.scene.add(ring);
  }

  _createTurfTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1d7e3d';
    ctx.fillRect(0, 0, 1024, 1024);

    // Alternating mowed grass stripes
    const stripes = 28;
    const sw = 1024 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(i * sw, 0, sw, 1024);
    }

    // Subtle concentric mowing rings
    const cx = 512;
    const cy = 512;
    for (let r = 480; r > 40; r -= 38) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 76 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.lineWidth = 19;
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    return tex;
  }

  _buildCricketField() {
    const fieldGroup = new THREE.Group();

    // Main Oval Turf (rx = 77, rz = 85)
    const turfGeo = new THREE.CylinderGeometry(1, 1, 0.4, 80);
    turfGeo.scale(78, 1, 86);
    const turfMat = new THREE.MeshStandardMaterial({
      map: this._createTurfTexture(),
      roughness: 0.88,
      metalness: 0.02
    });
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.position.y = -0.2;
    turf.receiveShadow = true;
    fieldGroup.add(turf);

    // Boundary rope / padded cushions oval (rx = 71, rz = 79)
    const ropePoints = [];
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      ropePoints.push(new THREE.Vector3(71 * Math.cos(a), 0.28, 79 * Math.sin(a)));
    }
    const ropeCurve = new THREE.CatmullRomCurve3(ropePoints, true);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 128, 0.36, 8, true);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.45,
      emissive: 0x3b2200,
      emissiveIntensity: 0.35
    });
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.castShadow = true;
    fieldGroup.add(rope);

    // 30-yard fielding circle (stadium/capsule line around pitch)
    const innerPts = [];
    const circleR = 30;
    const pitchHalf = 10;
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI + (i / 32) * Math.PI;
      innerPts.push(new THREE.Vector3(circleR * Math.cos(a), 0.05, -pitchHalf + circleR * Math.sin(a)));
    }
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI;
      innerPts.push(new THREE.Vector3(circleR * Math.cos(a), 0.05, pitchHalf + circleR * Math.sin(a)));
    }
    innerPts.push(innerPts[0].clone());
    const innerGeo = new THREE.BufferGeometry().setFromPoints(innerPts);
    const innerMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 });
    fieldGroup.add(new THREE.Line(innerGeo, innerMat));

    // Central Pitch Square & Strip
    const squareGeo = new THREE.BoxGeometry(18, 0.04, 24);
    const squareMat = new THREE.MeshStandardMaterial({ color: 0x268944, roughness: 0.9 });
    const square = new THREE.Mesh(squareGeo, squareMat);
    square.position.y = 0.01;
    square.receiveShadow = true;
    fieldGroup.add(square);

    const pitchGeo = new THREE.BoxGeometry(3.4, 0.06, 22.8);
    const pitchMat = new THREE.MeshStandardMaterial({ color: 0xcab48a, roughness: 0.92 });
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.position.y = 0.03;
    pitch.receiveShadow = true;
    fieldGroup.add(pitch);

    // White Crease Lines
    const creaseMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const addCrease = (z, w, d) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), creaseMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.07, z);
      fieldGroup.add(m);
    };
    // Both ends: bowling crease at +/-10.06, popping crease 1.22m in front
    for (const sign of [-1, 1]) {
      addCrease(sign * 10.1, 2.8, 0.09);
      addCrease(sign * 8.85, 3.6, 0.09);
      for (const sx of [-1.32, 1.32]) {
        const ret = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 2.2), creaseMat);
        ret.rotation.x = -Math.PI / 2;
        ret.position.set(sx, 0.07, sign * 9.5);
        fieldGroup.add(ret);
      }
      // Three Stumps + Bails
      const stumpMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
      for (const ox of [-0.15, 0, 0.15]) {
        const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 8), stumpMat);
        stump.position.set(ox, 0.42, sign * 10.1);
        stump.castShadow = true;
        fieldGroup.add(stump);
      }
      const bail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.05), stumpMat);
      bail.position.set(0, 0.82, sign * 10.1);
      fieldGroup.add(bail);
    }

    // LED Perimeter Advertising Boards around outer turf edge
    const ledPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      ledPts.push(new THREE.Vector3(76.5 * Math.cos(a), 0.75, 84.5 * Math.sin(a)));
    }
    const ledGeo = this._createWallStripGeometry(76.2, 84.2, 0.1, 1.35, 0, Math.PI * 2, 96);
    const ledMat = new THREE.MeshStandardMaterial({
      map: this._createLedBannerTexture(),
      emissive: 0xffffff,
      emissiveMap: this._createLedBannerTexture(),
      emissiveIntensity: 0.75,
      roughness: 0.3
    });
    this.ledBoardMesh = new THREE.Mesh(ledGeo, ledMat);
    fieldGroup.add(this.ledBoardMesh);

    // Sightscreens at Pavilion End (-Z) & High Court End (+Z)
    this._buildSightscreen(fieldGroup, -78.5, 0);
    this._buildSightscreen(fieldGroup, 78.5, Math.PI);

    this.scene.add(fieldGroup);
  }

  _buildSightscreen(parent, zPos, rotY) {
    const group = new THREE.Group();
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(15, 5.2, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    screen.position.y = 3.2;
    screen.castShadow = true;
    group.add(screen);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 5.6, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    frame.position.set(0, 3.2, -0.2);
    group.add(frame);

    group.position.set(0, 0, zPos);
    group.rotation.y = rotY;
    parent.add(group);
  }

  _createLedBannerTexture(match = null) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const c1 = match ? match.homeTeam.color : '#0ea5e9';
    const c2 = match ? match.awayTeam.color : '#f59e0b';
    const grad = ctx.createLinearGradient(0, 0, 2048, 0);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.25, c1);
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(0.75, c2);
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 128);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = match
      ? `EDEN GARDENS KOLKATA  •  ${match.shortTitle}  •  OFFICIAL TICKETING`
      : 'EDEN GARDENS KOLKATA  •  THE MECCA OF INDIAN CRICKET';
    for (let x = 256; x < 2048; x += 512) {
      ctx.fillText(label, x, 64);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    return tex;
  }

  _createWallStripGeometry(rx, rz, yBottom, yTop, startRad, endRad, segments) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const a = startRad + (endRad - startRad) * t;
      const x = rx * Math.cos(a);
      const z = rz * Math.sin(a);
      positions.push(x, yBottom, z);
      positions.push(x, yTop, z);
      uvs.push(t, 0);
      uvs.push(t, 1);

      if (i < segments) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2);
        indices.push(b + 1, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _buildOuterBowlStructure() {
    // Concrete stadium exterior shell & concourse rings
    const outerWallGeo = this._createWallStripGeometry(132, 140, -0.3, 30.5, 0, Math.PI * 2, 96);
    const outerWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
    this.scene.add(outerWall);

    // Mid concourse walkway slab
    const concourseGeo = this._createAnnularSlab(102.5, 110.5, 106.5, 114.5, 13.5, 14.5, 0, Math.PI * 2, 84);
    const concourseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85
    });
    this.scene.add(new THREE.Mesh(concourseGeo, concourseMat));

    // Iconic Eden Gardens cantilevered canopy roof over the upper tier (covering Blocks A-L, leaving slight opening at scoreboard)
    const canopyGeo = this._createAnnularSlab(104, 112, 133, 141, 31.2, 32.1, degToRad(-70), degToRad(250), 80);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.25,
      side: THREE.DoubleSide
    });
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.castShadow = true;
    this.scene.add(canopy);
  }

  _createAnnularSlab(inRx, inRz, outRx, outRz, yBottom, yTop, startRad, endRad, segs) {
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const a = startRad + (endRad - startRad) * (i / segs);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // 0: inner bottom, 1: inner top, 2: outer top, 3: outer bottom
      positions.push(inRx * ca, yBottom, inRz * sa);
      positions.push(inRx * ca, yTop, inRz * sa);
      positions.push(outRx * ca, yTop, outRz * sa);
      positions.push(outRx * ca, yBottom, outRz * sa);

      if (i < segs) {
        const b = i * 4;
        const n = (i + 1) * 4;
        // Top
        indices.push(b + 1, b + 2, n + 1);
        indices.push(b + 2, n + 2, n + 1);
        // Inner face
        indices.push(b, b + 1, n);
        indices.push(b + 1, n + 1, n);
        // Outer face
        indices.push(b + 2, b + 3, n + 2);
        indices.push(b + 3, n + 3, n + 2);
        // Bottom
        indices.push(b + 3, b, n + 3);
        indices.push(b, n, n + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Create stepped seat-tier geometry for a clickable block + tier
  _createSteppedTierGeometry(block, tierId) {
    const tier = TIER_CONFIG[tierId];
    const startRad = degToRad(block.startDeg + 0.6);
    const endRad = degToRad(block.endDeg - 0.6);
    const steps = tier.rows;
    const arcSegs = 10;

    const positions = [];
    const uvs = [];
    const indices = [];

    let vCursor = 0;
    for (let r = 0; r < steps; r++) {
      const t0 = r / steps;
      const t1 = (r + 1) / steps;
      const rx0 = tier.innerRx + (tier.outerRx - tier.innerRx) * t0;
      const rz0 = tier.innerRz + (tier.outerRz - tier.innerRz) * t0;
      const rx1 = tier.innerRx + (tier.outerRx - tier.innerRx) * t1;
      const rz1 = tier.innerRz + (tier.outerRz - tier.innerRz) * t1;
      const y0 = tier.baseY + r * tier.risePerRow;
      const y1 = tier.baseY + (r + 1) * tier.risePerRow;

      const rowStartVertex = vCursor;
      for (let i = 0; i <= arcSegs; i++) {
        const u = i / arcSegs;
        const a = startRad + (endRad - startRad) * u;
        const ca = Math.cos(a);
        const sa = Math.sin(a);

        // Riser bottom, riser top (tread front), tread back
        positions.push(rx0 * ca, y0 - tier.risePerRow * 0.4, rz0 * sa);
        uvs.push(u, r / steps);
        positions.push(rx0 * ca, y0, rz0 * sa);
        uvs.push(u, (r + 0.35) / steps);
        positions.push(rx1 * ca, y1 - tier.risePerRow * 0.15, rz1 * sa);
        uvs.push(u, (r + 1) / steps);

        vCursor += 3;
        if (i < arcSegs) {
          const b = rowStartVertex + i * 3;
          const n = b + 3;
          // Riser face
          indices.push(b, b + 1, n);
          indices.push(b + 1, n + 1, n);
          // Tread face (seat row)
          indices.push(b + 1, b + 2, n + 1);
          indices.push(b + 2, n + 2, n + 1);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  _createSeatRowTexture(baseHex, rows, seatsPerRow) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Concrete base
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 512);

    const rowH = 512 / rows;
    const seatW = 512 / seatsPerRow;

    for (let r = 0; r < rows; r++) {
      // Concrete walkway strip
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, r * rowH, 512, rowH * 0.28);

      // Individual seat buckets
      for (let s = 0; s < seatsPerRow; s++) {
        // Side stairs aisle at edges
        if (s === 0 || s === seatsPerRow - 1) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(s * seatW + 2, r * rowH + rowH * 0.3, seatW - 4, rowH * 0.6);
        } else {
          ctx.fillStyle = baseHex;
          ctx.fillRect(s * seatW + 3, r * rowH + rowH * 0.34, seatW - 6, rowH * 0.56);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  _createBlockLabelSprite(text, subtext = '') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.beginPath();
    ctx.roundRect(14, 18, 228, 92, 18);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.8)';
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, subtext ? 58 : 74);

    if (subtext) {
      ctx.fillStyle = '#f5b841';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(subtext, 128, 90);
    }

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(11, 5.5, 1);
    return sprite;
  }

  _buildStandSections() {
    this.sectionMeshes = [];

    for (const block of STAND_BLOCKS) {
      for (const tierId of Object.keys(block.tiers)) {
        const tier = TIER_CONFIG[tierId];
        const geo = this._createSteppedTierGeometry(block, tierId);
        const tex = this._createSeatRowTexture(tier.color, tier.rows, tier.seatsPerRow);

        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.62,
          metalness: 0.08,
          emissive: new THREE.Color(tier.color),
          emissiveIntensity: 0.08,
          side: THREE.DoubleSide
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = {
          key: `${block.id}:${tierId}`,
          blockId: block.id,
          tierId,
          baseColor: tier.color,
          hoverColor: tier.hoverColor
        };

        this.scene.add(mesh);
        this.sectionMeshes.push(mesh);

        // Floating label badge on the front edge of upper/club sections
        if (tierId === 'upper' || tierId === 'club') {
          const midRad = degToRad((block.startDeg + block.endDeg) / 2);
          const rX = tier.outerRx - 4;
          const rZ = tier.outerRz - 4;
          const label = this._createBlockLabelSprite(
            block.id === 'club-house' ? 'CLUB HOUSE' : `BLK ${block.shortName}`,
            tierId === 'club' ? 'VIP' : ''
          );
          label.position.set(rX * Math.cos(midRad), tier.baseY + tier.rows * tier.risePerRow + 4.2, rZ * Math.sin(midRad));
          this.scene.add(label);
        }
      }
    }
  }

  _buildClubHousePavilion() {
    // Iconic Dr. B.C. Roy Club House behind the club tier at -Z
    const pavGroup = new THREE.Group();
    const pavMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.7,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.45
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    // Multi-level pavilion building
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(58, 22, 16), pavMat);
    mainBody.position.set(0, 21, -118);
    mainBody.castShadow = true;
    pavGroup.add(mainBody);

    const glassFacade = new THREE.Mesh(new THREE.BoxGeometry(52, 11, 1.2), glassMat);
    glassFacade.position.set(0, 22, -109.8);
    pavGroup.add(glassFacade);

    // Heritage slanted pavilion roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(64, 1.8, 26), trimMat);
    roof.position.set(0, 33.5, -113);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    pavGroup.add(roof);

    // Club House Facia Sign
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 1024;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = '#f5b841';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 1012, 116);
    ctx.fillStyle = '#f5b841';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DR. B.C. ROY CLUB HOUSE  •  EDEN GARDENS', 512, 64);

    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 5.5),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(0, 30.2, -108.9);
    pavGroup.add(signMesh);

    this.scene.add(pavGroup);
  }

  _buildFloodlightTowers() {
    // 4 iconic towering floodlight masts around the bowl
    const angles = [42, 138, 222, 318];
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.65 });

    // Soft glow sprite texture
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 250, 230, 1)');
    grad.addColorStop(0.3, 'rgba(255, 225, 160, 0.55)');
    grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(glowCanvas);

    for (const deg of angles) {
      const a = degToRad(deg);
      const tx = 144 * Math.cos(a);
      const tz = 152 * Math.sin(a);

      const tower = new THREE.Group();
      tower.position.set(tx, 0, tz);
      tower.lookAt(0, 0, 0);

      // Tapered mast
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 74, 8), steelMat);
      mast.position.y = 37;
      mast.castShadow = true;
      tower.add(mast);

      // Angled light head frame
      const head = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 1.5), steelMat);
      head.position.set(0, 75, 2.2);
      head.rotation.x = 0.42;
      tower.add(head);

      // Glowing LED panel
      const panelMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 7.6), panelMat);
      panel.position.set(0, 74.6, 3.05);
      panel.rotation.x = 0.42;
      tower.add(panel);
      this.floodlightPanels.push(panel);

      // Halo sprite
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.75
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(42, 42, 1);
      sprite.position.set(0, 74.5, 4);
      tower.add(sprite);
      this.floodlightSprites.push(sprite);

      // Actual scene spotlight aimed at pitch
      const spot = new THREE.SpotLight(0xfff3d6, 1.8, 360, Math.PI * 0.34, 0.55, 1.0);
      spot.position.set(tx * 0.92, 74, tz * 0.92);
      spot.target.position.set(0, 0, 0);
      this.scene.add(spot);
      this.scene.add(spot.target);
      this.floodlights.push(spot);

      this.scene.add(tower);
    }
  }

  _buildScoreboard() {
    // Giant Digital Scoreboard above High Court End (+Z)
    const group = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(36, 15, 2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    frame.position.set(0, 42, 134);
    group.add(frame);

    // Support pillars
    for (const px of [-13, 13]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 16, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      pillar.position.set(px, 32, 134);
      group.add(pillar);
    }

    this.scoreboardCanvas = document.createElement('canvas');
    this.scoreboardCanvas.width = 1024;
    this.scoreboardCanvas.height = 420;
    this.scoreboardTex = new THREE.CanvasTexture(this.scoreboardCanvas);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(33.5, 13),
      new THREE.MeshBasicMaterial({ map: this.scoreboardTex })
    );
    screen.position.set(0, 42, 132.9);
    screen.rotation.y = Math.PI;
    group.add(screen);
    this.scoreboardMesh = screen;

    this.scene.add(group);
    this._redrawScoreboard(null, null);
  }

  _redrawScoreboard(match, seatInfo) {
    if (!this.scoreboardCanvas) return;
    const ctx = this.scoreboardCanvas.getContext('2d');
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 1024, 420);

    // Border glow
    ctx.strokeStyle = '#f5b841';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 1000, 396);

    ctx.fillStyle = '#f5b841';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EDEN GARDENS  •  KOLKATA', 512, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(match ? match.shortTitle : 'WELCOME TO EDEN', 512, 168);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText(match ? `${match.date}  •  ${match.time}` : 'SELECT YOUR STAND & SEAT', 512, 232);

    if (seatInfo) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
      ctx.fillRect(110, 278, 804, 88);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText(
        `VIEWING: ${seatInfo.blockName.toUpperCase()} • ROW ${seatInfo.rowLabel} • SEAT ${seatInfo.seatNumber}`,
        512,
        334
      );
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '600 30px system-ui, sans-serif';
      ctx.fillText('CLICK ANY STAND BLOCK TO PREVIEW SEAT SIGHTLINES', 512, 330);
    }

    if (this.scoreboardTex) this.scoreboardTex.needsUpdate = true;
  }

  _buildSeatMarker() {
    const group = new THREE.Group();

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5b841, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const pin = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.8, 12),
      new THREE.MeshStandardMaterial({
        color: 0xf5b841,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75
      })
    );
    pin.rotation.x = Math.PI;
    pin.position.y = 1.6;
    group.add(pin);

    group.visible = false;
    this.seatMarker = group;
    this.scene.add(group);
  }

  setMatch(match) {
    this.currentMatch = match;
    if (this.ledBoardMesh) {
      const tex = this._createLedBannerTexture(match);
      this.ledBoardMesh.material.map = tex;
      this.ledBoardMesh.material.emissiveMap = tex;
      this.ledBoardMesh.material.needsUpdate = true;
    }
    this._redrawScoreboard(match, null);
  }

  setLightingMode(mode) {
    this.lightingMode = mode;
    if (mode === 'day') {
      this.scene.background = new THREE.Color(0x7cc4f8);
      this.scene.fog = new THREE.FogExp2(0x8ed0fa, 0.0014);
      this.hemiLight.intensity = 1.05;
      this.sunLight.intensity = 1.85;
      this.sunLight.color.setHex(0xfffaf0);
      this.sunLight.position.set(110, 165, 65);
      this.pitchGlow.intensity = 0.2;
      this.floodlights.forEach((l) => (l.intensity = 0.1));
      this.floodlightSprites.forEach((s) => (s.material.opacity = 0.08));
      this.floodlightPanels.forEach((p) => p.material.color.setHex(0xcbd5e1));
    } else if (mode === 'twilight') {
      this.scene.background = new THREE.Color(0x132038);
      this.scene.fog = new THREE.FogExp2(0x16243d, 0.0018);
      this.hemiLight.intensity = 0.65;
      this.sunLight.intensity = 0.75;
      this.sunLight.color.setHex(0xffb470);
      this.sunLight.position.set(-140, 48, 80);
      this.pitchGlow.intensity = 0.75;
      this.floodlights.forEach((l) => (l.intensity = 2.1));
      this.floodlightSprites.forEach((s) => (s.material.opacity = 0.72));
      this.floodlightPanels.forEach((p) => p.material.color.setHex(0xfff7e6));
    } else {
      // night
      this.scene.background = new THREE.Color(0x060913);
      this.scene.fog = new THREE.FogExp2(0x070b16, 0.0021);
      this.hemiLight.intensity = 0.42;
      this.sunLight.intensity = 0.25;
      this.sunLight.color.setHex(0x93c5fd);
      this.pitchGlow.intensity = 1.1;
      this.floodlights.forEach((l) => (l.intensity = 3.1));
      this.floodlightSprites.forEach((s) => (s.material.opacity = 0.92));
      this.floodlightPanels.forEach((p) => p.material.color.setHex(0xffffff));
    }
  }

  selectSection(blockId, tierId, focusCamera = true) {
    this.selectedKey = blockId && tierId ? `${blockId}:${tierId}` : null;
    this._refreshSectionHighlights();

    if (focusCamera && blockId && tierId) {
      const block = STAND_BLOCKS.find((b) => b.id === blockId);
      const tier = TIER_CONFIG[tierId];
      if (!block || !tier) return;
      const midRad = degToRad((block.startDeg + block.endDeg) / 2);
      const camRx = tier.outerRx + 55;
      const camRz = tier.outerRz + 55;
      const endPos = new THREE.Vector3(
        camRx * Math.cos(midRad),
        tier.baseY + 46,
        camRz * Math.sin(midRad)
      );
      const targetPos = new THREE.Vector3(
        tier.innerRx * 0.45 * Math.cos(midRad),
        tier.baseY * 0.5,
        tier.innerRz * 0.45 * Math.sin(midRad)
      );
      this.viewMode = 'overview';
      this.controls.enabled = true;
      this._animateCameraTo(endPos, targetPos, 0.85);
    }
  }

  resetOverview() {
    this.viewMode = 'overview';
    this.controls.enabled = true;
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    this._animateCameraTo(new THREE.Vector3(148, 98, 158), new THREE.Vector3(0, 4, 0), 0.9);
  }

  previewSeat(block, tierId, rowIndex, seatIndex, enterFirstPerson = true) {
    const pos = getSeatWorldPosition(block, tierId, rowIndex, seatIndex);
    this.seatMarker.position.set(pos.x, pos.y - 1.1, pos.z);
    this.seatMarker.visible = true;

    this._redrawScoreboard(this.currentMatch, {
      blockName: block.name,
      rowLabel: getRowLabel(rowIndex),
      seatNumber: seatIndex + 1
    });

    if (!enterFirstPerson) return;

    this.viewMode = 'seat';
    this.controls.enabled = false;

    const eyePos = new THREE.Vector3(pos.x, pos.y, pos.z);
    // Look toward the central pitch slightly below horizon
    const lookTarget = new THREE.Vector3(0, 1.5, 0);

    // Compute yaw/pitch for head look-around
    const dir = lookTarget.clone().sub(eyePos).normalize();
    this.seatBasePos.copy(eyePos);
    this.seatBaseYaw = Math.atan2(dir.x, dir.z);
    this.seatBasePitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95));
    this.seatYawOffset = 0;
    this.seatPitchOffset = 0;

    this._animateCameraTo(eyePos, lookTarget, 1.05);
  }

  setSeatZoomFov(fov) {
    this.camera.fov = THREE.MathUtils.clamp(fov, 20, 68);
    this.camera.updateProjectionMatrix();
  }

  resetSeatLook() {
    this.seatYawOffset = 0;
    this.seatPitchOffset = 0;
    if (this.viewMode === 'seat') {
      this._applySeatLookOrientation();
    }
  }

  exitSeatView() {
    this.viewMode = 'overview';
    this.controls.enabled = true;
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    if (this.selectedKey) {
      const [blockId, tierId] = this.selectedKey.split(':');
      this.selectSection(blockId, tierId, true);
    } else {
      this.resetOverview();
    }
  }

  _applySeatLookOrientation() {
    const yaw = this.seatBaseYaw + this.seatYawOffset;
    const pitch = THREE.MathUtils.clamp(this.seatBasePitch + this.seatPitchOffset, -0.55, 0.45);
    const lookDir = new THREE.Vector3(
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw)
    );
    const target = this.seatBasePos.clone().add(lookDir.multiplyScalar(40));
    this.camera.position.copy(this.seatBasePos);
    this.camera.lookAt(target);
  }

  _animateCameraTo(endPos, endTarget, duration = 0.9) {
    this.camStartPos.copy(this.camera.position);
    this.camEndPos.copy(endPos);
    if (this.viewMode === 'seat' && !this.controls.enabled) {
      // Calculate current look point
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.targetStart.copy(this.camera.position).add(forward.multiplyScalar(50));
    } else {
      this.targetStart.copy(this.controls.target);
    }
    this.targetEnd.copy(endTarget);
    this.camAnimProgress = 0;
    this.camAnimDuration = duration;
    this.animatingCam = true;
  }

  _refreshSectionHighlights() {
    for (const mesh of this.sectionMeshes) {
      const key = mesh.userData.key;
      if (key === this.selectedKey) {
        mesh.material.emissive.setHex(0xf5b841);
        mesh.material.emissiveIntensity = 0.48;
      } else if (key === this.hoveredKey) {
        mesh.material.emissive.set(mesh.userData.hoverColor);
        mesh.material.emissiveIntensity = 0.35;
      } else {
        mesh.material.emissive.set(mesh.userData.baseColor);
        mesh.material.emissiveIntensity = 0.08;
      }
    }
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      if (!this.container) return;
      const w = this.container.clientWidth;
      const h = Math.max(this.container.clientHeight, 1);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (this.viewMode === 'seat') {
        this.isLookingAround = true;
        this.lookLast = { x: e.clientX, y: e.clientY };
      }
    });

    dom.addEventListener('pointerup', (e) => {
      this.isLookingAround = false;
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist < 6 && this.viewMode === 'overview') {
        this._handleSectionClick(e);
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.viewMode === 'seat' && this.isLookingAround && !this.animatingCam) {
        const dx = e.clientX - this.lookLast.x;
        const dy = e.clientY - this.lookLast.y;
        this.lookLast = { x: e.clientX, y: e.clientY };
        this.seatYawOffset = THREE.MathUtils.clamp(this.seatYawOffset + dx * 0.0032, -1.25, 1.25);
        this.seatPitchOffset = THREE.MathUtils.clamp(this.seatPitchOffset + dy * 0.0026, -0.4, 0.45);
        this._applySeatLookOrientation();
        return;
      }

      if (this.viewMode === 'overview') {
        this._updateHover(e);
      }
    });

    dom.addEventListener('pointerleave', () => {
      this.isLookingAround = false;
      if (this.hoveredKey) {
        this.hoveredKey = null;
        this._refreshSectionHighlights();
        this.callbacks.onSectionHover?.(null);
      }
    });
  }

  _updatePointerNDC(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _updateHover(e) {
    this._updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.sectionMeshes, false);

    if (hits.length > 0) {
      const { key, blockId, tierId } = hits[0].object.userData;
      this.renderer.domElement.style.cursor = 'pointer';
      if (this.hoveredKey !== key) {
        this.hoveredKey = key;
        this._refreshSectionHighlights();
      }
      this.callbacks.onSectionHover?.({
        blockId,
        tierId,
        clientX: e.clientX,
        clientY: e.clientY
      });
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      if (this.hoveredKey) {
        this.hoveredKey = null;
        this._refreshSectionHighlights();
        this.callbacks.onSectionHover?.(null);
      }
    }
  }

  _handleSectionClick(e) {
    this._updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.sectionMeshes, false);
    if (hits.length > 0) {
      const { blockId, tierId } = hits[0].object.userData;
      this.callbacks.onSectionSelect?.(blockId, tierId);
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.animatingCam) {
      this.camAnimProgress += dt / this.camAnimDuration;
      const t = Math.min(this.camAnimProgress, 1);
      // Smooth cubic easeInOut
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.camStartPos, this.camEndPos, ease);
      const currTarget = new THREE.Vector3().lerpVectors(this.targetStart, this.targetEnd, ease);
      if (this.viewMode === 'seat') {
        this.camera.lookAt(currTarget);
      } else {
        this.controls.target.copy(currTarget);
      }

      if (t >= 1) {
        this.animatingCam = false;
        if (this.viewMode === 'seat') {
          this._applySeatLookOrientation();
        }
      }
    } else if (this.viewMode === 'overview') {
      this.controls.update();
    }

    // Subtle pulse on seat marker beacon
    if (this.seatMarker && this.seatMarker.visible) {
      const pulse = 1 + Math.sin(this.clock.elapsedTime * 5) * 0.14;
      this.seatMarker.scale.set(pulse, pulse, pulse);
    }

    // Scroll LED ad perimeter gently
    if (this.ledBoardMesh?.material?.map) {
      this.ledBoardMesh.material.map.offset.x += dt * 0.03;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
