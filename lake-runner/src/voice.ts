import long from './hup2.mp3';
import short from './hup1.mp3';

const VOLUME = 0.9;

export function createVoice(on: boolean) {
    const files = [short, long].map((url) => fetch(url).then((res) => {
        if (!res.ok) throw new Error(`こえを 読み込めない: ${res.status}`);
        return res.arrayBuffer();
    }));
    for (const file of files) file.catch((error) => console.error(error));
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let clips: AudioBuffer[] = [];
    let source: AudioBufferSourceNode | null = null;
    let enabled = on;
    let turn = 0;

    return {
        unlock() {
            if (!ctx) {
                const created = new AudioContext();
                ctx = created;
                master = created.createGain();
                master.gain.value = enabled ? VOLUME : 0;
                master.connect(created.destination);
                Promise.all(files.map(async (file) => created.decodeAudioData(await file)))
                    .then((decoded) => { clips = decoded; }, (error) => console.error(error));
            }
            void ctx.resume();
        },
        setOn(value: boolean) {
            enabled = value;
            if (master) master.gain.value = enabled ? VOLUME : 0;
        },
        shout() {
            if (!ctx || !master || !clips.length) return;
            source?.stop();
            source = ctx.createBufferSource();
            source.buffer = clips[turn++ % clips.length];
            // 同じ 録音の くり返しに 聞こえないように、毎回 すこし 高さを 変える
            source.playbackRate.value = 0.94 + Math.random() * 0.12;
            source.connect(master);
            source.start();
        },
    };
}
