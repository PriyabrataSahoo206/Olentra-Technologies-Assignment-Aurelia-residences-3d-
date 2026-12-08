import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) from the
 * GPU renderer string so we can tune pixelRatio, shadows, and render pacing
 * without changing scene geometry or layout.
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function createManagedRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer: isSoftwareGl,
  });

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.outline = 'none';

  return renderer;
}

export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return envTex;
}

/**
 * Coalesced on-demand render scheduler with fenceSync afterDraw pacing on
 * software WebGL so headless/CPU browsers never stall UI clicks or screenshots.
 */
export interface RenderScheduler {
  requestRender: () => void;
  dispose: () => void;
}

export function createRenderScheduler(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  renderFrame: (dt: number) => boolean
): RenderScheduler {
  let frameId = 0;
  let timerId = 0;
  let busy = false;
  let dirty = false;
  let disposed = false;
  let lastTime = performance.now();

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function' && typeof gl.clientWaitSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const startedAt = performance.now();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const waitRes = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED;
        const signaled =
          waitRes === gl.ALREADY_SIGNALED ||
          waitRes === gl.CONDITION_SATISFIED ||
          performance.now() - startedAt > 200;
        if (!signaled) {
          timerId = window.setTimeout(poll, 10);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 55);
        }
      };
      timerId = window.setTimeout(poll, 10);
    } else {
      timerId = window.setTimeout(cb, 70);
    }
  };

  const requestRender = () => {
    if (disposed) return;
    if (busy) {
      dirty = true;
      return;
    }
    busy = true;
    frameId = requestAnimationFrame((now) => {
      if (disposed) return;
      dirty = false;
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const needsAnotherFrame = renderFrame(dt);

      const done = () => {
        if (disposed) return;
        busy = false;
        if (dirty || needsAnotherFrame) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(done);
      } else {
        done();
      }
    });
  };

  return {
    requestRender,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
    },
  };
}

/** Procedural vertical sky dome gradient texture */
export function createSkyGradientTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.48, horizonHex);
    grad.addColorStop(0.62, horizonHex);
    grad.addColorStop(1.0, '#0a0b0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural tileable subtle brushed metal / architectural limestone micro-relief bump map */
export function createArchitecturalBumpTexture(
  renderer: THREE.WebGLRenderer,
  mode: 'stone' | 'brushed' | 'facade'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    if (mode === 'brushed') {
      for (let y = 0; y < 256; y += 2) {
        const lum = 114 + ((y * 37) % 28);
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.fillRect(0, y, 256, 1);
      }
    } else if (mode === 'stone') {
      for (let i = 0; i < 650; i++) {
        const x = (i * 97) % 256;
        const y = (i * 53) % 256;
        const w = 8 + (i % 24);
        const h = 3 + (i % 8);
        const lum = 116 + (i % 24);
        ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = 'rgba(70,70,70,0.45)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 256; g += 64) {
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(256, g);
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 256);
        ctx.stroke();
      }
    } else {
      // Curtain wall mullion subtle grid
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#404040';
      for (let x = 0; x < 256; x += 32) {
        ctx.fillRect(x, 0, 2, 256);
      }
      ctx.fillRect(0, 0, 256, 4);
      ctx.fillRect(0, 240, 256, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural architectural interior window-bay emissive/albedo texture.
 * Simulates warm luxury apartment rooms, recessed ceiling coves, vertical
 * curtain shear shadows, and subtle bay-by-bay occupancy luminance behind glass.
 */
export function createInteriorWindowGlowTexture(
  renderer: THREE.WebGLRenderer,
  seed: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181412';
    ctx.fillRect(0, 0, 512, 128);

    const bays = 8;
    const bayW = 512 / bays;
    for (let i = 0; i < bays; i++) {
      const hash = ((i * 29 + seed * 53) % 100) / 100;
      const x = i * bayW;
      // Room interior warm gradient (brighter near ceiling cove, softer near floor)
      const grad = ctx.createLinearGradient(0, 8, 0, 120);
      if (hash > 0.22) {
        const alphaTop = 0.52 + hash * 0.44;
        const alphaMid = 0.28 + hash * 0.36;
        grad.addColorStop(0, `rgba(255, 224, 168, ${alphaTop.toFixed(2)})`);
        grad.addColorStop(0.24, `rgba(255, 198, 124, ${alphaMid.toFixed(2)})`);
        grad.addColorStop(0.75, `rgba(185, 134, 82, ${(alphaMid * 0.72).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(38, 28, 22, 0.92)');
      } else {
        // Dimmer unoccupied / evening suite bay for natural realism
        grad.addColorStop(0, 'rgba(130, 118, 108, 0.24)');
        grad.addColorStop(1, 'rgba(22, 20, 24, 0.96)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x + 4, 8, bayW - 8, 112);

      // Subtle architectural drapery fold or interior column shadow
      ctx.fillStyle = 'rgba(14, 15, 20, 0.48)';
      ctx.fillRect(x + 4, 8, 6, 112);
      if ((i + seed) % 3 === 0) {
        ctx.fillRect(x + bayW - 14, 8, 10, 112);
      }

      // Recessed warm ceiling light strip
      if (hash > 0.28) {
        ctx.fillStyle = 'rgba(255, 240, 206, 0.85)';
        ctx.fillRect(x + 12, 12, bayW - 24, 4);
      }
    }

    // Structural slab edge & mullion dark frame
    ctx.fillStyle = '#0c0e13';
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 120, 512, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/** Procedural Statuario marble or warm oak floor-plate surface texture for 3D cutaway models */
export function createArchitecturalFloorTexture(
  renderer: THREE.WebGLRenderer,
  style: 'marble' | 'teak'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (style === 'marble') {
      ctx.fillStyle = '#30343f';
      ctx.fillRect(0, 0, 256, 256);
      // Large-format honed stone tile grid
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
      }
      // Subtle diagonal mineral veining
      ctx.strokeStyle = 'rgba(245, 245, 240, 0.08)';
      ctx.lineWidth = 1.5;
      for (let v = 0; v < 14; v++) {
        ctx.beginPath();
        const startX = (v * 43) % 256;
        ctx.moveTo(startX, 0);
        ctx.bezierCurveTo(startX + 40, 85, startX - 30, 170, startX + 25, 256);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#6f5136';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(92, 65, 42, 0.5)' : 'rgba(130, 96, 62, 0.35)';
        ctx.fillRect(0, y, 256, 14);
        ctx.fillStyle = 'rgba(30, 20, 12, 0.45)';
        ctx.fillRect(0, y + 14, 256, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

/** Smoothly interpolatable GLSL atmospheric sky dome with solar halo & night stars */
export function createArchitecturalSkyMaterial(initial: {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunPosition: [number, number, number];
  skySunGlow: number;
  starIntensity: number;
}): THREE.ShaderMaterial {
  const sunDir = new THREE.Vector3(...initial.sunPosition).normalize();
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(initial.skyTop) },
      uMidColor: { value: new THREE.Color(initial.skyMid) },
      uHorizonColor: { value: new THREE.Color(initial.skyHorizon) },
      uSunColor: { value: new THREE.Color(initial.sunColor) },
      uSunDir: { value: sunDir },
      uSunGlow: { value: initial.skySunGlow },
      uStarIntensity: { value: initial.starIntensity },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunGlow;
      uniform float uStarIntensity;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.25, 1.0);
        float lowerMix = smoothstep(-0.08, 0.24, h);
        float upperMix = smoothstep(0.18, 0.78, h);

        vec3 sky = mix(uHorizonColor * 0.45, uHorizonColor, smoothstep(-0.22, 0.02, h));
        sky = mix(sky, uMidColor, lowerMix);
        sky = mix(sky, uTopColor, upperMix);

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunAmt, 6.0) * 0.38 * uSunGlow;
        float core = pow(sunAmt, 96.0) * 0.85 * uSunGlow;
        sky += uSunColor * (halo + core);

        if (uStarIntensity > 0.01 && h > 0.08) {
          vec3 starCell = floor(dir * 210.0);
          float starRand = hash31(starCell);
          float star = smoothstep(0.9965, 0.9996, starRand) * smoothstep(0.08, 0.35, h);
          sky += vec3(0.95, 0.93, 0.86) * star * uStarIntensity * 0.85;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Fallback procedural equirectangular luxury architectural panorama texture
 * so the 360° viewer never renders black even if an image fails to load.
 */
export function createProceduralPanoramaTexture(
  roomTitle: string,
  palette: { ceiling: string; wall: string; horizon: string; floor: string; accent: string }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Ceiling
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, 320);
    ceilGrad.addColorStop(0, palette.ceiling);
    ceilGrad.addColorStop(1, palette.wall);
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, 2048, 340);

    // Panoramic glazing horizon band
    const skyGrad = ctx.createLinearGradient(0, 340, 0, 620);
    skyGrad.addColorStop(0, '#1e2740');
    skyGrad.addColorStop(0.55, palette.horizon);
    skyGrad.addColorStop(1, '#26212a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 340, 2048, 280);

    // Architectural window mullions
    ctx.fillStyle = '#181a20';
    for (let x = 0; x < 2048; x += 256) {
      ctx.fillRect(x, 320, 14, 320);
    }
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 336, 2048, 6);
    ctx.fillRect(0, 618, 2048, 6);

    // Floor marble reflection
    const floorGrad = ctx.createLinearGradient(0, 624, 0, 1024);
    floorGrad.addColorStop(0, palette.floor);
    floorGrad.addColorStop(1, '#121318');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 624, 2048, 400);

    // Subtle stone grid
    ctx.strokeStyle = 'rgba(212,175,55,0.18)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 2048; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 624);
      ctx.lineTo(x, 1024);
      ctx.stroke();
    }

    // Subtle recessed label on interior feature wall
    ctx.fillStyle = 'rgba(245,245,240,0.22)';
    ctx.font = '600 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`AURELIA RESIDENCES — ${roomTitle.toUpperCase()}`, 1024, 490);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
