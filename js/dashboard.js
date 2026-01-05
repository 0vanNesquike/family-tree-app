document.addEventListener('DOMContentLoaded', function() {
    console.log('Dashboard loaded');
    
    const elements = {
        userName: document.getElementById('userName'),
        welcomeName: document.getElementById('welcomeName'),
        userAvatar: document.getElementById('userAvatar'),
        logoutBtn: document.getElementById('logoutBtn'),
        
        treesCount: document.getElementById('treesCount'),
        familyMembersCount: document.getElementById('familyMembersCount'),
        notificationsCount: document.getElementById('notificationsCount'),
        notificationBadge: document.getElementById('notificationBadge'),
        
        treesContainer: document.getElementById('treesContainer'),
        notificationsList: document.getElementById('notificationsList'),
        
        createTreeBtn: document.getElementById('createTreeBtn'),
        createTreeBtn2: document.getElementById('createTreeBtn2'),
        createTreeBtn3: document.getElementById('createTreeBtn3'),
        joinTreeBtn: document.getElementById('joinTreeBtn'),
        notificationsBtn: document.getElementById('notificationsBtn'),
        
        createTreeModal: document.getElementById('createTreeModal'),
        joinTreeModal: document.getElementById('joinTreeModal'),
        notificationsPanel: document.getElementById('notificationsPanel'),
        
        treeName: document.getElementById('treeName'),
        treeDescription: document.getElementById('treeDescription'),
        treeIdInput: document.getElementById('treeIdInput'),
    };
    
    let currentUser = null;
    let currentUserEmail = null;
    let userTrees = [];
    
    initializeDeleteModal();
    
    auth.onAuthStateChanged(async (user) => {
        console.log('=== AUTH STATE CHANGED ===');
        
        if (!user) {
            console.log('❌ Пользователь не авторизован, перенаправляем...');
            window.location.href = 'index.html';
            return;
        }
        
        console.log('✅ Пользователь авторизован:', user.email);
        currentUser = user;
        currentUserEmail = user.email;
        
        await createOrUpdateUserDocument(user);
        
        await loadUserData(user.uid);
        
        await loadUserTrees(user.uid);
        
        await loadNotifications(user.uid);
        
        initializeEventListeners();
    });
    
    function initializeDeleteModal() {
        const modalHTML = `
            <div class="modal" id="deleteTreeModal">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-exclamation-triangle" style="color: #f44336;"></i> Удаление семейного древа</h3>
                        <button class="btn-close" id="closeDeleteModal">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="warning-message">
                            <i class="fas fa-exclamation-circle"></i>
                            <strong>Внимание!</strong> Это действие невозможно отменить. Будут удалены:
                            <ul>
                                <li>Всё семейное древо</li>
                                <li>Все люди в этом древе</li>
                                <li>Все родственные связи</li>
                                <li>Все уведомления связанные с этим древом</li>
                            </ul>
                        </div>
                        
                        <p>Вы собираетесь удалить древо: <strong id="deleteTreeName"></strong></p>
                        
                        <div class="form-group">
                            <label for="deletePassword">Введите пароль для подтверждения *</label>
                            <input type="password" id="deletePassword" placeholder="Ваш пароль" required>
                            <small class="form-hint">Требуется пароль от вашего аккаунта</small>
                        </div>
                        
                        <input type="hidden" id="treeToDeleteId" value="">
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-secondary" id="cancelDeleteTree">Отмена</button>
                        <button class="btn btn-danger" id="confirmDeleteTree">
                            <i class="fas fa-trash"></i> Удалить древо
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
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
    
    async function loadUserData(userId) {
        try {
            const userDoc = await db.collection('users').doc(userId).get();
            
            if (userDoc.exists) {
                const userData = userDoc.data();
                const displayName = userData.name || userData.email.split('@')[0];
                elements.userName.textContent = displayName;
                elements.welcomeName.textContent = displayName;
                updateUserAvatar(displayName);
            }
        } catch (error) {
            console.error('Ошибка загрузки данных пользователя:', error);
        }
    }
    
    function updateUserAvatar(name) {
        if (!name) return;
        const initials = name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
        elements.userAvatar.innerHTML = initials || '<i class="fas fa-user"></i>';
    }
    
    async function loadUserTrees(userId) {
        try {
            const treesContainer = elements.treesContainer;
            treesContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Загрузка древ...</div>';
            
            console.log('Загружаем древа для пользователя:', userId);
            
            const treesSnapshot = await db.collection('trees')
                .where('members', 'array-contains', userId)
                .orderBy('createdAt', 'desc')
                .get();
            
            console.log('Получено документов:', treesSnapshot.size);
            
            userTrees = [];
            treesSnapshot.forEach(doc => {
                userTrees.push({ id: doc.id, ...doc.data() });
            });
            
            elements.treesCount.textContent = userTrees.length.toString();
            
            if (userTrees.length === 0) {
                showEmptyTreesState();
                return;
            }
            
            updateTreesDisplay();
            
        } catch (error) {
            console.error('Ошибка загрузки древ:', error);
            elements.treesContainer.innerHTML = `
                <div class="error">
                    <p>Ошибка загрузки древ</p>
                    <p style="font-size: 12px; color: #666;">${error.message}</p>
                    <button onclick="location.reload()" class="btn btn-secondary">
                        Обновить страницу
                    </button>
                </div>
            `;
        }
    }
    
    function updateTreesDisplay() {
        const treesContainer = elements.treesContainer;
        treesContainer.innerHTML = '';
        
        userTrees.forEach(tree => {
            const treeCard = createTreeCard(tree, tree.id);
            treesContainer.appendChild(treeCard);
        });
        
        calculateTotalFamilyMembers();
    }
    
    function createTreeCard(tree, treeId) {
        const card = document.createElement('div');
        card.className = 'tree-card';
        
        const createdDate = tree.createdAt?.toDate() || new Date();
        const formattedDate = createdDate.toLocaleDateString('ru-RU');
        const membersCount = tree.members ? tree.members.length : 1;
        const userRole = tree.creatorId === currentUser?.uid ? 'Владелец' : 'Участник';
        const isOwner = tree.creatorId === currentUser?.uid;
        
        card.innerHTML = `
            <div class="tree-header">
                <h3 class="tree-title">${tree.name || 'Без названия'}</h3>
                <span class="tree-badge">${userRole}</span>
            </div>
            
            <p class="tree-meta">
                <i class="fas fa-calendar"></i> Создано: ${formattedDate}
            </p>
            
            <p class="tree-meta">
                <i class="fas fa-users"></i> Участников: ${membersCount}
            </p>
            
            ${tree.description ? `<p class="tree-description">${tree.description}</p>` : ''}
            
            <div class="tree-members" id="treeMembers_${treeId}">
                <div class="loading-members">Загрузка участников...</div>
            </div>
            
            <div class="tree-actions">
                <button class="btn btn-primary open-tree-btn" data-tree-id="${treeId}">
                    <i class="fas fa-eye"></i> Открыть
                </button>
                <button class="btn btn-secondary share-tree-btn" data-tree-id="${treeId}" data-tree-name="${tree.name || 'Без названия'}">
                    <i class="fas fa-share"></i> Поделиться
                </button>
                ${isOwner ? `
                    <button class="btn btn-danger delete-tree-btn" data-tree-id="${treeId}" data-tree-name="${tree.name || 'Без названия'}">
                        <i class="fas fa-trash"></i> Удалить
                    </button>
                ` : ''}
            </div>
        `;
        
        loadTreeMembers(treeId);
        
        return card;
    }
    
    async function loadTreeMembers(treeId) {
        try {
            const treeDoc = await db.collection('trees').doc(treeId).get();
            const tree = treeDoc.data();
            
            const membersContainer = document.getElementById(`treeMembers_${treeId}`);
            if (!membersContainer) return;
            
            if (!tree.members || tree.members.length === 0) {
                membersContainer.innerHTML = '<span style="color: var(--gray-500);">Нет участников</span>';
                return;
            }
            
            const memberPromises = tree.members.map(async (memberId) => {
                const userDoc = await db.collection('users').doc(memberId).get();
                if (userDoc.exists) {
                    const userData = userDoc.data();
                    return {
                        id: memberId,
                        name: userData.name || userData.email.split('@')[0],
                        email: userData.email
                    };
                }
                return null;
            });
            
            const members = (await Promise.all(memberPromises)).filter(m => m !== null);
            
            let html = '';
            members.forEach(member => {
                const initials = member.name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
                html += `
                    <div class="member-avatar" title="${member.name} (${member.email})">
                        ${initials}
                    </div>
                `;
            });
            
            membersContainer.innerHTML = html;
            
        } catch (error) {
            console.error('Ошибка загрузки участников:', error);
            const container = document.getElementById(`treeMembers_${treeId}`);
            if (container) {
                container.innerHTML = '<span style="color: var(--gray-500);">Ошибка загрузки</span>';
            }
        }
    }
    
    async function calculateTotalFamilyMembers() {
        try {
            let totalPeople = 0;
            
            for (const tree of userTrees) {
                const peopleSnapshot = await db.collection('trees').doc(tree.id)
                    .collection('people').get();
                totalPeople += peopleSnapshot.size;
            }
            
            elements.familyMembersCount.textContent = totalPeople.toString();
            
        } catch (error) {
            console.error('Ошибка подсчета родственников:', error);
            elements.familyMembersCount.textContent = '0';
        }
    }
    
    
    function showInviteModal() {
        if (userTrees.length === 0) {
            alert('У вас нет семейных древ. Создайте древо, чтобы пригласить родственников.');
            return;
        }
        
        let html = '<h3>Пригласить родственников</h3>';
        html += '<p>Выберите древо для приглашения:</p>';
        
        userTrees.forEach(tree => {
            html += `
                <div class="tree-select-item" style="margin: 10px 0; padding: 10px; border: 1px solid #ddd; border-radius: 5px;">
                    <strong>${tree.name || 'Без названия'}</strong>
                    <p style="margin: 5px 0; font-size: 0.9em; color: #666;">ID: ${tree.id}</p>
                    <button class="btn btn-sm btn-primary copy-tree-id" data-tree-id="${tree.id}" style="margin-top: 5px;">
                        Скопировать ID
                    </button>
                </div>
            `;
        });
        
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h3><i class="fas fa-user-plus"></i> Пригласить родственников</h3>
                    <button class="btn-close" id="closeInviteModal">&times;</button>
                </div>
                <div class="modal-body">
                    ${html}
                    <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                        <p><strong>Как пригласить:</strong></p>
                        <ol style="margin: 10px 0 0 20px;">
                            <li>Скопируйте ID древа</li>
                            <li>Отправьте его родственнику</li>
                            <li>Родственник должен нажать "Присоединиться" и ввести этот ID</li>
                        </ol>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" id="cancelInvite">Закрыть</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        modal.querySelector('#closeInviteModal').addEventListener('click', () => modal.remove());
        modal.querySelector('#cancelInvite').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        modal.querySelectorAll('.copy-tree-id').forEach(btn => {
            btn.addEventListener('click', function() {
                const treeId = this.getAttribute('data-tree-id');
                copyToClipboard(treeId);
                alert(`ID древа "${treeId}" скопирован в буфер обмена!`);
            });
        });
    }
    
    function showHelpModal() {
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h3><i class="fas fa-question-circle"></i> Помощь</h3>
                    <button class="btn-close" id="closeHelpModal">&times;</button>
                </div>
                <div class="modal-body">
                    <h4>Как пользоваться платформой:</h4>
                    
                    <h5>1. Создание древа</h5>
                    <ul>
                        <li>Нажмите "Создать древо"</li>
                        <li>Введите название и описание</li>
                        <li>Сохраните ID древа для приглашения</li>
                    </ul>
                    
                    <h5>2. Добавление родственников</h5>
                    <ul>
                        <li>Откройте древо</li>
                        <li>Нажмите "Добавить человека"</li>
                        <li>Заполните информацию и связи</li>
                    </ul>
                    
                    <h5>3. Приглашение родственников</h5>
                    <ul>
                        <li>Поделитесь ID древа</li>
                        <li>Родственник нажимает "Присоединиться"</li>
                        <li>Вы подтверждаете запрос в уведомлениях</li>
                    </ul>
                    
                    <h5>4. Просмотр и редактирование</h5>
                    <ul>
                        <li>Используйте кнопки увеличения/уменьшения</li>
                        <li>Переключайтесь между видами (дерево/список)</li>
                        <li>Используйте поиск для быстрого нахождения</li>
                    </ul>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-primary" id="closeHelp">Понятно</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        modal.querySelector('#closeHelpModal').addEventListener('click', () => modal.remove());
        modal.querySelector('#closeHelp').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }
    
    
    function showDeleteTreeModal(treeId, treeName) {
        document.getElementById('treeToDeleteId').value = treeId;
        document.getElementById('deleteTreeName').textContent = `"${treeName}"`;
        document.getElementById('deletePassword').value = '';
        document.getElementById('deleteTreeModal').classList.add('active');
    }
    
    function hideDeleteTreeModal() {
        document.getElementById('deleteTreeModal').classList.remove('active');
    }
    
    async function deleteTreeWithPassword() {
        console.log('=== НАЧАЛО УДАЛЕНИЯ ===');
        
        const treeId = document.getElementById('treeToDeleteId').value;
        const password = document.getElementById('deletePassword').value;
        const treeName = document.getElementById('deleteTreeName').textContent;
        
        if (!treeId) {
            alert('Ошибка: не указано древо для удаления');
            return;
        }
        
        if (!password) {
            alert('Введите пароль для подтверждения удаления');
            return;
        }
        
        if (!currentUser) {
            alert('Ошибка: пользователь не авторизован');
            return;
        }
        
        const deleteBtn = document.getElementById('confirmDeleteTree');
        deleteBtn.disabled = true;
        const originalText = deleteBtn.innerHTML;
        deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Удаление...';
        
        try {
            console.log('1. Проверка пароля...');
            const credential = firebase.auth.EmailAuthProvider.credential(
                currentUserEmail,
                password
            );
            
            await currentUser.reauthenticateWithCredential(credential);
            console.log('✅ Пароль подтвержден');
            
            console.log('2. Проверка прав на удаление...');
            const treeDoc = await db.collection('trees').doc(treeId).get();
            
            if (!treeDoc.exists) {
                alert('Древо не найдено!');
                return;
            }
            
            const tree = treeDoc.data();
            
            if (tree.creatorId !== currentUser.uid) {
                alert('Вы не являетесь создателем этого древа');
                return;
            }
            
            console.log('✅ Права подтверждены');
            
            if (!confirm(`ВНИМАНИЕ! Удалить древо "${treeName}"?\n\nЭто действие НЕОБРАТИМО!`)) {
                console.log('Удаление отменено пользователем');
                return;
            }
            
            console.log('3. Начинаем удаление...');
            
            console.log('3.1 Удаление людей...');
            const peopleSnapshot = await db.collection('trees').doc(treeId)
                .collection('people').get();
            
            console.log(`Найдено людей: ${peopleSnapshot.size}`);
            
            if (peopleSnapshot.size > 0) {
                const peoplePromises = [];
                peopleSnapshot.forEach(doc => {
                    peoplePromises.push(doc.ref.delete());
                });
                await Promise.all(peoplePromises);
                console.log('✅ Люди удалены');
            }
            
            console.log('3.2 Удаление уведомлений...');
            const notificationsSnapshot = await db.collection('notifications')
                .where('treeId', '==', treeId).get();
            
            console.log(`Найдено уведомлений: ${notificationsSnapshot.size}`);
            
            if (notificationsSnapshot.size > 0) {
                const notificationPromises = [];
                notificationsSnapshot.forEach(doc => {
                    notificationPromises.push(doc.ref.delete());
                });
                await Promise.all(notificationPromises);
                console.log('✅ Уведомления удалены');
            }
            
            console.log('3.3 Удаление самого древа...');
            await db.collection('trees').doc(treeId).delete();
            console.log('✅ Древо удалено');
            
            console.log('4. Обновление интерфейса...');
            hideDeleteTreeModal();
            await loadUserTrees(currentUser.uid);
            
            console.log('=== УДАЛЕНИЕ ЗАВЕРШЕНО УСПЕШНО ===');
            showNotification(`Древо "${treeName}" удалено!`, 'success');
            
        } catch (error) {
            console.error('❌ ОШИБКА УДАЛЕНИЯ:', error);
            
            if (error.code === 'permission-denied') {
                alert('Нет прав для удаления! Проверьте правила Firestore.');
            } else {
                alert('Ошибка удаления: ' + error.message);
            }
            
        } finally {
            deleteBtn.disabled = false;
            deleteBtn.innerHTML = originalText;
        }
    }
    
    
    async function loadNotifications(userId) {
        try {
            const notificationsSnapshot = await db.collection('notifications')
                .where('toUserId', '==', userId)
                .get();
            
            const pendingNotifications = [];
            notificationsSnapshot.forEach(doc => {
                const notification = doc.data();
                if (notification.status === 'pending') {
                    pendingNotifications.push({ id: doc.id, ...notification });
                }
            });
            
            const count = pendingNotifications.length;
            elements.notificationsCount.textContent = count.toString();
            elements.notificationBadge.textContent = count.toString();
            
            updateNotificationsList(pendingNotifications);
            
        } catch (error) {
            console.error('Ошибка загрузки уведомлений:', error);
        }
    }
    
    function updateNotificationsList(notifications) {
        const notificationsList = elements.notificationsList;
        
        if (!notifications || notifications.length === 0) {
            notificationsList.innerHTML = `
                <div class="empty-notifications">
                    <i class="fas fa-bell-slash fa-2x"></i>
                    <p>Нет новых уведомлений</p>
                </div>
            `;
            return;
        }
        
        let html = '';
        notifications.forEach(notification => {
            const timeAgo = formatTimeAgo(notification.createdAt?.toDate());
            
            html += `
                <div class="notification-item" data-notification-id="${notification.id}">
                    <div class="notification-header">
                        <span class="notification-title">Запрос на присоединение</span>
                        <span class="notification-time">${timeAgo}</span>
                    </div>
                    <p>${notification.fromUserName || 'Пользователь'} хочет присоединиться к древу: <strong>${notification.treeName}</strong></p>
                    <div class="notification-actions">
                        <button class="btn btn-primary btn-small accept-request-btn" data-notification-id="${notification.id}">
                            Принять
                        </button>
                        <button class="btn btn-secondary btn-small reject-request-btn" data-notification-id="${notification.id}">
                            Отклонить
                        </button>
                    </div>
                </div>
            `;
        });
        
        notificationsList.innerHTML = html;
        
        notificationsList.querySelectorAll('.accept-request-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const notificationId = this.getAttribute('data-notification-id');
                acceptRequest(notificationId);
            });
        });
        
        notificationsList.querySelectorAll('.reject-request-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const notificationId = this.getAttribute('data-notification-id');
                rejectRequest(notificationId);
            });
        });
    }
    
    function formatTimeAgo(date) {
        if (!date) return 'только что';
        const seconds = Math.floor((new Date() - date) / 1000);
        if (seconds < 60) return 'только что';
        if (seconds < 3600) return `${Math.floor(seconds / 60)} мин назад`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)} ч назад`;
        return `${Math.floor(seconds / 86400)} дн назад`;
    }
    
    async function acceptRequest(notificationId) {
        if (!confirm('Принять запрос на присоединение?')) return;
        
        try {
            const notificationDoc = await db.collection('notifications').doc(notificationId).get();
            const notification = notificationDoc.data();
            
            await db.collection('trees').doc(notification.treeId).update({
                members: firebase.firestore.FieldValue.arrayUnion(notification.fromUserId)
            });
            
            await db.collection('notifications').doc(notificationId).update({
                status: 'accepted'
            });
            
            await loadNotifications(currentUser.uid);
            showNotification('Пользователь добавлен в древо!', 'success');
            
        } catch (error) {
            console.error('Ошибка принятия запроса:', error);
            alert('Ошибка: ' + error.message);
        }
    }
    
    async function rejectRequest(notificationId) {
        if (!confirm('Отклонить запрос на присоединение?')) return;
        
        try {
            await db.collection('notifications').doc(notificationId).update({
                status: 'rejected'
            });
            
            await loadNotifications(currentUser.uid);
            showNotification('Запрос отклонен', 'success');
            
        } catch (error) {
            console.error('Ошибка отклонения запроса:', error);
            alert('Ошибка: ' + error.message);
        }
    }
    
    
    function showCreateTreeModal() {
        elements.treeName.value = '';
        elements.treeDescription.value = '';
        elements.createTreeModal.classList.add('active');
    }
    
    function hideCreateTreeModal() {
        elements.createTreeModal.classList.remove('active');
    }
    
    async function createNewTree() {
        const saveBtn = document.getElementById('confirmCreateTree');
        if (saveBtn.getAttribute('data-saving') === 'true') {
            console.log('⚠️ Предотвращен повторный вызов');
            return;
        }
        
        saveBtn.setAttribute('data-saving', 'true');
        saveBtn.disabled = true;
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Создание...';
        
        try {
            const name = document.getElementById('treeName').value.trim();
            const description = document.getElementById('treeDescription').value.trim();
            
            if (!name) {
                alert('Введите название древа');
                return;
            }
            
            if (!currentUser) {
                alert('Ошибка: пользователь не авторизован');
                return;
            }
            
            const treeId = generateTreeId();
            
            const treeData = {
                name: name,
                description: description || '',
                creatorId: currentUser.uid,
                members: [currentUser.uid],
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            await db.collection('trees').doc(treeId).set(treeData);
            
            hideCreateTreeModal();
            
            await loadUserTrees(currentUser.uid);
            
            showNotification(`Древо "${name}" успешно создано!\n\nID: ${treeId}\n(Запомните его для приглашения родственников)`, 'success');
            
        } catch (error) {
            console.error('❌ Ошибка создания:', error);
            
            let errorMessage = 'Ошибка создания древа: ';
            if (error.code === 'permission-denied') {
                errorMessage = 'Нет прав для создания древа! Проверьте правила Firestore.';
            } else {
                errorMessage += error.message;
            }
            
            alert(errorMessage);
            
        } finally {
            saveBtn.disabled = false;
            saveBtn.innerHTML = originalText;
            saveBtn.removeAttribute('data-saving');
        }
    }
    
    
    function showJoinTreeModal() {
        elements.treeIdInput.value = '';
        elements.joinTreeModal.classList.add('active');
    }
    
    function hideJoinTreeModal() {
        elements.joinTreeModal.classList.remove('active');
    }
    
    async function sendJoinRequest() {
        const treeId = elements.treeIdInput.value.trim().toUpperCase();
        
        if (!treeId) {
            alert('Введите ID древа');
            return;
        }
        
        if (!currentUser) return;
        
        const joinBtn = document.getElementById('confirmJoinTree');
        joinBtn.disabled = true;
        const originalText = joinBtn.innerHTML;
        joinBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отправка...';
        
        try {
            console.log('=== НАЧАЛО ПРОЦЕССА ПРИСОЕДИНЕНИЯ ===');
            console.log('Дерево ID:', treeId);
            console.log('Пользователь ID:', currentUser.uid);
            
            const treeDoc = await db.collection('trees').doc(treeId).get();
            
            if (!treeDoc.exists) {
                alert('❌ Древо с таким ID не найдено');
                console.log('Древо не найдено');
                return;
            }
            
            const tree = treeDoc.data();
            console.log('Древо найдено:', tree);
            
            if (tree.members && tree.members.includes(currentUser.uid)) {
                alert('✅ Вы уже являетесь участником этого древа');
                console.log('Пользователь уже участник');
                return;
            }
            
            if (tree.creatorId === currentUser.uid) {
                alert('ℹ️ Вы являетесь создателем этого древа');
                console.log('Пользователь создатель');
                return;
            }
            
            console.log('Проверка существующих запросов...');
            const existingRequest = await db.collection('notifications')
                .where('treeId', '==', treeId)
                .where('fromUserId', '==', currentUser.uid)
                .where('status', '==', 'pending')
                .get();
            
            if (!existingRequest.empty) {
                alert('📨 Вы уже отправили запрос на присоединение к этому древу. Ожидайте ответа создателя.');
                console.log('Запрос уже существует');
                return;
            }
            
            console.log('Получение данных пользователя...');
            const userDoc = await db.collection('users').doc(currentUser.uid).get();
            const userData = userDoc.exists ? userDoc.data() : {};
            const userName = userData.name || currentUser.email.split('@')[0];
            console.log('Имя пользователя:', userName);
            
            if (!tree.creatorId) {
                alert('❌ Ошибка: у дерева нет создателя');
                console.error('Нет creatorId в дереве:', tree);
                return;
            }
            
            console.log('Создание уведомления...');
            const notificationData = {
                type: 'join_request',
                treeId: treeId,
                treeName: tree.name || 'Без названия',
                fromUserId: currentUser.uid,
                fromUserName: userName,
                fromUserEmail: currentUser.email,
                toUserId: tree.creatorId,
                toUserEmail: '',
                status: 'pending',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            console.log('Данные уведомления:', notificationData);
            
            try {
                const creatorDoc = await db.collection('users').doc(tree.creatorId).get();
                if (creatorDoc.exists) {
                    notificationData.toUserEmail = creatorDoc.data().email;
                }
            } catch (err) {
                console.warn('Не удалось получить email создателя:', err);
            }
            
            const notificationRef = await db.collection('notifications').add(notificationData);
            console.log('✅ Уведомление создано с ID:', notificationRef.id);
            
            hideJoinTreeModal();
            showNotification('✅ Заявка на присоединение отправлена создателю древа!', 'success');
            
            await loadNotifications(currentUser.uid);
            
            console.log('=== ПРОЦЕСС ПРИСОЕДИНЕНИЯ ЗАВЕРШЕН УСПЕШНО ===');
            
        } catch (error) {
            console.error('❌ ОШИБКА ОТПРАВКИ ЗАПРОСА:', error);
            console.error('Код ошибки:', error.code);
            console.error('Сообщение:', error.message);
            console.error('Стек ошибки:', error.stack);
            
            let errorMessage = 'Ошибка при отправке запроса';
            let showDetails = false;
            
            if (error.code === 'permission-denied') {
                errorMessage = '❌ НЕТ ПРАВ ДЛЯ ОТПРАВКИ ЗАПРОСА\n\n';
                errorMessage += 'Проверьте в консоли Firebase:\n';
                errorMessage += '1. Что коллекция "notifications" существует\n';
                errorMessage += '2. Что правила Firestore разрешают запись:\n\n';
                errorMessage += 'match /notifications/{notificationId} {\n';
                errorMessage += '  allow read, write: if request.auth != null;\n';
                errorMessage += '}\n\n';
                errorMessage += 'ИЛИ временно установите:\n\n';
                errorMessage += 'rules_version = "2";\n';
                errorMessage += 'service cloud.firestore {\n';
                errorMessage += '  match /databases/{database}/documents {\n';
                errorMessage += '    match /{document=**} {\n';
                errorMessage += '      allow read, write: if request.auth != null;\n';
                errorMessage += '    }\n';
                errorMessage += '  }\n';
                errorMessage += '}';
                showDetails = true;
            } else if (error.code === 'not-found') {
                errorMessage = 'Древо с таким ID не найдено';
            } else if (error.code === 'invalid-argument') {
                errorMessage = 'Неверные данные в запросе. Проверьте ID дерева.';
            } else if (error.code === 'unavailable') {
                errorMessage = 'Сервис временно недоступен. Проверьте подключение к интернету.';
            } else if (error.code === 'failed-precondition') {
                errorMessage = 'Ошибка базы данных. Попробуйте позже.';
            } else {
                errorMessage += ': ' + error.message;
            }
            
            if (showDetails) {
                const modal = document.createElement('div');
                modal.className = 'modal active';
                modal.innerHTML = `
                    <div class="modal-content" style="max-width: 600px;">
                        <div class="modal-header">
                            <h3><i class="fas fa-exclamation-triangle" style="color: #f44336;"></i> Ошибка присоединения</h3>
                            <button class="btn-close" id="closeErrorModal">&times;</button>
                        </div>
                        <div class="modal-body">
                            <div style="white-space: pre-line; font-family: monospace; background: #f8f9fa; padding: 15px; border-radius: 5px; border-left: 4px solid #f44336; margin-bottom: 15px;">
                                ${errorMessage}
                            </div>
                            <p><strong>Что делать:</strong></p>
                            <ol>
                                <li>Зайдите в <a href="https://console.firebase.google.com/" target="_blank" style="color: #2196F3; text-decoration: underline;">Firebase Console</a></li>
                                <li>Выберите ваш проект "FamilyTreeApp"</li>
                                <li>Перейдите в раздел "Firestore Database"</li>
                                <li>Нажмите "Правила" и обновите правила как указано выше</li>
                                <li>Нажмите "Опубликовать"</li>
                            </ol>
                        </div>
                        <div class="modal-footer">
                            <button class="btn btn-secondary" id="closeErrorBtn">Закрыть</button>
                        </div>
                    </div>
                `;
                
                document.body.appendChild(modal);
                
                modal.querySelector('#closeErrorModal').addEventListener('click', () => modal.remove());
                modal.querySelector('#closeErrorBtn').addEventListener('click', () => modal.remove());
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) modal.remove();
                });
            } else {
                alert(errorMessage);
            }
            
        } finally {
            joinBtn.disabled = false;
            joinBtn.innerHTML = originalText;
        }
    }
    
    
    function showEmptyTreesState() {
        elements.treesContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tree fa-3x"></i>
                <h3>У вас пока нет семейных древ</h3>
                <p>Создайте первое семейное древо, чтобы начать</p>
                <button class="btn btn-primary" id="createTreeBtnEmpty">
                    <i class="fas fa-plus"></i>
                    Создать первое древо
                </button>
            </div>
        `;
        
        const emptyBtn = document.getElementById('createTreeBtnEmpty');
        if (emptyBtn) {
            emptyBtn.addEventListener('click', showCreateTreeModal);
        }
    }
    
    function openTree(treeId) {
        if (!currentUser) {
            alert('Требуется авторизация');
            return;
        }
        window.location.href = `tree.html?treeId=${treeId}`;
    }
    
    function shareTree(treeId, treeName) {
        const joinLink = `${window.location.origin}/index.html?join=${treeId}`;
        
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px;">
                <div class="modal-header">
                    <h3><i class="fas fa-share-alt"></i> Поделиться древо "${treeName}"</h3>
                    <button class="btn-close" id="closeShareModal">&times;</button>
                </div>
                <div class="modal-body">
                    <p>Отправьте эту информацию родственникам:</p>
                    
                    <div class="form-group">
                        <label>ID древа:</label>
                        <div style="display: flex; gap: 10px;">
                            <input type="text" id="shareTreeId" value="${treeId}" readonly style="flex: 1;">
                            <button class="btn btn-secondary" id="copyTreeIdBtn">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label>Ссылка для присоединения:</label>
                        <div style="display: flex; gap: 10px;">
                            <input type="text" id="shareLink" value="${joinLink}" readonly style="flex: 1;">
                            <button class="btn btn-secondary" id="copyLinkBtn">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                    </div>
                    
                    <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                        <p><strong>Инструкция:</strong></p>
                        <ol style="margin: 10px 0 0 20px;">
                            <li>Отправьте ID древа или ссылку родственнику</li>
                            <li>Родственник должен войти в систему</li>
                            <li>Нажать "Присоединиться" и ввести ID</li>
                            <li>Вы подтвердите запрос в уведомлениях</li>
                        </ol>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" id="closeShareBtn">Закрыть</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        modal.querySelector('#closeShareModal').addEventListener('click', () => modal.remove());
        modal.querySelector('#closeShareBtn').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
        
        modal.querySelector('#copyTreeIdBtn').addEventListener('click', () => {
            copyToClipboard(treeId);
            showNotification('ID древа скопирован!', 'success');
        });
        
        modal.querySelector('#copyLinkBtn').addEventListener('click', () => {
            copyToClipboard(joinLink);
            showNotification('Ссылка скопирована!', 'success');
        });
    }
    
    function copyToClipboard(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
    }
    
    function logout() {
        if (confirm('Вы уверены, что хотите выйти?')) {
            auth.signOut().then(() => {
                console.log('✅ Пользователь вышел из системы');
                window.location.href = 'index.html';
            }).catch((error) => {
                console.error('❌ Ошибка при выходе:', error);
                alert('Ошибка при выходе: ' + error.message);
            });
        }
    }
    
    function showNotification(message, type = 'success') {
        document.querySelectorAll('.custom-notification').forEach(n => n.remove());
        
        const notification = document.createElement('div');
        notification.className = `custom-notification notification-${type}`;
        notification.innerHTML = `
            <div style="position: fixed; top: 20px; right: 20px; z-index: 9999; padding: 15px 25px; background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : type === 'warning' ? '#ff9800' : '#2196F3'}; color: white; border-radius: 5px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 10px; animation: slideIn 0.3s ease;">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
        `;
        
        if (!document.querySelector('#custom-notification-styles')) {
            const style = document.createElement('style');
            style.id = 'custom-notification-styles';
            style.textContent = `
                @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
                @keyframes slideOut { from { transform: translateX(0); opacity: 1; } to { transform: translateX(100%); opacity: 0; } }
                .custom-notification { z-index: 10000; }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 5000);
    }
    
    
    function initializeEventListeners() {
        function safeAddEventListener(element, event, handler) {
            if (element) {
                element.addEventListener(event, handler);
            }
        }
        
        safeAddEventListener(elements.createTreeBtn, 'click', showCreateTreeModal);
        safeAddEventListener(elements.createTreeBtn2, 'click', showCreateTreeModal);
        safeAddEventListener(elements.joinTreeBtn, 'click', showJoinTreeModal);
        safeAddEventListener(elements.notificationsBtn, 'click', () => {
            elements.notificationsPanel.classList.toggle('active');
        });
        
        safeAddEventListener(document.getElementById('closeCreateModal'), 'click', hideCreateTreeModal);
        safeAddEventListener(document.getElementById('cancelCreateTree'), 'click', hideCreateTreeModal);
        safeAddEventListener(document.getElementById('closeJoinModal'), 'click', hideJoinTreeModal);
        safeAddEventListener(document.getElementById('cancelJoinTree'), 'click', hideJoinTreeModal);
        safeAddEventListener(document.getElementById('closeNotifications'), 'click', () => {
            elements.notificationsPanel.classList.remove('active');
        });
        
        setTimeout(() => {
            const closeDeleteModal = document.getElementById('closeDeleteModal');
            const cancelDeleteTree = document.getElementById('cancelDeleteTree');
            const confirmDeleteTree = document.getElementById('confirmDeleteTree');
            
            if (closeDeleteModal) safeAddEventListener(closeDeleteModal, 'click', hideDeleteTreeModal);
            if (cancelDeleteTree) safeAddEventListener(cancelDeleteTree, 'click', hideDeleteTreeModal);
            if (confirmDeleteTree) safeAddEventListener(confirmDeleteTree, 'click', deleteTreeWithPassword);
        }, 100);
        
        const confirmCreateBtn = document.getElementById('confirmCreateTree');
        if (confirmCreateBtn) {
            confirmCreateBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                createNewTree();
            });
        }
        
        safeAddEventListener(document.getElementById('confirmJoinTree'), 'click', sendJoinRequest);
        
        safeAddEventListener(elements.logoutBtn, 'click', (e) => {
            e.preventDefault();
            logout();
        });
        
        safeAddEventListener(document.getElementById('mobileLogout'), 'click', (e) => {
            e.preventDefault();
            logout();
        });
        
        safeAddEventListener(document.getElementById('mobilePanelLogout'), 'click', (e) => {
            e.preventDefault();
            logout();
        });
        
        safeAddEventListener(document.getElementById('actionInvite'), 'click', showInviteModal);
        safeAddEventListener(document.getElementById('actionHelp'), 'click', showHelpModal);
        
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });
        
        if (elements.notificationsPanel) {
            elements.notificationsPanel.addEventListener('click', (e) => {
                if (e.target === elements.notificationsPanel) {
                    elements.notificationsPanel.classList.remove('active');
                }
            });
        }
        
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                hideCreateTreeModal();
                hideJoinTreeModal();
                hideDeleteTreeModal();
                document.querySelectorAll('.modal').forEach(modal => {
                    if (modal.id !== 'deleteTreeModal') {
                        modal.remove();
                    }
                });
                if (elements.notificationsPanel) {
                    elements.notificationsPanel.classList.remove('active');
                }
            }
        });
        
        document.addEventListener('click', (e) => {
            if (e.target.closest('.open-tree-btn')) {
                const treeId = e.target.closest('.open-tree-btn').getAttribute('data-tree-id');
                openTree(treeId);
            }
            
            if (e.target.closest('.share-tree-btn')) {
                const btn = e.target.closest('.share-tree-btn');
                const treeId = btn.getAttribute('data-tree-id');
                const treeName = btn.getAttribute('data-tree-name');
                shareTree(treeId, treeName);
            }
            
            if (e.target.closest('.delete-tree-btn')) {
                const btn = e.target.closest('.delete-tree-btn');
                const treeId = btn.getAttribute('data-tree-id');
                const treeName = btn.getAttribute('data-tree-name');
                showDeleteTreeModal(treeId, treeName);
            }
            
            if (e.target.closest('#createTreeBtn3')) {
                showCreateTreeModal();
            }
        });
        
        console.log('✅ Все обработчики инициализированы');
    }
});