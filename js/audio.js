const audioCache = new Map();
let currentAudio = null;
let activePlayingEl = null;

function getCachedAudio(src) {
    if (!audioCache.has(src)) {
        const audio = new Audio(src);
        audio.preload = 'auto';
        audio.addEventListener('error', () => console.error('Audio failed:', src), { once: true });
        audioCache.set(src, audio);
    }
    return audioCache.get(src);
}

function clearPlayingState() {
    if (!activePlayingEl) return;
    activePlayingEl.classList.remove('is-playing-card', 'is-playing-blend');
    activePlayingEl.querySelector('.speaker-btn')?.classList.remove('is-playing-btn');
    activePlayingEl.querySelector('h3')?.classList.remove('is-playing-word');
    activePlayingEl = null;
}

export function stopCurrentAudio() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
    }
    clearPlayingState();
}

export function playSoundWithVisual(src, targetEl, mode = 'word') {
    if (!src) return;
    stopCurrentAudio();

    const audio = getCachedAudio(src);
    currentAudio = audio;
    audio.currentTime = 0;

    if (targetEl) {
        activePlayingEl = targetEl;
        if (mode === 'blend') {
            targetEl.classList.add('is-playing-blend');
        } else {
            targetEl.classList.add('is-playing-card');
            targetEl.querySelector('.speaker-btn')?.classList.add('is-playing-btn');
            targetEl.dataset.heard = '1';
            targetEl.querySelector('.heard-badge')?.classList.remove('hidden');
            targetEl.querySelector('h3')?.classList.add('is-playing-word');
        }
    }

    const onFinish = () => {
        if (activePlayingEl === targetEl) clearPlayingState();
    };
    audio.addEventListener('ended', onFinish, { once: true });
    audio.addEventListener('error', onFinish, { once: true });
    audio.play().catch(() => onFinish());
}
