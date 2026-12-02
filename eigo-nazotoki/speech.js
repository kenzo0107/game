import { pickVoice } from './logic.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
const NORMAL_RATE = 0.85;
const SLOW_RATE = 0.6;

export const canListen = Boolean(Recognition);
export const canSpeak = Boolean(synth);

let voices = {};
const refreshVoice = () => {
    const all = synth.getVoices();
    voices = { any: pickVoice(all), female: pickVoice(all, { gender: 'female' }), male: pickVoice(all, { gender: 'male' }) };
};
if (canSpeak) {
    refreshVoice();
    synth.addEventListener?.('voiceschanged', refreshVoice);
}

// iOS Safari は cancel 直後の発話や cancel された発話の onend を落とすことがあり、待ち続けると進めなくなるため、長さから見積もった時間でも終わらせる
const fallbackMs = (text, rate) => (text.length * 90) / rate + 1500;
let current = null;

export function say(text, { slow = false, pitch = 1, gender = null, pace = 1 } = {}) {
    if (!canSpeak) return Promise.resolve();
    synth.cancel();
    return new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        const voice = voices[gender] ?? voices.any;
        if (voice) u.voice = voice;
        u.rate = (slow ? SLOW_RATE : NORMAL_RATE) * pace;
        u.pitch = pitch;
        const timer = setTimeout(done, fallbackMs(text, u.rate));
        function done() {
            clearTimeout(timer);
            if (current === u) current = null;
            resolve();
        }
        u.onend = u.onerror = done;
        // Chrome は参照の切れた発話を GC して onend を出さないことがあるため、話し終わるまで持っておく
        current = u;
        synth.speak(u);
    });
}

export const stopSpeaking = () => canSpeak && synth.cancel();

let active = null;

export function listen() {
    if (!canListen) return Promise.reject(new Error('unsupported'));
    cancelListening();
    stopSpeaking();
    return new Promise((resolve, reject) => {
        const rec = new Recognition();
        rec.lang = 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 5;
        let transcripts = [];
        rec.onresult = (e) => {
            transcripts = Array.from(e.results[0] ?? [], (alt) => alt.transcript);
        };
        rec.onerror = (e) => {
            if (active === rec) active = null;
            if (e.error === 'no-speech' || e.error === 'aborted') resolve([]);
            else reject(new Error(e.error));
        };
        rec.onend = () => {
            if (active === rec) active = null;
            resolve(transcripts);
        };
        active = rec;
        rec.start();
    });
}

export function stopListening() {
    active?.stop();
}

export function cancelListening() {
    active?.abort();
    active = null;
}
