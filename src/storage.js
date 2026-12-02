// Datos que se guardan en el navegador (localStorage)

const LEADERBOARD_KEY = 'leaderboard';
const MUTED_KEY = 'muted';
const MAX_ENTRIES = 5;

export function getLeaderboard() {
    try {
        const data = JSON.parse(localStorage.getItem(LEADERBOARD_KEY));
        if (Array.isArray(data)) return data;
    } catch (e) {
        // Datos corruptos: se ignoran
    }
    // Compatibilidad con la versión anterior, que solo guardaba 'highScore'
    const oldHighScore = Number(localStorage.getItem('highScore')) || 0;
    return oldHighScore > 0 ? [{ name: '???', score: oldHighScore }] : [];
}

export function getHighScore() {
    const board = getLeaderboard();
    return board.length ? board[0].score : 0;
}

export function qualifiesForLeaderboard(score) {
    if (score <= 0) return false;
    const board = getLeaderboard();
    return board.length < MAX_ENTRIES || score > board[board.length - 1].score;
}

export function addToLeaderboard(name, score) {
    const board = getLeaderboard();
    const entry = { name: (name || 'Anónimo').trim().slice(0, 10) || 'Anónimo', score };
    board.push(entry);
    board.sort((a, b) => b.score - a.score);
    const top = board.slice(0, MAX_ENTRIES);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(top));
    localStorage.setItem('highScore', top[0].score);
    // index: posición del puntaje recién guardado (-1 si no entró)
    return { board: top, index: top.indexOf(entry) };
}

export function isMuted() {
    return localStorage.getItem(MUTED_KEY) === 'true';
}

export function setMuted(muted) {
    localStorage.setItem(MUTED_KEY, String(muted));
}
