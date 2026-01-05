document.addEventListener('DOMContentLoaded', function() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const authForms = document.querySelectorAll('.auth-form');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            authForms.forEach(form => {
                form.classList.remove('active');
                if (form.id === tab + 'Form') {
                    setTimeout(() => form.classList.add('active'), 10);
                }
            });
        });
    });
    
    auth.onAuthStateChanged(user => {
        if (user && window.location.pathname.endsWith('index.html')) {
            window.location.href = 'dashboard.html';
        }
    });
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const errorDiv = document.getElementById('loginError');
            const submitBtn = this.querySelector('.btn-text');
            const originalText = submitBtn.textContent;
            
            submitBtn.textContent = 'Вход...';
            submitBtn.parentElement.disabled = true;
            errorDiv.textContent = '';
            
            try {
                const userCredential = await auth.signInWithEmailAndPassword(email, password);
                console.log('Успешный вход:', userCredential.user.email);
                
                await createOrUpdateUserDocument(userCredential.user);
                
                window.location.href = 'dashboard.html';
            } catch (error) {
                console.error('Ошибка входа:', error);
                errorDiv.textContent = getErrorMessage(error);
                
                submitBtn.textContent = originalText;
                submitBtn.parentElement.disabled = false;
            }
        });
    }
    
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const name = document.getElementById('registerName').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            const errorDiv = document.getElementById('registerError');
            const submitBtn = this.querySelector('.btn-text');
            const originalText = submitBtn.textContent;
            
            if (password.length < 6) {
                errorDiv.textContent = 'Пароль должен содержать минимум 6 символов';
                return;
            }
            
            submitBtn.textContent = 'Регистрация...';
            submitBtn.parentElement.disabled = true;
            errorDiv.textContent = '';
            
            try {
                const userCredential = await auth.createUserWithEmailAndPassword(email, password);
                const user = userCredential.user;
                
                await db.collection('users').doc(user.uid).set({
                    name: name,
                    email: email,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    trees: [],
                    notifications: []
                });
                
                console.log('Пользователь зарегистрирован:', user.uid);
                
                window.location.href = 'dashboard.html';
            } catch (error) {
                console.error('Ошибка регистрации:', error);
                errorDiv.textContent = getErrorMessage(error);
                
                submitBtn.textContent = originalText;
                submitBtn.parentElement.disabled = false;
            }
        });
    }
    
    async function createOrUpdateUserDocument(user) {
        try {
            const userRef = db.collection('users').doc(user.uid);
            const userDoc = await userRef.get();
            
            if (!userDoc.exists) {
                await userRef.set({
                    name: user.displayName || user.email.split('@')[0],
                    email: user.email,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    trees: [],
                    notifications: []
                });
                console.log('Создан документ пользователя для:', user.email);
            }
        } catch (error) {
            console.error('Ошибка создания документа пользователя:', error);
        }
    }
    
    function getErrorMessage(error) {
        switch(error.code) {
            case 'auth/invalid-email':
                return 'Неверный формат email';
            case 'auth/user-disabled':
                return 'Аккаунт отключен';
            case 'auth/user-not-found':
                return 'Пользователь не найден';
            case 'auth/wrong-password':
                return 'Неверный пароль';
            case 'auth/email-already-in-use':
                return 'Email уже используется';
            case 'auth/weak-password':
                return 'Пароль слишком слабый';
            case 'auth/network-request-failed':
                return 'Ошибка сети. Проверьте подключение';
            default:
                return 'Ошибка: ' + error.message;
        }
    }
});