import { playSoundWithVisual, stopCurrentAudio } from './audio.js';

export const QUIZ_CONFIG = { questionCount: 8, passScorePct: 80 };

const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

export function createQuizController(container, getLessons, getActiveLessonId) {
    let state = { sourceKey: 'all', questions: [], idx: 0, score: 0, streak: 0, answered: false, selectedId: null, finished: false };

    function getSourceOptions() {
        const opts = [{ value: 'all', label: 'គ្រប់មេរៀនទាំងអស់' }];
        for (const l of getLessons()) {
            if (l._error) continue;
            opts.push({ value: `lesson:${l.id}`, label: `📚 ${l.title}` });
            l.category.forEach((cat, cIdx) => {
                const count = (cat.words || []).filter(w => w.Audio && w.word).length;
                if (count >= 2) opts.push({ value: `cat:${l.id}:${cIdx}`, label: `   ↳ ${cat.name} (${count} ពាក្យ)` });
            });
        }
        return opts;
    }

    function collectPool(sourceKey) {
        const unique = new Map();
        for (const l of getLessons()) {
            if (l._error) continue;
            if (sourceKey.startsWith('lesson:') && l.id !== sourceKey.slice(7)) continue;
            l.category.forEach((cat, cIdx) => {
                if (sourceKey.startsWith('cat:')) {
                    const [, lId, c] = sourceKey.split(':');
                    if (l.id !== lId || String(cIdx) !== c) return;
                }
                (cat.words || []).forEach((w, wIdx) => {
                    if (w.Audio && w.word && !unique.has(w.word)) {
                        unique.set(w.word, { id: `${l.id}-${cIdx}-${wIdx}-${w.word}`, word: w.word, emoji: w.emoji || '', audio: w.Audio, categoryName: cat.name });
                    }
                });
            });
        }
        return [...unique.values()];
    }

    function start(sourceKey = state.sourceKey, autoPlay = false) {
        stopCurrentAudio();
        const pool = collectPool(sourceKey);
        const targets = shuffle(pool).slice(0, Math.min(QUIZ_CONFIG.questionCount, pool.length));
        const questions = pool.length < 2 ? [] : targets.map(target => ({ target, options: shuffle([target, ...shuffle(pool.filter(p => p.id !== target.id)).slice(0, 3)]) }));
        state = { sourceKey, questions, idx: 0, score: 0, streak: 0, answered: false, selectedId: null, finished: false };
        render();
        if (autoPlay && questions.length) setTimeout(() => playSoundWithVisual(questions[0].target.audio, container.querySelector('#quiz-listen-btn'), 'blend'), 220);
    }

    function render() {
        const toolbar = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-sm">
                <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                    <label for="quiz-source-select" class="text-sm font-bold text-amber-800 shrink-0">ជ្រើសរើសមេរៀន / ផ្នែក:</label>
                    <select id="quiz-source-select" class="w-full sm:max-w-md bg-amber-50 border-2 border-amber-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 cursor-pointer">
                        ${getSourceOptions().map(o => `<option value="${o.value}" ${o.value === state.sourceKey ? 'selected' : ''}>${o.label}</option>`).join('')}
                    </select>
                </div>
                <div class="flex items-center justify-end gap-2 shrink-0">
                    <span class="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-sm font-bold">ពិន្ទុ: ${state.score} / ${state.questions.length}</span>
                    <span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-bold">🔥 ${state.streak}</span>
                </div>
            </div>
        `;

        if (state.questions.length < 2) {
            container.innerHTML = `${toolbar}<div class="bg-white border-2 border-amber-200 rounded-3xl p-8 text-center"><p class="text-xl font-bold text-amber-800">មិនទាន់មានពាក្យគ្រប់គ្រាន់សម្រាប់ផ្នែកនេះទេ</p></div>`;
            return;
        }

        if (state.finished) {
            const total = state.questions.length;
            const pct = Math.round((state.score / total) * 100);
            container.innerHTML = `${toolbar}<div class="bg-white border-4 border-emerald-300 rounded-3xl p-8 text-center shadow-md space-y-4"><div class="text-6xl">${pct >= QUIZ_CONFIG.passScorePct ? '🏆' : '🌟'}</div><h2 class="text-3xl font-bold text-amber-700">បញ្ចប់ហ្គេមស្តាប់ពាក្យ!</h2><p class="text-2xl font-bold text-emerald-700">ពិន្ទុ: ${state.score} / ${total} (${pct}%)</p><button id="quiz-restart-btn" type="button" class="bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-8 rounded-2xl cursor-pointer">លេងម្តងទៀត 🔄</button></div>`;
            return;
        }

        const q = state.questions[state.idx];
        const pct = ((state.idx + (state.answered ? 1 : 0)) / state.questions.length) * 100;
        const feedback = !state.answered ? '' : (state.selectedId === q.target.id ? `✅ ត្រឹមត្រូវ! «${q.target.word}»` : `❌ ចម្លើយត្រឹមត្រូវគឺ «${q.target.word}»`);

        container.innerHTML = `
            ${toolbar}
            <div class="w-full bg-amber-100 h-3 rounded-full overflow-hidden"><div class="bg-emerald-500 h-full transition-all" style="width:${pct}%"></div></div>
            <div class="bg-white border-4 border-amber-300 rounded-3xl p-6 shadow-md text-center space-y-4">
                <p class="text-sm font-bold text-slate-500">សំណួរទី ${state.idx + 1} / ${state.questions.length} • ${q.target.categoryName}</p>
                <button id="quiz-listen-btn" type="button" class="inline-flex items-center gap-3 bg-emerald-500 hover:bg-emerald-600 text-white text-xl font-bold px-8 py-4 rounded-2xl shadow-md cursor-pointer">🔊 ${state.answered ? 'ស្តាប់ពាក្យម្តងទៀត' : 'ចុចស្តាប់ពាក្យ'}</button>
                <p class="min-h-[1.75rem] font-bold text-lg ${state.answered ? (state.selectedId === q.target.id ? 'text-emerald-700' : 'text-red-600') : 'text-slate-600'}">${feedback}</p>
            </div>
            <div class="grid grid-cols-2 gap-4">
                ${q.options.map(opt => {
                    let cls = 'bg-white border-emerald-300 hover:border-emerald-500 text-slate-800 cursor-pointer';
                    if (state.answered) {
                        cls = opt.id === q.target.id ? 'bg-emerald-100 border-emerald-600 text-emerald-900 ring-4 ring-emerald-200'
                            : opt.id === state.selectedId ? 'bg-red-100 border-red-500 text-red-900 quiz-shake'
                            : 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                    }
                    return `<button type="button" data-option-id="${opt.id}" ${state.answered ? 'disabled' : ''} class="quiz-option border-4 rounded-3xl p-5 flex flex-col items-center justify-center gap-2 shadow-sm transition ${cls}">${opt.emoji ? `<span class="text-5xl">${opt.emoji}</span>` : ''}<span class="text-4xl font-bold">${opt.word}</span></button>`;
                }).join('')}
            </div>
            ${state.answered ? `<div class="flex justify-end"><button id="quiz-next-btn" type="button" class="bg-amber-500 hover:bg-amber-600 text-white font-bold text-lg px-7 py-3 rounded-2xl shadow cursor-pointer">${state.idx + 1 >= state.questions.length ? 'មើលលទ្ធផល 🎉' : 'សំណួរបន្ទាប់ →'}</button></div>` : ''}
        `;
    }

    container.addEventListener('change', (e) => {
        if (e.target.id === 'quiz-source-select') start(e.target.value, false);
    });

    container.addEventListener('click', (e) => {
        const q = state.questions[state.idx];
        if (e.target.closest('#quiz-listen-btn') && q) playSoundWithVisual(q.target.audio, e.target.closest('#quiz-listen-btn'), 'blend');
        if (e.target.closest('#quiz-restart-btn')) start(state.sourceKey, true);
        if (e.target.closest('#quiz-next-btn')) {
            stopCurrentAudio();
            if (state.idx + 1 >= state.questions.length) state.finished = true;
            else { state.idx += 1; state.answered = false; state.selectedId = null; }
            render();
            if (!state.finished && q) setTimeout(() => playSoundWithVisual(state.questions[state.idx].target.audio, container.querySelector('#quiz-listen-btn'), 'blend'), 200);
        }
        const optBtn = e.target.closest('.quiz-option');
        if (optBtn && !state.answered && q) {
            const chosenId = optBtn.dataset.optionId;
            state.answered = true;
            state.selectedId = chosenId;
            if (chosenId === q.target.id) { state.score += 1; state.streak += 1; } else state.streak = 0;
            playSoundWithVisual(q.target.audio, null, 'blend');
            render();
        }
    });

    return { start: (autoPlay = false) => start(getActiveLessonId() ? `lesson:${getActiveLessonId()}` : 'all', autoPlay) };
}
