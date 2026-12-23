import url from './rock.mp3';

// mp3 は 前後に 無音が 入るので、曲の 終わりと 始まりを のりしろに 足した ファイルの 内側だけを くり返す
const MARGIN = 0.1;
const LENGTH = 1873274 / 44100;

export function createMusic(on: boolean) {
    const file = fetch(url).then((res) => {
        if (!res.ok) throw new Error(`BGM を 読み込めない: ${res.status}`);
        return res.arrayBuffer();
    });
    file.catch((error) => console.error(error));
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let track: Promise<AudioBuffer> | null = null;
    let source: AudioBufferSourceNode | null = null;
    let enabled = on;
    let wanted = false;

    return {
        unlock() {
            if (!ctx) {
                const created = new AudioContext();
                ctx = created;
                master = created.createGain();
                master.gain.value = enabled ? 1 : 0;
                master.connect(created.destination);
                track = file.then((data) => created.decodeAudioData(data));
                track.catch((error) => console.error(error));
            }
            void ctx.resume();
        },
        setOn(value: boolean) {
            enabled = value;
            if (master) master.gain.value = enabled ? 1 : 0;
        },
        async play() {
            wanted = true;
            void ctx?.resume();
            const buffer = await track?.catch(() => null);
            if (!buffer || !wanted || source || !ctx || !master) return;
            source = ctx.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            source.loopStart = MARGIN;
            source.loopEnd = MARGIN + LENGTH;
            source.connect(master);
            source.start(0, MARGIN);
        },
        pause() {
            void ctx?.suspend();
        },
        stop() {
            wanted = false;
            source?.stop();
            source = null;
        },
    };
}
