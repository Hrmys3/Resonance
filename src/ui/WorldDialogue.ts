import * as THREE from 'three';

/** Presents existing chapter content and actions beside their spatial teaching target. */
export class WorldDialogue {
    private box = document.createElement('section');
    private text = document.createElement('p');
    private hint = document.createElement('small');
    private actions = document.createElement('div');
    private content = '';
    private letters = 0;
    private active = false;
    private arrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(),
        1,
        '#a6efce',
    );
    private ghost = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45),
        new THREE.MeshBasicMaterial({
            color: '#a6efce',
            wireframe: true,
            transparent: true,
            opacity: 0.5,
        }),
    );
    private halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 12, 8),
        new THREE.MeshBasicMaterial({
            color: '#a6efce',
            transparent: true,
            opacity: 0.12,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }),
    );
    private focusTime = 0;
    private screenPosition?: { left: number; top: number };

    constructor(
        scene: THREE.Scene,
        private shortcut: (key: string) => void,
    ) {
        this.box.id = 'world-dialogue';
        this.box.setAttribute('aria-label', '教学对话');
        this.text.id = 'dialogue-text';
        this.hint.id = 'dialogue-hint';
        this.actions.id = 'dialogue-actions';
        this.box.append(this.text, this.hint, this.actions);
        document.body.append(this.box);
        for (const id of [
            'enter',
            'replay',
            'continue',
            'challenge-link',
            'submit',
            'target',
            'next-challenge',
        ]) {
            const element = document.getElementById(id);
            if (element) this.actions.append(element);
        }
        for (const selector of ['#scale-panel', '#chord-panel', '#path-panel']) {
            const panel = document.querySelector<HTMLElement>(selector);
            if (panel) this.actions.append(panel);
        }
        scene.add(this.arrow, this.ghost, this.halo);
        window.addEventListener(
            'keydown',
            (event) => {
                if (
                    !this.active ||
                    event.repeat ||
                    event.ctrlKey ||
                    event.altKey ||
                    event.metaKey ||
                    (event.target instanceof HTMLElement &&
                        ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName))
                )
                    return;
                const key = event.key.toLowerCase();
                if (!['e', 'enter', 'f', 'c'].includes(key)) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                const { source } = this.readContent();
                if (source !== this.content) {
                    this.content = source;
                    this.letters = 0;
                }
                if ((key === 'e' || key === 'enter') && this.letters < this.content.length) {
                    this.letters = this.content.length;
                    this.text.textContent = this.content;
                    return;
                }
                this.shortcut(key);
            },
            true,
        );
    }

    private readContent() {
        const panel = ['scale-panel', 'chord-panel', 'path-panel']
            .map((id) => document.getElementById(id))
            .find((p) => p && !p.hidden);
        const source = panel
            ? [...panel.querySelectorAll('h2,p')]
                  .map((p) => p.textContent)
                  .filter(Boolean)
                  .join('\n')
            : [
                  document.querySelector('h1')!.textContent,
                  document.querySelector('header p')!.textContent,
                  document.getElementById('feedback')?.hidden
                      ? ''
                      : document.getElementById('feedback')?.textContent,
              ]
                  .filter(Boolean)
                  .join('\n');
        return { panel, source };
    }

    update(
        dt: number,
        time: number,
        camera: THREE.Camera,
        controls: { target: THREE.Vector3 },
        enabled: boolean,
        anchor: THREE.Vector3,
        destination?: THREE.Vector3,
        objects: readonly THREE.Vector3[] = [],
    ) {
        this.active = enabled;
        this.box.hidden = !enabled;
        document.body.classList.toggle('world-dialogue-active', enabled);
        this.arrow.visible = this.ghost.visible = !!destination && enabled;
        this.halo.visible = enabled;
        if (!enabled) return;
        const { panel, source } = this.readContent();
        if (source !== this.content) {
            this.content = source;
            this.letters = 0;
        }
        this.letters = Math.min(this.content.length, this.letters + dt * 32);
        this.text.textContent = this.content.slice(0, Math.floor(this.letters));
        const available = (id: string) => {
            const button = document.getElementById(id);
            return button && !button.closest('[hidden]') && !(button as HTMLButtonElement).disabled;
        };
        this.hint.textContent = [
            this.letters < this.content.length
                ? 'E / Enter 显示全文'
                : ['enter', 'continue', 'scale-chords', 'chord-path'].some(available)
                  ? 'E / Enter 继续'
                  : '完成操作后自动继续',
            available('enter') ? '' : '空格 演奏头顶晶体',
            panel?.id === 'chord-panel' ? 'F 拆开 / 组合' : '',
            available('next-challenge')
                ? 'C 下一项挑战'
                : ['challenge-link', 'submit'].some(available) || panel?.id === 'path-panel'
                  ? 'C 开始 / 重试挑战'
                  : '',
        ]
            .filter(Boolean)
            .join(' · ');
        this.halo.position.copy(anchor);
        this.halo.scale.setScalar(1 + Math.sin(time * 3) * 0.08);
        if (destination) {
            const direction = destination.clone().sub(anchor);
            this.arrow.position.copy(anchor).add(new THREE.Vector3(0.8, 0, 0));
            this.arrow.setDirection(direction.clone().normalize());
            this.arrow.setLength(Math.max(0.3, direction.length()), 0.3, 0.18);
            this.ghost.position.copy(destination);
        }
        const projected = anchor.clone().project(camera);
        const outside =
            projected.z > 1 ||
            projected.z < -1 ||
            Math.abs(projected.x) > 0.88 ||
            Math.abs(projected.y) > 0.85;
        this.focusTime = outside ? this.focusTime + dt : 0;
        if (this.focusTime > 0.6 && !document.getElementById('traveler-hint')) {
            const shift = anchor
                .clone()
                .sub(controls.target)
                .multiplyScalar(1 - Math.exp(-dt * 1.5));
            controls.target.add(shift);
            camera.position.add(shift);
        }
        const width = Math.min(360, innerWidth - 32);
        this.box.style.width = `${width}px`;
        const height = this.box.offsetHeight;
        const x = ((projected.x + 1) * innerWidth) / 2;
        const y = ((1 - projected.y) * innerHeight) / 2;
        const points = [anchor, ...objects].map((position) => {
            const point = position.clone().project(camera);
            return {
                x: ((point.x + 1) * innerWidth) / 2,
                y: ((1 - point.y) * innerHeight) / 2,
                visible: point.z >= -1 && point.z <= 1,
            };
        });
        // Try both sides and above/below; keep clickable crystals clear of the dialogue.
        const candidates = [
            [x + 70, y + 60],
            [x - width - 70, y + 60],
            [x + 70, y - height - 60],
            [x - width - 70, y - height - 60],
            [x - width / 2, y - height - 85],
            [x - width / 2, y + 85],
            [16, 16],
            [innerWidth - width - 16, 16],
            [16, innerHeight - height - 155],
            [innerWidth - width - 16, innerHeight - height - 155],
        ].map(([left, top], index) => {
            left = THREE.MathUtils.clamp(left, 16, innerWidth - width - 16);
            top = THREE.MathUtils.clamp(top, 16, Math.max(16, innerHeight - height - 155));
            const overlaps = points.filter(
                (point) =>
                    point.visible &&
                    point.x > left - 45 &&
                    point.x < left + width + 45 &&
                    point.y > top - 65 &&
                    point.y < top + height + 65,
            ).length;
            return { left, top, score: overlaps * 100 + index };
        });
        candidates.sort((a, b) => a.score - b.score);
        const placement = candidates[0];
        // Ignore breathing-sized movements so text and buttons remain comfortable to use.
        if (
            !this.screenPosition ||
            Math.abs(placement.left - this.screenPosition.left) > 4 ||
            Math.abs(placement.top - this.screenPosition.top) > 4
        ) {
            this.screenPosition = {
                left: Math.round(placement.left),
                top: Math.round(placement.top),
            };
            this.box.style.left = `${this.screenPosition.left}px`;
            this.box.style.top = `${this.screenPosition.top}px`;
        }
    }
}
