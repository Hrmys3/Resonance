import { arrange, type Arrangement, type HarmonyContext } from './Arrangement';
import type { ConcertAudio } from './ConcertAudio';
import { entrancePreview } from './EntrancePreview';
import { MusicTransport } from './MusicTransport';
import { PressGroup } from './PressGroup';
import { expressionKeys, profiles, type RegionId } from './Profiles';
import { stylesFor } from './Styles';

const expressionCodes = new Map(expressionKeys.map((key) => [`Key${key}`, key]));
// Give the audio thread enough time to accept a source even just before a grid line.
const schedulingLead = 0.008;

export class Keyboard {
    private group = new PressGroup();
    private gesture = { sounded: false };
    private context: HarmonyContext = {};
    private tuning = new Map<RegionId, { tonic: number; mode: string }>();
    private styles = new Map<RegionId, string>();
    private transport: MusicTransport;

    region: RegionId = 'origin';
    enabled = false;
    pan = 0;
    onInput?: (key: string, at: number) => void;
    onPerformance?: (key: string, at: number) => void;
    onClear?: () => void;

    constructor(private audio: ConcertAudio) {
        this.transport = this.regionClock();
        this.audio.onInterrupted = () => this.clearGestures();
        window.addEventListener('keydown', (event) => {
            if (!this.enabled || event.repeat || event.metaKey || event.ctrlKey || event.altKey)
                return;
            const key = this.key(event.code);
            if (!key || (this.region === 'origin' && !/^[0-9]$/.test(key))) return;

            const group = this.group.down(key, this.audio.currentTime * 1000);
            if (group === 'repeat') return;
            if (group === 'new') this.gesture = { sounded: false };
            const gesture = this.gesture;
            const { region, setting, playingStyle } = this;
            const transport = this.transport;
            const target = this.targetTime(key);
            let part: Arrangement | undefined;
            const accepted = this.audio.queue(
                key,
                target,
                (at) => {
                    const harmony = this.audio.harmonyAt(at);
                    part = arrange(
                        region,
                        key,
                        setting.tonic,
                        setting.mode,
                        {
                            degree: harmony?.degree ?? this.context.degree,
                            previous: harmony?.voicing ?? this.context.previous,
                            activeNotes: this.audio.notesAt(at),
                        },
                        playingStyle?.profile,
                    );
                    return part;
                },
                this.pan,
                transport.tapGate(key),
                (at) => {
                    if (part) {
                        if (/^[1-7]$/.test(key)) this.context.degree = part.degree;
                        this.context.previous = part.voicing;
                    }
                    if (!gesture.sounded) {
                        gesture.sounded = true;
                        this.onPerformance?.(key, at);
                    }
                },
                (now) => transport.next(key, now + schedulingLead),
            );
            if (accepted) {
                event.preventDefault();
                this.onInput?.(key, target);
            } else {
                this.group.up(key);
            }
        });
        window.addEventListener('keyup', (event) => {
            const key = this.key(event.code);
            if (!key) return;
            this.group.up(key);
            this.audio.release(key);
        });
        window.addEventListener('blur', () => this.clear());
    }

    private key(code: string) {
        if (/^(Digit|Numpad)[0-9]$/.test(code)) return code.at(-1);
        return expressionCodes.get(code);
    }

    private regionClock() {
        const style = this.playingStyle;
        const bpm = (style?.profile ?? profiles[this.region]).bpm;
        return new MusicTransport(this.region, bpm, style?.id, this.audio.currentTime);
    }

    targetTime(key: string) {
        return (
            this.audio.pendingTime(key) ??
            this.transport.next(key, this.audio.currentTime + schedulingLead)
        );
    }

    previewEntrance(destination: Exclude<RegionId, 'origin'>, onStart?: (at: number) => void) {
        if (!this.enabled) return;
        const setting = this.tuning.get(destination);
        const score = entrancePreview(destination, setting?.tonic, setting?.mode);
        const at = this.transport.nextEntrance(this.audio.currentTime + schedulingLead);
        return this.audio.playEntrancePreview(destination, score, at, this.pan, onStart);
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
        this.transport = this.regionClock();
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
        if (this.region === id) return;
        this.clear();
        this.region = id;
        this.transport = this.regionClock();
    }

    clear() {
        this.audio.releaseAll();
        this.clearGestures();
    }

    private clearGestures() {
        this.group.clear();
        this.gesture = { sounded: false };
        this.context = {};
        this.onClear?.();
    }
}
