// Firebase restores the session asynchronously, so until it answers we only have this hint
// about whether to show the landing page or the loader. It grants nothing.
// index.html reads the same key before React loads.
const KEY = 'itqan:signed-in';

export const hasSignedInHint = (): boolean => {
    try {
        return localStorage.getItem(KEY) !== null;
    } catch {
        return false;
    }
};

export const setSignedInHint = (signedIn: boolean): void => {
    try {
        if (signedIn) localStorage.setItem(KEY, '1');
        else localStorage.removeItem(KEY);
    } catch {
        // Storage blocked: the visitor just sees the landing page for a moment
    }
};
