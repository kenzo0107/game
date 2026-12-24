interface Hiss { from: number; to: number; peak: number; length: number; volume: number }

/** 場面転換の 効果音。shared の チップ音には 風切りや 刃の ような ノイズの 音が ない */
export function createSting(on: boolean) {
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let noise: AudioBuffer | null = null;
    let enabled = on;

    function hiss({ from, to, peak, length, volume }: Hiss) {
        if (!ctx || !master || !noise) return;
        const start = ctx.currentTime;
        const source = ctx.createBufferSource();
        source.buffer = noise;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.Q.value = 1.4;
        band.frequency.setValueAtTime(from, start);
        band.frequency.exponentialRampToValueAtTime(to, start + length);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume * 0.05, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + peak);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        source.connect(band).connect(gain).connect(master);
        source.start(start, 0, length);
    }

    function ring(from: number, to: number, length: number, volume: number) {
        if (!ctx || !master) return;
        const start = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + length);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(gain).connect(master);
        osc.start(start);
        osc.stop(start + length);
    }

    return {
        unlock() {
            if (!ctx) {
                ctx = new AudioContext();
                master = ctx.createGain();
                master.gain.value = enabled ? 1 : 0;
                master.connect(ctx.destination);
                noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
                const data = noise.getChannelData(0);
                for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            }
            void ctx.resume();
        },
        setOn(value: boolean) {
            enabled = value;
            if (master) master.gain.value = enabled ? 1 : 0;
        },
        whoosh() {
            hiss({ from: 400, to: 3200, peak: 0.28, length: 0.5, volume: 0.5 });
        },
        slam() {
            ring(170, 42, 0.45, 0.6);
            hiss({ from: 2400, to: 500, peak: 0.005, length: 0.18, volume: 0.45 });
        },
        clang() {
            ring(110, 38, 0.5, 0.38);
            hiss({ from: 2600, to: 400, peak: 0.003, length: 0.12, volume: 0.3 });
            // 整数倍の 倍音だと 鐘や 笛の ように きこえるため、鉄の 棒を たたいた ときの 半端な 比に する
            for (const [ratio, length, volume] of [[1, 6.5, 0.15], [2.76, 5.5, 0.11], [5.4, 3, 0.045], [8.93, 1, 0.02]]) {
                for (const detune of [1, 1.007]) ring(170 * ratio * detune, 170 * ratio * detune, length, volume);
            }
        },
        slash() {
            hiss({ from: 2500, to: 9000, peak: 0.07, length: 0.4, volume: 0.6 });
            for (const freq of [2750, 4130, 5870]) ring(freq, freq * 1.012, 0.6, 0.035);
        },
    };
}
