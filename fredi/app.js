// Стили для мигающего бутера-приглашения. Голубое свечение + плавная
// пульсация. После первого клика класс убирается и кнопка возвращается
// в обычный нейтральный вид.
(function _injectMenuAttentionStyles() {
    if (document.getElementById('fredi-menu-attention-styles')) return;
    var s = document.createElement('style');
    s.id = 'fredi-menu-attention-styles';
    s.textContent = ''
        + '@keyframes fredi-menu-pulse {'
        + '  0%, 100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.6); color: #60a5fa; }'
        + '  50%      { box-shadow: 0 0 0 8px rgba(59, 130, 246, 0); color: #93c5fd; }'
        + '}'
        + '.mobile-menu-btn--attention {'
        + '  color: #60a5fa !important;'
        + '  background: rgba(59, 130, 246, 0.15) !important;'
        + '  border-radius: 8px;'
        + '  animation: fredi-menu-pulse 1.4s ease-in-out infinite;'
        + '}';
    document.head.appendChild(s);
})();

// ============================================
// КОНФИГУРАЦИЯ
// ============================================

const CONFIG = {
    API_BASE_URL: '',

    // USER_ID: всегда числовой (localStorage + cookie fallback)
    get USER_ID() {
        let id = null;
        try { id = localStorage.getItem('fredi_user_id'); } catch(e){}
        if (!id || isNaN(parseInt(id))) {
            const m = document.cookie.match(/(?:^|; )fredi_uid=([^;]*)/);
            if (m) id = decodeURIComponent(m[1]);
        }
        if (!id || isNaN(parseInt(id))) {
            id = window.USER_ID || Date.now();
        }
        id = parseInt(id);
        try { localStorage.setItem('fredi_user_id', id); } catch(e){}
        document.cookie = 'fredi_uid=' + id + ';path=/;max-age=315360000;SameSite=Lax';
        return id;
    },

    get USER_NAME() {
        return localStorage.getItem('fredi_user_name') || 'друг';
    },

    PROFILE_CODE: null
};

window.CONFIG = CONFIG;

// ============================================
// ГЛОБАЛЬНАЯ ИДЕНТИФИКАЦИЯ ПОЛЬЗОВАТЕЛЯ
// Единая функция для всех модулей (mirrors, anchors, meter, test)
// ============================================
window.getUserId = function () {
    let userId = null;

    // 1. CONFIG.USER_ID — основной источник (localStorage + cookie + parseInt fallback)
    try {
        const cid = CONFIG?.USER_ID;
        if (cid && String(cid) !== 'null' && String(cid) !== 'undefined') userId = cid;
    } catch (e) {}

    // 2. PERMANENT_USER_ID (если где-то выставлен)
    if (!userId && window.PERMANENT_USER_ID && String(window.PERMANENT_USER_ID) !== 'null') {
        userId = window.PERMANENT_USER_ID;
    }

    // 3. window.USER_ID (legacy)
    if (!userId && window.USER_ID && String(window.USER_ID) !== 'null' && String(window.USER_ID) !== 'undefined') {
        userId = window.USER_ID;
    }

    // 4. localStorage fallbacks
    if (!userId) {
        try {
            const lsId = localStorage.getItem('fredi_user_id');
            if (lsId && lsId !== 'null' && lsId !== 'undefined') userId = lsId;
            if (!userId) {
                const permId = localStorage.getItem('fredi_permanent_user_id');
                if (permId && permId !== 'null') userId = permId;
            }
        } catch (e) {}
    }

    // 5. sessionStorage (переживает редиректы в Telegram WebView)
    if (!userId) {
        try {
            const ssId = sessionStorage.getItem('fredi_user_id');
            if (ssId && ssId !== 'null') userId = ssId;
        } catch (e) {}
    }

    // 6. Cookie
    if (!userId) {
        const m = document.cookie.match(/(?:^|; )fredi_uid=([^;]*)/);
        if (m) userId = decodeURIComponent(m[1]);
    }

    // 7. Крайний fallback — временный ID
    if (!userId || userId === 'null' || userId === 'undefined') {
        userId = 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        try { localStorage.setItem('fredi_user_id', userId); } catch (e) {}
        try { sessionStorage.setItem('fredi_user_id', userId); } catch (e) {}
        console.warn('⚠️ [Auth] Сгенерирован временный USER_ID:', userId);
    }

    // Синхронизация всех хранилищ (на случай приват-режима / sandbox)
    try { localStorage.setItem('fredi_user_id', userId); } catch (e) {}
    try { sessionStorage.setItem('fredi_user_id', userId); } catch (e) {}

    return userId;
};

console.log('✅ [Auth] window.getUserId инициализирован');

// Кроссбраузерное копирование в буфер обмена
function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
    }
    const el = document.createElement('textarea');
    el.value = text;
    el.style.cssText = 'position:fixed;opacity:0;left:-9999px';
    document.body.appendChild(el);
    el.select();
    try {
        document.execCommand('copy');
        return Promise.resolve();
    } catch (e) {
        return Promise.reject(e);
    } finally {
        document.body.removeChild(el);
    }
}

// ============================================
// РЕЖИМЫ
// ============================================

const MODES = {
    basic: {
        id: 'basic',
        name: 'БАЗОВЫЙ',
        emoji: '💬',
        color: '#6E6E73',
        greeting: 'С чего начнём: тревога, отношения, работа — или просто расскажете, что давит?',
        // Короткая строка для шапки-полосы: длинное приветствие писалось
        // для экрана во всю ширину и в полосе резалось на «Я Фред…».
        heroLine: 'Я Фреди — ваш собеседник',
        voicePrompt: 'О чём поговорим?'
    },
    coach: {
        id: 'coach',
        name: 'КОУЧ',
        emoji: '🔮',
        color: '#3b82ff',
        greeting: 'Я твой коуч. Давай найдём ответы внутри тебя.',
        heroLine: 'Я Фреди — ваш коуч',
        voicePrompt: 'Задайте вопрос — помогу найти решение',
        premium: true
    },
    psychologist: {
        id: 'psychologist',
        name: 'ПСИХОЛОГ',
        emoji: '🧠',
        color: '#ff6b3b',
        greeting: 'Я здесь, чтобы помочь разобраться в глубинных паттернах.',
        heroLine: 'Я Фреди — ваш психолог',
        voicePrompt: 'Расскажите, что вас беспокоит',
        premium: true
    },
    trainer: {
        id: 'trainer',
        name: 'ТРЕНЕР',
        emoji: '⚡',
        color: '#ff3b3b',
        greeting: 'Давай достигать целей вместе!',
        heroLine: 'Я Фреди — ваш тренер',
        voicePrompt: 'Сформулируйте задачу — дам чёткий план',
        premium: true
    }
};

const MODULES = {
    basic: [
        { id: 'emotions', name: 'Эмоции',  icon: '💭', desc: 'Дневник чувств' },
        { id: 'goals',    name: 'Цели',    icon: '🎯', desc: 'Простой план' },
        { id: 'habits',   name: 'Привычки', icon: '🔄', desc: 'Маленькие шаги' },
        { id: 'analysis', name: 'Анализ',  icon: '🧠', desc: 'Что со мной?' }
    ],
    coach: [
        { id: 'goals',      name: 'Цели',      icon: '🎯', desc: 'Постановка и достижение' },
        { id: 'habits',     name: 'Привычки',  icon: '🔄', desc: 'Формирование привычек' },
        { id: 'motivation', name: 'Мотивация', icon: '🔥', desc: 'Энергия для движения' },
        { id: 'strategy',   name: 'Стратегия', icon: '📊', desc: 'Стратегический план' }
    ],
    psychologist: [
        { id: 'analysis',  name: 'Анализ',     icon: '🧠', desc: 'Глубинные паттерны' },
        { id: 'emotions',  name: 'Эмоции',     icon: '💭', desc: 'Работа с чувствами' },
        { id: 'trauma',    name: 'Исцеление',  icon: '🕊️', desc: 'Проработка опыта' },
        { id: 'relations', name: 'Отношения',  icon: '💕', desc: 'Коммуникация' }
    ],
    trainer: [
        { id: 'skill_diagnosis', name: 'Диагностика навыков', icon: '🧠', desc: 'Анализ текущего уровня' },
        { id: 'skill_choice',    name: 'Выбор навыка',        icon: '🎯', desc: 'Выбор + 21-дневный план' },
        { id: 'daily_training',  name: 'Тренировка дня',      icon: '⚡', desc: 'Ежедневное задание' },
        { id: 'progress',        name: 'Прогресс',            icon: '📊', desc: 'Статистика + дневник' }
    ]
};

// ============================================
// СОСТОЯНИЕ
// ============================================

let currentMode = 'basic';
let navigationHistory = [];
let voiceManager = null;

// ============================================
// ПРЕМИУМ-СТАТУС (гейтинг ролей в диалоге)
// ============================================

let IS_PREMIUM = null; // null = unknown, true/false = известно

async function loadPremiumStatus() {
    const uid = CONFIG.USER_ID;
    if (!uid) { IS_PREMIUM = false; window.IS_PREMIUM = false; return false; }
    try {
        const r = await fetch(`${CONFIG.API_BASE_URL}/api/meter/status/${uid}`);
        if (!r.ok) throw new Error('meter status http ' + r.status);
        const d = await r.json();
        IS_PREMIUM = !!d.is_premium;
    } catch (e) {
        try {
            const r2 = await fetch(`${CONFIG.API_BASE_URL}/api/subscription/status/${uid}`);
            if (r2.ok) {
                const d2 = await r2.json();
                IS_PREMIUM = !!d2.has_subscription;
            } else {
                IS_PREMIUM = false;
            }
        } catch { IS_PREMIUM = false; }
    }
    window.IS_PREMIUM = IS_PREMIUM;
    return IS_PREMIUM;
}

// Возвращает режим, которым реально должен идти диалог с Фреди.
// Пока идёт бесплатная проба, роли работают полностью: человек должен
// познакомиться с тем Фреди, которого ему продают, а не с его тенью.
// Решает всё равно бэкенд (_enforce_premium_mode) — здесь только то,
// что отправляем; после исчерпания пробы он сам понизит до 'basic'.
function getDialogMode() {
    if (IS_PREMIUM === true) return currentMode || 'basic';
    var trialLeft = null;
    try { trialLeft = window.FrediMeter && window.FrediMeter.lastCheck
        ? window.FrediMeter.lastCheck.remaining_trial_minutes : null; } catch (e) {}
    if (trialLeft === null || trialLeft > 0) return currentMode || 'basic';
    return 'basic';
}

window.getDialogMode = getDialogMode;
window.loadPremiumStatus = loadPremiumStatus;

// ============================================
// АРХЕТИПЫ — синхронно с test.js getArchetypeTitle.
// Используется на дашборде и в /профиле, чтобы показывать читаемый
// архетип вместо кодового артикула «СБ-2_ТФ-1_УБ-3_ЧВ-6».
// ============================================

const ARCHETYPE_BY_TYPE_VECTOR = {
    'СОЦИАЛЬНО-ОРИЕНТИРОВАННЫЙ': {
        'СБ': '🕊️ Чуткий миротворец',
        'ТФ': '🤝 Социальный коннектор',
        'УБ': '👁️ Эмпатичный наблюдатель',
        'ЧВ': '✨ Душа компании'
    },
    'СТАТУСНО-ОРИЕНТИРОВАННЫЙ': {
        'СБ': '🛡️ Защитник позиций',
        'ТФ': '🏆 Достигатор',
        'УБ': '♟️ Стратег репутации',
        'ЧВ': '👑 Лидер сообщества'
    },
    'СМЫСЛО-ОРИЕНТИРОВАННЫЙ': {
        'СБ': '🗿 Несгибаемый созерцатель',
        'ТФ': '🎯 Идейный предприниматель',
        'УБ': '🔭 Мыслитель-исследователь',
        'ЧВ': '🧭 Архетипический проводник'
    },
    'ПРАКТИКО-ОРИЕНТИРОВАННЫЙ': {
        'СБ': '⚔️ Спокойный воин',
        'ТФ': '🏗️ Системный строитель',
        'УБ': '📊 Аналитик фактов',
        'ЧВ': '🧰 Прагматичный наставник'
    }
};

function _computeArchetype(perceptionType, profileCode) {
    if (!perceptionType || !profileCode) return null;
    const m = String(profileCode).match(/СБ-(\d+)_ТФ-(\d+)_УБ-(\d+)_ЧВ-(\d+)/);
    if (!m) return null;
    const levels = { 'СБ': +m[1], 'ТФ': +m[2], 'УБ': +m[3], 'ЧВ': +m[4] };
    const dominant = Object.entries(levels).sort((a, b) => b[1] - a[1])[0][0];
    return ARCHETYPE_BY_TYPE_VECTOR[perceptionType]?.[dominant] || null;
}

// ============================================
// API
// ============================================

const _inflightRequests = new Map();

async function apiCall(endpoint, options = {}) {
    const method = options.method || 'GET';
    const url = endpoint.startsWith('http') ? endpoint : `${CONFIG.API_BASE_URL}${endpoint}`;
    const key = method + ':' + url;

    // Дедупликация GET-запросов
    if (method === 'GET' && _inflightRequests.has(key)) {
        return _inflightRequests.get(key);
    }

    // AI-эндпоинты генерируют ответ до 30-45 сек (DeepSeek/GPT), расширяем таймаут.
    //
    // `chat` в этом списке появился не сразу, и его отсутствие стоило дорого:
    // главный диалог получал общие 15 000 мс при средней латентности модели
    // 17 654 мс. То есть чаще, чем через раз, ответ обрывался клиентом на
    // полпути и человек видел «Сервер не отвечает» — при живом сервере,
    // который в этот момент дописывал ответ. В аналитике это лежало как
    // ai_response_error с latency_ms=15008.
    const isAIEndpoint = /\/api\/(chat|ai\/|ai_|hypno|dreams|emotions|tales|relationships|interests|doubles|weekend|brand|hormones|goals|habits|motivation|strategy|healing|confinement|skill|practices|challenges|psychologist|morning|freshthought|meditation|analysis)/i.test(endpoint);
    const defaultTimeout = isAIEndpoint ? 60000 : 15000;
    const timeoutMs = options.timeout || defaultTimeout;

    const promise = (async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(url, {
                ...options,
                signal: controller.signal,
                headers: { 'Content-Type': 'application/json', ...options.headers }
            });
            clearTimeout(timeout);
            const data = await response.json();
            if (!response.ok) {
                // 402 от метра — не сбой, а ответ: стену уже показал
                // fetch-патч (meter.js), а throw отсюда добавлял поверх
                // неё generic «ошибку сервера». Возвращаем тело, как и
                // ждёт _patchApiCall: вызвавший экран видит success:false.
                if (response.status === 402 && data && data.error === 'METER_BLOCKED') return data;
                throw new Error(data.error || `HTTP ${response.status}`);
            }
            return data;
        } catch (error) {
            clearTimeout(timeout);
            if (error.name === 'AbortError') {
                console.error(`API timeout (${timeoutMs}ms): ${endpoint}`);
                throw new Error('Сервер не отвечает. Попробуйте позже.');
            }
            console.error(`API Error: ${endpoint}`, error);
            throw error;
        }
    })().finally(() => {
        _inflightRequests.delete(key);
    });

    if (method === 'GET') {
        _inflightRequests.set(key, promise);
    }

    return promise;
}

async function isTestCompleted() {
    try {
        const data = await apiCall(`/api/user-status?user_id=${CONFIG.USER_ID}`);
        return data.has_profile === true;
    } catch {
        return false;
    }
}

async function getUserStatus() {
    try {
        return await apiCall(`/api/user-status?user_id=${CONFIG.USER_ID}`);
    } catch {
        return { has_profile: false, test_completed: false, profile_code: null, interpretation_ready: false };
    }
}

async function getPsychologistThought() {
    try {
        const data = await apiCall(`/api/psychologist-thought/${CONFIG.USER_ID}`);
        return data.thought;
    } catch { return null; }
}

async function generateNewThought() {
    try {
        const data = await apiCall('/api/psychologist-thoughts/generate', {
            method: 'POST',
            body: JSON.stringify({ user_id: CONFIG.USER_ID })
        });
        return data.thought;
    } catch { return null; }
}

// ===== ИДЕИ НА ВЫХОДНЫЕ с кэшем =====
function _cacheIdeas(userId, data) {
    try {
        localStorage.setItem('weekend_ideas_' + userId, JSON.stringify({
            data, generatedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 24*60*60*1000).toISOString()
        }));
    } catch {}
}
function _loadCachedIdeas(userId) {
    try {
        const raw = localStorage.getItem('weekend_ideas_' + userId);
        if (!raw) return null;
        const cache = JSON.parse(raw);
        if (new Date(cache.expiresAt) > new Date()) return cache.data;
    } catch {}
    return null;
}
async function getWeekendIdeas() {
    try {
        const data = await apiCall(`/api/ideas?user_id=${CONFIG.USER_ID}`);
        return data.ideas || [];
    } catch { return []; }
}

async function getUserProfile() {
    try {
        const data = await apiCall(`/api/get-profile/${CONFIG.USER_ID}`);
        return data.profile?.ai_generated_profile || 'Психологический портрет формируется.';
    } catch { return 'Профиль временно недоступен.'; }
}

async function getUserGoals() {
    try {
        const data = await apiCall(`/api/goals/with-confinement?user_id=${CONFIG.USER_ID}&mode=${currentMode}`);
        return data.goals || [];
    } catch { return []; }
}

async function getSmartQuestions() {
    try {
        const data = await apiCall(`/api/smart-questions?user_id=${CONFIG.USER_ID}`);
        return data.questions || [];
    } catch { return []; }
}

async function getChallenges() {
    try {
        const data = await apiCall(`/api/challenges?user_id=${CONFIG.USER_ID}`);
        return data.challenges || [];
    } catch { return []; }
}

async function getConfinementModel() {
    try { return await apiCall(`/api/confinement/model/${CONFIG.USER_ID}`); }
    catch { return null; }
}

async function getConfinementLoops() {
    try { return await apiCall(`/api/confinement/model/${CONFIG.USER_ID}/loops`); }
    catch { return null; }
}

async function getIntervention(elementId) {
    try { return await apiCall(`/api/intervention/${elementId}?user_id=${CONFIG.USER_ID}`); }
    catch { return null; }
}

async function rebuildConfinementModel() {
    try { return await apiCall(`/api/confinement/model/${CONFIG.USER_ID}/rebuild`, { method: 'POST' }); }
    catch { return null; }
}

async function getMorningPractice() {
    try { return (await apiCall('/api/practice/morning')).practice; }
    catch { return 'Утренняя практика: начните день с намерения. Сделайте 3 глубоких вдоха.'; }
}

async function getEveningPractice() {
    try { return (await apiCall('/api/practice/evening')).practice; }
    catch { return 'Вечерняя практика: вспомните три хороших события сегодня.'; }
}

async function getRandomExercise() {
    try { return (await apiCall('/api/practice/random-exercise')).exercise; }
    catch { return 'Сделайте паузу. Обратите внимание на своё дыхание. Повторите 5 раз.'; }
}

async function getRandomQuote() {
    try { return (await apiCall('/api/practice/random-quote')).quote; }
    catch { return '«Не в силе, а в правде.» — Андрей Мейстер'; }
}

async function processHypno(text, mode = getDialogMode()) {
    try {
        return (await apiCall('/api/hypno/process', {
            method: 'POST',
            body: JSON.stringify({ user_id: CONFIG.USER_ID, text, mode })
        })).response;
    } catch { return 'Сделайте глубокий вдох... Вы в безопасности... Дышите...'; }
}

async function getHypnoSupport(text = '') {
    try { return (await apiCall('/api/hypno/support', { method: 'POST', body: JSON.stringify({ text }) })).response; }
    catch { return 'Я здесь. Ты справляешься. Дыши спокойно.'; }
}

async function getTales() {
    try { return await apiCall('/api/tale'); }
    catch { return { success: false, available_tales: [] }; }
}

async function getTaleById(taleId) {
    try { return (await apiCall(`/api/tale/${taleId}`)).tale; }
    catch { return null; }
}


async function getConfinementStatistics() {
    try { return (await apiCall(`/api/confinement/statistics/${CONFIG.USER_ID}`)).statistics; }
    catch { return { total_elements: 0, active_elements: 0, total_loops: 0, is_system_closed: false, closure_score: 0 }; }
}

// ============================================
// UI ФУНКЦИИ
// ============================================

function showToast(message, type = 'info') {
    const toast = document.getElementById('toastMessage');
    const textEl = document.getElementById('toastText');
    if (!toast || !textEl) return;
    textEl.textContent = message;
    toast.className = `floating-message ${type}`;
    toast.style.display = 'block';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.display = 'none'; }, 3000);
    const closeBtn = document.getElementById('toastClose');
    if (closeBtn) closeBtn.onclick = () => toast.style.display = 'none';
}

// Если на главном экране (renderDashboard) есть #dashChatStream — сообщения
// идут в него (фиксированная высота со своим скроллом, не растягивает страницу).
// Иначе fallback на старое поведение: создаём .chat-messages в screenContainer.
function _getMessagesContainer() {
    const stream = document.getElementById('dashChatStream');
    if (stream) {
        let inner = stream.querySelector('.chat-messages');
        if (!inner) {
            inner = document.createElement('div');
            inner.className = 'chat-messages';
            stream.appendChild(inner);
        }
        // Показать поток теперь, когда в него что-то ляжет.
        stream.classList.add('has-messages');
        return inner;
    }
    const container = document.getElementById('screenContainer');
    if (!container) return null;
    if (container.querySelector('.loading-screen')) container.innerHTML = '';
    let messagesContainer = container.querySelector('.chat-messages');
    if (!messagesContainer) {
        messagesContainer = document.createElement('div');
        messagesContainer.className = 'chat-messages';
        container.appendChild(messagesContainer);
    }
    return messagesContainer;
}

function _scrollMessagesToBottom(messagesContainer) {
    if (!messagesContainer) return;
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    const stream = messagesContainer.closest('.dashboard-chat-stream');
    if (stream) stream.scrollTop = stream.scrollHeight;
}

function addMessage(text, sender = 'bot', audioUrl = null) {
    const messagesContainer = _getMessagesContainer();
    if (!messagesContainer) return;
    // Если пришёл реальный ответ — убираем «думаю» бабл.
    _hideThinkingBubble();

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    const textSpan = document.createElement('div');
    textSpan.textContent = text;
    messageDiv.appendChild(textSpan);
    if (audioUrl) {
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.src = audioUrl;
        messageDiv.appendChild(audio);
    }
    messagesContainer.appendChild(messageDiv);
    _scrollMessagesToBottom(messagesContainer);
    // Возвращаем пузырь: композеру он нужен, чтобы убрать реплику с экрана,
    // если проверка лимита ответила отказом уже после её показа.
    return messageDiv;
}

// «Фреди печатает…» индикатор, пока ждём ответ AI.
// Показывается мгновенно при онThinking(true), убирается при addMessage() или onThinking(false).
let _thinkingBubble = null;
let _thinkingLabel = null;

function _showThinkingBubble(labelText) {
    const messagesContainer = _getMessagesContainer();
    if (!messagesContainer) return;
    if (!_thinkingBubble) {
        _thinkingBubble = document.createElement('div');
        _thinkingBubble.className = 'message bot thinking';
        _thinkingBubble.innerHTML =
            '<div class="thinking-wrap">' +
                '<span class="thinking-label">Фреди печатает</span>' +
                '<span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>' +
            '</div>';
        _thinkingLabel = _thinkingBubble.querySelector('.thinking-label');
        messagesContainer.appendChild(_thinkingBubble);
        _scrollMessagesToBottom(messagesContainer);
    }
    if (labelText && _thinkingLabel) _thinkingLabel.textContent = labelText;
}

function _hideThinkingBubble() {
    if (_thinkingBubble) {
        try { _thinkingBubble.remove(); } catch (e) {}
        _thinkingBubble = null;
        _thinkingLabel  = null;
    }
}

// Растущий пузырь для потокового ответа: текст дописывается по мере
// генерации, а не появляется целиком через 17 секунд.
function _beginBotStream() {
    const messagesContainer = _getMessagesContainer();
    if (!messagesContainer) return null;
    _hideThinkingBubble();

    const messageDiv = document.createElement('div');
    messageDiv.className = 'message bot streaming';
    const textSpan = document.createElement('div');
    messageDiv.appendChild(textSpan);
    messagesContainer.appendChild(messageDiv);
    _scrollMessagesToBottom(messagesContainer);

    let acc = '';
    // Служебная метка приглашения [[INVITE:кто]] (invite.js) приходит в
    // конце ответа; на экран её хвост не выводим даже на полпути.
    const _shown = (s) => s.replace(/\s*\[\[[^\]]{0,48}(\]\]?)?[.,;:!\s]*$/, '');
    return {
        push(chunk) {
            acc += chunk;
            textSpan.textContent = _shown(acc);
            _scrollMessagesToBottom(messagesContainer);
        },
        set(full) {
            acc = full || acc;
            textSpan.textContent = _shown(acc);
            _scrollMessagesToBottom(messagesContainer);
        },
        text() { return acc; },
        el() { return messageDiv; },
        done() { messageDiv.classList.remove('streaming'); },
        remove() { try { messageDiv.remove(); } catch (e) {} }
    };
}

// Потоковый чат: /api/chat/stream отдаёт построчный JSON, каждая строка —
// либо кусок ответа, либо служебное событие. Возвращает текст ответа или
// null, если поток не поехал (тогда вызывающий код падает на обычный
// /api/chat — человек всё равно получит ответ).
//
// Трекинг здесь ручной: tracker.js перехватывает fetch и сам эмитит
// message_sent, но ai_response_received он снять не может — тело потоковое,
// и response.clone().json() на нём не разбирается.
async function _chatStreamRequest(text, getBubble) {
    const started = Date.now();
    let firstDeltaMs = null;
    let bubble = null;

    const res = await fetch(`${CONFIG.API_BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_id: CONFIG.USER_ID,
            message: text,
            mode: currentMode || 'basic'
        })
    });
    if (!res.ok || !res.body) return null;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let full = '';
    let failed = null;

    const handleLine = (line) => {
        line = line.trim();
        if (!line) return;
        let ev;
        try { ev = JSON.parse(line); } catch (e) { return; }
        if (ev.type === 'delta' && ev.text) {
            // Пузырь создаём на первой дельте, а не заранее: пустая рамка
            // на месте будущего ответа выглядит как поломка.
            if (firstDeltaMs === null) {
                firstDeltaMs = Date.now() - started;
                bubble = getBubble && getBubble();
            }
            full += ev.text;
            if (bubble) bubble.push(ev.text);
        } else if (ev.type === 'done') {
            if (typeof ev.full_text === 'string' && ev.full_text) {
                full = ev.full_text;
                if (bubble) bubble.set(full);
            }
            // Сервер говорит, что ответ пришёл из-под замка коуча/тренера
            // (premium_lock). До 18.09.2026 это поле никто не читал: замок
            // приходил обычным пузырём без единой кнопки, и человек
            // писал «ничего не поняла... что мне делать» — трижды подряд.
            _lastStreamDone = { premium_lock: !!ev.premium_lock, mode_used: ev.mode_used || '' };
        } else if (ev.type === 'error') {
            failed = ev.message || 'stream error';
        }
    };

    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
            handleLine(buf.slice(0, nl));
            buf = buf.slice(nl + 1);
        }
    }
    if (buf) handleLine(buf);

    const track = (name, data) => {
        try { window.FrediTracker && window.FrediTracker.track(name, data); } catch (e) {}
    };
    if (failed || !full.trim()) {
        if (bubble) bubble.remove();
        track('ai_response_error', {
            endpoint: '/api/chat/stream',
            kind: 'stream_empty',
            error: (failed || 'empty').slice(0, 100),
            latency_ms: Date.now() - started,
            via: 'stream'
        });
        return null;
    }
    track('ai_response_received', {
        endpoint: '/api/chat/stream',
        text_length: full.length,
        response_len: full.trim().split(/\s+/).filter(Boolean).length,
        msg_index: _dashMsgCount,
        latency_ms: Date.now() - started,
        // ради этого всё и затевалось: сколько человек ждёт ПЕРВЫХ слов,
        // а не полного ответа
        first_delta_ms: firstDeltaMs,
        success: true,
        via: 'stream'
    });
    if (bubble) bubble.done();
    return full;
}

// Служебные поля последнего события done из /api/chat/stream (premium_lock,
// mode_used). Заполняет _chatStreamRequest, читает отправка из композера.
let _lastStreamDone = null;

// Глобальный флаг против двойных нажатий
let _isLoading = false;
// Сообщений за сессию через композер (в том числе автовопрос из ссылки).
// Живёт вне setupDashComposer: дашборд перерисовывается, а счёт нет.
let _dashMsgCount = 0;

// Сколько сообщений было к концу сессии: видно, на каком обрывается
// разговор (1-м, 2-м, 3-м), а не только среднее по всем.
(function () {
    var _sent = false;
    function _report() {
        if (_sent) return;
        _sent = true;
        try { track('session_messages', { msg: _dashMsgCount }); } catch (e) {}
    }
    window.addEventListener('pagehide', _report);
    window.addEventListener('beforeunload', _report);
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') _report();
    });
})();

// Карточки поверх разговора — не больше одной на три своих реплики
// (02.10.2026, слово владельца). До этого на третьей реплике шло
// «Напомнить завтра», на четвёртой в ту же секунду — карточка аккаунта и
// приглашение на голос. В выгрузке 25.09–02.10 четвёртая реплика — самый
// большой обрыв: на ней кончились 111 разговоров из 455; карточку
// аккаунта закрыли 170 раз из 251. Учёт по событиям трекера, поэтому
// сюда попадают и карточки, которые рисуют meter.js и weekplan.js.
// Стена лимита сюда не входит: она не карточка, а конец бесплатного.
const _CARD_EVENTS = {
    return_prompt_shown: 1, voice_invite_shown: 1, meter_account_door_shown: 1,
    meter_peak_offer_shown: 1, week_plan_offer_shown: 1, course_card_shown: 1,
};
let _lastCardMsg = -99;
let _doorDone = false;
let _idleReturnTimer = null;
window.addEventListener('fredi:track', function (e) {
    try { if (_CARD_EVENTS[e.detail.event]) _lastCardMsg = _dashMsgCount; } catch (err) {}
});
function _cardFree() { return _dashMsgCount - _lastCardMsg >= 3; }
// Проверка в момент показа, а не в момент решения: две карточки одного
// ответа (итог разговора: предложение и «Семь дней») идут с разницей в
// секунду, и вторая должна увидеть первую.
function _cardLater(fn, ms) { setTimeout(function () { if (_cardFree()) fn(); }, ms); }

// Сообщение о сделанном шаге. Прошедшее время первого лица плюс глагол
// действия или результата; отрицание рядом («не получилось», «не смогла»)
// снимает совпадение — там не момент пользы, а момент поддержки.
function _isProgressReport(text) {
    var t = String(text || '').toLowerCase();
    if (t.length < 8 || t.length > 400) return false;
    if (/\b(не|ничего не|так и не)\s+(получил|смог|вышл|сделал|попробовал|сработал|помогл)/.test(t)) return false;
    return /\b(попробовал[аи]?|получилось|сработало|помогло|стало легче|полегчало|сделал[аи]?\b|написал[аи]?\s+(ему|ей|им|письмо)|сказал[аи]?\s+(ему|ей|им|вслух)|доклеил|дописал[аи]?|записал[аи]?|выписал[аи]?|позвонил[аи]?|поговорил[аи]?|справил[ас]я|выдержал[аи]?|отказал[аи]?)\b/.test(t);
}

// ---------- Приглашение на голос (28.09.2026, решение владельца) ----------
// Выгрузка 21–28.09: 24 человека, хоть раз заговорившие голосом, дали
// медиану 7 реплик и 29% разговоров до десяти и дальше; 237 писавших —
// 4 реплики и 15%. Из четырёх оплат две у первых. Медиана разговора —
// 4 реплики, поэтому приглашение стоит ровно там, где уходит половина.
// Строкой в чате, а не модалкой: на четвёртой реплике модалку уже
// показывает карточка бесплатной версии. Голос предлагаем дать услышать,
// а не хвалим его словами, и оставляем выход тем, кому говорить вслух
// сейчас негде: все оплатившие пришли из «Анонимного чата».
// A/B: половина устройств приглашения не видит — сравниваем глубину.
const VOICE_INVITE_KEY = 'fredi_voice_invite_at';
const VOICE_INVITE_AB = 'fredi_voice_invite_ab';
const _CRISIS_RE = /(не хочу жить|жить не хочу|покончить с собой|покончу с собой|суицид|самоубий|убить себя|убью себя|порезать себя|режу себя|вскрыть вены|умереть хочу|хочу умереть)/i;
const _CRISIS_REPLY_RE = /(\b112\b|8[\s\-‑]?800|телефон доверия)/i;

function _voiceInviteArm() {
    try {
        let v = localStorage.getItem(VOICE_INVITE_AB);
        if (v === 'invite' || v === 'control') return v;
        v = Math.random() < 0.5 ? 'invite' : 'control';
        localStorage.setItem(VOICE_INVITE_AB, v);
        return v;
    } catch (e) {
        return null;   // корзину не запомнить — в замер не берём
    }
}

async function _maybeVoiceInvite(answer, text) {
    try {
        if (localStorage.getItem(VOICE_INVITE_KEY)) return;
        if (localStorage.getItem('fredi_voice_used')) return;
    } catch (e) { return; }
    // Реплика «ок» — не момент; подождём следующей.
    if (String(text || '').trim().length < 8 && _dashMsgCount < 9) return;
    if (!_cardFree()) return;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;
    if (!voiceManager || !document.getElementById('mainVoiceBtn')) return;
    // Разговор о жизни и смерти — не место предлагать сменить формат.
    const stream = document.getElementById('dashChatStream');
    const seen = stream ? (stream.textContent || '') : '';
    if (_CRISIS_RE.test(text) || _CRISIS_RE.test(seen) || _CRISIS_REPLY_RE.test(seen)
        || _CRISIS_REPLY_RE.test(answer)) return;
    // Голосовые минуты знакомства кончились — звать некуда.
    try {
        const st = window.FrediMeter && window.FrediMeter.checkCanSend
            ? await window.FrediMeter.checkCanSend() : null;
        if (st && st.voice_allowed === false) return;
        if (st && !st.is_premium && typeof st.remaining_trial_minutes === 'number'
            && st.remaining_trial_minutes < 2) return;
    } catch (e) {}
    const arm = _voiceInviteArm();
    if (!arm) return;
    try { localStorage.setItem(VOICE_INVITE_KEY, String(Date.now())); } catch (e) {}
    const track = (ev, d) => {
        try { window.FrediTracker && window.FrediTracker.track(ev, Object.assign({ arm }, d || {})); } catch (e) {}
    };
    track('voice_invite_arm', { msg: _dashMsgCount });
    if (arm !== 'invite') return;

    const inner = stream && stream.querySelector('.chat-messages');
    if (!inner || document.getElementById('voiceInvite')) return;
    _injectVoiceInviteStyles();
    const canListen = !(window.FrediSound && window.FrediSound.isOff());
    const el = document.createElement('div');
    el.id = 'voiceInvite';
    el.className = 'message bot voice-invite';
    el.innerHTML =
        '<div class="voice-invite-text">Если удобно — можно не печатать. Нажмите и держите ' +
        'микрофон и просто расскажите, я отвечу голосом. Длинную историю так рассказывать ' +
        'легче. А если рядом люди — пишите, как пишете.</div>' +
        '<div class="voice-invite-btns">' +
            (canListen ? '<button type="button" class="voice-invite-btn" data-act="listen">▶ Послушать мой ответ</button>' : '') +
            '<button type="button" class="voice-invite-btn" data-act="mic">🎤 Сказать голосом</button>' +
            '<button type="button" class="voice-invite-btn voice-invite-no" data-act="no">Буду писать</button>' +
        '</div>';
    setTimeout(() => {
        inner.appendChild(el);
        try { stream.scrollTop = stream.scrollHeight; } catch (e) {}
        track('voice_invite_shown', {});
    }, 800);
    el.querySelectorAll('.voice-invite-btn').forEach(b => b.addEventListener('click', async () => {
        const act = b.getAttribute('data-act');
        track('voice_invite_' + act, {});
        if (act === 'no') { try { el.remove(); } catch (e) {} return; }
        if (act === 'listen') {
            b.disabled = true;
            b.textContent = '… включаю';
            try { await voiceManager.textToSpeech(answer, currentMode); } catch (e) {}
            b.remove();
            return;
        }
        // 'mic': человек сам нажмёт и будет держать — показываем, где.
        const mic = document.getElementById('mainVoiceBtn');
        if (!mic) return;
        try { mic.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        mic.classList.add('voice-invite-pulse');
        setTimeout(() => mic.classList.remove('voice-invite-pulse'), 6000);
        const t = el.querySelector('.voice-invite-text');
        if (t) t.textContent = 'Нажмите на микрофон и держите, пока говорите. Отпустите — и я отвечу.';
        const btns = el.querySelector('.voice-invite-btns');
        if (btns) btns.remove();
    }));
}

function _injectVoiceInviteStyles() {
    if (document.getElementById('voice-invite-styles')) return;
    const s = document.createElement('style');
    s.id = 'voice-invite-styles';
    s.textContent = [
        '.voice-invite{max-width:92%}',
        '.voice-invite-text{font-size:14px;line-height:1.4}',
        '.voice-invite-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
        '.voice-invite-btn{padding:8px 14px;border-radius:999px;border:1px solid rgba(127,127,127,.35);',
        'background:rgba(127,127,127,.12);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
        '.voice-invite-btn:hover{background:rgba(127,127,127,.22)}',
        '.voice-invite-btn:disabled{opacity:.6;cursor:default}',
        '.voice-invite-btn.voice-invite-no{font-weight:400;opacity:.7}',
        '@keyframes voiceInvitePulse{0%{box-shadow:0 0 0 0 rgba(59,130,255,.55)}',
        '70%{box-shadow:0 0 0 16px rgba(59,130,255,0)}100%{box-shadow:0 0 0 0 rgba(59,130,255,0)}}',
        '.voice-invite-pulse{animation:voiceInvitePulse 1.5s ease-out 4}'
    ].join('');
    document.head.appendChild(s);
}

// ---------- Карточка курса под ответом (28.09.2026) ----------
// Фреди называет курсы Лектория («курс „Личные границы“ в Лектории»),
// но без ссылки — «найди по названию». Не шёл никто: из 200 человек в
// день, открывающих Фреди, до Лектория доходят единицы. Теперь, если в
// ответе стоит название курса из каталога (blog/lektorij/cards.json,
// собирает tools/gen_lektorij_courses.py), под ответом встаёт карточка
// с первой лекцией. Один раз за разговор: вторая карточка — уже витрина.
const COURSE_CARD_SESSION = 'fredi_course_card_shown';
let _courseCards = null;

function _normCourse(s) {
    return String(s || '').toLowerCase().replace(/ё/g, 'е')
        .replace(/[^а-яa-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

async function _loadCourseCards() {
    if (_courseCards) return _courseCards;
    try {
        const r = await fetch('/blog/lektorij/cards.json', { cache: 'no-cache' });
        const list = await r.json();
        const map = {};
        (list || []).forEach(c => { if (c && c.name) map[_normCourse(c.name)] = c; });
        _courseCards = map;
    } catch (e) {
        _courseCards = {};
    }
    return _courseCards;
}

async function _maybeCourseCard(answer) {
    try {
        const text = String(answer || '');
        if (!/курс|лектори/i.test(text)) return;
        try { if (sessionStorage.getItem(COURSE_CARD_SESSION)) return; } catch (e) {}
        const cards = await _loadCourseCards();
        let card = null;
        // Внутренние кавычки не входят в имя: из «курс „Личные границы“ в
        // Лектории» поиск перезапускается с „ и берёт само название.
        const re = /[«„"]([^«»„“"]{3,80})[»“"]/g;
        let m;
        while ((m = re.exec(text))) {
            const c = cards[_normCourse(m[1])];
            if (c) { card = c; break; }
        }
        if (!card) return;
        const stream = document.getElementById('dashChatStream');
        const inner = stream && stream.querySelector('.chat-messages');
        if (!inner) return;
        try { sessionStorage.setItem(COURSE_CARD_SESSION, card.url); } catch (e) {}
        _injectCourseCardStyles();
        const utm = 'utm_source=fredi&utm_medium=chat&utm_campaign=course_card';
        const slug = card.url.replace(/^\/blog\/lektorij\/|\/$/g, '');
        const track = (ev, d) => {
            try { window.FrediTracker && window.FrediTracker.track(ev, Object.assign({ course: slug }, d || {})); } catch (e) {}
        };
        const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
        const el = document.createElement('div');
        el.className = 'message bot course-card';
        el.innerHTML =
            '<div class="course-card-kicker">Лекторий · бесплатно, без регистрации</div>' +
            '<div class="course-card-title">' + esc(card.name) + '</div>' +
            '<div class="course-card-meta">' + card.n + ' ' + _lectureWord(card.n) + '</div>' +
            '<div class="course-card-btns">' +
                '<a class="course-card-btn course-card-main" target="_blank" rel="noopener" data-act="first" href="' +
                    esc(card.first + '?' + utm) + '">▶ Первая лекция</a>' +
                '<a class="course-card-btn" target="_blank" rel="noopener" data-act="course" href="' +
                    esc(card.url + '?' + utm) + '">Все лекции</a>' +
            '</div>';
        inner.appendChild(el);
        try { stream.scrollTop = stream.scrollHeight; } catch (e) {}
        track('course_card_shown', {});
        el.querySelectorAll('.course-card-btn').forEach(a => a.addEventListener('click', () => {
            track('course_card_click', { act: a.getAttribute('data-act') });
        }));
    } catch (e) {}
}

function _lectureWord(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'лекция';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'лекции';
    return 'лекций';
}

function _injectCourseCardStyles() {
    if (document.getElementById('course-card-styles')) return;
    const s = document.createElement('style');
    s.id = 'course-card-styles';
    s.textContent = [
        '.course-card{max-width:92%;border-left:3px solid #3b82ff}',
        '.course-card-kicker{font-size:12px;opacity:.7}',
        '.course-card-title{font-size:15px;font-weight:700;margin-top:2px}',
        '.course-card-meta{font-size:13px;opacity:.8;margin-top:2px}',
        '.course-card-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
        '.course-card-btn{padding:8px 14px;border-radius:999px;border:1px solid rgba(127,127,127,.35);',
        'background:rgba(127,127,127,.12);color:inherit;font-size:13px;font-weight:600;text-decoration:none}',
        '.course-card-btn:hover{background:rgba(127,127,127,.22)}',
        '.course-card-main{background:#3b82ff;border-color:#3b82ff;color:#fff}',
        '.course-card-main:hover{background:#2f6fe0}'
    ].join('');
    document.head.appendChild(s);
}

// Текстовая отправка с главного экрана — альтернатива голосу.
// Голос идёт через voiceManager (/api/voice/process_stream), текст — прямо
// в /api/chat. Ответ падает в тот же #dashChatStream, что и голосовой,
// так что диалог остаётся одной лентой.
// message_sent НЕ трекаем вручную: tracker.js перехватывает fetch и сам
// эмитит его для /api/chat (AI_RE) — иначе было бы задвоение.
function setupDashComposer() {
    const form = document.getElementById('dashComposerForm');
    const input = document.getElementById('dashComposerInput');
    const sendBtn = document.getElementById('dashComposerSend');
    if (!form || !input || form._wired) return;
    form._wired = true;

    let busy = false;

    async function send() {
        const text = (input.value || '').trim();
        if (!text || busy) return;
        // Автовопрос из объявления или результата теста (openers.js) —
        // не сообщение человека: в счёт до карточки бесплатной версии
        // не идёт. Флаг снимаем сразу, чтобы следующая реплика была своей.
        const _autoMsg = !!window.__frediAutoMsgPending;
        window.__frediAutoMsgPending = false;
        // Человек пишет дальше — разговор не кончился, «Напомнить завтра» ждёт.
        if (_idleReturnTimer) { clearTimeout(_idleReturnTimer); _idleReturnTimer = null; }

        // Защёлка и вся видимая реакция — СИНХРОННО, до первого await.
        // Раньше busy и disabled ставились после проверки лимита, а она
        // ходит в сеть: пока запрос летел, кнопка оставалась живой, текст
        // лежал в поле, и каждый следующий тап проходил проверку заново.
        // Человек видел мёртвый экран (пузыри рисовались тоже позже),
        // тыкал ещё — и один вопрос уходил пятью отдельными генерациями.
        // В истории это выглядело как «Я боюсь что разочарую других»
        // пятнадцать раз подряд с пятнадцатью разными ответами.
        busy = true;
        input.value = '';
        if (sendBtn) sendBtn.disabled = true;
        // Формат вопроса задаёт формат ответа (sound.js): набранный вопрос
        // не должен возвращаться голосом из динамика.
        try { window.FrediSound && window.FrediSound.noteAsk('text'); } catch (e) {}
        const userBubble = addMessage(text, 'user');
        _showThinkingBubble('Фреди печатает…');

        const unwind = () => {
            busy = false;
            if (sendBtn) sendBtn.disabled = false;
        };

        // Тот же paywall, что у голоса: без этой проверки текст стал бы
        // дырой в дневном лимите. Упёрлись в лимит — откатываем ввод
        // обратно, чтобы человек не потерял набранное.
        try {
            if (window.FrediMeter?.checkCanSend) {
                const chk = await window.FrediMeter.checkCanSend();
                if (chk && chk.can_send === false) {
                    if (userBubble) userBubble.remove();
                    _hideThinkingBubble();
                    input.value = text;
                    unwind();
                    window.FrediMeter.showFatigueModal?.(chk);
                    return;
                }
            }
        } catch (e) {}

        // Личность должна быть подтверждена сервером до первой реплики:
        // диалог, записанный на временный Date.now()-идентификатор, теряет
        // и историю (её не найдёт следующий заход), и лимит (он считается
        // другому пользователю). Ожидание с потолком — см. auth.js.
        try { if (window.identityReady) await window.identityReady(); } catch (e) {}

        // Сначала пробуем поток: первые слова появляются через секунду-две
        // вместо пустого ожидания на весь ответ. Если поток не поехал
        // (старый бэкенд, прокси схлопнул стрим, пустой ответ) — тихо
        // уходим на обычный /api/chat, человек разницы не заметит.
        let answer = '';
        // Пузырь последнего ответа — invite.js ставит под ним карточку со
        // ссылкой, если Фреди предложил позвать второго человека.
        let _lastBotEl = null;
        try {
            answer = (await _chatStreamRequest(text, function () {
                const b = _beginBotStream();
                try { _lastBotEl = b && b.el ? b.el() : null; } catch (e) {}
                return b;
            })) || '';
        } catch (err) {
            console.warn('stream chat failed, fallback to /api/chat:', err);
            answer = '';
        }

        if (!answer) {
            try {
                const data = await apiCall('/api/chat', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: CONFIG.USER_ID,
                        message: text,
                        mode: currentMode || 'basic'
                    })
                });
                answer = (data && data.response) || '';
                _hideThinkingBubble();
                _lastBotEl = addMessage(answer || 'Не получилось ответить. Попробуйте ещё раз.',
                           answer ? 'bot' : 'system') || null;
            } catch (err) {
                console.error('❌ dash composer send failed:', err);
                _hideThinkingBubble();
                // METER_BLOCKED бросает патч meter.js, когда бесплатные
                // минуты кончились ровно между пред-проверкой и отправкой.
                // Стена в этот момент уже открыта, и дописывать в чат
                // «связь прервалась» — врать про сбой сети там, где надо
                // продавать: человек шёл перезагружать страницу и уходил.
                if (!err || err.message !== 'METER_BLOCKED') {
                    addMessage('Связь прервалась. Попробуйте ещё раз.', 'system');
                }
            }
        } else {
            _hideThinkingBubble();
            // Ответ пришёл из-под замка коуча/тренера: сервер уже ответил
            // по делу (обычным Фреди), а здесь — кнопка, которой раньше не
            // было. Текст замка без кнопки продавал в никуда.
            try {
                if (_lastStreamDone && _lastStreamDone.premium_lock
                    && typeof showPremiumLockPopup === 'function') {
                    const _m = (_lastStreamDone.mode_used || currentMode || '').toLowerCase();
                    const _title = _m === 'trainer' ? 'Тренер' : 'Коуч';
                    setTimeout(function () {
                        showPremiumLockPopup(_title, { source: 'chat_lock_' + (_m || 'coach') });
                    }, 900);
                }
            } catch (e) {}
            _lastStreamDone = null;
        }

        // Приглашение второго человека (invite.js, 04.10.2026): метка
        // [[INVITE:кто]] в конце ответа снимается с экрана, под ответом —
        // карточка со ссылкой. Дальше по коду answer уже без метки.
        try {
            if (answer && window.FrediInvite && typeof window.FrediInvite.handleAnswer === 'function') {
                answer = window.FrediInvite.handleAnswer(answer, _lastBotEl) || answer;
            }
        } catch (e) {}
        // Сценарий по проблеме (04.10.2026, Frederick prompts/scenarios.py):
        // метка [[SCN:ключ]] в конце ответа, где Фреди выбрал сценарий.
        // С экрана снимаем, в аналитику — какой сценарий сработал.
        try {
            // Модель пишет метку неровно: «[[SCN: partner. conflict]].» —
            // пробелы внутри и точка после; всё это снимаем, ключ сжимаем.
            var _scnRx = /\s*\[\[\s*SCN\s*:\s*([a-z_.\s]{2,48}?)\s*\]\][.,;:!]*\s*/i;
            var _scnM = answer && answer.match(_scnRx);
            if (_scnM) {
                answer = answer.replace(_scnRx, ' ').trim();
                if (_lastBotEl) {
                    var _ts = _lastBotEl.querySelector('div') || _lastBotEl;
                    if (_ts && typeof _ts.textContent === 'string' && _scnRx.test(_ts.textContent)) {
                        _ts.textContent = _ts.textContent.replace(_scnRx, ' ').trim();
                    }
                }
                if (window.FrediTracker && window.FrediTracker.track) {
                    window.FrediTracker.track('scenario_picked', { scenario: _scnM[1].replace(/\s+/g, '').toLowerCase() });
                }
            }
        } catch (e) {}

        // Расход НЕ пишем здесь. Его пишет единственный слой — патч fetch
        // в meter.js: /api/chat/stream попадает под его регулярку, и вызов
        // отсюда списывал те же 15 секунд второй раз. Проба в 10 минут
        // расходовалась за 20 сообщений вместо обещанных на посадочной 40.

        // Ритуал завершения (промпт BasicMode): Фреди подвёл итог и позвал
        // продолжить завтра — пиковый момент для предложения подписки.
        try {
            if (answer && /завтра спрошу|продолжим завтра/i.test(answer)
                && window.FrediMeter && typeof window.FrediMeter.showPeakOffer === 'function') {
                _cardLater(function () { window.FrediMeter.showPeakOffer('closing'); }, 1500);
            }
        } catch (e) {}
        // «Семь дней по теме» (25.09.2026): после того же ритуала завершения —
        // строка в чате «собрать план на неделю?». Это и есть причина
        // вернуться завтра; weekplan.js сам не покажет второй раз за неделю
        // и тому, у кого план уже идёт. Если ритуал не распознан по тексту —
        // после шестого своего сообщения.
        try {
            if (answer && !_autoMsg && window.FrediWeekPlan
                && (/завтра спрошу|продолжим завтра/i.test(answer) || _dashMsgCount === 5)) {
                var _wpSource = _dashMsgCount === 5 ? 'msg6' : 'closing';
                _cardLater(function () { window.FrediWeekPlan.offer(_wpSource); }, 2500);
            }
        } catch (e) {}
        // Момент пользы: человек сообщил о сделанном шаге — «попробовала»,
        // «получилось», «сказала ему», «доклеила». Не раньше третьего своего
        // сообщения, чтобы не поймать «получилось» из первой жалобы.
        // meter.js сам не покажет подписчику и чаще раза в день.
        try {
            if (answer && _dashMsgCount >= 3 && _isProgressReport(text)
                && window.FrediMeter && typeof window.FrediMeter.showPeakOffer === 'function') {
                _cardLater(function () { window.FrediMeter.showPeakOffer('progress'); }, 2500);
            }
        } catch (e) {}

        // Карточка бесплатной версии: после ЧЕТВЁРТОГО сообщения сессии,
        // когда Фреди ответил (решение владельца 15.09.2026; до этого было
        // второе). Автовопрос из объявления считается первым. Стена по
        // счётчику приходит на десятой минуте, а 96 из 99 разговоров 06.09
        // до неё не дожили, — поэтому карточка и стоит раньше стены. Но на
        // втором сообщении разговор ещё не разговор: предложение читается
        // как турникет на входе, а на четвёртом — как «уберём помеху»
        // посреди уже начатого. Показывает meter.js, он же знает, аноним
        // ли это.
        // 20.09.2026 тому, кто пришёл из статьи или с результатом теста,
        // карточка приходила на третьем сообщении. 22.09.2026 владелец
        // сдвинул её: для всех — после ЧЕТВЁРТОГО сообщения, которое
        // человек набрал сам. Автовопрос из объявления и готовая фраза
        // результата теста в счёт не идут (флаг из openers.js): раньше
        // они считались первым, и тот, кто пришёл с рекламы, видел
        // карточку после третьей своей реплики.
        // 02.10.2026 владелец согласился сдвинуть её на ДЕСЯТУЮ реплику:
        // на четвёртой она стояла в ту же секунду, что приглашение на
        // голос, сразу после «Напомнить завтра», и четвёртая реплика стала
        // самым большим обрывом разговора. Если на десятой занято другой
        // карточкой — на первой свободной после неё, один раз за сессию.
        var DOOR_AFTER_MESSAGES = 10;
        try {
            if (!_autoMsg) _dashMsgCount++;
            // «Напомнить завтра, на чём остановились?» — одна строка в чате
            // (25.09.2026). Не модалка: просьба про завтра читается как
            // забота, а не как турникет. meter.js сам не покажет второй раз
            // и тому, у кого канал уже есть.
            // 02.10.2026 — не на третьей реплике, а когда разговор затих:
            // полторы минуты после ответа Фреди нет новой реплики (от трёх
            // своих сообщений). Посреди разговора она была третьей помехой
            // за две реплики; в конце — ровно то, о чём спрашивает.
            if (answer && !_autoMsg && _dashMsgCount >= 3 && window.FrediMeter
                && typeof window.FrediMeter.showReturnPrompt === 'function') {
                if (_idleReturnTimer) clearTimeout(_idleReturnTimer);
                _idleReturnTimer = setTimeout(function () {
                    _idleReturnTimer = null;
                    if ((input.value || '').trim() || !_cardFree()) return;
                    window.FrediMeter.showReturnPrompt('idle');
                }, 90000);
            }
            if (answer && !_autoMsg && !_doorDone && _dashMsgCount >= DOOR_AFTER_MESSAGES
                && window.FrediMeter && _cardFree()) {
                _doorDone = true;
                var _authedNow = !!(window.FrediAuth && typeof window.FrediAuth.isAuthed === 'function' && window.FrediAuth.isAuthed());
                if (!_authedNow && typeof window.FrediMeter.showAccountDoor === 'function') {
                    _cardLater(function () { window.FrediMeter.showAccountDoor('msg' + DOOR_AFTER_MESSAGES); }, 1500);
                } else if (_authedNow && typeof window.FrediMeter.showPeakOffer === 'function') {
                    // У человека с аккаунтом карточка бесплатной версии не
                    // нужна — а разговор к десятому своему сообщению уже
                    // пошёл. Это пиковый момент «сохранить и продолжать»
                    // (12.09.2026); meter.js сам не покажет его подписчику
                    // и чаще раза в день.
                    _cardLater(function () { window.FrediMeter.showPeakOffer('msg' + DOOR_AFTER_MESSAGES); }, 1500);
                }
            }
            // Назвал курс Лектория — под ответом карточка с первой лекцией.
            if (answer) _maybeCourseCard(answer);
            // Приглашение перейти на голос — с седьмой своей реплики до
            // девятой (02.10.2026; было четвёртая-пятая): первая, где нет
            // другой карточки рядом и реплика не «ок». См. _maybeVoiceInvite.
            if (answer && !_autoMsg && _dashMsgCount >= 7 && _dashMsgCount <= 9) {
                _maybeVoiceInvite(answer, text);
            }
        } catch (e) {}

        unwind();
    }

    form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
}

function showLoading(message, subtext) {
    const container = document.getElementById('screenContainer');
    if (!container) return;
    _isLoading = true;
    const existing = container.querySelector('.fredi-loader-wrap');
    if (existing) {
        const txt = existing.querySelector('.fredi-loader-msg');
        const sub = existing.querySelector('.fredi-loader-sub');
        if (txt) txt.textContent = message || 'Загружаю...';
        if (sub && subtext) sub.textContent = subtext;
        return;
    }
    container.innerHTML = `
        <div class="fredi-loader-wrap">
            <div class="fredi-loader-inner">
                <div class="fredi-loader-ring">
                    <div class="fredi-loader-dot"></div>
                    <div class="fredi-loader-dot"></div>
                    <div class="fredi-loader-dot"></div>
                    <div class="fredi-loader-dot"></div>
                </div>
                <div class="fredi-loader-emoji">🧠</div>
                <div class="fredi-loader-msg">${message || 'Загружаю...'}</div>
                <div class="fredi-loader-sub">${subtext || 'Обычно это занимает несколько секунд'}</div>
            </div>
        </div>
        <style>
            .fredi-loader-wrap { display:flex; align-items:center; justify-content:center; min-height:60vh; padding:40px 20px; }
            .fredi-loader-inner { text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px; }
            .fredi-loader-ring { position:relative; width:64px; height:64px; }
            .fredi-loader-dot { position:absolute; width:12px; height:12px; border-radius:50%; background:#ff6b3b; animation:loaderOrbit 1.4s ease-in-out infinite; }
            .fredi-loader-dot:nth-child(1){animation-delay:0s}
            .fredi-loader-dot:nth-child(2){animation-delay:0.35s}
            .fredi-loader-dot:nth-child(3){animation-delay:0.7s}
            .fredi-loader-dot:nth-child(4){animation-delay:1.05s}
            @keyframes loaderOrbit { 0%{transform:rotate(0deg) translateX(26px) scale(1);opacity:1} 50%{transform:rotate(180deg) translateX(26px) scale(0.6);opacity:0.4} 100%{transform:rotate(360deg) translateX(26px) scale(1);opacity:1} }
            .fredi-loader-emoji { font-size:32px; margin-top:4px; animation:loaderPulse 2s ease-in-out infinite; }
            @keyframes loaderPulse { 0%,100%{transform:scale(1);opacity:0.8} 50%{transform:scale(1.1);opacity:1} }
            .fredi-loader-msg { font-size:15px; font-weight:600; color:#e0e0e0; margin-top:4px; }
            .fredi-loader-sub { font-size:12px; color:rgba(255,255,255,0.35); max-width:240px; line-height:1.5; }
        </style>
    `;
}

function hideLoading() { _isLoading = false; }

function lockBtn(el, ms) {
    if (!el) return;
    el.disabled = true; el.style.opacity = '0.5'; el.style.pointerEvents = 'none';
    setTimeout(() => { el.disabled = false; el.style.opacity = ''; el.style.pointerEvents = ''; }, ms || 3000);
}

// ============================================
// НАВИГАЦИЯ
// ============================================

function navigateBack() {
    if (navigationHistory.length > 0) {
        navigationHistory.pop();
    }
    renderDashboard();
}

function navigateTo(screen, params = {}) {
    navigationHistory.push({ screen, params });

    // При переключении экрана закрываем сайдбар, чтобы на мобиле он не
    // перекрывал кнопку ☰.
    document.getElementById('chatsPanel')?.classList.remove('open');

    switch (screen) {
        case 'confinement-model': showConfinementModel(); break;
        case 'confinement-loops': showConfinementLoops(params); break;
        case 'intervention': showIntervention(params); break;
        case 'practices': if (typeof showPracticesScreen==='function') showPracticesScreen(); else { const s=document.createElement('script');s.src='practices.js';s.onload=()=>{if(typeof showPracticesScreen==='function')showPracticesScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'hypnosis': if (typeof showHypnosisScreen==='function') showHypnosisScreen(); else { const s=document.createElement('script');s.src='hypnosis.js';s.onload=()=>{if(typeof showHypnosisScreen==='function')showHypnosisScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'tales': if (typeof showTalesScreen==='function') showTalesScreen(); else { const s=document.createElement('script'); s.src='tales.js'; s.onload=()=>{ if(typeof showTalesScreen==='function') showTalesScreen(); }; s.onerror=()=>{showToast('Не удалось загрузить модуль','error');}; document.head.appendChild(s); } break;
        case 'anchors': if (typeof showAnchorsScreen==='function') showAnchorsScreen(); else { const s=document.createElement('script');s.src='anchors.js';s.onload=()=>{if(typeof showAnchorsScreen==='function')showAnchorsScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'dreams': if (typeof showDreamsScreen==='function') showDreamsScreen(); else { const s=document.createElement('script');s.src='dreams.js';s.onload=()=>{if(typeof showDreamsScreen==='function')showDreamsScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'supervizor': if (typeof showSupervizorScreen==='function') showSupervizorScreen(); else { const s=document.createElement('script');s.src='supervizor.js';s.onload=()=>{if(typeof showSupervizorScreen==='function')showSupervizorScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'dotogokak': if (typeof showDotogokakScreen==='function') showDotogokakScreen(); else { const s=document.createElement('script');s.src='dotogokak.js';s.onload=()=>{if(typeof showDotogokakScreen==='function')showDotogokakScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'esoterica': if (typeof showEsotericaScreen==='function') showEsotericaScreen(); else { const s=document.createElement('script');s.src='esoterica.js';s.onload=()=>{if(typeof showEsotericaScreen==='function')showEsotericaScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'kontur': if (typeof showKonturScreen==='function') showKonturScreen(); else { const s=document.createElement('script');s.src='kontur.js';s.onload=()=>{if(typeof showKonturScreen==='function')showKonturScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } break;
        case 'statistics': showStatistics(); break;
        case 'analysis':
            if (typeof openAnalysisScreen === 'function') {
                openAnalysisScreen();
            } else {
                showToast('Анализ загружается...', 'info');
                const s = document.createElement('script');
                s.src = 'analysis.js';
                s.onload = () => openAnalysisScreen();
                s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); };
                document.head.appendChild(s);
            }
            break;
        case 'profile':
        case 'thoughts':
        case 'weekend':
        case 'goals':
        case 'questions':
        case 'challenges':
        case 'doubles':
            showFullContentScreen(params.title || screen, params.content, screen);
            break;
        default:
            renderDashboard();
    }
}

// ============================================
// ЗАПУСК ТЕСТА
// ============================================

function startTest() {
    if (window.Test && window.Test.start) {
        if (window.Test.init) window.Test.init(CONFIG.USER_ID);
        window.Test.start();
    } else {
        showToast('📊 Тест загружается...', 'info');
        const script = document.createElement('script');
        script.src = 'test.js';
        script.onload = () => {
            if (window.Test && window.Test.init) window.Test.init(CONFIG.USER_ID);
            if (window.Test && window.Test.start) window.Test.start();
        };
        script.onerror = () => showToast('❌ Не удалось загрузить тест', 'error');
        document.head.appendChild(script);
    }
}

// ============================================
// КОНТЕНТНЫЕ ЭКРАНЫ
// ============================================

// Очищает технический мусор из текста профиля/мыслей с бэкенда
function cleanBackendText(text) {
    if (!text) return '';
    return text
        .replace(/^-{2,}$/gm, '')
        .replace(/🧠\s*AI-СГЕНЕРИРОВАННЫЙ\s*ПРОФИЛЬ\s*:?\s*/gi, '')
        .replace(/^Профиль:\s*[\w\-_]+\s*$/gm, '')
        .replace(/^Тип восприятия:\s*.+$/gm, '')
        .replace(/^Уровень мышления:\s*.+$/gm, '')
        .replace(/^🧠 Глубинный паттерн:\s*.+$/gm, '')
        .replace(/📊 ВАШИ ВЕКТОРЫ:[\s\S]*?(?=🔑|💪|🎯|🌱|⚠️|$)/u, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function formatContentForDisplay(text) {
    if (!text) return '<p>Нет данных</p>';

    let t = text;

    // Жирный текст **...**
    t = t.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Нормализуем буллиты — если • стоит не в начале строки,
    // вставляем перенос перед ним чтобы он стал отдельной строкой-элементом
    t = t.replace(/([^\n])\s*•\s+/g, '$1\n• ');

    const lines = t.split('\n');
    let out = '';
    let inList = false;
    let inParagraph = false;

    function isEmojiHeading(line) {
        return /^(🔑|💪|🎯|🌱|⚠️|⚠|📊|🔍|🧠|⚡|🔐|🔗|📌|💡|🌟|🏆|👁|🎨|📖|🤝|💰|🌿|🔄|🔮|📍|🎭)/.test(line);
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        if (!line) {
            if (inList)      { out += '</ul>\n'; inList = false; }
            if (inParagraph) { out += '</p>\n'; inParagraph = false; }
            continue;
        }

        // Эмодзи-заголовок
        if (isEmojiHeading(line)) {
            if (inList)      { out += '</ul>\n'; inList = false; }
            if (inParagraph) { out += '</p>\n'; inParagraph = false; }
            out += '<div class="profile-section-title">' + line + '</div>\n';
            continue;
        }

        // Элемент списка (•, *, -, нумерованный)
        if (/^[•*\-]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
            if (inParagraph) { out += '</p>\n'; inParagraph = false; }
            if (!inList) { out += '<ul class="styled-list">\n'; inList = true; }
            const itemText = line.replace(/^[•*\-]\s+/, '').replace(/^\d+\.\s+/, '');
            out += '<li>' + itemText + '</li>\n';
            continue;
        }

        // Обычный текст
        if (inList) { out += '</ul>\n'; inList = false; }
        if (!inParagraph) { out += '<p>'; inParagraph = true; }
        else out += ' ';
        out += line;
    }

    if (inList)      out += '</ul>';
    if (inParagraph) out += '</p>';

    return out || '<p>Нет данных</p>';
}

// Специальный форматтер для AI-профиля — красивые карточки секций
function formatProfileForDisplay(text) {
    if (!text) return '<p>Нет данных</p>';

    const sectionEmojis = {
        '🔑': { title: 'КЛЮЧЕВАЯ ХАРАКТЕРИСТИКА', color: '#ff6b3b' },
        '💪': { title: 'СИЛЬНЫЕ СТОРОНЫ',          color: '#4caf50' },
        '🎯': { title: 'ЗОНЫ РОСТА',               color: '#2196f3' },
        '🌱': { title: 'КАК ЭТО СФОРМИРОВАЛОСЬ',   color: '#9c27b0' },
        '⚠️': { title: 'ГЛАВНАЯ ЛОВУШКА',          color: '#ff9800' },
        '⚠':  { title: 'ГЛАВНАЯ ЛОВУШКА',          color: '#ff9800' },
    };

    const lines = text.split('\n');
    let out = '';
    let currentSection = null;
    let sectionContent = [];

    function flushSection() {
        if (!currentSection) return;
        const cfg = Object.entries(sectionEmojis).find(([e]) => currentSection.startsWith(e));
        const color = cfg ? cfg[1].color : '#e0e0e0';

        // Форматируем содержимое секции
        let contentHTML = '';
        let inList = false;
        for (const line of sectionContent) {
            const l = line.trim();
            if (!l) continue;
            if (/^[•*\-]\s+/.test(l)) {
                if (!inList) { contentHTML += '<ul class="profile-list">'; inList = true; }
                contentHTML += '<li>' + l.replace(/^[•*\-]\s+/, '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') + '</li>';
            } else {
                if (inList) { contentHTML += '</ul>'; inList = false; }
                contentHTML += '<p>' + l.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') + '</p>';
            }
        }
        if (inList) contentHTML += '</ul>';

        out += `
        <div class="profile-card" style="border-left: 3px solid ${color}">
            <div class="profile-card-header" style="color: ${color}">${currentSection}</div>
            <div class="profile-card-body">${contentHTML}</div>
        </div>`;

        currentSection = null;
        sectionContent = [];
    }

    for (const line of lines) {
        const l = line.trim();
        if (!l) continue;

        const isSection = Object.keys(sectionEmojis).some(e => l.startsWith(e));
        if (isSection) {
            flushSection();
            currentSection = l;
        } else if (currentSection) {
            sectionContent.push(l);
        } else {
            // Текст до первой секции — вводная часть
            out += '<p class="profile-intro">' + l.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') + '</p>';
        }
    }
    flushSection();

    return out || '<p>Нет данных</p>';
}

function showFullContentScreen(title, content, contentType) {
    const container = document.getElementById('screenContainer');
    const emojiMap = {
        profile: '🧠', thoughts: '💭', goals: '🎯', questions: '❓',
        challenges: '🏆', doubles: '👥', weekend: '🎨', confinement: '🔐',
        practices: '🧘', hypnosis: '🌀', tales: '🧿', anchors: '⚓', dreams: '🌙', confinement: '🔐'
    };
    // Если content — уже HTML (содержит теги) — не прогоняем через форматтер
    const isHTML = typeof content === 'string' && /<[a-z][\s\S]*>/i.test(content);
    const formattedContent = isHTML
        ? content
        : (typeof content === 'string' ? formatContentForDisplay(content) : (content || '<p>Нет данных</p>'));

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header">
                <div class="content-emoji">${emojiMap[contentType] || '📄'}</div>
                <h1 class="content-title">${title}</h1>
            </div>
            <div class="content-body">${formattedContent}</div>
        </div>
    `;

    document.getElementById('backBtn').onclick = () => renderDashboard();
}

// ============================================
// ПЕРЕКЛЮЧЕНИЕ РЕЖИМА
// ============================================

// Короткое «чем отличается режим» — показывается под селектором на дашборде
/* Вопросы в ленте под полем ввода.
 *
 * Зачем. Человек доходит до дашборда и упирается в пустое поле: 69%
 * разговоров за неделю 09–15.09.2026 — одна реплика и уход, медиана
 * разговора равна единице. Пустая строка не подсказывает, о чём вообще
 * с этим можно говорить, и половина тем (секс, деньги, злость на
 * близких) человеку и в голову не приходит — он думает, что сюда
 * «с таким не ходят».
 *
 * Строки не кликаются и ничего не подставляют: вопрос человек
 * формулирует сам. Готовый чужой вопрос в поле — это тот же автовопрос
 * из объявления, а такие разговоры продолжаются в 12% случаев против
 * 56% у начатых самостоятельно.
 *
 * Темы совпадают с реальным распределением обращений: «нет сил» —
 * каждый пятый разговор, отношения — каждый десятый, дальше тревога,
 * сон, родители, деньги, злость, одиночество.
 *
 * Каждая из десяти тем сверена с годовой выгрузкой (1194 разговора,
 * 15.09.2026), и у каждой есть реальные обращения: одиночество 109,
 * мать и родители 84, развод и «уйти» 69, работа 68, измена и мысли
 * о другом 34, срывы на близких 10, секса нет 11, ночь 8, стыд 8,
 * зависть 3. Формулировки написаны нами: переписи чужих сообщений
 * на экране быть не может, выгрузка не обезличена.
 *
 * Подпись у строки — имя, возраст и город под размытием. Список персон
 * дал владелец 15.09.2026; они придуманные и ничьи: настоящие имена из
 * выгрузки на сайт не выносятся никогда, даже размытыми. Размытие — не
 * защита чьей-то тайны, а знак, что вопрос принесён человеком.
 * Персона подобрана под голос вопроса: «пытаюсь быть загадочной, а он
 * думает, что я обиделась» под мужским именем читается как ошибка, и
 * ошибкой бы и было. Мужские персоны стоят там, где вопрос звучит от
 * любого лица, — стыд, бессонница, срывы на близких, повышение.
 * Возраст и города — из реального распределения аудитории: медиана
 * 34 года, примерно семь женщин на трёх мужчин, города от Москвы
 * и Петербурга до Новокузнецка и Каширы.
 *
 * Тридцать вопросов про отношения добавлены владельцем 15.09.2026.
 * Каждый приведён к типографике сайта и сделан самостоятельным: в
 * оригинале это была цепочка («…Это конец? — А если он не прячется? —
 * И почему меня это задевает?»), а лента показывает строки вразбивку,
 * и «А если…» без предыдущей строки читается как обрывок чужой мысли.
 * Тема самая частая из всех: отношения, расставания и «уйти или
 * остаться» — 173 разговора из 1194 в годовой выгрузке.
 */
const DASH_QUESTIONS = [
    { q: 'Я представляю другого. Это уже измена?',                                     who: 'Марина, 34', city: 'Новокузнецк' },
    { q: 'Полгода без секса, и оба делаем вид, что так и надо',                        who: 'Олег, 55', city: 'Тюмень' },
    { q: 'Иногда я радуюсь чужим неудачам. Что со мной?',                              who: 'Дмитрий, 35', city: 'Новосибирск' },
    { q: 'В три часа ночи я точно знаю, что всё зря. Утром — нет',                     who: 'Анна, 32', city: 'Томск' },
    { q: 'Постоянное мысленное возвращение в ситуацию стыда',                          who: 'Сергей, 38', city: 'Пермь' },
    { q: 'Я не скучаю по маме. Со мной что-то не так?',                                who: 'Тимур, 34', city: 'Ярославль' },
    { q: 'Я срываюсь только на тех, кто точно не уйдёт',                               who: 'Артур, 29', city: 'Самара' },
    { q: 'Получил повышение — и впервые захотел уволиться',                            who: 'Иван, 45', city: 'Челябинск' },
    { q: 'Мне легче с чужими, чем с близкими',                                         who: 'Михаил, 52', city: 'Уфа' },
    { q: 'Я жду, когда он оступится, чтобы наконец уйти',                              who: 'Ирина, 48', city: 'Брянск' },

    { q: 'Муж «чинит машину» в гараже по три часа. Это конец или он просто прячется?', who: 'Мария, 31', city: 'Нижний Новгород' },
    { q: 'Он не прячется в гараже — он просто не хочет меня видеть?',                  who: 'Виктория, 42', city: 'Краснодар' },
    { q: 'Почему меня это задевает, если мы и так не разговариваем неделями?',         who: 'Елена, 36', city: 'Хабаровск' },
    { q: 'Мы не ссоримся, но я смотрю на него и ничего не чувствую. Быт съел любовь?', who: 'Диана, 37', city: 'Рязань' },
    { q: 'Любовь просто превратилась в привычку — сериалы под пиццу, и всё?',          who: 'Алия, 27', city: 'Воронеж' },
    { q: 'Почему он так странно смотрит на мою самоуверенную подругу?',                who: 'Карина, 25', city: 'Барнаул' },
    { q: 'Почему я вдруг начала проверять его телефон, хотя раньше было всё равно?',   who: 'Зарина, 23', city: 'Ростов-на-Дону' },
    { q: 'Соврала по мелочи — а теперь он проверяет мой. Это шпионы или недоверие?',   who: 'Амина, 22', city: 'Казань' },
    { q: 'А если он уже ушёл мысленно и просто забыл собрать вещи?',                   who: 'Полина, 20', city: 'Владивосток' },
    { q: 'Он собрал вещи и ушёл со словами «я запутался». Ждать или выкинуть щётку?',  who: 'Эмили, 24', city: 'Санкт-Петербург' },
    { q: 'Пытаюсь флиртовать, чтобы вернуть искру, а он видит во мне своего пацана',   who: 'Алиса, 21', city: 'Тольятти' },
    { q: 'Пытаюсь быть загадочной, а он думает, что я обиделась или туплю',            who: 'Мия, 19', city: 'Волгоград' },
    { q: 'Я всё делаю правильно, но он всё равно молчит неделю после ссоры',           who: 'София, 24', city: 'Астрахань' },
    { q: 'Если я напишу первой — я проиграю или спасу эти отношения?',                 who: 'Хлоя, 26', city: 'Омск' },
    { q: 'А если напишу, а он ответит, что ему просто нужно время?',                   who: 'Люба, 34', city: 'Саратов' },
    { q: 'Почему меня до сих пор тянет к тем, кто даже не читает мои сообщения?',      who: 'Соня, 24', city: 'Ижевск' },
    { q: 'Бывший написал «привет» в два часа ночи. Отвечать или это ловушка?',         who: 'Евгения, 31', city: 'Екатеринбург' },
    { q: 'А если это не ловушка — а я сама хочу в неё попасть?',                       who: 'Милана, 26', city: 'Иркутск' },
    { q: 'Каждую пятницу накрывает тоска по бывшему, хотя я сама его бросила',         who: 'Рита, 29', city: 'Кемерово' },
    { q: 'Муж ушёл к другой полгода назад, а теперь звонит и ноет. Зачем?',            who: 'Валентина, 47', city: 'Оренбург' },
    { q: 'Он говорит, что любит, но не уходит от жены. Ждать или бежать?',             who: 'Элина, 33', city: 'Махачкала' },
    { q: 'Встречаться с кем-то из страха остаться одной на выходные — это выход?',     who: 'Зоя, 38', city: 'Коломна' },
    { q: 'Встречаюсь с заботливым, а тянет к тому, кто меня игнорирует. Я больная?',   who: 'Аня, 26', city: 'Москва' },
    { q: 'Разум говорит «он хороший парень», а интуиция орёт «беги». Кого слушать?',   who: 'Инна, 35', city: 'Кашира' },
    { q: 'Я саботирую хорошие отношения, потому что думаю: я этого не заслуживаю',     who: 'Ксения, 30', city: 'Тула' },
    { q: 'Знаю все психологические трюки, но всё равно пишу первой после игнора',      who: 'Жанна, 28', city: 'Калуга' },
    { q: 'Устала быть идеальной. Если покажу характер, он сбежит или проснётся?',      who: 'Маргарита, 40', city: 'Иваново' },
    { q: 'Начала говорить «нет» и заниматься собой — и меня обвинили в эгоизме',       who: 'Лариса, 44', city: 'Смоленск' },
    { q: 'Мы вместе семь лет, и он больше не вызывает мурашек. Это конец?',            who: 'Яна, 32', city: 'Липецк' },
    { q: 'Конец — это когда он говорит, что любит, но третий день не выносит мусор?',  who: 'Эльвира, 36', city: 'Пенза' }
];


// От первого лица и на «вы» — как говорит сам Фреди на этом экране.
// Прежние строки описывали роли со стороны («Психолог выслушает,
// поддержит»), и человек читал справку о продукте вместо обещания
// собеседника. У коуча и тренера вдобавок было «ты» — на одном экране
// с «Расскажите, что вас беспокоит».
// Персоны для вопросов, подставленных с курса (openers.js): у них своего
// имени нет, а строка без подписи в ленте выглядит сбоем — соседние-то
// подписаны. Берутся по кругу, из того же списка владельца, что и
// основные, — здесь остались неиспользованные.
const DASH_LEAD_WHO = [
    { who: 'Александр, 28', city: 'Москва' },
    { who: 'Андрей, 30',    city: 'Ижевск' },
    { who: 'Никита, 26',    city: 'Кемерово' },
    { who: 'Давид, 33',     city: 'Саратов' },
    { who: 'Леон, 39',      city: 'Оренбург' },
    { who: 'Макс, 29',      city: 'Махачкала' },
    { who: 'Джон, 41',      city: 'Екатеринбург' },
    { who: 'Роберт, 48',    city: 'Иркутск' }
];

// Вкладка дашборда — это набор инструментов, а не режим ответа Фреди.
// Режим («базовый», «психолог», «коуч», «тренер») с 16.09.2026 живёт в
// настройках: его выбирают один раз, а не заново при каждом заходе на
// главную. Раньше три кнопки режима стояли посреди дашборда и их трогали
// почти никогда: за 365 дней из 1194 диалогов 98 % не выходили за пределы
// базового, а «тренер» выбрали дважды. У людей с аккаунтом при этом 31 %,
// поэтому кнопки не убраны совсем, а переехали туда, где их ищут осознанно.
const DASH_TABS = [
    { key: 'coach', icon: '🔮', label: 'Коуч',
      lede: 'Помогу сформулировать цель и найти своё решение — без советов сверху.' },
    { key: 'psychologist', icon: '🧠', label: 'Психолог',
      lede: 'Расскажите, что происходит — своими словами. Выслушаю и мягко разберу, что с вами.' },
    { key: 'trainer', icon: '⚡', label: 'Тренер',
      lede: 'Дам конкретные задания и буду держать вас в графике.' }
];

// Восемь плиток «быстрых действий» лежали одной кучей под карточками и
// конкурировали с ними за глаз. Теперь каждая приписана к своей вкладке и
// стоит строкой: строка занимает втрое меньше места, чем плитка, и читается
// быстрее. data-action оставлен прежним — обработчики те же.
const DASH_ROWS = {
    psychologist: [
        { a: 'sos', i: '🆘', t: 'Мне плохо прямо сейчас', sos: true },
        { a: 'thoughts', i: '💭', t: 'Мысли психолога о вас' },
        { a: 'diary', i: '📔', t: 'Дневник эмоций' },
        { a: 'dreams', i: '🌙', t: 'Толкование снов', fold: true },
        { a: 'tales', i: '🧿', t: 'Терапевтические сказки', fold: true },
        { a: 'hormones', i: '🧬', t: 'Гормоны', fold: true }
    ],
    coach: [
        { a: 'interests', i: '🎯', t: 'Интересы — чем заняться всерьёз' },
        { a: 'weekend', i: '🎨', t: 'Идеи на выходные' },
        { a: 'brand', i: '🏆', t: 'Мой бренд' }
    ],
    trainer: [
        { a: 'practices', i: '🧘', t: 'Практики КПТ' },
        { a: 'hypnosis', i: '🌀', t: 'Самогипноз' },
        { a: 'anchors', i: '⚓', t: 'Якоря' }
    ]
};

const MODE_DESCS = {
    basic: 'Выберите стиль общения — или просто начните говорить',
    coach: 'Помогу сформулировать цель и найти своё решение — без советов сверху',
    psychologist: 'Выслушаю, поддержу и мягко разберу, что с вами происходит',
    trainer: 'Дам конкретные задания и буду держать вас в графике'
};

function updateModeUI() {
    window.currentMode = currentMode;
    const config = MODES[currentMode];
    const label = document.getElementById('modeLabel');
    const indicator = document.getElementById('modeIndicator');
    if (label) label.textContent = config.name;
    if (indicator) indicator.style.background = config.color;
    // Дашборд: подсветка активной кнопки режима + строка-описание.
    // Раньше active-класс не обновлялся без полного ререндера.
    document.querySelectorAll('.mode-btn[data-mode]').forEach(b =>
        b.classList.toggle('active', b.dataset.mode === currentMode));
    const desc = document.getElementById('modeDesc');
    if (desc && MODE_DESCS[currentMode]) desc.textContent = MODE_DESCS[currentMode];
}

// Окно «это по подписке». Второй аргумент — необязательный:
//   { kind: 'mode' | 'other', text: 'своя строка' }
//
// Раньше текст был один и говорил про режимы: «диалог сейчас идёт в базовом
// режиме, с подпиской Фреди начнёт говорить как психолог». Но зовут эту
// функцию девять модулей — «Экспонента», «Императив», «Паттерн», «Вариатика»,
// «Супервизор» и другие, — и человек, нажавший на игру, читал ответ про роли
// в диалоге. Ни одного вызова с именем режима в коде нет, поэтому общий текст
// стал основным, а прежний остался под kind:'mode'.
function showPremiumLockPopup(modeName, opts) {
    const o = opts || {};
    const isMode = o.kind === 'mode';
    const title = isMode ? `Роль «${modeName}» — с подпиской`
                         : `«${modeName}» — с подпиской`;
    const text = o.text || (isMode
        ? 'Диалог сейчас идёт в базовом режиме. С подпиской Фреди начнёт говорить как психолог, коуч или тренер — на ваш выбор.'
        : 'Открывается с подпиской вместе с голосом, всеми режимами и памятью Фреди о каждом разговоре. Три дня полного Premium — 69 ₽, дальше 690 ₽ в месяц, отключается в один клик.');
    // Замок пришёл из чата коуча/тренера: сервер уже ответил обычным Фреди,
    // но режим в приложении остался «коуч», и каждое следующее сообщение
    // снова начиналось бы со строки про подписку. В выгрузке 13–20.09 шесть
    // человек упёрлись в замок, и с аккаунтом среди них: «ничего не
    // поняла... что мне делать». Кнопка возвращает базовый режим — один
    // тап вместо похода в настройки.
    const fromChatLock = String(o.source || '').indexOf('chat_lock_') === 0;
    // Удаляем предыдущее окно, если есть
    document.getElementById('premiumLockPopup')?.remove();

    const popup = document.createElement('div');
    popup.id = 'premiumLockPopup';
    popup.className = 'premium-lock-popup';
    popup.innerHTML = `
        <div class="plp-backdrop"></div>
        <div class="plp-card" role="dialog" aria-modal="true" aria-labelledby="plpTitle">
            <button class="plp-close" aria-label="Закрыть">×</button>
            <div class="plp-emoji">💎</div>
            <div class="plp-title" id="plpTitle">${title}</div>
            <div class="plp-text">${text}</div>
            <div class="plp-actions">
                <button class="plp-btn plp-btn-primary" data-action="upgrade">Открыть Premium</button>
                ${fromChatLock ? '<button class="plp-btn plp-btn-secondary" data-action="basic">Продолжить с обычным Фреди</button>' : ''}
                <button class="plp-btn plp-btn-secondary" data-action="close">Понятно</button>
            </div>
        </div>
    `;
    document.body.appendChild(popup);

    const close = () => popup.remove();
    popup.querySelector('.plp-close')?.addEventListener('click', close);
    popup.querySelector('.plp-backdrop')?.addEventListener('click', close);
    popup.querySelector('[data-action="close"]')?.addEventListener('click', close);
    popup.querySelector('[data-action="basic"]')?.addEventListener('click', () => {
        close();
        try {
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('premium_lock_to_basic', { source: o.source || '' });
            }
        } catch {}
        try { switchMode('basic', { silent: true }); } catch (e) { console.warn('switchMode basic failed:', e); }
        try { showToast('Дальше отвечает обычный Фреди', 'success'); } catch {}
    });
    popup.querySelector('[data-action="upgrade"]')?.addEventListener('click', () => {
        close();
        // Прямой чекаут, если он есть: настройки — это ещё два экрана до
        // оплаты, и на них человек и терялся.
        if (typeof window.openCheckout === 'function') {
            try {
                if (window.FrediTracker?.track) {
                    window.FrediTracker.track('meter_subscribe_clicked',
                                              { source: o.source || 'premium_lock' });
                }
            } catch {}
            try { window.openCheckout(o.source || 'premium_lock'); return; } catch {}
        }
        if (typeof showSettingsScreen === 'function') {
            try { showSettingsScreen(); return; } catch {}
        }
        const s = document.createElement('script');
        s.src = 'settings.js';
        s.onload = () => { if (typeof showSettingsScreen === 'function') showSettingsScreen(); };
        document.head.appendChild(s);
    });
}

// opts.silent — не перерисовывать дашборд. Нужно настройкам: с 16.09.2026
// режим диалога выбирают там, а renderDashboard() затёр бы открытый экран
// настроек прямо под пальцем.
async function switchMode(mode, opts) {
    if (mode === currentMode) return;
    const config = MODES[mode];
    if (!config) return;

    // Клик меняет визуальный выбор (active-кнопка, приветствие в hero) даже без подписки.
    currentMode = mode;
    // Зеркало на window: currentMode объявлен через let и свойством window не
    // становится, а настройки живут в отдельном файле и читают именно его.
    window.currentMode = mode;
    updateModeUI();

    if (IS_PREMIUM === true) {
        showToast(`Режим "${config.name}" активирован`, 'success');
        if (voiceManager && voiceManager.setMode) voiceManager.setMode(getDialogMode());
        try {
            await apiCall('/api/save-mode', { method: 'POST', body: JSON.stringify({ user_id: CONFIG.USER_ID, mode }) });
        } catch (e) { console.warn('Failed to save mode:', e); }
    } else {
        // Без подписки: визуальное переключение работает, диалог
        // остаётся базовым (бэк сам понижает promt до basic через
        // _enforce_premium_mode). Раньше тут вылазил popup —
        // он отпугивал юзеров на этапе знакомства. Убрали:
        // пусть пробует, ощутит ценность сам, и тогда сам пойдёт
        // в подписку. Если упрётся в дневной лимит — meter
        // покажет paywall в нужный момент.
        if (voiceManager && voiceManager.setMode) voiceManager.setMode('basic');
    }
    if (!opts || !opts.silent) renderDashboard();
}
window.switchMode = switchMode;

// ============================================
// ОБРАБОТЧИКИ БЫСТРЫХ ДЕЙСТВИЙ
// ============================================

async function handleShowProfile() {
    showLoading('Загружаю психологический портрет...');
    try {
        const data = await apiCall(`/api/get-profile/${CONFIG.USER_ID}`);
        const profile = data.profile || {};

        const code  = profile.display_name || '';
        const type  = profile.perception_type || '';
        const lvl   = profile.thinking_level || '';
        const bl    = profile.behavioral_levels || {};
        const avg   = arr => Array.isArray(arr) ? Math.round(arr.reduce((a,b)=>a+b,0)/arr.length) : (arr||'?');
        const sb = avg(bl['СБ']), tf = avg(bl['ТФ']), ub = avg(bl['УБ']), cv = avg(bl['ЧВ']);
        const archetype = _computeArchetype(type, code);

        // Шапка с мета-данными
        let meta = '<div class="profile-meta-block">';
        if (archetype) meta += `<div class="profile-meta-row"><span class="profile-meta-label">Архетип</span><span class="profile-meta-value">${archetype}</span></div>`;
        if (code)  meta += `<div class="profile-meta-row"><span class="profile-meta-label">Код</span><span class="profile-meta-value">${code.replace(/_/g,' · ')}</span></div>`;
        if (type)  meta += `<div class="profile-meta-row"><span class="profile-meta-label">Восприятие</span><span class="profile-meta-value">${type}</span></div>`;
        if (lvl)   meta += `<div class="profile-meta-row"><span class="profile-meta-label">Мышление</span><span class="profile-meta-value">${lvl}/9</span></div>`;
        // Векторы — по шкале 1..6, как на экране теста и как их считает
        // бэкенд. До 14.09.2026 здесь стояло /9, и человек видел в шапке
        // код «СБ-5 · ТФ-6», а строкой ниже «СБ 5/9 ТФ 6/9»: одни и те же
        // числа с разными знаменателями на одном экране. Уровень мышления
        // ниже — действительно /9, это другая шкала.
        if (bl['СБ']) meta += `<div class="profile-vectors-row"><span class="profile-vector">СБ ${sb}/6</span><span class="profile-vector">ТФ ${tf}/6</span><span class="profile-vector">УБ ${ub}/6</span><span class="profile-vector">ЧВ ${cv}/6</span></div>`;
        meta += '</div>';

        const rawAI   = profile.ai_generated_profile || '';
        const cleanAI = rawAI ? cleanBackendText(rawAI) : '';
        const bodyHTML = cleanAI ? formatProfileForDisplay(cleanAI) : '<p class="profile-forming">🔄 Психологический портрет формируется...</p>';

        showFullContentScreen('Психологический портрет', meta + bodyHTML, 'profile');
    } catch {
        showFullContentScreen('Психологический портрет', 'Профиль временно недоступен.', 'profile');
    }
}

async function handleShowThoughts() {
    showLoading('Загружаю мысли психолога...');
    const thought = await getPsychologistThought();
    if (!thought) { showToast('Мысли психолога появятся после прохождения теста', 'info'); return; }
    const clean = thought
        .replace(/^-{2,}$/gm, '')
        .replace(/🧠\s*МЫСЛИ ПСИХОЛОГА\s*:?\s*/gi, '')
        .replace(/^###\s*\d+\.?\s*/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    showFullContentScreen('Мысли психолога', formatContentForDisplay(clean), 'thoughts');
}

// handleShowNewThought → делегируем в freshthought.js
async function handleShowNewThought() {
    if (typeof showFreshThoughtScreen === 'function') {
        showFreshThoughtScreen();
    } else {
        const s = document.createElement('script');
        s.src = 'freshthought.js';
        s.onload = () => { if (typeof showFreshThoughtScreen === 'function') showFreshThoughtScreen(); };
        s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); };
        document.head.appendChild(s);
    }
}

// handleShowWeekend → делегируем в weekend.js
async function handleShowWeekend() {
    if (typeof showWeekendScreen === 'function') {
        showWeekendScreen();
    } else {
        showToast('🎨 Загрузка...', 'info');
        const s = document.createElement('script');
        s.src = 'weekend.js';
        s.onload = () => { if (typeof showWeekendScreen === 'function') showWeekendScreen(); };
        s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); };
        document.head.appendChild(s);
    }
}

async function handleShowGoals() {
    showLoading('Загружаю цели...');
    const goals = await getUserGoals();
    if (goals.length) showFullContentScreen('🎯 Ваши цели', goals.map(g => `**${g.name}**\n⏱ ${g.time || '?'}  |  🎯 ${g.difficulty || 'medium'}`).join('\n\n'), 'goals');
    else showToast('Цели появятся после прохождения теста', 'info');
}

async function handleShowQuestions() {
    showLoading('Подбираю вопросы...');
    const questions = await getSmartQuestions();
    if (questions.length) showFullContentScreen('❓ Вопросы для размышления', questions.map((q, i) => `${i + 1}. ${q}`).join('\n\n'), 'questions');
    else showToast('Вопросы появятся после прохождения теста', 'info');
}

async function handleShowChallenges() {
    showLoading('Загружаю челленджи...');
    const challenges = await getChallenges();
    if (challenges.length) showFullContentScreen('🏆 Челленджи', challenges.map(c => `**${c.name}**\n${c.description}\n🎁 Награда: ${c.reward} очков`).join('\n\n'), 'challenges');
    else showToast('Челленджи появятся после прохождения теста', 'info');
}

async function handleShowDoubles() {
    const completed = await isTestCompleted();
    if (!completed) {
        showToast('📊 Сначала пройдите психологический тест', 'info');
        // Показываем предложение пройти тест без нативного confirm()
        showFullContentScreen('👥 Двойники', '**Для поиска двойников нужен психологический профиль.**\n\nПройдите тест — это займёт около 15 минут.', 'doubles');
        const container = document.getElementById('screenContainer');
        if (container) {
            const btn = document.createElement('button');
            btn.className = 'back-btn';
            btn.style.background = 'linear-gradient(135deg, #ff6b3b, #ff3b3b)';
            btn.style.color = 'white';
            btn.style.marginTop = '16px';
            btn.textContent = '📊 Пройти тест';
            btn.onclick = startTest;
            const body = container.querySelector('.content-body');
            if (body) body.appendChild(btn);
        }
        return;
    }

    if (typeof showDoublesScreen === 'function') {
        showDoublesScreen();
    } else {
        showToast('👥 Загрузка модуля двойников...', 'info');
        const script = document.createElement('script');
        script.src = 'doubles.js';
        script.onload = () => {
            if (typeof showDoublesScreen === 'function') showDoublesScreen();
            else showToast('❌ Ошибка загрузки модуля', 'error');
        };
        script.onerror = () => showToast('❌ Не удалось загрузить модуль', 'error');
        document.head.appendChild(script);
    }
}

// ============================================
// РАЗДЕЛЫ МЕНЮ
// ============================================

async function showConfinementModel() {
    const container = document.getElementById('screenContainer');
    showToast('Загружаю модель ограничений...', 'info');

    const model = await getConfinementModel();
    if (!model) {
        showFullContentScreen('🔐 Модель ограничений', 'Не удалось загрузить модель. Попробуйте позже.', 'confinement');
        return;
    }

    let elementsHtml = '';
    if (model.elements) {
        for (let i = 1; i <= 9; i++) {
            const elem = model.elements[i];
            if (elem) {
                elementsHtml += `
                    <div class="confinement-element" data-element="${i}">
                        <div class="element-number">${i}</div>
                        <div class="element-name">${elem.name || `Элемент ${i}`}</div>
                        <div class="element-desc">${(elem.description || '').substring(0, 60)}...</div>
                        <div class="element-meta">
                            <span class="element-strength">💪 ${Math.round((elem.strength || 0.5) * 100)}%</span>
                            <span class="element-vak">🎭 ${elem.vak || 'digital'}</span>
                        </div>
                    </div>`;
            }
        }
    }

    let loopsHtml = '';
    if (model.loops && model.loops.length) {
        loopsHtml = '<h3>🔄 Петли</h3>';
        model.loops.forEach(loop => {
            loopsHtml += `
                <div class="loop-card">
                    <div class="loop-type">${loop.type || 'Петля'}</div>
                    <div class="loop-desc">${loop.description || 'Нет описания'}</div>
                    <div class="loop-strength">Сила: ${Math.round((loop.strength || 0.5) * 100)}%</div>
                </div>`;
        });
    }

    let keyHtml = '';
    if (model.key_confinement) {
        keyHtml = `
            <div class="key-confinement">
                <div class="key-icon">🔐</div>
                <div class="key-title">КЛЮЧЕВОЕ ОГРАНИЧЕНИЕ</div>
                <div class="key-desc">${model.key_confinement.description || 'Анализ в процессе...'}</div>
                <div class="key-desc" style="margin-top: 8px;">Важность: ${Math.round((model.key_confinement.importance || 0.7) * 100)}%</div>
                <button class="action-btn" id="keyConfinementInterventionBtn" style="margin-top: 12px;">💡 Получить интервенцию</button>
            </div>`;
    }

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header">
                <div class="content-emoji">🔐</div>
                <h1 class="content-title">Модель ограничений</h1>
            </div>
            <div class="content-body">
                <div class="key-confinement" style="background: rgba(224,224,224,0.05); margin-bottom: 20px;">
                    <div class="key-title">📊 СТЕПЕНЬ ЗАМЫКАНИЯ</div>
                    <div style="font-size: 32px; font-weight: bold; color: var(--chrome);">${Math.round((model.closure_score || 0) * 100)}%</div>
                    <div>${model.is_closed ? '🔒 Система замкнута' : '🔓 Система открыта'}</div>
                </div>
                ${keyHtml}
                <h3>📊 ЭЛЕМЕНТЫ МОДЕЛИ</h3>
                <div class="elements-grid">${elementsHtml || '<p>Нет данных об элементах</p>'}</div>
                ${loopsHtml}
                <div style="margin-top: 20px; display: flex; gap: 12px; flex-wrap: wrap;">
                    <button class="action-btn" id="loopsBtn">🔄 Все петли</button>
                    <button class="action-btn" id="rebuildModelBtn">🔄 Перестроить модель</button>
                </div>
            </div>
        </div>
    `;

    document.getElementById('backBtn').onclick = () => renderDashboard();
    document.getElementById('loopsBtn')?.addEventListener('click', () => showConfinementLoops({ model }));
    document.getElementById('rebuildModelBtn')?.addEventListener('click', async () => {
        showToast('Перестраиваю модель...', 'info');
        const result = await rebuildConfinementModel();
        if (result && result.success) { showToast('Модель перестроена', 'success'); showConfinementModel(); }
        else showToast('Не удалось перестроить модель', 'error');
    });
    document.getElementById('keyConfinementInterventionBtn')?.addEventListener('click', () => {
        if (model.key_confinement?.element) showIntervention({ elementId: model.key_confinement.element.id });
    });
}

async function showConfinementLoops(params) {
    const container = document.getElementById('screenContainer');
    showToast('Анализирую петли...', 'info');
    const loopsData = await getConfinementLoops();

    let loopsHtml = '';
    if (loopsData?.loops?.length) {
        loopsData.loops.forEach((loop, idx) => {
            loopsHtml += `
                <div class="loop-card">
                    <div class="loop-type">🔄 ПЕТЛЯ ${idx + 1}: ${loop.type || 'Цикл'}</div>
                    <div class="loop-desc" style="margin: 8px 0;">${loop.description || 'Нет описания'}</div>
                    <div class="loop-strength">Сила: ${Math.round((loop.strength || 0.5) * 100)}%</div>
                    ${loop.elements ? `<div class="loop-strength">Элементы: ${loop.elements.join(' → ')}</div>` : ''}
                </div>`;
        });
    } else {
        loopsHtml = '<p>Петли не обнаружены</p>';
    }

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">🔄</div><h1 class="content-title">Петли системы</h1></div>
            <div class="content-body">${loopsHtml}</div>
        </div>`;
    document.getElementById('backBtn').onclick = () => renderDashboard();
}

async function showIntervention(params) {
    const elementId = params.elementId;
    const container = document.getElementById('screenContainer');
    showToast('Загружаю интервенцию...', 'info');
    const intervention = await getIntervention(elementId);

    let html = '';
    if (intervention?.element) {
        html += `<div class="key-confinement" style="margin-bottom: 20px;">
            <div class="key-title">🧠 ЭЛЕМЕНТ ${intervention.element.id}: ${intervention.element.name || 'Неизвестно'}</div>
            <div class="key-desc">${intervention.element.description || ''}</div>
        </div>`;
    }
    if (intervention?.intervention) html += `<div class="intervention-card"><h3>💡 ЧТО ДЕЛАТЬ</h3><div class="intervention-text">${intervention.intervention.description || intervention.intervention}</div></div>`;
    if (intervention?.daily_practice) html += `<div class="daily-practice"><h3>📝 ЕЖЕДНЕВНАЯ ПРАКТИКА</h3><div class="intervention-text">${intervention.daily_practice}</div></div>`;
    if (intervention?.week_program) html += `<div class="daily-practice"><h3>📅 НЕДЕЛЬНАЯ ПРОГРАММА</h3><div class="intervention-text">${intervention.week_program}</div></div>`;
    if (intervention?.random_quote) html += `<div class="quote-card"><div>${intervention.random_quote}</div></div>`;

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">💡</div><h1 class="content-title">Интервенция</h1></div>
            <div class="content-body">
                ${html}
                <button class="action-btn primary-btn" id="speakInterventionBtn" style="margin-top: 16px;">🔊 Озвучить</button>
            </div>
        </div>`;
    document.getElementById('backBtn').onclick = () => renderDashboard();
    document.getElementById('speakInterventionBtn')?.addEventListener('click', async () => {
        const text = (intervention?.intervention?.description || '') + ' ' + (intervention?.daily_practice || '');
        if (voiceManager) await voiceManager.textToSpeech(text, currentMode);
    });
}

async function showPractices() {
    const container = document.getElementById('screenContainer');
    showToast('Загружаю практики...', 'info');
    const [morning, evening, exercise, quote] = await Promise.all([getMorningPractice(), getEveningPractice(), getRandomExercise(), getRandomQuote()]);

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">🧘</div><h1 class="content-title">Практики</h1></div>
            <div class="content-body">
                <div class="practice-card"><h3>🌅 УТРЕННЯЯ ПРАКТИКА</h3><div class="intervention-text" id="morningText">${morning}</div><button class="action-btn" id="speakMorningBtn" style="margin-top:12px">🔊 Озвучить</button></div>
                <div class="practice-card"><h3>🌙 ВЕЧЕРНЯЯ ПРАКТИКА</h3><div class="intervention-text" id="eveningText">${evening}</div><button class="action-btn" id="speakEveningBtn" style="margin-top:12px">🔊 Озвучить</button></div>
                <div class="practice-card"><h3>🎲 СЛУЧАЙНОЕ УПРАЖНЕНИЕ</h3><div class="intervention-text" id="exerciseText">${exercise}</div><button class="action-btn" id="newExerciseBtn" style="margin-top:12px">🔄 Другое</button><button class="action-btn" id="speakExerciseBtn" style="margin-top:12px">🔊 Озвучить</button></div>
                <div class="quote-card"><h3>📖 ЦИТАТА ДНЯ</h3><div class="intervention-text" id="quoteText" style="font-style:italic">${quote}</div><button class="action-btn" id="newQuoteBtn" style="margin-top:12px">🔄 Другая</button><button class="action-btn" id="speakQuoteBtn" style="margin-top:12px">🔊 Озвучить</button></div>
            </div>
        </div>`;

    document.getElementById('backBtn').onclick = () => renderDashboard();
    document.getElementById('speakMorningBtn')?.addEventListener('click', async () => { if (voiceManager) await voiceManager.textToSpeech(document.getElementById('morningText').textContent, currentMode); });
    document.getElementById('speakEveningBtn')?.addEventListener('click', async () => { if (voiceManager) await voiceManager.textToSpeech(document.getElementById('eveningText').textContent, currentMode); });
    document.getElementById('newExerciseBtn')?.addEventListener('click', async () => { document.getElementById('exerciseText').textContent = await getRandomExercise(); });
    document.getElementById('newQuoteBtn')?.addEventListener('click', async () => { document.getElementById('quoteText').textContent = await getRandomQuote(); });
}

async function showHypnosis() {
    const container = document.getElementById('screenContainer');

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">🌀</div><h1 class="content-title">Гипноз</h1></div>
            <div class="content-body">
                <div class="hypno-topics">
                    <button class="topic-btn" data-topic="тревога">Тревога</button>
                    <button class="topic-btn" data-topic="уверенность">Уверенность</button>
                    <button class="topic-btn" data-topic="спокойствие">Спокойствие</button>
                    <button class="topic-btn" data-topic="сон">Сон</button>
                    <button class="topic-btn" data-topic="вдохновение">Вдохновение</button>
                </div>
                <textarea class="hypno-input" id="hypnoInput" rows="3" placeholder="Напишите, что вас беспокоит..."></textarea>
                <button class="action-btn primary-btn" id="processHypnoBtn">🌀 Получить гипнотический ответ</button>
                <div id="hypnoResponse" style="margin-top:20px"></div>
                <div class="practice-card" style="margin-top:20px">
                    <h3>🎧 ПОДДЕРЖКА</h3>
                    <button class="action-btn" id="supportBtn">Получить поддерживающий ответ</button>
                    <div id="supportResponse" style="margin-top:12px"></div>
                </div>
            </div>
        </div>`;

    document.getElementById('backBtn').onclick = () => renderDashboard();

    const renderHypnoResponse = (containerId, response) => {
        document.getElementById(containerId).innerHTML = `
            <div class="intervention-card">
                <div class="intervention-text">${response}</div>
                <button class="action-btn speak-btn">🔊 Озвучить</button>
            </div>`;
        document.getElementById(containerId).querySelector('.speak-btn')?.addEventListener('click', async () => {
            if (voiceManager) await voiceManager.textToSpeech(response, currentMode);
        });
    };

    document.querySelectorAll('.topic-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const input = document.getElementById('hypnoInput');
            input.value = `Я чувствую ${btn.dataset.topic}`;
            const response = await processHypno(input.value);
            renderHypnoResponse('hypnoResponse', response);
        });
    });

    document.getElementById('processHypnoBtn')?.addEventListener('click', async () => {
        const input = document.getElementById('hypnoInput').value;
        if (!input.trim()) { showToast('Напишите, что вас беспокоит', 'info'); return; }
        showToast('Формирую гипнотический ответ...', 'info');
        renderHypnoResponse('hypnoResponse', await processHypno(input));
    });

    document.getElementById('supportBtn')?.addEventListener('click', async () => {
        renderHypnoResponse('supportResponse', await getHypnoSupport());
    });
}

// Переименована чтобы не конфликтовать с функцией getTales (API)
async function showTales_screen() {
    const container = document.getElementById('screenContainer');
    showToast('Загружаю библиотеку сказок...', 'info');
    const talesData = await getTales();
    const talesList = talesData.available_tales || [];

    const talesHtml = talesList.length
        ? talesList.map(tale => `<div class="tale-card" data-tale-id="${tale}"><div class="loop-type">📖 ${tale}</div><div class="loop-desc">Терапевтическая сказка</div></div>`).join('')
        : '<p>Сказки загружаются...</p>';

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">📚</div><h1 class="content-title">Терапевтические сказки</h1></div>
            <div class="content-body">
                <div class="hypno-topics" style="margin-bottom:20px">
                    <button class="topic-btn" data-issue="страх">Страх</button>
                    <button class="topic-btn" data-issue="одиночество">Одиночество</button>
                    <button class="topic-btn" data-issue="уверенность">Уверенность</button>
                    <button class="topic-btn" data-issue="потеря">Потеря</button>
                    <button class="topic-btn" data-issue="любовь">Любовь</button>
                </div>
                <div id="taleContent"></div>
                <h3>📚 БИБЛИОТЕКА СКАЗОК</h3>
                <div id="talesList">${talesHtml}</div>
            </div>
        </div>`;

    document.getElementById('backBtn').onclick = () => renderDashboard();

    const renderTale = (title, text) => {
        document.getElementById('taleContent').innerHTML = `
            <div class="intervention-card">
                <h3>📖 ${title}</h3>
                <div class="intervention-text">${text}</div>
                <button class="action-btn speak-tale-btn">🔊 Озвучить</button>
            </div>`;
        document.querySelector('.speak-tale-btn')?.addEventListener('click', async () => {
            if (voiceManager) await voiceManager.textToSpeech(text, currentMode);
        });
    };

    document.querySelectorAll('.topic-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            showToast(`Ищу сказку на тему "${btn.dataset.issue}"...`, 'info');
            const data = await apiCall(`/api/tale?issue=${btn.dataset.issue}`);
            if (data.tale) renderTale('Сказка', data.tale);
        });
    });

    document.querySelectorAll('.tale-card').forEach(card => {
        card.addEventListener('click', async () => {
            const tale = await getTaleById(card.dataset.taleId);
            if (tale) renderTale(card.dataset.taleId, tale);
        });
    });
}


async function showStatistics() {
    const container = document.getElementById('screenContainer');
    showToast('Загружаю статистику...', 'info');
    const [stats, status] = await Promise.all([getConfinementStatistics(), getUserStatus()]);

    container.innerHTML = `
        <div class="full-content-page">
            <button class="back-btn" id="backBtn">◀️ НАЗАД</button>
            <div class="content-header"><div class="content-emoji">📊</div><h1 class="content-title">Статистика</h1></div>
            <div class="content-body">
                <div class="stats-grid">
                    <div class="stat-card"><div class="stat-value">${stats.total_elements || 0}</div><div class="stat-label">Всего элементов</div></div>
                    <div class="stat-card"><div class="stat-value">${stats.active_elements || 0}</div><div class="stat-label">Активных</div></div>
                    <div class="stat-card"><div class="stat-value">${stats.total_loops || 0}</div><div class="stat-label">Петель</div></div>
                    <div class="stat-card"><div class="stat-value">${Math.round((stats.closure_score || 0) * 100)}%</div><div class="stat-label">Замыкание</div></div>
                </div>
                <div class="key-confinement" style="margin-top:20px">
                    <div class="key-title">${stats.is_system_closed ? '🔒 СИСТЕМА ЗАМКНУТА' : '🔓 СИСТЕМА ОТКРЫТА'}</div>
                    <div class="key-desc">${stats.is_system_closed ? 'Требуется работа с ключевыми элементами' : 'Система готова к изменениям'}</div>
                </div>
                <div class="practice-card">
                    <h3>🧠 ПРОФИЛЬ</h3>
                    <div class="intervention-text">Код: ${status.profile_code || 'Не определен'}</div>
                    <div class="intervention-text">Тест: ${status.test_completed ? '✅ Пройден' : '⏳ Не пройден'}</div>
                </div>
            </div>
        </div>`;
    document.getElementById('backBtn').onclick = () => renderDashboard();
}

// ============================================
// НАСТРОЙКА ГОЛОСОВОЙ КНОПКИ
// ============================================

// Глобальные обработчики touchend — создаём ОДИН РАЗ
let _voiceTouchEndHandler = null;
let _voiceTouchCancelHandler = null;

function setupVoiceButton(buttonElement) {
    if (!buttonElement || !voiceManager) return;
    // Защита от повторной инициализации
    if (buttonElement._voiceInited) return;
    buttonElement._voiceInited = true;

    let pressTimer     = null;
    let _activeTouchId = null;
    let _recording     = false;
    let _watchdog      = null; // аварийный таймер сброса
    const DELAY        = 400; // ms — защита от случайных касаний
    const WATCHDOG_MS  = 65000; // 65с — максимум записи 60с + запас

    const getIcon = () => buttonElement.querySelector('.voice-icon');
    const getText = () => buttonElement.querySelector('.voice-text');

    const resetBtn = () => {
        buttonElement.style.transform = '';
        buttonElement.style.opacity   = '';
    };

    // Принудительный сброс — вызывается при любом "залипании"
    const forceStop = (reason) => {
        console.warn('⚠️ Voice button force stop:', reason);
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        if (_watchdog) { clearTimeout(_watchdog); _watchdog = null; }
        resetBtn();
        _activeTouchId = null;
        if (_recording || (voiceManager.isRecordingActive && voiceManager.isRecordingActive())) {
            try { voiceManager.stopRecording(); } catch (e) { console.error('Force stop error:', e); }
        }
        _recording = false;
    };

    const onPressStart = (e) => {
        e.preventDefault();
        if (pressTimer || _recording) return;
        // Звук будим ЗДЕСЬ, синхронно, пока мы внутри жеста. Ниже стоит
        // пауза 400 мс против случайных касаний, и всё, что после неё, —
        // уже не жест. AudioContext, созданный вне жеста, на iOS остаётся
        // suspended, resume() Safari игнорирует, и микрофон пишет тишину:
        // кнопка «работает», а расшифровки нет. Так это и выглядело у
        // людей — «микрофон не у всех работает» (16.09.2026).
        try { voiceManager.primeAudio && voiceManager.primeAudio(); } catch (err) {}
        _activeTouchId = e.touches ? e.touches[0].identifier : -1;
        buttonElement.style.transform = 'scale(0.97)';
        buttonElement.style.opacity   = '0.75';
        pressTimer = setTimeout(async () => {
            pressTimer = null;
            resetBtn();
            if (navigator.vibrate) navigator.vibrate(60);
            _recording = true;
            // Watchdog: аварийный сброс через 65с
            _watchdog = setTimeout(() => forceStop('watchdog timeout'), WATCHDOG_MS);
            const started = await voiceManager.startRecording();
            if (!started) {
                // getUserMedia отказал — сбрасываем
                _recording = false;
                if (_watchdog) { clearTimeout(_watchdog); _watchdog = null; }
            }
        }, DELAY);
    };

    const onPressEnd = (e) => {
        // Для touchcancel — всегда сбрасываем, не проверяем identifier
        if (e.type === 'touchcancel') {
            forceStop('touchcancel');
            return;
        }
        if (e.changedTouches) {
            const ours = Array.from(e.changedTouches)
                .find(t => t.identifier === _activeTouchId);
            if (!ours) return;
        }
        _activeTouchId = null;
        if (pressTimer) {
            clearTimeout(pressTimer);
            pressTimer = null;
            resetBtn();
            return;
        }
        if (_watchdog) { clearTimeout(_watchdog); _watchdog = null; }
        if (_recording || (voiceManager.isRecordingActive && voiceManager.isRecordingActive())) {
            voiceManager.stopRecording();
        }
        _recording = false;
    };

    // Desktop
    buttonElement.addEventListener('mousedown',  onPressStart);
    buttonElement.addEventListener('mouseup',    onPressEnd);
    buttonElement.addEventListener('mouseleave', onPressEnd);
    // Mobile — touchstart на кнопке
    buttonElement.addEventListener('touchstart', onPressStart, { passive: false });
    // touchend на document — удаляем старый и вешаем новый (один глобальный)
    if (_voiceTouchEndHandler) {
        document.removeEventListener('touchend', _voiceTouchEndHandler);
        document.removeEventListener('touchcancel', _voiceTouchCancelHandler);
    }
    _voiceTouchEndHandler = onPressEnd;
    _voiceTouchCancelHandler = onPressEnd;
    document.addEventListener('touchend',    onPressEnd, { passive: false });
    document.addEventListener('touchcancel', onPressEnd, { passive: false });
    buttonElement.addEventListener('contextmenu', e => e.preventDefault());

    // Сброс при сворачивании приложения / входящем звонке / блокировке экрана
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && _recording) {
            forceStop('app went to background');
        }
    });
    // Сброс при потере фокуса (pull-down уведомлений на Android)
    window.addEventListener('blur', () => {
        if (_recording) {
            forceStop('window blur');
        }
    });

    voiceManager.onStatusChange = (status) => {
        const icon = getIcon();
        const text = getText();
        // Запоминаем последний статус — чтобы onTranscript/onAIResponse
        // могли в нужный момент переключить кнопку на следующую фазу,
        // не перебивая 'speaking' / 'recording'.
        buttonElement._voiceStatus = status;
        switch (status) {
            case 'recording':
                buttonElement.classList.add('recording');
                if (icon) icon.textContent = '⏹️';
                if (text) text.textContent = 'Отпустите для отправки';
                break;
            case 'processing':
                _recording = false;
                buttonElement.classList.remove('recording');
                if (icon) icon.textContent = '🔄';
                if (text) text.textContent = 'Распознаю голос…';
                break;
            case 'thinking':
                // Переходное состояние: транскрипт получен, AI пишет ответ.
                // Триггерится из onTranscript ниже (а также из WS thinking-события).
                if (icon) icon.textContent = '💭';
                if (text) text.textContent = 'Фреди думает…';
                break;
            case 'tts_loading':
                // AI-текст готов, ждём аудио TTS. Обычно <1с — короткая фаза,
                // но без неё юзеру кажется что приложение зависло между
                // «думает» и «отвечает».
                if (icon) icon.textContent = '🎙️';
                if (text) text.textContent = 'Готовлю голос…';
                break;
            case 'speaking':
                if (icon) icon.textContent = '🔊';
                if (text) text.textContent = 'Фреди отвечает…';
                break;
            default:
                _recording = false;
                buttonElement.classList.remove('recording');
                buttonElement.style.boxShadow = '';
                if (icon) icon.textContent = '🎤';
                if (text) text.textContent = MODES[currentMode]?.voicePrompt || 'Говорите…';
        }
    };

    // onVolumeChange убран — вызывал дрожание на мобиле
    voiceManager.onVolumeChange = () => {};
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ ГОЛОСОВОГО МЕНЕДЖЕРА
// ============================================

async function initVoice() {
    if (typeof VoiceManager === 'undefined') {
        console.warn('⚠️ VoiceManager не загружен');
        return false;
    }

    voiceManager = new VoiceManager(CONFIG.USER_ID, {
        useWebSocket: false,          // HTTP надёжнее на всех устройствах
        apiBaseUrl:   CONFIG.API_BASE_URL
    });

    // Транскрипт — что распознал. Переключаем кнопку с «Распознаю голос»
    // на «Фреди думает», т.к. STT-фаза завершена, дальше AI генерирует ответ.
    voiceManager.onTranscript = (text) => {
        console.log('📝 Transcript received:', text);
        addMessage('🎤 ' + text, 'system');
        const btn = document.getElementById('mainVoiceBtn');
        if (btn && btn._voiceStatus === 'processing' && voiceManager.onStatusChange) {
            voiceManager.onStatusChange('thinking');
        }
    };

    // Стриминговый текст AI в чате: бабл создаётся при первом partial'е и
    // обновляется по мере прихода предложений из NDJSON. Раньше юзер слышал
    // голос, но видел в чате только свой transcript — текст ответа AI
    // появлялся в чате через 5-15 секунд после начала озвучки (UX-разрыв).
    let _partialBubble = null;
    let _partialTextNode = null;
    voiceManager.onAIPartial = (textSoFar) => {
        if (!textSoFar) return;
        const container = _getMessagesContainer();
        if (!container) return;
        if (!_partialBubble) {
            _hideThinkingBubble();
            _partialBubble = document.createElement('div');
            _partialBubble.className = 'message bot streaming';
            _partialTextNode = document.createElement('div');
            _partialBubble.appendChild(_partialTextNode);
            container.appendChild(_partialBubble);
        }
        _partialTextNode.textContent = textSoFar;
        _scrollMessagesToBottom(container);
    };

    // Финальный ответ AI: если стриминговый бабл уже создан — фиксируем его
    // как обычное сообщение (убираем класс streaming) и НЕ добавляем дубль.
    voiceManager.onAIResponse = (answer) => {
        console.log('🧠 AI answer received, length:', answer?.length);
        if (_partialBubble && _partialTextNode) {
            _partialTextNode.textContent = answer || _partialTextNode.textContent;
            _partialBubble.classList.remove('streaming');
            _partialBubble = null;
            _partialTextNode = null;
        } else {
            addMessage(answer, 'bot');
        }
        _maybeCourseCard(answer);
        const btn = document.getElementById('mainVoiceBtn');
        if (btn && (btn._voiceStatus === 'thinking' || btn._voiceStatus === 'processing')
            && voiceManager.onStatusChange) {
            // В беззвучном режиме ждать нечего: текст ответа уже на экране,
            // а «ждём озвучку» повисло бы на кнопке до конца стрима.
            const muted = window.FrediSound && window.FrediSound.isOff();
            voiceManager.onStatusChange(muted ? 'idle' : 'tts_loading');
        }
    };

    // Ошибки
    voiceManager.onError = (error) => {
        console.error('❌ Voice error:', error);
        showToast('❌ ' + error, 'error');
        // Сброс стриминг-бабла: если ответ оборвался посередине, фиксируем
        // то, что успело прийти, и НЕ цепляем следующий запрос к старому баблу.
        if (_partialBubble) {
            _partialBubble.classList.remove('streaming');
            _partialBubble = null;
            _partialTextNode = null;
        }
        // Сбросить состояние кнопки при ошибке
        const btn = document.getElementById('mainVoiceBtn');
        if (btn) {
            btn.classList.remove('recording');
            btn.style.transform = '';
            btn.style.opacity = '';
            btn.style.boxShadow = '';
            const icon = btn.querySelector('.voice-icon');
            const text = btn.querySelector('.voice-text');
            if (icon) icon.textContent = '🎤';
            if (text) text.textContent = MODES[currentMode]?.voicePrompt || 'Говорите...';
        }
    };

    // Индикатор «Фреди печатает…»: показываем бабл сразу, как только сервер
    // начал обрабатывать запрос, и убираем по финальному ответу.
    voiceManager.onThinking = (isThinking) => {
        if (isThinking) _showThinkingBubble();
        else            _hideThinkingBubble();
    };
    voiceManager.onThinkingUpdate = (msg) => {
        if (msg) _showThinkingBubble(msg);
    };

    voiceManager.setMode(getDialogMode());
    window.voiceManager = voiceManager;
    console.log('✅ VoiceManager инициализирован (режим диалога:', getDialogMode(), ')');
    return true;
}

// ============================================
// РЕНДЕР ДАШБОРДА
// ============================================

function renderDashboard() {
    const container = document.getElementById('screenContainer');
    if (!container) return;

    // Делаем функцию глобальной для test.js
    window.renderDashboard = renderDashboard;

    // Инструментирование воронки. До этого dashboard_viewed не трекался
    // (в дампе аналитики 269 session_starts vs 77 screen_views — большая
    // часть пользователей вообще не доходит до отслеживаемых экранов).
    try {
        if (window.FrediTracker?.track) {
            window.FrediTracker.track('dashboard_viewed', {
                mode: typeof currentMode === 'string' ? currentMode : null,
                is_premium: window.IS_PREMIUM === true
            });
        }
    } catch {}

    // Если сайдбар остался открытым после навигации — закрываем, иначе он
    // перекроет ☰-кнопку на мобильных устройствах.
    document.getElementById('chatsPanel')?.classList.remove('open');

    const modeConfig = MODES[currentMode];
    const modules = MODULES[currentMode];

    // MAX-banner: показываем юзеру, который не привязал MAX, мягкое
    // приглашение — для второго канала reengagement-сообщений (MAX
    // доходит мгновенно и виднее, чем email). Dismiss кешируется на
    // Баннер «Привязать MAX» убран по просьбе владельца 17.09.2026:
    // «убери сообщение вверху — привязать макс, не надо ничего лишнего».
    // Он висел первой строкой над выбором роли у каждого авторизованного
    // без привязанного мессенджера и показывался при КАЖДОМ открытии
    // дашборда — в аналитике max_banner_shown шёл рядом с dashboard_viewed.
    // Первое, что человек видел, открыв приложение, было предложение
    // подключить сторонний мессенджер.
    var maxBannerHtml = '';

    // Баннер-анонс модуля «Ритуал» убран по просьбе: на дашборде больше не
    // рекламируется. Сам модуль остаётся доступен в разделе «Эзотерика».
    var ritualBannerHtml = '';

    // Имя-обращение вставляем ПЕРЕД финальной .!?… приветствия — иначе
    // выходит «…что для вас важно., Андрей» (точка + запятая). Без имени —
    // приветствие остаётся как есть.
    // В полосе стоит короткая строка режима (heroLine), а не приветствие:
    // приветствие писалось для прежнего блока во всю ширину, и на телефоне
    // полоса резала его на «Я Фред…». Обрезанное имя не читается, а лишние
    // две строки съедали треть первого экрана — ради чего полосу и заводили.
    // Имя ставится впереди: «Андрей, я Фреди — ваш психолог» читается, а
    // «Я Фреди, ваш психолог, Андрей» — нет.
    const _hgLine = (modeConfig.heroLine || modeConfig.greeting || '')
        .replace(/\s*[.!?…]+\s*$/, '');
    // «друг» и «Гость» — заглушки на месте неизвестного имени. Обращение
    // «друг, я Фреди» звучит как рассылка, а не как разговор.
    const _hgRaw = (CONFIG.USER_NAME || '').trim();
    const _hgName = /^(друг|гость|user|аноним)$/i.test(_hgRaw) ? '' : _hgRaw;
    const heroGreetingHtml = _hgName
        ? `<span class="hero-name">${_hgName}</span>, ` +
          _hgLine.replace(/^Я\s/, 'я ')
        : _hgLine;

    // Пункты меню, которые анониму без теста показывают только замок или
    // пустой экран («Практики» 14 секунд, «Супервизор» 5, «Мой бренд» 4 —
    // аналитика 12.09.2026): прячем, пока нет аккаунта или профиля.
    try {
        var _anonNow = !(window.IS_AUTHENTICATED || (CONFIG.PROFILE_CODE && CONFIG.PROFILE_CODE !== '···'));
        document.querySelectorAll('[data-anon-hide]').forEach(function (el) { el.style.display = _anonNow ? 'none' : ''; });
    } catch (e) {}
    container.innerHTML = `
        <div class="dashboard-container">
            ${maxBannerHtml}
            ${ritualBannerHtml}
            <!-- Шапка-полоса вместо прежнего приветствия во весь экран
                 (решение владельца 15.09.2026, вариант «незакрытый разговор»).
                 Прежняя занимала 200 пикселей на десктопе и 300 на телефоне —
                 треть первого экрана — и говорила «Я Фреди, ваш виртуальный
                 психолог» и тому, кто здесь впервые, и тому, кто разговаривает
                 девятый день. При этом вернувшийся ценнее: 15.09 в приложении
                 50 новых и 16 вернувшихся, но новые сидели 349 секунд, а
                 вернувшиеся 935.
                 Теперь в первой строке — кто перед человеком и его архетип, во
                 второй — приглашение пройти тест тем, у кого его нет: прежний
                 широкий баннер «Узнайте свой психотип» отсюда и уехал, он
                 дублировал бейдж.
                 Полоса выделена цветом (решение владельца 16.09.2026, вариант
                 «тёмная визитка»): в прежнем виде — светлая карточка на светлом
                 фоне — она сливалась с блоками под собой и не читалась как
                 шапка. Оттуда же убрана строка «В прошлый раз: …»: в полосе
                 сходилось слишком много разом. -->
            <!-- Три экрана вместо одного длинного (решение владельца
                 16.09.2026). На прежней главной сходилось больше двадцати
                 целей разом: шапка, лента, голос, поле ввода, три кнопки
                 режима, строка-описание, строка про подписку, четыре карточки
                 и восемь плиток быстрых действий. Теперь каждая роль — свой
                 экран, переключение вкладкой или свайпом.

                 Разговор живёт только на экране «Психолог»: за 30 дней 755
                 первых сообщений из 885 открытий написаны там, а коуч и
                 тренер — это инструменты, а не беседа. Поэтому поле ввода и
                 голос стоят внутри одной вкладки, а не над всеми тремя.

                 Все три экрана лежат в разметке сразу и прячутся атрибутом
                 hidden: так обвязка шапки (бейдж профиля, минуты, приглашение
                 на тест) продолжает находить свои узлы на любой вкладке. -->
            <div class="dash-tabs" id="dashTabs" role="tablist" aria-label="Разделы Фреди">
                ${DASH_TABS.map(t => `
                <button type="button" class="dash-tab${t.key === 'psychologist' ? ' dash-tab--on' : ''}"
                        data-pane="${t.key}" role="tab"
                        aria-selected="${t.key === 'psychologist'}">
                    <i aria-hidden="true">${t.icon}</i>${t.label}
                </button>`).join('')}
            </div>

            <div class="dash-panes" id="dashPanes">
                ${DASH_TABS.map(t => `
                <section class="dash-pane${t.key === 'psychologist' ? ' dash-pane--on' : ''}"
                         data-pane="${t.key}" role="tabpanel"${t.key === 'psychologist' ? '' : ' hidden'}>
                    ${t.key === 'psychologist' ? `<div class="hero-strip" id="heroStrip">
                <div class="hero-row">
                    <div class="hero-ava">${modeConfig.emoji}<i class="hero-dot"></i></div>
                    <div class="hero-who">
                        <div class="hero-name-line" id="heroNameLine">${heroGreetingHtml}</div>
                        <!-- 02.10.2026, решение владельца: в подзаголовке — чей это
                             метод, а не что Фреди делает. «Слушаю, помогаю разобраться»
                             говорил любой чат-бот; имя психолога с первой секунды
                             отвечает на вопрос, кому здесь верить. -->
                        <div class="hero-sub" id="heroSub">По методу психолога Андрея Мейстера</div>
                    </div>
                    <span class="hero-gap"></span>
                    <span class="hero-mins" id="heroMins" hidden></span>
                    <div class="profile-badge" id="profileBadge" hidden>
                        <div class="profile-code" id="profileCode">${CONFIG.PROFILE_CODE || '···'}</div>
                        <div class="profile-status" id="profileStatus">загрузка...</div>
                    </div>
                    <button type="button" class="profile-open" id="profileOpenBtn" hidden>Ваш разбор →</button>
                </div>
                <!-- Строка приглашения: тем, кто ещё не проходил тест.
                     Скрыта, пока не известно, что предлагать. Здесь же
                     до 16.09.2026 стояла тема прошлого разговора
                     («В прошлый раз: …»): владелец убрал её — в шапке
                     сходилось слишком много, и она переставала читаться
                     как шапка. -->
                <button type="button" class="hero-cta" id="heroCta" hidden>
                    <span class="hero-cta-was" id="heroCtaWas"></span>
                    <span class="hero-cta-q" id="heroCtaQ"></span>
                    <span class="hero-cta-go" id="heroCtaGo">Пройти →</span>
                </button>
            </div>` : ''}
                    <p class="dash-pane-lede">${t.lede}</p>
                    ${t.key === 'psychologist' ? `<!-- Подсказка, где писать. Замер 17.09.2026 на проде: при высоте
                     экрана 844 поле ввода начинается на 1089-м пикселе, а кнопка
                     голоса на 964-м — обе за краем. Человек с рекламы приходит с
                     готовым вопросом, видит витрину и уходит, не найдя, куда
                     писать: доля «открыл → написал» у fredi_ai_exact упала с 47 %
                     до 18 %. Строка не просто указывает вниз — она кнопка:
                     нажатие прокручивает к полю и ставит в него курсор. -->
                    <button type="button" class="dash-lede-hint" id="dashLedeHint">
                        Поле для сообщения — внизу экрана
                        <span class="dash-lede-hint-arrow" aria-hidden="true">↓</span>
                    </button>` : ''}
                    ${t.key === 'trainer' ? `
                    <button type="button" class="quick-action dash-feature" data-action="kontur">
                        <span class="dash-feature-i">🎮</span>
                        <span class="dash-feature-b">
                            <b>Тренажёры</b>
                            <span>Скажи нет · Опора · Собеседование — по пять минут</span>
                        </span>
                        <span class="dash-feature-go">Играть →</span>
                    </button>` : ''}
                    <div class="modules-grid">
                        ${(MODULES[t.key] || []).map(m => `
                        <div class="module-card" data-module="${m.id}">
                            <div class="module-icon">${m.icon}</div>
                            <div class="module-name">${m.name}</div>
                            <div class="module-desc">${m.desc}</div>
                        </div>`).join('')}
                    </div>
                    <div class="dash-sec">Ещё у ${{coach: 'коуча', psychologist: 'психолога', trainer: 'тренера'}[t.key]}</div>
                    <div class="dash-rows">
                        ${(DASH_ROWS[t.key] || []).map(r => `
                        <button type="button" class="quick-action dash-row${r.sos ? ' dash-row--sos' : ''}${r.fold ? ' dash-row--fold' : ''}"
                                data-action="${r.a}"${r.fold ? ' hidden' : ''}>
                            <span class="dash-row-i" aria-hidden="true">${r.i}</span>
                            <span class="dash-row-t">${r.t}</span>
                            <span class="dash-row-go" aria-hidden="true">›</span>
                        </button>`).join('')}
                        ${(DASH_ROWS[t.key] || []).some(r => r.fold) ? `
                        <button type="button" class="dash-row dash-row--more" data-fold="${t.key}">
                            <span class="dash-row-i" aria-hidden="true">⌄</span>
                            <span class="dash-row-t">Ещё три: сны, сказки, гормоны</span>
                        </button>` : ''}
                    </div>
                    <!-- «Вы на этом остановились» — заполняется из того, что
                         человек уже начал (план навыка, цели, привычки). Пусто
                         — блок не показывается: выдумывать здесь нечего. -->
                    <div class="dash-cont" data-cont="${t.key}" hidden></div>
                    ${t.key === 'psychologist' ? `<!-- Лента «О чём спрашивают Фреди» стоит НАД кнопкой голоса.
                     Её убрали вместе с разведением на три экрана (#1669), и
                     17.09.2026 владелец связал это с падением доли «открыл →
                     написал»: у кампании fredi_ai_exact она упала с 51 % до
                     12 % за сутки. Человек, пришедший с рекламы, не знает, о
                     чём вообще говорить, — чужие вопросы дают ему пример и
                     разрешение. Лента свёрнута в одну строку: кому нужно —
                     раскроет, остальным не мешает. Строка — button, а не div,
                     иначе её не открыть с клавиатуры и не озвучить читалкой. -->
                <div class="dash-live" id="dashLive">
                    <button type="button" class="dash-live-head dash-live-head--open" id="dashLiveToggle"
                            aria-expanded="true" aria-controls="dashLiveBody">
                        <span class="dash-live-mark" aria-hidden="true">?</span>
                        <span class="dash-live-title">О чём говорят с Фреди сейчас</span>
                        <span class="dash-live-now" id="dashLiveNow" hidden>
                            <i class="dash-live-dot"></i><b id="dashLiveCount"></b>
                        </span>
                        <span class="dash-live-chev" aria-hidden="true">⌄</span>
                    </button>
                    <div class="dash-live-view" id="dashLiveBody">
                        <ul class="dash-live-list" id="dashLiveList" aria-live="off"></ul>
                    </div>
                </div>
                <div class="voice-card">
                    <button class="voice-record-btn-premium" id="mainVoiceBtn">
                        <span class="voice-icon">🎤</span>
                        <span class="voice-text">${modeConfig.voicePrompt}</span>
                    </button>
                    <div style="text-align:center;font-size:11px;color:var(--text-secondary);margin-top:8px">🎙️ Нажмите и удерживайте для записи</div>
                </div>
                <div class="dash-composer">
                    <!-- Разделитель называет то, что идёт СЛЕДОМ: над ним
                         теперь кнопка голоса, поэтому «или напишите». -->
                    <div class="dash-composer-or"><span>или напишите</span></div>
                    <form class="dash-composer-row" id="dashComposerForm" autocomplete="off">
                        <input type="text" class="dash-composer-input" id="dashComposerInput"
                               placeholder="Напишите, что беспокоит…" maxlength="2000" autocomplete="off">
                        <button type="submit" class="dash-composer-send" id="dashComposerSend" aria-label="Отправить">↑</button>
                    </form>
                </div>` : `
                    <button type="button" class="dash-tochat" data-goto="psychologist">
                        <span aria-hidden="true">💬</span>Поговорить с Фреди
                        <span class="dash-tochat-go">на экране «Психолог» →</span>
                    </button>`}
                </section>`).join('')}
            </div>

            <!-- Скроллящийся поток сообщений диалога. -->
            <div class="dashboard-chat-stream" id="dashChatStream"></div>
            </div>
        </div>
    `;

    // Широкий экран: виджет «Сегодня» и быстрые действия — в правую колонку.
    // На мобильном порядок остаётся прежним (обёртки схлопнуты display:contents).
    try {
        if (window.matchMedia && window.matchMedia('(min-width: 1100px)').matches) {
            const side = container.querySelector('.dash-side');
            const today = container.querySelector('#todayMount');
            if (side && today) side.prepend(today);
        }
    } catch (e) {}

    // Виджет «Сегодня» монтируется после вставки разметки дашборда
    try { window.FrediToday && window.FrediToday.mount(); } catch (e) {}

    // Загружаем статус профиля
    getUserStatus().then(status => {
        const isAnon = !status.has_profile;

        // Инструментирование: статус резолвнут — трекаем сегмент пользователя.
        // Это то, что покажет реальную пропорцию anon vs has_profile в трафике.
        try {
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('dashboard_status_resolved', {
                    has_profile: !!status.has_profile,
                    test_completed: !!status.test_completed
                });
            }
        } catch {}

        const badge  = document.getElementById('profileBadge');
        const codeEl = document.getElementById('profileCode');
        const statusEl = document.getElementById('profileStatus');
        if (status.has_profile && status.profile_code) {
            // Сначала показываем код (быстро, синхронно), затем подменяем
            // на архетип — для этого нужно вытянуть perception_type из
            // /api/get-profile, которого нет в /api/user-status.
            if (codeEl) codeEl.textContent = status.profile_code;
            if (statusEl) statusEl.textContent = 'ваш психотип';
            if (badge) { badge.hidden = false; badge.classList.remove('profile-badge--cta'); }
            apiCall(`/api/get-profile/${CONFIG.USER_ID}`).then(data => {
                const archetype = _computeArchetype(data?.profile?.perception_type, status.profile_code);
                if (archetype) {
                    if (codeEl) {
                        // Эмодзи архетипа вернулся по просьбе владельца
                        // 15.09.2026: без него строка «Прагматичный
                        // наставник / ваш архетип» выглядит служебной
                        // подписью, а не тем, что человек про себя узнал.
                        codeEl.textContent = archetype;
                        codeEl.title = status.profile_code;
                        // Размер задаёт CSS: в полосе бейдж стоит в одну
                        // строку, и пятнадцатый кегль ломал её на две —
                        // «Прагматичный / наставник», полоса вырастала
                        // со 112 пикселей до 161.
                    }
                    if (statusEl) statusEl.textContent = 'ваш архетип';
                }
            }).catch(() => {});
            // Тест пройден — рядом с архетипом появляется дверь обратно в
            // разбор. Разбор длинный, за один заход его не дочитывают, а
            // вернуться было некуда: экран жил только в памяти текущего
            // прохождения, и увидеть его снова можно было, лишь пройдя тест
            // заново.
            const resBanner = document.getElementById('profileOpenBtn');
            if (resBanner) {
                resBanner.hidden = false;
                resBanner.onclick = async () => {
                    try {
                        if (window.FrediTracker?.track) {
                            window.FrediTracker.track('dashboard_cta_clicked', { cta: 'result_banner' });
                        }
                        if (typeof window.ym === 'function') {
                            [108965607, 108138656].forEach(c => {
                                try { window.ym(c, 'reachGoal', 'test_result_reopened'); } catch (e) {}
                            });
                        }
                    } catch {}
                    const ok = window.Test && typeof window.Test.showSavedResult === 'function'
                        ? await window.Test.showSavedResult()
                        : false;
                    // Профиля нет ни в браузере, ни на сервере — честно
                    // говорим об этом, а не показываем пустой экран.
                    if (!ok && typeof window.showToast === 'function') {
                        window.showToast('Разбор не нашёлся — попробуйте ещё раз', 'error');
                    }
                };
            }
        } else {
            // Профиля нет — бейдж архетипа показывать нечем, и его место
            // занимает приглашение пройти тест: раньше это был широкий
            // баннер под шапкой, теперь строка внутри полосы.
            if (badge) badge.hidden = true;
            _heroCta('Узнать свой психотип',
                     '15 минут — и Фреди отвечает под вас',
                     'Пройти →',
                     () => { try { startTest(); } catch (e) {} },
                     'test');
            // Приглушение сетки модулей и быстрых действий переехало в
            // styles.css: с 16.09.2026 низ экрана тише верха у всех, а не
            // только у анонима (цветовая иерархия дашборда). Инлайновая
            // прозрачность 0.62 поверх неё давала уже нечитаемый серый.
        }
    }).catch(() => {
        const statusEl = document.getElementById('profileStatus');
        if (statusEl) statusEl.textContent = 'нет профиля';
    });

    // ===== Шапка-полоса: строка приглашения =====
    //
    // До 16.09.2026 здесь же стояла тема прошлого разговора
    // (/api/chat/last-topic) с кнопкой «Продолжить». Владелец убрал её:
    // в полосе сходилось имя, архетип, минуты и чужая строка разом, и
    // шапка переставала читаться как шапка. Вернуться в разговор можно
    // из окна переписки — оно помнит, на чём остановились.
    function _heroCta(was, text, go, onClick, kind) {
        const box = document.getElementById('heroCta');
        const wasEl = document.getElementById('heroCtaWas');
        const qEl = document.getElementById('heroCtaQ');
        const goEl = document.getElementById('heroCtaGo');
        if (!box || !qEl) return;
        wasEl.textContent = was;
        qEl.textContent = text;
        goEl.textContent = go;
        box.dataset.kind = kind || '';
        box.hidden = false;
        box.onclick = onClick;
        try {
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('hero_cta_shown', { kind: kind || '' });
            }
        } catch (e) {}
    }

    // Остаток бесплатных минут — в той же строке, где имя. Человек должен
    // видеть, сколько у него есть, до того как упрётся в стену: раньше он
    // узнавал об этом ровно в момент отказа.
    (function heroMinutes() {
        const el = document.getElementById('heroMins');
        if (!el || !window.FrediMeter || typeof window.FrediMeter.checkCanSend !== 'function') return;
        window.FrediMeter.checkCanSend().then(check => {
            if (!check) return;
            if (check.is_premium || check.has_subscription) {
                el.textContent = 'Premium';
                el.classList.add('hero-mins--prem');
                el.hidden = false;
                return;
            }
            const left = [check.remaining_trial_minutes, check.remaining_today_minutes]
                .filter(v => typeof v === 'number');
            if (!left.length) return;
            const m = Math.max(0, Math.floor(Math.min.apply(null, left)));
            const word = (m % 10 === 1 && m % 100 !== 11) ? 'минута'
                       : ([2, 3, 4].indexOf(m % 10) >= 0 && (m % 100 < 11 || m % 100 > 14)) ? 'минуты'
                       : 'минут';
            el.textContent = m + ' ' + word + ' сегодня';
            el.hidden = false;
        }).catch(() => {});
    })();

    // ===== Лента вопросов =====
    // Клик кладёт вопрос в поле и отдаёт человеку последний шаг: разговоры,
    // начатые автоотправкой, продолжаются в 12% случаев, начатые самим
    // человеком — в 56% (выгрузка 542 диалогов за 09–15.09.2026).
    // Вопросы приходят по одному, как сообщения в чате: новый снизу, старые
    // уезжают вверх. Бегущая строка читается как реклама и проскакивает
    // мимо; появление по одному человек дочитывает — и попадает на тот
    // вопрос, который про него.
    // Раскрытие ленты по нажатию на строку со знаком вопроса. Свёрнутая
    // лента — решение владельца 16.09.2026: раскрытой она занимала треть
    // первого экрана чужими вопросами ровно там, где человек должен
    // написать свой. Выбор запоминается на сессию: открывший её один раз
    // не должен открывать на каждом возврате к дашборду.
    // Подсказка «поле внизу» — прокрутка к полю и фокус. Скрывается, когда
    // поле и так видно: на широком экране и после того, как человек доехал
    // до низа, она превращается в шум.
    (function dashLedeHint() {
        const hint = document.getElementById('dashLedeHint');
        const input = document.getElementById('dashComposerInput');
        if (!hint || !input) return;
        // Поле видно — подсказка не нужна.
        const sync = () => {
            const b = input.getBoundingClientRect();
            hint.hidden = b.top > 0 && b.bottom < window.innerHeight;
        };
        hint.addEventListener('click', () => {
            try {
                if (window.FrediTracker?.track) window.FrediTracker.track('lede_hint_clicked', {});
            } catch (e) {}
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => {
                try { input.focus({ preventScroll: true }); } catch (e) {}
                // Плавная прокрутка кончается позже последнего события scroll,
                // и без этого вызова подсказка оставалась висеть над уже
                // видимым полем.
                sync();
            }, 420);
        });
        sync();
        window.addEventListener('scroll', sync, { passive: true });
        window.addEventListener('resize', sync, { passive: true });
    })();

    (function dashLiveFold() {
        const btn = document.getElementById('dashLiveToggle');
        const body = document.getElementById('dashLiveBody');
        if (!btn || !body) return;
        // По умолчанию РАСКРЫТА (решение владельца 17.09.2026). Свёрнутой
        // она была с 16.09 — тогда лента занимала треть экрана, — но за
        // сутки без неё доля «открыл → написал» у fredi_ai_exact упала с
        // 51 % до 12 %: человек с рекламы не знает, о чём говорить, и
        // пустое поле его останавливает. Свернуть по-прежнему можно, и
        // выбор запоминается на сессию: закрывший однажды не увидит её
        // снова до конца визита.
        let open = true;
        try {
            const saved = sessionStorage.getItem('fredi_live_open');
            if (saved !== null) open = saved === '1';
        } catch (e) {}
        const paint = () => {
            body.hidden = !open;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.classList.toggle('dash-live-head--open', open);
        };
        btn.addEventListener('click', () => {
            open = !open;
            try { sessionStorage.setItem('fredi_live_open', open ? '1' : '0'); } catch (e) {}
            paint();
            try {
                if (open && window.FrediTracker?.track) window.FrediTracker.track('dash_live_opened', {});
            } catch (e) {}
        });
        paint();
    })();

    (function dashLiveChat() {
        const list = document.getElementById('dashLiveList');
        if (!list) return;
        const calm = window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Не кнопка, а строка. Решение владельца 15.09.2026: подставлять
        // чужой вопрос в поле не надо — человек должен сформулировать свой.
        // Лента здесь затем, чтобы он увидел, что сюда ходят и с таким,
        // а не чтобы выбрал готовое из списка.
        const row = (item) => {
            const li = document.createElement('li');
            const div = document.createElement('div');
            div.className = 'dash-live-q';
            // Сначала подпись, потом вопрос (решение владельца 15.09.2026):
            // слева — кто спрашивает, справа — что спросил.
            if (item.who) {
                const who = document.createElement('span');
                who.className = 'dash-live-who';
                who.textContent = item.who;
                // Город — отдельным элементом: на узком экране он прячется,
                // иначе подпись отъедает у вопроса треть строки и тот
                // разваливается на четыре строки вместо двух.
                if (item.city) {
                    const city = document.createElement('span');
                    city.className = 'dash-live-city';
                    city.textContent = ', ' + item.city;
                    who.appendChild(city);
                }
                // Читалке отдавать нечего: подпись размыта и ничего не
                // сообщает — ни адреса, ни действия. Озвученная вслух, она
                // стала бы утверждением о конкретном человеке.
                who.setAttribute('aria-hidden', 'true');
                div.appendChild(who);
            }
            const t = document.createElement('span');
            t.className = 'dash-live-text';
            t.textContent = item.q;
            div.appendChild(t);
            li.appendChild(div);
            return li;
        };

        const hideBox = () => {
            const box = document.getElementById('dashLive');
            if (box) box.hidden = true;
        };

        // Порядок перемешивается на каждую загрузку. Вопросов сорок, а за
        // визит человек видит от четырёх до десятка: при фиксированном
        // порядке три четверти списка не показались бы никому никогда,
        // и каждый заходящий читал бы одно и то же.
        const pool = DASH_QUESTIONS.slice();
        for (let j = pool.length - 1; j > 0; j--) {
            const k = Math.floor(Math.random() * (j + 1));
            [pool[j], pool[k]] = [pool[k], pool[j]];
        }

        // Человеку, который не хочет движения, показываем список без анимации.
        // Не весь: сорок строк — это экран прокрутки вместо подсказки.
        if (calm) {
            pool.slice(0, 12).forEach(q => list.appendChild(row(q)));
            // Окно наружу нужно и здесь: без него openers.js ждёт ленту
            // впустую, а начатый разговор не гасит список.
            window.FrediLive = {
                lead: (items) => {
                    if (!Array.isArray(items)) return;
                    items.slice(0, 3).reverse().forEach((q, n) => {
                        if (typeof q === 'string' && q.trim())
                            list.insertBefore(row(Object.assign(
                                { q: q.trim() },
                                DASH_LEAD_WHO[n % DASH_LEAD_WHO.length])), list.firstChild);
                    });
                },
                stop: hideBox
            };
            return;
        }

        const MAX = 4;            // сколько строк держим в ленте
        let i = 0;
        // Стартуем с трёх, чтобы лента не выглядела пустой в первую секунду.
        for (; i < 3; i++) list.appendChild(row(pool[i]));

        // Очередь вне ротации: вопросы по курсу, с лекции которого человек
        // пришёл (openers.js). Они идут первыми и без подписи — это вопросы
        // из «Частых вопросов» лекции, а не чьи-то принесённые.
        const lead = [];
        let _leadSeen = 0;
        window.FrediLive = {
            lead: (items) => {
                if (!Array.isArray(items)) return;
                items.slice(0, 3).forEach((q, n) => {
                    if (typeof q === 'string' && q.trim())
                        lead.push(Object.assign(
                            { q: q.trim() },
                            DASH_LEAD_WHO[(_leadSeen + n) % DASH_LEAD_WHO.length]));
                });
                _leadSeen += items.length;
            },
            // Разговор начался — лента гаснет: чужие вопросы, уезжающие
            // вверх над собственной репликой, мешают её ждать.
            stop: () => {
                if (timer) { clearTimeout(timer); timer = null; }
                hideBox();
            }
        };

        const push = () => {
            let item;
            if (lead.length) item = lead.shift();
            else item = pool[i++ % pool.length];
            const li = row(item);
            li.classList.add('is-new');
            list.appendChild(li);
            while (list.children.length > MAX) list.removeChild(list.firstElementChild);
            // Класс снимаем после проигрыша — иначе анимация не повторится.
            setTimeout(() => li.classList.remove('is-new'), 700);
        };

        // Пауза между строками — ровно одна, две или три секунды, вразнобой
        // (решение владельца 15.09.2026). Непрерывный случай из промежутка
        // давал дробные 1,4 и 2,7 с: глаз этого не читает как «кто-то пишет»,
        // он видит ровное мельтешение. Целые секунды разной длины слышны как
        // ритм чужого набора — то быстро, то с заминкой.
        const PAUSES = [1000, 2000, 3000];
        const nextPause = () => PAUSES[Math.floor(Math.random() * PAUSES.length)];
        let timer = null;
        const tick = () => {
            push();
            timer = setTimeout(tick, nextPause());
        };
        timer = setTimeout(tick, 1600);

        // Наведение и фокус останавливают поток: человек читает строку, а
        // она уезжает из-под курсора.
        const view = list.closest('.dash-live-view');
        if (view) {
            const stop = () => { if (timer) { clearTimeout(timer); timer = null; } };
            const go = () => { if (!timer) timer = setTimeout(tick, nextPause()); };
            view.addEventListener('mouseenter', stop);
            view.addEventListener('mouseleave', go);
            view.addEventListener('focusin', stop);
            view.addEventListener('focusout', go);
        }
    })();

    // Счётчик «сколько человек здесь сейчас» — настоящее число визитов на
    // /fredi/ и /virtual-psychologist/ за последние минуты, из Метрики через
    // бэкенд. Если число недоступно, блок просто не показывается: выдумывать
    // его внутри приложения нельзя, человек здесь уже за реальным.
    (function dashLiveCounter() {
        const wrap = document.getElementById('dashLiveNow');
        const out = document.getElementById('dashLiveCount');
        if (!wrap || !out) return;
        const plural = n => {
            const d10 = n % 10, d100 = n % 100;
            if (d100 >= 11 && d100 <= 14) return 'человек';
            if (d10 === 1) return 'человек';
            if (d10 >= 2 && d10 <= 4) return 'человека';
            return 'человек';
        };
        fetch((CONFIG.API_BASE_URL || '') + '/api/metrika/online?section=fredi')
            .then(r => r.json())
            .then(d => {
                if (!d || !d.enabled || typeof d.online !== 'number' || d.online < 2) return;
                out.textContent = d.online + ' ' + plural(d.online) +
                    (d.window === 'hour' ? ' здесь за час' : ' сейчас здесь');
                wrap.hidden = false;
            })
            .catch(() => {});
    })();

    document.getElementById('profileBadge')?.addEventListener('click', async () => {
        try {
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('dashboard_cta_clicked', { cta: 'profile_badge' });
            }
        } catch {}
        const completed = await isTestCompleted();
        if (!completed) startTest();
        else handleShowProfile();
    });

    // Вкладки: переключают набор инструментов, а не режим ответа Фреди.
    // Режим выбирается в настройках — здесь его не трогаем.
    (function dashTabs() {
        const tabs = document.querySelectorAll('.dash-tab[data-pane]');
        const panes = document.querySelectorAll('.dash-pane[data-pane]');
        if (!tabs.length || !panes.length) return;
        const KEYS = ['coach', 'psychologist', 'trainer'];

        const show = (key, how) => {
            if (KEYS.indexOf(key) === -1) return;
            tabs.forEach(t => {
                const on = t.dataset.pane === key;
                t.classList.toggle('dash-tab--on', on);
                t.setAttribute('aria-selected', String(on));
            });
            panes.forEach(pn => {
                const on = pn.dataset.pane === key;
                pn.classList.toggle('dash-pane--on', on);
                pn.hidden = !on;
            });
            try { sessionStorage.setItem('fredi_dash_pane', key); } catch (e) {}
            try { window.FrediTracker?.track('dash_pane_opened', { pane: key, how: how || 'tab' }); } catch (e) {}
        };

        tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.pane, 'tab')));
        document.querySelectorAll('[data-goto]').forEach(b =>
            b.addEventListener('click', () => show(b.dataset.goto, 'button')));

        // Свайп по горизонтали. Порог 60 пикселей и требование, чтобы
        // горизонталь была вдвое длиннее вертикали: иначе обычная прокрутка
        // пальцем по диагонали перелистывала бы экран.
        const box = document.getElementById('dashPanes');
        if (box) {
            let x0 = 0, y0 = 0, live = false;
            box.addEventListener('touchstart', e => {
                if (e.touches.length !== 1) { live = false; return; }
                x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; live = true;
            }, { passive: true });
            box.addEventListener('touchend', e => {
                if (!live) return;
                live = false;
                const t = e.changedTouches && e.changedTouches[0];
                if (!t) return;
                const dx = t.clientX - x0, dy = t.clientY - y0;
                if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
                const cur = KEYS.indexOf(document.querySelector('.dash-pane--on')?.dataset.pane || 'psychologist');
                const next = dx < 0 ? cur + 1 : cur - 1;
                if (next < 0 || next >= KEYS.length) return;
                show(KEYS[next], 'swipe');
            }, { passive: true });
        }

        // Раскрытие свёрнутого хвоста списка.
        document.querySelectorAll('.dash-row--more[data-fold]').forEach(btn => {
            btn.addEventListener('click', () => {
                const pane = document.querySelector('.dash-pane[data-pane="' + btn.dataset.fold + '"]');
                if (!pane) return;
                pane.querySelectorAll('.dash-row--fold').forEach(r => { r.hidden = false; });
                btn.remove();
            });
        });

        // Вкладка держится в пределах сессии: человек, ушедший в тренажёр и
        // вернувшийся назад, попадает туда же, откуда уходил.
        let saved = null;
        try { saved = sessionStorage.getItem('fredi_dash_pane'); } catch (e) {}
        if (saved && saved !== 'psychologist') show(saved, 'restore');
    })();

    // «Вы на этом остановились» — из того, что человек уже начал. Ничего не
    // начато — блок молчит: пустая карточка-приглашение здесь была бы просто
    // ещё одним баннером.
    (function dashContinue() {
        const uid = window.USER_ID || window.CONFIG?.USER_ID || '';
        const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
        const fill = (key, html) => {
            const box = document.querySelector('.dash-cont[data-cont="' + key + '"]');
            if (!box || !html) return;
            box.innerHTML = html;
            box.hidden = false;
        };
        const card = (title, icon, line, go, pct, cap) =>
            '<div class="dash-cont-h">Вы на этом остановились</div>'
            + '<div class="dash-cont-line"><span class="dash-cont-i" aria-hidden="true">' + icon + '</span>'
            + '<span class="dash-cont-t">' + line + '</span>'
            + '<span class="dash-cont-go">' + go + ' →</span></div>'
            + (pct ? '<div class="dash-cont-bar"><span style="width:' + pct + '%"></span></div>' : '')
            + (cap ? '<div class="dash-cont-cap">' + cap + '</div>' : '');

        const plan = read('sc_plan_' + uid) || read('trainer_skill_' + uid);
        if (plan && plan.skillName) {
            const done = (plan.daysDone || []).length;
            const total = (plan.plan && plan.plan.length) || 21;
            fill('trainer', card('skill', '🎯', 'Навык: ' + plan.skillName, 'Продолжить',
                Math.min(100, Math.round(100 * done / total)),
                done + ' ' + (done === 1 ? 'день' : 'дней') + ' из ' + total));
        }

        const goals = read('saved_goals') || [];
        const habits = read('hab_habits_' + uid) || [];
        if (goals.length) {
            const g = goals[goals.length - 1];
            fill('coach', card('goal', '🎯', 'Цель: «' + (g.name || 'без названия') + '»', 'Продолжить', 0, ''));
        } else if (habits.length) {
            fill('coach', card('habit', '🔄', 'Привычка: «' + (habits[0].name || 'без названия') + '»', 'Продолжить', 0, ''));
        }

        // Вкладка «Психолог»: карточку «семь дней по теме» рисует и
        // обслуживает weekplan.js (кнопка «Сделал», ссылка на лекцию).
        try { window.FrediWeekPlan && window.FrediWeekPlan.refreshCard(); } catch (e) {}

        document.querySelectorAll('.dash-cont').forEach(box => {
            box.addEventListener('click', () => {
                const key = box.dataset.cont;
                if (key === 'psychologist' || box.dataset.wk) return;
                if (key === 'trainer') {
                    if (typeof showSkillChoiceScreen === 'function') showSkillChoiceScreen();
                    else { const sc = document.createElement('script'); sc.src = 'skill_choice.js';
                           sc.onload = () => { if (typeof showSkillChoiceScreen === 'function') showSkillChoiceScreen(); };
                           document.head.appendChild(sc); }
                } else if (goals.length) {
                    if (typeof showGoalsScreen === 'function') showGoalsScreen();
                    else { const sc = document.createElement('script'); sc.src = 'goals.js';
                           sc.onload = () => { if (typeof showGoalsScreen === 'function') showGoalsScreen(); };
                           document.head.appendChild(sc); }
                } else {
                    if (typeof showHabitsScreen === 'function') showHabitsScreen();
                    else { const sc = document.createElement('script'); sc.src = 'habits.js';
                           sc.onload = () => { if (typeof showHabitsScreen === 'function') showHabitsScreen(); };
                           document.head.appendChild(sc); }
                }
            });
        });
    })();

    document.getElementById('sosStrip')?.addEventListener('click', () => {
        try { window.FrediTracker?.track('dashboard_cta_clicked', { cta: 'sos' }); } catch {}
        if (typeof window.showSosScreen === 'function') { window.showSosScreen(); return; }
        const s = document.createElement('script');
        s.src = 'sos.js';
        s.onload = () => { if (typeof window.showSosScreen === 'function') window.showSosScreen(); };
        document.head.appendChild(s);
    });

    document.querySelectorAll('.module-card').forEach(card => {
        card.addEventListener('click', () => {
            const moduleId = card.dataset.module;
            try {
                if (window.FrediTracker?.track) {
                    window.FrediTracker.track('dashboard_cta_clicked', {
                        cta: 'module_card',
                        module: moduleId
                    });
                }
            } catch {}
            const _load = (src, fn) => { if (typeof fn==='function') { fn(); } else { const s=document.createElement('script'); s.src=src; s.onload=()=>{ if(typeof fn==='function') fn(); }; s.onerror=()=>{showToast('Не удалось загрузить модуль','error');}; document.head.appendChild(s); } };
            const moduleHandlers = {
                analysis:   () => { if (typeof openAnalysisScreen==='function') openAnalysisScreen(); else _load('analysis.js', window.openAnalysisScreen); },
                goals:      () => { if (typeof showGoalsScreen==='function') showGoalsScreen(); else { const s=document.createElement('script');s.src='goals.js';s.onload=()=>{if(typeof showGoalsScreen==='function')showGoalsScreen();};document.head.appendChild(s); } },
                habits:     () => { if (typeof showHabitsScreen==='function') showHabitsScreen(); else { const s=document.createElement('script');s.src='habits.js';s.onload=()=>{if(typeof showHabitsScreen==='function')showHabitsScreen();};document.head.appendChild(s); } },
                motivation: () => { if (typeof showMotivationScreen==='function') showMotivationScreen(); else { const s=document.createElement('script');s.src='motivation.js';s.onload=()=>{if(typeof showMotivationScreen==='function')showMotivationScreen();};document.head.appendChild(s); } },
                strategy:   () => { if (typeof showStrategyScreen==='function') showStrategyScreen(); else { const s=document.createElement('script');s.src='strategy.js';s.onload=()=>{if(typeof showStrategyScreen==='function')showStrategyScreen();};document.head.appendChild(s); } },
                challenges:       () => showToast('Челленджи — скоро', 'info'),
                skill_diagnosis:  () => { if (typeof showSkillDiagnosisScreen==='function') showSkillDiagnosisScreen(); else { const s=document.createElement('script');s.src='skill_diagnosis.js';s.onload=()=>{if(typeof showSkillDiagnosisScreen==='function')showSkillDiagnosisScreen();};document.head.appendChild(s); } },
                skill_choice:     () => { if (typeof showSkillChoiceScreen==='function') showSkillChoiceScreen(); else { const s=document.createElement('script');s.src='skill_choice.js';s.onload=()=>{if(typeof showSkillChoiceScreen==='function')showSkillChoiceScreen();};document.head.appendChild(s); } },
                daily_training:   () => { if (typeof showDailyTrainingScreen==='function') showDailyTrainingScreen(); else { const s=document.createElement('script');s.src='daily_training.js';s.onload=()=>{if(typeof showDailyTrainingScreen==='function')showDailyTrainingScreen();};document.head.appendChild(s); } },
                progress:         () => { if (typeof showProgressScreen==='function') showProgressScreen(); else { const s=document.createElement('script');s.src='progress_tracker.js';s.onload=()=>{if(typeof showProgressScreen==='function')showProgressScreen();};document.head.appendChild(s); } },
                emotions:   () => { if (typeof showEmotionsScreen==='function') showEmotionsScreen(); else { const s=document.createElement('script');s.src='emotions.js';s.onload=()=>{if(typeof showEmotionsScreen==='function')showEmotionsScreen();};document.head.appendChild(s); } },
                trauma:     () => { if (typeof showHealingScreen==='function') showHealingScreen(); else { const s=document.createElement('script');s.src='healing.js';s.onload=()=>{if(typeof showHealingScreen==='function')showHealingScreen();};document.head.appendChild(s); } },
                relations:  () => { if (typeof showRelationshipsScreen==='function') showRelationshipsScreen(); else { const s=document.createElement('script');s.src='relationships.js';s.onload=()=>{if(typeof showRelationshipsScreen==='function')showRelationshipsScreen();};document.head.appendChild(s); } }
            };
            const name = card.querySelector('.module-name')?.textContent;
            if (moduleHandlers[moduleId]) moduleHandlers[moduleId]();
            else showToast(`Модуль "${name}" — скоро будет доступен`, 'info');
        });
    });

    document.querySelectorAll('.quick-action').forEach(action => {
        action.addEventListener('click', async () => {
            const type = action.dataset.action;
            try {
                if (window.FrediTracker?.track) {
                    window.FrediTracker.track('dashboard_cta_clicked', {
                        cta: 'quick_action',
                        action: type
                    });
                }
            } catch {}
            const handlers = {
                profile: handleShowProfile,
                thoughts: handleShowThoughts,
                prompter: () => { if (typeof showPrompterScreen==='function') showPrompterScreen(); else { const s=document.createElement('script'); s.src='prompter.js'; s.onload=()=>{ if(typeof showPrompterScreen==='function') showPrompterScreen(); }; document.head.appendChild(s); } },
                newThought: handleShowNewThought,
                weekend: () => { if (typeof showWeekendScreen === 'function') showWeekendScreen(); else { const s=document.createElement('script');s.src='weekend.js';s.onload=()=>{if(typeof showWeekendScreen==='function')showWeekendScreen();};document.head.appendChild(s); } },
                goals: () => { if (typeof showGoalsScreen === "function") showGoalsScreen(); else { showToast("🎯 Загрузка...", "info"); const s = document.createElement("script"); s.src = "goals.js"; s.onload = () => { if (typeof showGoalsScreen === "function") showGoalsScreen(); }; document.head.appendChild(s); } },
                questions: handleShowQuestions,
                brand: () => { if (typeof showPersonalBrandScreen === "function") showPersonalBrandScreen(); else { showToast("🏆 Загрузка...", "info"); const s = document.createElement("script"); s.src = "brand.js"; s.onload = () => { if (typeof showPersonalBrandScreen === "function") showPersonalBrandScreen(); }; document.head.appendChild(s); } },
                doubles: handleShowDoubles,
                interests: () => { if (typeof showInterestsScreen === 'function') showInterestsScreen(); else { showToast('🎯 Загрузка...', 'info'); const s = document.createElement('script'); s.src = 'interests.js'; s.onload = () => { if (typeof showInterestsScreen === 'function') showInterestsScreen(); }; document.head.appendChild(s); } },
                hormones: () => { if (typeof showHormonesScreen==='function') showHormonesScreen(); else { const s=document.createElement('script');s.src='hormones.js';s.onload=()=>{if(typeof showHormonesScreen==='function')showHormonesScreen();};document.head.appendChild(s); } },
                // Дубли пунктов левого меню в быстрых действиях (та же навигация).
                kontur: () => { if (typeof showKonturScreen==='function') showKonturScreen(); else { const s=document.createElement('script');s.src='kontur.js';s.onload=()=>{if(typeof showKonturScreen==='function')showKonturScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } },
                tales: () => { if (typeof showTalesScreen==='function') showTalesScreen(); else { const s=document.createElement('script');s.src='tales.js';s.onload=()=>{if(typeof showTalesScreen==='function')showTalesScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } },
                dreams: () => { if (typeof showDreamsScreen==='function') showDreamsScreen(); else { const s=document.createElement('script');s.src='dreams.js';s.onload=()=>{if(typeof showDreamsScreen==='function')showDreamsScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } },
                esoterica: () => { if (typeof showEsotericaScreen==='function') showEsotericaScreen(); else { const s=document.createElement('script');s.src='esoterica.js';s.onload=()=>{if(typeof showEsotericaScreen==='function')showEsotericaScreen();};s.onerror=()=>{showToast('Не удалось загрузить модуль','error');};document.head.appendChild(s); } },
                habits: () => { if (typeof showHabitsScreen === 'function') showHabitsScreen(); else { showToast('🔄 Загрузка...', 'info'); const s = document.createElement('script'); s.src = 'habits.js'; s.onload = () => { if (typeof showHabitsScreen === 'function') showHabitsScreen(); }; document.head.appendChild(s); } },
                motivation: () => { if (typeof showMotivationScreen === 'function') showMotivationScreen(); else { showToast('🔥 Загрузка...', 'info'); const s = document.createElement('script'); s.src = 'motivation.js'; s.onload = () => { if (typeof showMotivationScreen === 'function') showMotivationScreen(); }; document.head.appendChild(s); } },
                strategy: () => { if (typeof showStrategyScreen === 'function') showStrategyScreen(); else { showToast('🗺️ Загрузка...', 'info'); const s = document.createElement('script'); s.src = 'strategy.js'; s.onload = () => { if (typeof showStrategyScreen === 'function') showStrategyScreen(); }; document.head.appendChild(s); } },
                // Строки новых экранов: раньше эти входы были только в левом меню.
                sos: () => { if (typeof window.showSosScreen === 'function') window.showSosScreen(); else { const s = document.createElement('script'); s.src = 'sos.js'; s.onload = () => { if (typeof window.showSosScreen === 'function') window.showSosScreen(); }; document.head.appendChild(s); } },
                diary: () => { if (typeof showDiaryScreen === 'function') showDiaryScreen(); else { const s = document.createElement('script'); s.src = 'diary.js'; s.onload = () => { if (typeof showDiaryScreen === 'function') showDiaryScreen(); }; s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); }; document.head.appendChild(s); } },
                practices: () => { if (typeof showPracticesScreen === 'function') showPracticesScreen(); else { const s = document.createElement('script'); s.src = 'practices.js'; s.onload = () => { if (typeof showPracticesScreen === 'function') showPracticesScreen(); }; s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); }; document.head.appendChild(s); } },
                hypnosis: () => { if (typeof showHypnosisScreen === 'function') showHypnosisScreen(); else { const s = document.createElement('script'); s.src = 'hypnosis.js'; s.onload = () => { if (typeof showHypnosisScreen === 'function') showHypnosisScreen(); }; s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); }; document.head.appendChild(s); } },
                anchors: () => { if (typeof showAnchorsScreen === 'function') showAnchorsScreen(); else { const s = document.createElement('script'); s.src = 'anchors.js'; s.onload = () => { if (typeof showAnchorsScreen === 'function') showAnchorsScreen(); }; s.onerror = () => { showToast('Не удалось загрузить модуль', 'error'); }; document.head.appendChild(s); } }
            };
            if (handlers[type]) await handlers[type]();
        });
    });

    const voiceBtn = document.getElementById('mainVoiceBtn');
    if (voiceBtn && voiceManager) setupVoiceButton(voiceBtn);

    setupDashComposer();


    // === Анонс модуля «Ритуал» ===
    // NEW-бейдж на пункте меню «Эзотерика» — пока пользователь не открыл
    // ритуал хотя бы раз.
    try {
        // NEW-бейдж анонса «Ритуал» убран — прячем всегда.
        var navBadge = document.getElementById('navEsotericaBadge');
        if (navBadge) navBadge.style.display = 'none';
    } catch (e) {}

    // Обработчик кликов по баннеру и кнопке "Попробовать"
    window.openRitualFromBanner = function () {
        try {
            localStorage.setItem('fredi_ritual_announce_seen_v1', '1');
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('ritual_banner_clicked', {});
            }
        } catch (e) {}
        // Открываем экран эзотерики на табе "ritual"
        if (typeof showEsotericaScreen === 'function') {
            showEsotericaScreen('ritual');
        } else {
            var s = document.createElement('script');
            s.src = 'esoterica.js';
            s.onload = function () {
                if (typeof showEsotericaScreen === 'function') showEsotericaScreen('ritual');
            };
            document.head.appendChild(s);
        }
    };
    document.getElementById('ritualBanner')?.addEventListener('click', function (e) {
        // Игнорируем клики по крестику-dismiss
        if (e.target.closest('#ritualBannerDismiss')) return;
        window.openRitualFromBanner();
    });
    document.getElementById('ritualBannerDismiss')?.addEventListener('click', function (e) {
        e.stopPropagation();
        try {
            localStorage.setItem('fredi_ritual_announce_seen_v1', '1');
            if (window.FrediTracker?.track) {
                window.FrediTracker.track('ritual_banner_dismissed', {});
            }
        } catch (er) {}
        var ban = document.getElementById('ritualBanner');
        if (ban) ban.style.display = 'none';
        var navBadge2 = document.getElementById('navEsotericaBadge');
        if (navBadge2) navBadge2.style.display = 'none';
    });
}

// ============================================
// МОБИЛЬНОЕ МЕНЮ
// ============================================

function initMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const chatsPanel = document.getElementById('chatsPanel');
    if (!mobileMenuBtn || !chatsPanel) return;

    // Привлекаем внимание новых юзеров к бутеру (☰): на мобильном они
    // часто не видят что навигация спрятана. Мигаем голубым пока юзер
    // первый раз не нажмёт.
    try {
        if (!localStorage.getItem('fredi_menu_clicked')) {
            mobileMenuBtn.classList.add('mobile-menu-btn--attention');
        }
    } catch (e) {}

    mobileMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        chatsPanel.classList.toggle('open');
        // После первого клика — снимаем мигание навсегда.
        try {
            if (!localStorage.getItem('fredi_menu_clicked')) {
                localStorage.setItem('fredi_menu_clicked', '1');
                mobileMenuBtn.classList.remove('mobile-menu-btn--attention');
                if (window.FrediTracker && window.FrediTracker.track) {
                    window.FrediTracker.track('mobile_menu_first_click', {});
                }
            }
        } catch (e) {}
    });

    // touchstart быстрее click на мобиле (нет 300мс задержки)
    document.addEventListener('touchstart', (e) => {
        if (chatsPanel.classList.contains('open')
            && !chatsPanel.contains(e.target)
            && !mobileMenuBtn.contains(e.target)) {
            chatsPanel.classList.remove('open');
        }
    }, { passive: true });

    // десктоп — обычный click, пропускаем touch-события
    document.addEventListener('click', (e) => {
        if (e.pointerType === 'touch') return;
        if (chatsPanel.classList.contains('open')
            && !chatsPanel.contains(e.target)
            && !mobileMenuBtn.contains(e.target)) {
            chatsPanel.classList.remove('open');
        }
    });

    // свайп влево — закрыть
    let touchStartX = 0;
    chatsPanel.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
    }, { passive: true });
    chatsPanel.addEventListener('touchend', (e) => {
        if (e.changedTouches[0].clientX - touchStartX < -50) {
            chatsPanel.classList.remove('open');
        }
    }, { passive: true });

    // Event delegation: клик по любой кнопке «◀️ НАЗАД» внутри модулей
    // гарантированно закрывает сайдбар, чтобы на мобиле ☰ снова была видна.
    document.addEventListener('click', (e) => {
        const backBtn = e.target?.closest?.('.back-btn');
        if (backBtn) chatsPanel.classList.remove('open');
    });
}

// ============================================
// ВЕРХНЕЕ МЕНЮ (три точки справа в шапке)
// ============================================

// Перехватываем событие PWA-установки как можно раньше, чтобы потом можно было вызвать prompt по клику
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window._frediInstallPrompt = e;
});

// ============================================
// КНОПКА ПОДЕЛИТЬСЯ ССЫЛКОЙ (встраиваемая версия, напр. Telegram-miniapp)
// ============================================
// ============================================
// БЕЙДЖ НЕПРОЧИТАННЫХ СООБЩЕНИЙ (запускаем при старте)
// ============================================
// Лениво подгружаем messages.js и сразу стартуем поллинг, чтобы цифра
// у пункта «Сообщения» в сайдбаре появлялась без захода на экран.
function initMessagesBadgePoller() {
    if (window._msBadgePollerStarted) return;
    window._msBadgePollerStarted = true;

    const start = () => {
        if (typeof window.initMessagesBadge === 'function') {
            try { window.initMessagesBadge(); } catch (e) { console.warn('initMessagesBadge failed:', e); }
        }
    };

    if (typeof window.initMessagesBadge === 'function') {
        start();
        return;
    }

    // Подгружаем messages.js в фоне
    const s = document.createElement('script');
    s.src = 'messages.js';
    s.async = true;
    s.onload = start;
    s.onerror = () => console.warn('messages.js load failed — badge poller inactive');
    document.head.appendChild(s);
}

function initShareBtn() {
    const btn = document.getElementById('shareBtn');
    if (!btn || btn._fShareInited) return;
    btn._fShareInited = true;

    btn.addEventListener('click', async () => {
        // Старый адрес на Render больше не отвечает: друг по ссылке попадал
        // в никуда. Ведём на приложение на сайте.
        const shareUrl = 'https://meysternlp.ru/fredi/';
        const data = {
            title: 'Фреди — виртуальный психолог',
            text: 'Попробуй Фреди — AI-психолог с голосом, толкованием снов и персональным профилем',
            url: shareUrl
        };
        // Нативный Web Share (мобильные + современный Safari/Chrome)
        if (navigator.share) {
            try {
                await navigator.share(data);
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return; // пользователь закрыл диалог — молча
                // иначе падаем в фолбэк
            }
        }
        // Фолбэк: копируем ссылку
        try {
            await navigator.clipboard.writeText(data.url);
            if (typeof showToast === 'function') showToast('🔗 Ссылка скопирована: ' + data.url, 'success');
        } catch {
            if (typeof showToast === 'function') showToast('Скопируй вручную: ' + data.url, 'info');
            else window.prompt('Ссылка для отправки:', data.url);
        }
    });
}

function initTopMenu() {
    const btn = document.getElementById('menuBtn');
    if (!btn || btn._fTopMenuInited) return;

    // Меню существует ТОЛЬКО на публичном сайте (meysternlp.ru / github.io).
    // Во встраиваемой версии/Telegram-miniapp — прячем кнопку.
    const host = (location.hostname || '').toLowerCase();
    const isPublicSite = host.endsWith('meysternlp.ru') || host.endsWith('github.io') || host === 'localhost' || host === '127.0.0.1';
    if (!isPublicSite) {
        btn.style.display = 'none';
        return;
    }
    btn._fTopMenuInited = true;

    // Стили вставляем один раз
    if (!document.getElementById('fredi-top-menu-styles')) {
        const s = document.createElement('style');
        s.id = 'fredi-top-menu-styles';
        s.textContent = `
            .fredi-top-menu {
                position: fixed;
                top: 58px;
                right: 12px;
                min-width: 240px;
                background: var(--surface, #1a1a1a);
                border: 1px solid rgba(224,224,224,0.14);
                border-radius: 14px;
                box-shadow: 0 12px 40px rgba(0,0,0,0.45);
                padding: 6px;
                z-index: 9000;
                opacity: 0;
                transform: translateY(-6px) scale(0.98);
                transition: opacity 0.14s ease, transform 0.14s ease;
                pointer-events: none;
            }
            .fredi-top-menu.is-open {
                opacity: 1;
                transform: translateY(0) scale(1);
                pointer-events: auto;
            }
            .fredi-top-menu-item {
                display: flex; align-items: center; gap: 10px;
                padding: 11px 12px;
                border-radius: 10px;
                font-size: 13px;
                color: var(--text-primary);
                cursor: pointer;
                font-family: inherit;
                background: transparent;
                border: none;
                width: 100%;
                text-align: left;
                transition: background 0.15s;
            }
            .fredi-top-menu-item:hover { background: rgba(224,224,224,0.08); }
            .fredi-top-menu-item:active { background: rgba(224,224,224,0.14); }
            .fredi-top-menu-ico { font-size: 18px; width: 22px; text-align: center; }
            [data-theme="light"] .fredi-top-menu {
                background: #FFFFFF;
                border-color: rgba(0,0,0,0.1);
                box-shadow: 0 12px 40px rgba(0,0,0,0.15);
            }
            [data-theme="light"] .fredi-top-menu-item:hover { background: rgba(0,0,0,0.05); }
        `;
        document.head.appendChild(s);
    }

    const menu = document.createElement('div');
    menu.className = 'fredi-top-menu';
    menu.id = 'frediTopMenu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = `
        <button class="fredi-top-menu-item" data-action="install" role="menuitem">
            <span class="fredi-top-menu-ico">📱</span>
            <span>Отправить ярлык на мой экран</span>
        </button>
        <button class="fredi-top-menu-item" data-action="workshop" role="menuitem">
            <span class="fredi-top-menu-ico">🏛️</span>
            <span>В мейстерскую</span>
        </button>
    `;
    document.body.appendChild(menu);

    const open  = () => menu.classList.add('is-open');
    const close = () => menu.classList.remove('is-open');
    const toggle = () => menu.classList.contains('is-open') ? close() : open();

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle();
    });

    menu.addEventListener('click', async (e) => {
        const item = e.target.closest('.fredi-top-menu-item');
        if (!item) return;
        const action = item.getAttribute('data-action');
        close();
        if (action === 'install') {
            const p = window._frediInstallPrompt;
            if (p && typeof p.prompt === 'function') {
                try {
                    p.prompt();
                    const choice = await p.userChoice;
                    if (typeof showToast === 'function') {
                        showToast(choice.outcome === 'accepted' ? '✅ Ярлык добавлен' : 'Установка отменена', 'info');
                    }
                    window._frediInstallPrompt = null;
                } catch (err) {
                    if (typeof showToast === 'function') showToast('Не удалось добавить ярлык', 'error');
                }
            } else {
                const ua = navigator.userAgent || '';
                const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
                if (typeof showToast === 'function') {
                    if (isIOS) {
                        showToast('В Safari нажмите «Поделиться» → «На экран «Домой»»', 'info');
                    } else {
                        showToast('Ярлык уже добавлен или недоступен в этом браузере', 'info');
                    }
                }
            }
        } else if (action === 'workshop') {
            window.open('https://meysternlp.ru/', '_blank', 'noopener');
        }
    });

    document.addEventListener('click', (e) => {
        if (!menu.classList.contains('is-open')) return;
        if (menu.contains(e.target) || btn.contains(e.target)) return;
        close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') close();
    });
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ ИМЕНИ (заменяем нативный prompt на inline-форму)
// ============================================

function showNamePrompt() {
    const container = document.getElementById('screenContainer');
    if (!container) return;

    container.innerHTML = `
        <div class="full-content-page" style="max-width:400px;margin:40px auto">
            <div class="content-header">
                <div class="content-emoji">👋</div>
                <h1 class="content-title">Привет!</h1>
            </div>
            <div class="content-body">
                <p style="margin-bottom:16px;color:var(--text-secondary)">Как мне к вам обращаться?</p>
                <input type="text" id="nameInput" placeholder="Ваше имя"
                    style="width:100%;padding:14px;border-radius:30px;border:1px solid rgba(224,224,224,0.2);background:rgba(224,224,224,0.05);color:white;font-size:16px;margin-bottom:12px">
                <button id="saveNameBtn" style="width:100%;padding:14px;border-radius:30px;border:none;background:linear-gradient(135deg,#ff6b3b,#ff3b3b);color:white;font-weight:600;font-size:16px;cursor:pointer">
                    ✅ Продолжить
                </button>
            </div>
        </div>
    `;

    const input = document.getElementById('nameInput');
    const btn = document.getElementById('saveNameBtn');

    const save = async () => {
        const name = input.value.trim();
        if (!name) { showToast('Введите имя', 'error'); return; }
        localStorage.setItem('fredi_user_name', name);
        const userNameEl = document.getElementById('userName');
        const avatarEl = document.getElementById('userMiniAvatar');
        if (userNameEl) userNameEl.textContent = name;
        if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();
        // Сохраняем имя на бэкенд для двойников и зеркал
        try {
            await apiCall('/api/save-context', {
                method: 'POST',
                body: JSON.stringify({ user_id: CONFIG.USER_ID, context: { name } })
            });
        } catch(e) { console.warn('Failed to save name to backend:', e); }
        renderDashboard();
    };

    btn.addEventListener('click', save);
    input.addEventListener('keypress', (e) => { if (e.key === 'Enter') save(); });
    input.focus();
}

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

async function init() {
    console.log('🚀 FREDI PREMIUM запущен. USER_ID:', CONFIG.USER_ID);

    // Делаем renderDashboard глобальной для test.js
    window.renderDashboard = renderDashboard;

    initMobileMenu();
    initTopMenu();
    initShareBtn();
    initMessagesBadgePoller();

    // Премиум-статус нужен до инициализации голосового менеджера —
    // без подписки диалог должен сразу пойти в базовом режиме.
    await loadPremiumStatus();
    console.log('💳 Premium status:', IS_PREMIUM);

    await initVoice();

    // Проверяем имя пользователя. Имя теперь спрашивает только login.js
    // (модалкой поверх дашборда), чтобы юзер не видел подряд два промпта.
    // Если имени нет — сразу рендерим дашборд; login.js поверх покажет свою.
    const userName = localStorage.getItem('fredi_user_name');
    if (userName) {
        const userNameEl = document.getElementById('userName');
        const avatarEl = document.getElementById('userMiniAvatar');
        if (userNameEl) userNameEl.textContent = userName;
        if (avatarEl) avatarEl.textContent = userName.charAt(0).toUpperCase();
    }
    renderDashboard();
    try { _entryDialog(); } catch (e) { console.warn('[Fredi] entry dialog', e); }

    // Обработчики пунктов меню
    document.querySelectorAll('.chat-item').forEach(item => {
        item.addEventListener('click', () => {
            const chat = item.dataset.chat;
            const actions = {
                fredi: renderDashboard,
                test: startTest,
                kontur: () => { if (typeof showKonturScreen==='function') showKonturScreen(); else { showToast('🧠 Загрузка модуля...', 'info'); const s=document.createElement('script'); s.src='kontur.js'; s.onload=()=>{ if(typeof showKonturScreen==='function') showKonturScreen(); }; s.onerror=()=>showToast('Не удалось загрузить модуль','error'); document.head.appendChild(s); } },
                messages: () => {
                    if (typeof showMessagesScreen === 'function') showMessagesScreen();
                    else { showToast('💬 Загрузка сообщений...', 'info'); const s = document.createElement('script'); s.src = 'messages.js'; s.onload = () => { if (typeof showMessagesScreen === 'function') showMessagesScreen(); }; document.head.appendChild(s); }
                },
                confinement: () => showConfinementModel(),
                practices: () => { if (typeof showPracticesScreen==='function') showPracticesScreen(); else { const s=document.createElement('script');s.src='practices.js';s.onload=()=>{if(typeof showPracticesScreen==='function')showPracticesScreen();};document.head.appendChild(s); } },
                hypnosis: () => { if (typeof showHypnosisScreen==='function') showHypnosisScreen(); else { const s=document.createElement('script');s.src='hypnosis.js';s.onload=()=>{if(typeof showHypnosisScreen==='function')showHypnosisScreen();};document.head.appendChild(s); } },
                diary: () => { if (typeof showDiaryScreen==='function') showDiaryScreen(); else { const s=document.createElement('script');s.src='diary.js';s.onload=()=>{if(typeof showDiaryScreen==='function')showDiaryScreen();};document.head.appendChild(s); } },
                berne: () => { if (typeof showBerneScreen==='function') showBerneScreen(); else { const s=document.createElement('script');s.src='berne.js';s.onload=()=>{if(typeof showBerneScreen==='function')showBerneScreen();};document.head.appendChild(s); } },
                tales: () => { if (typeof showTalesScreen==='function') showTalesScreen(); else { const s=document.createElement('script'); s.src='tales.js'; s.onload=()=>{ if(typeof showTalesScreen==='function') showTalesScreen(); }; document.head.appendChild(s); } },
                anchors: () => { if (typeof showAnchorsScreen==='function') showAnchorsScreen(); else { const s=document.createElement('script');s.src='anchors.js';s.onload=()=>{if(typeof showAnchorsScreen==='function')showAnchorsScreen();};document.head.appendChild(s); } },
                dreams: () => { if (typeof showDreamsScreen==='function') showDreamsScreen(); else { const s=document.createElement('script');s.src='dreams.js';s.onload=()=>{if(typeof showDreamsScreen==='function')showDreamsScreen();};document.head.appendChild(s); } },
                supervizor: () => { if (typeof showSupervizorScreen==='function') showSupervizorScreen(); else { const s=document.createElement('script');s.src='supervizor.js';s.onload=()=>{if(typeof showSupervizorScreen==='function')showSupervizorScreen();};document.head.appendChild(s); } },
                esoterica: () => { if (typeof showEsotericaScreen==='function') showEsotericaScreen(); else { const s=document.createElement('script');s.src='esoterica.js';s.onload=()=>{if(typeof showEsotericaScreen==='function')showEsotericaScreen();};document.head.appendChild(s); } },
                // Категория «Ещё»: перенесены из быстрых действий главной, чтобы разгрузить дашборд.
                doubles: () => handleShowDoubles(),
                brand: () => { if (typeof showPersonalBrandScreen==='function') showPersonalBrandScreen(); else { showToast('🏆 Загрузка...', 'info'); const s=document.createElement('script'); s.src='brand.js'; s.onload=()=>{ if(typeof showPersonalBrandScreen==='function') showPersonalBrandScreen(); }; document.head.appendChild(s); } },
                prompter: () => { if (typeof showPrompterScreen==='function') showPrompterScreen(); else { const s=document.createElement('script'); s.src='prompter.js'; s.onload=()=>{ if(typeof showPrompterScreen==='function') showPrompterScreen(); }; document.head.appendChild(s); } },
                weekend: () => { if (typeof showWeekendScreen==='function') showWeekendScreen(); else { const s=document.createElement('script'); s.src='weekend.js'; s.onload=()=>{ if(typeof showWeekendScreen==='function') showWeekendScreen(); }; document.head.appendChild(s); } },
                statistics: () => showStatistics(),
                lektorij: () => { window.location.href = '/blog/lektorij/'; },
                shop: () => { try { if (window.ym) ym(108138656, 'reachGoal', 'fredi_to_shop'); } catch (e) {} window.location.href = '/magazin/?from=fredi'; },
                persona: () => { try { if (window.ym) ym(108138656, 'reachGoal', 'fredi_to_chat'); } catch (e) {} window.location.href = '/chat/?from=fredi'; },
                mirrors: () => { if (typeof showMirrorsScreen==='function') showMirrorsScreen(); },
                settings: () => {
                    if (typeof showSettingsScreen === 'function') showSettingsScreen();
                    else { showToast('⚙️ Загрузка...', 'info'); const s=document.createElement('script'); s.src='settings.js'; s.onload=()=>{ if(typeof showSettingsScreen==='function') showSettingsScreen(); }; document.head.appendChild(s); }
                }
            };
            (actions[chat] || renderDashboard)();

            document.querySelectorAll('.chat-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            // Закрываем сайдбар всегда (не только на мобиле) — безопаснее,
            // чтобы ☰-кнопка не оставалась закрытой, если пользователь
            // открыл шторку и потом выбрал модуль с другим разрешением.
            document.getElementById('chatsPanel')?.classList.remove('open');
        });
    });

    // Микрофон здесь НЕ запрашиваем. Раньше через две секунды после
    // загрузки браузер спрашивал доступ поверх обязательной модалки
    // регистрации: человек ещё ничего не сказал и не выбирал голос, а
    // у него уже просят слушать — второй турникет за пять секунд.
    // Хуже другое: отказ в этот момент ставит браузерный «запрещено»
    // навсегда, и голос — главная платная возможность — потом не
    // включается без залезания в настройки сайта. Разрешение теперь
    // спрашивается при первом нажатии на кнопку голоса, где жест
    // пользователя уже есть и его дают куда охотнее.

    // Фикс: на мобильных input скроллится в видимую область при фокусе
    document.addEventListener('focusin', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            setTimeout(() => {
                e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 300);
        }
    });
}

document.addEventListener('DOMContentLoaded', init);

// ============================================
// A/B ВХОДА: окно разговора против дашборда.
//
// 03.10.2026, решение владельца: «тест, чтобы одним открывалось сразу
// диалоговое окно, а другим дашборд, посмотрим, как будет лучше».
// Плечо тянет жребием tracker.js (fredi_entry_ab) и пишет его в data
// каждого события, так что /api/analytics/daily?by=entry_ab делит по
// плечам первые сообщения, стену, клики и оплаты. Здесь — само плечо
// «dialog»: после отрисовки дашборда сразу открывается окно разговора
// (talk.js) с первой репликой Фреди. Окно не заводит ничего своего, оно
// переносит к себе ленту, поле ввода и микрофон дашборда, поэтому
// отправка, лимиты, стены и подсказка «вы из статьи» работают как
// обычно, а под свёрнутым окном дашборд остаётся целым: кнопка «—» в
// шапке окна и есть путь ко всем возможностям.
//
// Первая реплика — не .message: по пустой ленте openers.js решает,
// показывать ли подсказку про статью, а talk.js по появлению .message
// открывает окно сам. Это отдельный узел .talk-opening, оформленный как
// пузырь Фреди; история прошлых разговоров ложится выше него.
//
// Глубокие ссылки на игру (?m=), тариф (?sub=) и оплату (?checkout=1,
// #subscribe) плечо не трогает: там человек шёл не разговаривать.
// ============================================
function entryArm() {
    try {
        var v = localStorage.getItem('fredi_entry_ab');
        return (v === 'dialog' || v === 'dashboard') ? v : '';
    } catch (e) { return ''; }
}

function _entryOpening() {
    var inner = _getMessagesContainer();
    if (!inner || inner.querySelector('.talk-opening')) return;
    var name = (CONFIG.USER_NAME || '').trim();
    if (/^(друг|гость|user|аноним)$/i.test(name)) name = '';
    var el = document.createElement('div');
    el.className = 'talk-opening';
    el.textContent = (name ? name + ', я' : 'Я') + ' Фреди, психолог по методу Андрея Мейстера. ' +
        'Расскажите, что происходит, своими словами: с чего началось и что сейчас беспокоит сильнее всего. ' +
        'Выслушаю и помогу разобраться.';
    inner.appendChild(el);
}

function _entryDialog() {
    if (entryArm() !== 'dialog') return;
    try {
        var sp = new URLSearchParams(location.search);
        if (sp.get('m') || sp.get('sub') || sp.get('checkout') === '1') return;
    } catch (e) {}
    if (location.hash === '#subscribe') return;
    var go = function () {
        var tries = 0;
        var iv = setInterval(function () {
            tries++;
            var ready = window.FrediTalk && typeof window.FrediTalk.open === 'function'
                && document.getElementById('dashChatStream') && document.querySelector('.dash-composer');
            if (!ready) { if (tries > 40) clearInterval(iv); return; }
            clearInterval(iv);
            // Ушли с дашборда (тест, игра) или окно уже открыто — не лезем.
            if (!document.querySelector('.dashboard-container')) return;
            if (window.FrediTalk.isOpen()) return;
            _entryOpening();
            window.FrediTalk.open('entry');
            try {
                if (window.FrediTracker && window.FrediTracker.track) {
                    window.FrediTracker.track('entry_dialog_opened', {});
                }
            } catch (e) {}
        }, 150);
    };
    if (window.authReady && typeof window.authReady.then === 'function') {
        window.authReady.then(go).catch(go);
    } else {
        setTimeout(go, 600);
    }
}


// ============================================================
// Welcome voice — голосовое приветствие Фреди при ПЕРВОЙ
// регистрации.
// Триггер: login.js ставит localStorage.fredi_welcome_pending = 1
// после успешного /api/auth/register, потом перезагружает страницу.
// Сюда (на DOMContentLoaded) попадаем уже под новым user_id — через
// 3 сек играем /fredi/sounds/welcome.mp3 (хардкод-приветствие,
// одно на всех).
// Защита от повтора: localStorage.fredi_welcome_played после play.
// Если autoplay браузер заблокирует — silent fail (played НЕ
// ставится, попробуем при следующем register, маловероятно).
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
    try {
        if (!localStorage.getItem('fredi_welcome_pending')) return;
        // pending снимаем сразу — даже если play упадёт, не зацикливаемся
        localStorage.removeItem('fredi_welcome_pending');
        if (localStorage.getItem('fredi_welcome_played')) return;
    } catch (e) { return; }

    setTimeout(function() {
        // Беззвучный режим (sound.js): приветствие не проигрываем. Оно
        // звучит один раз после регистрации — ровно тот момент, когда
        // неожиданный голос из динамика дороже всего стоит.
        if (window.FrediSound && window.FrediSound.isOff()) return;
        var audio = new Audio('/fredi/sounds/welcome.mp3');
        audio.volume = 0.85;
        var toast = document.getElementById('toastMessage');
        var toastText = document.getElementById('toastText');
        var toastClose = document.getElementById('toastClose');

        var hide = function() {
            if (toast) toast.classList.remove('visible');
        };
        var stop = function() {
            try { audio.pause(); } catch (e) {}
            hide();
        };

        if (toast && toastText) {
            toastText.textContent = '🔊 Фреди говорит...';
            toast.classList.add('visible');
            if (toastClose) toastClose.onclick = stop;
        }

        audio.onended = hide;
        audio.onerror = function() {
            console.warn('[Fredi] welcome.mp3 not loaded — skipping');
            hide();
        };

        audio.play().then(function() {
            try { localStorage.setItem('fredi_welcome_played', '1'); } catch (e) {}
        }).catch(function(e) {
            console.warn('[Fredi] welcome autoplay blocked:', e);
            hide();
        });
    }, 3000);
});


// ============================================================
// Messenger warnings toast — показывается при первом заходе,
// если юзер выбрал получать утренние skill-задания в Telegram/MAX,
// но бот ещё не запущен (нет записи в fredi_messenger_links).
// Один раз dismissed → больше не показываем для этого type.
// Реальную проверку делает backend GET /api/user/messenger-warnings.
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
    try {
        var uid = window.USER_ID;
        if (!uid) return;
        var API = window.API_BASE_URL;
        if (!API) return;

        // Не показываем сразу — даём странице прорисоваться, и
        // не конфликтуем с welcome-voice toast (тот тоже на 3 сек).
        setTimeout(async function() {
            try {
                var dismissed = {};
                try { dismissed = JSON.parse(localStorage.getItem('fredi_warnings_dismissed') || '{}'); } catch (e) {}

                var resp = await fetch(API + '/api/user/messenger-warnings?user_id=' + encodeURIComponent(uid));
                if (!resp.ok) return;
                var data = await resp.json();
                var warnings = (data && data.warnings) || [];
                if (!warnings.length) return;

                // Берём первое не-dismissed
                var w = null;
                for (var i = 0; i < warnings.length; i++) {
                    if (!dismissed[warnings[i].type]) { w = warnings[i]; break; }
                }
                if (!w) return;

                var toast = document.getElementById('toastMessage');
                var toastText = document.getElementById('toastText');
                var toastClose = document.getElementById('toastClose');
                if (!toast || !toastText) return;

                // Если welcome-voice toast ещё открыт — подождём
                if (toast.classList.contains('visible')) {
                    setTimeout(arguments.callee, 8000);
                    return;
                }

                // Безопасный экранировщик
                function esc(s) {
                    return String(s || '')
                        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
                }

                var html =
                    '<div style="font-weight:600;margin-bottom:4px">' + esc(w.title) + '</div>' +
                    '<div style="font-size:12px;line-height:1.4;margin-bottom:8px">' + esc(w.text) + '</div>';
                if (w.action_url && w.action_label) {
                    html += '<a href="' + esc(w.action_url) + '" target="_blank" rel="noopener" ' +
                        'style="display:inline-block;padding:6px 14px;border-radius:8px;' +
                        'background:#0088cc;color:#fff;text-decoration:none;font-size:12px;font-weight:600">' +
                        esc(w.action_label) + '</a>';
                }
                toastText.innerHTML = html;
                toast.classList.add('visible');

                if (toastClose) {
                    toastClose.onclick = function() {
                        toast.classList.remove('visible');
                        dismissed[w.type] = Date.now();
                        try { localStorage.setItem('fredi_warnings_dismissed', JSON.stringify(dismissed)); } catch (e) {}
                    };
                }
                // Авто-скрытие через 30 сек (но без dismiss-флага — если
                // юзер не успел прочитать, покажем ещё раз при следующем заходе)
                setTimeout(function() {
                    if (toast.classList.contains('visible')) toast.classList.remove('visible');
                }, 30000);
            } catch (e) {
                console.warn('[Fredi] messenger-warnings:', e);
            }
        }, 8000); // через 8 сек после загрузки страницы — после welcome voice
    } catch (e) {}
});

// ============================================
// ОТВЕТ ИЗ ПИСЬМА ТРЕТЬЕГО ДНЯ: /fredi/?why=<код>
// Четыре ссылки «что остановило от подписки» в письме (backend/free_tier.py).
// Клик по ссылке — событие sub_why_not с источником mail_d3.
// ============================================
(function () {
    try {
        var why = new URLSearchParams(location.search).get('why');
        if (!why || !/^[a-z_]{2,20}$/.test(why)) return;
        var send = function () {
            try {
                if (window.FrediTracker && window.FrediTracker.track) {
                    window.FrediTracker.track('sub_why_not', { reason: why, source: 'mail_d3' });
                }
                if (typeof ym === 'function') ym(108965607, 'reachGoal', 'sub_why_not');
            } catch (e) {}
        };
        if (window.authReady && typeof window.authReady.then === 'function') {
            window.authReady.then(send).catch(send);
        } else {
            setTimeout(send, 2000);
        }
    } catch (e) {}
})();

// ============================================
// DEEP-LINK НА ПОДПИСКУ: /fredi/?sub=<тема>&from=<страница сайта>
// Кнопка «Попробовать 3 дня — 69 ₽» в блоке подписки на результатах
// тестов и в популярных статьях (tools/link_premium.py). Открывает
// карточку с тем, что даёт подписка, и кнопкой оплаты — сразу, не дожидаясь
// стены минут. Без параметра ничего не меняется.
// ============================================
(function () {
    try {
        var sp = new URLSearchParams(location.search);
        var sub = sp.get('sub');
        if (!sub) return;
        var from = sp.get('from') || '';
        var open = function () {
            var go = function () {
                try {
                    if (window.FrediMeter && typeof window.FrediMeter.showSiteOffer === 'function') {
                        window.FrediMeter.showSiteOffer(sub, from);
                    }
                } catch (e) { console.warn('[Fredi] sub deep-link', e); }
            };
            setTimeout(go, 900);
        };
        if (window.authReady && typeof window.authReady.then === 'function') {
            window.authReady.then(open).catch(open);
        } else {
            setTimeout(open, 1800);
        }
    } catch (e) {}
})();

// ============================================
// DEEP-LINK НА МОДУЛЬ: /fredi/?m=kontur
// Позволяет вести из статьи/поста прямо в модуль, минуя поиск в меню.
// ============================================
(function () {
    try {
        var m = null;
        try { m = new URLSearchParams(location.search).get('m'); }
        catch (e1) { var mm = (location.search || '').match(/[?&]m=([^&]+)/); m = mm ? decodeURIComponent(mm[1]) : null; }
        if (!m) return;
        var ROUTES = {
            // Небигровые модули: до сих пор ?m= знал только игры, и ссылки
            // с посадочных на эзотерику/супервизора/бренд молча умирали.
            esoterica: { fn: 'showEsotericaScreen', src: 'esoterica.js', chat: 'esoterica' }, // таро, гороскоп, натальная карта
            supervizor: { fn: 'showSupervizorScreen', src: 'supervizor.js', chat: 'supervizor' }, // супервизия для психологов
            brand: { fn: 'showPersonalBrandScreen', src: 'brand.js', chat: 'brand' }, // «Мой бренд»
            test: { fn: 'startTest', src: 'test.js', chat: 'test' }, // большой тест с портретом и рекомендациями
            habits: { fn: 'showHabitsScreen', src: 'habits.js', chat: 'fredi' }, // привычки: петля триггер-реакция + трекер (режим коуч)
            skills: { fn: 'showSkillChoiceScreen', src: 'skill_choice.js', chat: 'fredi' }, // каталог навыков с 21-дневными планами (режим тренер)
            diary: { fn: 'showDiaryScreen', src: 'diary.js', chat: 'diary' }, // дневник эмоций
            dreams: { fn: 'showDreamsScreen', src: 'dreams.js', chat: 'fredi' }, // толкование снов
            hypnosis: { fn: 'showHypnosisScreen', src: 'hypnosis.js', chat: 'hypnosis' }, // самогипноз
            practices: { fn: 'showPracticesScreen', src: 'practices.js', chat: 'practices' }, // КПТ-практики
            tales: { fn: 'showTalesScreen', src: 'tales.js', chat: 'fredi' }, // терапевтические сказки
            anchors: { fn: 'showAnchorsScreen', src: 'anchors.js', chat: 'anchors' }, // якоря
            mirrors: { fn: 'showMirrorsScreen', src: 'mirrors.js', chat: 'mirrors' }, // зеркала
            berne: { fn: 'showBerneScreen', src: 'berne.js', chat: 'berne' }, // роли и игры, транзактный анализ
            kontur: { fn: 'showKonturGame', src: 'kontur.js', chat: 'kontur' }, // прямо в игру «О чём ты умеешь думать»
            games:  { fn: 'showKonturScreen', src: 'kontur.js', chat: 'kontur' }, // в список игр
            dvapotoka: { fn: 'showDvaPotokaGame', src: 'dvapotoka.js', chat: 'kontur' }, // прямо в игру «Два потока»
            mnemo: { fn: 'showMnemoGame', src: 'mnemo.js', chat: 'kontur' }, // прямо в игру «Мнемо»
            fokus: { fn: 'showFokusGame', src: 'fnback.js', chat: 'kontur' }, // «Фокус» N-back
            schet: { fn: 'showSchetGame', src: 'schet.js', chat: 'kontur' }, // «Устный счёт»
            kalibr: { fn: 'showKalibrGame', src: 'kalibr.js', chat: 'kontur' }, // «Калибровка»
            oshibka: { fn: 'showOshibkaGame', src: 'oshibka.js', chat: 'kontur' }, // «Лови ошибку»
            manipul: { fn: 'showManipulyaciyaGame', src: 'manipulyaciya.js', chat: 'kontur' }, // «Распознай манипуляцию» (курс «Кто управляет смыслом»)
            rezhisser: { fn: 'showRezhisserGame', src: 'rezhisser.js', chat: 'kontur' }, // «Стань режиссёром» (курс «Кто управляет смыслом»)
            chuvstva: { fn: 'showChuvstvaGame', src: 'chuvstva.js', chat: 'kontur' }, // «Чувства»
            mysl: { fn: 'showMyslGame', src: 'mysl.js', chat: 'kontur' }, // «Мысль под допросом»
            // /dnevnik-myslej/ и статьи про КПТ ссылались на m=cbt, которого не было:
            // ссылка молча открывала общий экран. Алиас на КПТ-тренажёр автомыслей.
            cbt: { fn: 'showMyslGame', src: 'mysl.js', chat: 'kontur' },
            skazhinet: { fn: 'showSkazhiNetGame', src: 'skazhinet.js', chat: 'kontur' }, // «Скажи нет»
            sobes: { fn: 'showSobesGame', src: 'sobes.js', chat: 'kontur' }, // «Собеседование» — Фреди играет работодателя
            podrostok: { fn: 'showPodrostokGame', src: 'podrostok.js', chat: 'kontur' }, // «Разговор с подростком» — Фреди играет подростка
            opora: { fn: 'showOporaGame', src: 'opora.js', chat: 'kontur' }, // «Опора» — ответ внутреннему критику
            rol: { fn: 'showRolGame', src: 'rol.js', chat: 'kontur' }, // «Смени роль»
            danetki: { fn: 'showDanetkiGame', src: 'danetki.js', chat: 'kontur' }, // «Данетки»
            fermi: { fn: 'showFermiGame', src: 'fermi.js', chat: 'kontur' }, // «Прикидка» (Ферми)
            advokat: { fn: 'showAdvokatGame', src: 'advokat.js', chat: 'kontur' }, // «Адвокат дьявола»
            sovet: { fn: 'showSovetGame', src: 'sovet.js', chat: 'kontur' }, // «Земля в опасности» (интрига/переговоры)
            dostigator: { fn: 'showDostigatorGame', src: 'dostigator.js', chat: 'kontur' }, // «Достигатор: поймай поток»
            korka: { fn: 'showKorkaGame', src: 'korka.js', chat: 'kontur' }, // «Короли и капуста» (нетворкинг/чтение людей)
            mandat: { fn: 'showMandatGame', src: 'mandat.js', chat: 'kontur' }, // «Мандат: цена кресла» (психология власти и компромисса)
            delo: { fn: 'showDeloGame', src: 'delo.js', chat: 'kontur' }, // «Своё дело» (бизнес-симулятор)
            spiral: { fn: 'showSpiralGame', src: 'spiral.js', chat: 'kontur' }, // «Спираль» — симулятор дня (курс «Снова живой»)
            klin: { fn: 'showKlinGame', src: 'klin.js', chat: 'kontur' }, // «Клин клином» — переключение вовлечённости
            parus: { fn: 'showParusGame', src: 'parus.js', chat: 'kontur' }, // «Парус» — потоки, тигр и торт (тренажёр курса)
            lgenij: { fn: 'showLgenijGame', src: 'lgenij.js', chat: 'kontur' }, // «Ленивый гений» — амбициозная цель + ленивый путь
            odi: { fn: 'showOdiScreen', src: 'odi.js', chat: 'kontur' }, // ОДИ — мультиплеер с Фреди-игротехником (?m=odi&join=КОД)
            signal: { fn: 'showSignalGame', src: 'signal.js', chat: 'kontur' }, // «Сигнал» — опорные сигналы Шаталова
            chainik: { fn: 'showChainikGame', src: 'chainik.js', chat: 'kontur' }, // «Чайник Рассела» — интеллектуальная честность
            istoria: { fn: 'showIstoriaGame', src: 'istoria.js', chat: 'kontur' }, // «Другая история» — изменение личной истории
            vsluh: { fn: 'showVsluhGame', src: 'vsluh.js', chat: 'kontur' }, // «Мысль вслух» — наладка приватных процессов мышления
            lazejka: { fn: 'showLazejkaGame', src: 'lazejka.js', chat: 'kontur' }, // «Лазейка» — буква правила против его духа
            perehod: { fn: 'showPerehodGame', src: 'perehod.js', chat: 'kontur' }, // «Переход» — месяц из десяти решений: чьё решение вы выполнили
            sklad: { fn: 'showSkladGame', src: 'sklad.js', chat: 'kontur' }, // «Склад ума» — включить искажение роли или выключить стоп-вопросом (курс «Склад ума»; роль: &role=biz|pol|neg|ruk|inv|nauk)
            svetofor: { fn: 'showSvetoforGame', src: 'svetofor.js', chat: 'kontur' }, // «Светофор» — красный по умолчанию: неделя Кати + журнал своих шагов со сверкой страха
            lestnica: { fn: 'showLestnicaGame', src: 'lestnica.js', chat: 'kontur' }, // «Лестница» — конструктор экспозиции (курс «Страхи и фобии»)
            sos: { fn: 'showSosScreen', src: 'sos.js', chat: 'fredi' }, // «Мне плохо сейчас» — протокол стабилизации
            alfavit: { fn: 'showAlfavitGame', src: 'alfavit.js', chat: 'kontur' },
            avtopilot: { fn: 'showAvtopilotGame', src: 'avtopilot.js', chat: 'kontur' }, // «Автопилот» — мыслительный навык на триггер (курс «Стимульный контроль»)
            // Семь платных тренажёров были в списке премиума (meter.js), но
            // не в этой таблице: попасть в них можно было только из списка
            // игр внутри приложения. Ни статья, ни письмо, ни объявление не
            // могли привести человека в «Вариатику» — самый дорогой по
            // содержанию инструмент оставался без двери.
            progressive: { fn: 'showProgressiveGame', src: 'progressive.js', chat: 'kontur' }, // «Вариатика — Progressive»
            intensive: { fn: 'showIntensiveGame', src: 'intensive.js', chat: 'kontur' }, // «Вариатика — Intensive»
            imperative: { fn: 'showImperativeGame', src: 'imperative.js', chat: 'kontur' }, // «Императив»
            exponenta: { fn: 'showExponentaGame', src: 'exponenta.js', chat: 'kontur' }, // «Экспонента»
            pattern: { fn: 'showPatternGame', src: 'pattern.js', chat: 'kontur' }, // «Паттерн»
            meister: { fn: 'showMeisterGame', src: 'meister.js', chat: 'kontur' }, // «МЕЙСТЕР-КОД»
            marketolog: { fn: 'showMarketologGame', src: 'marketolog.js', chat: 'kontur' } // «Алфавит» нового кода НЛП (Гриндер)
        };
        // Синонимы: под этими именами игры звали ссылки в блоге, а в таблице
        // их не было — роутер молча выходил, и человек оставался на дашборде,
        // не понимая, почему кнопка «Игра „Своё дело“» ничего не открыла.
        // Ссылки в блоге поправлены, но они уже разошлись по выдаче и
        // закладкам, поэтому старые имена продолжаем понимать.
        var ALIASES = { svoedelo: 'delo', dopros: 'mysl', mind: 'mysl',
                        lovi: 'oshibka', ferm: 'fermi' };
        var r = ROUTES[m] || ROUTES[ALIASES[m]];
        if (!r) return;
        var open = function () {
            var go = function () {
                try {
                    // Сильные игры — по подписке: прямая ссылка ?m=<игра> без
                    // Premium открывает замок, а не игру (список — в meter.js).
                    if (window.FrediMeter && typeof window.FrediMeter.gameLocked === 'function'
                        && window.FrediMeter.gameLocked(r.fn)) {
                        window.FrediMeter.showGameLock(r.fn, 'deeplink');
                        return;
                    }
                    if (typeof window[r.fn] === 'function') {
                        window[r.fn]();
                        document.querySelectorAll('.chat-item').forEach(function (i) { i.classList.remove('active'); });
                        var item = document.querySelector('[data-chat="' + r.chat + '"]');
                        if (item) item.classList.add('active');
                    } else {
                        var s = document.createElement('script'); s.src = r.src;
                        s.onload = function () { if (typeof window[r.fn] === 'function') window[r.fn](); };
                        document.head.appendChild(s);
                    }
                } catch (e) { console.warn('[Fredi] deep-link error', e); }
            };
            setTimeout(go, 500);
        };
        if (window.authReady && typeof window.authReady.then === 'function') {
            window.authReady.then(open).catch(open);
        } else {
            setTimeout(open, 1400);
        }
    } catch (e) {}
})();
