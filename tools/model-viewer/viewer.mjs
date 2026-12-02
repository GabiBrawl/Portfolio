import {
  Color, DirectionalLight, GridHelper, Group, HemisphereLight, OrbitControls,
  OrthographicCamera, Scene, Vector3, WebGLRenderer
} from './three.bundle.mjs';
import { createSample, disposeModel, inspectModel, parseModel } from './models.mjs';

const viewDirections = {
  iso: new Vector3(1, 1, 1),
  front: new Vector3(0, 0, 1),
  top: new Vector3(0, 1, 0.00001),
  right: new Vector3(1, 0, 0)
};

export function createViewer(canvas, { onOrbit, onContextChange }) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) throw new Error('WebGL 2 is unavailable. Check your browser graphics settings.');

  const renderer = new WebGLRenderer({ canvas, context });
  const scene = new Scene();
  scene.background = new Color(0x151515);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 250);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.1;
  controls.maxZoom = 35;
  controls.zoomToCursor = true;

  const lighting = new HemisphereLight(0xfff3e2, 0x818b9d, 2.05);
  const key = new DirectionalLight(0xffefd7, 2.25);
  key.position.set(3, 5, 4);
  const fill = new DirectionalLight(0xd5e1ff, 1.1);
  fill.position.set(-4, 2, -3);
  const grid = new GridHelper(12, 24, 0x645541, 0x37332d);
  scene.add(lighting, key, fill, grid);

  const events = new AbortController();
  const options = { signal: events.signal };
  let frame = 0;
  let model;
  let assembly;
  let halfSpan = 2.1;
  let wireframe = false;

  function draw() {
    frame = 0;
    renderer.render(scene, camera);
  }

  function queueDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const horizontal = halfSpan * Math.max(aspect, 1);
    const vertical = halfSpan * Math.max(1 / aspect, 1);
    camera.left = -horizontal;
    camera.right = horizontal;
    camera.top = vertical;
    camera.bottom = -vertical;
    camera.updateProjectionMatrix();
    queueDraw();
  }

  function fit() {
    const direction = camera.position.clone().sub(controls.target).normalize();
    controls.target.set(0, 0, 0);
    camera.position.copy(direction).multiplyScalar(7);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    queueDraw();
  }

  function setView(view) {
    const direction = viewDirections[view];
    if (!direction) return;
    camera.position.copy(controls.target).add(direction);
    fit();
  }

  function setWireframe(enabled) {
    wireframe = enabled;
    model?.traverse(object => {
      if (!object.isMesh) return;
      for (const material of [object.material].flat()) material.wireframe = enabled;
    });
    queueDraw();
  }

  function show(next) {
    const stats = inspectModel(next);
    const { size, center } = stats;
    const extent = Math.max(size.x, size.y, size.z);
    const scale = extent > 0 ? 2.8 / extent : 1;
    const previous = model;
    const pivot = new Group();
    pivot.position.copy(center).negate();
    if (next.userData.sourceZUp) {
      pivot.rotation.x = -Math.PI / 2;
      pivot.position.applyQuaternion(pivot.quaternion);
    }
    pivot.add(next);
    if (assembly) scene.remove(assembly);
    assembly = new Group();
    assembly.add(pivot);
    assembly.scale.setScalar(scale);
    scene.add(assembly);
    model = next;
    disposeModel(previous);

    halfSpan = Math.max(1.2, size.clone().multiplyScalar(scale).length() * 0.58);
    const height = next.userData.sourceZUp ? size.z : size.y;
    grid.position.y = Math.min(-0.15, -height * scale / 2 - 0.025);
    setWireframe(wireframe);
    setView('iso');
    resize();

    return {
      vertices: stats.vertices,
      triangles: stats.triangles,
      size: size.toArray()
    };
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  controls.addEventListener('change', queueDraw);
  controls.addEventListener('start', onOrbit);
  canvas.addEventListener('webglcontextlost', () => onContextChange(true), options);
  canvas.addEventListener('webglcontextrestored', () => {
    onContextChange(false);
    queueDraw();
  }, options);

  canvas.addEventListener('keydown', event => {
    const step = Math.PI / 24;
    switch (event.key) {
      case 'ArrowLeft': controls.rotateLeft(step); break;
      case 'ArrowRight': controls.rotateLeft(-step); break;
      case 'ArrowUp': controls.rotateUp(step); break;
      case 'ArrowDown': controls.rotateUp(-step); break;
      case '+':
      case '=': controls.dollyIn(0.85); break;
      case '-': controls.dollyOut(0.85); break;
      default: return;
    }
    onOrbit();
    event.preventDefault();
  }, options);

  return {
    parse: parseModel,
    sample: createSample,
    disposeModel,
    show,
    fit,
    setView,
    setWireframe,
    setGrid(visible) {
      grid.visible = visible;
      queueDraw();
    },
    dispose() {
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      controls.dispose();
      disposeModel(model);
      grid.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
