'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * The live W keycap. It idles with a slow spin; drag to rotate it (with momentum), click it or press
 * W on the keyboard to push the key down. three.js is loaded lazily; the static render shows until the
 * first frame (and stays if WebGL is unavailable).
 */
export function Keycap3D({
  className,
  fallback,
  shadow = false,
  pressOnW = false,
  idleSpeed = 0.006,
  label = 'W keycap. Drag to spin it, click to press it.',
}: {
  className?: string;
  /** static image shown until WebGL draws */
  fallback: string;
  shadow?: boolean;
  pressOnW?: boolean;
  /** radians per frame while idle */
  idleSpeed?: number;
  label?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [grabbing, setGrabbing] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let disposed = false;
    let cleanup = () => {};

    const mount = async () => {
      const THREE = await import('three');
      const { keycapGeometry, keycapMaterial } = await import('./keycap-model');
      if (disposed) return;

      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch {
        return; // no WebGL: keep the static image
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.setClearColor(0x000000, 0);
      const canvas = renderer.domElement;
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;';
      wrap.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
      camera.position.set(0, 1.25, 3.4);
      camera.lookAt(0, -0.02, 0);

      scene.add(new THREE.HemisphereLight(0xfffdf6, 0x4d5a2a, 0.8));
      const key = new THREE.DirectionalLight(0xfff4e2, 2.9);
      key.position.set(-3.6, 6.2, 2.4);
      scene.add(key);
      const top = new THREE.DirectionalLight(0xffffff, 1.1);
      top.position.set(0, 6, 1);
      scene.add(top);
      const rim = new THREE.DirectionalLight(0xffffff, 1.3);
      rim.position.set(2.5, 2.0, -3.5);
      scene.add(rim);
      const under = new THREE.DirectionalLight(0xf3f0e6, 0.9);
      under.position.set(0.5, -5, 2);
      scene.add(under);
      const fill = new THREE.DirectionalLight(0xe8f0ff, 0.45);
      fill.position.set(3, 1.2, 3);
      scene.add(fill);

      const material = await keycapMaterial(THREE);
      if (disposed) {
        renderer.dispose();
        return;
      }
      const geometry = keycapGeometry(THREE);
      const cap = new THREE.Mesh(geometry, material);
      const spin = new THREE.Group();
      spin.add(cap);
      scene.add(spin);
      const BASE_TILT = 0.38; // top tipped toward the viewer so the W reads

      let shadowMesh: import('three').Mesh | null = null;
      if (shadow) {
        const sc = document.createElement('canvas');
        sc.width = sc.height = 256;
        const sx = sc.getContext('2d')!;
        const g = sx.createRadialGradient(128, 128, 10, 128, 128, 126);
        g.addColorStop(0, 'rgba(10,16,4,0.45)');
        g.addColorStop(0.6, 'rgba(10,16,4,0.14)');
        g.addColorStop(1, 'rgba(10,16,4,0)');
        sx.fillStyle = g;
        sx.fillRect(0, 0, 256, 256);
        shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.position.set(0.05, -0.62, 0.05);
        scene.add(shadowMesh);
      }

      const resize = () => {
        const w = wrap.clientWidth || 1;
        const h = wrap.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(wrap);

      // ---------------------------------------------------------------- motion state
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let yaw = -0.35;
      let pitch = 0;
      let vYaw = reduced ? 0 : idleSpeed;
      let vPitch = 0;
      let press = 0; // 0 up … 1 down
      let pressTarget = 0;
      let dragging = false;
      let lastX = 0, lastY = 0, startX = 0, startY = 0, lastT = 0;

      const onDown = (e: PointerEvent) => {
        dragging = true;
        setGrabbing(true);
        startX = lastX = e.clientX;
        startY = lastY = e.clientY;
        lastT = performance.now();
        vYaw = 0;
        vPitch = 0;
        canvas.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        const now = performance.now();
        const dt = Math.max(1, now - lastT);
        const k = 0.012 * (160 / Math.max(80, wrap.clientWidth)); // small logo turns faster per pixel
        yaw += dx * k;
        pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * k));
        vYaw = ((dx * k) / dt) * 16;
        vPitch = ((dy * k) / dt) * 16;
        lastX = e.clientX;
        lastY = e.clientY;
        lastT = now;
      };
      const onUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        setGrabbing(false);
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < 4) {
          pressTarget = 1;
          window.setTimeout(() => (pressTarget = 0), 140);
        }
      };
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);

      const onKeyDown = (e: KeyboardEvent) => {
        if (!pressOnW || e.key.toLowerCase() !== 'w' || e.repeat || e.metaKey || e.ctrlKey) return;
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        pressTarget = 1;
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.key.toLowerCase() === 'w') pressTarget = 0;
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      // ---------------------------------------------------------------- loop (only while visible)
      let raf = 0;
      let visible = true;
      let first = true;
      const frame = () => {
        raf = 0;
        if (!dragging) {
          yaw += vYaw;
          pitch += vPitch;
          // momentum decays back to the idle spin; pitch springs back to rest
          const idle = reduced ? 0 : idleSpeed;
          vYaw += (idle - vYaw) * 0.04;
          vPitch *= 0.9;
          pitch += (0 - pitch) * 0.06;
        }
        press += (pressTarget - press) * 0.45;
        spin.rotation.set(BASE_TILT + pitch, yaw, 0, 'XYZ');
        cap.position.y = -press * 0.08;
        if (shadowMesh) (shadowMesh.material as import('three').MeshBasicMaterial).opacity = 1 - Math.min(0.5, Math.abs(pitch) * 0.4);
        renderer.render(scene, camera);
        if (first) {
          first = false;
          setLive(true);
        }
        if (visible && !document.hidden) raf = requestAnimationFrame(frame);
      };
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(frame);
      });
      io.observe(wrap);
      const onVis = () => {
        if (!document.hidden && visible && !raf) raf = requestAnimationFrame(frame);
      };
      document.addEventListener('visibilitychange', onVis);
      if (!document.hidden) raf = requestAnimationFrame(frame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        geometry.dispose();
        material.map?.dispose();
        material.dispose();
        renderer.dispose();
        canvas.remove();
      };
    };
    const firstView = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !entry.intersectionRect.width || !entry.intersectionRect.height) return;
      firstView.disconnect();
      void mount().catch(() => cleanup());
    });
    firstView.observe(wrap);

    return () => {
      disposed = true;
      firstView.disconnect();
      cleanup();
    };
  }, [shadow, pressOnW, idleSpeed]);

  return (
    <div ref={wrapRef} role="img" aria-label={label} className={cn('relative select-none', grabbing ? 'cursor-grabbing' : 'cursor-grab', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fallback} alt="" draggable={false} className={cn('pointer-events-none absolute inset-0 size-full object-contain transition-opacity duration-300', live && 'opacity-0')} />
    </div>
  );
}
