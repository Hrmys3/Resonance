import * as THREE from 'three';
import { Entity } from './Entity';
import { AudioManager } from '../audio/AudioManager';
import { assertMidi } from '../music/MusicTheory';

/** Adapter: existing crystal or plant visuals share a MIDI voice and spatial position. */
export class MusicalObject {
    note: number;
    constructor(
        readonly entity: Entity,
        note: number,
        private audio: AudioManager,
    ) {
        this.note = assertMidi(note);
    }
    get id() {
        return this.entity.id;
    }
    get object3D() {
        return this.entity.group;
    }
    get position() {
        return this.entity.worldPosition();
    }
    setNote(note: number) {
        this.note = assertMidi(note);
    }
    onHover() {
        this.entity.onHover();
    }
    onHoverEnd() {
        this.entity.onHoverEnd();
    }
    play() {
        this.entity.onClick(0.65);
        this.audio.playNote(this.note, { position: this.position });
    }
    onInteract() {
        this.play();
    }
    update(dt: number, time: number, camera: THREE.Camera) {
        this.entity.update(dt, time, 0.15, camera);
    }
}
