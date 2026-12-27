import { stopCurrentAudio } from './audio.js';
import { loadLessonsData, renderLessonView } from './lessons.js';
import { createQuizController } from './quiz.js';

const tabsContainer = document.getElementById('tabs-container');
const contentContainer = document.getElementById('content-container');
const quizContainer = document.getElementById('quiz-container');

let lessons = [];
let activeLessonId = null;
let isQuizMode = false;

const quiz = createQuizController(quizContainer, () => lessons, () => activeLessonId);

const tabClass = (active, tone = 'lesson') => {
    const base = 'py-3 px-6 rounded-2xl font-bold text-lg shadow-md transition-all cursor-pointer';
    if (tone === 'quiz') return active ? `${base} bg-emerald-600 text-white` : `${base} bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-2 border-emerald-300`;
    return active ? `${base} bg-amber-500 text-white shadow-amber-200` : `${base} bg-white text-slate-700 hover:bg-amber-100 border-2 border-amber-200`;
};

function renderTabs() {
    tabsContainer.innerHTML = '';
    lessons.forEach((lesson) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = tabClass(!isQuizMode && lesson.id === activeLessonId);
        btn.textContent = lesson.title;
        btn.addEventListener('click', () => {
            stopCurrentAudio();
            isQuizMode = false;
            activeLessonId = lesson.id;
            quizContainer.classList.add('hidden');
            contentContainer.classList.remove('hidden');
            renderTabs();
            renderLessonView(contentContainer, lesson);
        });
        tabsContainer.appendChild(btn);
    });

    const quizBtn = document.createElement('button');
    quizBtn.type = 'button';
    quizBtn.className = tabClass(isQuizMode, 'quiz');
    quizBtn.textContent = '🎯 ហ្គេមស្តាប់ពាក្យ';
    quizBtn.addEventListener('click', () => {
        stopCurrentAudio();
        isQuizMode = true;
        contentContainer.classList.add('hidden');
        quizContainer.classList.remove('hidden');
        renderTabs();
        quiz.start(false); // មិនចាក់សំឡេងភ្លាមៗ
    });
    tabsContainer.appendChild(quizBtn);
}

(async function init() {
    tabsContainer.innerHTML = '<p class="text-amber-700 font-semibold">កំពុងផ្ទុកមេរៀន...</p>';
    try {
        lessons = await loadLessonsData();
        if (!lessons.length) {
            contentContainer.innerHTML = '<div class="bg-white p-6 rounded-2xl border-2 border-amber-200 text-center">មិនទាន់មានមេរៀនទេ។</div>';
            tabsContainer.innerHTML = '';
            return;
        }
        activeLessonId = lessons[0].id;
        renderTabs();
        renderLessonView(contentContainer, lessons[0]);
    } catch {
        tabsContainer.innerHTML = '';
        contentContainer.innerHTML = '<div class="bg-red-50 border-2 border-red-200 text-red-800 p-6 rounded-2xl">មិនអាចផ្ទុកបញ្ជីមេរៀនបានទេ។</div>';
    }
})();
