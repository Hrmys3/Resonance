import { ModalExplorer } from './ModalExplorer';
import * as THREE from 'three';
import { Composition, type CompositionNote } from './Composition';
import { CompositionStore } from './CompositionStore';
import { Entity } from '../entities/Entity';
import { MusicalObject } from '../entities/MusicalObject';
import { AudioManager } from '../audio/AudioManager';
import { ParticleSystem } from '../particles/ParticleSystem';
import { getNoteName } from '../music/MusicTheory';
import { PlanetFormation } from '../world/PlanetFormation';

export class CreationWorld {
    active = false;
    get playableObjects() {
        const manual = [...this.nodes.values()].map((node) => ({
            position: node.position,
            note: node.note,
            play: () => node.play(),
        }));
        return [...(this.explorer.enabled ? this.explorer.notes : []), ...manual];
    }
    followPlayer(position: THREE.Vector3) {
        this.explorer.followPlayer(position);
    }
    degree(note: number) {
        return this.explorer.degree(note);
    }
    canPlay(ray: THREE.Raycaster) {
        return !!this.hit(ray) || (this.explorer.enabled && this.explorer.hasHit(ray));
    }
    remotePlay(ray: THREE.Raycaster) {
        const node = this.hit(ray)?.[1];
        if (node) {
            node.play();
            return true;
        }
        return this.explorer.enabled && this.explorer.click(ray);
    }

    private explorer: ModalExplorer;
    readonly model = new Composition();
    private store = new CompositionStore();
    private restored = false;
    private nodes = new Map<number, MusicalObject>();
    private ages = new Map<number, number>();
    private labels = new Map<number, HTMLElement>();
    private selected = new Set<number>();
    private decorations = new THREE.Group();
    private panel: HTMLElement;
    private entry: HTMLButtonElement;
    private placing = true;
    private cues: { time: number; ids: number[] }[] = [];
    private playbackEnd = 0;
    private decorationAge = 0;
    private hover?: MusicalObject;
    private lineMaterial = new THREE.LineBasicMaterial({
        color: '#9fe5d4',
        transparent: true,
        opacity: 0.75,
    });
    private leafMaterial = new THREE.MeshStandardMaterial({
        color: '#80c9ae',
        emissive: '#285f4c',
        emissiveIntensity: 0.6,
    });

    constructor(
        private scene: THREE.Scene,
        private planet: PlanetFormation,
        private audio: AudioManager,
        private particles: ParticleSystem,
        private onOpen: () => void,
    ) {
        this.explorer = new ModalExplorer(
            scene,
            planet.center,
            audio,
            particles,
            (pitches, positions) => {
                if (this.model.notes.length + pitches.length > 16 || this.model.chords.length >= 8)
                    throw new Error('空间不足：保留和弦需要足够的音符位置和一个和弦位置。');
                const notes = pitches.map((pitch, i) =>
                    this.model.add(
                        pitch,
                        positions[i]
                            .clone()
                            .sub(planet.center)
                            .normalize()
                            .multiplyScalar(10)
                            .add(planet.center)
                            .toArray() as [number, number, number],
                    ),
                );
                notes.forEach((note) => this.createNode(note));
                const chord = this.model.combine(notes.map((note) => note.id));
                this.rebuild();
                this.chordSelect.value = String(chord.id);
                this.save();
                this.panel.dataset.notes = String(this.model.notes.length);
                this.status('和弦已保留。可以点击“加入序列”连接到作品中。');
            },
        );
        scene.add(this.decorations);
        this.entry = document.createElement('button');
        this.entry.id = 'creation-entry';
        this.entry.textContent = '自由创作';
        this.entry.hidden = true;
        this.entry.style.cssText = 'position:absolute;right:24px;bottom:160px;z-index:5';
        document.body.append(this.entry);
        this.panel = document.createElement('section');
        this.panel.id = 'creation-panel';
        this.panel.style.cssText =
            'position:absolute;right:24px;top:24px;width:310px;padding:16px;background:#10232eed;z-index:5;border:1px solid #34505c;border-radius:8px';
        this.panel.innerHTML = `<h2 style="font-size:16px">创作你的音乐世界</h2>
            <button id="creation-mode">切换到手动种音</button><button id="creation-keep">保留和弦</button><button id="creation-review">回看和弦知识</button><p>WASD 探索调式区域，用 1–7 演奏三和弦，Shift＋1–7 演奏七和弦；站到晶体下按空格。鼠标可远距离点击晶体。切换到手动种音后，点击星球种下音符。拖动环绕；点晶体选音，再将三或四个音组合成和弦。</p>
            <label>音高 <select id="creation-pitch" aria-label="音高">${Array.from(
                { length: 37 },
                (_, i) => 48 + i,
            )
                .map((n) => `<option value="${n}">${getNoteName(n)}</option>`)
                .join('')}</select></label>
            <button id="creation-apply">修改选中音高</button>
            <button id="creation-place" aria-pressed="true">放置音符：开</button>
            <button id="creation-deselect">取消选择</button>
            <button id="creation-combine">组合和弦</button>
            <label>和弦 <select id="creation-chord" aria-label="已构建和弦"></select></label>
            <button id="creation-append">加入序列</button>
            <p id="creation-sequence">尚未连接序列</p>
            <button id="creation-play">播放作品</button><button id="creation-stop">停止作品</button>
            <button id="creation-clear">清空作品</button><button id="creation-exit">返回探索</button>
            <p id="creation-save" role="status">作品自动保存在此浏览器。</p><p id="creation-status" role="status">先在星球上放置 C、E、G。</p>`;
        this.panel.hidden = true;
        document.body.append(this.panel);
        this.entry.onclick = () => {
            this.onOpen();
            this.active = true;
            this.panel.hidden = false;
            this.entry.hidden = true;
        };
        this.bind('mode', () => {
            this.explorer.enabled = !this.explorer.enabled;
            this.panel.querySelector('#creation-mode')!.textContent = this.explorer.enabled
                ? '切换到手动种音'
                : '探索调式区域';
        });
        this.bind('keep', () => this.explorer.keep());
        this.bind('review', () => this.explorer.review());
        this.bind('exit', () => this.close());
        this.bind('stop', () => {
            this.stop();
            this.status('播放已停止。');
        });
        this.bind('clear', () => this.clear());
        this.bind('place', () => {
            this.placing = !this.placing;
            const button = this.panel.querySelector('#creation-place')!;
            button.textContent = `放置音符：${this.placing ? '开' : '关'}`;
            button.setAttribute('aria-pressed', String(this.placing));
        });
        this.bind('deselect', () => {
            this.selected.clear();
            this.status('选择已清除。');
        });
        this.bind('apply', () => {
            if (this.selected.size !== 1) throw new Error('选择一个晶体，再修改音高。');
            this.stop();
            const id = [...this.selected][0];
            this.model.change(id, this.pitch);
            const node = this.nodes.get(id)!;
            node.setNote(this.pitch);
            this.labels.get(id)!.textContent = getNoteName(this.pitch);
            const position = this.model.notes.find((n) => n.id === id)!.position;
            const normal = new THREE.Vector3(...position).sub(this.planet.center).normalize();
            node.entity.basePosition
                .set(...position)
                .addScaledVector(normal, 0.45 + (node.note - 60) * 0.06);
            node.object3D.position.copy(node.entity.basePosition);
            this.rebuild();
            this.nodes.get(id)!.play();
            this.save();
            this.status('音高已修改；不再构成三和弦的结构与序列节点已移除。');
        });
        this.bind('combine', () => {
            const chord = this.model.combine([...this.selected]);
            this.stop();
            this.rebuild();
            this.chordSelect.value = String(chord.id);
            this.sound(chord.notes);
            this.save();
            this.status(`${this.model.identify(chord.notes)!.name} · 结构周围长出了植物。`);
        });
        this.bind('append', () => {
            if (!this.chordSelect.value) throw new Error('先组合一个和弦。');
            this.stop();
            this.model.append(Number(this.chordSelect.value));
            this.rebuild();
            this.save();
            this.status('和弦已加入序列，光路连接了它们。');
        });
        this.bind('play', () => this.play());
        window.addEventListener('blur', () => {
            if (this.active) this.stop();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.active) this.stop();
        });
    }

    private get pitch() {
        return Number(this.panel.querySelector<HTMLSelectElement>('#creation-pitch')!.value);
    }
    private get chordSelect() {
        return this.panel.querySelector<HTMLSelectElement>('#creation-chord')!;
    }
    private bind(id: string, action: () => void) {
        this.panel.querySelector(`#creation-${id}`)!.addEventListener('click', () => {
            try {
                action();
            } catch (error) {
                this.status((error as Error).message);
            }
        });
    }
    private status(text: string) {
        this.panel.querySelector('#creation-status')!.textContent = text;
    }

    private hit(ray: THREE.Raycaster) {
        const hit = ray.intersectObjects(
            [...this.nodes.values()].flatMap((n) => n.entity.meshes),
        )[0];
        const surface = this.planet.hit(ray);
        if (!hit || (surface && hit.distance > surface.distance + 0.1)) return undefined;
        return [...this.nodes].find(([, n]) => n.entity.meshes.includes(hit.object));
    }

    pointer(ray: THREE.Raycaster) {
        if (this.explorer.enabled) return this.canPlay(ray) || !!this.planet.hit(ray);
        const node = this.hit(ray)?.[1];
        if (node !== this.hover) {
            this.hover?.onHoverEnd();
            node?.onHover();
            this.hover = node;
        }
        return !!node || (this.placing && !!this.planet.hit(ray));
    }

    click(ray: THREE.Raycaster) {
        if (this.explorer.enabled) {
            if (this.explorer.click(ray)) return;
            const node = this.hit(ray)?.[1];
            if (node) {
                node.play();
                return;
            }
            const surface = this.planet.hit(ray);
            if (surface) this.explorer.select(surface.point);
            return;
        }
        const hit = this.hit(ray);
        if (hit) {
            const [id, node] = hit;
            if (this.selected.has(id)) this.selected.delete(id);
            else if (this.selected.size < 4) this.selected.add(id);
            else {
                this.status('已选择四个音。先取消选择再更换。');
                return;
            }
            this.stop();
            node.play();
            this.status(
                `已选择：${[...this.selected].map((id) => getNoteName(this.nodes.get(id)!.note)).join(' + ') || '无'}`,
            );
            return;
        }
        const surface = this.planet.hit(ray);
        if (!this.placing || !surface) return;
        try {
            this.stop();
            const note = this.model.add(
                this.pitch,
                surface.point.toArray() as [number, number, number],
            );
            const node = this.createNode(note);
            this.save();
            node.play();
            this.particles.burst(surface.point, node.entity.color, 25, 0.6);
            this.status(`${getNoteName(note.pitch)} 已生长。点击晶体选择它。`);
            this.panel.dataset.notes = String(this.model.notes.length);
        } catch (error) {
            this.status((error as Error).message);
        }
    }

    private createNode(note: CompositionNote) {
        const normal = new THREE.Vector3(...note.position).sub(this.planet.center).normalize();
        const entity = new Entity(
            'crystal',
            100 + note.id,
            new THREE.Vector3(...note.position).addScaledVector(
                normal,
                0.45 + (note.pitch - 60) * 0.06,
            ),
            0.42,
            '#b6e7c8',
            'crystal',
        );
        entity.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
        this.scene.add(entity.group);
        const node = new MusicalObject(entity, note.pitch, this.audio);
        this.nodes.set(note.id, node);
        this.ages.set(note.id, 0);
        const label = document.createElement('div');
        label.className = 'label';
        label.dataset.creationNote = String(note.id);
        document.body.append(label);
        label.hidden = !this.active;
        label.textContent = getNoteName(note.pitch);
        this.labels.set(note.id, label);
        return node;
    }

    private save() {
        this.panel.querySelector('#creation-save')!.textContent = this.store.save(this.model)
            ? '已保存到此浏览器。'
            : '当前浏览器无法保存，作品保留在本次会话。';
    }

    private restore() {
        this.restored = true;
        const result = this.store.load(this.model);
        if (result === 'loaded') {
            this.model.notes.forEach((note) => this.createNode(note));
            this.rebuild();
            this.panel.dataset.notes = String(this.model.notes.length);
            this.panel.querySelector('#creation-save')!.textContent = '已恢复上次保存的作品。';
        } else if (result !== 'empty') {
            this.panel.querySelector('#creation-save')!.textContent =
                result === 'invalid'
                    ? '保存的数据无法读取，可以重新创作。'
                    : '当前浏览器无法读取保存，作品保留在本次会话。';
        }
    }

    private pulse(ids: number[]) {
        ids.forEach((id) => {
            const node = this.nodes.get(id)!;
            node.entity.onClick(0.8);
            this.particles.burst(node.position, node.entity.color, 20, 0.5);
        });
    }
    private sound(ids: number[]) {
        const nodes = ids.map((id) => this.nodes.get(id)!);
        this.audio.playChord(
            nodes.map((n) => n.note),
            { positions: nodes.map((n) => n.position) },
        );
        this.pulse(ids);
    }
    private play() {
        this.stop();
        if (!this.model.notes.length) {
            this.status('先在星球上放置音符。');
            return;
        }
        const ids = this.model.sequence.length
            ? this.model.sequence
            : this.model.chords.map((c) => c.id);
        if (ids.length) {
            const groups = ids.map((id) => this.model.chords.find((c) => c.id === id)!.notes);
            const times = this.audio.playProgression(
                groups.map((group) => ({
                    notes: group.map((id) => this.nodes.get(id)!.note),
                    positions: group.map((id) => this.nodes.get(id)!.position),
                })),
            );
            this.cues = times.map((time, i) => ({ time, ids: groups[i] }));
        } else {
            const notes = [...this.nodes];
            const times = this.audio.playScale(
                notes.map(([, n]) => n.note),
                { positions: notes.map(([, n]) => n.position) },
            );
            this.cues = times.map((time, i) => ({ time, ids: [notes[i][0]] }));
        }
        this.playbackEnd = (this.cues.at(-1)?.time ?? this.audio.currentTime) + 2.2;
        this.panel.dataset.playing = 'true';
        this.status('正在演奏你的作品，发声的晶体会亮起。');
    }
    stop() {
        this.cues = [];
        this.playbackEnd = 0;
        this.panel.dataset.playing = 'false';
        this.audio.reset();
    }

    private clearDecorations() {
        this.decorations.children.forEach((object) => {
            const mesh = object as THREE.Mesh;
            mesh.geometry?.dispose();
        });
        this.decorations.clear();
    }
    private rebuild() {
        this.clearDecorations();
        this.decorationAge = 0;
        const previous = this.chordSelect.value;
        this.chordSelect.replaceChildren();
        this.model.chords.forEach((chord) => {
            const nodes = chord.notes.map((id) => this.nodes.get(id)!);
            const option = new Option(
                `${this.model.identify(chord.notes)!.name} · ${chord.id}`,
                String(chord.id),
            );
            this.chordSelect.add(option);
            this.decorations.add(
                new THREE.LineLoop(
                    new THREE.BufferGeometry().setFromPoints(nodes.map((n) => n.position)),
                    this.lineMaterial,
                ),
            );
            nodes.forEach((node) => {
                const normal = node.position.clone().sub(this.planet.center).normalize();
                const plant = new THREE.Mesh(
                    new THREE.ConeGeometry(0.16, 0.65, 5),
                    this.leafMaterial,
                );
                plant.position
                    .copy(node.position)
                    .addScaledVector(normal, -0.4)
                    .add(new THREE.Vector3(0.35, 0, 0));
                plant.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
                this.decorations.add(plant);
            });
        });
        if ([...this.chordSelect.options].some((o) => o.value === previous))
            this.chordSelect.value = previous;
        const points = this.model.sequence.map((id) => {
            const chord = this.model.chords.find((c) => c.id === id)!;
            return chord.notes
                .reduce((sum, id) => sum.add(this.nodes.get(id)!.position), new THREE.Vector3())
                .divideScalar(chord.notes.length);
        });
        if (points.length > 1) {
            const curve: THREE.Vector3[] = [];
            for (let i = 1; i < points.length; i++) {
                for (let j = 0; j <= 20; j++) {
                    const point = points[i - 1]
                        .clone()
                        .lerp(points[i], j / 20)
                        .sub(this.planet.center);
                    if (point.lengthSq() < 0.01) point.copy(points[i - 1]).sub(this.planet.center);
                    curve.push(point.normalize().multiplyScalar(10.2).add(this.planet.center));
                }
            }
            this.decorations.add(
                new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve), this.lineMaterial),
            );
        }
        this.panel.querySelector('#creation-sequence')!.textContent = this.model.sequence.length
            ? this.model.sequence
                  .map(
                      (id) =>
                          this.model.identify(this.model.chords.find((c) => c.id === id)!.notes)!
                              .name,
                  )
                  .join(' → ')
            : '尚未连接序列';
        this.panel.dataset.chords = String(this.model.chords.length);
        this.panel.dataset.sequence = String(this.model.sequence.length);
    }

    clear() {
        this.explorer.reset();
        this.stop();
        for (const node of this.nodes.values()) {
            this.scene.remove(node.object3D);
            node.object3D.traverse((object) => {
                if (object instanceof THREE.Mesh) object.geometry.dispose();
            });
            node.entity.material.dispose();
        }
        this.nodes.clear();
        this.labels.forEach((label) => label.remove());
        this.labels.clear();
        this.ages.clear();
        this.selected.clear();
        this.hover = undefined;
        this.model.clear();
        this.restored = true;
        this.panel.querySelector('#creation-save')!.textContent = this.store.clear()
            ? '保存的作品已清除。'
            : '本次作品已清空，但无法删除浏览器中的保存。';
        this.rebuild();
        this.panel.dataset.notes = '0';
        this.status('作品已清空。可以重新种下音符。');
    }
    close() {
        this.stop();
        this.active = false;
        this.panel.hidden = true;
        this.labels.forEach((label) => (label.hidden = true));
        this.hover?.onHoverEnd();
        this.hover = undefined;
    }
    reset() {
        this.clear();
        this.close();
        this.entry.hidden = true;
    }

    update(dt: number, time: number, camera: THREE.Camera) {
        this.explorer.update(
            dt,
            camera,
            this.active || (this.planet.state.completed && !this.planet.presenting),
        );
        if (this.planet.state.completed && !this.restored) this.restore();
        this.decorationAge += dt;
        this.decorations.children.forEach((object) => {
            if (object instanceof THREE.Mesh)
                object.scale.setScalar(
                    Math.max(0.001, THREE.MathUtils.smoothstep(this.decorationAge, 0, 1.5)),
                );
        });
        this.entry.hidden = this.active || !this.planet.state.completed || this.planet.presenting;
        for (const [id, node] of this.nodes) {
            const data = this.model.notes.find((n) => n.id === id)!;
            const normal = new THREE.Vector3(...data.position).sub(this.planet.center).normalize();
            node.entity.basePosition
                .set(...data.position)
                .addScaledVector(normal, 0.45 + (node.note - 60) * 0.06);
            node.update(dt, time, camera);
            const age = (this.ages.get(id) ?? 0) + dt;
            this.ages.set(id, age);
            node.object3D.scale.setScalar(
                Math.max(
                    0.001,
                    THREE.MathUtils.smoothstep(age, 0, 1.5) * (this.selected.has(id) ? 0.52 : 0.42),
                ),
            );
            const point = node.position.clone().addScaledVector(normal, 0.8).project(camera);
            const label = this.labels.get(id)!;
            const center = node.position.clone().project(camera);
            label.dataset.hitX = String(((center.x + 1) * innerWidth) / 2);
            label.dataset.hitY = String(((1 - center.y) * innerHeight) / 2);
            label.hidden =
                !this.active ||
                point.z > 1 ||
                normal.dot(camera.position.clone().sub(node.position)) < 0;
            label.textContent = getNoteName(node.note);
            label.style.left = `${((point.x + 1) * innerWidth) / 2}px`;
            label.style.top = `${((1 - point.y) * innerHeight) / 2}px`;
        }
        while (this.cues.length && this.cues[0].time <= this.audio.currentTime)
            this.pulse(this.cues.shift()!.ids);
        if (this.playbackEnd && this.audio.currentTime >= this.playbackEnd) {
            this.playbackEnd = 0;
            this.panel.dataset.playing = 'false';
            this.status('作品播放完成。继续修改这个世界。');
        }
    }
}
