import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CarSkinDefinition, ChassisSpec } from '../types/game';
import { getCachedSkinTexture } from './skinTextures';

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  taillightMaterial: THREE.MeshStandardMaterial;
  headlightBeamMaterial: THREE.MeshBasicMaterial;
  taillightRibbonMaterial: THREE.MeshBasicMaterial;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  dispose: () => void;
}

function createBodyProfileGeometry(spec: ChassisSpec): THREE.ExtrudeGeometry {
  // Side-view silhouette extruded along X (width), then centered
  const shape = new THREE.Shape();
  const isHyper = spec.bodyStyle === 'hypercar' || spec.bodyStyle === 'lemans' || spec.bodyStyle === 'quantum';
  const isRoadster = spec.bodyStyle === 'roadster';
  const noseHeight = isHyper ? 0.34 : 0.42;
  const hoodHeight = isHyper ? 0.52 : 0.62;
  const roofPeak = isRoadster ? 0.68 : isHyper ? 0.88 : 0.96;
  const rearDeck = isHyper ? 0.64 : 0.72;

  // Profile in Z-Y plane (drawn as x=z, y=y, then rotated Y by +90deg)
  // Front is -Z (right in 2D shape -> negative Z after rotation)
  shape.moveTo(-2.05, 0.22);
  shape.lineTo(-2.12, noseHeight);
  shape.lineTo(-1.35, hoodHeight);
  shape.lineTo(-0.72, hoodHeight + 0.05);

  if (isRoadster) {
    shape.lineTo(-0.35, roofPeak);
    shape.lineTo(0.45, hoodHeight + 0.06);
  } else {
    shape.lineTo(-0.32, roofPeak);
    shape.lineTo(0.68, roofPeak - 0.04);
  }

  shape.lineTo(1.55, rearDeck);
  shape.lineTo(2.06, rearDeck - 0.08);
  shape.lineTo(2.08, 0.24);
  shape.lineTo(1.75, 0.2);
  shape.lineTo(-1.75, 0.2);
  shape.closePath();

  const width = 1.62 * spec.widthScale;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 4,
  });

  // Center extrusion along Z, then rotate so length runs along Z (front = -Z) and width along X
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.scale(1, spec.heightScale, spec.lengthScale);
  geo.computeVertexNormals();

  // Project clean [0..1] planar UVs across car width (u) and length (v) so cached procedural
  // racing stripes, two-tone fades, carbon weave, and neon edges align symmetrically on all 10 chassis.
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const halfW = 0.86 * spec.widthScale;
  const halfL = 2.15 * spec.lengthScale;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const u = THREE.MathUtils.clamp((x / halfW) * 0.5 + 0.5, 0, 1);
    const v = THREE.MathUtils.clamp((z / halfL) * 0.5 + 0.5, 0, 1);
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;

  return geo;
}

function createCanopyGeometry(spec: ChassisSpec): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const isHyper = spec.bodyStyle === 'hypercar' || spec.bodyStyle === 'lemans' || spec.bodyStyle === 'quantum';
  const isRoadster = spec.bodyStyle === 'roadster';

  if (isRoadster) {
    // Sleek angled windshield for open roadster
    shape.moveTo(-0.75, 0.64);
    shape.lineTo(-0.32, 0.92);
    shape.lineTo(-0.2, 0.9);
    shape.lineTo(-0.55, 0.64);
    shape.closePath();
  } else {
    const peak = isHyper ? 0.92 : 1.01;
    shape.moveTo(-0.82, 0.64);
    shape.lineTo(-0.3, peak);
    shape.lineTo(0.65, peak - 0.03);
    shape.lineTo(1.32, 0.7);
    shape.lineTo(1.15, 0.62);
    shape.lineTo(-0.7, 0.6);
    shape.closePath();
  }

  const width = 1.32 * spec.widthScale;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });

  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.scale(1, spec.heightScale, spec.lengthScale);
  geo.computeVertexNormals();
  return geo;
}

export function applyVehicleSkin(
  rig: VehicleRig,
  spec: ChassisSpec,
  skin: CarSkinDefinition,
  maxAnisotropy: number
): void {
  const tex = getCachedSkinTexture(skin, maxAnisotropy);
  if (rig.paintMaterial.map !== tex) {
    rig.paintMaterial.map = tex;
    rig.paintMaterial.needsUpdate = true;
  }

  // Solid skins tint the shared 1x1 white canvas map; patterned skins display texture albedo directly.
  if (skin.pattern === 'solid') {
    rig.paintMaterial.color.set(skin.primaryHex);
  } else {
    rig.paintMaterial.color.setHex(0xffffff);
  }

  rig.paintMaterial.roughness = skin.roughness;
  rig.paintMaterial.metalness = skin.metalness;
  rig.paintMaterial.clearcoat = skin.clearcoat;
  rig.paintMaterial.clearcoatRoughness = skin.roughness < 0.3 ? 0.08 : 0.35;
  rig.paintMaterial.emissive.set(skin.emissiveHex);
  rig.paintMaterial.emissiveIntensity = skin.emissiveIntensity;

  rig.accentMaterial.color.set(skin.accentHex);
  const glowActive = spec.hasGlowTrim || skin.emissiveIntensity > 0.25;
  rig.accentMaterial.emissive.set(glowActive ? skin.accentHex : '#000000');
  rig.accentMaterial.emissiveIntensity = glowActive ? 1.15 : 0;
}

export function buildVehicleModel(
  spec: ChassisSpec,
  skin: CarSkinDefinition,
  shadowTexture: THREE.Texture,
  headlightBeamTexture: THREE.Texture,
  taillightRibbonTexture: THREE.Texture,
  maxAnisotropy = 4
): VehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials with explicit roughness/metalness contrast (never recreated on skin switch)
  const initialTex = getCachedSkinTexture(skin, maxAnisotropy);
  const paintMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: skin.pattern === 'solid' ? new THREE.Color(skin.primaryHex) : new THREE.Color(0xffffff),
      map: initialTex,
      metalness: skin.metalness,
      roughness: skin.roughness,
      clearcoat: skin.clearcoat,
      clearcoatRoughness: skin.roughness < 0.3 ? 0.08 : 0.35,
      emissive: new THREE.Color(skin.emissiveHex),
      emissiveIntensity: skin.emissiveIntensity,
    })
  );

  const glassMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );

  const trimMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x181e28,
      metalness: 0.15,
      roughness: 0.82,
    })
  );

  const metalMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      metalness: 0.9,
      roughness: 0.22,
    })
  );

  const glowActive = spec.hasGlowTrim || skin.emissiveIntensity > 0.25;
  const accentMaterial = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin.accentHex),
      emissive: new THREE.Color(glowActive ? skin.accentHex : '#000000'),
      emissiveIntensity: glowActive ? 1.15 : 0,
      metalness: 0.3,
      roughness: 0.35,
    })
  );

  const headlightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d6,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    })
  );

  const taillightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xff2a3a,
      emissive: 0xff1e2d,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    })
  );

  const headlightBeamMaterial = track(
    new THREE.MeshBasicMaterial({
      map: headlightBeamTexture,
      color: 0xfff6dc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const taillightRibbonMaterial = track(
    new THREE.MeshBasicMaterial({
      map: taillightRibbonTexture,
      color: 0xff2b44,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const tireMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0x14171f,
      metalness: 0.04,
      roughness: 0.88,
    })
  );

  // 1. Primary sculpted body shell
  const bodyGeo = track(createBodyProfileGeometry(spec));
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyGroup.add(bodyMesh);

  // 2. Greenhouse / canopy
  const canopyGeo = track(createCanopyGeometry(spec));
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMaterial);
  canopyMesh.castShadow = true;
  bodyGroup.add(canopyMesh);

  // Roadster twin roll hoops (merged into single geometry)
  if (spec.bodyStyle === 'roadster') {
    const hoopBase = new THREE.TorusGeometry(0.16, 0.035, 8, 12, Math.PI);
    const hLeft = hoopBase.clone();
    hLeft.translate(-0.36, 0.72 * spec.heightScale, 0.42 * spec.lengthScale);
    const hRight = hoopBase.clone();
    hRight.translate(0.36, 0.72 * spec.heightScale, 0.42 * spec.lengthScale);
    const mergedHoops = track(mergeGeometries([hLeft, hRight]));
    hoopBase.dispose();
    hLeft.dispose();
    hRight.dispose();
    bodyGroup.add(new THREE.Mesh(mergedHoops, metalMaterial));
  }

  // 3. Lower chassis skirt & rear diffuser
  const L = spec.lengthScale;
  const W = spec.widthScale;
  const H = spec.heightScale;

  const skirtGeo = track(new THREE.BoxGeometry(1.76 * W, 0.16, 4.18 * L));
  const skirtMesh = new THREE.Mesh(skirtGeo, trimMaterial);
  skirtMesh.position.set(0, 0.22, 0);
  skirtMesh.castShadow = true;
  bodyGroup.add(skirtMesh);

  // Front splitter
  if (spec.hasSplitter) {
    const splitterGeo = track(new THREE.BoxGeometry(1.94 * W, 0.06, 0.55));
    const splitter = new THREE.Mesh(splitterGeo, trimMaterial);
    splitter.position.set(0, 0.18, -2.06 * L);
    bodyGroup.add(splitter);

    const lipStripeGeo = track(new THREE.BoxGeometry(1.88 * W, 0.025, 0.06));
    const lipStripe = new THREE.Mesh(lipStripeGeo, accentMaterial);
    lipStripe.position.set(0, 0.19, -2.32 * L);
    bodyGroup.add(lipStripe);
  }

  // Hood vents / intake
  if (spec.hasVents) {
    const ventGeo = track(new THREE.BoxGeometry(0.75 * W, 0.05, 0.45));
    const vent = new THREE.Mesh(ventGeo, trimMaterial);
    vent.position.set(0, 0.61 * H, -1.2 * L);
    bodyGroup.add(vent);
  }

  // 4. Spoiler variants
  if (spec.spoilerType === 'lip') {
    const lipGeo = track(new THREE.BoxGeometry(1.66 * W, 0.07, 0.22));
    const lip = new THREE.Mesh(lipGeo, trimMaterial);
    lip.position.set(0, 0.74 * H, 1.98 * L);
    lip.rotation.x = -0.18;
    bodyGroup.add(lip);
  } else if (spec.spoilerType === 'gt' || spec.spoilerType === 'twin' || spec.spoilerType === 'blade') {
    const wingW = spec.spoilerType === 'blade' ? 2.02 * W : 1.92 * W;
    const wingGeo = track(new THREE.BoxGeometry(wingW, 0.06, 0.34));
    const wing = new THREE.Mesh(wingGeo, trimMaterial);
    wing.position.set(0, 1.02 * H, 1.96 * L);
    wing.rotation.x = -0.12;
    wing.castShadow = true;
    bodyGroup.add(wing);

    if (spec.spoilerType === 'twin') {
      const upperWing = new THREE.Mesh(wingGeo, paintMaterial);
      upperWing.position.set(0, 1.15 * H, 2.04 * L);
      upperWing.rotation.x = -0.16;
      bodyGroup.add(upperWing);
    }

    const pylonBase = new THREE.BoxGeometry(0.06, 0.34 * H, 0.2);
    const pLeft = pylonBase.clone();
    pLeft.translate(-0.55 * W, 0.85 * H, 1.92 * L);
    const pRight = pylonBase.clone();
    pRight.translate(0.55 * W, 0.85 * H, 1.92 * L);
    const mergedPylons = track(mergeGeometries([pLeft, pRight]));
    pylonBase.dispose();
    pLeft.dispose();
    pRight.dispose();
    bodyGroup.add(new THREE.Mesh(mergedPylons, trimMaterial));
  } else if (spec.spoilerType === 'fin') {
    // Le Mans dorsal fin + wide prototype wing
    const finGeo = track(new THREE.BoxGeometry(0.05, 0.42 * H, 1.35 * L));
    const fin = new THREE.Mesh(finGeo, paintMaterial);
    fin.position.set(0, 0.94 * H, 1.25 * L);
    bodyGroup.add(fin);

    const wingGeo = track(new THREE.BoxGeometry(2.04 * W, 0.06, 0.38));
    const wing = new THREE.Mesh(wingGeo, trimMaterial);
    wing.position.set(0, 1.06 * H, 2.02 * L);
    wing.rotation.x = -0.1;
    bodyGroup.add(wing);
  }

  // 5. Headlights, Headlight Beams, Taillights & Taillight Ribbons (merged for minimal draw calls)
  const headBase = new THREE.BoxGeometry(0.34 * W, 0.09, 0.12);
  const hlL = headBase.clone();
  hlL.translate(-0.58 * W, 0.44 * H, -2.06 * L);
  const hlR = headBase.clone();
  hlR.translate(0.58 * W, 0.44 * H, -2.06 * L);
  const mergedHeadlights = track(mergeGeometries([hlL, hlR]));
  headBase.dispose();
  hlL.dispose();
  hlR.dispose();
  bodyGroup.add(new THREE.Mesh(mergedHeadlights, headlightMaterial));

  // Dual headlight ground beam cones (single merged mesh)
  const createBeamPlane = (xCenter: number): THREE.PlaneGeometry => {
    const beam = new THREE.PlaneGeometry(2.35 * W, 11.5);
    beam.rotateX(-Math.PI / 2);
    // Flare front edge wider into a trapezoid cone
    const pos = beam.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z < 0) {
        pos.setX(i, pos.getX(i) * 1.45);
        pos.setY(i, 0.06);
      } else {
        pos.setX(i, pos.getX(i) * 0.28);
        pos.setY(i, 0.34 * H);
      }
    }
    beam.translate(xCenter, 0, -2.1 * L - 5.75);
    return beam;
  };
  const beamL = createBeamPlane(-0.62 * W);
  const beamR = createBeamPlane(0.62 * W);
  const mergedBeams = track(mergeGeometries([beamL, beamR]));
  beamL.dispose();
  beamR.dispose();
  bodyGroup.add(new THREE.Mesh(mergedBeams, headlightBeamMaterial));

  if (spec.tier >= 7) {
    // Full-width futuristic light blade
    const tailBladeGeo = track(new THREE.BoxGeometry(1.66 * W, 0.07, 0.08));
    const blade = new THREE.Mesh(tailBladeGeo, taillightMaterial);
    blade.position.set(0, 0.58 * H, 2.08 * L);
    bodyGroup.add(blade);
  } else {
    const tailBase = new THREE.BoxGeometry(0.42 * W, 0.09, 0.08);
    const tlL = tailBase.clone();
    tlL.translate(-0.56 * W, 0.58 * H, 2.07 * L);
    const tlR = tailBase.clone();
    tlR.translate(0.56 * W, 0.58 * H, 2.07 * L);
    const mergedTails = track(mergeGeometries([tlL, tlR]));
    tailBase.dispose();
    tlL.dispose();
    tlR.dispose();
    bodyGroup.add(new THREE.Mesh(mergedTails, taillightMaterial));
  }

  // Subtle trailing taillight ribbons (single merged mesh)
  const ribbonBase = new THREE.PlaneGeometry(0.34 * W, 2.4);
  ribbonBase.rotateX(-Math.PI / 2);
  const ribL = ribbonBase.clone();
  ribL.translate(-0.58 * W, 0.56 * H, 2.1 * L + 1.2);
  const ribR = ribbonBase.clone();
  ribR.translate(0.58 * W, 0.56 * H, 2.1 * L + 1.2);
  const mergedRibbons = track(mergeGeometries([ribL, ribR]));
  ribbonBase.dispose();
  ribL.dispose();
  ribR.dispose();
  bodyGroup.add(new THREE.Mesh(mergedRibbons, taillightRibbonMaterial));

  // 6. Dual exhaust tips (merged single mesh)
  const exhaustBase = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10);
  exhaustBase.rotateX(Math.PI / 2);
  const exL = exhaustBase.clone();
  exL.translate(-0.42 * W, 0.21, 2.11 * L);
  const exR = exhaustBase.clone();
  exR.translate(0.42 * W, 0.21, 2.11 * L);
  const mergedExhausts = track(mergeGeometries([exL, exR]));
  exhaustBase.dispose();
  exL.dispose();
  exR.dispose();
  bodyGroup.add(new THREE.Mesh(mergedExhausts, metalMaterial));

  // 7. Four rotating wheels with front steering pivots (cross-spokes merged per wheel)
  const wheelRadius = 0.33;
  const tireGeo = track(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.26, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.27, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const hubBar1 = new THREE.BoxGeometry(0.28, 0.06, wheelRadius * 1.1);
  const hubBar2 = hubBar1.clone();
  hubBar2.rotateX(Math.PI / 2);
  const hubGeo = track(mergeGeometries([hubBar1, hubBar2]));
  hubBar1.dispose();
  hubBar2.dispose();

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];

  const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -0.92 * W, z: -1.32 * L, isFront: true },
    { x: 0.92 * W, z: -1.32 * L, isFront: true },
    { x: -0.94 * W, z: 1.32 * L, isFront: false },
    { x: 0.94 * W, z: 1.32 * L, isFront: false },
  ];

  wheelPositions.forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelRadius, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMaterial);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, metalMaterial);
    const spokes = new THREE.Mesh(hubGeo, accentMaterial);

    spinGroup.add(tire, rim, spokes);
    pivot.add(spinGroup);
    root.add(pivot);

    wheels.push(spinGroup);
    if (wp.isFront) {
      frontWheelPivots.push(pivot);
    }
  });

  // 8. Soft contact shadow plane directly beneath chassis
  const shadowGeo = track(new THREE.PlaneGeometry(2.6 * W, 5.1 * L));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.set(0, 0.025, 0);
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    paintMaterial,
    accentMaterial,
    headlightMaterial,
    taillightMaterial,
    headlightBeamMaterial,
    taillightRibbonMaterial,
    wheels,
    frontWheelPivots,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildGhostPaceCar(): {
  root: THREE.Group;
  material: THREE.MeshBasicMaterial;
  dispose: () => void;
} {
  const hull = new THREE.BoxGeometry(1.78, 0.44, 4.1);
  hull.translate(0, 0.45, 0);
  const cabin = new THREE.BoxGeometry(1.36, 0.34, 1.85);
  cabin.translate(0, 0.82, 0.15);
  const wing = new THREE.BoxGeometry(1.86, 0.08, 0.32);
  wing.translate(0, 0.94, 1.9);

  const mergedGeo = mergeGeometries([hull, cabin, wing]);
  hull.dispose();
  cabin.dispose();
  wing.dispose();

  const material = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(mergedGeo, material);
  const root = new THREE.Group();
  root.add(mesh);
  root.visible = false;

  return {
    root,
    material,
    dispose: () => {
      mergedGeo.dispose();
      material.dispose();
    },
  };
}
