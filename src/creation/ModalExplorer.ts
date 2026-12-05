import { TonalityPanel } from '../ui/TonalityPanel';
import * as THREE from 'three';
import {
    modalRegions,
    regionAt,
    modalChord,
    modalSource,
    mixtureSource,
    modulationSource,
    regionBounds,
    regionDirection,
    regionTransition,
    type ModalChord,
} from '../music/ModalRegions';
import { AudioManager } from '../audio/AudioManager';
import { ParticleSystem } from '../particles/ParticleSystem';

export class ModalExplorer {
    readonly notes: {
        position: THREE.Vector3;
        note: number;
        region: number;
        slot: number;
        play: (seventh?: boolean) => void;
    }[] = [];
    private tonality: TonalityPanel;
    private instruments = new THREE.Group();
    private playerRegion = 0;
    followPlayer(position: THREE.Vector3) {
        const relative = position.clone().sub(this.center);
        this.playerRegion = regionAt(relative.x, relative.z, relative.y);
        this.region = this.playerRegion;
    }
    private hit(ray: THREE.Raycaster) {
        if (!this.instruments.visible) return undefined;
        const hit = ray.intersectObjects(this.instruments.children)[0];
        if (
            !hit ||
            hit.point.clone().sub(this.center).dot(ray.ray.origin.clone().sub(hit.point)) <= 0
        )
            return undefined;
        return hit;
    }
    hasHit(ray: THREE.Raycaster) {
        return !!this.hit(ray);
    }
    click(ray: THREE.Raycaster) {
        const hit = this.hit(ray);
        if (!hit) return false;
        const index = this.instruments.children.indexOf(hit.object);
        this.notes[index].play();
        return true;
    }
    enabled = true;
    private active = false;
    private available = false;
    private seventh = false;
    private stableRegion?: number;
    private candidateRegion = -1;
    private candidateAge = 0;
    private nextTransition = 0;
    private lastTransition?: { from: number; to: number };
    private transitionCues: { time: number; positions: THREE.Vector3[] }[] = [];
    private regionPulse = 0;
    private sourceLink = document.createElement('a');
    private boundaries = new THREE.Group();
    private region = 0;
    private anchor = new THREE.Vector3();
    private regions = new THREE.Group();
    private preview = new THREE.Group();
    private crystals: THREE.Mesh[] = [];
    private current?: ModalChord;
    private reading?: Pick<ModalChord, 'key' | 'name' | 'cards'>;
    private pending?: Pick<ModalChord, 'key' | 'name' | 'cards'>;
    private seen = new Set<string>();
    private page = 0;
    private letters = 0;
    private pulse = 0;
    private box = document.createElement('section');
    private text = document.createElement('p');
    private hint = document.createElement('small');
    private badge = document.createElement('div');
    private saved = false;
    private tuningNotice = '';

    constructor(
        scene: THREE.Scene,
        private center: THREE.Vector3,
        private audio: AudioManager,
        private particles: ParticleSystem,
        private retain: (notes: number[], positions: THREE.Vector3[]) => void,
    ) {
        this.tonality = new TonalityPanel(
            (notes) => {
                this.audio.playChord(notes, {
                    positions: notes.map(() => this.anchor.clone()),
                    velocity: 0.45,
                });
                this.regionPulse = 1;
                this.particles.burst(
                    this.anchor,
                    new THREE.Color(modalRegions[this.playerRegion].color),
                    20,
                    0.4,
                );
            },
            (region, saved) => {
                this.refreshNotes();
                this.current = this.reading = this.pending = undefined;
                this.lastTransition = undefined;
                this.transitionCues = [];
                this.region = region;
                this.anchor
                    .copy(new THREE.Vector3(...regionDirection(region)))
                    .multiplyScalar(10.12)
                    .add(this.center);
                this.play(0);
                this.tuningNotice = saved ? '' : ' · 调性仅在本次会话生效';
            },
        );
        for (let region = 0; region < modalRegions.length; region++) {
            for (let degree = 0; degree < 10; degree++) {
                const direction = new THREE.Vector3(...regionDirection(region, degree));
                const position = direction.clone().multiplyScalar(12.1).add(center);
                const mesh = new THREE.Mesh(
                    new THREE.OctahedronGeometry(0.36),
                    new THREE.MeshBasicMaterial({ color: modalRegions[region].color }),
                );
                mesh.position.copy(position);
                mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
                this.instruments.add(mesh);
                this.notes.push({
                    position,
                    note: modalChord(region, degree).notes[0],
                    slot: (degree + 1) % 10,
                    region,
                    play: (seventh = this.seventh) => {
                        this.region = region;
                        this.anchor.copy(direction).multiplyScalar(10.12).add(center);
                        this.play(degree, seventh);
                    },
                });
            }
        }
        scene.add(this.instruments);
        this.anchor.copy(center).add(new THREE.Vector3(0, 8, 6));
        for (let i = 0; i < modalRegions.length; i++) {
            const bounds = regionBounds(i);
            const patch = new THREE.Mesh(
                new THREE.SphereGeometry(
                    10.08,
                    32,
                    24,
                    bounds.phiStart,
                    bounds.phiLength,
                    bounds.thetaStart,
                    bounds.thetaEnd - bounds.thetaStart,
                ),
                new THREE.MeshBasicMaterial({
                    color: modalRegions[i].color,
                    transparent: true,
                    opacity: 0.12,
                    depthWrite: false,
                }),
            );
            patch.position.copy(center);
            this.regions.add(patch);
        }
        const boundaryMaterial = new THREE.LineBasicMaterial({
            color: '#bce6db',
            transparent: true,
            opacity: 0.6,
        });
        for (let i = 0; i < 3; i++) {
            const angle = (i * Math.PI * 2) / 3;
            const points = Array.from({ length: 65 }, (_, j) =>
                new THREE.Vector3(
                    Math.cos(angle) * Math.sin((j * Math.PI) / 64),
                    Math.cos((j * Math.PI) / 64),
                    Math.sin(angle) * Math.sin((j * Math.PI) / 64),
                )
                    .multiplyScalar(10.13)
                    .add(center),
            );
            this.boundaries.add(
                new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), boundaryMaterial),
            );
        }
        for (const y of [-1 / 3, 1 / 3]) {
            const points = Array.from({ length: 96 }, (_, j) =>
                new THREE.Vector3(
                    Math.cos((j * Math.PI) / 48) * Math.sqrt(1 - y * y),
                    y,
                    Math.sin((j * Math.PI) / 48) * Math.sqrt(1 - y * y),
                )
                    .multiplyScalar(10.13)
                    .add(center),
            );
            this.boundaries.add(
                new THREE.LineLoop(
                    new THREE.BufferGeometry().setFromPoints(points),
                    boundaryMaterial,
                ),
            );
        }
        scene.add(this.boundaries);
        for (let i = 0; i < 4; i++) {
            const mesh = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.4),
                new THREE.MeshBasicMaterial({ color: '#aee8cf' }),
            );
            this.crystals.push(mesh);
            this.preview.add(mesh);
        }
        this.preview.add(
            new THREE.LineLoop(
                new THREE.BufferGeometry(),
                new THREE.LineBasicMaterial({ color: '#b5eedb' }),
            ),
        );
        scene.add(this.regions, this.preview);
        this.box.id = 'modal-dialogue';
        this.box.setAttribute('aria-label', '和弦知识');
        const next = document.createElement('button');
        next.textContent = '继续 · E / Enter';
        next.onclick = () => this.advance();
        const source = this.sourceLink;
        source.textContent = '知识来源';
        source.href = modalSource;
        source.target = '_blank';
        source.rel = 'noopener';
        this.box.append(this.text, this.hint, next, source);
        const modeButton = document.createElement('button');
        modeButton.id = 'modal-chord-mode';
        modeButton.textContent = '鼠标 / 空格：三和弦';
        modeButton.onclick = () => {
            this.seventh = !this.seventh;
            modeButton.textContent = `鼠标 / 空格：${this.seventh ? '七和弦' : '三和弦'}`;
            modeButton.setAttribute('aria-pressed', String(this.seventh));
        };
        modeButton.setAttribute('aria-pressed', 'false');
        const replayButton = document.createElement('button');
        replayButton.id = 'modal-transition-replay';
        replayButton.textContent = '重听区域连接';
        replayButton.onclick = () => {
            if (this.lastTransition)
                this.connectRegions(this.lastTransition.from, this.lastTransition.to);
        };
        const toolbar = document.createElement('div');
        toolbar.id = 'modal-toolbar';
        const tonalityButton = document.createElement('button');
        tonalityButton.textContent = '选择调性 · R';
        tonalityButton.onclick = () => this.openTonality();
        toolbar.append(modeButton, replayButton, tonalityButton);
        document.body.append(toolbar);
        this.badge.id = 'modal-region';
        document.body.append(this.box, this.badge);
        window.addEventListener(
            'keydown',
            (event) => {
                if (
                    (!this.active && !(this.available && event.key.toLowerCase() === 'r')) ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.altKey ||
                    (event.target instanceof HTMLElement &&
                        ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName))
                )
                    return;
                const key = event.key.toLowerCase();
                if (!['e', 'enter', 'escape', 'r'].includes(key)) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                if (event.repeat) return;
                if (key === 'r') this.openTonality();
                else if (key === 'escape') this.reading = this.pending = undefined;
                else this.advance();
            },
            true,
        );
    }
    private openTonality() {
        this.anchor
            .copy(new THREE.Vector3(...regionDirection(this.playerRegion)))
            .multiplyScalar(10.12)
            .add(this.center);
        this.tonality.show(this.playerRegion);
    }
    private refreshNotes() {
        this.notes.forEach(
            (object, i) => (object.note = modalChord(object.region, i % 10).notes[0]),
        );
    }
    resetTonalities() {
        this.tuningNotice = '';
        this.tonality.reset();
        this.refreshNotes();
    }
    select(position: THREE.Vector3) {
        this.anchor.copy(position);
        const relative = position.clone().sub(this.center);
        this.region = regionAt(relative.x, relative.z, relative.y);
        this.current = undefined;
        this.preview.visible = false;
    }
    private positions() {
        const normal = this.anchor.clone().sub(this.center).normalize();
        const side = new THREE.Vector3().crossVectors(normal, new THREE.Vector3(0, 1, 0));
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        side.normalize();
        return this.current!.notes.map((_, i) =>
            this.anchor
                .clone()
                .addScaledVector(
                    normal,
                    0.8 + (this.current!.notes[i] - this.current!.notes[0]) * 0.09,
                )
                .addScaledVector(side, (i - (this.current!.notes.length - 1) / 2) * 1.2),
        );
    }
    play(degree: number, seventh = this.seventh) {
        this.current = modalChord(this.region, degree, seventh);
        this.crystals.forEach((mesh, i) => (mesh.visible = i < this.current!.notes.length));
        this.saved = false;
        const positions = this.positions();
        this.audio.playChord(this.current.notes, { positions, velocity: 0.45 });
        positions.forEach((position, i) => {
            this.crystals[i].position.copy(position);
            this.particles.burst(
                position,
                new THREE.Color(modalRegions[this.region].color),
                18,
                0.5,
            );
        });
        const line = this.preview.children[4] as THREE.LineLoop;
        line.geometry.dispose();
        line.geometry = new THREE.BufferGeometry().setFromPoints(positions);
        this.pulse = 1;
        if (!this.seen.has(this.current.key)) {
            if (this.reading) this.pending = this.current;
            else this.show(this.current);
        }
    }
    private connectRegions(from: number, to: number) {
        const transition = regionTransition(from, to);
        this.lastTransition = { from, to };
        this.nextTransition = this.audio.currentTime + 3;
        const positions = transition.chords.map((notes, i) =>
            notes.map((_, j) =>
                new THREE.Vector3(...regionDirection(i === 0 ? from : to, j + 1))
                    .multiplyScalar(11)
                    .add(this.center),
            ),
        );
        const times = this.audio.playProgression(
            transition.chords.map((notes, i) => ({ notes, positions: positions[i] })),
            0.7,
        );
        this.transitionCues = times.map((time, i) => ({ time, positions: positions[i] }));
        const card = {
            key: `transition:${from}:${to}`,
            name: transition.name,
            cards: [
                transition.text,
                `聆听旧区域主和弦 → ${transition.bridgeName} → 新区域主和弦。连接约两秒；进入新区后数字键已对应新的音阶。`,
                `${modalRegions[to].background}\n可以用“重听区域连接”再次比较。`,
            ],
        };
        if (this.reading) this.pending = card;
        else this.show(card);
    }
    private show(chord: Pick<ModalChord, 'key' | 'name' | 'cards'>) {
        this.reading = chord;
        this.page = 0;
        this.letters = 0;
        this.seen.add(chord.key);
    }
    review() {
        if (this.current) this.show(this.current);
    }
    keep() {
        if (!this.current || this.saved) return;
        this.retain(this.current.notes, this.positions());
        this.saved = true;
    }
    private advance() {
        if (!this.reading) return;
        const content = this.reading.cards[this.page];
        if (this.letters < content.length) {
            this.letters = content.length;
            return;
        }
        if (++this.page < 3) {
            this.letters = 0;
            return;
        }
        this.reading = undefined;
        if (this.pending) {
            const next = this.pending;
            this.pending = undefined;
            this.show(next);
        }
    }
    reset() {
        this.tonality.close();
        this.current = this.reading = this.pending = undefined;
        this.seventh = false;
        const modeButton = document.getElementById('modal-chord-mode')!;
        modeButton.textContent = '鼠标 / 空格：三和弦';
        modeButton.setAttribute('aria-pressed', 'false');
        this.seen.clear();
        this.stableRegion = undefined;
        this.candidateAge = 0;
        this.nextTransition = 0;
        this.lastTransition = undefined;
        this.transitionCues = [];
    }
    update(dt: number, camera: THREE.Camera, active: boolean) {
        this.available = active;
        this.active = active && this.enabled;
        document.body.classList.toggle('modal-exploring', this.active);
        this.regions.visible = this.active;
        this.instruments.visible = this.active;
        this.boundaries.visible = this.active;
        document.getElementById('modal-toolbar')!.hidden = !this.active;
        (document.getElementById('modal-transition-replay') as HTMLButtonElement).disabled =
            !this.lastTransition;
        this.preview.visible = this.active && !!this.current;
        this.box.hidden = !this.active || !this.reading;
        this.box.dataset.lesson = this.reading?.key ?? '';
        this.badge.dataset.region = String(this.playerRegion);
        this.badge.hidden = !this.active;
        if (!this.active) {
            if (!this.available && this.tonality.open) this.tonality.close();
            this.candidateAge = 0;
            this.transitionCues = [];
            return;
        }
        if (this.tonality.open) return;
        if (this.stableRegion === undefined) this.stableRegion = this.playerRegion;
        if (this.candidateRegion !== this.playerRegion) {
            this.candidateRegion = this.playerRegion;
            this.candidateAge = 0;
        }
        this.candidateAge += dt;
        if (
            this.playerRegion !== this.stableRegion &&
            this.candidateAge > 0.7 &&
            this.audio.currentTime >= this.nextTransition
        ) {
            this.connectRegions(this.stableRegion, this.playerRegion);
            this.stableRegion = this.playerRegion;
        }
        while (
            this.transitionCues.length &&
            this.transitionCues[0].time <= this.audio.currentTime
        ) {
            const cue = this.transitionCues.shift()!;
            this.regionPulse = 1;
            cue.positions.forEach((position) =>
                this.particles.burst(
                    position,
                    new THREE.Color(modalRegions[this.playerRegion].color),
                    12,
                    0.4,
                ),
            );
        }
        this.regionPulse *= Math.exp(-dt * 4);
        this.regions.children.forEach(
            (object, i) =>
                (((object as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity =
                    i === this.playerRegion ? 0.24 + this.regionPulse * 0.12 : 0.08),
        );
        this.badge.textContent = `${modalRegions[this.playerRegion].name} · WASD 探索区域 · 1–0 三和弦 · Shift＋1–0 七和弦 · R 选择调性 · 空格触发头顶晶体\n${modalRegions[this.playerRegion].spelling.map((name, i) => `${i + 1}: ${name}`).join('   ')}   8 / 9 / 0: 扩展和弦\n${this.current?.name ?? '选择一个音作为根音'}${this.saved ? ' · 已保留' : ''}${this.tuningNotice}`;
        this.pulse *= Math.exp(-dt * 3);
        this.crystals.forEach((mesh, i) =>
            mesh.scale.setScalar(
                1 +
                    this.pulse * 0.3 +
                    (this.reading?.key === this.current?.key && this.page === 0 && i === 0
                        ? 0.2
                        : 0),
            ),
        );
        if (!this.reading) return;
        this.sourceLink.href = this.reading.key.startsWith('transition:')
            ? modulationSource
            : Number(this.reading.key.split(':').at(-2)) >= 7
              ? mixtureSource
              : modalSource;
        const content = this.reading.cards[this.page];
        this.letters = Math.min(content.length, this.letters + dt * 32);
        this.text.textContent = `${this.reading.name}\n${content.slice(0, Math.floor(this.letters))}`;
        this.hint.textContent = `${this.page + 1}/3 · E / Enter ${this.letters < content.length ? '显示全文' : this.page < 2 ? '下一页' : '关闭'} · Esc 关闭${this.pending ? ' · 有新的和弦待介绍' : ''}`;
        const point = this.anchor.clone().project(camera);
        this.box.style.left = `${THREE.MathUtils.clamp(((point.x + 1) * innerWidth) / 2 - 180, 16, Math.max(16, innerWidth - 700))}px`;
        this.box.style.top = `${THREE.MathUtils.clamp(((1 - point.y) * innerHeight) / 2 + 55, 85, Math.max(85, innerHeight - this.box.offsetHeight - 120))}px`;
    }
}
