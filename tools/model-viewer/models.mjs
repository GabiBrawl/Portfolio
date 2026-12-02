import {
  Box3, DoubleSide, ExtrudeGeometry, GLTFLoader, Group, LoadingManager, Mesh,
  MeshStandardMaterial, OBJLoader, Path, PLYLoader, Points, PointsMaterial,
  Shape, STLLoader, Vector3
} from './three.bundle.mjs';

const decoder = new TextDecoder();
const defaultColor = 0xffab35;
const externalResourceMessage = 'This glTF uses external files. Export a GLB or embed its buffers and textures.';

function gltfDocument(data, format) {
  if (format === 'gltf') return JSON.parse(decoder.decode(data));

  const view = new DataView(data);
  if (data.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 ||
      view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== data.byteLength ||
      view.getUint32(16, true) !== 0x4e4f534a) {
    throw new Error('Invalid GLB header. Choose a glTF 2.0 binary model.');
  }
  return JSON.parse(decoder.decode(new Uint8Array(data, 20, view.getUint32(12, true))));
}

async function parseGltf(data, format) {
  const document = gltfDocument(data, format);
  for (const resource of [...(document.buffers || []), ...(document.images || [])]) {
    if (resource.uri !== undefined && !/^data:/i.test(resource.uri)) {
      throw new Error(externalResourceMessage);
    }
  }

  // GLTFLoader generates blob URLs for images embedded in binary buffers.
  const manager = new LoadingManager().setURLModifier(url => {
    if (/^(data|blob):/i.test(url)) return url;
    throw new Error(externalResourceMessage);
  });
  const result = await new GLTFLoader(manager).parseAsync(format === 'gltf' ? document : data, '');
  return result.scene;
}

function parseStl(data) {
  const view = new DataView(data);
  const binary = data.byteLength >= 84 && 84 + view.getUint32(80, true) * 50 === data.byteLength;
  if (!binary) {
    if (!decoder.decode(data.slice(0, 9)).startsWith('solid')) {
      throw new Error('The STL header or binary triangle count is invalid.');
    }
    if (data.byteLength < 84) {
      // The loader probes the binary header even for short ASCII files.
      const padded = new Uint8Array(84).fill(32);
      padded.set(new Uint8Array(data));
      data = padded.buffer;
    }
  }
  const geometry = new STLLoader().parse(data);
  const mesh = makeMesh(geometry, geometry.alpha);
  mesh.userData.sourceZUp = true;
  return mesh;
}

function makeMesh(geometry, opacity = 1) {
  if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
  const vertexColors = geometry.hasAttribute('color');
  return new Mesh(geometry, new MeshStandardMaterial({
    color: vertexColors ? 0xffffff : defaultColor,
    vertexColors,
    side: DoubleSide,
    roughness: 0.72,
    opacity,
    transparent: opacity < 1
  }));
}

function parsePly(data) {
  const geometry = new PLYLoader().parse(data);
  // WebGL vertex buffers support 32-bit floats. PLY can store doubles.
  for (const attribute of Object.values(geometry.attributes)) {
    if (attribute.array instanceof Float64Array) {
      attribute.array = Float32Array.from(attribute.array);
    }
  }

  const header = decoder.decode(data.slice(0, 16384)).split('end_header')[0];
  const faceProperties = header.split(/^element face [1-9]\d*\s*$/m)[1]?.split(/^element /m)[0] || '';
  // Per-face UVs and colors cause PLYLoader to flatten indexed faces.
  if (geometry.index || /^property (?:list \S+ \S+ texcoord|\S+ (?:red|diffuse_red))\s*$/m.test(faceProperties)) {
    return makeMesh(geometry);
  }
  const vertexColors = geometry.hasAttribute('color');
  return new Points(geometry, new PointsMaterial({ color: vertexColors ? 0xffffff : defaultColor, vertexColors, size: 2, sizeAttenuation: false }));
}

export async function parseModel(data, format) {
  switch (format) {
    case 'stl': return parseStl(data);
    case 'obj': return new OBJLoader().parse(decoder.decode(data));
    case 'ply': return parsePly(data);
    case 'gltf':
    case 'glb': return parseGltf(data, format);
    default: throw new Error('Unsupported model format.');
  }
}

export function inspectModel(model) {
  let vertices = 0;
  let triangles = 0;

  model?.traverseVisible(object => {
    const geometry = object.geometry;
    const position = geometry?.getAttribute('position');
    if (!position) return;
    const instances = object.isInstancedMesh ? object.count : 1;
    vertices += position.count * instances;
    if (object.isMesh) triangles += Math.floor((geometry.index?.count ?? position.count) / 3) * instances;
  });

  if (!vertices) throw new Error('This file contains no renderable geometry.');
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  if (![...size, ...center].every(Number.isFinite)) {
    throw new Error('This model has invalid coordinates.');
  }

  return { center, size, vertices, triangles };
}

export function disposeModel(model) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const images = new Set();

  model?.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) [object.material].flat().forEach(material => materials.add(material));
    object.skeleton?.dispose();
  });
  materials.forEach(material => {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value);
    }
    material.dispose();
  });
  textures.forEach(texture => {
    if (texture.image?.close) images.add(texture.image);
    texture.dispose();
  });
  images.forEach(image => image.close());
  geometries.forEach(geometry => geometry.dispose());
}

export function createSample() {
  const tau = 2 * Math.PI;
  const outer = radius => {
    const shape = new Shape();
    shape.absarc(0, 0, radius, 0, tau);
    return shape;
  };
  const hole = (shape, x, y, radius) => {
    const path = new Path();
    path.absarc(x, y, radius, 0, tau, true);
    shape.holes.push(path);
  };
  const part = new Group();
  const makeRing = (radius, bore, depth, height, color, boltCircle = 0) => {
    const shape = outer(radius);
    hole(shape, 0, 0, bore);
    if (boltCircle) {
      for (let bolt = 0; bolt < 6; bolt += 1) {
        const angle = bolt * tau / 6;
        hole(shape, boltCircle * Math.cos(angle), boltCircle * Math.sin(angle), 0.14);
      }
    }
    const geometry = new ExtrudeGeometry(shape, {
      depth, curveSegments: 32, bevelSegments: 2, bevelSize: 0.035, bevelThickness: 0.03
    });
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.18 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = height;
    part.add(mesh);
  };

  makeRing(1.47, 0.51, 0.19, 0, 0xf0ac55, 1.13);
  makeRing(0.82, 0.51, 0.49, 0.21, 0xd89545);
  makeRing(0.9, 0.51, 0.13, 0.72, 0xffc475);
  return part;
}
