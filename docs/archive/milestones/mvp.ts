import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AudioManager } from '../../../src/audio/AudioManager';
import { energyMaterial } from '../../../src/materials/EnergyMaterial';
import { ParticleSystem } from '../../../src/particles/ParticleSystem';
const scene = new THREE.Scene();
scene.background = new THREE.Color('#03060e');
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 7, 26);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.style.margin = '0';
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 16;
controls.maxDistance = 35;
scene.add(new THREE.HemisphereLight('#bed6ff', '#18132c', 2));
const planet = new THREE.Mesh(
    new THREE.IcosahedronGeometry(8, 3),
    new THREE.MeshStandardMaterial({ color: '#12293a', roughness: 1, flatShading: true }),
);
scene.add(planet);
const material = energyMaterial('#9a8bff');
const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), material);
crystal.scale.y = 2;
crystal.position.set(0, 3, 7.8);
scene.add(crystal);
const particles = new ParticleSystem(scene);
const audio = new AudioManager();
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pulse = 0;
const enter = document.createElement('button');
enter.textContent = 'RESONANCE · Click to enter';
enter.style.cssText = 'position:fixed;top:40%;left:35%;padding:30px;cursor:pointer';
document.body.append(enter);
enter.onclick = async () => {
    await audio.start();
    enter.remove();
};
renderer.domElement.onpointermove = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, (-e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    document.body.style.cursor = ray.intersectObject(crystal).length ? 'pointer' : 'grab';
};
renderer.domElement.onpointerdown = () => {
    ray.setFromCamera(pointer, camera);
    if (ray.intersectObject(crystal).length) {
        pulse = 1;
        particles.burst(crystal.position, new THREE.Color('#c0a4ff'));
        audio.note('crystal', 3, crystal.position, 0.7);
    }
};
const clock = new THREE.Clock();
function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    pulse *= Math.exp(-dt * 4);
    crystal.scale.set(1 + pulse * 0.3, 2 - pulse * 0.5, 1 + pulse * 0.3);
    material.uniforms.uInteraction.value = pulse;
    material.uniforms.uTime.value = clock.elapsedTime;
    particles.update(dt);
    controls.update();
    audio.updateListener(camera);
    renderer.render(scene, camera);
}
frame();
window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});
