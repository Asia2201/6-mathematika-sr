// Спільна логіка стану, таймерів та перевірки відповідей (18 балів = 12 балів у школі)
const STORAGE_KEY = 'math6_samostiyna_droby_v1';
let memoryStore = null;

function getDefaultState() {
    return {
        studentName: '',
        studentClass: '6-А',
        variant: '1', // '1' або '2'
        times: {
            page1: 0,
            t1: 0,
            t2: 0,
            t3: 0,
            t4: 0,
            t5: 0,
            t6: 0
        },
        answers: {
            t1_a: '', t1_b: '', t1_c: '', t1_d: '',
            t2_a: '', t2_b: '',
            t3_a: '', t3_b: '',
            t4: '',
            t5: '',
            t6: ''
        },
        scores: {
            t1: 0, // макс 2
            t2: 0, // макс 2
            t3: 0, // макс 3
            t4: 0, // макс 4
            t5: 0, // макс 3
            t6: 0  // макс 4
        },
        checkedPage2: false,
        checkedPage3: false
    };
}

function readRaw() {
    try {
        if (window.localStorage) {
            const val = window.localStorage.getItem(STORAGE_KEY);
            if (val) return val;
        }
    } catch (e) {}

    try {
        if (window.name && window.name.startsWith('MATH6_SR:')) {
            return window.name.slice('MATH6_SR:'.length);
        }
    } catch (e) {}

    return memoryStore;
}

function writeRaw(str) {
    memoryStore = str;
    try {
        if (window.localStorage) {
            window.localStorage.setItem(STORAGE_KEY, str);
        }
    } catch (e) {}

    try {
        window.name = 'MATH6_SR:' + str;
    } catch (e) {}
}

function loadState() {
    const def = getDefaultState();
    const raw = readRaw();
    if (!raw) {
        writeRaw(JSON.stringify(def));
        return def;
    }
    try {
        const parsed = JSON.parse(raw);
        return {
            ...def,
            ...parsed,
            times: { ...def.times, ...(parsed.times || {}) },
            answers: { ...def.answers, ...(parsed.answers || {}) },
            scores: { ...def.scores, ...(parsed.scores || {}) }
        };
    } catch (e) {
        writeRaw(JSON.stringify(def));
        return def;
    }
}

function saveState(state) {
    writeRaw(JSON.stringify(state));
}

function resetState() {
    const def = getDefaultState();
    saveState(def);
    return def;
}

function formatSeconds(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateHeaderBadge() {
    const s = loadState();
    const badge = document.getElementById('header-student-info');
    if (badge) {
        if (s.studentName) {
            badge.textContent = `Учень: ${s.studentName} (${s.studentClass}) • Варіант ${s.variant}`;
        } else {
            badge.textContent = `Математика • 6 клас • Варіант ${s.variant}`;
        }
    }
}

// Переведення 18 балів у 12-бальну шкільну шкалу
function convert18To12(points18) {
    const pts = Number(points18) || 0;
    if (pts <= 0) return 1;
    const grade = Math.round((pts * 12) / 18);
    return Math.max(1, Math.min(12, grade));
}

// Нормалізація числових і дробових відповідей учня
function normalizePeriodic(str) {
    if (!str) return '';
    return str.toString().trim().replace(/\s+/g, '').replace(/,/g, '.');
}

function parseMathNumber(str) {
    if (!str) return NaN;
    let s = str.toString().trim().replace(/,/g, '.').replace(/\s+/g, ' ');
    if (!s) return NaN;

    // Мішане число типу "2 1/3" або "-2 1/3"
    const mixedMatch = s.match(/^([+-]?\d+)\s+(\d+)\/(\d+)$/);
    if (mixedMatch) {
        const whole = parseInt(mixedMatch[1], 10);
        const num = parseInt(mixedMatch[2], 10);
        const den = parseInt(mixedMatch[3], 10);
        if (den === 0) return NaN;
        const sign = whole < 0 ? -1 : 1;
        return whole + sign * (num / den);
    }

    // Звичайний дріб типу "7/3"
    const fracMatch = s.match(/^([+-]?\d+)\/(\d+)$/);
    if (fracMatch) {
        const num = parseInt(fracMatch[1], 10);
        const den = parseInt(fracMatch[2], 10);
        if (den === 0) return NaN;
        return num / den;
    }

    // Десятковий дріб або ціле число
    const numVal = Number(s.replace(/\s+/g, ''));
    return isNaN(numVal) ? NaN : numVal;
}

function isNumericEqual(userStr, expectedVal, tol = 1e-4) {
    const parsed = parseMathNumber(userStr);
    if (isNaN(parsed)) return false;
    return Math.abs(parsed - expectedVal) < tol;
}

// Менеджер таймерів для завдань на сторінках 2 і 3
function initTaskTimers(taskKeys, defaultActiveKey) {
    let activeTask = defaultActiveKey;
    let lastTick = Date.now();

    function highlightActive() {
        taskKeys.forEach(k => {
            const pill = document.getElementById(`timer-pill-${k}`);
            if (pill) {
                if (k === activeTask) {
                    pill.classList.add('active-timer');
                } else {
                    pill.classList.remove('active-timer');
                }
            }
        });
    }

    function tick() {
        const now = Date.now();
        const delta = (now - lastTick) / 1000;
        lastTick = now;

        const s = loadState();
        s.times[activeTask] = (Number(s.times[activeTask]) || 0) + delta;
        saveState(s);

        taskKeys.forEach(k => {
            const span = document.getElementById(`timer-${k}`);
            if (span) {
                span.textContent = formatSeconds(s.times[k] || 0);
            }
        });

        const pageTotalSpan = document.getElementById('page-timer');
        if (pageTotalSpan) {
            const sum = taskKeys.reduce((acc, k) => acc + (Number(s.times[k]) || 0), 0);
            pageTotalSpan.textContent = formatSeconds(sum);
        }
    }

    taskKeys.forEach(k => {
        const card = document.getElementById(`card-${k}`);
        if (card) {
            card.addEventListener('click', () => {
                if (activeTask !== k) {
                    tick();
                    activeTask = k;
                    highlightActive();
                }
            });
            card.addEventListener('focusin', () => {
                if (activeTask !== k) {
                    tick();
                    activeTask = k;
                    highlightActive();
                }
            });
        }
    });

    highlightActive();
    tick();
    const intervalId = setInterval(tick, 500);
    window.addEventListener('beforeunload', () => {
        tick();
        clearInterval(intervalId);
    });

    return {
        setActive: (k) => {
            if (taskKeys.includes(k)) {
                tick();
                activeTask = k;
                highlightActive();
            }
        },
        flush: tick
    };
}
