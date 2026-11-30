import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merges static non-excluded Mesh children inside a group by shared Material instance
 * via BufferGeometryUtils.mergeGeometries to cut draw calls cleanly while preserving
 * shadows, transforms, and PBR materials.
 */
export function mergeStaticGroupByMaterial(
  root: THREE.Group,
  excludeObjects: Set<THREE.Object3D> = new Set()
): THREE.Group {
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();

  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const toRemove: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (excludeObjects.has(obj)) return;
    // Skip descendants of excluded subtrees
    let p: THREE.Object3D | null = obj.parent;
    while (p && p !== root) {
      if (excludeObjects.has(p)) return;
      p = p.parent;
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material) || !mesh.geometry || !mesh.visible) {
      return;
    }

    let geo = mesh.geometry.clone();
    // Ensure consistent attributes for merging (convert indexed if needed and drop tangents if mixed)
    if (geo.index) {
      geo = geo.toNonIndexed();
    }
    if (!geo.getAttribute('normal')) {
      geo.computeVertexNormals();
    }
    if (!geo.getAttribute('uv')) {
      const count = geo.getAttribute('position').count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (geo.getAttribute('tangent')) {
      geo.deleteAttribute('tangent');
    }

    const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
    geo.applyMatrix4(relMatrix);

    const existing = buckets.get(mesh.material);
    if (existing) {
      existing.geos.push(geo);
      existing.castShadow = existing.castShadow || mesh.castShadow;
      existing.receiveShadow = existing.receiveShadow || mesh.receiveShadow;
    } else {
      buckets.set(mesh.material, {
        geos: [geo],
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
      });
    }
    toRemove.push(mesh);
  });

  // Build merged meshes; only replace meshes if merging succeeds cleanly for a bucket
  const replaceableMeshes = new Set<THREE.Mesh>();
  const mergedMeshes: THREE.Mesh[] = [];

  for (const [mat, bucket] of buckets.entries()) {
    if (bucket.geos.length < 2) {
      bucket.geos.forEach((g) => g.dispose());
      continue;
    }
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((g) => g.dispose());
    if (merged) {
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = bucket.castShadow;
      m.receiveShadow = bucket.receiveShadow;
      mergedMeshes.push(m);
      // Mark source meshes of this material for removal
      for (const src of toRemove) {
        if (src.material === mat) replaceableMeshes.add(src);
      }
    }
  }

  for (const src of replaceableMeshes) {
    src.parent?.remove(src);
    src.geometry.dispose();
  }
  for (const m of mergedMeshes) {
    root.add(m);
  }

  return root;
}
