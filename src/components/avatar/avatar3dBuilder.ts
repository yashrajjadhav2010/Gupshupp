import * as THREE from 'three';
import {
  AvatarStickerPreset,
  normalizeAvatarConfig,
  shadeHexColor,
} from '../../services/avatarStickerService';
import type { AvatarFaceShape, AvatarPose, CustomAvatarConfig } from '../../types/avatar';
import {
  createFaceSkinTexture,
  createHairStrandTexture,
  createIrisTexture,
  createOutfitFabricTexture,
  createStudioFloorShadowTexture,
} from './avatar3dTextures';

export interface Avatar3DRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftShoulderGroup: THREE.Group;
  leftElbowGroup: THREE.Group;
  rightShoulderGroup: THREE.Group;
  rightElbowGroup: THREE.Group;
  poseHeartProp: THREE.Mesh | null;
  leftLid: THREE.Mesh | null;
  rightLid: THREE.Mesh | null;
  leftLidRestX: number;
  rightLidRestX: number;
  haloMesh: THREE.Mesh | null;
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a stylized swept hair lock mesh (tapered ribbon) hugging the head contour.
 */
function createSweptHairLock(
  points: THREE.Vector3[],
  widthStart: number,
  widthEnd: number,
  thickStart: number,
  thickEnd: number,
  tubularSegments = 20,
  radialSegments = 10,
  headCenter = new THREE.Vector3(0, 0.08, 0)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const radialOut = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();
  const outAxis = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    tangent.copy(frames.tangents[i]).normalize();

    radialOut.copy(pt).sub(headCenter);
    if (radialOut.lengthSq() < 0.001) radialOut.set(0, 1, 0);
    radialOut.normalize();

    sideAxis.crossVectors(tangent, radialOut);
    if (sideAxis.lengthSq() < 0.001) {
      sideAxis.set(1, 0, 0);
    } else {
      sideAxis.normalize();
    }
    outAxis.crossVectors(sideAxis, tangent).normalize();

    const swell = Math.sin(t * Math.PI) * 0.16 + 1.0;
    const tipTaper = t > 0.7 ? Math.max(0.08, 1 - ((t - 0.7) / 0.3) * 0.92) : 1;
    const w = THREE.MathUtils.lerp(widthStart, widthEnd, t) * swell * tipTaper;
    const th = THREE.MathUtils.lerp(thickStart, thickEnd, t) * tipTaper;

    for (let j = 0; j <= radialSegments; j++) {
      const ang = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const ridge = sin > 0 ? 1.05 : 0.72;
      const vx = pt.x + sideAxis.x * cos * w + outAxis.x * sin * th * ridge;
      const vy = pt.y + sideAxis.y * cos * w + outAxis.y * sin * th * ridge;
      const vz = pt.z + sideAxis.z * cos * w + outAxis.z * sin * th * ridge;
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createTubeStroke(
  points: THREE.Vector3[],
  radius: number,
  radialSegments = 10,
  tubularSegments = 18
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

function sculptHeadPoint(
  x0: number,
  y0: number,
  z0: number,
  shape: AvatarFaceShape
): [number, number, number] {
  let x = x0 * 0.91;
  let y = y0 * 1.12;
  let z = z0 * 0.95;

  // Jawline & chin sculpting (sleek Bitmoji proportion, never chubby-sphere)
  if (y < 0.02) {
    const t = Math.min(1, Math.abs(y) / 0.69);
    if (shape === 'heart') {
      x *= 1 - Math.pow(t, 1.3) * 0.32;
      z *= 1 - t * 0.14;
    } else if (shape === 'square') {
      if (t > 0.18 && t < 0.76) {
        x *= 1 + (1 - Math.abs(t - 0.48) * 1.7) * 0.09;
      }
      if (t > 0.72) {
        y *= 0.94;
        x *= 1 - (t - 0.72) * 0.38;
      }
    } else if (shape === 'diamond') {
      if (Math.abs(y) < 0.18) x *= 1.05;
      x *= 1 - Math.pow(t, 1.2) * 0.28;
    } else if (shape === 'round') {
      x *= 1.04 - t * 0.12;
      y *= 0.96;
    } else if (shape === 'chiseled') {
      if (t > 0.2 && t < 0.72) {
        x *= 1.06 - t * 0.08;
      } else {
        x *= 1 - Math.pow(t, 1.35) * 0.34;
      }
      z *= 1.03;
    } else if (shape === 'petite') {
      x *= 0.93 * (1 - Math.pow(t, 1.25) * 0.26);
      y *= 0.94;
    } else if (shape === 'oblong') {
      x *= 0.94 * (1 - Math.pow(t, 1.4) * 0.2);
      y *= 1.08;
    } else {
      x *= 1 - Math.pow(t, 1.35) * 0.24;
    }
  }

  // Front facial plane anatomical reliefs
  if (z > 0.18) {
    const absX = Math.abs(x);

    // Subtle recessed eye sockets centered at (±0.195, 0.05)
    const dxEye = (absX - 0.195) / 0.145;
    const dyEye = (y - 0.05) / 0.115;
    const eyeSocketSq = dxEye * dxEye + dyEye * dyEye;
    if (eyeSocketSq < 2.6) {
      z -= 0.045 * Math.exp(-eyeSocketSq * 1.5);
    }

    // Soft brow ridge above eyes
    const dxBrow = (absX - 0.19) / 0.16;
    const dyBrow = (y - 0.195) / 0.07;
    const browSq = dxBrow * dxBrow + dyBrow * dyBrow;
    if (browSq < 2.4) {
      z += 0.018 * Math.exp(-browSq * 1.5);
    }

    // Cheekbone lift
    const dxCheek = (absX - 0.26) / 0.15;
    const dyCheek = (y + 0.085) / 0.115;
    const cheekSq = dxCheek * dxCheek + dyCheek * dyCheek;
    if (cheekSq < 2.4) {
      z += 0.02 * Math.exp(-cheekSq * 1.35);
    }

    // Chin contour
    const dxChin = x / 0.135;
    const dyChin = (y + 0.44) / 0.12;
    const chinSq = dxChin * dxChin + dyChin * dyChin;
    if (chinSq < 2.2) {
      z += 0.026 * Math.exp(-chinSq * 1.5);
    }
  }

  return [x, y, z];
}

function buildBitmojiHeadGeometry(shape: AvatarFaceShape): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.62, 64, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = sculptHeadPoint(pos.getX(i), pos.getY(i), pos.getZ(i), shape);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Mathematically guaranteed hairline cranial hair shell:
 * 100% covers top and back of cranium (zero bald gaps), cleanly clears the forehead above
 * y = 0.28..0.32 (never covers eyes/brows), and tucks seamlessly into scalp along hairline.
 */
function buildSculptedHairCapGeometry(shape: AvatarFaceShape, thickness = 1.048): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.62, 56, 42);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const [hx, hy, hz] = sculptHeadPoint(pos.getX(i), pos.getY(i), pos.getZ(i), shape);

    // Define anatomical hairline Y as a smooth function of (x, z):
    // Front forehead center: y = 0.31 (well above brows at y = 0.195!)
    // Temples (z ~ 0.15): dips gently to y = 0.18
    // Back of head (z < -0.1): wraps down to nape y = -0.26
    const frontFactor = smoothstep(-0.15, 0.25, hz);
    const centerForehead = 0.31 + 0.04 * Math.cos(Math.min(1.5, Math.abs(hx) * 3.0));
    const templeDip = -0.09 * smoothstep(0.25, 0.52, Math.abs(hx));
    const frontHairlineY = centerForehead + templeDip;
    const backHairlineY = -0.26;
    const minY = THREE.MathUtils.lerp(backHairlineY, frontHairlineY, frontFactor);

    // Smoothly tuck vertices below hairline inside the skull so zero jagged/floating edges exist
    const blend = smoothstep(minY - 0.055, minY + 0.02, hy);
    const radialScale = THREE.MathUtils.lerp(0.86, thickness, blend);

    // Slight natural top-crown lift in hair
    const topBoost = hy > 0.25 ? (hy - 0.25) * 0.05 * blend : 0;

    pos.setXYZ(i, hx * radialScale, hy * radialScale + topBoost, hz * radialScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildIrisCorneaCapGeometry(radius: number, spanAngle: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 28, 18, 0, Math.PI * 2, 0, spanAngle);
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const maxR = Math.sin(spanAngle) * radius || 0.05;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, 0.5 + px / (2 * maxR), 0.5 + py / (2 * maxR));
  }
  uv.needsUpdate = true;
  return geo;
}

function buildUpperTorsoGeometry(scaleRadius = 1.0): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.0, -0.78),
    new THREE.Vector2(0.52 * scaleRadius, -0.78),
    new THREE.Vector2(0.54 * scaleRadius, -0.45),
    new THREE.Vector2(0.61 * scaleRadius, -0.05),
    new THREE.Vector2(0.65 * scaleRadius, 0.14),
    new THREE.Vector2(0.49 * scaleRadius, 0.27),
    new THREE.Vector2(0.22 * scaleRadius, 0.34),
    new THREE.Vector2(0.0, 0.34),
  ];
  const geo = new THREE.LatheGeometry(points, 48);
  // Rotate LatheGeometry seam strictly to the back (-Z) so front chest is 100% smooth!
  geo.rotateY(Math.PI);
  geo.scale(1.06, 1.0, 0.62);
  geo.computeVertexNormals();
  return geo;
}

function buildOpenGarmentShellGeometry(
  openHalfAngleRad: number,
  scaleRadius = 1.052
): THREE.LatheGeometry {
  const points = [
    new THREE.Vector2(0.53 * scaleRadius, -0.78),
    new THREE.Vector2(0.55 * scaleRadius, -0.45),
    new THREE.Vector2(0.62 * scaleRadius, -0.05),
    new THREE.Vector2(0.66 * scaleRadius, 0.14),
    new THREE.Vector2(0.5 * scaleRadius, 0.27),
    new THREE.Vector2(0.23 * scaleRadius, 0.345),
  ];
  const phiStart = Math.PI + openHalfAngleRad;
  const phiLength = Math.PI * 2 - openHalfAngleRad * 2;
  const geo = new THREE.LatheGeometry(points, 44, phiStart, phiLength);
  geo.rotateY(Math.PI);
  geo.scale(1.06, 1.0, 0.62);
  geo.computeVertexNormals();
  return geo;
}

function buildBeveledPolygonGeo(
  pts: [number, number][],
  depth = 0.022,
  bevelSize = 0.005
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([px, py], idx) => {
    if (idx === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

export function buildAvatar3DRig(
  rawConfig: CustomAvatarConfig,
  eyeStyle: AvatarStickerPreset['eyeStyle'] = 'default',
  mouthStyle: AvatarStickerPreset['mouthStyle'] = 'default',
  poseOverride?: AvatarPose
): Avatar3DRig {
  const config = normalizeAvatarConfig(rawConfig);
  const activePose: AvatarPose = poseOverride || config.pose || 'chill';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const root = new THREE.Group();

  const faceSkinTex = trackTex(createFaceSkinTexture(config));
  const irisTex = trackTex(createIrisTexture(config.eyeColor));
  const hairTex = trackTex(createHairStrandTexture(config.hairColor));
  const floorShadowTex = trackTex(createStudioFloorShadowTexture());

  // Soft matte-velvet Pixar/Bitmoji skin & hair materials (low envMapIntensity prevents plastic/chrome glare!)
  const faceSkinMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceSkinTex,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.28,
    })
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.skinTone),
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.28,
    })
  );

  const skinDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(shadeHexColor(config.skinTone, -26)),
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.2,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hairTex,
      roughness: 0.82,
      metalness: 0.0,
      envMapIntensity: 0.22,
    })
  );

  const hairDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(shadeHexColor(config.hairColor, -22)),
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.18,
    })
  );

  const hairHighlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(
        config.hairHighlight && config.hairHighlight !== 'none'
          ? config.hairHighlight
          : shadeHexColor(config.hairColor, 24)
      ),
      roughness: 0.74,
      metalness: 0.0,
      envMapIntensity: 0.24,
    })
  );

  const lashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#141218'),
      roughness: 0.65,
      metalness: 0.0,
      envMapIntensity: 0.2,
    })
  );

  const scleraMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.85,
    })
  );

  const irisMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 0.9,
    })
  );

  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.lipColor),
      roughness: 0.56,
      metalness: 0.0,
      envMapIntensity: 0.26,
    })
  );

  const outfitTex = trackTex(createOutfitFabricTexture(config.outfitStyle, config.outfitColor));
  const isLeather = config.outfitStyle === 'leather_jacket';
  const isSilkOrWool =
    config.outfitStyle === 'blazer' ||
    config.outfitStyle === 'kurta' ||
    config.outfitStyle === 'nehru_vest' ||
    config.outfitStyle === 'sherwani' ||
    config.outfitStyle === 'saree_drape' ||
    config.outfitStyle === 'trench';

  const outfitMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: outfitTex,
      roughness: isLeather ? 0.36 : isSilkOrWool ? 0.56 : 0.84,
      metalness: 0.0,
      clearcoat: isLeather ? 0.28 : 0.0,
      clearcoatRoughness: 0.32,
      sheen: isSilkOrWool ? 0.55 : 0.18,
      sheenRoughness: 0.6,
      envMapIntensity: isLeather ? 0.45 : 0.26,
    })
  );

  const outfitShellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: outfitTex,
      roughness: isLeather ? 0.36 : isSilkOrWool ? 0.56 : 0.84,
      metalness: 0.0,
      clearcoat: isLeather ? 0.28 : 0.0,
      clearcoatRoughness: 0.32,
      sheen: isSilkOrWool ? 0.55 : 0.18,
      sheenRoughness: 0.6,
      envMapIntensity: isLeather ? 0.45 : 0.26,
      side: THREE.DoubleSide,
    })
  );

  const outfitDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(shadeHexColor(config.outfitColor, -30)),
      roughness: isLeather ? 0.42 : 0.86,
      metalness: 0.0,
      envMapIntensity: 0.22,
      side: THREE.DoubleSide,
    })
  );

  const whiteTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f8fafc'),
      roughness: 0.68,
      metalness: 0.0,
      envMapIntensity: 0.24,
    })
  );

  const charcoalTeeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27272a'),
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.18,
    })
  );

  const amberTeeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f59e0b'),
      roughness: 0.82,
      metalness: 0.0,
      envMapIntensity: 0.22,
    })
  );

  const goldMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fbbf24'),
      roughness: 0.18,
      metalness: 0.94,
    })
  );

  const silverMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2e8f0'),
      roughness: 0.2,
      metalness: 0.92,
    })
  );

  // 1. Clean Soft Floor Shadow
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.4, 2.4));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: floorShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -1.14, 0);
  root.add(shadowPlane);

  // 2. Seamless Tailored Upper Body + Multi-Layer Garment Shell + Arms
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, -0.35, 0);
  root.add(torsoGroup);

  const isOpenFrontGarment =
    config.outfitStyle === 'jacket' ||
    config.outfitStyle === 'leather_jacket' ||
    config.outfitStyle === 'varsity' ||
    config.outfitStyle === 'blazer' ||
    config.outfitStyle === 'flannel' ||
    config.outfitStyle === 'trench' ||
    config.outfitStyle === 'nehru_vest' ||
    config.outfitStyle === 'hoodie';

  const innerBaseMat =
    config.outfitStyle === 'tank'
      ? skinMat
      : config.outfitStyle === 'hoodie'
      ? amberTeeMat
      : config.outfitStyle === 'leather_jacket'
      ? charcoalTeeMat
      : isOpenFrontGarment
      ? whiteTrimMat
      : outfitMat;

  const bustGeo = trackGeo(buildUpperTorsoGeometry(1.0));
  const bustMesh = new THREE.Mesh(bustGeo, innerBaseMat);
  bustMesh.castShadow = true;
  bustMesh.receiveShadow = true;
  torsoGroup.add(bustMesh);

  if (isOpenFrontGarment) {
    const openHalf =
      config.outfitStyle === 'blazer' || config.outfitStyle === 'trench'
        ? 0.34
        : config.outfitStyle === 'nehru_vest'
        ? 0.18
        : config.outfitStyle === 'hoodie'
        ? 0.24
        : 0.27;
    const outerShellGeo = trackGeo(buildOpenGarmentShellGeometry(openHalf, 1.055));
    const outerShell = new THREE.Mesh(outerShellGeo, outfitShellMat);
    outerShell.castShadow = true;
    outerShell.receiveShadow = true;
    torsoGroup.add(outerShell);
  }

  const isBareArms = config.outfitStyle === 'tank';
  const isShortSleeves =
    config.outfitStyle === 'tee' ||
    config.outfitStyle === 'saree_drape' ||
    config.outfitStyle === 'jersey';
  const isRolledSleeves = config.outfitStyle === 'flannel';

  const armSleeveMat =
    config.outfitStyle === 'varsity' || config.outfitStyle === 'nehru_vest'
      ? whiteTrimMat
      : config.outfitStyle === 'tank'
      ? skinMat
      : outfitMat;

  // Tailored Articulated Arms (Shoulder Pivot -> Upper Arm -> Elbow Pivot -> Forearm -> Sculpted Hand & Pose Props)
  let leftShoulderGroup = new THREE.Group();
  let leftElbowGroup = new THREE.Group();
  let rightShoulderGroup = new THREE.Group();
  let rightElbowGroup = new THREE.Group();
  let poseHeartProp: THREE.Mesh | null = null;

  ([-1, 1] as const).forEach((side) => {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(side * 0.52, 0.08, -0.02);
    torsoGroup.add(shoulderGroup);

    const elbowLocal = new THREE.Vector3(side * 0.16, -0.3, 0.04);
    const elbowGroup = new THREE.Group();
    elbowGroup.position.copy(elbowLocal);
    shoulderGroup.add(elbowGroup);

    if (side === -1) {
      leftShoulderGroup = shoulderGroup;
      leftElbowGroup = elbowGroup;
    } else {
      rightShoulderGroup = shoulderGroup;
      rightElbowGroup = elbowGroup;
    }

    const upperR = isBareArms ? 0.12 : 0.148;
    const lowerR = isBareArms || isShortSleeves || isRolledSleeves ? 0.112 : 0.142;

    // Seamless spherical shoulder cap
    const shCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(upperR, 14, 12)), armSleeveMat);
    shCap.castShadow = true;
    shoulderGroup.add(shCap);

    // Seamless elbow joint cap
    const elbowCapMat = isShortSleeves || isBareArms ? skinMat : armSleeveMat;
    const elCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(lowerR, 14, 12)), elbowCapMat);
    elCap.castShadow = true;
    elbowGroup.add(elCap);

    const handLocalPos = new THREE.Vector3(side * -0.02, -0.36, 0.09);

    if (isShortSleeves) {
      const sleeveGeo = trackGeo(
        createTubeStroke(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.13, -0.22, 0.03)],
          0.15,
          14,
          12
        )
      );
      const sleeve = new THREE.Mesh(sleeveGeo, outfitMat);
      sleeve.castShadow = true;
      shoulderGroup.add(sleeve);

      const hemGeo = trackGeo(new THREE.TorusGeometry(0.144, 0.016, 10, 24));
      const hem = new THREE.Mesh(
        hemGeo,
        config.outfitStyle === 'saree_drape'
          ? goldMetalMat
          : config.outfitStyle === 'jersey'
          ? whiteTrimMat
          : outfitDarkMat
      );
      hem.position.set(side * 0.13, -0.21, 0.03);
      hem.rotation.x = Math.PI * 0.46;
      hem.rotation.y = side * -0.3;
      shoulderGroup.add(hem);

      const bareUpperGeo = trackGeo(
        createTubeStroke(
          [new THREE.Vector3(side * 0.12, -0.2, 0.025), elbowLocal.clone()],
          0.114,
          12,
          10
        )
      );
      shoulderGroup.add(new THREE.Mesh(bareUpperGeo, skinMat));

      const forearmGeo = trackGeo(
        createTubeStroke(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * -0.02, -0.32, 0.08)],
          0.112,
          14,
          14
        )
      );
      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.castShadow = true;
      elbowGroup.add(forearm);
    } else if (isRolledSleeves) {
      const upperGeo = trackGeo(
        createTubeStroke([new THREE.Vector3(0, 0, 0), elbowLocal.clone()], 0.148, 14, 12)
      );
      const upperArm = new THREE.Mesh(upperGeo, outfitMat);
      upperArm.castShadow = true;
      shoulderGroup.add(upperArm);

      const rollCuff = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.135, 0.026, 10, 24)),
        outfitDarkMat
      );
      rollCuff.rotation.x = Math.PI * 0.48;
      elbowGroup.add(rollCuff);

      const forearmGeo = trackGeo(
        createTubeStroke(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * -0.02, -0.32, 0.08)],
          0.11,
          14,
          12
        )
      );
      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.castShadow = true;
      elbowGroup.add(forearm);
    } else {
      const upperGeo = trackGeo(
        createTubeStroke([new THREE.Vector3(0, 0, 0), elbowLocal.clone()], upperR, 14, 14)
      );
      const upperArm = new THREE.Mesh(upperGeo, armSleeveMat);
      upperArm.castShadow = true;
      upperArm.receiveShadow = true;
      shoulderGroup.add(upperArm);

      const forearmGeo = trackGeo(
        createTubeStroke(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * -0.02, -0.32, 0.08)],
          lowerR,
          14,
          14
        )
      );
      const forearm = new THREE.Mesh(forearmGeo, armSleeveMat);
      forearm.castShadow = true;
      forearm.receiveShadow = true;
      elbowGroup.add(forearm);

      if (config.outfitStyle === 'track_jacket') {
        const upStripeGeo = trackGeo(
          createTubeStroke(
            [
              new THREE.Vector3(side * 0.07, 0.04, 0),
              new THREE.Vector3(elbowLocal.x + side * 0.13, elbowLocal.y, elbowLocal.z),
            ],
            0.02,
            8,
            10
          )
        );
        shoulderGroup.add(new THREE.Mesh(upStripeGeo, whiteTrimMat));

        const lowStripeGeo = trackGeo(
          createTubeStroke(
            [
              new THREE.Vector3(side * 0.13, 0, 0),
              new THREE.Vector3(side * 0.11, -0.3, 0.08),
            ],
            0.02,
            8,
            10
          )
        );
        elbowGroup.add(new THREE.Mesh(lowStripeGeo, whiteTrimMat));
      }

      if (!isBareArms) {
        const cuffGeo = trackGeo(new THREE.TorusGeometry(0.134, 0.025, 10, 22));
        const cuffMat =
          config.outfitStyle === 'sweater'
            ? whiteTrimMat
            : config.outfitStyle === 'sherwani'
            ? goldMetalMat
            : outfitDarkMat;
        const cuff = new THREE.Mesh(cuffGeo, cuffMat);
        cuff.position.set(side * -0.02, -0.29, 0.075);
        cuff.rotation.x = Math.PI * 0.44;
        elbowGroup.add(cuff);
      }
    }

    // Sculpted Hand Group attached at wrist
    const handGroup = new THREE.Group();
    handGroup.position.copy(handLocalPos);
    elbowGroup.add(handGroup);

    const palmGeo = trackGeo(new THREE.SphereGeometry(0.092, 14, 12));
    palmGeo.scale(0.84, 1.04, 0.56);
    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.castShadow = true;
    handGroup.add(palm);

    const addFinger = (
      x: number,
      y: number,
      z: number,
      len: number,
      rad: number,
      rotZ = 0,
      rotX = 0
    ) => {
      const fGeo = trackGeo(new THREE.CapsuleGeometry(rad, len, 6, 8));
      const fMesh = new THREE.Mesh(fGeo, skinMat);
      fMesh.position.set(x, y, z);
      fMesh.rotation.set(rotX, 0, rotZ);
      handGroup.add(fMesh);
    };

    if (side === 1 && activePose === 'peace') {
      // V-sign index + middle fingers pointing cleanly upward/outward
      addFinger(-0.028, -0.145, 0.01, 0.115, 0.022, -0.22, 0.12);
      addFinger(0.028, -0.145, 0.01, 0.115, 0.022, 0.22, 0.12);
      addFinger(-0.068, -0.04, 0.025, 0.055, 0.023, -0.45, 0.45);
    } else if (side === 1 && activePose === 'thumbs_up') {
      // Extended upward thumb + curled fist fingers
      addFinger(-0.088, -0.02, 0.03, 0.11, 0.026, -1.25, 0.2);
      [-0.03, 0.005, 0.04].forEach((fx) => {
        addFinger(fx, -0.075, 0.04, 0.045, 0.022, 0, 1.15);
      });
    } else if (side === 1 && activePose === 'wave') {
      // Open splayed fingers for cheerful wave
      [-0.052, -0.018, 0.018, 0.052].forEach((fx, idx) => {
        addFinger(fx, -0.125, 0.0, 0.085, 0.019, (idx - 1.5) * 0.14, 0);
      });
      addFinger(-0.082, -0.04, 0.02, 0.065, 0.021, -0.7, 0);
    } else if (side === 1 && activePose === 'selfie') {
      //Sleek Smartphone held cleanly in right hand
      const phoneMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#09090b',
          roughness: 0.22,
          metalness: 0.72,
          clearcoat: 0.9,
        })
      );
      const screenMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#6366f1',
          emissiveIntensity: 0.55,
          roughness: 0.1,
        })
      );
      const phone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.028)), phoneMat);
      phone.position.set(0, -0.08, 0.045);
      phone.rotation.set(-0.35, -0.18, 0.08);
      handGroup.add(phone);

      const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.15, 0.29)), screenMat);
      screen.position.set(0, 0, -0.016);
      screen.rotation.y = Math.PI;
      phone.add(screen);

      [-0.042, 0.0].forEach((cy) => {
        const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12)), silverMetalMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(-0.048, 0.105 + cy, 0.016);
        phone.add(lens);
      });
    } else {
      // Subtle relaxed thumb + soft fingers
      addFinger(side * -0.068, -0.04, 0.022, 0.055, 0.02, side * -0.42, 0.18);
      [-0.03, 0, 0.03].forEach((fx) => {
        addFinger(fx, -0.095, 0.01, 0.055, 0.018, 0, 0.24);
      });
    }
  });

  if (activePose === 'heart_hands') {
    const hShape = new THREE.Shape();
    hShape.moveTo(0, -0.12);
    hShape.bezierCurveTo(-0.18, 0.0, -0.12, 0.16, 0, 0.06);
    hShape.bezierCurveTo(0.12, 0.16, 0.18, 0.0, 0, -0.12);
    const heartGeo = trackGeo(
      new THREE.ExtrudeGeometry(hShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 3,
        curveSegments: 16,
      })
    );
    heartGeo.center();
    const heartMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#f43f5e',
        emissive: '#be123c',
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.15,
        clearcoat: 1.0,
      })
    );
    poseHeartProp = new THREE.Mesh(heartGeo, heartMat);
    poseHeartProp.position.set(0, 0.12, 0.72);
    torsoGroup.add(poseHeartProp);
  }

  // Tailored Multi-Part Garment Details (Collars, Lapels, Plackets, Pockets & Hardware)
  if (config.outfitStyle === 'tank') {
    const tankGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 0.8, 36));
    tankGeo.scale(0.99, 1, 0.64);
    const tank = new THREE.Mesh(tankGeo, outfitMat);
    tank.position.set(0, -0.37, 0);
    tank.castShadow = true;
    torsoGroup.add(tank);

    const neckBind = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.32, 0.024, 10, 30)),
      outfitDarkMat
    );
    neckBind.rotation.x = Math.PI * 0.44;
    neckBind.position.set(0, 0.03, 0.15);
    torsoGroup.add(neckBind);
  } else if (config.outfitStyle === 'hoodie') {
    // Draped hood collar + kangaroo pocket + metal grommets & flat drawstrings
    const backHoodGeo = trackGeo(new THREE.TorusGeometry(0.285, 0.082, 16, 32, Math.PI * 1.25));
    const backHood = new THREE.Mesh(backHoodGeo, outfitDarkMat);
    backHood.rotation.set(Math.PI * 0.54, 0, Math.PI * 0.88);
    backHood.position.set(0, 0.25, -0.07);
    torsoGroup.add(backHood);

    const collarGeo = trackGeo(new THREE.TorusGeometry(0.255, 0.052, 14, 36));
    const collar = new THREE.Mesh(collarGeo, outfitMat);
    collar.rotation.x = Math.PI * 0.44;
    collar.position.set(0, 0.28, 0.01);
    torsoGroup.add(collar);

    const zipTrack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.024, 0.86, 0.025)),
      silverMetalMat
    );
    zipTrack.position.set(0, -0.26, 0.365);
    torsoGroup.add(zipTrack);

    const pouchGeo = trackGeo(
      buildBeveledPolygonGeo(
        [
          [-0.24, -0.14],
          [0.24, -0.14],
          [0.3, 0.08],
          [0.18, 0.14],
          [-0.18, 0.14],
          [-0.3, 0.08],
        ],
        0.045,
        0.012
      )
    );
    const pouch = new THREE.Mesh(pouchGeo, outfitDarkMat);
    pouch.position.set(0, -0.48, 0.35);
    torsoGroup.add(pouch);

    ([-0.095, 0.095] as const).forEach((cx) => {
      const grommet = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.022, 0.007, 8, 16)),
        silverMetalMat
      );
      grommet.position.set(cx, 0.21, 0.305);
      torsoGroup.add(grommet);

      const cordGeo = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(cx, 0.21, 0.305),
            new THREE.Vector3(cx * 0.94, 0.02, 0.4),
            new THREE.Vector3(cx * 0.92, -0.22, 0.38),
          ],
          0.016,
          8,
          14
        )
      );
      torsoGroup.add(new THREE.Mesh(cordGeo, whiteTrimMat));

      const aglet = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 10)),
        silverMetalMat
      );
      aglet.position.set(cx * 0.92, -0.23, 0.38);
      torsoGroup.add(aglet);
    });
  } else if (config.outfitStyle === 'jacket' || config.outfitStyle === 'flannel') {
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.04, 12, 32, Math.PI * 1.35));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.82);
    collar.position.set(0, 0.31, -0.02);
    torsoGroup.add(collar);

    const hwMat = config.outfitStyle === 'jacket' ? goldMetalMat : charcoalTeeMat;
    ([-1, 1] as const).forEach((side) => {
      // Tailored pointed collar wing
      const wingGeo = trackGeo(
        buildBeveledPolygonGeo(
          [
            [0, 0.12],
            [side * 0.15, 0.02],
            [side * 0.11, -0.14],
            [0, -0.04],
          ],
          0.024,
          0.006
        )
      );
      const wing = new THREE.Mesh(wingGeo, outfitMat);
      wing.position.set(side * 0.18, 0.2, 0.285);
      wing.rotation.y = side * 0.34;
      wing.rotation.x = -0.3;
      torsoGroup.add(wing);

      // Buttoned Chest Flap Pocket
      const pkt = new THREE.Mesh(
        trackGeo(buildBeveledPolygonGeo([[-0.08, -0.08], [0.08, -0.08], [0.08, 0.07], [-0.08, 0.07]], 0.025, 0.005)),
        outfitDarkMat
      );
      pkt.position.set(side * 0.29, 0.0, 0.355);
      pkt.rotation.y = side * 0.38;
      torsoGroup.add(pkt);

      const flap = new THREE.Mesh(
        trackGeo(buildBeveledPolygonGeo([[-0.085, 0], [0.085, 0], [0.085, 0.045], [-0.085, 0.045]], 0.03, 0.005)),
        outfitMat
      );
      flap.position.set(side * 0.29, 0.075, 0.365);
      flap.rotation.y = side * 0.38;
      torsoGroup.add(flap);

      const pktBtn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 10, 10)), hwMat);
      pktBtn.position.set(side * 0.295, 0.06, 0.388);
      torsoGroup.add(pktBtn);
    });

    [0.08, -0.08, -0.24].forEach((by) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 12, 12)), hwMat);
      btn.position.set(-0.16, by, 0.385);
      torsoGroup.add(btn);
    });
  } else if (config.outfitStyle === 'leather_jacket') {
    // Wide asymmetric notched biker lapels, diagonal chrome zip, silver snaps & epaulettes
    ([-1, 1] as const).forEach((side) => {
      const lapelGeo = trackGeo(
        buildBeveledPolygonGeo(
          [
            [0, 0.24],
            [side * 0.2, 0.14],
            [side * 0.15, -0.02],
            [side * 0.18, -0.26],
            [0, -0.24],
          ],
          0.028,
          0.006
        )
      );
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.175, 0.04, 0.34);
      lapel.rotation.y = side * 0.28;
      torsoGroup.add(lapel);

      const snap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 12, 12)), silverMetalMat);
      snap.position.set(side * 0.27, 0.16, 0.34);
      torsoGroup.add(snap);

      // Shoulder epaulette + stud
      const epGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.095));
      const ep = new THREE.Mesh(epGeo, outfitDarkMat);
      ep.position.set(side * 0.42, 0.22, 0.02);
      ep.rotation.z = side * -0.4;
      torsoGroup.add(ep);

      const epStud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.017, 10, 10)), silverMetalMat);
      epStud.position.set(side * 0.34, 0.265, 0.03);
      torsoGroup.add(epStud);
    });

    // Diagonal metallic zipper + pull tab
    const diagZip = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.14, 0.14, 0.375),
          new THREE.Vector3(-0.08, -0.14, 0.405),
          new THREE.Vector3(-0.04, -0.44, 0.39),
        ],
        0.015,
        8,
        14
      )
    );
    torsoGroup.add(new THREE.Mesh(diagZip, silverMetalMat));
  } else if (config.outfitStyle === 'puffer') {
    // Tall insulated funnel collar + 5 plush overlapping quilted horizontal baffles + center zipper
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.27, 0.2, 32, 1, true));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.position.set(0, 0.34, 0);
    torsoGroup.add(collar);

    const collarRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.25, 0.04, 12, 32)),
      outfitMat
    );
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.set(0, 0.43, 0);
    torsoGroup.add(collarRim);

    [
      { y: 0.16, r: 0.56 },
      { y: 0.0, r: 0.62 },
      { y: -0.17, r: 0.61 },
      { y: -0.35, r: 0.58 },
      { y: -0.53, r: 0.55 },
    ].forEach((baffle, idx) => {
      const bGeo = trackGeo(new THREE.TorusGeometry(baffle.r, 0.078, 14, 38));
      bGeo.scale(1.06, 1.0, 0.65);
      const bMesh = new THREE.Mesh(bGeo, idx % 2 === 0 ? outfitMat : outfitDarkMat);
      bMesh.rotation.x = Math.PI / 2;
      bMesh.position.set(0, baffle.y, 0.01);
      torsoGroup.add(bMesh);
    });

    const zipLine = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.028, 1.04, 0.04)),
      silverMetalMat
    );
    zipLine.position.set(0, -0.1, 0.415);
    torsoGroup.add(zipLine);
  } else if (config.outfitStyle === 'trench') {
    // Wide storm lapels, shoulder epaulettes, double-breasted buttons & buckled waist belt
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.044, 12, 32, Math.PI * 1.4));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.8);
    collar.position.set(0, 0.32, -0.02);
    torsoGroup.add(collar);

    ([-1, 1] as const).forEach((side) => {
      const lapelGeo = trackGeo(
        buildBeveledPolygonGeo(
          [
            [0, 0.25],
            [side * 0.22, 0.14],
            [side * 0.16, -0.04],
            [side * 0.14, -0.26],
            [0, -0.26],
          ],
          0.026,
          0.006
        )
      );
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.18, 0.04, 0.34);
      lapel.rotation.y = side * 0.25;
      torsoGroup.add(lapel);

      const ep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.09)), outfitDarkMat);
      ep.position.set(side * 0.42, 0.22, 0.02);
      ep.rotation.z = side * -0.4;
      torsoGroup.add(ep);

      [0.04, -0.14, -0.32].forEach((by) => {
        const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 12, 12)), charcoalTeeMat);
        btn.position.set(side * 0.13, by, 0.39);
        torsoGroup.add(btn);
      });
    });

    // Waist belt + metallic buckle
    const beltGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.04, 10, 36));
    beltGeo.scale(1.06, 1.0, 0.65);
    const belt = new THREE.Mesh(beltGeo, outfitDarkMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, -0.48, 0.01);
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.085, 0.045)), goldMetalMat);
    buckle.position.set(0, -0.48, 0.39);
    torsoGroup.add(buckle);
  } else if (config.outfitStyle === 'varsity') {
    // Striped ribbed baseball collar + center snap placket with silver snaps
    const ribCollar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.235, 0.042, 12, 32)),
      outfitDarkMat
    );
    ribCollar.rotation.x = Math.PI * 0.46;
    ribCollar.position.set(0, 0.295, 0.01);
    torsoGroup.add(ribCollar);

    const collarStripe = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.242, 0.016, 8, 32)),
      whiteTrimMat
    );
    collarStripe.rotation.x = Math.PI * 0.46;
    collarStripe.position.set(0, 0.31, 0.01);
    torsoGroup.add(collarStripe);

    ([-1, 1] as const).forEach((side) => {
      const placket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.036)),
        whiteTrimMat
      );
      placket.position.set(side * 0.145, -0.09, 0.355);
      placket.rotation.y = side * 0.16;
      torsoGroup.add(placket);
    });

    [0.14, -0.04, -0.22, -0.4].forEach((sy) => {
      const snap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 10, 10)), silverMetalMat);
      snap.position.set(-0.145, sy, 0.382);
      torsoGroup.add(snap);
    });
  } else if (config.outfitStyle === 'blazer') {
    // Tailored suit jacket: folded shirt collar, Windsor tie, beveled suit lapels, pocket square
    const tieMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.45 }));
    const knot = new THREE.Mesh(
      trackGeo(buildBeveledPolygonGeo([[-0.036, 0.04], [0.036, 0.04], [0.024, -0.03], [-0.024, -0.03]], 0.032, 0.006)),
      tieMat
    );
    knot.position.set(0, 0.25, 0.28);
    torsoGroup.add(knot);

    const tieBlade = new THREE.Mesh(
      trackGeo(buildBeveledPolygonGeo([[-0.022, 0.2], [0.022, 0.2], [0.044, -0.18], [0, -0.28], [-0.044, -0.18]], 0.026, 0.005)),
      tieMat
    );
    tieBlade.position.set(0, 0.0, 0.365);
    torsoGroup.add(tieBlade);

    ([-1, 1] as const).forEach((side) => {
      // Crisp shirt collar point
      const shirtCollar = new THREE.Mesh(
        trackGeo(buildBeveledPolygonGeo([[0, 0.08], [side * 0.11, 0.02], [side * 0.06, -0.08], [0, -0.02]], 0.022, 0.004)),
        whiteTrimMat
      );
      shirtCollar.position.set(side * 0.09, 0.27, 0.265);
      shirtCollar.rotation.y = side * 0.22;
      torsoGroup.add(shirtCollar);

      // Structured notch blazer lapel
      const lapelGeo = trackGeo(
        buildBeveledPolygonGeo(
          [
            [0, 0.26],
            [side * 0.16, 0.15],
            [side * 0.11, 0.0],
            [side * 0.15, -0.22],
            [0, -0.26],
          ],
          0.028,
          0.006
        )
      );
      const lapel = new THREE.Mesh(lapelGeo, outfitDarkMat);
      lapel.position.set(side * 0.175, 0.03, 0.335);
      lapel.rotation.y = side * 0.25;
      torsoGroup.add(lapel);
    });

    // Pocket welt + silk pocket square
    const pocketSq = new THREE.Mesh(
      trackGeo(buildBeveledPolygonGeo([[-0.06, 0], [0.06, 0], [0.03, 0.06], [-0.04, 0.04]], 0.022, 0.004)),
      tieMat
    );
    pocketSq.position.set(0.28, 0.04, 0.37);
    pocketSq.rotation.y = 0.34;
    torsoGroup.add(pocketSq);
  } else if (config.outfitStyle === 'track_jacket') {
    // High funnel collar + full-length contrast zipper + twin athletic piping + chest badge
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.23, 0.18, 28));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.position.set(0, 0.34, 0);
    torsoGroup.add(collar);

    const neckStripe = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.215, 0.015, 8, 28)),
      whiteTrimMat
    );
    neckStripe.rotation.x = Math.PI / 2;
    neckStripe.position.set(0, 0.4, 0);
    torsoGroup.add(neckStripe);

    const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.96, 0.03)), whiteTrimMat);
    zip.position.set(0, -0.1, 0.39);
    torsoGroup.add(zip);

    const crest = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.055, 16)), whiteTrimMat);
    crest.position.set(0.24, 0.08, 0.378);
    crest.rotation.y = 0.32;
    torsoGroup.add(crest);
  } else if (config.outfitStyle === 'nehru_vest') {
    // Crisp Mandarin stand collar + 5 brass/gold front buttons + silk pocket square
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.225, 0.245, 0.13, 28, 1, true));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.position.set(0, 0.33, 0);
    torsoGroup.add(collar);

    const placket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.72, 0.04)), outfitMat);
    placket.position.set(0, -0.05, 0.365);
    torsoGroup.add(placket);

    const pocketSq = new THREE.Mesh(
      trackGeo(buildBeveledPolygonGeo([[-0.06, 0], [0.06, 0], [0.03, 0.055], [-0.04, 0.04]], 0.02, 0.004)),
      goldMetalMat
    );
    pocketSq.position.set(0.25, 0.05, 0.375);
    pocketSq.rotation.y = 0.32;
    torsoGroup.add(pocketSq);

    [0.18, 0.04, -0.1, -0.24].forEach((by) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 12, 12)), goldMetalMat);
      btn.position.set(0, by, 0.395);
      torsoGroup.add(btn);
    });
  } else if (config.outfitStyle === 'sherwani') {
    // Royal formal sherwani: high gold-piped Mandarin collar, diagonal zari flap, gem brooch & gold buttons
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.245, 0.15, 28));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.position.set(0, 0.34, 0);
    torsoGroup.add(collar);

    const collarZari = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.225, 0.016, 10, 30)),
      goldMetalMat
    );
    collarZari.rotation.x = Math.PI / 2;
    collarZari.position.set(0, 0.41, 0);
    torsoGroup.add(collarZari);

    const frontTrim = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.08, 0.28, 0.28),
          new THREE.Vector3(0.08, 0.1, 0.375),
          new THREE.Vector3(0.08, -0.5, 0.37),
        ],
        0.024,
        8,
        16
      )
    );
    torsoGroup.add(new THREE.Mesh(frontTrim, goldMetalMat));

    [0.2, 0.06, -0.08, -0.22, -0.36].forEach((by, idx) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 12, 12)), goldMetalMat);
      btn.position.set(idx === 0 ? -0.02 : 0.06, by, 0.4);
      torsoGroup.add(btn);
    });

    const jewelMat = trackMat(
      new THREE.MeshPhysicalMaterial({ color: '#e11d48', roughness: 0.1, metalness: 0.2, clearcoat: 1 })
    );
    const brooch = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.042, 0)), jewelMat);
    brooch.position.set(0.24, 0.06, 0.385);
    torsoGroup.add(brooch);
  } else if (config.outfitStyle === 'kurta') {
    const collarGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.11, 28, 1, true));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.position.set(0, 0.32, 0);
    torsoGroup.add(collar);

    const collarPiping = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.225, 0.013, 8, 28)),
      goldMetalMat
    );
    collarPiping.rotation.x = Math.PI / 2;
    collarPiping.position.set(0, 0.37, 0);
    torsoGroup.add(collarPiping);

    const placketGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.46, 0.04));
    const placket = new THREE.Mesh(placketGeo, outfitDarkMat);
    placket.position.set(0, 0.04, 0.36);
    torsoGroup.add(placket);

    [0.18, 0.05, -0.08, -0.2].forEach((by) => {
      const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 12, 12)), goldMetalMat);
      btn.position.set(0, by, 0.388);
      torsoGroup.add(btn);
    });
  } else if (config.outfitStyle === 'saree_drape') {
    // Rich multi-pleated silk pallu drape + zari borders + royal choker necklace
    const palluMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#b45309',
        roughness: 0.42,
        sheen: 0.75,
        metalness: 0.12,
      })
    );
    [-0.07, 0, 0.07].forEach((offset, idx) => {
      const pleatGeo = trackGeo(
        createSweptHairLock(
          [
            new THREE.Vector3(-0.36 + offset * 0.7, 0.31, 0.18),
            new THREE.Vector3(-0.08 + offset, 0.0, 0.385 + (idx === 1 ? 0.01 : 0)),
            new THREE.Vector3(0.28 + offset * 0.9, -0.4, 0.34),
            new THREE.Vector3(0.42 + offset * 0.7, -0.68, 0.18),
          ],
          0.075,
          0.095,
          0.036,
          0.036,
          18,
          10,
          new THREE.Vector3(0, 0, -0.3)
        )
      );
      torsoGroup.add(new THREE.Mesh(pleatGeo, idx === 1 ? outfitDarkMat : palluMat));
    });

    [-0.12, 0.12].forEach((borderOff) => {
      const zariBorder = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(-0.36 + borderOff * 0.7, 0.32, 0.2),
            new THREE.Vector3(-0.08 + borderOff, 0.0, 0.415),
            new THREE.Vector3(0.28 + borderOff * 0.9, -0.4, 0.365),
          ],
          0.022,
          8,
          16
        )
      );
      torsoGroup.add(new THREE.Mesh(zariBorder, goldMetalMat));
    });

    const choker = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.19, 0.018, 10, 28)),
      goldMetalMat
    );
    choker.rotation.x = Math.PI * 0.48;
    choker.position.set(0, 0.34, 0.02);
    torsoGroup.add(choker);
  } else if (config.outfitStyle === 'jersey') {
    ([-1, 1] as const).forEach((side) => {
      const vOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.3, 0.045)), whiteTrimMat);
      vOuter.position.set(side * 0.09, 0.19, 0.33);
      vOuter.rotation.z = side * 0.45;
      torsoGroup.add(vOuter);

      const vInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.28, 0.05)), outfitDarkMat);
      vInner.position.set(side * 0.088, 0.19, 0.332);
      vInner.rotation.z = side * 0.45;
      torsoGroup.add(vInner);
    });
  } else if (config.outfitStyle === 'turtleneck') {
    const neckRoll = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.195, 0.22, 0.22, 32)),
      outfitMat
    );
    neckRoll.position.set(0, 0.35, 0.01);
    torsoGroup.add(neckRoll);

    const foldRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.198, 0.032, 12, 32)),
      outfitDarkMat
    );
    foldRim.rotation.x = Math.PI / 2;
    foldRim.position.set(0, 0.42, 0.01);
    torsoGroup.add(foldRim);

    const chain = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.24, 0.014, 10, 28)),
      silverMetalMat
    );
    chain.rotation.x = Math.PI * 0.42;
    chain.position.set(0, 0.25, 0.08);
    torsoGroup.add(chain);
  } else if (config.outfitStyle === 'sweater') {
    // Crewneck knit over crisp white oxford shirt collar points
    const ribCollar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.23, 0.042, 12, 32)),
      outfitDarkMat
    );
    ribCollar.rotation.x = Math.PI * 0.46;
    ribCollar.position.set(0, 0.295, 0.01);
    torsoGroup.add(ribCollar);

    ([-1, 1] as const).forEach((side) => {
      const oxWing = new THREE.Mesh(
        trackGeo(buildBeveledPolygonGeo([[0, 0.09], [side * 0.13, 0.02], [side * 0.09, -0.09], [0, -0.02]], 0.022, 0.004)),
        whiteTrimMat
      );
      oxWing.position.set(side * 0.1, 0.295, 0.235);
      oxWing.rotation.y = side * 0.28;
      torsoGroup.add(oxWing);
    });
  } else {
    // Graphic Tee ribbed collar + silver street chain
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.225, 0.038, 12, 32));
    const collar = new THREE.Mesh(collarGeo, outfitDarkMat);
    collar.rotation.x = Math.PI * 0.46;
    collar.position.set(0, 0.29, 0.01);
    torsoGroup.add(collar);

    const chain = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.235, 0.015, 10, 30)),
      silverMetalMat
    );
    chain.rotation.x = Math.PI * 0.42;
    chain.position.set(0, 0.22, 0.08);
    torsoGroup.add(chain);
  }

  // Smooth sculpted Neck
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.185, 0.4, 28));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.41, 0.01);
  neck.castShadow = true;
  torsoGroup.add(neck);

  // 3. Sculpted Bitmoji Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0);
  root.add(headGroup);

  const headGeo = trackGeo(buildBitmojiHeadGeometry(config.faceShape));
  const headMesh = new THREE.Mesh(headGeo, faceSkinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Sculpted Ears
  if (config.hairStyle !== 'hijab') {
    ([-1, 1] as const).forEach((side) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(side * 0.535, -0.02, -0.02);
      earGroup.rotation.z = side * -0.14;
      earGroup.rotation.y = side * -0.18;

      const earOuterGeo = trackGeo(new THREE.SphereGeometry(0.125, 18, 16));
      earOuterGeo.scale(0.4, 1.0, 0.68);
      const earOuter = new THREE.Mesh(earOuterGeo, skinMat);
      earOuter.castShadow = true;
      earGroup.add(earOuter);

      const earInnerGeo = trackGeo(new THREE.SphereGeometry(0.072, 14, 12));
      earInnerGeo.scale(0.32, 0.78, 0.52);
      const earInner = new THREE.Mesh(earInnerGeo, skinDarkMat);
      earInner.position.set(side * 0.014, -0.01, 0.016);
      earGroup.add(earInner);

      headGroup.add(earGroup);

      if (config.accessory === 'earrings') {
        const hoopGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.013, 10, 26));
        const hoop = new THREE.Mesh(hoopGeo, goldMetalMat);
        hoop.position.set(side * 0.55, -0.16, -0.01);
        hoop.rotation.y = Math.PI / 2;
        headGroup.add(hoop);
      }
    });
  }

  // Face 3D Accents
  if (config.faceDetail === 'bindi' || config.faceDetail === 'gold_bindi') {
    const bindiGeo = trackGeo(new THREE.SphereGeometry(0.024, 16, 14));
    bindiGeo.scale(1, 1, 0.45);
    const bindiMat =
      config.faceDetail === 'gold_bindi'
        ? goldMetalMat
        : trackMat(new THREE.MeshPhysicalMaterial({ color: '#dc2626', roughness: 0.12, clearcoat: 1 }));
    const bindi = new THREE.Mesh(bindiGeo, bindiMat);
    bindi.position.set(0, 0.19, 0.57);
    headGroup.add(bindi);
  } else if (config.faceDetail === 'nose_stud') {
    const stud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 12, 12)), goldMetalMat);
    stud.position.set(0.056, -0.072, 0.618);
    headGroup.add(stud);
  } else if (config.faceDetail === 'bandaid') {
    const patchGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.016));
    const patchMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.72 }));
    const patch = new THREE.Mesh(patchGeo, patchMat);
    patch.position.set(-0.24, -0.085, 0.505);
    patch.rotation.y = -0.4;
    patch.rotation.z = -0.18;
    headGroup.add(patch);
  }

  // 4. Expressive Prominent Bitmoji Eyes (Properly forward inside sockets — NEVER hidden!)
  let leftLid: THREE.Mesh | null = null;
  let rightLid: THREE.Mesh | null = null;

  const eyeScaleX =
    config.eyeShape === 'round'
      ? 1.04
      : config.eyeShape === 'sharp' || config.eyeShape === 'upturned'
      ? 1.12
      : config.eyeShape === 'monolid'
      ? 1.08
      : 1.02;
  const eyeScaleY =
    config.eyeShape === 'round'
      ? 1.06
      : config.eyeShape === 'relaxed' || config.eyeShape === 'hooded' || config.eyeShape === 'monolid'
      ? 0.84
      : 0.96;

  const restLidOpenX =
    config.eyeShape === 'hooded' || config.eyeShape === 'relaxed' || config.eyeShape === 'monolid'
      ? -Math.PI * 0.44
      : -Math.PI * 0.58;

  const makeEye = (side: -1 | 1, closedArc: boolean, wide: boolean, heart: boolean) => {
    const eyePivot = new THREE.Group();
    const eyeX = config.eyeShape === 'wide_set' ? side * 0.212 : side * 0.195;
    eyePivot.position.set(eyeX, 0.05, 0.5);
    eyePivot.rotation.y = side * 0.16;
    if (config.eyeShape === 'upturned') {
      eyePivot.rotation.z = side * 0.09;
    } else if (config.eyeShape === 'downturned') {
      eyePivot.rotation.z = side * -0.08;
    }

    if (heart) {
      const heartMat = trackMat(
        new THREE.MeshPhysicalMaterial({ color: '#e11d48', roughness: 0.18, clearcoat: 0.85 })
      );
      const s1 = trackGeo(new THREE.SphereGeometry(0.052, 16, 14));
      const m1 = new THREE.Mesh(s1, heartMat);
      m1.position.set(-0.028, 0.018, 0.055);
      const m2 = new THREE.Mesh(s1, heartMat);
      m2.position.set(0.028, 0.018, 0.055);
      const tip = trackGeo(new THREE.ConeGeometry(0.064, 0.088, 14));
      tip.rotateX(Math.PI);
      const m3 = new THREE.Mesh(tip, heartMat);
      m3.position.set(0, -0.022, 0.055);
      eyePivot.add(m1, m2, m3);
      headGroup.add(eyePivot);
      return null;
    }

    if (closedArc) {
      const arcGeo = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(-0.08, -0.008, 0.05),
            new THREE.Vector3(0, eyeStyle === 'sleepy' ? -0.036 : 0.042, 0.086),
            new THREE.Vector3(0.08, -0.008, 0.05),
          ],
          0.015,
          10,
          14
        )
      );
      eyePivot.add(new THREE.Mesh(arcGeo, lashMat));
      headGroup.add(eyePivot);
      return null;
    }

    const rMult = wide ? 1.12 : 1.0;
    const eyeRadius = 0.098 * rMult;

    const scleraGeo = trackGeo(new THREE.SphereGeometry(eyeRadius, 26, 20));
    scleraGeo.scale(eyeScaleX, eyeScaleY, 0.84);
    eyePivot.add(new THREE.Mesh(scleraGeo, scleraMat));

    const corneaGeo = trackGeo(buildIrisCorneaCapGeometry(eyeRadius * 1.015, 0.65));
    corneaGeo.scale(eyeScaleX, eyeScaleY, 0.84);
    eyePivot.add(new THREE.Mesh(corneaGeo, irisMat));

    const catchMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const catchMain = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.013, 8, 8)), catchMat);
    catchMain.position.set(-0.024, 0.024, eyeRadius * 0.84);
    const catchSub = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.006, 8, 8)), catchMat);
    catchSub.position.set(0.022, -0.018, eyeRadius * 0.85);
    eyePivot.add(catchMain, catchSub);

    const lidGeo = trackGeo(
      new THREE.SphereGeometry(eyeRadius * 1.055, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)
    );
    lidGeo.scale(eyeScaleX, eyeScaleY, 0.88);
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.rotation.x = restLidOpenX;
    eyePivot.add(lid);

    // Upper Eyelash & Makeup Liner Contour
    const hasWing =
      config.eyeShape === 'doe' ||
      config.eyeShape === 'sharp' ||
      config.eyeShape === 'upturned' ||
      config.eyeMakeup === 'winged' ||
      config.eyeMakeup === 'neon_liner' ||
      config.eyeMakeup === 'smoky' ||
      config.eyeMakeup === 'cut_crease' ||
      config.eyeMakeup === 'kohl_kajal';
    const lashThick =
      config.eyeMakeup === 'winged' ||
      config.eyeMakeup === 'neon_liner' ||
      config.eyeMakeup === 'kohl_kajal'
        ? 0.017
        : config.eyeShape === 'doe' || config.eyeMakeup === 'cut_crease'
        ? 0.015
        : 0.011;
    const wingLift = hasWing ? 0.032 : 0.008;
    const activeLinerMat =
      config.eyeMakeup === 'neon_liner'
        ? trackMat(
            new THREE.MeshStandardMaterial({
              color: '#22d3ee',
              emissive: '#06b6d4',
              emissiveIntensity: 0.85,
              roughness: 0.3,
            })
          )
        : lashMat;
    const lashGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-side * 0.092 * eyeScaleX, 0.01, 0.048),
          new THREE.Vector3(0, 0.068 * eyeScaleY, 0.072),
          new THREE.Vector3(side * (hasWing ? 0.125 : 0.105) * eyeScaleX, 0.015 + wingLift, 0.034),
        ],
        lashThick,
        8,
        14
      )
    );
    eyePivot.add(new THREE.Mesh(lashGeo, activeLinerMat));

    if (config.eyeMakeup === 'kohl_kajal') {
      const lowerLinerGeo = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(-side * 0.08 * eyeScaleX, -0.02, 0.05),
            new THREE.Vector3(0, -0.056 * eyeScaleY, 0.072),
            new THREE.Vector3(side * 0.088 * eyeScaleX, -0.016, 0.044),
          ],
          0.01,
          8,
          12
        )
      );
      eyePivot.add(new THREE.Mesh(lowerLinerGeo, lashMat));
    }

    headGroup.add(eyePivot);
    return lid;
  };

  if (eyeStyle === 'heart') {
    makeEye(-1, false, false, true);
    makeEye(1, false, false, true);
  } else if (eyeStyle === 'laugh' || eyeStyle === 'soft' || eyeStyle === 'sleepy') {
    makeEye(-1, true, false, false);
    makeEye(1, true, false, false);
  } else if (eyeStyle === 'wink') {
    leftLid = makeEye(-1, false, false, false);
    makeEye(1, true, false, false);
  } else {
    const isWide = eyeStyle === 'shock';
    leftLid = makeEye(-1, false, isWide, false);
    rightLid = makeEye(1, false, isWide, false);
  }

  // 5. Sleek Eyebrows (Hugging the brow surface at y = 0.195..0.215)
  ([-1, 1] as const).forEach((side) => {
    const archY =
      config.eyebrowStyle === 'high_arch'
        ? 0.052
        : config.eyebrowStyle === 'arched'
        ? 0.038
        : config.eyebrowStyle === 'straight'
        ? 0.004
        : config.eyebrowStyle === 'soft'
        ? 0.012
        : 0.022;
    const wThick =
      config.eyebrowStyle === 'thick_bushy'
        ? 0.031
        : config.eyebrowStyle === 'bold' || config.eyebrowStyle === 'feathered'
        ? 0.024
        : config.eyebrowStyle === 'soft'
        ? 0.014
        : 0.018;

    if (config.eyebrowStyle === 'slit' && side === 1) {
      const b1 = trackGeo(
        createSweptHairLock(
          [new THREE.Vector3(0.095, 0.192, 0.542), new THREE.Vector3(0.195, 0.215, 0.53)],
          wThick,
          wThick * 0.85,
          0.012,
          0.01,
          8,
          8
        )
      );
      const b2 = trackGeo(
        createSweptHairLock(
          [new THREE.Vector3(0.235, 0.212, 0.515), new THREE.Vector3(0.31, 0.185, 0.48)],
          wThick * 0.85,
          wThick * 0.45,
          0.01,
          0.007,
          8,
          8
        )
      );
      headGroup.add(new THREE.Mesh(b1, hairDarkMat), new THREE.Mesh(b2, hairDarkMat));
    } else {
      const browGeo = trackGeo(
        createSweptHairLock(
          [
            new THREE.Vector3(side * 0.095, 0.19, 0.544),
            new THREE.Vector3(side * 0.2, 0.194 + archY, 0.53),
            new THREE.Vector3(side * 0.31, 0.178, 0.48),
          ],
          wThick,
          wThick * 0.45,
          0.012,
          0.007,
          12,
          8
        )
      );
      headGroup.add(new THREE.Mesh(browGeo, hairDarkMat));
    }
  });

  // 6. Clean Sculpted Bitmoji Nose (Smooth bridge fading from glabella -> clean tip)
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.045, 0.568);
  const noseScaleW =
    config.noseStyle === 'wide' || config.noseStyle === 'broad'
      ? 1.24
      : config.noseStyle === 'sharp' || config.noseStyle === 'delicate'
      ? 0.8
      : config.noseStyle === 'roman'
      ? 0.94
      : 1.0;

  const bridgeGeo = trackGeo(
    createSweptHairLock(
      [
        new THREE.Vector3(0, 0.145, -0.03),
        new THREE.Vector3(0, 0.055, config.noseStyle === 'roman' ? 0.038 : 0.022),
        new THREE.Vector3(
          0,
          config.noseStyle === 'upturned' ? 0.002 : -0.008,
          config.noseStyle === 'sharp' || config.noseStyle === 'roman' ? 0.068 : 0.054
        ),
      ],
      0.02 * noseScaleW,
      0.032 * noseScaleW,
      0.015,
      0.03,
      12,
      10,
      new THREE.Vector3(0, 0, -0.5)
    )
  );
  noseGroup.add(new THREE.Mesh(bridgeGeo, skinMat));

  const tipGeo = trackGeo(new THREE.SphereGeometry(0.034 * noseScaleW, 16, 14));
  tipGeo.scale(1.08, config.noseStyle === 'button' || config.noseStyle === 'upturned' ? 0.8 : 0.9, 0.95);
  const tipMesh = new THREE.Mesh(tipGeo, skinMat);
  tipMesh.position.set(
    0,
    config.noseStyle === 'upturned' ? -0.004 : -0.012,
    config.noseStyle === 'sharp' || config.noseStyle === 'roman' ? 0.058 : 0.046
  );
  noseGroup.add(tipMesh);

  if (config.noseStyle !== 'sharp' && config.noseStyle !== 'delicate') {
    ([-1, 1] as const).forEach((side) => {
      const wingGeo = trackGeo(new THREE.SphereGeometry(0.022 * noseScaleW, 12, 10));
      wingGeo.scale(0.95, 0.78, 0.82);
      const wing = new THREE.Mesh(wingGeo, skinMat);
      wing.position.set(side * 0.03 * noseScaleW, -0.02, 0.025);
      noseGroup.add(wing);
    });
  }
  headGroup.add(noseGroup);

  // 7. Expressive Wider Bitmoji Smile & Lips
  const activeMouth = mouthStyle === 'default' ? config.mouthDefault : mouthStyle;
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.215, 0.548);

  const lipFull = activeMouth === 'full' ? 1.28 : 1.0;
  if (
    activeMouth === 'grin' ||
    activeMouth === 'wide_smile' ||
    activeMouth === 'vamp_fangs' ||
    activeMouth === 'laugh' ||
    activeMouth === 'tongue'
  ) {
    const innerGeo = trackGeo(
      new THREE.SphereGeometry(
        activeMouth === 'wide_smile' ? 0.16 : 0.145,
        18,
        12,
        0,
        Math.PI,
        Math.PI * 0.45,
        Math.PI * 0.52
      )
    );
    innerGeo.scale(1.16, 0.76, 0.34);
    const innerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5b1116', roughness: 0.75 }));
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = Math.PI;
    inner.position.set(0, 0.008, -0.004);
    mouthGroup.add(inner);

    const teethGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.11, 0.015, 0.01),
          new THREE.Vector3(0, 0.006, 0.035),
          new THREE.Vector3(0.11, 0.015, 0.01),
        ],
        0.018,
        8,
        12
      )
    );
    mouthGroup.add(new THREE.Mesh(teethGeo, whiteTrimMat));

    if (activeMouth === 'vamp_fangs') {
      ([-0.068, 0.068] as const).forEach((fx) => {
        const fangGeo = trackGeo(new THREE.ConeGeometry(0.015, 0.038, 10));
        fangGeo.rotateX(Math.PI);
        const fang = new THREE.Mesh(fangGeo, whiteTrimMat);
        fang.position.set(fx, -0.012, 0.032);
        mouthGroup.add(fang);
      });
    }

    if (activeMouth === 'tongue') {
      const tongueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 }));
      const tongueGeo = trackGeo(new THREE.SphereGeometry(0.056, 16, 14));
      tongueGeo.scale(1.05, 1.35, 0.65);
      const tongue = new THREE.Mesh(tongueGeo, tongueMat);
      tongue.position.set(0, -0.042, 0.042);
      tongue.rotation.x = 0.25;
      mouthGroup.add(tongue);
    } else {
      const lowerLipGeo = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(-0.14, 0.02, -0.01),
            new THREE.Vector3(0, -0.056, 0.034),
            new THREE.Vector3(0.14, 0.02, -0.01),
          ],
          0.016,
          8,
          14
        )
      );
      mouthGroup.add(new THREE.Mesh(lowerLipGeo, lipMat));
    }
  } else if (activeMouth === 'o' || activeMouth === 'kiss' || activeMouth === 'whistle') {
    const rad = activeMouth === 'kiss' ? 0.038 : activeMouth === 'whistle' ? 0.03 : 0.044;
    const oGeo = trackGeo(
      new THREE.TorusGeometry(rad, activeMouth === 'kiss' ? 0.024 : 0.018, 12, 24)
    );
    const oMesh = new THREE.Mesh(oGeo, lipMat);
    oMesh.position.set(0, -0.005, activeMouth === 'kiss' ? 0.028 : 0.016);
    mouthGroup.add(oMesh);
  } else if (activeMouth === 'cat_mouth') {
    ([-1, 1] as const).forEach((side) => {
      const lobe = trackGeo(
        createTubeStroke(
          [
            new THREE.Vector3(0, 0.008, 0.032),
            new THREE.Vector3(side * 0.055, -0.016, 0.026),
            new THREE.Vector3(side * 0.11, 0.012, 0.005),
          ],
          0.013,
          8,
          12
        )
      );
      mouthGroup.add(new THREE.Mesh(lobe, lipMat));
    });
  } else if (activeMouth === 'pout') {
    const upperGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.092, 0.0, 0.005),
          new THREE.Vector3(-0.03, 0.016, 0.032),
          new THREE.Vector3(0, 0.008, 0.036),
          new THREE.Vector3(0.03, 0.016, 0.032),
          new THREE.Vector3(0.092, 0.0, 0.005),
        ],
        0.015,
        8,
        14
      )
    );
    const lowerGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.08, -0.01, 0.008),
          new THREE.Vector3(0, -0.024, 0.038),
          new THREE.Vector3(0.08, -0.01, 0.008),
        ],
        0.02,
        8,
        12
      )
    );
    mouthGroup.add(new THREE.Mesh(upperGeo, lipMat), new THREE.Mesh(lowerGeo, lipMat));
  } else if (activeMouth === 'smirk') {
    const smirkGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.095, -0.006, 0.004),
          new THREE.Vector3(0.02, -0.012, 0.026),
          new THREE.Vector3(0.14, 0.03, -0.008),
        ],
        0.014,
        8,
        14
      )
    );
    mouthGroup.add(new THREE.Mesh(smirkGeo, lipMat));
  } else if (activeMouth === 'chill') {
    const chillGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.105, 0.0, 0.004),
          new THREE.Vector3(0, -0.008, 0.026),
          new THREE.Vector3(0.105, 0.0, 0.004),
        ],
        0.014,
        8,
        12
      )
    );
    mouthGroup.add(new THREE.Mesh(chillGeo, lipMat));
  } else {
    // Classic warm wider Bitmoji smile hugging lower face curve
    const upperGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.145, 0.024, -0.016),
          new THREE.Vector3(-0.04, 0.01, 0.02),
          new THREE.Vector3(0, 0.0, 0.026),
          new THREE.Vector3(0.04, 0.01, 0.02),
          new THREE.Vector3(0.145, 0.024, -0.016),
        ],
        0.011 * lipFull,
        8,
        16
      )
    );
    const lowerGeo = trackGeo(
      createTubeStroke(
        [
          new THREE.Vector3(-0.13, 0.018, -0.012),
          new THREE.Vector3(0, -0.026, 0.024),
          new THREE.Vector3(0.13, 0.018, -0.012),
        ],
        0.015 * lipFull,
        8,
        14
      )
    );
    mouthGroup.add(new THREE.Mesh(upperGeo, lipMat), new THREE.Mesh(lowerGeo, lipMat));
  }
  headGroup.add(mouthGroup);

  // 8. Sculpted Facial Hair
  if (config.facialHair !== 'none' && config.facialHair !== 'stubble') {
    if (
      config.facialHair === 'full_beard' ||
      config.facialHair === 'boxed_beard' ||
      config.facialHair === 'lumberjack'
    ) {
      const beardGeo = trackGeo(
        new THREE.SphereGeometry(0.59, 36, 24, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4)
      );
      beardGeo.scale(
        0.95,
        config.facialHair === 'lumberjack' ? 1.32 : 1.13,
        config.facialHair === 'lumberjack' ? 1.04 : 0.96
      );
      const beard = new THREE.Mesh(beardGeo, hairDarkMat);
      beard.position.set(0, config.facialHair === 'lumberjack' ? -0.09 : -0.025, 0.01);
      beard.castShadow = true;
      headGroup.add(beard);
    } else if (config.facialHair === 'chin_strap') {
      const strapGeo = trackGeo(
        createSweptHairLock(
          [
            new THREE.Vector3(-0.46, -0.06, 0.2),
            new THREE.Vector3(-0.34, -0.44, 0.32),
            new THREE.Vector3(0, -0.57, 0.38),
            new THREE.Vector3(0.34, -0.44, 0.32),
            new THREE.Vector3(0.46, -0.06, 0.2),
          ],
          0.03,
          0.03,
          0.018,
          0.018,
          20,
          10
        )
      );
      headGroup.add(new THREE.Mesh(strapGeo, hairDarkMat));
    } else if (config.facialHair === 'goatee' || config.facialHair === 'anchor') {
      const goatGeo = trackGeo(
        createSweptHairLock(
          [
            new THREE.Vector3(0, -0.32, 0.48),
            new THREE.Vector3(0, -0.46, 0.43),
            new THREE.Vector3(0, -0.6, 0.25),
          ],
          config.facialHair === 'anchor' ? 0.08 : 0.1,
          0.055,
          0.04,
          0.025,
          12,
          10
        )
      );
      headGroup.add(new THREE.Mesh(goatGeo, hairDarkMat));
    } else if (config.facialHair === 'soul_patch') {
      const patchGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.11, 10));
      patchGeo.rotateX(Math.PI);
      const patch = new THREE.Mesh(patchGeo, hairDarkMat);
      patch.position.set(0, -0.33, 0.505);
      headGroup.add(patch);
    }

    if (
      config.facialHair === 'moustache' ||
      config.facialHair === 'handlebar' ||
      config.facialHair === 'walrus' ||
      config.facialHair === 'goatee' ||
      config.facialHair === 'anchor' ||
      config.facialHair === 'full_beard' ||
      config.facialHair === 'boxed_beard' ||
      config.facialHair === 'lumberjack'
    ) {
      ([-1, 1] as const).forEach((side) => {
        const stachePts =
          config.facialHair === 'handlebar'
            ? [
                new THREE.Vector3(0, -0.142, 0.562),
                new THREE.Vector3(side * 0.08, -0.142, 0.545),
                new THREE.Vector3(side * 0.148, -0.165, 0.49),
                new THREE.Vector3(side * 0.19, -0.132, 0.46),
              ]
            : config.facialHair === 'walrus'
            ? [
                new THREE.Vector3(0, -0.14, 0.566),
                new THREE.Vector3(side * 0.08, -0.16, 0.545),
                new THREE.Vector3(side * 0.16, -0.22, 0.49),
              ]
            : [
                new THREE.Vector3(0, -0.142, 0.562),
                new THREE.Vector3(side * 0.072, -0.138, 0.548),
                new THREE.Vector3(side * 0.142, -0.17, 0.495),
              ];
        const stacheSide = trackGeo(
          createSweptHairLock(
            stachePts,
            config.facialHair === 'walrus' ? 0.036 : 0.024,
            config.facialHair === 'walrus' ? 0.02 : 0.011,
            0.014,
            0.008,
            12,
            8
          )
        );
        headGroup.add(new THREE.Mesh(stacheSide, hairDarkMat));
      });
    }
  }

  // 9. Sculpted Bitmoji Hairstyles (Full-Coverage Hairline Cap + Clean Non-Poking Silhouette)
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  if (config.hairStyle === 'turban') {
    const turbGeo = trackGeo(new THREE.SphereGeometry(0.64, 36, 24));
    turbGeo.scale(1.0, 0.9, 1.01);
    const turb = new THREE.Mesh(turbGeo, outfitMat);
    turb.position.set(0, 0.3, -0.02);
    turb.castShadow = true;
    hairGroup.add(turb);

    const wrapGeo = trackGeo(new THREE.TorusGeometry(0.52, 0.1, 16, 40));
    const wrap1 = new THREE.Mesh(wrapGeo, outfitDarkMat);
    wrap1.rotation.set(Math.PI * 0.44, 0.24, 0);
    wrap1.position.set(0, 0.32, 0.04);
    const wrap2 = new THREE.Mesh(wrapGeo, outfitMat);
    wrap2.rotation.set(Math.PI * 0.44, -0.24, 0);
    wrap2.position.set(0, 0.35, 0.03);
    hairGroup.add(wrap1, wrap2);

    const jewel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.056, 0)), goldMetalMat);
    jewel.position.set(0, 0.47, 0.58);
    hairGroup.add(jewel);
  } else if (config.hairStyle === 'hijab') {
    const cowlGeo = trackGeo(new THREE.SphereGeometry(0.65, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.85));
    cowlGeo.scale(1.01, 1.15, 1.04);
    const cowl = new THREE.Mesh(cowlGeo, outfitMat);
    cowl.position.set(0, 0.04, -0.09);
    cowl.castShadow = true;
    hairGroup.add(cowl);

    const drapeGeo = trackGeo(new THREE.CylinderGeometry(0.4, 0.54, 0.48, 28));
    drapeGeo.scale(1.0, 1, 0.82);
    const drape = new THREE.Mesh(drapeGeo, outfitDarkMat);
    drape.position.set(0, -0.45, -0.06);
    hairGroup.add(drape);
  } else {
    // Full mathematical cranial cap — 0 bald spots, 0 covered eyes, 0 lower cheek whiskers!
    const capThickness = config.hairStyle === 'buzz' || config.hairStyle === 'low_fade' ? 1.022 : 1.055;
    const capGeo = trackGeo(buildSculptedHairCapGeometry(config.faceShape, capThickness));
    const cap = new THREE.Mesh(capGeo, hairMat);
    cap.castShadow = true;
    hairGroup.add(cap);

    const addLock = (
      pts: THREE.Vector3[],
      w0: number,
      w1: number,
      t0: number,
      t1: number,
      mat: THREE.Material = hairMat
    ) => {
      const mesh = new THREE.Mesh(trackGeo(createSweptHairLock(pts, w0, w1, t0, t1, 18, 10)), mat);
      mesh.castShadow = true;
      hairGroup.add(mesh);
    };

    if (
      config.hairStyle === 'pompadour' ||
      config.hairStyle === 'undercut' ||
      config.hairStyle === 'messy_quiff'
    ) {
      addLock(
        [
          new THREE.Vector3(-0.08, 0.38, 0.48),
          new THREE.Vector3(0.0, 0.66, 0.42),
          new THREE.Vector3(0.04, 0.78, 0.08),
          new THREE.Vector3(0.02, 0.66, -0.34),
        ],
        0.2,
        0.16,
        0.085,
        0.06
      );
      addLock(
        [
          new THREE.Vector3(-0.24, 0.35, 0.4),
          new THREE.Vector3(-0.16, 0.6, 0.3),
          new THREE.Vector3(-0.12, 0.65, -0.15),
        ],
        0.14,
        0.1,
        0.065,
        0.045,
        hairHighlightMat
      );
      if (config.hairStyle === 'pompadour') {
        addLock(
          [
            new THREE.Vector3(0.24, 0.35, 0.4),
            new THREE.Vector3(0.2, 0.58, 0.28),
            new THREE.Vector3(0.16, 0.63, -0.16),
          ],
          0.14,
          0.1,
          0.065,
          0.045
        );
      }
    } else if (config.hairStyle === 'side_part' || config.hairStyle === 'pixie') {
      addLock(
        [
          new THREE.Vector3(-0.34, 0.52, 0.3),
          new THREE.Vector3(-0.02, 0.44, 0.49),
          new THREE.Vector3(0.36, 0.32, 0.36),
          new THREE.Vector3(0.48, 0.16, 0.14),
        ],
        0.14,
        0.07,
        0.045,
        0.025
      );
      addLock(
        [
          new THREE.Vector3(-0.26, 0.58, 0.2),
          new THREE.Vector3(0.04, 0.56, 0.36),
          new THREE.Vector3(0.34, 0.42, 0.22),
        ],
        0.12,
        0.06,
        0.04,
        0.022,
        config.hairHighlight !== 'none' ? hairHighlightMat : hairMat
      );
    } else if (config.hairStyle === 'curtain') {
      ([-1, 1] as const).forEach((side) => {
        addLock(
          [
            new THREE.Vector3(side * 0.02, 0.58, 0.36),
            new THREE.Vector3(side * 0.22, 0.42, 0.49),
            new THREE.Vector3(side * 0.44, 0.2, 0.34),
            new THREE.Vector3(side * 0.5, 0.0, 0.16),
          ],
          0.14,
          0.06,
          0.045,
          0.025
        );
        addLock(
          [
            new THREE.Vector3(side * 0.06, 0.56, 0.22),
            new THREE.Vector3(side * 0.36, 0.38, 0.3),
            new THREE.Vector3(side * 0.52, 0.1, 0.14),
          ],
          0.12,
          0.055,
          0.04,
          0.022,
          side === -1 ? hairHighlightMat : hairMat
        );
      });
    } else if (config.hairStyle === 'spiky' || config.hairStyle === 'mohawk') {
      const spikeRoutes: [THREE.Vector3[], boolean][] =
        config.hairStyle === 'mohawk'
          ? [
              [[new THREE.Vector3(0, 0.52, 0.34), new THREE.Vector3(0, 0.84, 0.3), new THREE.Vector3(0, 0.96, 0.14)], true],
              [[new THREE.Vector3(0, 0.58, 0.06), new THREE.Vector3(0, 0.86, 0.02), new THREE.Vector3(0, 0.94, -0.14)], false],
              [[new THREE.Vector3(0, 0.48, -0.22), new THREE.Vector3(0, 0.7, -0.34), new THREE.Vector3(0, 0.74, -0.46)], false],
            ]
          : [
              [[new THREE.Vector3(0, 0.56, 0.22), new THREE.Vector3(0, 0.78, 0.24), new THREE.Vector3(0, 0.92, 0.12)], true],
              [[new THREE.Vector3(-0.18, 0.54, 0.2), new THREE.Vector3(-0.26, 0.74, 0.2), new THREE.Vector3(-0.32, 0.86, 0.08)], false],
              [[new THREE.Vector3(0.18, 0.54, 0.2), new THREE.Vector3(0.26, 0.74, 0.2), new THREE.Vector3(0.32, 0.86, 0.08)], false],
              [[new THREE.Vector3(-0.34, 0.42, 0.15), new THREE.Vector3(-0.46, 0.58, 0.1), new THREE.Vector3(-0.54, 0.66, -0.02)], false],
              [[new THREE.Vector3(0.34, 0.42, 0.15), new THREE.Vector3(0.46, 0.58, 0.1), new THREE.Vector3(0.54, 0.66, -0.02)], false],
            ];
      spikeRoutes.forEach(([pts, isHL]) => {
        addLock(pts, 0.13, 0.02, 0.055, 0.014, isHL ? hairHighlightMat : hairMat);
      });
    } else if (config.hairStyle === 'curly' || config.hairStyle === 'afro') {
      // Sculpted curly/afro top & back cloud strictly clearing the front face
      const radiusScale = config.hairStyle === 'afro' ? 0.8 : 0.64;
      const crownGeo = trackGeo(new THREE.IcosahedronGeometry(radiusScale, 4));
      const cPos = crownGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const vx = cPos.getX(i);
        const vy = cPos.getY(i);
        const vz = cPos.getZ(i);
        const curlWave = 0.048 * Math.sin(vx * 14 + vy * 12) * Math.cos(vz * 13);
        const isFrontFace = vz > 0.06 && vy < 0.28;
        const scale = isFrontFace ? 0.68 : 1.05 + curlWave;
        cPos.setXYZ(i, vx * scale, vy * scale + (config.hairStyle === 'afro' ? 0.2 : 0.16), vz * scale - 0.08);
      }
      crownGeo.computeVertexNormals();
      const crown = new THREE.Mesh(crownGeo, hairMat);
      crown.castShadow = true;
      hairGroup.add(crown);
    } else if (
      config.hairStyle === 'long' ||
      config.hairStyle === 'wavy' ||
      config.hairStyle === 'bob' ||
      config.hairStyle === 'wolf_cut' ||
      config.hairStyle === 'shoulder_shag' ||
      config.hairStyle === 'mullet' ||
      config.hairStyle === 'bangs_long' ||
      config.hairStyle === 'half_up'
    ) {
      const dropY =
        config.hairStyle === 'long' || config.hairStyle === 'bangs_long'
          ? -0.9
          : config.hairStyle === 'wavy' || config.hairStyle === 'half_up'
          ? -0.66
          : config.hairStyle === 'wolf_cut' || config.hairStyle === 'mullet'
          ? -0.52
          : -0.32;
      const spreadX =
        config.hairStyle === 'wavy' || config.hairStyle === 'wolf_cut' ? 0.54 : 0.46;
      [-0.4, -0.2, 0, 0.2, 0.4].forEach((bx, idx) => {
        const waveOut = config.hairStyle === 'wavy' || config.hairStyle === 'wolf_cut' ? (idx % 2 === 0 ? 0.07 : -0.05) : 0;
        addLock(
          [
            new THREE.Vector3(bx * 0.72, 0.52, -0.2),
            new THREE.Vector3(bx * 1.04, 0.1, -0.54),
            new THREE.Vector3(bx * 1.1 + waveOut, dropY * 0.55, -0.52),
            new THREE.Vector3(bx * 1.15, dropY, -0.36),
          ],
          0.21,
          0.11,
          0.075,
          0.035,
          idx === 2 ? hairMat : hairDarkMat
        );
      });
      if (config.hairStyle !== 'mullet') {
        ([-1, 1] as const).forEach((side) => {
          addLock(
            [
              new THREE.Vector3(side * 0.06, 0.58, 0.34),
              new THREE.Vector3(side * 0.44, 0.3, 0.34),
              new THREE.Vector3(side * spreadX, dropY * 0.42, 0.14),
              new THREE.Vector3(side * (spreadX + 0.03), dropY * 0.85, 0.0),
            ],
            0.13,
            0.065,
            0.048,
            0.028
          );
        });
      }
      if (config.hairStyle === 'half_up') {
        const bun = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.09, 14, 28)), hairMat);
        bun.position.set(0, 0.76, -0.14);
        bun.rotation.x = Math.PI * 0.46;
        hairGroup.add(bun);
      } else if (config.hairStyle === 'bangs_long') {
        addLock(
          [
            new THREE.Vector3(-0.36, 0.38, 0.38),
            new THREE.Vector3(0, 0.38, 0.54),
            new THREE.Vector3(0.36, 0.38, 0.38),
          ],
          0.13,
          0.13,
          0.04,
          0.04
        );
      }
    } else if (config.hairStyle === 'ponytail') {
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.13, 0.028, 10, 24)), outfitMat);
      band.position.set(0, 0.42, -0.54);
      band.rotation.x = Math.PI * 0.36;
      hairGroup.add(band);

      addLock(
        [
          new THREE.Vector3(0, 0.42, -0.54),
          new THREE.Vector3(0.15, 0.22, -0.76),
          new THREE.Vector3(0.22, -0.2, -0.74),
          new THREE.Vector3(0.16, -0.66, -0.6),
        ],
        0.15,
        0.065,
        0.095,
        0.04,
        hairDarkMat
      );
    } else if (config.hairStyle === 'bun') {
      const bun = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.17, 0.11, 16, 32)), hairMat);
      bun.position.set(0, 0.78, -0.14);
      bun.rotation.x = Math.PI * 0.46;
      bun.castShadow = true;
      hairGroup.add(bun);

      const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 18, 14)), hairDarkMat);
      core.position.set(0, 0.78, -0.14);
      hairGroup.add(core);
    } else if (config.hairStyle === 'twin_buns') {
      ([-1, 1] as const).forEach((side) => {
        const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.21, 22, 18)), hairMat);
        bun.position.set(side * 0.44, 0.66, -0.05);
        bun.castShadow = true;
        hairGroup.add(bun);

        const tie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.17, 0.024, 10, 24)), outfitMat);
        tie.position.set(side * 0.38, 0.56, -0.04);
        tie.rotation.z = side * 0.65;
        tie.rotation.x = Math.PI * 0.45;
        hairGroup.add(tie);
      });
    } else if (
      config.hairStyle === 'braids' ||
      config.hairStyle === 'french_braids' ||
      config.hairStyle === 'dreads'
    ) {
      ([-1, 1] as const).forEach((side) => {
        [0.04, 0.2].forEach((zOff) => {
          for (let i = 0; i < 6; i++) {
            const bead = new THREE.Mesh(
              trackGeo(
                new THREE.SphereGeometry(
                  (config.hairStyle === 'dreads' ? 0.095 : 0.084) - i * 0.007,
                  14,
                  12
                )
              ),
              i === 5 ? hairHighlightMat : hairDarkMat
            );
            bead.position.set(
              side * (0.54 + i * 0.014),
              0.08 - i * 0.145,
              -0.16 + zOff - i * 0.01
            );
            bead.castShadow = true;
            hairGroup.add(bead);
          }
        });
      });
    } else if (
      config.hairStyle === 'short' ||
      config.hairStyle === 'fade' ||
      config.hairStyle === 'low_fade'
    ) {
      // Sleek textured side-swept top crop sitting neatly along upper forehead (y >= 0.30)
      addLock(
        [
          new THREE.Vector3(-0.34, 0.42, 0.32),
          new THREE.Vector3(-0.08, 0.49, 0.48),
          new THREE.Vector3(0.24, 0.44, 0.43),
        ],
        0.13,
        0.09,
        0.036,
        0.026
      );
      addLock(
        [
          new THREE.Vector3(-0.26, 0.54, 0.22),
          new THREE.Vector3(0.02, 0.61, 0.32),
          new THREE.Vector3(0.3, 0.52, 0.25),
        ],
        0.14,
        0.09,
        0.036,
        0.026,
        config.hairHighlight !== 'none' ? hairHighlightMat : hairMat
      );
    }
  }

  // 10. 3D Eyewear
  if (config.eyewear !== 'none') {
    const eyewearGroup = new THREE.Group();
    eyewearGroup.position.set(0, 0.05, 0.615);
    headGroup.add(eyewearGroup);

    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(
          config.eyewear === 'aviator' ||
          config.eyewear === 'monocle' ||
          config.eyewear === 'tinted_amber'
            ? '#fbbf24'
            : config.eyewear === 'rimless'
            ? '#cbd5e1'
            : config.eyewear === 'heart_shades'
            ? '#f43f5e'
            : config.eyewear === 'visor' || config.eyewear === 'cyber_goggles'
            ? '#22d3ee'
            : '#18181b'
        ),
        roughness: 0.35,
        metalness:
          config.eyewear === 'aviator' ||
          config.eyewear === 'monocle' ||
          config.eyewear === 'rimless' ||
          config.eyewear === 'tinted_amber'
            ? 0.85
            : 0.2,
      })
    );

    const isDark =
      config.eyewear === 'shades' ||
      config.eyewear === 'aviator' ||
      config.eyewear === 'wayfarer' ||
      config.eyewear === 'cat_eye' ||
      config.eyewear === 'heart_shades';
    const lensMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(
          config.eyewear === 'visor' || config.eyewear === 'cyber_goggles'
            ? '#06b6d4'
            : config.eyewear === 'tinted_amber'
            ? '#f59e0b'
            : config.eyewear === 'heart_shades'
            ? '#e11d48'
            : isDark
            ? '#09090b'
            : '#ffffff'
        ),
        roughness: 0.06,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity:
          config.eyewear === 'visor' || config.eyewear === 'cyber_goggles'
            ? 0.52
            : config.eyewear === 'tinted_amber'
            ? 0.62
            : config.eyewear === 'heart_shades'
            ? 0.78
            : isDark
            ? 0.84
            : 0.14,
      })
    );

    if (config.eyewear === 'visor' || config.eyewear === 'cyber_goggles') {
      const visorGeo = trackGeo(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 32, 1, true, -0.75, 1.5));
      const visor = new THREE.Mesh(visorGeo, lensMat);
      visor.position.set(0, 0, -0.58);
      eyewearGroup.add(visor);
    } else if (config.eyewear === 'monocle') {
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.132, 0.016, 12, 28)), frameMat);
      ring.position.set(0.195, 0, 0);
      const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.128, 24)), lensMat);
      lens.position.set(0.195, 0, -0.004);
      const chain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.42, 0.008)), frameMat);
      chain.position.set(0.325, -0.22, -0.04);
      eyewearGroup.add(ring, lens, chain);
    } else {
      const buildHollowSquareRimGeo = (w: number, h: number, r: number, border: number) => {
        const outer = new THREE.Shape();
        const hw = w / 2;
        const hh = h / 2;
        outer.moveTo(-hw + r, -hh);
        outer.lineTo(hw - r, -hh);
        outer.quadraticCurveTo(hw, -hh, hw, -hh + r);
        outer.lineTo(hw, hh - r);
        outer.quadraticCurveTo(hw, hh, hw - r, hh);
        outer.lineTo(-hw + r, hh);
        outer.quadraticCurveTo(-hw, hh, -hw, hh - r);
        outer.lineTo(-hw, -hh + r);
        outer.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

        const hole = new THREE.Path();
        const iw = hw - border;
        const ih = hh - border;
        const ir = Math.max(0.01, r - border * 0.5);
        hole.moveTo(-iw + ir, -ih);
        hole.lineTo(iw - ir, -ih);
        hole.quadraticCurveTo(iw, -ih, iw, -ih + ir);
        hole.lineTo(iw, ih - ir);
        hole.quadraticCurveTo(iw, ih, iw - ir, ih);
        hole.lineTo(-iw + ir, ih);
        hole.quadraticCurveTo(-iw, ih, -iw, ih - ir);
        hole.lineTo(-iw, -ih + ir);
        hole.quadraticCurveTo(-iw, -ih, -iw + ir, -ih);
        outer.holes.push(hole);

        const extrude = new THREE.ExtrudeGeometry(outer, {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.004,
          bevelSegments: 2,
          curveSegments: 10,
        });
        extrude.center();
        return extrude;
      };

      const buildHeartGeo = (scale: number) => {
        const s = new THREE.Shape();
        s.moveTo(0, -0.095 * scale);
        s.bezierCurveTo(-0.14 * scale, 0.0, -0.09 * scale, 0.115 * scale, 0, 0.045 * scale);
        s.bezierCurveTo(0.09 * scale, 0.115 * scale, 0.14 * scale, 0.0, 0, -0.095 * scale);
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 14 });
        geo.center();
        return geo;
      };

      ([-1, 1] as const).forEach((side) => {
        const lx = side * 0.195;
        if (config.eyewear === 'round_specs') {
          const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.128, 0.016, 12, 28)), frameMat);
          ring.position.set(lx, 0, 0);
          const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.124, 24)), lensMat);
          lens.position.set(lx, 0, -0.004);
          eyewearGroup.add(ring, lens);
        } else if (config.eyewear === 'heart_shades') {
          const heartLens = new THREE.Mesh(trackGeo(buildHeartGeo(1.05)), lensMat);
          heartLens.position.set(lx, 0, 0);
          eyewearGroup.add(heartLens);
        } else {
          const rimGeo = trackGeo(buildHollowSquareRimGeo(0.255, 0.175, 0.048, 0.022));
          const frame = new THREE.Mesh(rimGeo, frameMat);
          frame.position.set(lx, 0, 0);
          const lens = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.215, 0.135)), lensMat);
          lens.position.set(lx, 0, -0.002);
          if (config.eyewear === 'cat_eye') {
            frame.rotation.z = side * 0.14;
            lens.rotation.z = side * 0.14;
          }
          eyewearGroup.add(frame, lens);
        }
        const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.02, 0.56)), frameMat);
        arm.position.set(side * 0.325, 0.02, -0.28);
        eyewearGroup.add(arm);
      });
      const bridge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8)), frameMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.024, 0);
      eyewearGroup.add(bridge);
    }
  }

  // 11. Headwear & Studio Accessories
  let haloMesh: THREE.Mesh | null = null;
  if (config.accessory === 'halo') {
    const haloGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.036, 16, 48));
    const haloMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#facc15',
        emissiveIntensity: 1.1,
        roughness: 0.25,
        metalness: 0.8,
      })
    );
    haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.set(0, 0.94, 0);
    headGroup.add(haloMesh);
  } else if (config.accessory === 'crown' || config.accessory === 'tiara') {
    const crownGroup = new THREE.Group();
    const isTiara = config.accessory === 'tiara';
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.2, metalness: 0.92 })
    );
    const activeMat = isTiara ? silverMat : goldMetalMat;
    crownGroup.position.set(0, isTiara ? 0.68 : 0.72, isTiara ? 0.08 : 0.02);
    crownGroup.add(
      new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            isTiara ? 0.24 : 0.28,
            isTiara ? 0.22 : 0.26,
            isTiara ? 0.06 : 0.12,
            24,
            1,
            true,
            isTiara ? -0.9 : 0,
            isTiara ? 1.8 : Math.PI * 2
          )
        ),
        activeMat
      )
    );
    for (let i = 0; i < (isTiara ? 3 : 6); i++) {
      const ang = isTiara ? (i - 1) * 0.52 : (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(isTiara ? 0.04 : 0.065, isTiara ? 0.15 : 0.18, 10)),
        activeMat
      );
      spike.position.set(Math.sin(ang) * 0.24, isTiara ? 0.09 : 0.12, Math.cos(ang) * 0.24);
      crownGroup.add(spike);
    }
    headGroup.add(crownGroup);
  } else if (config.accessory === 'headphones') {
    const hpBandMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#e879f9', roughness: 0.3, metalness: 0.65 })
    );
    const hpCupMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#701a75', roughness: 0.36, metalness: 0.42 })
    );
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.62, 0.048, 14, 36, Math.PI)), hpBandMat);
    band.position.set(0, 0.08, 0);
    headGroup.add(band);

    ([-1, 1] as const).forEach((side) => {
      const cupGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.11, 24));
      cupGeo.rotateZ(Math.PI / 2);
      const cup = new THREE.Mesh(cupGeo, hpCupMat);
      cup.position.set(side * 0.62, 0.02, -0.02);
      cup.castShadow = true;
      headGroup.add(cup);
    });
  } else if (config.accessory === 'bandana') {
    const bandGeo = trackGeo(new THREE.CylinderGeometry(0.585, 0.585, 0.14, 36, 1, true));
    bandGeo.scale(0.95, 1, 0.99);
    const band = new THREE.Mesh(bandGeo, outfitMat);
    band.position.set(0, 0.32, 0);
    band.rotation.x = 0.18;
    headGroup.add(band);
  } else if (config.accessory === 'cat_ears') {
    const earPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.58 }));
    ([-1, 1] as const).forEach((side) => {
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 0.34, 12)), earPinkMat);
      cone.position.set(side * 0.34, 0.72, 0.02);
      cone.rotation.z = side * -0.28;
      cone.castShadow = true;
      headGroup.add(cone);
    });
  } else if (config.accessory === 'devil_horns') {
    const hornMat = trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.18 }));
    ([-1, 1] as const).forEach((side) => {
      const hornGeo = trackGeo(
        createSweptHairLock(
          [
            new THREE.Vector3(side * 0.24, 0.54, 0.22),
            new THREE.Vector3(side * 0.3, 0.74, 0.26),
            new THREE.Vector3(side * 0.24, 0.92, 0.18),
          ],
          0.072,
          0.012,
          0.072,
          0.012,
          14,
          10
        )
      );
      headGroup.add(new THREE.Mesh(hornGeo, hornMat));
    });
  } else if (config.accessory === 'cap') {
    const capMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.78 }));
    const brimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.72 }));
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.62, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.46)),
      capMat
    );
    dome.position.set(0, 0.28, -0.02);
    dome.rotation.x = 0.14;
    headGroup.add(dome);

    const brim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.5, 0.52, 0.03, 26, 1, false, -0.9, 1.8)),
      brimMat
    );
    brim.position.set(0, 0.32, 0.34);
    brim.rotation.x = 0.06;
    headGroup.add(brim);
  } else if (config.accessory === 'beanie') {
    const knitMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.88 }));
    const cuffMat = trackMat(new THREE.MeshStandardMaterial({ color: '#be123c', roughness: 0.9 }));
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.63, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      knitMat
    );
    dome.position.set(0, 0.3, -0.02);
    dome.rotation.x = 0.16;
    headGroup.add(dome);

    const cuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.075, 14, 34)), cuffMat);
    cuff.rotation.x = Math.PI * 0.44;
    cuff.position.set(0, 0.32, 0.02);
    headGroup.add(cuff);
  } else if (config.accessory === 'flower') {
    const flowerGroup = new THREE.Group();
    flowerGroup.position.set(0.48, 0.38, 0.24);
    const petalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.55 }));
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const pGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 10));
      pGeo.scale(1, 1, 0.5);
      const petal = new THREE.Mesh(pGeo, petalMat);
      petal.position.set(Math.cos(ang) * 0.065, Math.sin(ang) * 0.065, 0);
      flowerGroup.add(petal);
    }
    flowerGroup.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 12, 10)), goldMetalMat));
    headGroup.add(flowerGroup);
  } else if (config.accessory === 'beret') {
    const beretMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.82 }));
    const beretGeo = trackGeo(new THREE.SphereGeometry(0.64, 30, 18));
    beretGeo.scale(1.06, 0.34, 1.04);
    const beret = new THREE.Mesh(beretGeo, beretMat);
    beret.position.set(0.06, 0.56, -0.02);
    beret.rotation.z = -0.18;
    beret.castShadow = true;
    headGroup.add(beret);

    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 8)), beretMat);
    stem.position.set(0.09, 0.77, -0.02);
    headGroup.add(stem);
  } else if (config.accessory === 'bucket_hat') {
    const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.78 }));
    const hatDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.8 }));
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.62, 0.3, 30)), hatMat);
    crown.position.set(0, 0.54, -0.02);
    crown.castShadow = true;
    headGroup.add(crown);

    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.84, 0.14, 34, 1, true)), hatDarkMat);
    brim.position.set(0, 0.36, 0.0);
    brim.rotation.x = 0.08;
    headGroup.add(brim);
  } else if (config.accessory === 'cowboy') {
    const feltMat = trackMat(new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.84 }));
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.58, 0.36, 28)), feltMat);
    crown.position.set(0, 0.58, -0.02);
    crown.castShadow = true;
    headGroup.add(crown);

    const brim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.7, 0.09, 12, 36)), feltMat);
    brim.rotation.x = Math.PI * 0.48;
    brim.scale.set(1.12, 1.04, 0.55);
    brim.position.set(0, 0.4, 0);
    headGroup.add(brim);
  } else if (config.accessory === 'headband') {
    const bandGeo = trackGeo(new THREE.TorusGeometry(0.59, 0.046, 12, 36));
    const band = new THREE.Mesh(bandGeo, outfitMat);
    band.rotation.x = Math.PI * 0.46;
    band.position.set(0, 0.32, 0.01);
    headGroup.add(band);
  }

  return {
    root,
    torsoGroup,
    headGroup,
    leftShoulderGroup,
    leftElbowGroup,
    rightShoulderGroup,
    rightElbowGroup,
    poseHeartProp,
    leftLid,
    rightLid,
    leftLidRestX: restLidOpenX,
    rightLidRestX: restLidOpenX,
    haloMesh,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
