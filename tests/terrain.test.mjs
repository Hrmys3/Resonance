import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
import * as THREE from 'three';
let source = fs.readFileSync(new URL('../src/world/PlanetTerrain.ts', import.meta.url), 'utf8');
source = source
    .replace("'three'", JSON.stringify(import.meta.resolve('three')))
    .replace(
        "'three/addons/utils/BufferGeometryUtils.js'",
        JSON.stringify(import.meta.resolve('three/addons/utils/BufferGeometryUtils.js')),
    );
const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { PlanetTerrain } = await import(
    `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
);
test('merged terrain retains spatial ray picking for all forty-eight patches', () => {
    const center = new THREE.Vector3(5, -8, 0);
    const terrain = new PlanetTerrain(center);
    terrain.mesh.visible = true;
    terrain.mesh.updateMatrixWorld(true);
    for (let row = 0; row < 6; row++)
        for (let column = 0; column < 8; column++) {
            const theta = ((row + 0.5) * Math.PI) / 6,
                phi = ((column + 0.5) * Math.PI) / 4;
            const normal = new THREE.Vector3(
                -Math.cos(phi) * Math.sin(theta),
                Math.cos(theta),
                Math.sin(phi) * Math.sin(theta),
            );
            const ray = new THREE.Raycaster(
                center.clone().addScaledVector(normal, 20),
                normal.clone().negate(),
            );
            const hit = ray.intersectObject(terrain.mesh)[0];
            assert.ok(hit, `patch ${row * 8 + column} is closed`);
            assert.equal(terrain.touch(hit).index, row * 8 + column);
            assert.ok(hit.point.distanceTo(center) > 8.8);
        }
    terrain.reset();
    assert.equal(terrain.mesh.visible, false);
    terrain.mesh.geometry.dispose();
    terrain.mesh.material.dispose();
});
