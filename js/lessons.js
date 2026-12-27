import { playSoundWithVisual } from './audio.js';

function normalizeLesson(raw, fallbackMeta) {
    if (!raw || typeof raw !== 'object') return null;
    const categories = Array.isArray(raw.category) ? raw.category : [];
    return {
        id: raw.id || fallbackMeta.id,
        title: raw.title || fallbackMeta.title,
        category: categories.map((cat, i) => ({
            name: typeof cat?.name === 'string' && cat.name.trim() ? cat.name : `ផ្នែកទី ${i + 1}`,
            blends: Array.isArray(cat?.blends) ? cat.blends.filter(b => b && b.result) : [],
            words: Array.isArray(cat?.words) ? cat.words.filter(w => w && w.word) : []
        }))
    };
}

function groupLessonsById(items) {
    const map = new Map();
    for (const item of items) {
        if (!item) continue;
        const groupId = item.groupId || item.id;
        if (!map.has(groupId)) {
            map.set(groupId, { id: groupId, title: item.groupTitle || item.title, category: [], _errors: [] });
        }
        const g = map.get(groupId);
        if (item._error) g._errors.push(item._error);
        else if (Array.isArray(item.category)) g.category.push(...item.category);
    }
    return Array.from(map.values()).map(g => ({
        ...g,
        _error: g.category.length === 0 && g._errors.length > 0 ? g._errors.join('\n') : ''
    }));
}

export async function loadLessonsData() {
    const res = await fetch('./data/manifest.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
    const manifest = await res.json();
    const metaList = Array.isArray(manifest.lessons) ? manifest.lessons : [];

    const results = await Promise.allSettled(metaList.map(async (meta) => {
        const r = await fetch(`./${meta.file}`, { cache: 'no-store' });
        if (!r.ok) throw new Error(`Failed ${meta.file}`);
        const normalized = normalizeLesson(await r.json(), meta);
        if (!normalized) throw new Error(`Invalid ${meta.file}`);
        return { ...normalized, groupId: meta.groupId || meta.id, groupTitle: meta.groupTitle || normalized.title };
    }));

    return groupLessonsById(results.map((item, idx) => {
        const meta = metaList[idx];
        return item.status === 'fulfilled'
            ? item.value
            : { id: meta.id, groupId: meta.groupId || meta.id, title: meta.title, groupTitle: meta.groupTitle || meta.title, _error: `មិនអាចផ្ទុក ${meta.file} បានទេ។`, category: [] };
    }));
}

export function renderLessonView(container, lesson) {
    container.innerHTML = '';
    if (!lesson) return;
    if (lesson._error) {
        container.innerHTML = `<div class="bg-amber-50 border-2 border-amber-300 text-amber-900 p-6 rounded-2xl text-center"><p class="font-bold text-lg mb-1">${lesson.title}</p><p>${lesson._error}</p></div>`;
        return;
    }

    lesson.category.forEach((cat, index) => {
        const section = document.createElement('div');
        section.className = 'mb-6';
        const gridId = `grid-${lesson.id}-${index}`;
        const arrowId = `arrow-${lesson.id}-${index}`;
        const open = index === 0;

        section.innerHTML = `
            <div class="mb-4 text-center sm:text-left">
                <button type="button" aria-expanded="${open}" aria-controls="${gridId}" class="toggle-category inline-flex items-center gap-3 text-xl font-bold text-amber-800 bg-amber-200 hover:bg-amber-300 py-2 px-4 rounded-xl shadow-sm transition cursor-pointer select-none">
                    <span>${cat.name}</span>
                    <span id="${arrowId}" class="text-sm transition-transform duration-200 ${open ? 'rotate-180' : ''}">▼</span>
                </button>
            </div>
            <div id="${gridId}" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 ${open ? '' : 'hidden'}"></div>
        `;
        container.appendChild(section);

        const grid = section.querySelector(`#${gridId}`);
        const arrow = section.querySelector(`#${arrowId}`);
        const toggleBtn = section.querySelector('.toggle-category');

        let blendWrapper = null;
        if (cat.blends.length > 0) {
            blendWrapper = document.createElement('div');
            blendWrapper.className = `flex flex-wrap gap-6 mb-6 justify-center sm:justify-start ${open ? '' : 'hidden'}`;
            blendWrapper.innerHTML = cat.blends.map((b, idx) => `
                <div class="inline-grid grid-cols-2 grid-rows-2 bg-white rounded-lg shadow-sm select-none">
                    <div></div>
                    <button type="button" data-idx="${idx}" data-key="vowelAudio" class="blend-part relative w-24 h-16 border-2 border-slate-700 hover:bg-red-50 flex items-center justify-center text-3xl font-bold text-red-600 rounded-tr-lg ${b.vowelAudio ? 'cursor-pointer' : 'opacity-85'}">◌${b.vowel}<span class="absolute top-1 right-2 text-xs text-slate-500">២</span></button>
                    <button type="button" data-idx="${idx}" data-key="consonantAudio" class="blend-part relative w-24 h-16 border-2 border-slate-700 hover:bg-blue-50 flex items-center justify-center text-3xl font-bold text-blue-600 rounded-bl-lg ${b.consonantAudio ? 'cursor-pointer' : 'opacity-85'}">${b.consonant}<span class="absolute top-1 right-2 text-xs text-slate-500">១</span></button>
                    <button type="button" data-idx="${idx}" data-key="Audio" class="blend-part relative w-24 h-16 border-2 border-l-0 border-t-0 border-slate-700 bg-amber-50 hover:bg-amber-100 flex items-center justify-center text-3xl font-bold text-emerald-700 rounded-br-lg ${b.Audio ? 'cursor-pointer' : 'opacity-85'}">${b.result}<span class="absolute top-1 right-2 text-xs text-slate-500">៣</span></button>
                </div>
            `).join('');
            section.insertBefore(blendWrapper, grid);
            blendWrapper.addEventListener('click', (e) => {
                const btn = e.target.closest('.blend-part');
                if (!btn) return;
                const src = cat.blends[Number(btn.dataset.idx)]?.[btn.dataset.key];
                if (src) playSoundWithVisual(src, btn, 'blend');
            });
        }

        toggleBtn.addEventListener('click', () => {
            const hidden = grid.classList.toggle('hidden');
            toggleBtn.setAttribute('aria-expanded', String(!hidden));
            arrow.classList.toggle('rotate-180', !hidden);
            blendWrapper?.classList.toggle('hidden', hidden);
        });

        cat.words.forEach((item, i) => {
            const hasAudio = Boolean(item.Audio);
            const card = document.createElement('div');
            card.className = `card-enter relative bg-white border-4 border-emerald-300 rounded-3xl p-5 flex flex-col items-center justify-between shadow-md transition-all transform ${hasAudio ? 'hover:shadow-xl hover:border-emerald-400 hover:-translate-y-1 active:scale-95 cursor-pointer' : 'opacity-85'}`;
            card.style.animationDelay = `${Math.min(i * 35, 350)}ms`;
            card.innerHTML = `
                <span class="heard-badge hidden absolute top-3 right-3 bg-emerald-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shadow">✓</span>
                ${item.emoji ? `<div class="text-7xl my-2">${item.emoji}</div>` : ''}
                <h3 class="inline-block text-5xl font-bold text-slate-700 tracking-wide my-2">${item.word}</h3>
                <button type="button" class="speaker-btn mt-2 ${hasAudio ? 'bg-emerald-400' : 'bg-slate-300'} text-white rounded-full p-2 border-2 border-white shadow-sm flex items-center justify-center w-11 h-11 pointer-events-none">🔊</button>
            `;
            card.addEventListener('click', () => hasAudio && playSoundWithVisual(item.Audio, card, 'word'));
            grid.appendChild(card);
        });
    });
}
