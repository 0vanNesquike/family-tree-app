const firebaseConfig = {
    apiKey: "AIzaSyAn0Cm2JbkJKyh4JUeZtB0WHw0n2EOjt4s",
    authDomain: "familytreeapp-4d8e0.firebaseapp.com",
    projectId: "familytreeapp-4d8e0",
    storageBucket: "familytreeapp-4d8e0.firebasestorage.app",
    messagingSenderId: "728532689972",
    appId: "1:728532689972:web:12ed937e338223891c9661"
};

try {
    firebase.initializeApp(firebaseConfig);
    console.log('✅ Firebase успешно инициализирован');
} catch (error) {
    console.error('❌ Ошибка инициализации Firebase:', error);
    alert('Ошибка подключения к базе данных. Пожалуйста, обновите страницу.');
}

const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

function generateTreeId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function formatDate(timestamp) {
    if (!timestamp) return 'Не указано';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function copyToClipboard(text) {
    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        const success = document.execCommand('copy');
        document.body.removeChild(textarea);
        
        if (success) {
            console.log('Текст скопирован:', text.substring(0, 20) + '...');
            return true;
        } else {
            console.warn('Не удалось скопировать текст');
            return false;
        }
    } catch (error) {
        console.error('Ошибка копирования:', error);
        return false;
    }
}

function handleFirebaseError(error, context = '') {
    console.error(`❌ Firebase ошибка ${context}:`, error);
    
    const errorMessages = {
        'permission-denied': `Нет доступа ${context}. Проверьте правила безопасности Firestore.`,
        'not-found': `Документ не найден ${context}.`,
        'already-exists': `Документ уже существует ${context}.`,
        'unauthenticated': `Требуется авторизация ${context}.`,
        'network-request-failed': `Ошибка сети ${context}. Проверьте подключение к интернету.`,
        'failed-precondition': `Ошибка базы данных ${context}. Попробуйте позже.`,
        'unavailable': `Сервис временно недоступен ${context}.`
    };
    
    return {
        success: false,
        message: errorMessages[error.code] || `Ошибка ${context}: ${error.message}`,
        code: error.code,
        original: error
    };
}

function checkFirebaseConnection() {
    return new Promise((resolve) => {
        setTimeout(() => {
            if (firebase.apps.length === 0) {
                resolve({ connected: false, message: 'Firebase не инициализирован' });
            } else {
                resolve({ connected: true, message: 'Firebase подключен' });
            }
        }, 1000);
    });
}

window.addEventListener('load', async () => {
    const connection = await checkFirebaseConnection();
    if (!connection.connected) {
        console.warn('⚠️ Проблема с подключением к Firebase:', connection.message);
    }
});