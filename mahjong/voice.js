const PHRASES = { pon: 'ポン', chi: 'チー', kan: 'カン', riichi: 'リーチ', ron: 'ロン', tsumo: 'ツモ' };
const SEAT_PITCH = [1, 1.45, 0.7, 1.2];
const SEAT_RATE = [1.15, 1.25, 1.05, 1.2];
const WIN_KINDS = new Set(['ron', 'tsumo']);

const synth = window.speechSynthesis;

function pickJapanese(voices) {
    const ja = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ja'));
    return ja.find((v) => /kyoko|o-ren|google|natural|premium|enhanced/i.test(v.name)) ?? ja[0] ?? null;
}

export function createVoice() {
    let japanese = null;
    let current = null;
    const refresh = () => {
        japanese = pickJapanese(synth.getVoices());
    };
    if (synth) {
        refresh();
        synth.addEventListener?.('voiceschanged', refresh);
    }

    function sting(ctx, kind) {
        const now = ctx.currentTime;
        const win = WIN_KINDS.has(kind);
        const notes = win ? [57, 64, 69, 72, 76] : kind === 'riichi' ? [69, 76] : [81];
        const out = ctx.createGain();
        out.gain.value = win ? 0.16 : 0.12;
        out.connect(ctx.destination);
        notes.forEach((note, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + (win ? i * 0.025 : i * 0.07);
            const length = win ? 1.4 : 0.35;
            osc.type = win ? 'sawtooth' : 'triangle';
            osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(1 / notes.length + 0.2, start + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
            osc.connect(gain).connect(out);
            osc.start(start);
            osc.stop(start + length);
        });
    }

    return {
        // 鳴きの発声は操作の外で起きるが、iOS Safari は操作の中で一度話させておかないとそれを黙って捨てるため、空の発話を先に通しておく
        unlock() {
            if (synth) synth.speak(new SpeechSynthesisUtterance(''));
        },
        say(kind, seat, ctx) {
            if (ctx) sting(ctx, kind);
            if (!synth) return;
            // cancel の直後の speak を落とすブラウザがあるため、話し中のときだけ止める
            if (synth.speaking || synth.pending) synth.cancel();
            const u = new SpeechSynthesisUtterance(PHRASES[kind]);
            u.lang = 'ja-JP';
            if (japanese) u.voice = japanese;
            u.pitch = SEAT_PITCH[seat];
            u.rate = SEAT_RATE[seat];
            u.volume = 1;
            // Chrome は参照の切れた発話を GC して途中で止めることがあるため、話し終わるまで持っておく
            current = u;
            u.onend = u.onerror = () => {
                if (current === u) current = null;
            };
            synth.speak(u);
        },
        stop() {
            synth?.cancel();
        },
    };
}
