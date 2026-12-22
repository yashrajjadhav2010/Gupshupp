import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AvatarStickerPreset, normalizeAvatarConfig } from '../../services/avatarStickerService';
import type { AvatarPose, CustomAvatarConfig } from '../../types/avatar';
import { Avatar3DRig, buildAvatar3DRig } from './avatar3dBuilder';

export interface Avatar3DViewportHandle {
  captureSnapshotBlob: (size?: number) => Promise<Blob>;
  resetCamera: () => void;
}

interface Avatar3DViewportProps {
  config: CustomAvatarConfig;
  eyeStyle?: AvatarStickerPreset['eyeStyle'];
  mouthStyle?: AvatarStickerPreset['mouthStyle'];
  pose?: AvatarPose;
  zoomMode?: 'portrait' | 'face';
  interactive?: boolean;
  compact?: boolean;
  className?: string;
}

// Pre-allocated scratch vectors (Zero GC inside render loop)
const _camTargetPos = new THREE.Vector3();
const _orbitTargetGoal = new THREE.Vector3();
const _bgColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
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

function createStudioBackdropTexture(centerHex: string, edgeHex: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.38,
      size * 0.08,
      size * 0.5,
      size * 0.48,
      size * 0.68
    );
    grad.addColorStop(0, centerHex || '#ede9fe');
    grad.addColorStop(1, edgeHex || '#c4b5fd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Avatar3DViewport = forwardRef<Avatar3DViewportHandle, Avatar3DViewportProps>(
  function Avatar3DViewport(
    {
      config,
      eyeStyle = 'default',
      mouthStyle = 'default',
      pose,
      zoomMode = 'portrait',
      interactive = true,
      compact = false,
      className = '',
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const activePose: AvatarPose = pose || config.pose || 'chill';

    const stateRef = useRef<{
      renderer: THREE.WebGLRenderer | null;
      scene: THREE.Scene | null;
      camera: THREE.PerspectiveCamera | null;
      controls: OrbitControls | null;
      rig: Avatar3DRig | null;
      bgTexture: THREE.Texture | null;
      isSoftwareGl: boolean;
      transitioningCamera: boolean;
      zoomMode: 'portrait' | 'face';
      compact: boolean;
      interactive: boolean;
      eyeStyle: AvatarStickerPreset['eyeStyle'];
      pose: AvatarPose;
      resetCameraFlag: boolean;
    }>({
      renderer: null,
      scene: null,
      camera: null,
      controls: null,
      rig: null,
      bgTexture: null,
      isSoftwareGl: false,
      transitioningCamera: false,
      zoomMode,
      compact,
      interactive,
      eyeStyle,
      pose: activePose,
      resetCameraFlag: false,
    });

    stateRef.current.zoomMode = zoomMode;
    stateRef.current.compact = compact;
    stateRef.current.interactive = interactive;
    stateRef.current.eyeStyle = eyeStyle;
    stateRef.current.pose = activePose;

    // Trigger smooth camera glide when zoomMode prop changes
    useEffect(() => {
      stateRef.current.transitioningCamera = true;
    }, [zoomMode]);

    // Sync OrbitControls & pointer pass-through when interactive toggles
    useEffect(() => {
      const st = stateRef.current;
      if (st.controls) {
        st.controls.enabled = interactive;
      }
      if (st.renderer) {
        st.renderer.domElement.style.pointerEvents = interactive ? 'auto' : 'none';
        st.renderer.domElement.style.touchAction = interactive ? 'none' : 'pan-y';
      }
    }, [interactive]);

    useImperativeHandle(ref, () => ({
      resetCamera: () => {
        stateRef.current.resetCameraFlag = true;
        stateRef.current.transitioningCamera = true;
      },
      captureSnapshotBlob: async (size = 640) => {
        const st = stateRef.current;
        if (!st.renderer || !st.scene || !st.camera) {
          throw new Error('3D viewport not ready');
        }
        const renderer = st.renderer;
        const canvas = renderer.domElement;
        const prevW = canvas.clientWidth || 400;
        const prevH = canvas.clientHeight || 400;
        const prevRatio = renderer.getPixelRatio();

        // Render high-res square frame synchronously right before reading pixels
        renderer.setPixelRatio(1);
        renderer.setSize(size, size, false);
        st.camera.aspect = 1;
        st.camera.updateProjectionMatrix();
        renderer.render(st.scene, st.camera);

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('Could not export 3D snapshot'));
          }, 'image/png');
        });

        // Restore interactive viewport sizing
        renderer.setPixelRatio(prevRatio);
        renderer.setSize(prevW, prevH, false);
        st.camera.aspect = Math.max(0.1, prevW / Math.max(1, prevH));
        st.camera.updateProjectionMatrix();
        renderer.render(st.scene, st.camera);

        return blob;
      },
    }));

    // 1. Mount Three.js Scene ONCE inside isolated mountRef
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      stateRef.current.isSoftwareGl = isSoftwareGl;

      const minMountDim = compact ? 56 : 200;
      const width = Math.max(minMountDim, container.clientWidth);
      const height = Math.max(minMountDim, container.clientHeight);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl && !compact;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.pointerEvents = interactive ? 'auto' : 'none';
      renderer.domElement.style.touchAction = interactive ? 'none' : 'pan-y';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const norm = normalizeAvatarConfig(config);
      const initBgTex = createStudioBackdropTexture(norm.bgColor, norm.bgGradientEnd);
      stateRef.current.bgTexture = initBgTex;
      scene.background = initBgTex;
      scene.fog = new THREE.FogExp2(norm.bgGradientEnd || '#c4b5fd', 0.045);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
      if (compact) {
        camera.position.set(0, 0.56, 2.48);
      } else {
        camera.position.set(0, 0.36, 3.25);
      }

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, compact ? 0.48 : 0.18, 0);
      controls.enabled = interactive;
      controls.enablePan = false;
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minPolarAngle = Math.PI * 0.24;
      controls.maxPolarAngle = Math.PI * 0.62;
      controls.minDistance = 1.45;
      controls.maxDistance = 4.4;
      controls.rotateSpeed = 0.85;
      controls.update();

      const onControlStart = () => {
        stateRef.current.transitioningCamera = false;
      };
      controls.addEventListener('start', onControlStart);

      // Soft Snapchat Bitmoji 3-Point Studio Lighting
      const hemiLight = new THREE.HemisphereLight('#f8fafc', '#94a3b8', 1.02);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#fff7ed', 1.45);
      keyLight.position.set(2.3, 3.3, 3.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 2.2;
      keyLight.shadow.camera.bottom = -2.2;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#c084fc', 0.72);
      rimLight.position.set(-2.4, 2.2, -2.5);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.48);
      fillLight.position.set(-2.6, 0.9, 2.3);
      scene.add(fillLight);

      // Initial rig build
      const initialRig = buildAvatar3DRig(config, eyeStyle, mouthStyle, activePose);
      scene.add(initialRig.root);

      stateRef.current.renderer = renderer;
      stateRef.current.scene = scene;
      stateRef.current.camera = camera;
      stateRef.current.controls = controls;
      stateRef.current.rig = initialRig;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const minResizeDim = stateRef.current.compact ? 48 : 120;
        const w = Math.max(minResizeDim, Math.round(entry.contentRect.width));
        const h = Math.max(minResizeDim, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      let disposed = false;
      let frameId = 0;
      const clock = new THREE.Clock();
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl?.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.getElapsedTime();
        const st = stateRef.current;

        // Smooth camera zoom/reset transition
        if (st.transitioningCamera) {
          if (st.zoomMode === 'face') {
            _camTargetPos.set(0, 0.78, st.compact ? 1.82 : 1.92);
            _orbitTargetGoal.set(0, 0.72, st.compact ? 0.06 : 0.08);
          } else {
            _camTargetPos.set(0, st.compact ? 0.56 : 0.36, st.compact ? 2.48 : 3.25);
            _orbitTargetGoal.set(0, st.compact ? 0.48 : 0.18, 0);
          }
          if (st.resetCameraFlag) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 8, dt);
          }
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _orbitTargetGoal.x, 8, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _orbitTargetGoal.y, 8, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _orbitTargetGoal.z, 8, dt);

          if (
            camera.position.distanceTo(_camTargetPos) < 0.025 &&
            controls.target.distanceTo(_orbitTargetGoal) < 0.02
          ) {
            st.transitioningCamera = false;
            st.resetCameraFlag = false;
          }
        }

        // Subtle lifelike 3D avatar pose kinematics & natural blinking
        if (st.rig) {
          const rig = st.rig;
          const motionT = prefersReducedMotion ? 0 : elapsed;
          const poseNow = st.pose;

          let lShX = 0.04;
          let lShY = 0;
          let lShZ = -0.05;
          let lElX = -0.18;
          let lElZ = 0.08;

          let rShX = 0.04;
          let rShY = 0;
          let rShZ = 0.05;
          let rElX = -0.18;
          let rElZ = -0.08;

          let headTiltZ = 0;
          let headTurnY = 0;
          let torsoLeanZ = 0;
          let rootBobY = prefersReducedMotion ? 0 : Math.sin(motionT * 1.7) * 0.012;

          if (poseNow === 'wave') {
            rShX = -0.35;
            rShY = -0.22;
            rShZ = 2.18 + (prefersReducedMotion ? 0 : Math.sin(motionT * 6.0) * 0.16);
            rElX = -0.22;
            rElZ = 0.55 + (prefersReducedMotion ? 0 : Math.sin(motionT * 6.0 - 0.65) * 0.28);
            lShZ = -0.12;
            lElX = -0.26;
            torsoLeanZ = -0.05;
            headTiltZ = 0.09 + (prefersReducedMotion ? 0 : Math.sin(motionT * 3.0) * 0.03);
          } else if (poseNow === 'peace') {
            rShX = -0.78;
            rShY = -0.32;
            rShZ = 1.05;
            rElX = -1.35;
            rElZ = -0.38;
            lShZ = -0.12;
            lElX = -0.24;
            torsoLeanZ = -0.04;
            headTiltZ = -0.09;
            rootBobY = prefersReducedMotion ? 0 : Math.sin(motionT * 2.5) * 0.018;
          } else if (poseNow === 'thumbs_up') {
            rShX = -0.74;
            rShY = -0.18;
            rShZ = 0.48;
            rElX = -1.16 + (prefersReducedMotion ? 0 : Math.sin(motionT * 3.2) * 0.06);
            rElZ = -0.1;
            lShZ = -0.08;
            headTiltZ = 0.05;
          } else if (poseNow === 'heart_hands') {
            lShX = -0.68;
            lShY = 0.22;
            lShZ = -0.58;
            lElX = -1.15;
            lElZ = 0.48;
            rShX = -0.68;
            rShY = -0.22;
            rShZ = 0.58;
            rElX = -1.15;
            rElZ = -0.48;
            headTiltZ = prefersReducedMotion ? 0.04 : Math.sin(motionT * 2.1) * 0.05;
            if (rig.poseHeartProp) {
              const s = prefersReducedMotion ? 1 : 1 + Math.sin(motionT * 4.2) * 0.12;
              rig.poseHeartProp.scale.set(s, s, s);
              rig.poseHeartProp.position.y = 0.12 + (prefersReducedMotion ? 0 : Math.sin(motionT * 2.6) * 0.03);
            }
          } else if (poseNow === 'shrug') {
            const bob = prefersReducedMotion ? 0 : Math.sin(motionT * 3.4) * 0.06;
            lShX = -0.28;
            lShZ = -0.62 - bob;
            lElX = -0.96;
            lElZ = 0.55;
            rShX = -0.28;
            rShZ = 0.62 + bob;
            rElX = -0.96;
            rElZ = -0.55;
            headTiltZ = 0.14;
            torsoLeanZ = -0.03;
          } else if (poseNow === 'flex') {
            lShX = -0.18;
            lShZ = -1.42;
            lElX = -0.25;
            lElZ = -1.48 - (prefersReducedMotion ? 0 : Math.sin(motionT * 3.8) * 0.08);
            rShX = -0.18;
            rShZ = 1.42;
            rElX = -0.25;
            rElZ = 1.48 + (prefersReducedMotion ? 0 : Math.sin(motionT * 3.8) * 0.08);
            headTiltZ = -0.05;
          } else if (poseNow === 'think') {
            rShX = -0.82;
            rShY = -0.45;
            rShZ = 0.54;
            rElX = -1.42;
            rElZ = -0.42;
            lShX = -0.24;
            lShZ = -0.18;
            lElX = -1.05;
            lElZ = 0.62;
            headTiltZ = -0.11;
            headTurnY = 0.14;
          } else if (poseNow === 'selfie') {
            rShX = -1.04;
            rShY = -0.24;
            rShZ = 0.44;
            rElX = -0.46;
            rElZ = 0.14;
            lShX = 0.06;
            lShZ = -0.24;
            lElX = -0.78;
            lElZ = 0.35;
            headTiltZ = 0.1;
            headTurnY = -0.12;
          } else if (poseNow === 'party') {
            const groove = prefersReducedMotion ? 0 : Math.sin(motionT * 4.8) * 0.16;
            lShX = -0.22;
            lShZ = -2.32 + groove;
            lElX = -0.22;
            lElZ = -0.35 - groove * 0.5;
            rShX = -0.22;
            rShZ = 2.32 + groove;
            rElX = -0.22;
            rElZ = 0.35 - groove * 0.5;
            rootBobY = prefersReducedMotion ? 0 : Math.abs(Math.sin(motionT * 4.8)) * 0.045;
            headTiltZ = prefersReducedMotion ? 0 : Math.sin(motionT * 2.4) * 0.07;
          }

          const dampK = 9;
          rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, rootBobY, dampK, dt);
          rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, torsoLeanZ, dampK, dt);

          rig.leftShoulderGroup.rotation.x = THREE.MathUtils.damp(rig.leftShoulderGroup.rotation.x, lShX, dampK, dt);
          rig.leftShoulderGroup.rotation.y = THREE.MathUtils.damp(rig.leftShoulderGroup.rotation.y, lShY, dampK, dt);
          rig.leftShoulderGroup.rotation.z = THREE.MathUtils.damp(rig.leftShoulderGroup.rotation.z, lShZ, dampK, dt);
          rig.leftElbowGroup.rotation.x = THREE.MathUtils.damp(rig.leftElbowGroup.rotation.x, lElX, dampK, dt);
          rig.leftElbowGroup.rotation.z = THREE.MathUtils.damp(rig.leftElbowGroup.rotation.z, lElZ, dampK, dt);

          rig.rightShoulderGroup.rotation.x = THREE.MathUtils.damp(rig.rightShoulderGroup.rotation.x, rShX, dampK, dt);
          rig.rightShoulderGroup.rotation.y = THREE.MathUtils.damp(rig.rightShoulderGroup.rotation.y, rShY, dampK, dt);
          rig.rightShoulderGroup.rotation.z = THREE.MathUtils.damp(rig.rightShoulderGroup.rotation.z, rShZ, dampK, dt);
          rig.rightElbowGroup.rotation.x = THREE.MathUtils.damp(rig.rightElbowGroup.rotation.x, rElX, dampK, dt);
          rig.rightElbowGroup.rotation.z = THREE.MathUtils.damp(rig.rightElbowGroup.rotation.z, rElZ, dampK, dt);

          const swayY = prefersReducedMotion ? 0 : Math.sin(motionT * 0.85) * 0.045;
          const swayZ = prefersReducedMotion ? 0 : Math.sin(motionT * 0.62) * 0.02;
          rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headTurnY + swayY, dampK, dt);
          rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, headTiltZ + swayZ, dampK, dt);

          if (rig.haloMesh) {
            rig.haloMesh.position.y = 0.94 + (prefersReducedMotion ? 0 : Math.sin(motionT * 2.4) * 0.026);
          }

          // Blink pulse every ~3.6 seconds
          if ((rig.leftLid || rig.rightLid) && !prefersReducedMotion) {
            const cycle = elapsed % 3.6;
            const blinkAmount =
              cycle > 3.42 && cycle < 3.58
                ? Math.sin(((cycle - 3.42) / 0.16) * Math.PI)
                : 0;
            if (rig.leftLid) {
              rig.leftLid.rotation.x = THREE.MathUtils.lerp(rig.leftLidRestX, 0.06, blinkAmount);
            }
            if (rig.rightLid) {
              rig.rightLid.rotation.x = THREE.MathUtils.lerp(rig.rightLidRestX, 0.06, blinkAmount);
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);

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
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.dispose();
        if (stateRef.current.rig) {
          scene.remove(stateRef.current.rig.root);
          stateRef.current.rig.dispose();
        }
        if (stateRef.current.bgTexture) {
          stateRef.current.bgTexture.dispose();
        }
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        stateRef.current.renderer = null;
        stateRef.current.scene = null;
        stateRef.current.camera = null;
        stateRef.current.controls = null;
        stateRef.current.rig = null;
        stateRef.current.bgTexture = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // 2. Rebuild ONLY the avatar character rig when config or expression changes
    useEffect(() => {
      const st = stateRef.current;
      if (!st.scene || !st.renderer) return;

      const norm = normalizeAvatarConfig(config);
      if (st.bgTexture) {
        st.bgTexture.dispose();
      }
      const nextBgTex = createStudioBackdropTexture(norm.bgColor, norm.bgGradientEnd);
      st.bgTexture = nextBgTex;
      st.scene.background = nextBgTex;

      _bgColor.set(norm.bgGradientEnd || '#c4b5fd');
      if (st.scene.fog instanceof THREE.FogExp2) {
        st.scene.fog.color.copy(_bgColor);
      }

      if (st.rig) {
        st.scene.remove(st.rig.root);
        st.rig.dispose();
      }

      const nextRig = buildAvatar3DRig(config, eyeStyle, mouthStyle, activePose);
      st.scene.add(nextRig.root);
      st.rig = nextRig;
    }, [config, eyeStyle, mouthStyle, activePose]);

    return (
      <div
        ref={mountRef}
        className={`relative w-full h-full overflow-hidden select-none ${className}`}
        aria-label="Interactive 3D Avatar"
      />
    );
  }
);
