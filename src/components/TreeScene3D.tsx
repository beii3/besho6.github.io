import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TreeVisitorBadge } from '../types';
import { FestiveOrnamentIcon } from './FestiveOrnamentIcon';

export interface TreeScene3DProps {
  visitors: TreeVisitorBadge[];
  currentUserId?: string;
}

const _worldPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(225, 245, 255, 0.85)');
    grad.addColorStop(1, 'rgba(200, 235, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
    grad.addColorStop(0, 'rgba(6, 16, 22, 0.65)');
    grad.addColorStop(0.6, 'rgba(6, 16, 22, 0.28)');
    grad.addColorStop(1, 'rgba(6, 16, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPineNeedleTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && bCtx) {
    const bgGrad = cCtx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#0c2d1d');
    bgGrad.addColorStop(0.55, '#164d30');
    bgGrad.addColorStop(1, '#236e43');
    cCtx.fillStyle = bgGrad;
    cCtx.fillRect(0, 0, 512, 512);

    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, 0, 512, 512);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const needlePalette = ['#113d26', '#175935', '#1f7244', '#2a8751', '#35965c', '#1b5836'];

    for (let i = 0; i < 4500; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const len = 10 + rand() * 18;
      const angle = Math.PI * 0.5 + (rand() - 0.5) * 1.15;
      const dx = Math.cos(angle) * len;
      const dy = Math.sin(angle) * len;

      // Crisp snowy frost on outer tips matching reference winter pine
      const isOuterTip = y > 335 && rand() > 0.62;
      cCtx.strokeStyle = isOuterTip
        ? rand() > 0.4
          ? '#cde8d8'
          : '#eef8f2'
        : needlePalette[Math.floor(rand() * needlePalette.length)];
      cCtx.lineWidth = 1.2 + rand() * 1.6;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + dx, y + dy);
      cCtx.stroke();

      const lum = isOuterTip ? 240 : 95 + Math.floor(rand() * 115);
      bCtx.strokeStyle = `rgb(${lum},${lum},${lum})`;
      bCtx.lineWidth = cCtx.lineWidth;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + dx, y + dy);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, bumpMap };
}

function createBarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3f2616';
    ctx.fillRect(0, 0, 256, 256);

    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const barkTones = ['#26160c', '#4e311d', '#623e24', '#311d11', '#70492d'];
    for (let i = 0; i < 420; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const h = 14 + rand() * 34;
      const w = 2 + rand() * 4;
      ctx.fillStyle = barkTones[Math.floor(rand() * barkTones.length)];
      ctx.fillRect(x, y, w, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createStarGeometry(outerR = 0.29, innerR = 0.125, depth = 0.065): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = -Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  geo.center();
  return geo;
}

// Compute well-spaced 3D tree anchor coordinates matching the tiered reference layout
const FRONT_SLOTS: Array<[number, number, number]> = [
  [0, 3.68, 0.56],
  [-0.45, 3.05, 0.72],
  [0.45, 3.0, 0.72],
  [-0.78, 2.32, 0.88],
  [0.0, 2.26, 1.08],
  [0.78, 2.3, 0.88],
  [-1.02, 1.48, 1.06],
  [0.0, 1.42, 1.34],
  [1.02, 1.48, 1.06],
];

function getVisitorAnchor(index: number): THREE.Vector3 {
  if (index < FRONT_SLOTS.length) {
    const [x, y, z] = FRONT_SLOTS[index];
    return new THREE.Vector3(x, y, z);
  }
  const extraIdx = index - FRONT_SLOTS.length;
  // Distribute continuously using golden-ratio vertical & angular spacing so no visitors stack on top of each other
  const phi = (extraIdx * 0.61803398875) % 1;
  const y = 1.05 + phi * 2.85;
  const radius = 1.48 * (1 - ((y - 0.8) / 3.85) * 0.76) + 0.14;
  const angle = Math.PI * 0.65 + extraIdx * 2.3999632;
  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

export const TreeScene3D: React.FC<TreeScene3DProps> = ({ visitors, currentUserId }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const badgeNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [contextLost, setContextLost] = useState(false);

  const anchors = useMemo(
    () => visitors.map((v, idx) => ({ visitor: v, pos: getVisitorAnchor(idx) })),
    [visitors]
  );
  const anchorsRef = useRef(anchors);
  anchorsRef.current = anchors;

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const isSoftwareGl = detectSoftwareGl();
    let width = host.clientWidth || 640;
    let height = host.clientHeight || 540;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.45, 7.25);
    camera.lookAt(0, 2.22, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.65;
    pmremGenerator.dispose();

    // Soft moonlit winter sky & warm topper lighting
    const hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x10281b, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    keyLight.position.set(4.2, 7.6, 5.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -1;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const warmRimLight = new THREE.DirectionalLight(0xffcf70, 0.95);
    warmRimLight.position.set(-4.5, 4.2, -3.5);
    scene.add(warmRimLight);

    const coolRimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    coolRimLight.position.set(3.5, 3.8, -5.0);
    scene.add(coolRimLight);

    const topperLight = new THREE.PointLight(0xffd166, 2.4, 4.8, 1.7);
    topperLight.position.set(0, 4.75, 0.45);
    scene.add(topperLight);

    const pineTex = createPineNeedleTextures();
    const barkTex = createBarkTexture();
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    pineTex.map.anisotropy = maxAniso;
    pineTex.bumpMap.anisotropy = maxAniso;
    barkTex.anisotropy = maxAniso;

    // Ground contact shadow + organic snow mound at tree trunk base (matching reference image)
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    const snowMoundGeo = new THREE.SphereGeometry(1.48, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const moundPos = snowMoundGeo.attributes.position;
    for (let i = 0; i < moundPos.count; i++) {
      const mx = moundPos.getX(i);
      const my = moundPos.getY(i);
      const mz = moundPos.getZ(i);
      const angle = Math.atan2(mz, mx);
      const ripple = 1 + Math.sin(angle * 5) * 0.08 + Math.cos(angle * 3) * 0.06;
      moundPos.setXYZ(i, mx * ripple, my * 0.16, mz * ripple * 0.92);
    }
    snowMoundGeo.computeVertexNormals();
    const snowMound = new THREE.Mesh(
      snowMoundGeo,
      new THREE.MeshStandardMaterial({
        color: 0xeaf4fa,
        roughness: 0.88,
        metalness: 0.03,
      })
    );
    snowMound.position.y = 0.02;
    snowMound.receiveShadow = true;
    scene.add(snowMound);

    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // Visible rugged pine trunk anchored into the snow drift
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.25, 2.75, 16),
      new THREE.MeshStandardMaterial({
        map: barkTex,
        color: 0x6f472d,
        roughness: 0.94,
        metalness: 0.04,
      })
    );
    trunk.position.y = 1.48;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    // Lush frosted spruce foliage
    const foliageMaterials = [
      new THREE.MeshStandardMaterial({
        map: pineTex.map,
        bumpMap: pineTex.bumpMap,
        bumpScale: 0.045,
        color: 0x206f42,
        roughness: 0.82,
        metalness: 0.04,
      }),
      new THREE.MeshStandardMaterial({
        map: pineTex.map,
        bumpMap: pineTex.bumpMap,
        bumpScale: 0.045,
        color: 0x28814d,
        roughness: 0.78,
        metalness: 0.05,
      }),
      new THREE.MeshStandardMaterial({
        map: pineTex.map,
        bumpMap: pineTex.bumpMap,
        bumpScale: 0.045,
        color: 0x195a35,
        roughness: 0.86,
        metalness: 0.03,
      }),
    ];

    const tierSpecs = [
      { radius: 1.58, height: 1.24, y: 1.18, boughs: 16 },
      { radius: 1.38, height: 1.12, y: 1.76, boughs: 15 },
      { radius: 1.16, height: 1.02, y: 2.32, boughs: 13 },
      { radius: 0.95, height: 0.92, y: 2.86, boughs: 12 },
      { radius: 0.74, height: 0.82, y: 3.35, boughs: 10 },
      { radius: 0.52, height: 0.7, y: 3.8, boughs: 8 },
      { radius: 0.34, height: 0.56, y: 4.2, boughs: 6 },
    ];

    const boughGeo = new THREE.ConeGeometry(0.32, 0.78, 9, 3);
    const boughPos = boughGeo.attributes.position;
    for (let i = 0; i < boughPos.count; i++) {
      const bx = boughPos.getX(i);
      const by = boughPos.getY(i);
      const bz = boughPos.getZ(i);
      const tipFactor = Math.max(0, (by + 0.39) / 0.78);
      boughPos.setXYZ(i, bx * 1.18, by, bz * 0.76 - tipFactor * tipFactor * 0.08);
    }
    boughGeo.computeVertexNormals();

    tierSpecs.forEach((tier, idx) => {
      const geo = new THREE.ConeGeometry(tier.radius * 0.92, tier.height, 24, 5);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        if (vy < tier.height * 0.2) {
          const angle = Math.atan2(vz, vx);
          const wave = 1 + Math.sin(angle * 9 + idx * 1.3) * 0.085;
          pos.setXYZ(i, vx * wave, vy + Math.cos(angle * 7 + idx) * 0.045, vz * wave);
        }
      }
      geo.computeVertexNormals();

      const cone = new THREE.Mesh(geo, foliageMaterials[idx % foliageMaterials.length]);
      cone.position.y = tier.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      treeGroup.add(cone);

      for (let b = 0; b < tier.boughs; b++) {
        const angle = (b / tier.boughs) * Math.PI * 2 + idx * 0.42;
        const boughScale = (0.65 + (tier.radius / 1.58) * 0.55) * (0.9 + ((b * 7) % 5) * 0.05);
        const bough = new THREE.Mesh(
          boughGeo,
          foliageMaterials[(idx + b) % foliageMaterials.length]
        );

        const radialDist = tier.radius * 0.52;
        bough.position.set(
          Math.cos(angle) * radialDist,
          tier.y - tier.height * 0.2 + ((b % 3) - 1) * 0.045,
          Math.sin(angle) * radialDist
        );

        bough.lookAt(Math.cos(angle) * 4, bough.position.y - 0.85, Math.sin(angle) * 4);
        bough.rotateX(Math.PI / 2);
        bough.scale.set(boughScale, boughScale, boughScale * 0.9);
        bough.castShadow = true;
        bough.receiveShadow = true;
        treeGroup.add(bough);
      }
    });

    // Radiant Golden 5-Pointed Star Topper (matching reference image)
    const starGroup = new THREE.Group();
    starGroup.position.y = 4.66;
    const starGeo = createStarGeometry(0.28, 0.12, 0.065);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffd369,
      emissive: 0xffae19,
      emissiveIntensity: 1.25,
      metalness: 0.88,
      roughness: 0.14,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starGroup.add(starMesh);
    treeGroup.add(starGroup);

    // Subtle warm golden fairy lights matching reference twinkle
    const lightCount = 74;
    const bulbGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const fairyLights = new THREE.InstancedMesh(bulbGeo, bulbMat, lightCount);
    fairyLights.frustumCulled = false;

    const lightMeta: { phase: number; speed: number; baseColor: THREE.Color }[] = [];
    const dummy = new THREE.Object3D();
    const bulbPalette = [0xfff4cc, 0xffd875, 0xffe599];
    for (let i = 0; i < lightCount; i++) {
      const t = i / (lightCount - 1);
      const y = 0.82 + t * 3.45;
      const radiusAtY = 1.56 * (1 - t * 0.81) + 0.06;
      const angle = t * Math.PI * 14.5 + 0.5;
      dummy.position.set(Math.cos(angle) * radiusAtY, y, Math.sin(angle) * radiusAtY);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fairyLights.setMatrixAt(i, dummy.matrix);

      const baseColor = new THREE.Color(bulbPalette[i % bulbPalette.length]);
      fairyLights.setColorAt(i, baseColor);
      lightMeta.push({
        phase: i * 0.72,
        speed: 1.8 + (i % 5) * 0.4,
        baseColor,
      });
    }
    fairyLights.instanceMatrix.needsUpdate = true;
    if (fairyLights.instanceColor) fairyLights.instanceColor.needsUpdate = true;
    treeGroup.add(fairyLights);

    // Soft falling winter snowflakes
    const snowCount = 220;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 9.5;
      snowPositions[i * 3 + 1] = Math.random() * 6.5;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 9.5;
      snowSpeeds[i] = 0.35 + Math.random() * 0.55;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowTex = createSnowflakeTexture();
    const snowMat = new THREE.PointsMaterial({
      size: 0.125,
      map: snowTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    scene.add(snowPoints);

    // Drag-to-spin interaction (starts facing front = 0)
    let targetRotationY = 0;
    let currentRotationY = 0;
    let isDragging = false;
    let lastPointerX = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPointerX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      targetRotationY += dx * 0.011;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!host) return;
      width = host.clientWidth || 640;
      height = host.clientHeight || 540;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2));
      renderer.setSize(width, height);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(host);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tempColor = new THREE.Color();

    function projectBadges() {
      treeGroup.updateMatrixWorld(true);
      camera.updateMatrixWorld();

      for (const item of anchorsRef.current) {
        const el = badgeNodeRefs.current[item.visitor.id];
        if (!el) continue;

        _worldPos.copy(item.pos).applyMatrix4(treeGroup.matrixWorld);
        const worldZ = _worldPos.z;

        _worldPos.project(camera);
        const sx = (_worldPos.x * 0.5 + 0.5) * width;
        const sy = (-_worldPos.y * 0.5 + 0.5) * height;

        const depthFactor = THREE.MathUtils.clamp((worldZ + 1.4) / 2.8, 0, 1);
        const scale = (0.76 + depthFactor * 0.28).toFixed(3);
        const opacity = worldZ > -0.1 ? '1' : Math.max(0.24, depthFactor * 0.85).toFixed(2);
        const zIndex = String(Math.round(10 + depthFactor * 30));

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
        el.style.opacity = opacity;
        el.style.zIndex = zIndex;
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      currentRotationY = THREE.MathUtils.damp(currentRotationY, targetRotationY, 8, delta);
      treeGroup.rotation.y = currentRotationY;

      starGroup.rotation.y = elapsed * 0.45;
      topperLight.intensity = 2.1 + Math.sin(elapsed * 2.4) * 0.35;

      for (let i = 0; i < lightCount; i++) {
        const meta = lightMeta[i];
        const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed * meta.speed + meta.phase));
        tempColor.copy(meta.baseColor).multiplyScalar(pulse * 1.4);
        fairyLights.setColorAt(i, tempColor);
      }
      if (fairyLights.instanceColor) fairyLights.instanceColor.needsUpdate = true;

      const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let ny = posAttr.getY(i) - snowSpeeds[i] * delta;
        let nx = posAttr.getX(i) + Math.sin(elapsed * 0.9 + i) * 0.12 * delta;
        if (ny < 0.08) {
          ny = 6.2;
          nx = (Math.random() - 0.5) * 9.5;
        }
        posAttr.setXY(i, nx, ny);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
      projectBadges();

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      pineTex.map.dispose();
      pineTex.bumpMap.dispose();
      barkTex.dispose();
      envTex.dispose();
      shadowTex.dispose();
      snowTex.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      bulbGeo.dispose();
      bulbMat.dispose();
      boughGeo.dispose();
      starGeo.dispose();
      snowMoundGeo.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  if (contextLost) {
    return (
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center rounded-3xl p-6 text-center">
        <p className="font-display text-lg font-bold text-white">تعذر تفعيل العرض ثلاثي الأبعاد</p>
        <p className="mt-2 text-sm text-slate-300">
          يمكنك تحديث الصفحة أو تجربة متصفح يدعم WebGL لعرض الشجرة التفاعلية.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[460px] w-full select-none overflow-hidden sm:h-[540px]"
      aria-label="شجرة الزوار التفاعلية ثلاثية الأبعاد"
    >
      <div
        ref={canvasHostRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* طبقة الزينات والأسماء والصور المتتبعة لأغصان الشجرة */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {anchors.map(({ visitor }) => {
          const isMe = Boolean(currentUserId && visitor.userId === currentUserId);
          return (
            <div
              key={visitor.id}
              ref={(el) => {
                badgeNodeRefs.current[visitor.id] = el;
              }}
              className="absolute left-0 top-0 flex flex-col items-center will-change-transform"
            >
              {visitor.avatarUrl ? (
                <div className="relative flex flex-col items-center">
                  {/* حلقة تعليق ذهبية */}
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-[#F5C953] bg-transparent -mb-1 z-10" />
                  <div
                    className={`h-11 w-11 overflow-hidden rounded-full border-2 shadow-[0_6px_14px_rgba(0,0,0,0.55)] ${
                      isMe
                        ? 'border-[#F5C953] ring-2 ring-[#F5C953]/60'
                        : 'border-[#F5C953]/90'
                    }`}
                  >
                    <img
                      src={visitor.avatarUrl}
                      alt={visitor.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <FestiveOrnamentIcon
                  variant={visitor.ornamentVariant}
                  className="h-12 w-12 drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                />
              )}

              <span
                className={`-mt-1.5 max-w-[108px] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-bold shadow-[0_3px_10px_rgba(0,0,0,0.48)] ${
                  isMe
                    ? 'border-[#F5C953] bg-[#FFF8E1] text-[#142B1E]'
                    : 'border-[#E6D6AA] bg-[#FAF6EA] text-[#173324]'
                }`}
              >
                {visitor.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TreeScene3D;
