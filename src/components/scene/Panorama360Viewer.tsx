import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Compass, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { PANORAMA_ROOMS, PanoramaHotspot, PanoramaRoom } from '../../data/residences';
import {
  createManagedRenderer,
  createProceduralPanoramaTexture,
  createRenderScheduler,
  detectSoftwareGl,
} from '../../utils/webglUtils';

interface Panorama360ViewerProps {
  activeRoomId: PanoramaRoom['id'];
  onChangeRoom: (roomId: PanoramaRoom['id']) => void;
  unitLabel: string;
}

interface ProjectedHotspot {
  hotspot: PanoramaHotspot;
  x: number;
  y: number;
  visible: boolean;
}

const _hsVec = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function sphericalToCartesian(yawDeg: number, pitchDeg: number, radius = 42): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - pitchDeg);
  const theta = THREE.MathUtils.degToRad(yawDeg);
  return new THREE.Vector3(
    radius * Math.sin(phi) * Math.sin(theta),
    radius * Math.cos(phi),
    -radius * Math.sin(phi) * Math.cos(theta)
  );
}

export const Panorama360Viewer: React.FC<Panorama360ViewerProps> = ({
  activeRoomId,
  onChangeRoom,
  unitLabel,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<PanoramaHotspot | null>(null);
  const [projectedHotspots, setProjectedHotspots] = useState<ProjectedHotspot[]>([]);
  const [fovDisplay, setFovDisplay] = useState(70);

  const activeRoom = PANORAMA_ROOMS.find((r) => r.id === activeRoomId) ?? PANORAMA_ROOMS[0];

  const roomRef = useRef(activeRoom);
  roomRef.current = activeRoom;

  const zoomActionRef = useRef<((deltaFov: number) => void) | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);
  const loadRoomTextureRef = useRef<((room: PanoramaRoom) => void) | null>(null);

  useEffect(() => {
    setSelectedHotspot(null);
  }, [activeRoomId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createManagedRenderer(container, isSoftwareGl);
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      70,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      200
    );
    camera.position.set(0, 0, 0);

    // Inverted equirectangular panorama sphere using THREE.BackSide
    const sphereGeo = new THREE.SphereGeometry(50, 48, 32);

    const configurePanoramaTexture = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      // Flip U horizontally so equirectangular interior reads naturally from inside THREE.BackSide sphere
      tex.repeat.x = -1;
      tex.offset.x = 1;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      return tex;
    };

    const fallbackTex = configurePanoramaTexture(
      createProceduralPanoramaTexture(roomRef.current.label, {
        ceiling: '#1f1d1b',
        wall: '#342e28',
        horizon: '#c98850',
        floor: '#dcd7cf',
        accent: '#d4af37',
      })
    );

    const sphereMat = new THREE.MeshBasicMaterial({
      map: fallbackTex,
      side: THREE.BackSide,
    });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(sphereMesh);

    let activeTex: THREE.Texture = fallbackTex;
    const textureCache = new Map<string, THREE.Texture>();
    const textureLoader = new THREE.TextureLoader();

    // Smooth camera orientation state
    let targetYaw = roomRef.current.initialYaw;
    let targetPitch = roomRef.current.initialPitch;
    let currentYaw = targetYaw;
    let currentPitch = targetPitch;
    let targetFov = 70;
    let currentFov = 70;

    const projectHotspots = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.getWorldDirection(_camDir);

      const next: ProjectedHotspot[] = roomRef.current.hotspots.map((hs) => {
        const pos = sphericalToCartesian(hs.yaw, hs.pitch, 40);
        const dirToPoint = _hsVec.copy(pos).normalize();
        const inFront = _camDir.dot(dirToPoint) > 0.12;
        const proj = pos.clone().project(camera);
        const x = ((proj.x + 1) / 2) * w;
        const y = ((-proj.y + 1) / 2) * h;
        const visible = inFront && x > 36 && x < w - 36 && y > 88 && y < h - 88;
        return { hotspot: hs, x, y, visible };
      });
      setProjectedHotspots(next);
    };

    const scheduler = createRenderScheduler(renderer, isSoftwareGl, (dt) => {
      const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-10 * Math.max(dt, 0.016));
      currentYaw += (targetYaw - currentYaw) * alpha;
      currentPitch += (targetPitch - currentPitch) * alpha;
      currentFov += (targetFov - currentFov) * alpha;

      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      const lookTarget = sphericalToCartesian(currentYaw, currentPitch, 10);
      camera.lookAt(lookTarget);
      renderer.render(scene, camera);
      projectHotspots();

      const stillMoving =
        Math.abs(targetYaw - currentYaw) > 0.08 ||
        Math.abs(targetPitch - currentPitch) > 0.08 ||
        Math.abs(targetFov - currentFov) > 0.08;
      return !isSoftwareGl && stillMoving;
    });

    const loadRoomTexture = (room: PanoramaRoom) => {
      targetYaw = room.initialYaw;
      targetPitch = room.initialPitch;
      if (isSoftwareGl) {
        currentYaw = targetYaw;
        currentPitch = targetPitch;
      }

      const cached = textureCache.get(room.id);
      if (cached) {
        sphereMat.map = cached;
        sphereMat.needsUpdate = true;
        activeTex = cached;
        scheduler.requestRender();
        return;
      }

      textureLoader.load(
        room.imageUrl,
        (loaded) => {
          configurePanoramaTexture(loaded);
          textureCache.set(room.id, loaded);
          if (roomRef.current.id === room.id) {
            sphereMat.map = loaded;
            sphereMat.needsUpdate = true;
            activeTex = loaded;
            scheduler.requestRender();
          }
        },
        undefined,
        () => {
          // Automatic high-craft procedural fallback
          const proc = configurePanoramaTexture(
            createProceduralPanoramaTexture(room.label, {
              ceiling: '#1f1d1b',
              wall: '#322d27',
              horizon: '#cf8c54',
              floor: '#dad4cb',
              accent: '#d4af37',
            })
          );
          textureCache.set(room.id, proc);
          if (roomRef.current.id === room.id) {
            sphereMat.map = proc;
            sphereMat.needsUpdate = true;
            activeTex = proc;
            scheduler.requestRender();
          }
        }
      );
      scheduler.requestRender();
    };

    loadRoomTextureRef.current = loadRoomTexture;

    zoomActionRef.current = (delta) => {
      targetFov = THREE.MathUtils.clamp(targetFov + delta, 45, 86);
      setFovDisplay(Math.round(targetFov));
      scheduler.requestRender();
    };

    resetViewRef.current = () => {
      targetYaw = roomRef.current.initialYaw;
      targetPitch = roomRef.current.initialPitch;
      targetFov = 70;
      setFovDisplay(70);
      scheduler.requestRender();
    };

    // Drag, touch look-around, wheel FOV zoom & two-finger mobile pinch FOV zoom
    const activePointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let prevPinchDist: number | null = null;

    const getPinchDistance = (): number | null => {
      if (activePointers.size < 2) return null;
      const pts = Array.from(activePointers.values());
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      renderer.domElement.setPointerCapture(e.pointerId);
      if (activePointers.size === 1) {
        dragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
        prevPinchDist = null;
        renderer.domElement.style.cursor = 'grabbing';
      } else if (activePointers.size === 2) {
        dragging = false;
        prevPinchDist = getPinchDistance();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size >= 2) {
        const dist = getPinchDistance();
        if (dist !== null && prevPinchDist !== null) {
          const delta = prevPinchDist - dist;
          targetFov = THREE.MathUtils.clamp(targetFov + delta * 0.14, 45, 86);
          setFovDisplay(Math.round(targetFov));
          scheduler.requestRender();
        }
        prevPinchDist = dist;
        return;
      }

      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetYaw -= dx * 0.22;
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.18, -48, 48);
      scheduler.requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        prevPinchDist = null;
      }
      if (activePointers.size === 0) {
        dragging = false;
        renderer.domElement.style.cursor = 'grab';
      } else if (activePointers.size === 1) {
        const [remaining] = Array.from(activePointers.values());
        prevX = remaining.x;
        prevY = remaining.y;
        dragging = true;
      }
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetFov = THREE.MathUtils.clamp(targetFov + e.deltaY * 0.03, 45, 86);
      setFovDisplay(Math.round(targetFov));
      scheduler.requestRender();
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduler.requestRender();
    });
    resizeObserver.observe(container);

    loadRoomTexture(roomRef.current);

    return () => {
      scheduler.dispose();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);

      sphereGeo.dispose();
      sphereMat.dispose();
      textureCache.forEach((tex) => tex.dispose());
      if (activeTex && !Array.from(textureCache.values()).includes(activeTex)) {
        activeTex.dispose();
      }
      fallbackTex.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    loadRoomTextureRef.current?.(activeRoom);
  }, [activeRoom]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0B0E]" data-testid="panorama-360-viewport">
      {/* Isolated WebGL Panorama Sphere Mount */}
      <div
        ref={mountRef}
        className="h-full w-full touch-none"
        aria-label={`360 degree panoramic view of ${activeRoom.label}`}
      />

      {/* Top-Center Interactive Room Switcher Tabs */}
      <div className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2 px-3 w-full max-w-2xl flex justify-center">
        <div
          role="tablist"
          aria-label="360 Degree Panorama Rooms"
          className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0B0E]/92 p-1 shadow-2xl overflow-x-auto max-w-full"
        >
          {PANORAMA_ROOMS.map((room) => {
            const isActive = room.id === activeRoom.id;
            return (
              <button
                key={room.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onChangeRoom(room.id)}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#0A0B0E] font-semibold'
                    : 'text-[#F5F5F0]/80 hover:bg-white/8 hover:text-[#F5F5F0]'
                }`}
              >
                <span className="hidden sm:inline">{room.label}</span>
                <span className="sm:hidden">{room.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Projected 3D Material Finish Hotspots */}
      {projectedHotspots.map(({ hotspot, x, y, visible }) =>
        visible ? (
          <button
            key={hotspot.id}
            type="button"
            onClick={() => setSelectedHotspot(hotspot)}
            style={{ left: `${x}px`, top: `${y}px` }}
            aria-label={`Inspect material finish: ${hotspot.title}`}
            className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-all cursor-pointer whitespace-nowrap ${
              selectedHotspot?.id === hotspot.id
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0A0B0E] font-semibold shadow-xl'
                : 'border-[#D4AF37]/70 bg-[#0A0B0E]/90 text-[#F5F5F0] hover:border-[#D4AF37] hover:bg-[#161922]'
            }`}
          >
            <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{hotspot.title}</span>
          </button>
        ) : null
      )}

      {/* Selected Hotspot Material Specification Drawer */}
      {selectedHotspot && (
        <div className="absolute bottom-24 right-6 z-30 w-80 max-w-[calc(100vw-3rem)] rounded-lg border border-[#D4AF37]/45 bg-[#0A0B0E]/95 p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-wider text-[#D4AF37]">Material Specification</p>
              <h3 className="mt-0.5 font-serif text-xl font-medium text-[#F5F5F0]">{selectedHotspot.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHotspot(null)}
              aria-label="Close material specification"
              className="rounded-md p-1.5 text-[#B8B5AD] hover:bg-white/10 hover:text-[#F5F5F0] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs font-medium text-[#F5F5F0]/90">{selectedHotspot.material}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B8B5AD]">{selectedHotspot.specification}</p>
        </div>
      )}

      {/* Bottom Compact Panorama Context & Zoom Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex items-end justify-between gap-4 px-5 sm:px-7">
        <div className="pointer-events-auto max-w-md rounded-lg border border-white/12 bg-[#0A0B0E]/90 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
            <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{unitLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Drag to Look 360°</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#B8B5AD] hidden sm:block">
            {activeRoom.description}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-white/12 bg-[#0A0B0E]/92 p-1">
          <button
            type="button"
            onClick={() => zoomActionRef.current?.(-8)}
            aria-label="Zoom in 360 panorama"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#F5F5F0] hover:bg-white/10 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <span className="px-2 font-mono text-xs text-[#B8B5AD] tabular-nums">{fovDisplay}°</span>
          <button
            type="button"
            onClick={() => zoomActionRef.current?.(8)}
            aria-label="Zoom out 360 panorama"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#F5F5F0] hover:bg-white/10 cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => resetViewRef.current?.()}
            aria-label="Reset 360 panorama camera"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#D4AF37] hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
