"use client";
import { useEffect, useRef, useState } from "react";

/**
 * The hero garment as a real 3D model you can turn. The model (public/demo/garment-01.glb) was built
 * headless in Blender by scripts/garment3d.py from the front product photo: the outline comes from the
 * photo and the body is padded out from it. No photo of the back exists, so the back shows the same
 * photo as seen from behind.
 *
 * Drag (mouse or finger, sideways) to turn it, arrow keys when focused, double-click to face front.
 * It sways gently when left alone, unless reduced motion is on. The photo stays underneath until the
 * model is ready, and stays for good if WebGL is missing.
 */
export function Garment3D({ src, onReady }: { src: string; onReady: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};
    const start = async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: the photo stays
      }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 0.9;
      renderer.setClearColor(0x000000, 0);
      const canvas = renderer.domElement;
      canvas.className = "g3d-canvas";
      host.appendChild(canvas);

      const scene = new THREE.Scene();
      // Studio light: a soft room for reflections, a key from the upper left, and two rim lights in the
      // aura colour so the edges of the fabric catch the glow behind it.
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.45;
      const auraCss = getComputedStyle(host).getPropertyValue("--aura-rgb").trim() || "120 150 200";
      const [ar, ag, ab] = auraCss.split(/[ ,]+/).map(Number);
      const aura = new THREE.Color(ar / 255, ag / 255, ab / 255);
      const key = new THREE.DirectionalLight(0xffffff, 1.15); key.position.set(-2.5, 3, 4); scene.add(key);
      const fill = new THREE.DirectionalLight(0xffffff, 0.15); fill.position.set(3, -1, 3); scene.add(fill);
      const rimL = new THREE.DirectionalLight(aura, 3.2); rimL.position.set(-4, 1.5, -3); scene.add(rimL);
      const rimR = new THREE.DirectionalLight(aura, 2.4); rimR.position.set(4, 0.5, -3); scene.add(rimR);
      const knit = await new THREE.TextureLoader().loadAsync("/demo/knit-normal.png");
      knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
      knit.repeat.set(9, 12);
      knit.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      const gltf = await new GLTFLoader().loadAsync(src);
      if (disposed) { renderer.dispose(); canvas.remove(); return; }
      const model = gltf.scene;
      const bbox = new THREE.Box3().setFromObject(model);
      const size = bbox.getSize(new THREE.Vector3());
      model.position.sub(bbox.getCenter(new THREE.Vector3()));
      const pivot = new THREE.Group(); pivot.add(model); scene.add(pivot);
      model.traverse((o) => {
        const mesh = o as InstanceType<typeof THREE.Mesh>;
        const m = mesh.isMesh ? (mesh.material as InstanceType<typeof THREE.MeshStandardMaterial>) : null;
        if (m) {
          // Cotton jersey: matte, a soft sheen at grazing angles, and a knit normal map for the stitches.
          mesh.material = new THREE.MeshPhysicalMaterial({
            map: m.map, side: THREE.DoubleSide, roughness: 0.84, metalness: 0,
            normalMap: knit, normalScale: new THREE.Vector2(0.55, 0.55),
            sheen: 0.25, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff),
          });
          m.dispose();
        }
      });

      // A long lens keeps the front view lined up with the photo underneath, with a little depth.
      const fov = 14;
      const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
      const fit = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const halfH = Math.max(size.y / 2, size.x / 2 / camera.aspect);
        camera.position.set(0, 0, halfH / Math.tan((fov * Math.PI) / 360) + size.z / 2);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      };
      fit();
      const ro = new ResizeObserver(fit); ro.observe(host);

      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let yaw = 0, pitch = 0, vel = 0, drag = false, lastX = 0, lastY = 0, lastT = 0, idleSince = performance.now();
      let target: number | null = null;
      const down = (e: PointerEvent) => {
        drag = true; target = null; lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
        canvas.setPointerCapture(e.pointerId); canvas.classList.add("grab"); setHint(false);
      };
      const move = (e: PointerEvent) => {
        if (!drag) return;
        const now = performance.now(), dx = e.clientX - lastX, dy = e.clientY - lastY;
        yaw += dx * 0.012;
        pitch = Math.max(-0.35, Math.min(0.35, pitch + dy * 0.006));
        vel = (dx * 0.012) / Math.max(8, now - lastT) * 16;
        lastX = e.clientX; lastY = e.clientY; lastT = now; idleSince = now;
      };
      const up = () => { drag = false; canvas.classList.remove("grab"); idleSince = performance.now(); };
      const dbl = () => { target = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; vel = 0; };
      const keys = (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault(); setHint(false);
          target = (target ?? yaw) + (e.key === "ArrowRight" ? 1 : -1) * (Math.PI / 4); idleSince = performance.now();
        }
        if (e.key === "Home") { e.preventDefault(); dbl(); }
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      canvas.addEventListener("dblclick", dbl);
      host.addEventListener("keydown", keys);

      let visible = true, raf = 0;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); });
      io.observe(host);
      const t0 = performance.now();
      function loop(now: number) {
        raf = 0;
        if (!drag) {
          if (target !== null) { yaw += (target - yaw) * 0.12; if (Math.abs(target - yaw) < 0.001) { yaw = target; target = null; } }
          else if (Math.abs(vel) > 0.0005) { yaw += vel; vel *= 0.94; }
          pitch *= 0.95;
        }
        const idle = !drag && target === null && Math.abs(vel) < 0.0005 && now - idleSince > 1500;
        const sway = still || !idle ? 0 : Math.sin((now - t0) / 2600) * 0.38 * Math.min(1, (now - idleSince - 1500) / 1500);
        pivot.rotation.set(pitch, yaw + sway, 0);
        pivot.position.y = still ? 0 : Math.sin((now - t0) / 1900) * 0.025;
        renderer.render(scene, camera);
        if (visible) raf = requestAnimationFrame(loop);
      }
      raf = requestAnimationFrame(loop);
      setReady(true);
      onReady();

      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
        canvas.removeEventListener("dblclick", dbl); host.removeEventListener("keydown", keys);
        renderer.dispose(); pmrem.dispose(); knit.dispose(); canvas.remove();
      };
    };
    // Load after the page has settled, so the photo paints first.
    const kick = () => { start().catch(() => {}); };
    const idle = typeof window.requestIdleCallback === "function";
    const id = idle ? window.requestIdleCallback(kick, { timeout: 1800 }) : setTimeout(kick, 900);
    return () => {
      disposed = true;
      if (idle) window.cancelIdleCallback(id as number); else clearTimeout(id);
      cleanup();
    };
  }, [src, onReady]);

  return (
    <div ref={box} className={`g3d${ready ? " on" : ""}`} tabIndex={ready ? 0 : -1}
      role="img" aria-label="3D model of the demo top. Drag sideways or use the arrow keys to turn it.">
      {ready && <span className={`g3d-hint label${hint ? "" : " off"}`} aria-hidden>↔ Drag to turn</span>}
    </div>
  );
}
