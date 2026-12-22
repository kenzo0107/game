export const store = {
    get(key, fallback = null) {
        try {
            return localStorage.getItem(key) ?? fallback;
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch {}
    },
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch {}
    },
};
