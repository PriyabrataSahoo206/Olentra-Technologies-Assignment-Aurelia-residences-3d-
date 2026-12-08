import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LightingMode, getFloorByLevel } from '../../data/residences';
import {
  FLOOR_HEIGHT_UNITS,
  LIGHTING_RIGS,
  PODIUM_TOP_Y,
  getFloorElevationY,
  getHeroCameraPose,
} from '../../utils/stateMachine';
import {
  createArchitecturalBumpTexture,
  createArchitecturalSkyMaterial,
  createInteriorWindowGlowTexture,
  createManagedRenderer,
  createRenderScheduler,
  createStudioEnvironment,
  detectSoftwareGl,
} from '../../utils/webglUtils';

interface BuildingCanvasProps {
  lightingMode: LightingMode;
  autoRotate: boolean;
  hoveredFloor: number | null;
  selectedFloor: number | null;
  onHoverFloor: (level: number | null) => void;
  onSelectFloor: (level: number) => void;
  onOpenFloorView: (level: number) => void;
  gltfUrl?: string;
}

interface FloorBadgeCoords {
  level: number;
  x: number;
  y: number;
  visible: boolean;
}

interface FloorMeshRefs {
  level: number;
  slabs: THREE.Mesh[];
  fascias: THREE.Mesh[];
  cores: THREE.Mesh[];
  anchor: THREE.Vector3;
}

const _projVec = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _targetSunPos = new THREE.Vector3();
const _targetSunDir = new THREE.Vector3();
const _tmpColor = new THREE.Color();

export const BuildingCanvas: React.FC<BuildingCanvasProps> = ({
  lightingMode,
  autoRotate,
  hoveredFloor,
  selectedFloor,
  onHoverFloor,
  onSelectFloor,
  onOpenFloorView,
  gltfUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [badgeCoords, setBadgeCoords] = useState<FloorBadgeCoords | null>(null);

  const propsRef = useRef({
    lightingMode,
    autoRotate,
    hoveredFloor,
    selectedFloor,
    onHoverFloor,
    onSelectFloor,
  });
  propsRef.current = {
    lightingMode,
    autoRotate,
    hoveredFloor,
    selectedFloor,
    onHoverFloor,
    onSelectFloor,
  };

  const triggerUpdateRef = useRef<(() => void) | null>(null);
  const applyCameraFocusRef = useRef<((floor: number | null) => void) | null>(null);
  const applyLightingRef = useRef<((mode: LightingMode) => void) | null>(null);
  const applyHighlightsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createManagedRenderer(container, isSoftwareGl);
    const scene = new THREE.Scene();

    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;
    scene.environmentIntensity = 0.95;

    const initialRig = LIGHTING_RIGS[propsRef.current.lightingMode];
    scene.background = new THREE.Color(initialRig.fogColor);
    scene.fog = new THREE.FogExp2(initialRig.fogColor, initialRig.fogDensity);
    renderer.toneMappingExposure = initialRig.exposure;

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.5,
      380
    );
    const initPose = getHeroCameraPose(propsRef.current.selectedFloor);
    camera.position.set(...initPose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initPose.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 13;
    controls.maxDistance = 64;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.468;
    controls.enablePan = false;
    controls.autoRotate = !isSoftwareGl && propsRef.current.autoRotate;
    controls.autoRotateSpeed = 0.48;
    controls.update();

    let isCameraTransitioning = false;
    let isLightingTransitioning = false;
    let targetLightingMode: LightingMode = propsRef.current.lightingMode;

    _targetCamPos.set(...initPose.position);
    _targetLookAt.set(...initPose.target);
    _targetSunPos.set(...initialRig.sunPosition);

    const cancelTransition = () => {
      isCameraTransitioning = false;
    };
    controls.addEventListener('start', cancelTransition);

    // ------------------------------------------------------------------
    // 1. SMOOTHLY INTERPOLATED GLSL ATMOSPHERIC SKY DOME
    // ------------------------------------------------------------------
    const skyGeo = new THREE.SphereGeometry(190, 32, 20);
    const skyMat = createArchitecturalSkyMaterial(initialRig);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // ------------------------------------------------------------------
    // 2. THREE-POINT ARCHITECTURAL + UPLIGHTING RIG
    // ------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight(
      initialRig.hemiSky,
      initialRig.hemiGround,
      initialRig.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initialRig.sunColor, initialRig.sunIntensity);
    sunLight.position.set(...initialRig.sunPosition);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 125;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 34;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(initialRig.rimColor, initialRig.rimIntensity);
    rimLight.position.set(-24, 26, -24);
    scene.add(rimLight);

    const courtLight = new THREE.PointLight('#ffd28a', 22 * initialRig.uplightIntensity, 36, 1.7);
    courtLight.position.set(0, 4.4, 9.6);
    scene.add(courtLight);

    const bridgePointLight = new THREE.PointLight('#ffe0a3', 16 * initialRig.uplightIntensity, 28, 1.8);
    bridgePointLight.position.set(0, getFloorElevationY(10) - 1.2, 1.5);
    scene.add(bridgePointLight);

    // ------------------------------------------------------------------
    // 3. PROCEDURAL TEXTURES & POOLED ARCHITECTURAL PBR MATERIALS
    // ------------------------------------------------------------------
    const stoneBump = createArchitecturalBumpTexture(renderer, 'stone');
    stoneBump.repeat.set(8, 8);
    const brushedBump = createArchitecturalBumpTexture(renderer, 'brushed');
    brushedBump.repeat.set(2, 2);
    const windowGlowTexA = createInteriorWindowGlowTexture(renderer, 1);
    const windowGlowTexB = createInteriorWindowGlowTexture(renderer, 4);

    const groundMat = new THREE.MeshStandardMaterial({
      color: '#171b23',
      roughness: 0.86,
      metalness: 0.08,
      bumpMap: stoneBump,
      bumpScale: 0.04,
    });

    const travertineMat = new THREE.MeshStandardMaterial({
      color: '#dbd3c5',
      roughness: 0.62,
      metalness: 0.04,
      bumpMap: stoneBump,
      bumpScale: 0.02,
    });

    const teakSoffitMat = new THREE.MeshStandardMaterial({
      color: '#735337',
      roughness: 0.72,
      metalness: 0.05,
    });

    const obsidianStoneMat = new THREE.MeshStandardMaterial({
      color: '#1d222c',
      roughness: 0.4,
      metalness: 0.3,
    });

    const champagneMetalMat = new THREE.MeshStandardMaterial({
      color: '#d4af37',
      roughness: 0.22,
      metalness: 0.9,
      bumpMap: brushedBump,
      bumpScale: 0.012,
    });

    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#4f4331',
      roughness: 0.34,
      metalness: 0.82,
    });

    const glassCurtainMat = new THREE.MeshPhysicalMaterial({
      color: '#1b2a3a',
      roughness: 0.07,
      metalness: 0.18,
      transmission: isSoftwareGl ? 0 : 0.46,
      transparent: true,
      opacity: isSoftwareGl ? 0.52 : 0.84,
      ior: 1.52,
      thickness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });

    const balustradeGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#8ab4d1',
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.36,
      clearcoat: 0.9,
      depthWrite: false,
    });

    const reflectingPoolMat = new THREE.MeshStandardMaterial({
      color: '#0e2538',
      roughness: 0.04,
      metalness: 0.42,
      envMapIntensity: 1.8,
    });

    const infinityPoolWaterMat = new THREE.MeshStandardMaterial({
      color: '#1b7a9c',
      emissive: '#145875',
      emissiveIntensity: 0.45 + initialRig.uplightIntensity * 0.4,
      roughness: 0.08,
      metalness: 0.22,
      envMapIntensity: 1.5,
    });

    const lobbyGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe4ad',
      emissive: '#ffbe66',
      emissiveIntensity: Math.max(0.45, initialRig.windowEmissiveIntensity * 1.15),
      roughness: 0.28,
    });

    const uplightBeamMat = new THREE.MeshBasicMaterial({
      color: '#ffcf7d',
      transparent: true,
      opacity: Math.min(0.28, 0.04 + initialRig.uplightIntensity * 0.14),
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const uplightStripMat = new THREE.MeshStandardMaterial({
      color: '#ffe5a3',
      emissive: '#ffcb6b',
      emissiveIntensity: 0.5 + initialRig.uplightIntensity * 1.1,
      roughness: 0.2,
    });

    // Pooled floor highlight materials (9 shared instances for fast GPU & SwiftShader rendering)
    const defaultSpandrelMat = new THREE.MeshStandardMaterial({
      color: '#252b37',
      roughness: 0.42,
      metalness: 0.62,
    });
    const hoveredSpandrelMat = new THREE.MeshStandardMaterial({
      color: '#c9a23b',
      roughness: 0.3,
      metalness: 0.74,
      emissive: '#d4af37',
      emissiveIntensity: 0.42,
    });
    const selectedSpandrelMat = new THREE.MeshStandardMaterial({
      color: '#e5c45d',
      roughness: 0.24,
      metalness: 0.78,
      emissive: '#d4af37',
      emissiveIntensity: 0.72,
    });

    const defaultFasciaMat = new THREE.MeshStandardMaterial({
      color: '#cca643',
      roughness: 0.24,
      metalness: 0.88,
      emissive: '#d4af37',
      emissiveIntensity: 0.1,
    });
    const hoveredFasciaMat = new THREE.MeshStandardMaterial({
      color: '#f5d870',
      roughness: 0.18,
      metalness: 0.9,
      emissive: '#d4af37',
      emissiveIntensity: 1.25,
    });
    const selectedFasciaMat = new THREE.MeshStandardMaterial({
      color: '#ffea99',
      roughness: 0.15,
      metalness: 0.92,
      emissive: '#d4af37',
      emissiveIntensity: 1.85,
    });

    const defaultCoreWarmMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: windowGlowTexA,
      emissive: initialRig.windowEmissiveColor,
      emissiveMap: windowGlowTexA,
      emissiveIntensity: initialRig.windowEmissiveIntensity,
      roughness: 0.55,
      metalness: 0.08,
    });
    const defaultCoreSoftMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: windowGlowTexB,
      emissive: initialRig.windowEmissiveColor,
      emissiveMap: windowGlowTexB,
      emissiveIntensity: initialRig.windowEmissiveIntensity * 0.74,
      roughness: 0.55,
      metalness: 0.08,
    });
    const activeCoreMat = new THREE.MeshStandardMaterial({
      color: '#fff4d4',
      map: windowGlowTexA,
      emissive: '#ffd580',
      emissiveMap: windowGlowTexA,
      emissiveIntensity: 1.45,
      roughness: 0.35,
      metalness: 0.08,
    });

    const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });

    // ------------------------------------------------------------------
    // 4. EXPANSIVE FINANCIAL DISTRICT PLAZA, WATER COURT & TREES
    // ------------------------------------------------------------------
    const siteGroup = new THREE.Group();
    scene.add(siteGroup);

    const earthDisc = new THREE.Mesh(new THREE.CylinderGeometry(155, 155, 0.6, 44), groundMat);
    earthDisc.position.y = -0.32;
    earthDisc.receiveShadow = true;
    siteGroup.add(earthDisc);

    // Architectural arrival plinth & travertine promenade
    const arrivalTerrace = new THREE.Mesh(new THREE.BoxGeometry(38, 0.3, 30), obsidianStoneMat);
    arrivalTerrace.position.set(0, 0.15, 1.5);
    arrivalTerrace.receiveShadow = true;
    siteGroup.add(arrivalTerrace);

    const travertineWalk = new THREE.Mesh(new THREE.BoxGeometry(34.6, 0.08, 26.6), travertineMat);
    travertineWalk.position.set(0, 0.34, 1.5);
    travertineWalk.receiveShadow = true;
    siteGroup.add(travertineWalk);

    // Contact shadow plane grounding the podium
    const contactShadowCanvas = document.createElement('canvas');
    contactShadowCanvas.width = 128;
    contactShadowCanvas.height = 128;
    const csCtx = contactShadowCanvas.getContext('2d');
    if (csCtx) {
      const rg = csCtx.createRadialGradient(64, 64, 12, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,0.54)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      csCtx.fillStyle = rg;
      csCtx.fillRect(0, 0, 128, 128);
    }
    const contactTex = new THREE.CanvasTexture(contactShadowCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 26),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.set(0, 0.4, 0);
    siteGroup.add(contactPlane);

    // Sculpted Reflective Water Court with warm submerged perimeter lighting
    const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.16, 9.0), obsidianStoneMat);
    poolBasin.position.set(0, 0.42, 9.4);
    siteGroup.add(poolBasin);

    const poolGoldLip = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.06, 8.4), uplightStripMat);
    poolGoldLip.position.set(0, 0.49, 9.4);
    siteGroup.add(poolGoldLip);

    const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 8.0), reflectingPoolMat);
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(0, 0.53, 9.4);
    siteGroup.add(poolWater);

    // Floating travertine stepping pavers across reflecting court
    const paverGeo = new THREE.BoxGeometry(1.45, 0.08, 1.35);
    for (let i = -2; i <= 2; i++) {
      const stone = new THREE.Mesh(paverGeo, travertineMat);
      stone.position.set(i * 2.25, 0.55, 9.4);
      siteGroup.add(stone);
    }

    // Perimeter manicured trees with stone planters via InstancedMesh
    const treePositions: [number, number, number][] = [];
    for (let x = -16.8; x <= 16.8; x += 3.36) {
      treePositions.push([x, 0.38, 14.8]);
      treePositions.push([x, 0.38, -11.6]);
    }
    for (let z = -8.6; z <= 12.2; z += 3.45) {
      treePositions.push([-17.6, 0.38, z]);
      treePositions.push([17.6, 0.38, z]);
    }
    treePositions.push([-10.2, 0.38, 9.4], [10.2, 0.38, 9.4], [-11.8, 0.38, 6.2], [11.8, 0.38, 6.2]);

    const planterGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.36, 8);
    planterGeo.translate(0, 0.18, 0);
    const planterInst = new THREE.InstancedMesh(planterGeo, obsidianStoneMat, treePositions.length);

    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 1.5, 7);
    trunkGeo.translate(0, 0.95, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3f3025', roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

    const canopyLowerGeo = new THREE.DodecahedronGeometry(0.96, 1);
    canopyLowerGeo.scale(1.12, 0.72, 1.12);
    canopyLowerGeo.translate(0, 2.05, 0);
    const canopyUpperGeo = new THREE.DodecahedronGeometry(0.68, 1);
    canopyUpperGeo.scale(1.0, 0.8, 1.0);
    canopyUpperGeo.translate(0.16, 2.55, -0.1);

    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.8,
      metalness: 0.02,
    });
    const canopyLowerInst = new THREE.InstancedMesh(canopyLowerGeo, canopyMat, treePositions.length);
    const canopyUpperInst = new THREE.InstancedMesh(canopyUpperGeo, canopyMat, treePositions.length);

    const dummy = new THREE.Object3D();
    const foliagePalette = [
      new THREE.Color('#2d4d34'),
      new THREE.Color('#395c3c'),
      new THREE.Color('#253f2c'),
      new THREE.Color('#446640'),
    ];
    treePositions.forEach(([x, y, z], idx) => {
      const s = 0.86 + ((idx * 37) % 28) / 100;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, idx * 1.15, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      planterInst.setMatrixAt(idx, dummy.matrix);
      trunkInst.setMatrixAt(idx, dummy.matrix);
      canopyLowerInst.setMatrixAt(idx, dummy.matrix);
      canopyUpperInst.setMatrixAt(idx, dummy.matrix);
      canopyLowerInst.setColorAt(idx, foliagePalette[idx % foliagePalette.length]);
      canopyUpperInst.setColorAt(idx, foliagePalette[(idx + 1) % foliagePalette.length]);
    });
    planterInst.computeBoundingSphere();
    trunkInst.computeBoundingSphere();
    canopyLowerInst.computeBoundingSphere();
    canopyUpperInst.computeBoundingSphere();
    siteGroup.add(planterInst, trunkInst, canopyLowerInst, canopyUpperInst);

    // Distant Financial District Hyderabad skyline context blocks
    const contextMat = new THREE.MeshStandardMaterial({
      color: '#171c27',
      roughness: 0.78,
      metalness: 0.16,
    });
    const contextGeo = new THREE.BoxGeometry(1, 1, 1);
    const contextCount = 38;
    const contextInst = new THREE.InstancedMesh(contextGeo, contextMat, contextCount);
    for (let i = 0; i < contextCount; i++) {
      const angle = (i / contextCount) * Math.PI * 2;
      const dist = 44 + ((i * 19) % 42);
      const w = 5 + ((i * 7) % 8);
      const d = 5 + ((i * 11) % 7);
      const h = 4.5 + ((i * 13) % 15);
      dummy.position.set(Math.cos(angle) * dist, h / 2 - 0.1, Math.sin(angle) * dist);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      contextInst.setMatrixAt(i, dummy.matrix);
    }
    contextInst.computeBoundingSphere();
    siteGroup.add(contextInst);

    // ------------------------------------------------------------------
    // 5. SCULPTED PODIUM BASE, PORTE-COCHÈRE & ARCHITECTURAL UPLIGHTING
    // ------------------------------------------------------------------
    const complexGroup = new THREE.Group();
    scene.add(complexGroup);

    const podiumCore = new THREE.Mesh(new THREE.BoxGeometry(22.6, 2.24, 10.6), obsidianStoneMat);
    podiumCore.position.set(0, 1.48, -0.4);
    podiumCore.castShadow = !isSoftwareGl;
    podiumCore.receiveShadow = true;
    complexGroup.add(podiumCore);

    const podiumLobbyGlow = new THREE.Mesh(new THREE.BoxGeometry(20.8, 1.78, 10.86), lobbyGlowMat);
    podiumLobbyGlow.position.set(0, 1.4, -0.4);
    complexGroup.add(podiumLobbyGlow);

    const podiumSlab = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.34, 11.8), travertineMat);
    podiumSlab.position.set(0, PODIUM_TOP_Y - 0.14, -0.4);
    podiumSlab.castShadow = !isSoftwareGl;
    podiumSlab.receiveShadow = true;
    complexGroup.add(podiumSlab);

    const podiumGoldEdge = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.12, 12.0), champagneMetalMat);
    podiumGoldEdge.position.set(0, PODIUM_TOP_Y - 0.03, -0.4);
    complexGroup.add(podiumGoldEdge);

    // Cantilevered Arrival Porte-Cochère Canopy
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 3.8), obsidianStoneMat);
    canopyRoof.position.set(0, 2.22, 6.2);
    const canopySoffit = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 3.4), teakSoffitMat);
    canopySoffit.position.set(0, 2.08, 6.2);
    const canopyRim = new THREE.Mesh(new THREE.BoxGeometry(8.72, 0.09, 3.92), champagneMetalMat);
    canopyRim.position.set(0, 2.26, 6.2);
    complexGroup.add(canopyRoof, canopySoffit, canopyRim);

    // Grand Champagne-Gold Arrival Colonnade & Uplight Wash Cones
    const colGeo = new THREE.BoxGeometry(0.24, 2.26, 0.24);
    const uplightConeGeo = new THREE.ConeGeometry(0.55, 1.75, 10, 1, true);
    const uplightFixtureGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.08, 8);
    for (let cx = -10.8; cx <= 10.8; cx += 2.7) {
      const colF = new THREE.Mesh(colGeo, champagneMetalMat);
      colF.position.set(cx, 1.46, 5.22);
      const colB = new THREE.Mesh(colGeo, champagneMetalMat);
      colB.position.set(cx, 1.46, -6.02);
      complexGroup.add(colF, colB);

      // Architectural uplight wash tucked cleanly beneath podium soffit
      const fixture = new THREE.Mesh(uplightFixtureGeo, uplightStripMat);
      fixture.position.set(cx, 0.42, 5.42);
      const wash = new THREE.Mesh(uplightConeGeo, uplightBeamMat);
      wash.position.set(cx, 1.32, 5.42);
      wash.rotation.x = Math.PI;
      complexGroup.add(fixture, wash);
    }

    // ------------------------------------------------------------------
    // 6. TWIN TOWERS (TOWER A: 18 FLOORS, TOWER B: 14 FLOORS)
    //    Recessed Curtain-Wall Glass, Brushed Gold Mullions, Sky-Terraces
    // ------------------------------------------------------------------
    const floorMeshMap = new Map<number, FloorMeshRefs>();
    const interactables: THREE.Object3D[] = [];

    const towerAX = -5.7;
    const towerBX = 5.7;
    const towerW = 7.4;
    const towerD = 7.2;

    // Projecting slabs & fascias with recessed glass curtain wall behind
    const stdSlabGeo = new THREE.BoxGeometry(towerW + 0.72, 0.22, towerD + 0.72);
    const stdFasciaGeo = new THREE.BoxGeometry(towerW + 0.84, 0.11, towerD + 0.84);
    const stdCoreGeo = new THREE.BoxGeometry(towerW - 0.78, FLOOR_HEIGHT_UNITS - 0.26, towerD - 0.78);
    const stdGlassGeo = new THREE.BoxGeometry(towerW - 0.14, FLOOR_HEIGHT_UNITS - 0.2, towerD - 0.14);
    const stdHitGeo = new THREE.BoxGeometry(towerW + 0.88, FLOOR_HEIGHT_UNITS, towerD + 0.88);

    // Cantilevered Sky-Terrace shared geometries
    const terraceDeckGeo = new THREE.BoxGeometry(4.4, 0.18, 1.65);
    const terraceSoffitGeo = new THREE.BoxGeometry(4.3, 0.06, 1.58);
    const terraceRailGeo = new THREE.BoxGeometry(4.36, 0.54, 0.06);
    const terraceTopRailGeo = new THREE.BoxGeometry(4.4, 0.05, 0.08);
    const terraceShrubGeo = new THREE.DodecahedronGeometry(0.38, 1);
    const skyGardenMat = new THREE.MeshStandardMaterial({ color: '#355c39', roughness: 0.82 });

    const createTowerFloor = (
      level: number,
      centerX: number,
      refs: FloorMeshRefs,
      isTowerA: boolean
    ) => {
      const yCenter = getFloorElevationY(level);
      const taper = isTowerA && level >= 16 ? 1 - (level - 15) * 0.032 : 1;

      const floorGroup = new THREE.Group();
      floorGroup.position.set(centerX, yCenter, -0.4);
      if (taper !== 1) {
        floorGroup.scale.set(taper, 1, taper);
      }

      const slab = new THREE.Mesh(stdSlabGeo, defaultSpandrelMat);
      slab.position.y = -FLOOR_HEIGHT_UNITS / 2 + 0.11;
      slab.castShadow = !isSoftwareGl;
      slab.receiveShadow = true;
      floorGroup.add(slab);

      const fascia = new THREE.Mesh(stdFasciaGeo, defaultFasciaMat);
      fascia.position.y = -FLOOR_HEIGHT_UNITS / 2 + 0.24;
      floorGroup.add(fascia);

      const useWarmCore = (level + (isTowerA ? 0 : 1)) % 2 === 0;
      const core = new THREE.Mesh(stdCoreGeo, useWarmCore ? defaultCoreWarmMat : defaultCoreSoftMat);
      core.userData.useWarmCore = useWarmCore;
      floorGroup.add(core);

      const glass = new THREE.Mesh(stdGlassGeo, glassCurtainMat);
      glass.renderOrder = 2;
      floorGroup.add(glass);

      // Sculptural cantilevered sky-terraces on curated architectural rhythm levels
      const hasFrontTerrace = level === 4 || level === 7 || level === 13 || level === 16 || level === 18;
      if (hasFrontTerrace) {
        const xOffset = (level % 2 === 0 ? 1 : -1) * (isTowerA ? -0.9 : 0.9);
        const zDir = level === 7 || level === 16 ? -1 : 1;
        const tZ = zDir * (towerD / 2 + 0.82);

        const deck = new THREE.Mesh(terraceDeckGeo, travertineMat);
        deck.position.set(xOffset, -FLOOR_HEIGHT_UNITS / 2 + 0.12, tZ);
        deck.castShadow = !isSoftwareGl;
        floorGroup.add(deck);

        const soffit = new THREE.Mesh(terraceSoffitGeo, teakSoffitMat);
        soffit.position.set(xOffset, -FLOOR_HEIGHT_UNITS / 2 + 0.01, tZ);
        floorGroup.add(soffit);

        const rail = new THREE.Mesh(terraceRailGeo, balustradeGlassMat);
        rail.position.set(xOffset, -FLOOR_HEIGHT_UNITS / 2 + 0.48, tZ + zDir * 0.78);
        rail.renderOrder = 3;
        floorGroup.add(rail);

        const cap = new THREE.Mesh(terraceTopRailGeo, champagneMetalMat);
        cap.position.set(xOffset, -FLOOR_HEIGHT_UNITS / 2 + 0.76, tZ + zDir * 0.78);
        floorGroup.add(cap);

        const bush1 = new THREE.Mesh(terraceShrubGeo, skyGardenMat);
        bush1.scale.set(1.2, 0.7, 0.9);
        bush1.position.set(xOffset - 1.5, -FLOOR_HEIGHT_UNITS / 2 + 0.42, tZ + zDir * 0.25);
        const bush2 = new THREE.Mesh(terraceShrubGeo, skyGardenMat);
        bush2.scale.set(1.0, 0.65, 0.85);
        bush2.position.set(xOffset + 1.5, -FLOOR_HEIGHT_UNITS / 2 + 0.4, tZ + zDir * 0.25);
        floorGroup.add(bush1, bush2);
      }

      const hitMesh = new THREE.Mesh(stdHitGeo, hitBoxMat);
      hitMesh.userData.floorLevel = level;
      hitMesh.userData.tower = isTowerA ? 'A' : 'B';
      floorGroup.add(hitMesh);
      interactables.push(hitMesh);

      refs.slabs.push(slab);
      refs.fascias.push(fascia);
      refs.cores.push(core);

      complexGroup.add(floorGroup);
    };

    for (let level = 1; level <= 18; level++) {
      const yCenter = getFloorElevationY(level);
      const anchorX = level <= 14 ? 0 : towerAX;
      const refs: FloorMeshRefs = {
        level,
        slabs: [],
        fascias: [],
        cores: [],
        anchor: new THREE.Vector3(anchorX, yCenter + 0.25, 4.1),
      };
      floorMeshMap.set(level, refs);

      createTowerFloor(level, towerAX, refs, true);
      if (level <= 14) {
        createTowerFloor(level, towerBX, refs, false);
      }
    }

    // Instanced Vertical Brushed Champagne-Gold Curtain-Wall Mullions + Corner Exo-Blades
    const mullionTransforms: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
    const addTowerArchitecturalStructure = (centerX: number, floorsCount: number) => {
      const totalH = floorsCount * FLOOR_HEIGHT_UNITS;
      const midY = PODIUM_TOP_Y + totalH / 2;
      const halfW = towerW / 2 + 0.14;
      const halfD = towerD / 2 + 0.14;

      // 4 Sculptural Corner Exo-Columns
      const corners: [number, number][] = [
        [-halfW, -halfD],
        [halfW, -halfD],
        [-halfW, halfD],
        [halfW, halfD],
      ];
      corners.forEach(([ox, oz]) => {
        mullionTransforms.push({
          x: centerX + ox,
          y: midY + 0.45,
          z: -0.4 + oz,
          sx: 0.34,
          sy: totalH + 1.25,
          sz: 0.34,
        });
      });

      // Vertical Brushed Champagne-Gold Curtain-Wall Mullions on all 4 facades
      for (const mx of [-2.55, -1.28, 0, 1.28, 2.55]) {
        mullionTransforms.push(
          { x: centerX + mx, y: midY, z: -0.4 + halfD - 0.08, sx: 0.09, sy: totalH, sz: 0.18 },
          { x: centerX + mx, y: midY, z: -0.4 - halfD + 0.08, sx: 0.09, sy: totalH, sz: 0.18 }
        );
      }
      for (const mz of [-2.4, -1.2, 0, 1.2, 2.4]) {
        mullionTransforms.push(
          { x: centerX + halfW - 0.08, y: midY, z: -0.4 + mz, sx: 0.18, sy: totalH, sz: 0.09 },
          { x: centerX - halfW + 0.08, y: midY, z: -0.4 + mz, sx: 0.18, sy: totalH, sz: 0.09 }
        );
      }

      // Sculptural Architectural Crown & Rooftop Penthouse Lantern
      const topY = PODIUM_TOP_Y + totalH;
      const crownScale = floorsCount === 18 ? 0.92 : 1.0;
      const crownFrame = new THREE.Mesh(
        new THREE.BoxGeometry((towerW + 0.45) * crownScale, 0.62, (towerD + 0.45) * crownScale),
        obsidianStoneMat
      );
      crownFrame.position.set(centerX, topY + 0.32, -0.4);
      complexGroup.add(crownFrame);

      const crownGold = new THREE.Mesh(
        new THREE.BoxGeometry((towerW + 0.65) * crownScale, 0.18, (towerD + 0.65) * crownScale),
        champagneMetalMat
      );
      crownGold.position.set(centerX, topY + 0.72, -0.4);
      complexGroup.add(crownGold);

      const crownLightRing = new THREE.Mesh(
        new THREE.BoxGeometry((towerW + 0.3) * crownScale, 0.08, (towerD + 0.3) * crownScale),
        uplightStripMat
      );
      crownLightRing.position.set(centerX, topY + 0.61, -0.4);
      complexGroup.add(crownLightRing);

      const roofPavilion = new THREE.Mesh(
        new THREE.BoxGeometry(towerW * 0.56 * crownScale, 1.05, towerD * 0.56 * crownScale),
        lobbyGlowMat
      );
      roofPavilion.position.set(centerX, topY + 1.18, -0.4);
      complexGroup.add(roofPavilion);

      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(towerW * 0.64 * crownScale, 0.16, towerD * 0.64 * crownScale),
        darkBronzeMat
      );
      roofCap.position.set(centerX, topY + 1.76, -0.4);
      complexGroup.add(roofCap);
    };

    addTowerArchitecturalStructure(towerAX, 18);
    addTowerArchitecturalStructure(towerBX, 14);

    const mullionGeo = new THREE.BoxGeometry(1, 1, 1);
    const mullionInst = new THREE.InstancedMesh(mullionGeo, champagneMetalMat, mullionTransforms.length);
    mullionTransforms.forEach((t, idx) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(t.sx, t.sy, t.sz);
      dummy.updateMatrix();
      mullionInst.setMatrixAt(idx, dummy.matrix);
    });
    mullionInst.computeBoundingSphere();
    complexGroup.add(mullionInst);

    // ------------------------------------------------------------------
    // 7. ELEVATED INFINITY SKY-BRIDGE ON LEVEL 10
    // ------------------------------------------------------------------
    const bridgeY = getFloorElevationY(10);
    const bridgeSpan = towerBX - towerAX - towerW + 0.55;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(0, bridgeY, -0.4);

    // Sculpted structural gold soffit & warm underside architectural uplighting
    const bridgeBottom = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 1.0, 0.36, 4.8), champagneMetalMat);
    bridgeBottom.position.y = -FLOOR_HEIGHT_UNITS * 0.55;
    bridgeGroup.add(bridgeBottom);

    const bridgeSoffitLight = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 0.4, 0.08, 4.2), uplightStripMat);
    bridgeSoffitLight.position.y = -FLOOR_HEIGHT_UNITS * 0.72;
    bridgeGroup.add(bridgeSoffitLight);

    // Glass-enclosed Level 10 Sky Lounge
    const bridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 0.1, FLOOR_HEIGHT_UNITS * 1.05, 3.8), lobbyGlowMat);
    bridgeGlow.position.y = 0.08;
    bridgeGroup.add(bridgeGlow);

    const bridgeGlass = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeSpan + 0.35, FLOOR_HEIGHT_UNITS * 1.2, 4.45),
      glassCurtainMat
    );
    bridgeGlass.position.y = 0.08;
    bridgeGlass.renderOrder = 2;
    bridgeGroup.add(bridgeGlass);

    // Bridge facade gold truss ribs
    const bridgeRibGeo = new THREE.BoxGeometry(0.12, FLOOR_HEIGHT_UNITS * 1.25, 4.65);
    for (const rx of [-1.4, 0, 1.4]) {
      const rib = new THREE.Mesh(bridgeRibGeo, champagneMetalMat);
      rib.position.set(rx, 0.08, 0);
      bridgeGroup.add(rib);
    }

    // Rooftop Infinity Sky-Pool Deck on top of Level 10 Bridge
    const bridgeDeckY = FLOOR_HEIGHT_UNITS * 0.74;
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 1.1, 0.28, 5.0), travertineMat);
    bridgeDeck.position.y = bridgeDeckY;
    bridgeGroup.add(bridgeDeck);

    // Infinity Lap Pool Basin & Luminous Water Surface
    const skyPoolWater = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 0.2, 0.14, 2.35), infinityPoolWaterMat);
    skyPoolWater.position.set(0, bridgeDeckY + 0.16, 0.65);
    bridgeGroup.add(skyPoolWater);

    const skyPoolGlassEdge = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeSpan + 0.6, 0.56, 0.08),
      balustradeGlassMat
    );
    skyPoolGlassEdge.position.set(0, bridgeDeckY + 0.42, 2.45);
    skyPoolGlassEdge.renderOrder = 3;
    bridgeGroup.add(skyPoolGlassEdge);

    // Sky-bridge rooftop garden trees & lounge planters
    const bridgeTreeGeo = new THREE.DodecahedronGeometry(0.48, 1);
    for (const gx of [-1.45, 0, 1.45]) {
      const shrub = new THREE.Mesh(bridgeTreeGeo, skyGardenMat);
      shrub.scale.set(1.15, 0.72, 1.0);
      shrub.position.set(gx, bridgeDeckY + 0.42, -1.55);
      bridgeGroup.add(shrub);
    }
    complexGroup.add(bridgeGroup);

    // Optional external GLTF support
    if (gltfUrl) {
      const loader = new GLTFLoader();
      loader.load(
        gltfUrl,
        (gltf) => {
          scene.add(gltf.scene);
          scheduler.requestRender();
        },
        undefined,
        () => {
          // Procedural twin-tower complex remains active
        }
      );
    }

    // ------------------------------------------------------------------
    // 8. FLOOR HIGHLIGHTS & SMOOTH LIGHTING INTERPOLATION
    // ------------------------------------------------------------------
    const updateFloorHighlights = () => {
      const { hoveredFloor: hFloor, selectedFloor: sFloor, lightingMode: lMode } = propsRef.current;
      defaultFasciaMat.emissiveIntensity = lMode === 'night' ? 0.28 : 0.1;

      floorMeshMap.forEach((refs, level) => {
        const isSelected = level === sFloor;
        const isHovered = level === hFloor;

        const targetSlabMat = isSelected
          ? selectedSpandrelMat
          : isHovered
            ? hoveredSpandrelMat
            : defaultSpandrelMat;
        const targetFasciaMat = isSelected
          ? selectedFasciaMat
          : isHovered
            ? hoveredFasciaMat
            : defaultFasciaMat;

        refs.slabs.forEach((m) => {
          m.material = targetSlabMat;
        });
        refs.fascias.forEach((m) => {
          m.material = targetFasciaMat;
        });
        refs.cores.forEach((m) => {
          if (isSelected || isHovered) {
            m.material = activeCoreMat;
          } else {
            m.material = m.userData.useWarmCore ? defaultCoreWarmMat : defaultCoreSoftMat;
          }
        });
      });
    };

    const stepLightingInterpolation = (alpha: number): boolean => {
      const rig = LIGHTING_RIGS[targetLightingMode];
      const lerpFactor = Math.min(1, alpha);

      _tmpColor.set(rig.sunColor);
      sunLight.color.lerp(_tmpColor, lerpFactor);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, rig.sunIntensity, lerpFactor);
      _targetSunPos.set(...rig.sunPosition);
      sunLight.position.lerp(_targetSunPos, lerpFactor);

      _tmpColor.set(rig.hemiSky);
      hemiLight.color.lerp(_tmpColor, lerpFactor);
      _tmpColor.set(rig.hemiGround);
      hemiLight.groundColor.lerp(_tmpColor, lerpFactor);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, rig.hemiIntensity, lerpFactor);

      _tmpColor.set(rig.rimColor);
      rimLight.color.lerp(_tmpColor, lerpFactor);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, rig.rimIntensity, lerpFactor);

      courtLight.intensity = THREE.MathUtils.lerp(
        courtLight.intensity,
        22 * rig.uplightIntensity,
        lerpFactor
      );
      bridgePointLight.intensity = THREE.MathUtils.lerp(
        bridgePointLight.intensity,
        16 * rig.uplightIntensity,
        lerpFactor
      );
      uplightBeamMat.opacity = THREE.MathUtils.lerp(
        uplightBeamMat.opacity,
        Math.min(0.28, 0.04 + rig.uplightIntensity * 0.14),
        lerpFactor
      );
      uplightStripMat.emissiveIntensity = THREE.MathUtils.lerp(
        uplightStripMat.emissiveIntensity,
        0.5 + rig.uplightIntensity * 1.1,
        lerpFactor
      );
      infinityPoolWaterMat.emissiveIntensity = THREE.MathUtils.lerp(
        infinityPoolWaterMat.emissiveIntensity,
        0.45 + rig.uplightIntensity * 0.4,
        lerpFactor
      );

      _tmpColor.set(rig.windowEmissiveColor);
      lobbyGlowMat.emissive.lerp(_tmpColor, lerpFactor);
      lobbyGlowMat.emissiveIntensity = THREE.MathUtils.lerp(
        lobbyGlowMat.emissiveIntensity,
        Math.max(0.35, rig.windowEmissiveIntensity * 1.15),
        lerpFactor
      );

      defaultCoreWarmMat.emissive.lerp(_tmpColor, lerpFactor);
      defaultCoreWarmMat.emissiveIntensity = THREE.MathUtils.lerp(
        defaultCoreWarmMat.emissiveIntensity,
        rig.windowEmissiveIntensity,
        lerpFactor
      );
      defaultCoreSoftMat.emissive.lerp(_tmpColor, lerpFactor);
      defaultCoreSoftMat.emissiveIntensity = THREE.MathUtils.lerp(
        defaultCoreSoftMat.emissiveIntensity,
        rig.windowEmissiveIntensity * 0.74,
        lerpFactor
      );

      // Fog & exposure interpolation
      _tmpColor.set(rig.fogColor);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_tmpColor, lerpFactor);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_tmpColor, lerpFactor);
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, rig.fogDensity, lerpFactor);
      }
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        rig.exposure,
        lerpFactor
      );

      // Smooth sky shader uniform interpolation
      skyMat.uniforms.uTopColor.value.lerp(_tmpColor.set(rig.skyTop), lerpFactor);
      skyMat.uniforms.uMidColor.value.lerp(_tmpColor.set(rig.skyMid), lerpFactor);
      skyMat.uniforms.uHorizonColor.value.lerp(_tmpColor.set(rig.skyHorizon), lerpFactor);
      skyMat.uniforms.uSunColor.value.lerp(_tmpColor.set(rig.sunColor), lerpFactor);
      _targetSunDir.copy(sunLight.position).normalize();
      skyMat.uniforms.uSunDir.value.lerp(_targetSunDir, lerpFactor).normalize();
      skyMat.uniforms.uSunGlow.value = THREE.MathUtils.lerp(
        skyMat.uniforms.uSunGlow.value,
        rig.skySunGlow,
        lerpFactor
      );
      skyMat.uniforms.uStarIntensity.value = THREE.MathUtils.lerp(
        skyMat.uniforms.uStarIntensity.value,
        rig.starIntensity,
        lerpFactor
      );

      if (lerpFactor >= 0.999) return false;
      const settled =
        Math.abs(sunLight.intensity - rig.sunIntensity) < 0.015 &&
        Math.abs(defaultCoreWarmMat.emissiveIntensity - rig.windowEmissiveIntensity) < 0.015 &&
        sunLight.position.distanceTo(_targetSunPos) < 0.15;
      if (settled) {
        stepLightingInterpolation(1);
        return false;
      }
      return true;
    };

    const applyLightingMode = (mode: LightingMode) => {
      targetLightingMode = mode;
      if (isSoftwareGl) {
        stepLightingInterpolation(1);
        isLightingTransitioning = false;
      } else {
        isLightingTransitioning = true;
      }
      updateFloorHighlights();
    };

    const applyCameraFocus = (floor: number | null) => {
      const pose = getHeroCameraPose(floor);
      _targetCamPos.set(...pose.position);
      _targetLookAt.set(...pose.target);
      if (isSoftwareGl) {
        camera.position.copy(_targetCamPos);
        controls.target.copy(_targetLookAt);
        controls.update();
        isCameraTransitioning = false;
      } else {
        isCameraTransitioning = true;
      }
    };

    let lastBadgeUpdate = 0;
    const syncFloorBadge = (force = false) => {
      const activeLevel = propsRef.current.hoveredFloor ?? propsRef.current.selectedFloor;
      if (activeLevel === null) {
        setBadgeCoords((prev) => (prev === null ? prev : null));
        return;
      }
      const now = performance.now();
      if (!force && now - lastBadgeUpdate < 60) return;
      lastBadgeUpdate = now;

      const refs = floorMeshMap.get(activeLevel);
      if (!refs) return;
      _projVec.copy(refs.anchor).project(camera);

      const width = container.clientWidth;
      const height = container.clientHeight;
      const x = ((_projVec.x + 1) / 2) * width;
      const y = ((-_projVec.y + 1) / 2) * height;
      const visible = _projVec.z < 1 && x > 40 && x < width - 40 && y > 72 && y < height - 80;

      setBadgeCoords({ level: activeLevel, x, y, visible });
    };

    const scheduler = createRenderScheduler(renderer, isSoftwareGl, (dt) => {
      let keepAnimating = false;

      if (isCameraTransitioning) {
        const alpha = 1 - Math.exp(-5.5 * Math.max(dt, 0.016));
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetLookAt, alpha);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.08 &&
          controls.target.distanceTo(_targetLookAt) < 0.06
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          isCameraTransitioning = false;
        } else {
          keepAnimating = true;
        }
      }

      if (isLightingTransitioning) {
        const lightAlpha = 1 - Math.exp(-4.2 * Math.max(dt, 0.016));
        isLightingTransitioning = stepLightingInterpolation(lightAlpha);
        if (isLightingTransitioning) {
          keepAnimating = true;
        }
      }

      controls.autoRotate =
        !isSoftwareGl &&
        propsRef.current.autoRotate &&
        propsRef.current.selectedFloor === null &&
        !isCameraTransitioning;

      if (controls.autoRotate) {
        keepAnimating = true;
      }

      controls.update();
      renderer.render(scene, camera);
      syncFloorBadge(false);

      return keepAnimating;
    });

    controls.addEventListener('change', () => {
      scheduler.requestRender();
    });

    triggerUpdateRef.current = () => {
      scheduler.requestRender();
      syncFloorBadge(true);
    };
    applyCameraFocusRef.current = (floor) => {
      applyCameraFocus(floor);
      scheduler.requestRender();
      syncFloorBadge(true);
    };
    applyLightingRef.current = (mode) => {
      applyLightingMode(mode);
      scheduler.requestRender();
    };
    applyHighlightsRef.current = () => {
      updateFloorHighlights();
      syncFloorBadge(true);
      scheduler.requestRender();
    };

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastRaycast = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const getIntersectedFloor = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        return Number(hits[0].object.userData.floorLevel) || null;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycast < 55) return;
      lastRaycast = now;
      const level = getIntersectedFloor(e.clientX, e.clientY);
      renderer.domElement.style.cursor = level !== null ? 'pointer' : 'grab';
      if (level !== propsRef.current.hoveredFloor) {
        propsRef.current.onHoverFloor(level);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;
      const level = getIntersectedFloor(e.clientX, e.clientY);
      if (level !== null) {
        propsRef.current.onSelectFloor(level);
      }
    };

    const handlePointerLeave = () => {
      if (propsRef.current.hoveredFloor !== null) {
        propsRef.current.onHoverFloor(null);
      }
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      scheduler.requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      scheduler.requestRender();
      syncFloorBadge(true);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    updateFloorHighlights();
    scheduler.requestRender();

    return () => {
      scheduler.dispose();
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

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
      [
        defaultSpandrelMat,
        hoveredSpandrelMat,
        selectedSpandrelMat,
        defaultFasciaMat,
        hoveredFasciaMat,
        selectedFasciaMat,
        defaultCoreWarmMat,
        defaultCoreSoftMat,
        activeCoreMat,
        hitBoxMat,
      ].forEach((m) => {
        if (!disposedMats.has(m)) m.dispose();
      });
      envTexture.dispose();
      stoneBump.dispose();
      brushedBump.dispose();
      windowGlowTexA.dispose();
      windowGlowTexB.dispose();
      contactTex.dispose();
      renderer.dispose();
    };
  }, [gltfUrl]);

  useEffect(() => {
    applyLightingRef.current?.(lightingMode);
  }, [lightingMode]);

  useEffect(() => {
    applyCameraFocusRef.current?.(selectedFloor);
    applyHighlightsRef.current?.();
  }, [selectedFloor]);

  useEffect(() => {
    applyHighlightsRef.current?.();
  }, [hoveredFloor]);

  useEffect(() => {
    triggerUpdateRef.current?.();
  }, [autoRotate]);

  const activeFloorInfo =
    badgeCoords && badgeCoords.visible ? getFloorByLevel(badgeCoords.level) : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0B0E]" data-testid="hero-3d-viewport">
      <div
        ref={mountRef}
        className="h-full w-full touch-none"
        aria-label="Interactive 3D Twin-Tower Architectural Model"
      />

      {/* Floating 3D Architectural Callout on Hover or Selection */}
      {badgeCoords && badgeCoords.visible && activeFloorInfo && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full transition-opacity duration-150"
          style={{ left: `${badgeCoords.x}px`, top: `${badgeCoords.y - 14}px` }}
        >
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-[#D4AF37]/60 bg-[#0A0B0E]/94 px-3.5 py-2 shadow-2xl">
            <div className="flex flex-col">
              <span className="font-mono text-[11px] font-medium tracking-wider text-[#D4AF37] tabular-nums whitespace-nowrap">
                {activeFloorInfo.label} • {activeFloorInfo.tier} • {activeFloorInfo.unitsCount} Units
              </span>
              <span className="text-[11px] text-[#F5F5F0]/80 tabular-nums whitespace-nowrap">
                {activeFloorInfo.availableCount} Available · Elevation {activeFloorInfo.elevationFt} ft
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenFloorView(activeFloorInfo.level)}
              className="ml-1 rounded-md bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#0A0B0E] transition-colors hover:bg-[#E5C96B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Floor Plan
            </button>
          </div>
          <div className="mx-auto h-3 w-[1px] bg-[#D4AF37]/75" />
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0A0B0E]/95 p-6 text-center">
          <div className="max-w-md space-y-3 border border-[#D4AF37]/30 bg-[#12141A] p-6">
            <h2 className="font-serif text-2xl text-[#F5F5F0]">3D Viewport Paused</h2>
            <p className="text-sm text-[#B8B5AD]">
              Graphics context was interrupted. Select any floor from the level drawer to continue inspecting floor plans.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
