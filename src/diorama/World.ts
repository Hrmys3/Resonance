import * as THREE from 'three';
import { buildBiome } from './Art';
import type { ConcertCue, PassagePlayback } from '../performance/ConcertAudio';
import { PassageGround } from './PassageGround';
import {
    extentOf,
    innerExtent,
    parentOf,
    routeTo,
    atlas,
    centerOf,
    destinations,
    islands,
    padOf,
    type Destination,
    type IslandId,
} from './Atlas';
import { makeBridge, makeIsland, makeMantle, onBridge, standingIsland } from './Terrain';
import { WorldSession } from './WorldSession';

function landing(id: IslandId, scene: THREE.Scene) {
    const origin = id === 'origin';
    const art = buildBiome(id);
    const ground = new PassageGround(id, art.group);
    const root = new THREE.Group();
    const terrain = makeIsland(id);
    const center = centerOf(id);
    root.position.set(center.x, 0, center.z);
    const turn = origin ? 0 : routeTo(id).heading + Math.PI;
    art.group.rotation.y = turn;
    root.add(terrain, art.group);
    scene.add(root);
    const horizon = new THREE.Group();
    horizon.position.set(center.x, 0, center.z);
    horizon.rotation.y = turn;
    horizon.add(art.silhouette);
    scene.add(horizon);
    const bridge = origin ? undefined : makeBridge(id);
    const mantle = !origin && parentOf(id) === 'origin' ? makeMantle(id) : undefined;
    if (bridge) scene.add(bridge);
    if (mantle) scene.add(mantle);
    return {
        art,
        ground,
        root,
        horizon,
        bridge,
        mantle,
        terrain,
        bloom: 0,
        reveal: 0,
        impulse: 0,
        motion: { weight: 0, pitchSum: 0, decaySum: 0 },
        center,
        turn,
    };
}

function waystone(id: Destination) {
    const p = padOf(id);
    const material = new THREE.MeshStandardMaterial({
        color: atlas[id].accent,
        roughness: 0.78,
        emissive: atlas[id].accent,
        emissiveIntensity: 0.1,
    });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.38, 0.09, 8), material);
    stone.position.set(p.x, 0.045, p.z);
    const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.36, 3),
        new THREE.MeshStandardMaterial({ color: '#fbe6b5' }),
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.y = 0.09;
    stone.rotation.y = routeTo(id).heading;
    stone.add(arrow);
    return stone;
}

export class World {
    readonly session = new WorldSession();
    readonly lands: Record<IslandId, ReturnType<typeof landing>>;
    readonly stones: Record<Destination, ReturnType<typeof waystone>>;
    overview = 0;
    overviewScale = 1;
    entrance?: Destination;

    constructor(scene: THREE.Scene) {
        this.lands = Object.fromEntries(
            islands.map((id) => [id, landing(id, scene)]),
        ) as typeof this.lands;
        this.stones = Object.fromEntries(
            destinations.map((id) => [id, waystone(id)]),
        ) as typeof this.stones;
        scene.add(...Object.values(this.stones));
        this.update(0, 0);
    }

    canWalk(x: number, z: number) {
        const id = this.regionAt(x, z);
        if (!id) return onBridge(x, z, this.session.ready);
        const land = this.lands[id];
        const dx = x - land.center.x,
            dz = z - land.center.z;
        const c = Math.cos(land.turn),
            s = Math.sin(land.turn);
        const lx = c * dx - s * dz,
            lz = s * dx + c * dz;
        return !(land.art.obstacles ?? []).some(
            (o) => Math.hypot(lx - o.x, lz - o.z) < o.radius + 0.13,
        );
    }

    regionAt(x: number, z: number) {
        return standingIsland(x, z, this.session.ready, this.lands.origin.terrain.scale.x);
    }
    private entranceAt(x: number, z: number) {
        if (!this.session.awakened) return;
        return destinations.find((id) => {
            if (!this.session.discoverable(id) || this.session.phase(id) !== 'hidden') return false;
            const pad = this.stones[id].position;
            return Math.hypot(x - pad.x, z - pad.z) < 0.56;
        });
    }

    updateEntrance(x: number, z: number) {
        const pad = this.entranceAt(x, z);
        if (pad === this.entrance) return;
        this.entrance = pad;
        return pad;
    }

    confirmEntrance(x: number, z: number) {
        const pad = this.entranceAt(x, z);
        if (!pad || !this.session.beginFormation(pad)) return;
        this.entrance = undefined;
        return pad;
    }

    pulse(id: IslandId, strength: number) {
        this.lands[id].impulse = Math.min(1.3, Math.max(this.lands[id].impulse, strength));
    }

    strike(id: IslandId, cue: ConcertCue) {
        if (cue.key === '8' || cue.key === '9' || cue.key === '0') {
            this.lands[id].ground.strike(cue);
            // Key 8 occupies the existing articulated detail; the other two light their own props.
            if (cue.key === '8') this.pulse(id, 0.4 + 0.9 * cue.velocity);
            return;
        }
        if (/^[0-9]$/.test(cue.key)) {
            this.pulse(id, 0.4 + 0.9 * cue.velocity);
            return;
        }
        const percussion = cue.instrument === 'drums';
        const register = THREE.MathUtils.clamp(
            (cue.midi - (percussion ? 43 : 62)) / (percussion ? 8 : 24),
            -1,
            1,
        );
        const decay = percussion ? 10 : 2.8 + 1.2 / (0.12 + Math.min(cue.duration, 1.5));
        this.addMotion(id, (0.16 + cue.velocity) ** 2, register, decay);
    }

    // Additive moments make simultaneous notes independent of keyboard and callback order.
    private addMotion(id: IslandId, weight: number, register: number, decay: number) {
        const motion = this.lands[id].motion;
        motion.weight += weight;
        motion.pitchSum += weight * register;
        motion.decaySum += weight * decay;
    }

    pick(ray: THREE.Raycaster) {
        const hits = ray.intersectObjects(
            [...this.session.ready].map((id) => this.lands[id].terrain),
            false,
        );
        return hits[0]?.object.userData.island as IslandId | undefined;
    }

    update(
        dt: number,
        time: number,
        region?: IslandId,
        held?: { midi: number; strength: number },
        passages: readonly PassagePlayback[] = [],
    ) {
        if (region && held) {
            const decay = 4;
            const weight = (0.82 * held.strength) ** 2 * (1 - Math.exp(-dt * decay));
            this.addMotion(
                region,
                weight,
                THREE.MathUtils.clamp((held.midi - 62) / 24, -1, 1),
                decay,
            );
        }
        this.session.advance(dt);
        // Keep the original panorama until a branch grows beyond its shores.
        let extent = innerExtent;
        for (const id of destinations) {
            const amount = THREE.MathUtils.smootherstep(this.session.fraction(id), 0, 1);
            extent = Math.max(extent, innerExtent + (extentOf(id) - innerExtent) * amount);
        }
        this.overviewScale = extent / innerExtent;
        for (const id of islands) {
            const land = this.lands[id];
            land.ground.update(passages);
            const amount = this.session.fraction(id);
            const ease = THREE.MathUtils.smootherstep(amount, 0, 1);
            land.root.visible = amount > 0;
            land.root.scale.setScalar(0.05 + 0.95 * ease);
            land.root.position.y = -1.7 * (1 - ease);
            if (land.bridge) {
                land.bridge.visible = amount > 0;
                land.bridge.scale.set(1, 0.1 + 0.9 * ease, 0.01 + 0.99 * ease);
            }
            if (land.mantle) {
                const planet = THREE.MathUtils.smootherstep(this.overview, 0.32, 0.83);
                land.mantle.visible = amount > 0 && planet > 0.001;
                land.mantle.position.y = -1 - 10 * (1 - planet);
                land.mantle.scale.setScalar((0.01 + 0.99 * ease) * this.overviewScale);
            }
            const discoverable = id !== 'origin' && this.session.discoverable(id);
            land.reveal = THREE.MathUtils.damp(land.reveal, discoverable ? 1 : 0, 2.6, dt);
            land.horizon.visible = land.reveal > 0.001 && ease < 0.96;
            const silhouette = land.reveal * (1 - ease);
            land.horizon.scale.setScalar(0.85 * silhouette);
            land.horizon.position.y = -0.35 * (1 - silhouette);
            land.bloom = THREE.MathUtils.damp(land.bloom, this.session.growth[id] / 5, 1.3, dt);
            if (id === 'origin') {
                const extent = 0.86 + 0.14 * land.bloom;
                land.terrain.scale.set(extent, 0.9 + 0.1 * land.bloom, extent);
            }
            const motion = land.motion;
            const weight = motion.weight;
            const energy = Math.max(land.impulse, Math.sqrt(weight));
            if (land.root.visible)
                land.art.update(time, land.bloom, energy, weight ? motion.pitchSum / weight : 0);
            if (weight > 0) {
                const fall = weight > 0.00001 ? Math.exp((-dt * motion.decaySum) / weight) : 0;
                motion.weight *= fall;
                motion.pitchSum *= fall;
                motion.decaySum *= fall;
            }
            land.impulse *= Math.exp(-dt * 4.3);
        }
        for (const id of destinations) {
            const stone = this.stones[id];
            const reveal = this.lands[id].reveal;
            stone.visible = reveal > 0.008 && !this.session.ready.has(id);
            const canConfirm = this.entrance === id && !this.session.forming;
            stone.scale.setScalar(reveal * (canConfirm ? 1.08 : 1));
            stone.material.emissiveIntensity = THREE.MathUtils.damp(
                stone.material.emissiveIntensity,
                canConfirm ? 0.48 : 0.08,
                12,
                dt,
            );
        }
    }
}
