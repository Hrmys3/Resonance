import {
    buildRegion,
    modalRegions,
    modeNames,
    tonicNames,
    restoreRegionSettings,
    configureRegion,
    type RegionSetting,
} from '../music/ModalRegions';

const storageKey = 'resonance-region-tonalities-v1';

/** Draft choices are auditioned without mutating the region until both steps are confirmed. */
export class TonalityPanel {
    private overlay = document.createElement('div');
    private title = document.createElement('h2');
    private choices = document.createElement('div');
    private description = document.createElement('p');
    private step: 'tonic' | 'mode' = 'tonic';
    private page = 0;
    private region = 0;
    private draft: RegionSetting = { tonic: 0, mode: 0 };
    private previousFocus?: HTMLElement;
    private previous = document.createElement('button');
    private next = document.createElement('button');
    private selected = false;
    get open() {
        return !this.overlay.hidden;
    }

    constructor(
        private audition: (notes: number[]) => void,
        private applied: (region: number, saved: boolean) => void,
    ) {
        try {
            restoreRegionSettings(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
        } catch {
            restoreRegionSettings(null);
        }
        this.overlay.id = 'tonality-overlay';
        this.overlay.hidden = true;
        const panel = document.createElement('section');
        panel.id = 'tonality-panel';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-labelledby', 'tonality-title');
        this.title.id = 'tonality-title';
        this.choices.id = 'tonality-choices';
        this.description.id = 'tonality-description';
        this.previous.textContent = '← 上一页';
        this.next.textContent = '下一页 →';
        this.previous.onclick = () => this.flip(-1);
        this.next.onclick = () => this.flip(1);
        const confirm = document.createElement('button');
        confirm.textContent = '确认 · E / Enter';
        confirm.onclick = () => this.confirm();
        const cancel = document.createElement('button');
        cancel.textContent = '取消 · Esc';
        cancel.onclick = () => this.close();
        panel.append(
            this.title,
            this.description,
            this.choices,
            this.previous,
            this.next,
            confirm,
            cancel,
        );
        this.overlay.append(panel);
        document.body.append(this.overlay);
        window.addEventListener(
            'keydown',
            (event) => {
                if (!this.open || event.ctrlKey || event.altKey || event.metaKey) return;
                event.stopImmediatePropagation();
                event.preventDefault();
                if (event.repeat) return;
                const digit = /^(Digit|Numpad)[0-9]$/.test(event.code)
                    ? event.code.at(-1)!
                    : event.key;
                if (/^[0-9]$/.test(digit)) this.choose(this.page * 10 + ((Number(digit) + 9) % 10));
                else if (event.key === 'ArrowLeft') this.flip(-1);
                else if (event.key === 'ArrowRight') this.flip(1);
                else if (event.key === 'Escape') this.close();
                else if (event.key === 'Enter' || event.key.toLowerCase() === 'e') this.confirm();
                else if (event.key === 'Tab') {
                    const buttons = [
                        ...panel.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
                    ];
                    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
                    buttons[
                        (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length
                    ].focus();
                }
            },
            true,
        );
    }
    show(region: number) {
        this.region = region;
        const current = modalRegions[region];
        this.draft = { tonic: current.tonic, mode: current.mode };
        this.step = 'tonic';
        this.page = Math.floor(current.tonic / 10);
        this.selected = false;
        this.previousFocus = document.activeElement as HTMLElement;
        this.overlay.hidden = false;
        document.body.classList.add('tonality-selecting');
        this.render();
        this.choices.querySelector<HTMLButtonElement>('button')?.focus();
    }
    close() {
        this.overlay.hidden = true;
        document.body.classList.remove('tonality-selecting');
        this.previousFocus?.focus();
    }
    private flip(direction: number) {
        const pages = Math.ceil((this.step === 'tonic' ? tonicNames : modeNames).length / 10);
        this.page = (this.page + direction + pages) % pages;
        this.render();
    }
    private choose(index: number) {
        const options = this.step === 'tonic' ? tonicNames : modeNames;
        if (index >= options.length) return;
        this.draft[this.step] = index;
        this.selected = true;
        const candidate = buildRegion(this.draft, this.region);
        this.audition([candidate.notes[0], candidate.notes[2], candidate.notes[4]]);
        this.render();
    }
    private confirm() {
        if (this.step === 'tonic') {
            this.step = 'mode';
            this.page = 0;
            this.selected = false;
            this.render();
            this.choices.querySelector<HTMLButtonElement>('button')?.focus();
            return;
        }
        configureRegion(this.region, this.draft);
        let saved = true;
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify(modalRegions.map(({ tonic, mode }) => ({ tonic, mode }))),
            );
        } catch {
            saved = false;
        }
        this.close();
        this.applied(this.region, saved);
    }
    reset() {
        this.close();
        restoreRegionSettings(null);
        try {
            localStorage.removeItem(storageKey);
        } catch {
            /* In-memory reset still applies. */
        }
    }
    private render() {
        const options = this.step === 'tonic' ? tonicNames : modeNames;
        this.overlay.dataset.step = this.step;
        this.overlay.dataset.page = String(this.page);
        this.title.textContent = `${this.step === 'tonic' ? '1 / 2 · 选择主音' : '2 / 2 · 选择调式'} · 区域 ${this.region + 1}`;
        this.description.textContent = `${buildRegion(this.draft, this.region).name}${this.selected ? ' · 已试听' : ''}\n数字 1–0 选择并试听主和弦 · ← / → 翻页 · E / Enter 确认 · Esc 取消`;
        this.choices.replaceChildren();
        options.slice(this.page * 10, this.page * 10 + 10).forEach((name, i) => {
            const index = this.page * 10 + i;
            const button = document.createElement('button');
            button.textContent = `${(i + 1) % 10} · ${name}`;
            button.dataset.choice = String(index);
            button.setAttribute('aria-pressed', String(this.draft[this.step] === index));
            button.onclick = () => this.choose(index);
            this.choices.append(button);
        });
        this.previous.disabled = this.next.disabled = options.length <= 10;
    }
}
