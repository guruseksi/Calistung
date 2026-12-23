import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DomainId } from '../models/types';
import { buildCalistungRig } from './calistung3dBuilder';

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function isReducedMotionActive(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute('data-motion') === 'reduced') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface CalistungScene3DProps {
  focusDomain?: DomainId | 'all';
  className?: string;
  showHint?: boolean;
}

const DOMAIN_POSE: Record<DomainId | 'all', { rotY: number; rotX: number }> = {
  all: { rotY: -0.14, rotX: 0.06 },
  reading: { rotY: 0.08, rotX: 0.22 },
  writing: { rotY: 0.48, rotX: 0.02 },
  numeracy: { rotY: -0.52, rotX: 0.04 },
};

/**
 * Interactive WebGL Three.js hero scene showcasing the composite Calistung
 * learning sculpture. Follows the single-mount lifecycle, RoomEnvironment PBR,
 * software-WebGL pacing guard (afterDraw / on-demand), and reduced-motion pause.
 */
export const CalistungScene3D: React.FC<CalistungScene3DProps> = ({
  focusDomain = 'all',
  className = 'h-[200px] sm:h-[280px] lg:h-[340px]',
  showHint = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<DomainId | 'all'>(focusDomain);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    focusRef.current = focusDomain;
    requestRenderRef.current?.();
  }, [focusDomain]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = detectSoftwareWebGL();
    if (!probe.supported) {
      setStatus('fallback');
      return;
    }

    const { isSoftwareGl } = probe;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setStatus('fallback');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural studio environment reflections on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Warm/cool 3-point lighting rig (identical intensities across GPU & software WebGL)
    const hemiLight = new THREE.HemisphereLight(0xf3eeff, 0xc7d2fe, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.55);
    keyLight.position.set(3.4, 5.2, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -2.6;
      keyLight.shadow.camera.right = 2.6;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -2.6;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.05);
    rimLight.position.set(-4.0, 2.2, -3.5);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.72, 5.15);
    camera.lookAt(0, 0.08, 0);

    const rig = buildCalistungRig(renderer.capabilities.getMaxAnisotropy(), !isSoftwareGl);
    scene.add(rig.root);
    scene.add(rig.shadowDisc);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Mutable interaction state (zero React setState in loop)
    let dragRotY = 0;
    let dragRotX = 0;
    let hoverRotY = 0;
    let hoverRotX = 0;
    let curRotY = DOMAIN_POSE[focusRef.current].rotY;
    let curRotX = DOMAIN_POSE[focusRef.current].rotX;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let frameId = 0;
    let timerId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let bookLift = 0;
    let pencilLift = 0;
    let blocksLift = 0;

    let prevW = 0;
    let prevH = 0;

    const resize = (): boolean => {
      if (disposed) return false;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      if (w === prevW && h === prevH) return false;
      prevW = w;
      prevH = h;
      camera.aspect = w / h;
      // Fit with comfortable breathing room across both mobile & desktop aspect ratios
      const zoomZ = w / h < 1.15 ? 5.85 : w / h > 1.85 ? 5.25 : 5.45;
      camera.position.z = zoomZ;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      return true;
    };
    resize();

    const applyPose = (dt: number, animateIdle: boolean) => {
      const targetPose = DOMAIN_POSE[focusRef.current];
      const targetY = targetPose.rotY + dragRotY + hoverRotY;
      const targetX = Math.max(-0.45, Math.min(0.55, targetPose.rotX + dragRotX + hoverRotX));

      if (isSoftwareGl || isReducedMotionActive()) {
        curRotY = targetY;
        curRotX = targetX;
        bookLift = focusRef.current === 'reading' ? 0.14 : 0;
        pencilLift = focusRef.current === 'writing' ? 0.2 : 0;
        blocksLift = focusRef.current === 'numeracy' ? 0.18 : 0;
      } else {
        curRotY = THREE.MathUtils.damp(curRotY, targetY, 6.5, dt);
        curRotX = THREE.MathUtils.damp(curRotX, targetX, 6.5, dt);
        bookLift = THREE.MathUtils.damp(bookLift, focusRef.current === 'reading' ? 0.16 : 0, 7, dt);
        pencilLift = THREE.MathUtils.damp(pencilLift, focusRef.current === 'writing' ? 0.22 : 0, 7, dt);
        blocksLift = THREE.MathUtils.damp(blocksLift, focusRef.current === 'numeracy' ? 0.2 : 0, 7, dt);
      }

      const bob = animateIdle ? Math.sin(elapsed * 1.45) * 0.085 : 0;
      rig.root.rotation.y = curRotY;
      rig.root.rotation.x = curRotX;
      rig.root.position.y = bob;

      rig.bookGroup.position.y = -0.34 + bookLift + (animateIdle ? Math.sin(elapsed * 1.2 + 0.5) * 0.025 : 0);
      rig.pencilGroup.position.y = 0.42 + pencilLift + (animateIdle ? Math.sin(elapsed * 1.8 + 1.1) * 0.06 : 0);
      rig.pencilGroup.rotation.z = -0.58 + (animateIdle ? Math.cos(elapsed * 1.3) * 0.06 : 0);
      rig.blocksGroup.position.y = 0.48 + blocksLift + (animateIdle ? Math.sin(elapsed * 1.55 + 2.2) * 0.055 : 0);
      rig.starMesh.position.y = 1.08 + (animateIdle ? Math.sin(elapsed * 2.1) * 0.08 : 0);
      rig.starMesh.rotation.y = 0.35 + (animateIdle ? elapsed * 0.85 : 0);
      rig.orbitalRing.rotation.z = -0.16 + (animateIdle ? elapsed * 0.35 : 0);

      const shadowScale = 1 - bob * 0.45;
      rig.shadowDisc.scale.set(shadowScale, shadowScale, 1);
    };

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      } else {
        gl.finish();
        timerId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (!isSoftwareGl && !isReducedMotionActive()) return; // GPU continuous rAF handles it
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        applyPose(0.016, false);
        renderer.render(scene, camera);
        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (isReducedMotionActive()) {
        applyPose(dt, false);
        renderer.render(scene, camera);
        return;
      }
      elapsed += dt;
      applyPose(dt, true);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };

    // Initial render
    applyPose(0.016, false);
    renderer.render(scene, camera);
    setStatus('ready');

    if (!isSoftwareGl && !isReducedMotionActive()) {
      lastTime = performance.now();
      frameId = requestAnimationFrame(tick);
    }

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      container.setPointerCapture?.(e.pointerId);
    };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragRotY += dx * 0.009;
        dragRotX = Math.max(-0.4, Math.min(0.45, dragRotX + dy * 0.007));
        requestRender();
      } else if (e.pointerType === 'mouse' && rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        hoverRotY = nx * 0.24;
        hoverRotX = ny * 0.14;
        requestRender();
      }
    };
    const handlePointerUp = () => {
      isDragging = false;
    };
    const handlePointerLeave = () => {
      isDragging = false;
      hoverRotY = 0;
      hoverRotX = 0;
      requestRender();
    };

    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerup', handlePointerUp);
    container.addEventListener('pointercancel', handlePointerUp);
    container.addEventListener('pointerleave', handlePointerLeave);

    const ro = new ResizeObserver(() => {
      if (!resize()) return;
      applyPose(0.016, false);
      renderer.render(scene, camera);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      ro.disconnect();
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerup', handlePointerUp);
      container.removeEventListener('pointercancel', handlePointerUp);
      container.removeEventListener('pointerleave', handlePointerLeave);
      rig.disposables.geometries.forEach((g) => g.dispose());
      rig.disposables.materials.forEach((m) => m.dispose());
      rig.disposables.textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (status === 'fallback') {
    return (
      <div
        data-testid="calistung-3d-scene"
        data-state="fallback"
        data-domain={focusDomain}
        className={`relative w-full ${className} flex items-center justify-center rounded-3xl bg-gradient-to-br from-[#EDE9FE] via-[#F6F3FF] to-[#DDD0FF]`}
        aria-label="Ilustrasi buku, pensil, dan balok huruf 3D Calistung"
        role="img"
      >
        <div className="rt-levitate flex items-center gap-3 text-4xl select-none" aria-hidden="true">
          <span>📖</span>
          <span>✏️</span>
          <span>🔢</span>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="calistung-3d-scene"
      data-state={status}
      data-domain={focusDomain}
      role="img"
      aria-label="Objek 3D interaktif buku terbuka, pensil, dan balok huruf Calistung"
      className={`relative w-full ${className} flex flex-col items-center select-none touch-pan-y cursor-grab active:cursor-grabbing`}
    >
      <div
        ref={mountRef}
        className="w-full flex-1 min-h-0 bg-[radial-gradient(62%_58%_at_50%_56%,rgba(196,181,253,0.28)_0%,rgba(221,208,255,0.08)_58%,transparent_100%)]"
      />
      {showHint && (
        <span
          aria-hidden="true"
          className={`pointer-events-none shrink-0 pt-1 text-[11px] font-medium text-[#4B5575]/85 leading-none whitespace-nowrap transition-opacity duration-200 ${
            status === 'ready' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Geser untuk memutar 3D
        </span>
      )}
    </div>
  );
};
