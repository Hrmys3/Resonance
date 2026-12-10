import * as THREE from 'three';
import { Model, type Studio } from './art/Model';
import { origin, classical, bebop } from './art/GardenAndStreet';
import { blues, bossa } from './art/PorchAndCoast';
import { electronic, cinematic } from './art/StudioAndStage';
import { funk, neosoul, rock } from './art/OuterVenues';
import { reggae, tango, hiphop } from './art/HarborPlazaQuarter';

const makers = {
    origin,
    classical,
    bebop,
    blues,
    bossa,
    electronic,
    cinematic,
    funk,
    neosoul,
    rock,
    reggae,
    tango,
    hiphop,
};
export const artIds = Object.keys(makers) as (keyof typeof makers)[];
export type BiomeArtId = keyof typeof makers;

export function buildBiome(id: BiomeArtId) {
    const studio: Studio = {
        fixed: new Model(),
        green: new Model(),
        accent: new Model(),
        outline: new Model(),
        obstacles: [],
        pivot: [0, 0, 0],
        motion: 'grass',
    };
    makers[id](studio);
    const group = new THREE.Group();
    group.name = id + ' miniature';
    const architecture = studio.fixed.mesh(id + ' architecture');
    const growth = studio.green.mesh(id + ' planting');
    const response = studio.accent.mesh(id + ' performance detail');
    response.position.set(...studio.pivot);
    group.add(architecture, growth, response);
    const silhouette = new THREE.Group();
    silhouette.name = id + ' distant landmark';
    if (id !== 'origin') silhouette.add(studio.outline.mesh(id + ' distant architecture'));
    const lampMaterial = studio.motion === 'lamp' ? response.material.clone() : undefined;
    if (lampMaterial) {
        lampMaterial.emissive.set('#edb36b');
        response.material = lampMaterial;
    }

    function update(time: number, bloom: number, pulse: number, register = 0) {
        const energy = THREE.MathUtils.clamp(pulse, 0, 1);
        const contour = register * energy;
        growth.scale.y = 0.36 + 0.64 * THREE.MathUtils.clamp(bloom, 0, 1);
        switch (studio.motion) {
            case 'fountain':
                response.scale.x = response.scale.z = 1 - 0.12 * contour;
                response.scale.y = 0.71 + energy * 0.8 + Math.cos(time * 2.1) * 0.04;
                break;
            case 'lamp':
                if (lampMaterial) {
                    response.material.emissive.set('#edb36b').offsetHSL(contour * 0.035, 0, 0);
                    response.material.emissiveIntensity = 0.1 + energy * 1.3;
                }
                break;
            case 'chair':
                response.rotation.x = Math.sin(time * 8.0) * energy * 0.15 + contour * 0.035;
                break;
            case 'strings':
                response.rotation.z =
                    -0.12 + Math.sin(time * 17) * energy * 0.045 + contour * 0.023;
                break;
            case 'reel':
                response.rotation.y = time * 0.12 + energy * 0.62 + contour * 0.2;
                break;
            case 'curtain':
                response.scale.x = 1 + energy * 0.065;
                response.scale.y = 1 - energy * 0.12 + contour * 0.035;
                break;
            case 'cymbal':
                response.rotation.z = energy * (0.16 + 0.24 * Math.cos(time * 24)) + contour * 0.04;
                response.position.y = studio.pivot[1] - energy * 0.047;
                break;
            case 'microphone':
                response.rotation.z = -energy * 0.19 + contour * 0.07;
                break;
            case 'treadle':
                response.rotation.x = -0.14 + energy * 0.38 + contour * 0.08;
                break;
            case 'woofer':
                response.position.z = studio.pivot[2] + energy * (0.09 - contour * 0.025);
                response.scale.z = 1 + energy * 0.45;
                break;
            case 'bellows':
                response.scale.x = 0.77 + 0.6 * energy;
                response.rotation.z = energy * 0.055 + contour * 0.03;
                break;
            case 'turntable':
                response.rotation.y = energy * (1.03 + 0.35 * Math.sin(time * 10)) + contour * 0.37;
                break;
            case 'grass':
                response.rotation.z = Math.sin(time * 0.88) * 0.01 + energy * 0.025;
                response.scale.y = 1 + energy * 0.2;
                break;
        }
    }
    update(0, 0, 0);
    return { group, silhouette, obstacles: studio.obstacles, update };
}
