import * as THREE from 'three';
import { ConcertAudio } from '../performance/ConcertAudio';
import { Keyboard } from '../performance/Keyboard';
import { stylesFor } from '../performance/Styles';
import { expressionRows, modeNames, profiles } from '../performance/Profiles';
import {
    atlas,
    centerOf,
    destinations,
    entryOf,
    parentOf,
    routeTo,
    padOf,
    type Destination,
    type IslandId,
} from './Atlas';
import { Lens } from './Lens';
import { Pilot } from './Pilot';
import { World } from './World';
import './style.css';

function element<T extends HTMLElement = HTMLElement>(id: string) {
    return document.getElementById(id) as T;
}

function begin() {
    const canvas = element<HTMLCanvasElement>('world');
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.info.autoReset = false;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150);
    scene.add(new THREE.HemisphereLight('#f3f8ee', '#9aa9a4', 1.6));
    const sun = new THREE.DirectionalLight('#fff0d9', 1.85);
    sun.position.set(-11, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, far: 70 });
    sun.shadow.normalBias = 0.045;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const lens = new Lens(renderer);
    const world = new World(scene);
    const pilot = new Pilot(canvas, camera, scene);
    const inspect = new URLSearchParams(location.search).has('inspect');
    const inspectedCues = inspect ? new Map<IslandId, Set<string>>() : undefined;
    const audio = new ConcertAudio((cue) => {
        world.strike(keyboard.region, cue);
        if (inspectedCues) {
            const keys = inspectedCues.get(keyboard.region) ?? new Set<string>();
            keys.add(cue.key);
            inspectedCues.set(keyboard.region, keys);
        }
        pilot.resonate();
    });
    const keyboard = new Keyboard(audio);
    const menu = element<HTMLDialogElement>('menu');
    const start = element<HTMLButtonElement>('start');
    const hint = element('keys');
    const announcement = element('announcement');
    const veil = element('veil');
    const focus = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    const coords = new THREE.Vector2();
    const labels = destinations.map((id) => {
        const label = document.createElement('span');
        label.className = 'way';
        label.textContent = atlas[id].title;
        const prompt = document.createElement('small');
        prompt.textContent = 'PRESS ENTER';
        prompt.hidden = true;
        label.append(prompt);
        label.hidden = true;
        element('wayfinding').append(label);
        return { id, label, prompt };
    });
    let hintUntil = 0,
        noticeUntil = 0,
        teleportAt = 0,
        fadeEnd = 0,
        warpTo: IslandId | undefined;
    let lastForm = world.session.forming,
        lastRegion: IslandId = 'origin';
    let lastReady = 1,
        lastShadow = 0,
        lastInspect = 0,
        muted = false;
    let started = false;
    let entranceHintUntil = 0;
    const previewStarts: Partial<Record<Destination, number>> | undefined = inspect
        ? {}
        : undefined;
    const say = (text: string, seconds = 3) => {
        announcement.textContent = text;
        announcement.classList.add('show');
        noticeUntil = performance.now() + seconds * 1000;
    };
    const originKeys = element('origin-keys');
    const originPrompt = element('origin-prompt');
    const regionalKeys = element('regional-keys');
    const letters = element('letters');
    letters.replaceChildren(
        ...expressionRows.map((row) => {
            const line = document.createElement('span');
            line.textContent = row.join(' ');
            return line;
        }),
    );
    function showHint() {
        const atOrigin = keyboard.region === 'origin';
        originKeys.hidden = !atOrigin;
        originPrompt.hidden = !atOrigin;
        regionalKeys.hidden = atOrigin;
        letters.hidden = atOrigin;
        hint.hidden = false;
        hint.classList.remove('faded');
        hintUntil = performance.now() + 8000;
    }
    function arrive(id: IslandId) {
        keyboard.enter(id);
        lastRegion = id;
        element('place-name').textContent = atlas[id].title;
        showHint();
    }
    let performed = 0;
    const performedByKey: Record<string, number> | undefined = inspect ? {} : undefined;
    keyboard.onInput = (_key, at) => pilot.prepare(at - audio.currentTime);
    keyboard.onClear = () => pilot.cancelPreparation();
    keyboard.onPerformance = (key) => {
        performed++;
        if (performedByKey) performedByKey[key] = (performedByKey[key] ?? 0) + 1;
        const known = world.session.awakened;
        world.session.perform(keyboard.region);
        if (!known && world.session.awakened) pilot.reveal();
    };
    pilot.onTravel = (x, y) => {
        if (teleportAt || fadeEnd || menu.open) return;
        coords.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
        ray.setFromCamera(coords, camera);
        const id = world.pick(ray);
        if (!id) return;
        keyboard.enabled = false;
        keyboard.clear();
        pilot.clear();
        pilot.paused = true;
        veil.classList.add('active');
        warpTo = id;
        teleportAt = performance.now() + 165;
    };
    const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    function refreshMenu() {
        const setting = keyboard.setting;
        const styles = stylesFor(keyboard.region);
        element('style-field').hidden = styles.length === 0;
        for (const [container, options, selected] of [
            ['tonics', names, names[setting.tonic]],
            [
                'modes',
                profiles[keyboard.region].modes.map((mode) => modeNames[mode]),
                modeNames[setting.mode],
            ],
            ['styles', styles.map((style) => style.name), keyboard.playingStyle?.name],
        ] as const) {
            const row = element(container);
            row.replaceChildren(
                ...options.map((text, i) => {
                    const button = document.createElement('button');
                    button.textContent = text;
                    button.setAttribute('aria-pressed', String(text === selected));
                    button.onclick = () => {
                        if (container === 'tonics') keyboard.tune(i, setting.mode);
                        else if (container === 'modes')
                            keyboard.tune(setting.tonic, profiles[keyboard.region].modes[i]);
                        else keyboard.useStyle(styles[i].id);
                        refreshMenu();
                        (element(container).children[i] as HTMLButtonElement).focus();
                    };
                    return button;
                }),
            );
        }
    }
    function openMenu() {
        if (!started || teleportAt || fadeEnd || menu.open) return;
        pilot.clear();
        pilot.paused = true;
        keyboard.clear();
        keyboard.enabled = false;
        element('menu-place').textContent = atlas[keyboard.region].title.toUpperCase();
        refreshMenu();
        menu.showModal();
    }
    function closeMenu() {
        menu.close();
        pilot.paused = false;
        keyboard.enabled = true;
        canvas.focus();
    }
    menu.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeMenu();
    });
    element('tuning').onclick = openMenu;
    element('done').onclick = element('close').onclick = closeMenu;
    window.addEventListener('keydown', (e) => {
        if (!started || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey)
            return;
        if (e.key === 'Enter') {
            if (e.repeat || menu.open || teleportAt || fadeEnd || pilot.paused || document.hidden)
                return;
            if (e.target !== canvas && e.target !== document.body) return;
            const { x, z } = pilot.position;
            if (world.confirmEntrance(x, z)) e.preventDefault();
            return;
        }
        if (e.code !== 'Tab') return;
        e.preventDefault();
        if (e.repeat) return;
        if (menu.open) closeMenu();
        else openMenu();
    });
    menu.addEventListener('keydown', (e) => {
        const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
        if (!arrows.includes(e.key)) return;
        e.preventDefault();
        const controls = [...menu.querySelectorAll('button')];
        const i = controls.indexOf(document.activeElement as HTMLButtonElement);
        const next =
            (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + controls.length) %
            controls.length;
        controls[next].focus();
    });
    element('sound').onclick = () => {
        muted = !muted;
        audio.setMuted(muted);
        const button = element('sound');
        button.textContent = muted ? 'Sound off' : 'Sound on';
        button.setAttribute('aria-label', muted ? 'Unmute instruments' : 'Mute instruments');
        button.setAttribute('aria-pressed', String(muted));
        canvas.focus();
    };
    const volume = element<HTMLInputElement>('volume');
    volume.oninput = () => audio.setVolume(Number(volume.value) / 100);
    audio.setVolume(Number(volume.value) / 100);
    start.onclick = () => {
        if (started) return;
        started = true;
        void audio
            .start()
            .catch(() => say('Sound could not start. Check your browser audio settings.', 5));
        pilot.enabled = keyboard.enabled = true;
        element('experience').classList.add('playing');
        element('toolbar').hidden = false;
        element('place').hidden = false;
        arrive('origin');
        canvas.focus();
    };
    const gl = renderer.getContext();
    const gpuInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const device = gpuInfo ? String(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)) : 'WebGL 2';
    const low = /swiftshader|llvmpipe|software/i.test(device);
    function resize() {
        const w = window.innerWidth,
            h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
            low ? Math.min(1, Math.sqrt(460000 / (w * h))) : Math.min(devicePixelRatio, 1.25),
        );
        renderer.setSize(w, h, false);
        const maxPixels = low ? 350000 : 1500000;
        const scale = Math.min(1.25, devicePixelRatio, Math.sqrt(maxPixels / (w * h)));
        lens.resize(w, h, scale);
    }
    window.addEventListener('resize', resize);
    resize();
    let last = performance.now();
    const walk = (x: number, z: number) => world.canWalk(x, z);
    const project = (id: IslandId, height: number) => {
        const p = centerOf(id);
        return focus.set(p.x, height, p.z).project(camera);
    };
    function frame(now: number) {
        const elapsed = Math.max(0, (now - last) / 1000);
        last = now;
        const dt = Math.min(0.1, elapsed);
        if (document.hidden) {
            requestAnimationFrame(frame);
            return;
        }
        if (teleportAt && now >= teleportAt && warpTo) {
            const p = entryOf(warpTo);
            // From the dock the traveler sees the destination's open frontage.
            const bearing =
                warpTo === 'origin' ? undefined : routeTo(warpTo).heading + Math.PI - 0.2;
            pilot.warp(p.x, p.z, bearing);
            arrive(warpTo);
            warpTo = undefined;
            teleportAt = 0;
            fadeEnd = now + 140;
            pilot.paused = false;
            keyboard.enabled = true;
            veil.classList.remove('active');
        }
        if (fadeEnd && now >= fadeEnd) {
            fadeEnd = 0;
            pilot.paused = false;
            keyboard.enabled = true;
        }
        world.overview = pilot.overview;
        const passages = audio.presentedPassages;
        world.update(
            Math.min(0.4, elapsed),
            now / 1000,
            keyboard.region,
            audio.heldExpression,
            passages,
        );
        pilot.overviewScale = world.overviewScale;
        pilot.step(dt, now / 1000, walk);
        const pos = pilot.position;
        const region = world.regionAt(pos.x, pos.z);
        if (started && !warpTo && region && region !== lastRegion) arrive(region);
        if (started && !menu.open && !pilot.paused && !teleportAt && !fadeEnd) {
            const destination = world.updateEntrance(pos.x, pos.z);
            if (destination) {
                entranceHintUntil = now + 5000;
                keyboard.previewEntrance(
                    destination,
                    previewStarts &&
                        (() => {
                            previewStarts[destination] = (previewStarts[destination] ?? 0) + 1;
                        }),
                );
            }
        }
        if (world.session.forming !== lastForm) {
            lastForm = world.session.forming;
            if (lastForm) say('World Expansion · ' + atlas[lastForm].title, 3.6);
        }
        if (lastReady !== world.session.ready.size) {
            lastReady = world.session.ready.size;
            if (world.session.complete) say('The archipelago is complete.', 4);
        }
        if (hintUntil && now > hintUntil) {
            hint.classList.add('faded');
            hintUntil = 0;
        }
        if (noticeUntil && now > noticeUntil) {
            announcement.classList.remove('show');
            noticeUntil = 0;
        }
        const pp = focus.copy(pos).project(camera);
        const focusY = (pp.y + 1) / 2;
        keyboard.pan = THREE.MathUtils.clamp(pp.x, -1, 1);
        for (const { id, label, prompt } of labels) {
            const occupied = world.entrance === id;
            const overview = pilot.overview > 0.62 && !occupied;
            const p = overview ? centerOf(id) : padOf(id);
            const nearby =
                keyboard.region === parentOf(id) &&
                !world.session.ready.has(id) &&
                Math.hypot(pos.x - p.x, pos.z - p.z) < 1.15;
            label.hidden = !world.session.discoverable(id) || (!overview && !nearby);
            if (!label.hidden) {
                const labelHeight = occupied ? 1.35 : overview ? 2.6 : 0.42;
                focus.set(p.x, labelHeight, p.z).project(camera);
                label.style.left = 50 + focus.x * 50 + '%';
                label.style.top = 50 - focus.y * 50 + '%';
                label.classList.toggle('selected', occupied && !world.session.forming);
                prompt.hidden =
                    !occupied ||
                    !!world.session.forming ||
                    menu.open ||
                    !!warpTo ||
                    !!fadeEnd ||
                    now >= entranceHintUntil;
            }
        }
        if (now - lastShadow > 300 && (!low || now - lastShadow > 650)) {
            renderer.shadowMap.needsUpdate = true;
            lastShadow = now;
        }
        renderer.info.reset();
        lens.render(scene, camera, focusY, pilot.overview);
        if (inspect && now - lastInspect > 95) {
            lastInspect = now;
            const places = Object.fromEntries(
                [...world.session.ready].map((id) => {
                    const p = project(id, 0.03);
                    return [
                        id,
                        [
                            canvas.clientWidth * (0.5 + p.x * 0.5),
                            canvas.clientHeight * (0.5 - p.y * 0.5),
                        ],
                    ];
                }),
            );
            canvas.dataset.state = JSON.stringify({
                region: keyboard.region,
                performed,
                performedByKey,
                passages,
                playedKeys: [...(inspectedCues?.get(keyboard.region) ?? [])],
                position: [pos.x, pos.z],
                camera: [camera.position.x, camera.position.z],
                heading: pilot.heading,
                traveling: Boolean(teleportAt || fadeEnd),
                growth: world.session.growth,
                entrance: world.entrance,
                previewStarts,
                ready: [...world.session.ready],
                forming: world.session.forming,
                places,
                zoom: pilot.overview,
                setting: keyboard.setting,
                calls: renderer.info.render.calls,
                triangles: renderer.info.render.triangles,
                device,
                dt: elapsed,
            });
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    start.disabled = false;
    start.textContent = 'Enter the world';
    window.addEventListener('pagehide', (e) => {
        if (!e.persisted) audio.dispose();
        else keyboard.clear();
    });
    document.addEventListener('visibilitychange', () => {
        last = performance.now();
        if (document.hidden) {
            keyboard.clear();
            pilot.clear();
        }
    });
}

try {
    begin();
} catch (error) {
    console.error(error);
    element('start').textContent = 'WebGL 2 is required';
    element('intro').querySelector('p')!.textContent =
        'Enable hardware acceleration in your browser and reload.';
}
