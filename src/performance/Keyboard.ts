import { arrange, type Arrangement, type HarmonyContext } from './Arrangement';
import { expressionKeys, profiles, type RegionId } from './Profiles';
import type { ConcertAudio } from './ConcertAudio';
import { stylesFor } from './Styles';

import { PressGroup } from './PressGroup';

const expressionCodes = new Map(expressionKeys.map((key) => [`Key${key}`, key]));

export class Keyboard {
    private group = new PressGroup();
    private held = new Map<string, Arrangement>();
    private context: HarmonyContext = {};
    private tuning = new Map<RegionId, { tonic: number; mode: string }>();
    private styles = new Map<RegionId, string>();
    region: RegionId = 'origin';
    enabled = false;
    onPerformance?: (key: string) => void;
    pan = 0;
    constructor(private audio: ConcertAudio) {
        window.addEventListener('keydown', (e) => {
            if (!this.enabled || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
            const key = this.key(e.code);
            if (!key) return;
            const { tonic, mode } = this.setting;
            const harmony = this.audio.activeHarmony;
            const music = arrange(
                this.region,
                key,
                tonic,
                mode,
                {
                    degree: harmony?.degree ?? this.context.degree,
                    previous: harmony?.voicing ?? this.context.previous,
                    activeNotes: this.audio.activeNotes,
                },
                this.playingStyle?.profile,
            );
            if (!music) return;
            const group = this.group.down(key, performance.now());
            if (group === 'repeat') return;
            e.preventDefault();
            this.audio.play(key, music, this.pan);
            if (music.held) this.held.set(key, music);
            if (/^[1-7]$/.test(key)) this.context.degree = music.degree;
            this.context.previous = music.voicing;
            if (group === 'new') this.onPerformance?.(key);
        });
        window.addEventListener('keyup', (e) => {
            const key = this.key(e.code);
            if (!key) return;
            this.group.up(key);
            if (this.held.delete(key)) this.audio.release(key);
        });
        window.addEventListener('blur', () => this.clear());
    }
    private key(code: string) {
        if (/^(Digit|Numpad)[0-9]$/.test(code)) return code.at(-1);
        return expressionCodes.get(code);
    }
    get setting() {
        return (
            this.tuning.get(this.region) ?? {
                tonic: profiles[this.region].tonic,
                mode: profiles[this.region].modes[0],
            }
        );
    }
    get playingStyle() {
        const selected = this.styles.get(this.region) ?? 'original';
        return stylesFor(this.region).find((style) => style.id === selected);
    }
    useStyle(id: string) {
        if (
            id === this.playingStyle?.id ||
            !stylesFor(this.region).some((style) => style.id === id)
        )
            return;
        this.clear();
        this.styles.set(this.region, id);
    }
    tune(tonic: number, mode: string) {
        if (
            !Number.isInteger(tonic) ||
            tonic < 0 ||
            tonic > 11 ||
            !profiles[this.region].modes.includes(mode)
        )
            return;
        this.clear();
        this.tuning.set(this.region, { tonic, mode });
    }
    enter(id: RegionId) {
        if (this.region !== id) {
            this.clear();
            this.region = id;
        }
    }
    clear() {
        this.held.clear();
        this.group.clear();
        this.context = {};
        this.audio.releaseAll();
    }
}
