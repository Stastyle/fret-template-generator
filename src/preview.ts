import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { THICKNESS, WIDTH } from './geometry/frets';
import type { Mesh } from './geometry/stl';

const BODY_COLOR = new THREE.Color(0xe8862e);
const RECESS_COLOR = new THREE.Color(0x4a2608);

/**
 * Per-vertex colours for a non-indexed geometry: the floors of the engraved
 * text are painted dark so the lettering reads from any angle.
 */
function recessColors(geometry: THREE.BufferGeometry): Float32Array {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const floorZ = THICKNESS - 1;
  for (let i = 0; i < position.count; i += 3) {
    const isFloor = [0, 1, 2].every((k) => Math.abs(position.getZ(i + k) - floorZ) < 1e-3);
    const c = isFloor ? RECESS_COLOR : BODY_COLOR;
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  return colors;
}

export interface Preview {
  show(mesh: Mesh, lengthMm: number): void;
}

/**
 * Interactive 3D view of the template. Returns null when WebGL is unavailable.
 * Renders only when something changes.
 */
export function createPreview(container: HTMLElement): Preview | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
  camera.up.set(0, 0, 1);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-0.4, -1, 1.3);
  scene.add(key);

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, flatShading: true });
  const part = new THREE.Mesh(new THREE.BufferGeometry(), material);
  scene.add(part);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;

  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  const frame = (lengthMm: number) => {
    // Distance at which the whole length fits the narrower of the two view angles.
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const distance = (lengthMm * 0.58) / Math.tan(Math.min(hFov, vFov * 2.2) / 2);
    const direction = new THREE.Vector3(0, -0.6, 0.8).normalize();
    controls.target.set(0, 0, 0);
    camera.position.copy(direction.multiplyScalar(distance));
    camera.near = distance / 100;
    camera.far = distance * 10;
    camera.updateProjectionMatrix();
    controls.update();
  };

  let framedLength = 0;
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (framedLength > 0) frame(framedLength);
    render();
  };
  new ResizeObserver(resize).observe(container);
  resize();

  return {
    show(mesh, lengthMm) {
      // Non-indexed so each triangle keeps its own normal: crisp edges and recesses.
      const indexed = new THREE.BufferGeometry();
      indexed.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
      indexed.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
      const geometry = indexed.toNonIndexed();
      indexed.dispose();
      geometry.translate(-lengthMm / 2, -WIDTH / 2, 0);
      geometry.computeVertexNormals();
      geometry.setAttribute('color', new THREE.BufferAttribute(recessColors(geometry), 3));
      part.geometry.dispose();
      part.geometry = geometry;

      // Keep the user's camera unless the part changed size a lot.
      if (framedLength === 0 || Math.abs(lengthMm - framedLength) / framedLength > 0.2) {
        framedLength = lengthMm;
        frame(lengthMm);
      }
      render();
    },
  };
}
