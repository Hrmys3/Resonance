import type { AudioManager } from '../audio/AudioManager';
import './piano.css';

/** A passive view of sounding fundamentals, never a second instrument or audio clock. */
export class PianoDisplay {
    constructor(audio: AudioManager) {
        const strip = document.createElement('div');
        strip.id = 'piano-display';
        strip.setAttribute('role', 'img');
        strip.setAttribute('aria-label', '演奏音高显示：A0 至 C8，88 根音高光柱');
        const keys = new Map<number, HTMLElement>();
        for (let note = 21; note <= 108; note++) {
            const black = [1, 3, 6, 8, 10].includes(note % 12);
            const key = document.createElement('span');
            key.className = `piano-key ${black ? 'black' : 'white'}`;
            key.dataset.midi = String(note);
            key.style.left = `${((note - 21 + 0.5) / 88) * 100}%`;
            if (note === 21 || note % 12 === 0) {
                const label = document.createElement('span');
                label.className = 'piano-octave';
                label.textContent = `${note === 21 ? 'A' : 'C'}${Math.floor(note / 12) - 1}`;
                key.append(label);
            }
            keys.set(note, key);
            strip.append(key);
        }
        const overflow = document.createElement('span');
        overflow.className = 'piano-overflow';
        strip.append(overflow);
        document.body.append(strip);
        document.body.classList.add('has-piano');
        const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
        const frame = () => {
            if (!strip.isConnected) return;
            const levels = new Map<number, number>();
            const outside = new Set<string>();
            for (const voice of audio.getPianoVoices()) {
                let key = voice.note;
                while (key < 21) key += 12;
                while (key > 108) key -= 12;
                if (key !== voice.note)
                    outside.add(`${names[voice.note % 12]}${Math.floor(voice.note / 12) - 1}`);
                const age = audio.currentTime - voice.start;
                const attack = Math.min(1, age / voice.attack);
                const decay = Number.isFinite(voice.duration)
                    ? Math.pow(Math.max(0, 1 - age / voice.duration), 1.5)
                    : 1;
                const level = voice.velocity * attack * decay;
                levels.set(key, Math.max(levels.get(key) ?? 0, level));
            }
            for (const [note, key] of keys) {
                const level = levels.get(note) ?? 0;
                key.style.setProperty('--strength', level.toFixed(3));
                key.dataset.active = String(level > 0.005);
            }
            overflow.textContent = outside.size
                ? `实际音高 ${[...outside].join(' · ')} ↔ 同名键`
                : '';
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }
}
