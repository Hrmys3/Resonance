import { PianoDisplay } from './ui/PianoDisplay';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AudioManager } from './audio/AudioManager';
import { Entity, type EntityKind, type Zone } from './entities/Entity';
import { Environment, surfaceRadius } from './world/Environment';
import { ParticleSystem } from './particles/ParticleSystem';
import { PulseRings } from './particles/PulseRings';
import { InteractionManager, type InteractionData } from './interaction/InteractionManager';
import { ResonanceSystem } from './systems/ResonanceSystem';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = /* HTML */ `<main id="world" aria-label="An interactive living planet">
        <canvas
            id="canvas"
            tabindex="0"
            aria-label="Drag empty space to orbit, scroll to zoom. Touch or drag lights to play. Use 1 through 5 or Space to play, arrow keys to explore."
            aria-describedby="instructions"
        ></canvas>
    </main>
    <div class="vignette"></div>
    <section class="intro" aria-label="Enter Resonance">
        <div class="intro-mark" aria-hidden="true"><i></i></div>
        <h1>RESONANCE</h1>
        <p class="tagline">A world that listens.</p>
        <button class="enter" id="enter">Click to enter</button
        ><span class="intro-foot">An audiovisual world · Headphones recommended</span>
    </section>
    <div class="controls">
        <button class="control reset" id="reset" title="Begin a new world" aria-label="Reset world">
            Reset</button
        ><button
            class="control"
            id="sound"
            title="Mute sound"
            aria-label="Mute sound"
            aria-pressed="false"
        ></button>
    </div>
    <p class="hint" id="hint" role="status"></p>
    <section class="ending" aria-live="polite">
        <h2>RESONANCE</h2>
        <p>The world remembers your touch.</p>
    </section>
    <p id="instructions" class="sr-only">
        Touch the lights to play. Drag a light up or down to change its voice. Click an orange orb
        to start or stop its echo loop. Drag empty space to orbit. Scroll to zoom. Press 1–5 or
        Space to play visible lights. Arrow keys move around the world. M toggles sound.
    </p>`;
const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const enter = document.querySelector<HTMLButtonElement>('#enter')!;
const intro = document.querySelector<HTMLElement>('.intro')!;
const hint = document.querySelector<HTMLParagraphElement>('#hint')!;
const ending = document.querySelector<HTMLElement>('.ending')!;
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
const resetButton = document.querySelector<HTMLButtonElement>('#reset')!;
const soundIcon = (muted: boolean) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/>${muted ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'}</svg>`;
soundButton.innerHTML = soundIcon(false);

async function boot() {
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: false,
            alpha: false,
            powerPreference: 'high-performance',
        });
    } catch {
        app.innerHTML =
            '<section class="error"><h1>RESONANCE</h1><p>This world needs WebGL 2. Please open it in a modern desktop browser with hardware acceleration enabled.</p></section>';
        return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(innerWidth, innerHeight);
    renderer.setClearColor('#03060e');
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#03060e', 0.009);
    const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.1, 170);
    camera.position.set(0, 5.5, 36);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.045;
    controls.enablePan = false;
    controls.minDistance = 15.5;
    controls.maxDistance = 37;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI - 0.22;
    controls.rotateSpeed = 0.5;
    controls.zoomSpeed = 0.55;
    controls.enabled = false;
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.6, 0.7);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const environment = new Environment(scene);
    const particles = new ParticleSystem(scene);
    const rings = new PulseRings(scene);
    const audio = new AudioManager();
    new PianoDisplay(audio);
    const resonance = new ResonanceSystem();
    const entities: Entity[] = [];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let started = false,
        starting = false,
        time = 0,
        enteredAt = 0,
        finaleStart: number | null = null,
        finaleEnd = -100,
        displayLevel = resonance.level,
        impact = 0,
        lastTouch = 0,
        resetArmed = 0,
        lastFrame = 0,
        hintUntil = 0,
        hintStage = 0,
        dragHint = false,
        gestureCount = 0;
    const loops = new Map<Entity, number>();
    const echoQueue: { entity: Entity; at: number; velocity: number; bend: number }[] = [];
    const history: { entity: Entity; degree: number }[] = [];
    let lastSequence = -10;
    const palette = {
        forest: ['#64d5bb', '#83ddc1', '#42afa7'],
        crystal: ['#aca1f0', '#8b9ce5', '#c7acf7'],
        echo: ['#efb879', '#ed9f70', '#e4cb9a'],
    };
    function add(
        kind: EntityKind,
        zone: Zone,
        index: number,
        direction: THREE.Vector3,
        size: number,
        lift = 0,
    ) {
        direction.normalize();
        const p = direction.multiplyScalar(surfaceRadius(direction) + lift);
        const e = new Entity(kind, index, p, size, palette[zone][index % 3], zone);
        e.memory = resonance.memory.objects[e.id] || 0;
        entities.push(e);
        scene.add(e.group);
        return e;
    }
    // Three distinct islands wrap around a single uninterrupted surface.
    const centers = {
        forest: new THREE.Vector3(-0.59, 0.22, 0.81).normalize(),
        crystal: new THREE.Vector3(0.36, 0.56, 0.75).normalize(),
        echo: new THREE.Vector3(0.48, -0.38, 0.8).normalize(),
    };
    function cluster(center: THREE.Vector3, i: number, n: number, spread: number) {
        const tangent = new THREE.Vector3()
            .crossVectors(center, new THREE.Vector3(0, 1, 0))
            .normalize();
        const bitangent = new THREE.Vector3().crossVectors(center, tangent);
        const angle = i * 2.399963;
        const r = spread * Math.sqrt((i + 0.3) / n);
        return center
            .clone()
            .addScaledVector(tangent, Math.cos(angle) * r)
            .addScaledVector(bitangent, Math.sin(angle) * r)
            .normalize();
    }
    for (let i = 0; i < 9; i++)
        add('plant', 'forest', i, cluster(centers.forest, i, 9, 0.57), 0.7 + (i % 3) * 0.21);
    for (let i = 0; i < 7; i++)
        add('crystal', 'crystal', i, cluster(centers.crystal, i, 7, 0.43), 0.55 + (i % 4) * 0.15);
    for (let i = 0; i < 5; i++)
        add(
            'orb',
            'echo',
            i,
            cluster(centers.echo, i, 5, 0.57),
            0.7 + (i % 3) * 0.14,
            0.65 + (i % 2) * 0.65,
        );
    add('creature', 'forest', 0, new THREE.Vector3(-0.25, -0.25, 1), 1.1);
    add('creature', 'crystal', 1, new THREE.Vector3(0.15, 0.18, 1), 0.8);
    add('creature', 'echo', 2, new THREE.Vector3(-0.8, 0.5, -0.7), 1);
    add('creature', 'forest', 3, new THREE.Vector3(0.6, -0.2, -0.85), 0.95);
    // Quiet seedlings and minerals on the far side reward orbiting the whole planet.
    for (let i = 0; i < 3; i++) {
        add('plant', 'forest', i + 9, new THREE.Vector3(-0.35 + i * 0.28, 0.3, -1), 0.9);
        add('crystal', 'crystal', i + 7, new THREE.Vector3(0.65 - i * 0.25, -0.5, -0.8), 0.7);
    }
    function showHint(text: string, duration = 6) {
        hint.textContent = text;
        hint.classList.add('visible');
        hintUntil = time + duration;
    }
    function pulse(entity: Entity, strength: number, burst = true) {
        entity.pulse = Math.max(entity.pulse, strength);
        const p = entity.worldPosition();
        rings.emit(p, entity.color, 0.55 + strength * 0.6);
        if (burst) particles.burst(p, entity.color, Math.round(20 + strength * 20), 0.6 + strength);
        impact = Math.max(impact, strength * 0.32);
    }
    function degree(entity: Entity) {
        return (
            Math.round((1.5 - entity.size) * 5) +
            (entity.kind === 'creature' && entity.state === 'excited' ? 3 : 0)
        );
    }
    function play(entity: Entity, velocity: number, bend = 0, burst = true) {
        pulse(entity, velocity, burst);
        audio.note(entity.kind, degree(entity), entity.worldPosition(), velocity, bend);
    }
    function touch(entity: Entity, data: InteractionData) {
        lastTouch = time;
        gestureCount++;
        if (!data.continuous) {
            entity.onClick(data.velocity);
            resonance.touch(entity.id, entity.kind, entity.zone, entity.memory, time);
            if (entity.kind === 'orb') {
                entity.active = !entity.active;
                if (entity.active) loops.set(entity, time + 0.72 + (entity.index % 3) * 0.36);
                else loops.delete(entity);
            }
            if (entity.kind === 'crystal') {
                history.push({ entity, degree: degree(entity) });
                if (history.length > 8) history.shift();
                if (history.length >= 4 && time - lastSequence > 3.5) {
                    lastSequence = time;
                    history.slice(-4).forEach((entry, i) =>
                        echoQueue.push({
                            entity: entry.entity,
                            at: time + 0.65 + i * 0.26,
                            velocity: 0.34,
                            bend: 0,
                        }),
                    );
                }
            }
        }
        const bend = data.continuous ? Math.round(data.distance * 5) : 0;
        play(entity, data.velocity, bend, !data.continuous || gestureCount % 3 === 0);
        if (data.continuous && !dragHint) {
            dragHint = true;
            showHint('Your gesture becomes its voice.', 4);
        }
        if (gestureCount === 1) showHint('Drag a light to bend its voice.', 7);
    }
    const input = new InteractionManager(
        canvas,
        camera,
        controls,
        entities,
        environment.planet,
        touch,
    );
    audio.onBeat = (kind, index) => {
        environment.onBeat(kind, index);
        const family =
            kind === 'pad'
                ? 'plant'
                : kind === 'rhythm'
                  ? 'orb'
                  : kind === 'bass'
                    ? 'creature'
                    : 'crystal';
        const voices = entities.filter((e) => e.kind === family);
        const e = voices[index % voices.length];
        if (e) pulse(e, 0.25 + displayLevel * 0.3, false);
        if (finaleStart !== null)
            entities.forEach((e) => {
                e.pulse = Math.max(e.pulse, 0.55);
            });
    };
    try {
        audio.setMuted(localStorage.getItem('resonance-muted') === 'true');
    } catch {}
    function reflectMute() {
        soundButton.innerHTML = soundIcon(audio.muted);
        soundButton.setAttribute('aria-label', audio.muted ? 'Enable sound' : 'Mute sound');
        soundButton.setAttribute('aria-pressed', String(audio.muted));
        soundButton.title = audio.muted ? 'Enable sound (M)' : 'Mute sound (M)';
    }
    reflectMute();
    soundButton.onclick = async () => {
        if (started && !audio.ready) {
            try {
                await audio.start();
                audio.setMuted(false);
            } catch {
                showHint('Sound could not start. Touch the speaker to retry.', 6);
                return;
            }
        } else audio.setMuted(!audio.muted);
        reflectMute();
        try {
            localStorage.setItem('resonance-muted', String(audio.muted));
        } catch {}
    };
    window.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'm' && started && !e.repeat && !e.metaKey && !e.ctrlKey)
            soundButton.click();
    });
    enter.onclick = async () => {
        if (starting || started) return;
        starting = true;
        enter.disabled = true;
        enter.textContent = 'Listening…';
        try {
            await audio.start();
        } catch {
            enter.disabled = false;
            enter.textContent = 'Sound unavailable · enter silently';
            starting = false;
            audio.setMuted(true);
            reflectMute();
            enter.onclick = () => begin();
            return;
        }
        begin();
    };
    function begin() {
        started = true;
        starting = false;
        enteredAt = time;
        lastTouch = time;
        intro.classList.add('leaving');
        document.body.classList.add('entered');
        canvas.focus({ preventScroll: true });
        setTimeout(() => {
            if (started) {
                input.enabled = true;
                controls.enabled = true;
                showHint(
                    resonance.level > 0.05 ? 'The world remembers your touch.' : 'Touch the light.',
                    8,
                );
            }
        }, 1400);
    }
    function reset() {
        resonance.reset();
        entities.forEach((e) => e.reset());
        loops.clear();
        echoQueue.length = 0;
        history.length = 0;
        rings.reset();
        audio.reset();
        environment.reset();
        finaleStart = null;
        finaleEnd = -100;
        ending.classList.remove('visible');
        displayLevel = 0;
        impact = 0;
        gestureCount = 0;
        lastSequence = -10;
        showHint('A quiet beginning. Touch the light.', 6);
    }
    resetButton.onclick = () => {
        if (time < resetArmed) {
            reset();
            resetArmed = 0;
            resetButton.textContent = 'Reset';
        } else {
            resetArmed = time + 4;
            resetButton.textContent = 'Reset world?';
        }
    };
    window.addEventListener('pagehide', () => resonance.save());
    let debug:
        | {
              bloomStrength: number;
              particleDensity: number;
              audioVolume: number;
              worldColor: string;
              noiseStrength: number;
              animationSpeed: number;
          }
        | undefined;
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('debug')) {
        const { default: GUI } = await import('lil-gui');
        const gui = new GUI({ title: 'Resonance · studio' });
        debug = {
            bloomStrength: 0.62,
            particleDensity: 1,
            audioVolume: 0.7,
            worldColor: '#3555a0',
            noiseStrength: 1,
            animationSpeed: 1,
        };
        gui.add({ resonanceLevel: resonance.level }, 'resonanceLevel', 0, 1, 0.01).onChange(
            (v: number) => resonance.debugLevel(v),
        );
        gui.add(debug, 'bloomStrength', 0, 2);
        gui.add(debug, 'particleDensity', 0.1, 1).onChange((v: number) =>
            particles.mesh.geometry.setDrawRange(0, Math.floor(2600 * v)),
        );
        gui.add(debug, 'audioVolume', 0, 1).onChange((v: number) => audio.setVolume(v));
        gui.addColor(debug, 'worldColor').onChange(
            (v: string) => scene.fog && scene.fog.color.set(v),
        );
        gui.add(debug, 'noiseStrength', 0, 2);
        gui.add(debug, 'animationSpeed', 0.1, 2);
    }
    function resize() {
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(innerWidth, innerHeight);
        composer.setSize(innerWidth, innerHeight);
    }
    window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        audio.setMuted(true);
        reflectMute();
        showHint('The world is resting. Reload to reconnect.', 3600);
    });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    let slowFrames = 0,
        qualityChanged = false;
    function frame(now: number) {
        requestAnimationFrame(frame);
        const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
        lastFrame = now;
        if (document.hidden) return;
        time += dt;
        if (!started) {
            controls.update();
            return;
        }
        if (!qualityChanged && dt > 0.032) slowFrames++;
        else slowFrames = Math.max(0, slowFrames - 1);
        if (slowFrames > 150 && !qualityChanged) {
            renderer.setPixelRatio(1);
            composer.setPixelRatio(1);
            qualityChanged = true;
            resize();
        }
        displayLevel = THREE.MathUtils.damp(displayLevel, resonance.level, 0.65, dt);
        impact *= Math.exp(-dt * 3.4);
        const entry = time - enteredAt;
        if (entry < 5) {
            const desired = 36 - (1 - Math.pow(1 - Math.min(1, entry / 5), 3)) * 9;
            camera.position.setLength(
                THREE.MathUtils.damp(camera.position.length(), desired, 2, dt),
            );
        }
        let finalProgress: number | null = null;
        if (resonance.level >= 1 && !resonance.completed && finaleStart === null) {
            finaleStart = time;
            showHint('', 0);
        }
        if (finaleStart !== null) {
            finalProgress = Math.min(1, (time - finaleStart) / 24);
            audio.finale(finalProgress);
            if (!reducedMotion)
                camera.position.setLength(
                    THREE.MathUtils.damp(camera.position.length(), 33, 0.45, dt),
                );
            if (finalProgress > 0.72) ending.classList.add('visible');
            if (finalProgress >= 1) {
                resonance.complete();
                finaleStart = null;
                finaleEnd = time;
            }
        }
        if (finaleStart === null && time - finaleEnd > 8) ending.classList.remove('visible');
        if (time > hintUntil) hint.classList.remove('visible');
        if (entry > 18 && hintStage === 0 && gestureCount < 3) {
            showHint('Touch different lights. Each has a voice.', 7);
            hintStage = 1;
        }
        if (entry > 35 && hintStage < 2) {
            showHint('Drag space to orbit · Scroll to explore · 1–5 to play', 8);
            hintStage = 2;
        }
        if (entry > 58 && hintStage < 3) {
            showHint('Touch an amber orb to start or stop its echo.', 7);
            hintStage = 3;
        }
        if (resetArmed > 0 && time > resetArmed) {
            resetButton.textContent = 'Reset';
            resetArmed = 0;
        }
        // Echo scheduling shares exactly the same pulse + note path as direct touch.
        const repeatGain =
            finalProgress !== null
                ? 1 - THREE.MathUtils.smoothstep(finalProgress, 0.66, 1) * 0.92
                : THREE.MathUtils.clamp((time - finaleEnd) / 28, 0.08, 1);
        for (const [entity, next] of loops) {
            if (time >= next) {
                play(entity, 0.38 * repeatGain, 0, false);
                loops.set(entity, time + 0.72 + (entity.index % 3) * 0.36);
            }
        }
        for (let i = echoQueue.length - 1; i >= 0; i--) {
            const echo = echoQueue[i];
            if (time >= echo.at) {
                play(echo.entity, echo.velocity * repeatGain, echo.bend, false);
                echoQueue.splice(i, 1);
            }
        }
        const speed = debug?.animationSpeed ?? 1;
        const animTime = time * (reducedMotion ? 0.35 : speed);
        for (const entity of entities) {
            const old = entity.state;
            entity.update(dt, animTime, displayLevel, camera);
            if (
                entity.kind === 'creature' &&
                old !== entity.state &&
                entity.state === 'curious' &&
                time - lastTouch > 1
            ) {
                audio.note('creature', entity.index, entity.worldPosition(), 0.15);
                pulse(entity, 0.18, false);
            }
            if (entity.kind === 'plant' && entity.hovered && time - lastTouch > 5) {
                audio.note('plant', degree(entity), entity.worldPosition(), 0.12);
                pulse(entity, 0.16, false);
                lastTouch = time;
            }
            if (debug) entity.material.uniforms.uNoiseStrength.value = debug.noiseStrength;
        }
        environment.update(dt, animTime, displayLevel, finalProgress);
        particles.update(dt);
        rings.update(dt);
        bloom.strength = (debug?.bloomStrength ?? 0.54) + displayLevel * 0.32 + impact;
        if (!reducedMotion && entry > 5 && time - lastTouch > 18 && finaleStart === null) {
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.15;
        } else controls.autoRotate = false;
        controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            input.pointerOffset.x * 0.1,
            1.8,
            dt,
        );
        controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            input.pointerOffset.y * 0.07,
            1.8,
            dt,
        );
        controls.update();
        scene.updateMatrixWorld();
        input.update();
        audio.updateListener(camera);
        audio.setResonance(displayLevel);
        audio.tick(dt);
        resonance.update(time);
        composer.render();
    }
    requestAnimationFrame(frame);
}
void boot().catch((error) => {
    console.error(error);
    app.innerHTML =
        '<section class="error"><h1>RESONANCE</h1><p>The world could not awaken. Reload the page in a browser with WebGL 2 enabled.</p></section>';
});
