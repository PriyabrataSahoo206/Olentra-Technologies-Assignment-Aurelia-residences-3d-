import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FloorSpec, UnitSpec } from '../../data/residences';
import {
  createArchitecturalBumpTexture,
  createArchitecturalFloorTexture,
  createManagedRenderer,
  createRenderScheduler,
  createStudioEnvironment,
  detectSoftwareGl,
} from '../../utils/webglUtils';

interface FloorPlate3DProps {
  floor: FloorSpec;
  hoveredUnitId: string | null;
  selectedUnitId: string | null;
  onHoverUnit: (unitId: string | null) => void;
  onSelectUnit: (unitId: string) => void;
}

interface UnitLabelPos {
  unit: UnitSpec;
  x: number;
  y: number;
}

interface UnitMeshGroup {
  unitId: string;
  floorMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  anchor: THREE.Vector3;
}

const _proj = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3(16.2, 18.8, 18.2);
const _targetLook = new THREE.Vector3(0, 0.45, 0);

export const FloorPlate3D: React.FC<FloorPlate3DProps> = ({
  floor,
  hoveredUnitId,
  selectedUnitId,
  onHoverUnit,
  onSelectUnit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [unitLabels, setUnitLabels] = useState<UnitLabelPos[]>([]);

  const stateRef = useRef({
    floor,
    hoveredUnitId,
    selectedUnitId,
    onHoverUnit,
    onSelectUnit,
  });
  stateRef.current = { floor, hoveredUnitId, selectedUnitId, onHoverUnit, onSelectUnit };

  const syncVisualsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createManagedRenderer(container, isSoftwareGl);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0A0B0E');
    scene.fog = new THREE.FogExp2('#0A0B0E', 0.017);

    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;
    scene.environmentIntensity = 0.85;

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.5,
      200
    );
    // Start slightly elevated for a smooth architectural entrance glide on GPU
    if (isSoftwareGl) {
      camera.position.copy(_targetCamPos);
    } else {
      camera.position.set(22, 26, 24);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(_targetLook);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 11;
    controls.maxDistance = 38;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.enablePan = false;
    controls.update();

    let isEntering = !isSoftwareGl;
    const cancelEntrance = () => {
      isEntering = false;
    };
    controls.addEventListener('start', cancelEntrance);

    // Architectural studio lighting rig
    const hemi = new THREE.HemisphereLight('#d6e3f5', '#181a20', 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff2db', 2.15);
    key.position.set(14, 24, 16);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#d4af37', 0.85);
    rim.position.set(-16, 12, -14);
    scene.add(rim);

    // Subtle architectural drafting table grid underneath
    const grid = new THREE.GridHelper(52, 36, '#332c21', '#151821');
    grid.position.y = -0.54;
    scene.add(grid);

    const stoneBump = createArchitecturalBumpTexture(renderer, 'stone');
    stoneBump.repeat.set(4, 4);
    const marbleTex = createArchitecturalFloorTexture(renderer, 'marble');
    marbleTex.repeat.set(2, 2);
    const teakTex = createArchitecturalFloorTexture(renderer, 'teak');
    teakTex.repeat.set(3, 1);

    // Main structural floor slab base
    const slabMat = new THREE.MeshStandardMaterial({
      color: '#171b24',
      roughness: 0.7,
      metalness: 0.2,
      bumpMap: stoneBump,
      bumpScale: 0.02,
    });
    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.52, 14.8), slabMat);
    baseSlab.position.set(0, -0.26, 0);
    baseSlab.receiveShadow = true;
    scene.add(baseSlab);

    // Brushed champagne-gold perimeter slab bevel
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      roughness: 0.22,
      metalness: 0.9,
    });
    const slabTrim = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.1, 15.0), goldMat);
    slabTrim.position.set(0, -0.02, 0);
    scene.add(slabTrim);

    // Central structural elevator & private lobby core
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#252a35',
      roughness: 0.52,
      metalness: 0.24,
    });
    const coreBlock = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.38, 4.0), coreMat);
    coreBlock.position.set(0, 0.69, 0);
    coreBlock.castShadow = !isSoftwareGl;
    coreBlock.receiveShadow = true;
    scene.add(coreBlock);

    const coreCap = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.08, 4.06), goldMat);
    coreCap.position.set(0, 1.4, 0);
    scene.add(coreCap);

    // High-speed private elevator shafts
    const shaftMat = new THREE.MeshStandardMaterial({
      color: '#101319',
      roughness: 0.34,
      metalness: 0.52,
    });
    for (const sz of [-1.0, 1.0]) {
      const lift = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.44, 1.15), shaftMat);
      lift.position.set(0, 0.72, sz);
      scene.add(lift);
    }

    const teakMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: teakTex,
      roughness: 0.74,
      metalness: 0.05,
    });
    const glassRailMat = new THREE.MeshPhysicalMaterial({
      color: '#8db4cf',
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#ebe6dc',
      roughness: 0.68,
      metalness: 0.04,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: '#3e3528',
      roughness: 0.35,
      metalness: 0.75,
    });
    const furnitureFabricMat = new THREE.MeshStandardMaterial({
      color: '#dfd8cc',
      roughness: 0.85,
      metalness: 0.02,
    });
    const walnutWoodMat = new THREE.MeshStandardMaterial({
      color: '#4e3929',
      roughness: 0.65,
      metalness: 0.08,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#423e3a',
      roughness: 0.94,
      metalness: 0,
    });
    const planterFoliageMat = new THREE.MeshStandardMaterial({
      color: '#345a38',
      roughness: 0.82,
    });

    // Build all 4 interactive 3D apartment cutaway footprints
    const unitVisuals: UnitMeshGroup[] = [];
    const interactables: THREE.Object3D[] = [];

    floor.units.forEach((unit) => {
      const { x, z, w, d } = unit.quadrant;
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const floorMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: marbleTex,
        roughness: 0.48,
        metalness: 0.12,
        emissive: '#000000',
        emissiveIntensity: 0,
      });

      const rimMat = new THREE.MeshStandardMaterial({
        color: unit.status === 'Available' ? '#2e6652' : '#6c5024',
        roughness: 0.3,
        metalness: 0.68,
        emissive: '#000000',
        emissiveIntensity: 0,
      });

      // Apartment floor plate (offset +0.05 above base slab to prevent Z-fighting)
      const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), floorMat);
      plate.position.set(0, 0.05, 0);
      plate.receiveShadow = true;
      group.add(plate);

      // Perimeter glowing selection rail
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.16, d + 0.2), rimMat);
      rim.position.set(0, 0.04, 0);
      group.add(rim);

      // Cutaway architectural interior walls with bronze top-caps (1.16m cutaway height)
      const wallH = 1.16;
      const wallT = 0.15;
      const backZ = z < 0 ? -d / 2 + wallT / 2 : d / 2 - wallT / 2;
      const sideX = x < 0 ? -w / 2 + wallT / 2 : w / 2 - wallT / 2;

      const addCappedWall = (ww: number, wh: number, wd: number, wx: number, wz: number) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), wallMat);
        wall.position.set(wx, wh / 2 + 0.1, wz);
        wall.castShadow = !isSoftwareGl;
        wall.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.02, 0.04, wd + 0.02), wallCapMat);
        cap.position.set(wx, wh + 0.12, wz);
        group.add(wall, cap);
      };

      // Exterior structural back and side cutaway walls
      addCappedWall(w, wallH, wallT, 0, backZ);
      addCappedWall(wallT, wallH, d, sideX, 0);

      // Internal room partition walls (Grand Living / Master Suite / Kitchen / Bath)
      addCappedWall(wallT, wallH * 0.92, d * 0.52, x < 0 ? 0.55 : -0.55, z < 0 ? -0.68 : 0.68);
      addCappedWall(w * 0.62, wallH * 0.92, wallT, x < 0 ? -0.85 : 0.85, 0);

      // Minimalist luxury architectural furniture vignettes
      const lx = x < 0 ? -1.45 : 1.45;
      const lz = z < 0 ? 1.25 : -1.25;

      // Area rug + L-shaped sectional sofa + coffee table in Living Room
      const rug = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 1.8), rugMat);
      rug.position.set(lx, 0.11, lz);
      const sofaMain = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.38, 0.78), furnitureFabricMat);
      sofaMain.position.set(lx, 0.3, lz + (z < 0 ? 0.35 : -0.35));
      const sofaChaise = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.38, 1.35), furnitureFabricMat);
      sofaChaise.position.set(lx + (x < 0 ? -0.7 : 0.7), 0.3, lz);
      const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.58), walnutWoodMat);
      coffeeTable.position.set(lx + (x < 0 ? 0.25 : -0.25), 0.22, lz - (z < 0 ? 0.2 : -0.2));
      group.add(rug, sofaMain, sofaChaise, coffeeTable);

      // Monolithic Statuario + champagne brass kitchen island
      const kx = x < 0 ? 1.85 : -1.85;
      const kz = z < 0 ? 1.15 : -1.15;
      const islandBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.48, 0.76), walnutWoodMat);
      islandBase.position.set(kx, 0.34, kz);
      const islandTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.82), goldMat);
      islandTop.position.set(kx, 0.6, kz);
      group.add(islandBase, islandTop);

      // Master Suite King Bed + Walnut Headboard + Pillows
      const bx = x < 0 ? -1.55 : 1.55;
      const bz = z < 0 ? -1.35 : 1.35;
      const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.32, 1.62), furnitureFabricMat);
      bedBase.position.set(bx, 0.26, bz);
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.72, 0.12), walnutWoodMat);
      headboard.position.set(bx, 0.46, bz + (z < 0 ? -0.82 : 0.82));
      group.add(bedBase, headboard);

      // Cantilevered wrap-around Burmese teak sky balcony + frameless glass balustrade + planters
      const balZ = z < 0 ? -d / 2 - 0.62 : d / 2 + 0.62;
      const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.1, 1.14), teakMat);
      balconyDeck.position.set(0, 0.06, balZ);
      group.add(balconyDeck);

      const glassRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.62, 0.06), glassRailMat);
      glassRail.position.set(0, 0.42, z < 0 ? balZ - 0.54 : balZ + 0.54);
      glassRail.renderOrder = 3;
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.05, 0.08), goldMat);
      railTop.position.set(0, 0.74, z < 0 ? balZ - 0.54 : balZ + 0.54);
      group.add(glassRail, railTop);

      // Miniature architectural sky-balcony planters
      const shrubGeo = new THREE.DodecahedronGeometry(0.26, 1);
      for (const px of [-w * 0.34, w * 0.34]) {
        const plant = new THREE.Mesh(shrubGeo, planterFoliageMat);
        plant.scale.set(1.2, 0.75, 1.0);
        plant.position.set(px, 0.28, balZ);
        group.add(plant);
      }

      // Invisible hit volume for reliable hover/tap selection
      const hitVolume = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.35, 1.55, d + 1.35),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitVolume.position.set(0, 0.75, 0);
      hitVolume.userData.unitId = unit.id;
      group.add(hitVolume);
      interactables.push(hitVolume);

      scene.add(group);
      unitVisuals.push({
        unitId: unit.id,
        floorMat,
        rimMat,
        anchor: new THREE.Vector3(x, 1.62, z),
      });
    });

    const updateHighlights = () => {
      const { hoveredUnitId: hId, selectedUnitId: sId, floor: currentFloor } = stateRef.current;
      unitVisuals.forEach((uv) => {
        const unit = currentFloor.units.find((u) => u.id === uv.unitId);
        const isSelected = uv.unitId === sId;
        const isHovered = uv.unitId === hId;

        if (isSelected) {
          uv.floorMat.emissive.set('#d4af37');
          uv.floorMat.emissiveIntensity = 0.24;
          uv.rimMat.color.set('#f5d875');
          uv.rimMat.emissive.set('#d4af37');
          uv.rimMat.emissiveIntensity = 1.35;
        } else if (isHovered) {
          uv.floorMat.emissive.set('#d4af37');
          uv.floorMat.emissiveIntensity = 0.14;
          uv.rimMat.color.set('#d4af37');
          uv.rimMat.emissive.set('#d4af37');
          uv.rimMat.emissiveIntensity = 0.8;
        } else {
          uv.floorMat.emissive.set('#000000');
          uv.floorMat.emissiveIntensity = 0;
          uv.rimMat.color.set(unit?.status === 'Available' ? '#2e6652' : '#6c5024');
          uv.rimMat.emissive.set('#000000');
          uv.rimMat.emissiveIntensity = 0;
        }
      });
    };

    let lastLabelSync = 0;
    const syncUnitLabels = (force = false) => {
      const now = performance.now();
      if (!force && now - lastLabelSync < 65) return;
      lastLabelSync = now;

      const w = container.clientWidth;
      const h = container.clientHeight;
      const next: UnitLabelPos[] = [];

      stateRef.current.floor.units.forEach((unit) => {
        const vis = unitVisuals.find((v) => v.unitId === unit.id);
        if (!vis) return;
        _proj.copy(vis.anchor).project(camera);
        if (_proj.z < 1) {
          next.push({
            unit,
            x: ((_proj.x + 1) / 2) * w,
            y: ((-_proj.y + 1) / 2) * h,
          });
        }
      });
      setUnitLabels(next);
    };

    const scheduler = createRenderScheduler(renderer, isSoftwareGl, (dt) => {
      let keepAnimating = false;
      if (isEntering) {
        const alpha = 1 - Math.exp(-5.0 * Math.max(dt, 0.016));
        camera.position.lerp(_targetCamPos, alpha);
        if (camera.position.distanceTo(_targetCamPos) < 0.08) {
          camera.position.copy(_targetCamPos);
          isEntering = false;
        } else {
          keepAnimating = true;
        }
      }
      controls.update();
      renderer.render(scene, camera);
      syncUnitLabels(false);
      return keepAnimating;
    });

    controls.addEventListener('change', () => scheduler.requestRender());

    syncVisualsRef.current = () => {
      updateHighlights();
      scheduler.requestRender();
      syncUnitLabels(true);
    };

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastCast = 0;
    let downPos = { x: 0, y: 0 };

    const pickUnit = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        return String(hits[0].object.userData.unitId ?? '') || null;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastCast < 55) return;
      lastCast = now;
      const id = pickUnit(e.clientX, e.clientY);
      renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      if (id !== stateRef.current.hoveredUnitId) {
        stateRef.current.onHoverUnit(id);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const id = pickUnit(e.clientX, e.clientY);
      if (id) {
        stateRef.current.onSelectUnit(id);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduler.requestRender();
      syncUnitLabels(true);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    updateHighlights();
    scheduler.requestRender();
    syncUnitLabels(true);

    return () => {
      scheduler.dispose();
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelEntrance);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        }
      });
      envTex.dispose();
      stoneBump.dispose();
      marbleTex.dispose();
      teakTex.dispose();
      renderer.dispose();
    };
  }, [floor]);

  useEffect(() => {
    syncVisualsRef.current?.();
  }, [hoveredUnitId, selectedUnitId]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0B0E]" data-testid="floor-plate-3d">
      <div
        ref={mountRef}
        className="h-full w-full touch-none"
        aria-label={`3D Cutaway Floor Plate for ${floor.label}`}
      />

      {/* Interactive 3D-tracked unit markers (keyboard & touch accessible) */}
      {unitLabels.map(({ unit, x, y }) => {
        const active = unit.id === selectedUnitId || unit.id === hoveredUnitId;
        return (
          <button
            key={unit.id}
            type="button"
            onClick={() => onSelectUnit(unit.id)}
            onMouseEnter={() => onHoverUnit(unit.id)}
            onMouseLeave={() => onHoverUnit(null)}
            style={{ left: `${x}px`, top: `${y}px` }}
            className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-md border px-3 py-1.5 text-left transition-all duration-150 cursor-pointer whitespace-nowrap ${
              active
                ? 'border-[#D4AF37] bg-[#0A0B0E]/96 text-[#F5F5F0] shadow-xl scale-105'
                : 'border-white/15 bg-[#0A0B0E]/84 text-[#F5F5F0]/88 hover:border-[#D4AF37]/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#D4AF37]">Unit {unit.code}</span>
              <span className="text-[11px] text-[#B8B5AD] tabular-nums">
                {unit.totalAreaSqFt.toLocaleString()} sq ft
              </span>
            </div>
            <div className="text-[11px] font-medium text-[#F5F5F0]">{unit.title}</div>
          </button>
        );
      })}
    </div>
  );
};
