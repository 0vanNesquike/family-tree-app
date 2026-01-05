document.addEventListener('DOMContentLoaded', function() {
    console.log('Tree page loaded');
    
    if (typeof vis === 'undefined') {
        console.error('ОШИБКА: Библиотека vis.js не загружена!');
        showErrorInNetworkContainer('Ошибка: Библиотека для отрисовки дерева не загрузилась. Пожалуйста, обновите страницу.');
        return;
    }
    
    console.log('Библиотека vis.js загружена:', typeof vis);
    
    const urlParams = new URLSearchParams(window.location.search);
    const treeId = urlParams.get('treeId');
    
    if (!treeId) {
        alert('Ошибка: не указано древо');
        window.location.href = 'dashboard.html';
        return;
    }
    
    const elements = {
        treeTitle: document.getElementById('treeTitle'),
        treeIdDisplay: document.getElementById('treeIdDisplay'),
        
        treeNetwork: document.getElementById('treeNetwork'),
        peopleList: document.getElementById('peopleList'),
        peopleListContent: document.getElementById('peopleListContent'),
        personSidebar: document.getElementById('personSidebar'),
        personDetails: document.getElementById('personDetails'),
        
        addPersonBtn: document.getElementById('addPersonBtn'),
        viewModeBtn: document.getElementById('viewModeBtn'),
        zoomInBtn: document.getElementById('zoomInBtn'),
        zoomOutBtn: document.getElementById('zoomOutBtn'),
        fitViewBtn: document.getElementById('fitViewBtn'),
        closeSidebar: document.getElementById('closeSidebar'),
        
        personModal: document.getElementById('personModal'),
        personForm: document.getElementById('personForm'),
        modalPersonTitle: document.getElementById('modalPersonTitle'),
        personFirstName: document.getElementById('personFirstName'),
        personLastName: document.getElementById('personLastName'),
        personGender: document.getElementById('personGender'),
        personBirthDate: document.getElementById('personBirthDate'),
        personDeathDate: document.getElementById('personDeathDate'),
        personBio: document.getElementById('personBio'),
        personFather: document.getElementById('personFather'),
        personMother: document.getElementById('personMother'),
        personSpouse: document.getElementById('personSpouse'),
        personId: document.getElementById('personId'),
        editingPersonId: document.getElementById('editingPersonId'),
        savePerson: document.getElementById('savePerson'),
        cancelPerson: document.getElementById('cancelPerson'),
        deletePerson: document.getElementById('deletePerson'),
        closePersonModal: document.getElementById('closePersonModal'),
        
        totalPeople: document.getElementById('totalPeople'),
        femaleCount: document.getElementById('femaleCount'),
        maleCount: document.getElementById('maleCount'),
        oldestAge: document.getElementById('oldestAge'),
        peopleCount: document.getElementById('peopleCount'),
        
        searchInput: document.getElementById('searchInput'),
        
        viewButtons: document.querySelectorAll('[data-view]'),
        
        mobileTreeMenuBtn: document.getElementById('mobileTreeMenuBtn'),
        mobileTreeMenu: document.getElementById('mobileTreeMenu')
    };
    
    let currentTree = null;
    let people = [];
    let network = null;
    let selectedPersonId = null;
    let isEditing = false;
    let isViewMode = false;
    
    function removeUnnecessaryElements() {
        console.log('Удаление ненужных элементов...');
        
        const navRight = document.querySelector('.nav-right');
        if (navRight) {
            const mobileControls = navRight.querySelector('.mobile-controls');
            if (mobileControls) {
                mobileControls.remove();
                console.log('Удален .mobile-controls');
            }
            
            const settingsBtn = document.querySelector('#mobileTreeControls');
            if (settingsBtn && settingsBtn.closest('.mobile-controls')) {
                settingsBtn.remove();
                console.log('Удалена кнопка настроек');
            }
        }
        
        const mobileNavigator = document.querySelector('.mobile-navigator');
        if (mobileNavigator) {
            mobileNavigator.remove();
            console.log('Удален .mobile-navigator');
        }
        
        const mobileTreeActions = document.querySelector('.mobile-tree-actions');
        if (mobileTreeActions) {
            const addBtn = mobileTreeActions.querySelector('#mobileAddPerson');
            const viewToggleBtn = mobileTreeActions.querySelector('#mobileViewToggle');
            
            if (addBtn && viewToggleBtn) {
                const simpleActions = document.createElement('div');
                simpleActions.className = 'mobile-tree-actions-simple';
                simpleActions.style.cssText = `
                    position: fixed;
                    bottom: 1rem;
                    right: 1rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.75rem;
                    z-index: 99;
                `;
                
                simpleActions.appendChild(addBtn.cloneNode(true));
                simpleActions.appendChild(viewToggleBtn.cloneNode(true));
                
                mobileTreeActions.replaceWith(simpleActions);
                console.log('Упрощены мобильные действия');
            }
        }
        
        if (elements.mobileTreeMenu) {
            const menuItems = elements.mobileTreeMenu.querySelectorAll('.tree-menu-item');
            menuItems.forEach(item => {
                const action = item.dataset.action;
                if (action === 'export' || action === 'refresh' || action === 'share' || action === 'help') {
                    item.remove();
                }
            });
            
            const emptyDividers = elements.mobileTreeMenu.querySelectorAll('.tree-menu-divider');
            emptyDividers.forEach(divider => {
                if (!divider.nextElementSibling) {
                    divider.remove();
                }
            });
        }
        
        console.log('✅ Ненужные элементы удалены');
    }
    
    function fixModalZIndex() {
        console.log('Настройка z-index для модальных окон...');
        
        if (elements.personModal) {
            elements.personModal.style.zIndex = '1005';
        }
        
        const zIndexes = {
            '.person-sidebar': '1000',
            '.person-modal': '1005',
            '.mobile-tree-menu': '1002',
            '.mobile-search-panel': '1003'
        };
        
        Object.entries(zIndexes).forEach(([selector, zIndex]) => {
            const element = document.querySelector(selector);
            if (element) {
                element.style.zIndex = zIndex;
            }
        });
        
        console.log('✅ Z-index настроен');
    }
    
    function fixEditingBehavior() {
        console.log('Настройка поведения редактирования...');
        
        window.editPerson = function(personId) {
            if (isViewMode) {
                showNotification('Режим просмотра включен. Переключитесь в режим редактирования.', 'info');
                return;
            }
            
            if (elements.personSidebar.classList.contains('active')) {
                elements.personSidebar.classList.remove('active');
                selectedPersonId = null;
            }
            
            setTimeout(() => {
                editPersonInternal(personId);
            }, 300);
        };
        
        console.log('✅ Поведение редактирования исправлено');
    }
    
    function initialize() {
        console.log('=== ИНИЦИАЛИЗАЦИЯ СТРАНИЦЫ ДЕРЕВА ===');
        
        removeUnnecessaryElements();
        
        fixModalZIndex();
        
        fixEditingBehavior();
        
        initializeEventHandlers();
        
        console.log('✅ Инициализация завершена');
    }
    
    function editPersonInternal(personId) {
        isEditing = true;
        const person = people.find(p => p.id === personId);
        
        if (!person) {
            console.error('Человек не найден:', personId);
            return;
        }
        
        console.log('Редактирование человека:', person);
        
        elements.modalPersonTitle.textContent = 'Редактировать человека';
        elements.personFirstName.value = person.firstName || '';
        elements.personLastName.value = person.lastName || '';
        elements.personGender.value = person.gender || '';
        elements.personBio.value = person.bio || '';
        elements.personFather.value = person.fatherId || '';
        elements.personMother.value = person.motherId || '';
        elements.personSpouse.value = person.spouseId || '';
        elements.editingPersonId.value = personId;
        
        if (person.birthDate) {
            const birthDate = new Date(person.birthDate.seconds * 1000);
            elements.personBirthDate.value = birthDate.toISOString().split('T')[0];
        } else {
            elements.personBirthDate.value = '';
        }
        
        if (person.deathDate) {
            const deathDate = new Date(person.deathDate.seconds * 1000);
            elements.personDeathDate.value = deathDate.toISOString().split('T')[0];
        } else {
            elements.personDeathDate.value = '';
        }
        
        elements.deletePerson.style.display = 'block';
        
        elements.deletePerson.onclick = () => deletePersonDirectly(personId);
        
        elements.personModal.classList.add('active');
        
        setTimeout(() => {
            elements.personFirstName.focus();
        }, 100);
    }
    
    
    function updateUserAvatar(user) {
        console.log('Обновление аватара для пользователя:', user.email);
        const avatar = document.getElementById('treeUserAvatar');
        if (!avatar) {
            console.warn('Аватар пользователя не найден');
            return;
        }
        
        let initials = '??';
        
        if (user.displayName) {
            initials = user.displayName
                .split(' ')
                .map(word => word[0])
                .join('')
                .toUpperCase()
                .substring(0, 2);
        } else if (user.email) {
            initials = user.email
                .split('@')[0]
                .substring(0, 2)
                .toUpperCase();
        }
        
        avatar.innerHTML = initials;
        console.log('Аватар обновлен:', initials);
    }
    
    function showErrorInNetworkContainer(message) {
        console.error('Показываем ошибку в контейнере:', message);
        const treeNetwork = document.getElementById('treeNetwork');
        if (treeNetwork) {
            treeNetwork.innerHTML = `
                <div style="text-align: center; padding: 100px 20px; color: #666;">
                    <i class="fas fa-exclamation-triangle fa-3x" style="color: #ff9800; margin-bottom: 20px;"></i>
                    <h3>Ошибка загрузки</h3>
                    <p>${message}</p>
                    <p style="font-size: 14px; color: #888;">Пожалуйста, обновите страницу или проверьте подключение к интернету.</p>
                    <button onclick="location.reload()" class="btn btn-primary" style="margin-top: 20px;">
                        <i class="fas fa-redo"></i> Обновить страницу
                    </button>
                </div>
            `;
        }
    }
    
    function showEmptyNetworkMessage() {
        const treeNetwork = document.getElementById('treeNetwork');
        if (treeNetwork) {
            treeNetwork.innerHTML = `
                <div style="text-align: center; padding: 100px 20px; color: #666;">
                    <i class="fas fa-users fa-3x" style="margin-bottom: 20px; opacity: 0.5;"></i>
                    <h3>Древо пусто</h3>
                    <p>Добавьте первого человека, чтобы увидеть древо</p>
                    <button class="btn btn-primary" onclick="addNewPerson()" style="margin-top: 20px;">
                        <i class="fas fa-user-plus"></i> Добавить первого человека
                    </button>
                </div>
            `;
        }
    }
    
    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            window.location.href = 'index.html';
            return;
        }
        
        console.log('Пользователь авторизован:', user.email);
        
        initialize();
        
        updateUserAvatar(user);
        
        await loadTreeData(treeId, user.uid);
        
        await loadTreePeople(treeId);
        
        if (people.length > 0) {
            initNetwork();
        } else {
            showEmptyNetworkMessage();
        }
        
        updateStatistics();
        
        initializeViewMode();
    });
    
    async function loadTreeData(treeId, userId) {
        try {
            const treeDoc = await db.collection('trees').doc(treeId).get();
            
            if (!treeDoc.exists) {
                alert('Древо не найдено!');
                window.location.href = 'dashboard.html';
                return;
            }
            
            currentTree = treeDoc.data();
            currentTree.id = treeId;
            
            if (!currentTree.members || !currentTree.members.includes(userId)) {
                alert('У вас нет доступа к этому древу');
                window.location.href = 'dashboard.html';
                return;
            }
            
            elements.treeTitle.textContent = currentTree.name || 'Без названия';
            elements.treeIdDisplay.textContent = `ID: ${treeId}`;
            
            console.log('Древо загружено:', currentTree);
            
        } catch (error) {
            console.error('Ошибка загрузки дерева:', error);
            alert('Ошибка загрузки дерева: ' + error.message);
            window.location.href = 'dashboard.html';
        }
    }
    async function loadTreePeople(treeId) {
        try {
            console.log('Загрузка людей для древа:', treeId);
            
            const peopleSnapshot = await db.collection('trees').doc(treeId)
                .collection('people')
                .orderBy('createdAt', 'desc')
                .get();
            
            console.log('Получено людей:', peopleSnapshot.size);
            
            people = [];
            peopleSnapshot.forEach(doc => {
                const person = doc.data();
                person.id = doc.id;
                people.push(person);
                console.log('Человек:', person.id, person.firstName, 'отец:', person.fatherId, 'мать:', person.motherId, 'супруг:', person.spouseId);
            });
            
            console.log('Люди загружены:', people.length);
            
            updateRelationSelects();
            
            updatePeopleList();
            
        } catch (error) {
            console.error('Ошибка загрузки людей:', error);
            showNotification('Ошибка загрузки людей: ' + error.message, 'error');
        }
    }
    
    function updateRelationSelects() {
        const fatherSelect = elements.personFather;
        const motherSelect = elements.personMother;
        const spouseSelect = elements.personSpouse;
        
        while (fatherSelect.options.length > 1) fatherSelect.remove(1);
        while (motherSelect.options.length > 1) motherSelect.remove(1);
        while (spouseSelect.options.length > 1) spouseSelect.remove(1);
        
        people.forEach(person => {
            const name = getPersonFullName(person);
            const option = new Option(name, person.id);
            const option2 = new Option(name, person.id);
            const option3 = new Option(name, person.id);
            
            if (!person.gender || person.gender === 'male') {
                fatherSelect.add(option);
            }
            
            if (!person.gender || person.gender === 'female') {
                motherSelect.add(option2);
            }
            
            spouseSelect.add(option3);
        });
    }
    
    function getPersonFullName(person) {
        const firstName = person.firstName || '';
        const lastName = person.lastName || '';
        return `${firstName} ${lastName}`.trim() || 'Без имени';
    }
    
    function updatePeopleList() {
        const container = elements.peopleListContent;
        container.innerHTML = '';
        
        if (people.length === 0) {
            container.innerHTML = `
                <div class="empty-list">
                    <i class="fas fa-users fa-2x"></i>
                    <p>В этом древе пока нет людей</p>
                </div>
            `;
            return;
        }
        
        people.forEach(person => {
            const item = document.createElement('div');
            item.className = 'person-list-item';
            item.dataset.personId = person.id;
            
            const initials = getPersonInitials(person);
            const fullName = getPersonFullName(person);
            
            const birthYear = person.birthDate ? 
                new Date(person.birthDate.seconds * 1000).getFullYear() : '?';
            const deathYear = person.deathDate ? 
                new Date(person.deathDate.seconds * 1000).getFullYear() : '';
            
            const avatarHtml = `<div class="person-avatar">${initials}</div>`;
            
            item.innerHTML = `
                ${avatarHtml}
                <div class="person-info">
                    <h4>${fullName}</h4>
                    <p>${birthYear}${deathYear ? ' - ' + deathYear : ''}</p>
                </div>
            `;
            
            item.addEventListener('click', () => showPersonDetails(person.id));
            container.appendChild(item);
        });
        
        elements.peopleCount.textContent = people.length;
    }

    function getPersonInitials(person) {
        const firstName = person.firstName || '';
        const lastName = person.lastName || '';
        
        if (firstName && lastName) {
            return (firstName[0] + lastName[0]).toUpperCase();
        } else if (firstName) {
            return firstName[0].toUpperCase();
        } else if (lastName) {
            return lastName[0].toUpperCase();
        }
        
        return '?';
    }
    
    function initNetwork() {
        console.log('=== ИНИЦИАЛИЗАЦИЯ СЕТИ ===');
        console.log('Всего людей:', people.length);
        
        const networkLoading = document.getElementById('networkLoading');
        if (networkLoading) {
            networkLoading.style.display = 'none';
        }
        
        elements.treeNetwork.innerHTML = '';
        
        const container = elements.treeNetwork;
        
        const nodes = new vis.DataSet();
        const edges = new vis.DataSet();
        
        console.log('=== СОЗДАНИЕ УЗЛОВ ===');
        
        const peopleById = {};
        people.forEach(person => {
            peopleById[person.id] = person;
        });
        
        people.forEach(person => {
            const fullName = getPersonFullName(person);
            const label = fullName.length > 15 ? 
                fullName.substring(0, 12) + '...' : 
                fullName;
            
            let color = {
                background: '#97C2FC',
                border: '#3A7BFF',
                highlight: {
                    background: '#7DB1FF',
                    border: '#2A5BFF'
                }
            };
            
            if (person.gender === 'female') {
                color.background = '#FFB6C1';
                color.border = '#FF6B8B';
                color.highlight.background = '#FFA0B4';
                color.highlight.border = '#FF4D7D';
            } else if (!person.gender) {
                color.background = '#E0E0E0';
                color.border = '#B0B0B0';
                color.highlight.background = '#D0D0D0';
                color.highlight.border = '#909090';
            }
            
            const shape = person.gender === 'female' ? 'ellipse' : 'box';
            
            nodes.add({
                id: person.id,
                label: label,
                title: `${fullName}\nID: ${person.id}`,
                color: color,
                shape: shape,
                size: 40,
                borderWidth: 3,
                font: { 
                    size: 18,
                    face: 'Arial',
                    color: '#333333',
                    bold: { enabled: true }
                },
                margin: 15
            });
            
            console.log(`Добавлен узел: ${person.id} - ${fullName}`);
        });
        
        console.log('=== СОЗДАНИЕ СВЯЗЕЙ ===');
        
        let fatherCount = 0;
        let motherCount = 0;
        let spouseCount = 0;
        
        people.forEach(person => {
            if (person.fatherId && peopleById[person.fatherId]) {
                edges.add({
                    id: `${person.id}-father`,
                    from: person.fatherId,
                    to: person.id,
                    label: 'отец',
                    arrows: 'to',
                    color: '#4A90E2',
                    width: 3,
                    font: { size: 14, background: 'rgba(255,255,255,0.7)' }
                });
                fatherCount++;
                console.log(`Связь ОТЕЦ: ${person.fatherId} -> ${person.id}`);
            } else if (person.fatherId) {
                console.warn(`Отец не найден: ${person.fatherId} для человека ${person.id}`);
            }
            
            if (person.motherId && peopleById[person.motherId]) {
                edges.add({
                    id: `${person.id}-mother`,
                    from: person.motherId,
                    to: person.id,
                    label: 'мать',
                    arrows: 'to',
                    color: '#E2477B',
                    width: 3,
                    font: { size: 14, background: 'rgba(255,255,255,0.7)' }
                });
                motherCount++;
                console.log(`Связь МАТЬ: ${person.motherId} -> ${person.id}`);
            } else if (person.motherId) {
                console.warn(`Мать не найдена: ${person.motherId} для человека ${person.id}`);
            }
            
            if (person.spouseId && peopleById[person.spouseId]) {
                // Проверяем, не добавлена ли уже обратная связь
                const existingSpouseEdge = edges.getIds().find(id => 
                    id === `${person.spouseId}-spouse`
                );
                
                if (!existingSpouseEdge) {
                    edges.add({
                        id: `${person.id}-spouse`,
                        from: person.id,
                        to: person.spouseId,
                        label: 'супруг(а)',
                        dashes: [5, 5],
                        color: '#FF6B6B',
                        width: 3,
                        font: { size: 14, background: 'rgba(255,255,255,0.7)' }
                    });
                    spouseCount++;
                    console.log(`Связь СУПРУГ: ${person.id} <-> ${person.spouseId}`);
                }
            } else if (person.spouseId) {
                console.warn(`Супруг не найден: ${person.spouseId} для человека ${person.id}`);
            }
        });
        
        console.log(`Создано связей: отцов=${fatherCount}, матерей=${motherCount}, супругов=${spouseCount}`);
        console.log('Всего узлов:', nodes.length);
        console.log('Всего связей:', edges.length);
        
        const options = {
            nodes: {
                shape: 'box',
                size: 40,
                font: {
                    size: 18,
                    face: 'Arial',
                    color: '#333333',
                    bold: { enabled: true }
                },
                borderWidth: 3,
                shadow: true,
                margin: 15,
                chosen: {
                    node: function(values, id, selected, hovering) {
                        values.size += 10;
                    }
                }
            },
            edges: {
                width: 3,
                shadow: true,
                smooth: {
                    type: 'continuous',
                    roundness: 0.5
                },
                font: {
                    size: 14,
                    face: 'Arial',
                    color: '#666666',
                    background: 'rgba(255,255,255,0.7)'
                },
                arrows: {
                    to: {
                        enabled: true,
                        scaleFactor: 1.5
                    }
                }
            },
            layout: {
                randomSeed: 2,
                improvedLayout: true,
                hierarchical: {
                    enabled: true,
                    direction: 'LR',
                    sortMethod: 'directed',
                    levelSeparation: 200,
                    nodeSpacing: 150,
                    treeSpacing: 300,
                    blockShifting: true,
                    edgeMinimization: true,
                    parentCentralization: true,
                    shakeTowards: 'leaves'
                }
            },
            physics: {
                enabled: false,
                hierarchicalRepulsion: {
                    centralGravity: 0.0,
                    springLength: 250,
                    springConstant: 0.01,
                    nodeDistance: 200,
                    damping: 0.09
                }
            },
            interaction: {
                hover: true,
                hoverConnectedEdges: true,
                selectConnectedEdges: true,
                tooltipDelay: 200,
                hideEdgesOnDrag: false,
                hideNodesOnDrag: false,
                zoomView: true,
                dragView: true,
                multiselect: true,
                navigationButtons: false,
                keyboard: {
                    enabled: true,
                    speed: {
                        x: 10,
                        y: 10,
                        zoom: 0.02
                    },
                    bindToWindow: true
                }
            },
            manipulation: {
                enabled: false
            }
        };
        
        const data = { nodes, edges };
        network = new vis.Network(container, data, options);
        
        network.on('click', function(params) {
            console.log('Клик по сети:', params);
            if (params.nodes.length > 0) {
                const personId = params.nodes[0];
                console.log('Выбран узел:', personId);
                showPersonDetails(personId);
            }
        });
        
        network.on('doubleClick', function(params) {
            if (params.nodes.length > 0) {
                const personId = params.nodes[0];
                editPerson(personId);
            }
        });
        
        network.once('stabilizationIterationsDone', function() {
            console.log('Сеть стабилизирована');
            network.fit({
                animation: {
                    duration: 1500,
                    easingFunction: 'easeInOutQuad'
                }
            });
        });
        
        network.on('zoom', function(params) {
            console.log('Текущий масштаб:', params.scale);
        });
        
        console.log('=== СЕТЬ ИНИЦИАЛИЗИРОВАНА ===');
        
        if (edges.length === 0 && nodes.length > 1) {
            console.warn('ВНИМАНИЕ: Есть узлы, но нет связей!');
            showNotification('Добавьте родственные связи для построения дерева', 'info');
        }
    }
    
    function updateNetwork() {
        if (!network) {
            if (people.length > 0) {
                initNetwork();
            } else {
                showEmptyNetworkMessage();
            }
            return;
        }
        
        const nodes = network.body.data.nodes;
        const edges = network.body.data.edges;
        
        people.forEach(person => {
            const fullName = getPersonFullName(person);
            const label = fullName.length > 15 ? 
                fullName.substring(0, 12) + '...' : 
                fullName;
            
            let color = {
                background: '#97C2FC',
                border: '#3A7BFF',
                highlight: {
                    background: '#7DB1FF',
                    border: '#2A5BFF'
                }
            };
            
            if (person.gender === 'female') {
                color.background = '#FFB6C1';
                color.border = '#FF6B8B';
                color.highlight.background = '#FFA0B4';
                color.highlight.border = '#FF4D7D';
            } else if (!person.gender) {
                color.background = '#E0E0E0';
                color.border = '#B0B0B0';
                color.highlight.background = '#D0D0D0';
                color.highlight.border = '#909090';
            }
            
            const shape = person.gender === 'female' ? 'ellipse' : 'box';
            
            if (nodes.get(person.id)) {
                nodes.update({
                    id: person.id,
                    label: label,
                    title: `${fullName}\nID: ${person.id}`,
                    color: color,
                    shape: shape,
                    size: 40,
                    borderWidth: 3
                });
            } else {
                nodes.add({
                    id: person.id,
                    label: label,
                    title: `${fullName}\nID: ${person.id}`,
                    color: color,
                    shape: shape,
                    size: 40,
                    borderWidth: 3,
                    font: { 
                        size: 18, 
                        bold: { enabled: true },
                        margin: 15 
                    }
                });
            }
        });
        
        const currentPeopleIds = people.map(p => p.id);
        nodes.getIds().forEach(nodeId => {
            if (!currentPeopleIds.includes(nodeId)) {
                nodes.remove(nodeId);
            }
        });
        
        const peopleById = {};
        people.forEach(person => {
            peopleById[person.id] = person;
        });
        
        const oldEdgeIds = edges.getIds();
        edges.remove(oldEdgeIds);
        
        people.forEach(person => {
            if (person.fatherId && peopleById[person.fatherId]) {
                edges.add({
                    id: `${person.id}-father`,
                    from: person.fatherId,
                    to: person.id,
                    label: 'отец',
                    arrows: 'to',
                    color: '#4A90E2',
                    width: 3
                });
            }
            
            if (person.motherId && peopleById[person.motherId]) {
                edges.add({
                    id: `${person.id}-mother`,
                    from: person.motherId,
                    to: person.id,
                    label: 'мать',
                    arrows: 'to',
                    color: '#E2477B',
                    width: 3
                });
            }
            
            if (person.spouseId && peopleById[person.spouseId]) {
                const existingSpouseEdge = edges.getIds().find(id => 
                    id === `${person.spouseId}-spouse`
                );
                
                if (!existingSpouseEdge) {
                    edges.add({
                        id: `${person.id}-spouse`,
                        from: person.id,
                        to: person.spouseId,
                        label: 'супруг(а)',
                        dashes: [5, 5],
                        color: '#FF6B6B',
                        width: 3
                    });
                }
            }
        });
        
        network.setData({ nodes, edges });
        
        setTimeout(() => {
            network.fit({
                animation: {
                    duration: 800,
                    easingFunction: 'easeInOutQuad'
                }
            });
        }, 300);
    }
    
    function showPersonDetails(personId) {
        selectedPersonId = personId;
        const person = people.find(p => p.id === personId);
        
        if (!person) return;
        
        elements.personSidebar.classList.add('active');
        
        const birthDate = person.birthDate ? 
            new Date(person.birthDate.seconds * 1000).toLocaleDateString('ru-RU') : 'Не указано';
        const deathDate = person.deathDate ? 
            new Date(person.deathDate.seconds * 1000).toLocaleDateString('ru-RU') : 'Жив';
        
        const fatherName = person.fatherId ? 
            getPersonFullName(people.find(p => p.id === person.fatherId)) : 'Не указан';
        const motherName = person.motherId ? 
            getPersonFullName(people.find(p => p.id === person.motherId)) : 'Не указана';
        const spouseName = person.spouseId ? 
            getPersonFullName(people.find(p => p.id === person.spouseId)) : 'Не указан(а)';
        
        const children = people.filter(p => 
            p.fatherId === personId || p.motherId === personId
        );
        
        const initials = getPersonInitials(person);
        const fullName = getPersonFullName(person);
        
        const avatarHtml = `<div class="person-avatar-large">${initials}</div>`;
        
        let html = `
            <div class="person-details">
                <div class="person-header">
                    ${avatarHtml}
                    <div class="person-name-large">
                        <h3>${fullName}</h3>
                        <p>${person.gender === 'male' ? 'Мужчина' : 
                            person.gender === 'female' ? 'Женщина' : 'Пол не указан'}</p>
                    </div>
                </div>
                
                <div class="details-grid">
                    <div class="detail-item">
                        <label>Дата рождения</label>
                        <p>${birthDate}</p>
                    </div>
                    <div class="detail-item">
                        <label>Дата смерти</label>
                        <p>${deathDate}</p>
                    </div>
                    <div class="detail-item">
                        <label>Отец</label>
                        <p>${fatherName}</p>
                    </div>
                    <div class="detail-item">
                        <label>Мать</label>
                        <p>${motherName}</p>
                    </div>
                </div>
        `;
        
        if (person.bio) {
            html += `
                <div class="bio-section">
                    <h4>Биография</h4>
                    <p style="white-space: pre-line;">${person.bio}</p>
                </div>
            `;
        }
        
        if (children.length > 0) {
            html += `
                <div class="relations-section">
                    <h4>Дети (${children.length})</h4>
                    <div class="relation-links">
            `;
            
            children.forEach(child => {
                const childName = getPersonFullName(child);
                html += `
                    <a href="#" class="relation-link" onclick="event.preventDefault(); showPersonDetails('${child.id}')">
                        <i class="fas fa-child"></i>
                        ${childName}
                    </a>
                `;
            });
            
            html += `
                    </div>
                </div>
            `;
        }
        
        if (person.spouseId) {
            html += `
                <div class="relations-section">
                    <h4>Супруг(а)</h4>
                    <div class="relation-links">
                        <a href="#" class="relation-link" onclick="event.preventDefault(); showPersonDetails('${person.spouseId}')">
                            <i class="fas fa-heart"></i>
                            ${spouseName}
                        </a>
                    </div>
                </div>
            `;
        }
        
        html += `
                <div class="person-actions" style="margin-top: 30px; display: flex; gap: 10px;">
                    <button class="btn btn-primary" onclick="editPerson('${personId}')">
                        <i class="fas fa-edit"></i> Редактировать
                    </button>
                    <button class="btn btn-danger" onclick="deletePersonDirectly('${personId}')">
                        <i class="fas fa-trash"></i> Удалить
                    </button>
                </div>
            </div>
        `;
        
        elements.personDetails.innerHTML = html;
        
        document.querySelectorAll('.person-list-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.personId === personId) {
                item.classList.add('active');
            }
        });
        
        if (network) {
            network.selectNodes([personId]);
            network.focus(personId, {
                scale: 1.2,
                animation: {
                    duration: 1000,
                    easingFunction: 'easeInOutQuad'
                }
            });
        }
    }
    
    function addNewPerson() {
        if (isViewMode) {
            showNotification('Режим просмотра включен. Переключитесь в режим редактирования.', 'info');
            return;
        }
        
        if (elements.personSidebar.classList.contains('active')) {
            elements.personSidebar.classList.remove('active');
            selectedPersonId = null;
        }
        
        isEditing = false;
        
        elements.modalPersonTitle.textContent = 'Добавить нового человека';
        elements.personForm.reset();
        elements.editingPersonId.value = '';
        elements.deletePerson.style.display = 'none';
        
        updateRelationSelects();
        
        elements.personModal.classList.add('active');
        
        setTimeout(() => {
            elements.personFirstName.focus();
        }, 100);
    }
    
    async function savePerson() {
        if (isViewMode) {
            showNotification('Режим просмотра включен. Переключитесь в режим редактирования.', 'info');
            return;
        }
        
        const personData = {
            firstName: elements.personFirstName.value.trim(),
            lastName: elements.personLastName.value.trim(),
            gender: elements.personGender.value || null,
            bio: elements.personBio.value.trim() || null,
            fatherId: elements.personFather.value || null,
            motherId: elements.personMother.value || null,
            spouseId: elements.personSpouse.value || null,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        if (elements.personBirthDate.value) {
            personData.birthDate = firebase.firestore.Timestamp.fromDate(new Date(elements.personBirthDate.value));
        }
        
        if (elements.personDeathDate.value) {
            personData.deathDate = firebase.firestore.Timestamp.fromDate(new Date(elements.personDeathDate.value));
        }
        
        if (!personData.firstName) {
            alert('Пожалуйста, введите имя');
            return;
        }
        
        const user = auth.currentUser;
        if (!user) {
            alert('Ошибка: пользователь не авторизован');
            return;
        }
        
        const saveBtn = elements.savePerson;
        const originalText = saveBtn.innerHTML;
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Сохранение...';
        
        try {
            console.log('Сохранение человека для древа:', treeId);
            
            if (isEditing) {
                const personId = elements.editingPersonId.value;
                console.log('Обновление человека:', personId);
                
                await db.collection('trees').doc(treeId)
                    .collection('people').doc(personId)
                    .update(personData);
                
                console.log('Человек обновлен:', personId);
                
            } else {
                personData.createdAt = firebase.firestore.FieldValue.serverTimestamp();
                personData.creatorId = user.uid;
                
                console.log('Добавление нового человека...');
                
                const docRef = await db.collection('trees').doc(treeId)
                    .collection('people')
                    .add(personData);
                
                console.log('Человек добавлен с ID:', docRef.id);
            }
            
            elements.personModal.classList.remove('active');
            
            await loadTreePeople(treeId);
            
            updateNetwork();
            
            updateStatistics();
            
            showNotification(isEditing ? 'Человек обновлен!' : 'Человек добавлен!', 'success');
            
        } catch (error) {
            console.error('Ошибка сохранения человека:', error);
            console.error('Код ошибки:', error.code);
            console.error('Сообщение:', error.message);
            
            let errorMessage = 'Ошибка сохранения: ';
            
            if (error.code === 'permission-denied') {
                errorMessage += 'Нет прав для сохранения. Возможно, вы не являетесь создателем этого древа.';
            } else if (error.code === 'not-found') {
                errorMessage += 'Древо не найдено.';
            } else {
                errorMessage += error.message;
            }
            
            alert(errorMessage);
        } finally {
            saveBtn.disabled = false;
            saveBtn.innerHTML = originalText;
        }
    }
    
    async function deletePersonDirectly(personId) {
        if (isViewMode) {
            showNotification('Режим просмотра включен. Переключитесь в режим редактирования.', 'info');
            return;
        }
        
        if (!confirm('Вы уверены, что хотите удалить этого человека и все связи с ним?')) {
            return;
        }
        
        console.log('Прямое удаление человека:', personId);
        
        try {
            await db.collection('trees').doc(treeId)
                .collection('people').doc(personId)
                .delete();
            
            console.log('Человек удален из Firestore');
            
            await updateRelationsAfterDeletion(personId);
            
            elements.personSidebar.classList.remove('active');
            selectedPersonId = null;
            
            await loadTreePeople(treeId);
            
            updateNetwork();
            
            updateStatistics();
            
            alert('Человек удален!');
            
        } catch (error) {
            console.error('Ошибка удаления человека:', error);
            alert('Ошибка удаления: ' + error.message);
        }
    }
    
    async function deletePerson() {
        const personId = elements.editingPersonId.value;
        await deletePersonDirectly(personId);
        elements.personModal.classList.remove('active');
    }
    
    async function updateRelationsAfterDeletion(deletedPersonId) {
        try {
            const batch = db.batch();
            
            const fatherDocs = await db.collection('trees').doc(treeId)
                .collection('people')
                .where('fatherId', '==', deletedPersonId)
                .get();
            
            fatherDocs.forEach(doc => {
                batch.update(doc.ref, { fatherId: null });
            });
            
            const motherDocs = await db.collection('trees').doc(treeId)
                .collection('people')
                .where('motherId', '==', deletedPersonId)
                .get();
            
            motherDocs.forEach(doc => {
                batch.update(doc.ref, { motherId: null });
            });
            
            const spouseDocs = await db.collection('trees').doc(treeId)
                .collection('people')
                .where('spouseId', '==', deletedPersonId)
                .get();
            
            spouseDocs.forEach(doc => {
                batch.update(doc.ref, { spouseId: null });
            });
            
            await batch.commit();
            
            console.log('Связи обновлены после удаления');
            
        } catch (error) {
            console.error('Ошибка обновления связей:', error);
        }
    }
    
    function updateStatistics() {
        if (!people.length) {
            elements.totalPeople.textContent = '0';
            elements.femaleCount.textContent = '0';
            elements.maleCount.textContent = '0';
            elements.oldestAge.textContent = '-';
            return;
        }
        
        elements.totalPeople.textContent = people.length;
        
        const females = people.filter(p => p.gender === 'female').length;
        const males = people.filter(p => p.gender === 'male').length;
        
        elements.femaleCount.textContent = females;
        elements.maleCount.textContent = males;
        
        let oldest = null;
        let oldestAge = 0;
        
        people.forEach(person => {
            if (person.birthDate) {
                const birthYear = new Date(person.birthDate.seconds * 1000).getFullYear();
                const age = new Date().getFullYear() - birthYear;
                
                if (age > oldestAge) {
                    oldestAge = age;
                    oldest = person;
                }
            }
        });
        
        if (oldest) {
            const oldestName = getPersonFullName(oldest);
            elements.oldestAge.textContent = `${oldestAge} лет`;
        } else {
            elements.oldestAge.textContent = '-';
        }
    }
    
    function showNotification(message, type = 'info') {
        document.querySelectorAll('.notification').forEach(n => n.remove());
        
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div style="position: fixed; top: 20px; right: 20px; z-index: 9999; padding: 15px 25px; background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : type === 'warning' ? '#ff9800' : '#2196F3'}; color: white; border-radius: 5px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 10px; animation: slideIn 0.3s ease;">
                <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
        `;
        
        if (!document.querySelector('#notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }
    
    
    function initializeViewMode() {
        console.log('Инициализация режима просмотра...');
        
        if (!elements.viewModeBtn) {
            console.error('Кнопка режима просмотра не найдена!');
            return;
        }
        
        console.log('Кнопка режима просмотра найдена');
        
        isViewMode = false;
        elements.viewModeBtn.innerHTML = '<i class="fas fa-project-diagram"></i> Режим просмотра';
        elements.viewModeBtn.classList.remove('btn-primary');
        elements.viewModeBtn.classList.add('btn-secondary');
        
        if (elements.addPersonBtn) {
            elements.addPersonBtn.style.display = 'flex';
        }
        
        elements.viewModeBtn.addEventListener('click', function() {
            console.log('Клик по кнопке режима просмотра, текущий режим:', isViewMode);
            
            isViewMode = !isViewMode;
            
            if (isViewMode) {
                console.log('Включаем режим просмотра');
                this.innerHTML = '<i class="fas fa-edit"></i> Режим редактирования';
                this.classList.remove('btn-secondary');
                this.classList.add('btn-primary');
            
                if (elements.addPersonBtn) {
                    elements.addPersonBtn.style.display = 'none';
                }
                
                if (network) {
                    network.setOptions({
                        interaction: {
                            dragNodes: false,
                            dragView: true,
                            zoomView: true,
                            selectable: true,
                            multiselect: false
                        }
                    });
                    console.log('Сеть переведена в режим просмотра');
                }
                
                showNotification('Режим просмотра включен. Редактирование отключено.', 'info');
            } else {
                console.log('Выключаем режим просмотра');
                this.innerHTML = '<i class="fas fa-project-diagram"></i> Режим просмотра';
                this.classList.remove('btn-primary');
                this.classList.add('btn-secondary');
                
                if (elements.addPersonBtn) {
                    elements.addPersonBtn.style.display = 'flex';
                }
                
                if (network) {
                    network.setOptions({
                        interaction: {
                            dragNodes: true,
                            dragView: true,
                            zoomView: true,
                            selectable: true,
                            multiselect: true
                        }
                    });
                    console.log('Сеть переведена в режим редактирования');
                }
                
                showNotification('Режим редактирования включен.', 'info');
            }
        });
        
        console.log('Обработчик режима просмотра установлен');
    }
    
    
    function initializeEventHandlers() {
        console.log('Инициализация обработчиков событий...');
        
        if (elements.addPersonBtn) {
            elements.addPersonBtn.addEventListener('click', addNewPerson);
        }
        
        if (elements.closeSidebar) {
            elements.closeSidebar.addEventListener('click', () => {
                elements.personSidebar.classList.remove('active');
                selectedPersonId = null;
            });
        }
        
        if (elements.zoomInBtn) {
            elements.zoomInBtn.addEventListener('click', () => {
                if (network) {
                    const currentScale = network.getScale();
                    network.moveTo({
                        scale: currentScale * 1.3,
                        animation: {
                            duration: 500,
                            easingFunction: 'easeInOutQuad'
                        }
                    });
                }
            });
        }
        
        if (elements.zoomOutBtn) {
            elements.zoomOutBtn.addEventListener('click', () => {
                if (network) {
                    const currentScale = network.getScale();
                    network.moveTo({
                        scale: currentScale * 0.7,
                        animation: {
                            duration: 500,
                            easingFunction: 'easeInOutQuad'
                        }
                    });
                }
            });
        }
        
        if (elements.fitViewBtn) {
            elements.fitViewBtn.addEventListener('click', () => {
                if (network) {
                    network.fit({
                        animation: {
                            duration: 1000,
                            easingFunction: 'easeInOutQuad'
                        }
                    });
                }
            });
        }
        
        if (elements.viewButtons && elements.viewButtons.length > 0) {
            elements.viewButtons.forEach(btn => {
                btn.addEventListener('click', function() {
                    const view = this.dataset.view;
                    
                    elements.viewButtons.forEach(b => b.classList.remove('active'));
                    this.classList.add('active');
                    
                    if (view === 'tree') {
                        elements.treeNetwork.classList.remove('hidden');
                        elements.peopleList.classList.add('hidden');
                        
                        if (network && people.length > 0) {
                            setTimeout(() => {
                                network.fit({ 
                                    animation: {
                                        duration: 800,
                                        easingFunction: 'easeInOutQuad'
                                    }
                                });
                            }, 100);
                        }
                    } else {
                        elements.treeNetwork.classList.add('hidden');
                        elements.peopleList.classList.remove('hidden');
                    }
                });
            });
        }
        
        if (elements.searchInput) {
            elements.searchInput.addEventListener('input', function() {
                const searchTerm = this.value.toLowerCase();
                
                document.querySelectorAll('.person-list-item').forEach(item => {
                    const personId = item.dataset.personId;
                    const person = people.find(p => p.id === personId);
                    
                    if (!person) return;
                    
                    const fullName = getPersonFullName(person).toLowerCase();
                    const bio = (person.bio || '').toLowerCase();
                    
                    if (fullName.includes(searchTerm) || bio.includes(searchTerm)) {
                        item.style.display = 'flex';
                    } else {
                        item.style.display = 'none';
                    }
                });
                
                if (network && searchTerm) {
                    const matchingNodes = people
                        .filter(p => {
                            const fullName = getPersonFullName(p).toLowerCase();
                            const bio = (p.bio || '').toLowerCase();
                            return fullName.includes(searchTerm) || bio.includes(searchTerm);
                        })
                        .map(p => p.id);
                    
                    network.selectNodes(matchingNodes);
                }
            });
        }
        
        if (elements.personForm) {
            elements.personForm.addEventListener('submit', function(e) {
                e.preventDefault();
                const saveBtn = elements.savePerson;
                if (saveBtn.disabled) return;
                
                saveBtn.disabled = true;
                saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Сохранение...';
                
                savePerson().finally(() => {
                    saveBtn.disabled = false;
                    saveBtn.innerHTML = 'Сохранить';
                });
            });
        }
        
        if (elements.cancelPerson) {
            elements.cancelPerson.addEventListener('click', () => {
                elements.personModal.classList.remove('active');
            });
        }
        
        if (elements.closePersonModal) {
            elements.closePersonModal.addEventListener('click', () => {
                elements.personModal.classList.remove('active');
            });
        }
        
        if (elements.deletePerson) {
            elements.deletePerson.addEventListener('click', deletePerson);
        }
        
        if (elements.personModal) {
            elements.personModal.addEventListener('click', (e) => {
                if (e.target === elements.personModal) {
                    elements.personModal.classList.remove('active');
                }
            });
        }
        
        if (elements.mobileTreeMenuBtn && elements.mobileTreeMenu) {
            elements.mobileTreeMenuBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                elements.mobileTreeMenu.classList.add('active');
            });
            
            const closeTreeMenu = document.getElementById('closeTreeMenu');
            if (closeTreeMenu) {
                closeTreeMenu.addEventListener('click', () => {
                    elements.mobileTreeMenu.classList.remove('active');
                });
            }
            
            document.addEventListener('click', (e) => {
                if (!elements.mobileTreeMenu.contains(e.target) && 
                    !elements.mobileTreeMenuBtn.contains(e.target)) {
                    elements.mobileTreeMenu.classList.remove('active');
                }
            });
            
            const menuItems = elements.mobileTreeMenu.querySelectorAll('.tree-menu-item');
            menuItems.forEach(item => {
                item.addEventListener('click', function() {
                    const action = this.dataset.action;
                    handleTreeMenuAction(action);
                    elements.mobileTreeMenu.classList.remove('active');
                });
            });
            
            function handleTreeMenuAction(action) {
                switch(action) {
                    case 'zoom-in':
                        document.getElementById('zoomInBtn').click();
                        break;
                    case 'zoom-out':
                        document.getElementById('zoomOutBtn').click();
                        break;
                    case 'fit-view':
                        document.getElementById('fitViewBtn').click();
                        break;
                }
            }
        }
        
        const mobileAddPerson = document.getElementById('mobileAddPerson');
        if (mobileAddPerson) {
            mobileAddPerson.addEventListener('click', function() {
                addNewPerson();
            });
        }
        
        const mobileViewToggle = document.getElementById('mobileViewToggle');
        if (mobileViewToggle) {
            mobileViewToggle.addEventListener('click', function() {
                const isListView = document.querySelector('[data-view="list"]').classList.contains('active');
                const targetView = isListView ? 'tree' : 'list';
                document.querySelector(`[data-view="${targetView}"]`).click();
                
                const icon = this.querySelector('i');
                const text = this.querySelector('span');
                if (targetView === 'list') {
                    icon.className = 'fas fa-network-wired';
                    text.textContent = 'Дерево';
                } else {
                    icon.className = 'fas fa-list';
                    text.textContent = 'Список';
                }
            });
        }
        
        console.log('✅ Обработчики событий инициализированы');
    }
    
    window.showPersonDetails = showPersonDetails;
    window.deletePersonDirectly = deletePersonDirectly;
    window.addNewPerson = addNewPerson;
});