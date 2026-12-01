import { Composition } from './Composition';

const key = 'resonance-composition-v1';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class CompositionStore {
    constructor(private storage: () => Store = () => localStorage) {}

    load(model: Composition): 'loaded' | 'empty' | 'invalid' | 'unavailable' {
        let raw: string | null;
        try {
            raw = this.storage().getItem(key);
        } catch {
            return 'unavailable';
        }
        if (raw === null) return 'empty';
        try {
            return model.restore(JSON.parse(raw)) ? 'loaded' : 'invalid';
        } catch {
            return 'invalid';
        }
    }

    save(model: Composition): boolean {
        try {
            this.storage().setItem(key, JSON.stringify(model.snapshot()));
            return true;
        } catch {
            return false;
        }
    }

    clear(): boolean {
        try {
            this.storage().removeItem(key);
            return true;
        } catch {
            return false;
        }
    }
}
