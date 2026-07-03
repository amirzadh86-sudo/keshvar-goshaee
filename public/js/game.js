// ==================== GAME STATE ====================
let socket = null;
let currentGame = null;
let currentPlayerId = null;
let selectedCity = null;
let selectedBuildCity = null;
let attackMode = false;
let currentChatTab = 'public';
let rpsTimer = null;
let rpsTimeLeft = 10;

// ==================== INITIALIZATION ====================
function init() {
    connectToServer();
    setupColorPicker();
}

function connectToServer() {
    socket = io();
    
    socket.on('connect', () => {
        console.log('به سرور متصل شدیم');
    });
    
    socket.on('disconnect', () => {
        showNotification('اتصال به سرور قطع شد', 'danger');
    });
    
    // رویدادهای بازی
    socket.on('player-joined', (data) => {
        updateLobby(data.game);
    });
    
    socket.on('game-started', (data) => {
        startGameUI(data);
    });
    
    socket.on('combat-result', (result) => {
        showCombatResult(result);
    });
    
    socket.on('game-update', (data) => {
        updateGameState(data);
    });
    
    socket.on('turn-changed', (data) => {
        updateTurnIndicator(data);
    });
    
    socket.on('notification', (data) => {
        showNotification(data.message, data.type);
    });
    
    socket.on('new-message', (message) => {
        addChatMessage(message);
    });
    
    socket.on('private-message', (message) => {
        addChatMessage(message, true);
    });
    
    socket.on('ally-request', (data) => {
        showAllyRequest(data);
    });
    
    socket.on('ally-formed', (data) => {
        showNotification('اتحاد جدید تشکیل شد!', 'success');
        updateGameState(getGameState());
    });
    
    socket.on('player-surrendered', (data) => {
        showNotification(`${data.playerId} تسلیم شد!`, 'warning');
        updateGameState(data.game);
    });
    
    socket.on('player-disconnected', (data) => {
        showNotification('یک بازیکن از بازی خارج شد', 'warning');
        updateGameState(data.game);
    });
}

function setupColorPicker() {
    const colors = document.querySelectorAll('.color-option');
    colors.forEach(color => {
        color.addEventListener('click', () => {
            colors.forEach(c => c.classList.remove('selected'));
            color.classList.add('selected');
        });
    });
    
    // انتخاب پیش‌فرض
    if (colors.length > 0) {
        colors[0].classList.add('selected');
    }
}

// ==================== PAGE NAVIGATION ====================
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
}

function showLanding() {
    showPage('landing-page');
}

function showCreateGame() {
    document.getElementById('setup-title').textContent = 'ایجاد بازی جدید';
    document.getElementById('game-code-group').style.display = 'none';
    document.getElementById('setup-submit').textContent = 'ایجاد بازی';
    document.getElementById('setup-submit').onclick = createGame;
    showPage('setup-page');
}

function showJoinGame() {
    document.getElementById('setup-title').textContent = 'ورود به بازی';
    document.getElementById('game-code-group').style.display = 'block';
    document.getElementById('setup-submit').textContent = 'ورود به بازی';
    document.getElementById('setup-submit').onclick = joinGame;
    showPage('setup-page');
}

// ==================== GAME CREATION & JOIN ====================
function createGame() {
    const name = document.getElementById('player-name').value.trim();
    const countryName = document.getElementById('country-name').value.trim();
    const color = document.querySelector('.color-option.selected')?.dataset.color;
    
    if (!name) {
        showNotification('لطفاً نام خود را وارد کنید', 'warning');
        return;
    }
    if (!countryName) {
        showNotification('لطفاً نام کشور را وارد کنید', 'warning');
        return;
    }
    if (!color) {
        showNotification('لطفاً رنگ کشور را انتخاب کنید', 'warning');
        return;
    }
    
    socket.emit('create-game', { name, countryName, color }, (response) => {
        if (response.success) {
            currentPlayerId = socket.id;
            currentGame = response.game;
            showLobby(response.game);
        } else {
            showNotification(response.error || 'خطا در ایجاد بازی', 'danger');
        }
    });
}

function joinGame() {
    const name = document.getElementById('player-name').value.trim();
    const countryName = document.getElementById('country-name').value.trim();
    const color = document.querySelector('.color-option.selected')?.dataset.color;
    const gameCode = document.getElementById('game-code').value.trim().toUpperCase();
    
    if (!name) {
        showNotification('لطفاً نام خود را وارد کنید', 'warning');
        return;
    }
    if (!countryName) {
        showNotification('لطفاً نام کشور را وارد کنید', 'warning');
        return;
    }
    if (!color) {
        showNotification('لطفاً رنگ کشور را انتخاب کنید', 'warning');
        return;
    }
    if (!gameCode) {
        showNotification('لطفاً کد بازی را وارد کنید', 'warning');
        return;
    }
    
    socket.emit('join-game', { gameId: gameCode, name, countryName, color }, (response) => {
        if (response.success) {
            currentPlayerId = socket.id;
            currentGame = response.game;
            showLobby(response.game);
        } else {
            showNotification(response.error || 'خطا در ورود به بازی', 'danger');
        }
    });
}

function showLobby(game) {
    showPage('lobby-page');
    document.getElementById('lobby-game-code').textContent = game.id;
    updateLobby(game);
}

function updateLobby(game) {
    const playersList = document.getElementById('lobby-players');
    playersList.innerHTML = '';
    
    game.players.forEach((player, index) => {
        const card = document.createElement('div');
        card.className = `player-card ${player.id === currentPlayerId ? 'you' : ''}`;
        card.innerHTML = `
            <div class="player-avatar" style="background: ${player.color}">
                ${index === 0 ? '👑' : '🎮'}
            </div>
            <div class="player-info">
                <h4>${player.name}</h4>
                <p>${player.countryName}</p>
            </div>
            <span class="player-status ${index === 0 ? 'host' : ''}">
                ${index === 0 ? 'میزبان' : 'آماده'}
            </span>
        `;
        playersList.appendChild(card);
    });
    
    // دکمه شروع بازی
    const startBtn = document.getElementById('start-game-btn');
    const waitingText = document.getElementById('lobby-waiting');
    
    if (game.players.length >= 2 && game.hostId === currentPlayerId) {
        startBtn.disabled = false;
        waitingText.textContent = `${game.players.length} بازیکن آماده - آماده شروع!`;
    } else if (game.players.length < 2) {
        startBtn.disabled = true;
        waitingText.textContent = `در انتظار بازیکنان... (${game.players.length}/2 حداقل)`;
    } else {
        startBtn.disabled = true;
        waitingText.textContent = 'در انتظار میزبان برای شروع...';
    }
}

function startGame() {
    socket.emit('start-game', {}, (response) => {
        if (!response.success) {
            showNotification(response.error || 'خطا در شروع بازی', 'danger');
        }
    });
}

// ==================== GAME UI ====================
function startGameUI(game) {
    showPage('game-page');
    currentGame = game;
    renderMap(game);
    updatePlayersList(game);
    updateTurnIndicator({ currentTurn: game.currentTurn, players: game.players });
    renderActions();
}

function updateGameState(game) {
    if (!game) return;
    currentGame = game;
    
    if (game.phase === 'finished') {
        showGameOver(game);
        return;
    }
    
    renderMap(game);
    updatePlayersList(game);
    updateTurnIndicator({ currentTurn: game.currentTurn, players: game.players });
    
    // به‌روزرسانی پنل اطلاعات اگر شهری انتخاب شده
    if (selectedCity) {
        const city = game.cities.find(c => c.id === selectedCity);
        if (city) {
            showCityInfo(city);
        }
    }
}

function renderMap(game) {
    const mapSvg = document.getElementById('game-map');
    const connectionsGroup = document.getElementById('connections');
    const citiesGroup = document.getElementById('cities');
    
    // پاک کردن نقشه
    connectionsGroup.innerHTML = '';
    citiesGroup.innerHTML = '';
    
    // رسم connections
    const drawnConnections = new Set();
    game.cities.forEach(city => {
        city.neighbors.forEach(neighborId => {
            const connectionKey = [city.id, neighborId].sort().join('-');
            if (!drawnConnections.has(connectionKey)) {
                const neighbor = game.cities.find(c => c.id === neighborId);
                if (neighbor) {
                    drawnConnections.add(connectionKey);
                    
                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.setAttribute('x1', city.x);
                    line.setAttribute('y1', city.y);
                    line.setAttribute('x2', neighbor.x);
                    line.setAttribute('y2', neighbor.y);
                    line.setAttribute('class', 'connection-line');
                    connectionsGroup.appendChild(line);
                }
            }
        });
    });
    
    // رسم شهرها
    game.cities.forEach(city => {
        const owner = game.players.find(p => p.id === city.owner);
        const ownerColor = owner ? owner.color : '#666';
        
        const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        group.setAttribute('class', `city-group ${selectedCity === city.id ? 'selected-city' : ''} ${city.owner && city.owner !== currentPlayerId ? 'enemy' : ''}`);
        group.setAttribute('data-city-id', city.id);
        group.onclick = () => selectCity(city.id);
        
        // دایره پس‌زمینه
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', city.x);
        circle.setAttribute('cy', city.y);
        circle.setAttribute('r', '30');
        circle.setAttribute('fill', ownerColor);
        circle.setAttribute('class', `city-bg ${city.recentlyCaptured ? 'recently-captured' : ''}`);
        circle.setAttribute('stroke', '#fff');
        circle.setAttribute('stroke-width', city.id === selectedCity ? '4' : '2');
        group.appendChild(circle);
        
        // نام شهر
        const name = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        name.setAttribute('x', city.x);
        name.setAttribute('y', city.y + 50);
        name.setAttribute('class', 'city-name');
        name.textContent = city.name;
        group.appendChild(name);
        
        // آیکون‌های ساختمان
        let iconY = city.y - 5;
        if (city.buildings?.castle) {
            const castleIcon = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            castleIcon.setAttribute('x', city.x - 15);
            castleIcon.setAttribute('y', iconY);
            castleIcon.setAttribute('class', 'city-icon');
            castleIcon.textContent = '🏰';
            group.appendChild(castleIcon);
            iconY -= 15;
        }
        
        if (city.buildings?.port) {
            const portIcon = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            portIcon.setAttribute('x', city.x);
            portIcon.setAttribute('y', iconY);
            portIcon.setAttribute('class', 'city-icon');
            portIcon.textContent = '⚓';
            group.appendChild(portIcon);
            iconY -= 15;
        }
        
        if (city.buildings?.watchtower) {
            const towerIcon = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            towerIcon.setAttribute('x', city.x + 15);
            towerIcon.setAttribute('y', iconY);
            towerIcon.setAttribute('class', 'city-icon');
            towerIcon.textContent = '🗼';
            group.appendChild(towerIcon);
        }
        
        // نوار ساخت
        if (city.construction && city.construction.type) {
            const buildNames = { castle: 'قلعه', port: 'اسکله', watchtower: 'برج' };
            const progress = 1 - (city.construction.turnsLeft / 3);
            
            const progressRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            progressRect.setAttribute('x', city.x - 25);
            progressRect.setAttribute('y', city.y + 25);
            progressRect.setAttribute('width', 50);
            progressRect.setAttribute('height', 6);
            progressRect.setAttribute('rx', 3);
            progressRect.setAttribute('fill', 'rgba(0,0,0,0.5)');
            group.appendChild(progressRect);
            
            const progressFill = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            progressFill.setAttribute('x', city.x - 25);
            progressFill.setAttribute('y', city.y + 25);
            progressFill.setAttribute('width', 50 * progress);
            progressFill.setAttribute('height', 6);
            progressFill.setAttribute('rx', 3);
            progressFill.setAttribute('fill', '#F39C12');
            group.appendChild(progressFill);
            
            const buildLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            buildLabel.setAttribute('x', city.x);
            buildLabel.setAttribute('y', city.y + 40);
            buildLabel.setAttribute('class', 'construction-indicator');
            buildLabel.setAttribute('fill', '#F39C12');
            buildLabel.setAttribute('text-anchor', 'middle');
            buildLabel.textContent = `🔨 ${buildNames[city.construction.type]}`;
            group.appendChild(buildLabel);
        }
        
        citiesGroup.appendChild(group);
    });
}

function updatePlayersList(game) {
    const list = document.getElementById('players-list-game');
    list.innerHTML = '';
    
    const currentTurnPlayer = game.players[game.currentTurn];
    
    game.players.forEach((player, index) => {
        const card = document.createElement('div');
        card.className = `game-player-card ${index === game.currentTurn ? 'current-turn' : ''} ${player.defeated ? 'defeated' : ''}`;
        
        card.innerHTML = `
            <div class="game-player-avatar" style="background: ${player.color}">
                ${index === game.currentTurn ? '👑' : '🎮'}
            </div>
            <div class="game-player-info">
                <h5>${player.countryName}</h5>
                <p>${player.name}</p>
            </div>
            ${index === game.currentTurn ? '<span class="game-player-turn">نوبت</span>' : ''}
        `;
        
        list.appendChild(card);
    });
}

function updateTurnIndicator(data) {
    const indicator = document.getElementById('turn-indicator');
    const text = document.getElementById('current-turn-text');
    
    if (data.currentTurn !== undefined && currentGame) {
        const currentPlayer = currentGame.players[data.currentTurn];
        if (currentPlayer) {
            text.textContent = `نوبت: ${currentPlayer.countryName}`;
            indicator.style.borderColor = currentPlayer.color;
            
            if (currentPlayer.id === currentPlayerId) {
                indicator.innerHTML = '<span class="turn-icon">⭐</span><span id="current-turn-text">نوبت شماست!</span>';
            } else {
                indicator.innerHTML = `<span class="turn-icon">⏳</span><span id="current-turn-text">نوبت: ${currentPlayer.countryName}</span>`;
            }
        }
    }
    
    renderActions();
}

function renderActions() {
    const panel = document.getElementById('action-buttons');
    panel.innerHTML = '';
    
    const currentPlayer = getCurrentPlayer();
    const isMyTurn = currentPlayer && currentPlayer.id === currentPlayerId;
    
    if (!isMyTurn || currentPlayer.defeated) {
        panel.innerHTML = '<p style="padding: 1rem; opacity: 0.6;">در انتظار نوبت...</p>';
        return;
    }
    
    // دکمه‌های اکشن
    const actions = [];
    
    if (selectedCity && selectedCity.owner === currentPlayerId) {
        actions.push({ icon: '⚔️', label: 'حمله', class: 'attack', action: startAttackMode });
    }
    
    if (selectedCity && selectedCity.owner === currentPlayerId) {
        const city = currentGame.cities.find(c => c.id === selectedCity);
        if (city && !city.construction.type) {
            const hasBuildable = !city.buildings.castle || !city.buildings.port || !city.buildings.watchtower;
            if (hasBuildable) {
                actions.push({ icon: '🔨', label: 'ساخت', class: '', action: openBuildModal });
            }
        }
    }
    
    actions.push({ icon: '💬', label: 'چت', class: '', action: toggleChat });
    actions.push({ icon: '🤝', label: 'اتحاد', class: '', action: showAllyModal });
    actions.push({ icon: '🏳️', label: 'تسلیم', class: 'surrender', action: surrender });
    
    actions.forEach(action => {
        const btn = document.createElement('button');
        btn.className = `action-btn ${action.class}`;
        btn.innerHTML = `<span class="icon">${action.icon}</span><span class="label">${action.label}</span>`;
        btn.onclick = action.action;
        panel.appendChild(btn);
    });
}

function getCurrentPlayer() {
    if (!currentGame) return null;
    return currentGame.players[currentGame.currentTurn];
}

// ==================== CITY SELECTION ====================
function selectCity(cityId) {
    if (attackMode && selectedCity) {
        // حمله به شهر انتخاب شده
        const fromCity = currentGame.cities.find(c => c.id === selectedCity);
        const toCity = currentGame.cities.find(c => c.id === cityId);
        
        if (fromCity && toCity && canAttack(fromCity, toCity)) {
            openRPSModal(selectedCity, cityId);
        } else {
            showNotification('این شهر قابل حمله نیست', 'warning');
        }
        
        attackMode = false;
        document.getElementById('map-container').classList.remove('attack-mode');
        return;
    }
    
    selectedCity = cityId;
    const city = currentGame.cities.find(c => c.id === cityId);
    
    showCityInfo(city);
    renderMap(currentGame);
    renderActions();
}

function showCityInfo(city) {
    const panel = document.getElementById('info-panel');
    const nameEl = document.getElementById('selected-city-name');
    const infoEl = document.getElementById('city-info');
    
    panel.classList.add('active');
    nameEl.textContent = city.name;
    
    const owner = currentGame.players.find(p => p.id === city.owner);
    const isMine = city.owner === currentPlayerId;
    
    let html = `
        <div class="city-detail">
            <div class="city-detail-icon" style="background: ${owner ? owner.color : '#666'}">
                ${owner ? '🏰' : '🏝️'}
            </div>
            <div class="city-detail-info">
                <h4>${owner ? owner.countryName : 'خنثی'}</h4>
                <p>${owner ? 'صاحب: ' + owner.name : 'بدون صاحب'}</p>
            </div>
        </div>
    `;
    
    // ساختمان‌ها
    if (city.buildings.castle || city.buildings.port || city.buildings.watchtower) {
        html += '<div class="buildings-list">';
        if (city.buildings.castle) html += '<span class="building-badge">🏰 قلعه</span>';
        if (city.buildings.port) html += '<span class="building-badge">⚓ اسکله</span>';
        if (city.buildings.watchtower) html += '<span class="building-badge">🗼 برج</span>';
        html += '</div>';
    }
    
    // در حال ساخت
    if (city.construction && city.construction.type) {
        const buildNames = { castle: 'قلعه', port: 'اسکله', watchtower: 'برج' };
        const maxTurns = { castle: 2, port: 1, watchtower: 2 };
        const progress = 1 - (city.construction.turnsLeft / maxTurns[city.construction.type]);
        
        html += `
            <div class="construction-bar">
                <div class="construction-label">
                    <span>🔨 در حال ساخت ${buildNames[city.construction.type]}</span>
                    <span>${city.construction.turnsLeft} نوبت باقی</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress * 100}%"></div>
                </div>
            </div>
        `;
    }
    
    // همسایه‌ها
    const neighbors = city.neighbors.map(nId => {
        const n = currentGame.cities.find(c => c.id === nId);
        return n ? n.name : '';
    }).filter(n => n);
    
    html += `<p style="margin-top: 1rem; font-size: 0.85rem; opacity: 0.7;">همسایه‌ها: ${neighbors.join('، ')}</p>`;
    
    infoEl.innerHTML = html;
}

function closeInfoPanel() {
    document.getElementById('info-panel').classList.remove('active');
    selectedCity = null;
    renderMap(currentGame);
    renderActions();
}

function canAttack(fromCity, toCity) {
    // همسایگی زمینی
    if (fromCity.neighbors.includes(toCity.id)) {
        return true;
    }
    
    // حمله دریایی
    if (fromCity.buildings?.port && toCity.buildings?.port) {
        return true;
    }
    
    return false;
}

// ==================== ATTACK ====================
function startAttackMode() {
    if (!selectedCity) return;
    
    attackMode = true;
    document.getElementById('map-container').classList.add('attack-mode');
    showNotification('شهر مجاور برای حمله را انتخاب کنید', 'info');
}

function openRPSModal(fromCityId, toCityId) {
    const modal = document.getElementById('rps-modal');
    modal.classList.add('active');
    
    // پاک کردن انتخاب قبلی
    document.querySelectorAll('.rps-choice').forEach(c => c.classList.remove('selected'));
    document.getElementById('rps-result').style.display = 'none';
    document.querySelector('.rps-choices').style.display = 'flex';
    
    const attacker = currentGame.players.find(p => p.id === currentPlayerId);
    const defender = currentGame.players.find(p => p.id === currentGame.cities.find(c => c.id === toCityId).owner);
    
    document.getElementById('rps-title').textContent = `حمله به ${currentGame.cities.find(c => c.id === toCityId).name}`;
    document.getElementById('rps-subtitle').textContent = `${attacker.countryName} علیه ${defender.countryName}`;
    
    // تایمر
    rpsTimeLeft = 10;
    document.getElementById('rps-timer').textContent = rpsTimeLeft;
    
    if (rpsTimer) clearInterval(rpsTimer);
    rpsTimer = setInterval(() => {
        rpsTimeLeft--;
        document.getElementById('rps-timer').textContent = rpsTimeLeft;
        
        if (rpsTimeLeft <= 0) {
            // انتخاب تصادفی
            const choices = ['rock', 'paper', 'scissors'];
            selectRPS(choices[Math.floor(Math.random() * 3)]);
        }
    }, 1000);
    
    // ذخیره اطلاعات حمله
    modal.dataset.fromCity = fromCityId;
    modal.dataset.toCity = toCityId;
}

function selectRPS(choice) {
    if (rpsTimer) clearInterval(rpsTimer);
    
    // نشان دادن انتخاب
    document.querySelectorAll('.rps-choice').forEach(c => {
        c.classList.remove('selected');
        if (c.dataset.choice === choice) c.classList.add('selected');
    });
    
    const modal = document.getElementById('rps-modal');
    const fromCityId = modal.dataset.fromCity;
    const toCityId = modal.dataset.toCity;
    
    socket.emit('attack', { fromCity: fromCityId, toCity: toCityId, choice: choice }, (response) => {
        if (response.waiting) {
            showNotification('در انتظار انتخاب مدافع...', 'info');
        } else if (response.draw) {
            showNotification('مساوی! دوباره انتخاب کنید', 'warning');
            // باز کردن دوباره مودال
            openRPSModal(fromCityId, toCityId);
        } else if (response.error) {
            showNotification(response.error, 'danger');
            closeRPSModal();
        } else {
            showRPSResult(response);
        }
    });
}

function showRPSResult(result) {
    document.querySelector('.rps-choices').style.display = 'none';
    document.getElementById('rps-timer').style.display = 'none';
    
    const resultDiv = document.getElementById('rps-result');
    resultDiv.style.display = 'block';
    
    const choiceIcons = { rock: '🪨', paper: '📄', scissors: '✂️' };
    const resultTexts = {
        attacker: { win: 'پیروزی! شهر تصرف شد!', lose: 'شکست! حمله دفع شد.' },
        defender: { win: 'شکست! حمله دفع شد.', lose: 'پیروزی! شهر تصرف شد!' }
    };
    
    document.getElementById('attacker-choice').textContent = choiceIcons[result.attackerChoice] || '?';
    document.getElementById('defender-choice').textContent = choiceIcons[result.defenderChoice] || '?';
    
    const attacker = currentGame.players.find(p => p.id === result.attacker);
    const defender = currentGame.players.find(p => p.id === result.defender);
    
    document.getElementById('attacker-name').textContent = attacker ? attacker.countryName : '؟';
    document.getElementById('defender-name').textContent = defender ? defender.countryName : '؟';
    
    const isMyResult = result.attacker === currentPlayerId || result.defender === currentPlayerId;
    const didIWin = (result.attacker === currentPlayerId && result.result === 'attacker') ||
                   (result.defender === currentPlayerId && result.result === 'defender');
    
    let text = '';
    if (result.castleDestroyed) {
        text = `🏰 قلعه ${result.cityName} تخریب شد!`;
    } else if (result.cityCaptured) {
        text = `🎉 ${result.cityName} تصرف شد!`;
    } else {
        text = `🛡️ حمله به ${result.cityName} دفع شد!`;
    }
    
    const resultTextEl = document.getElementById('result-text');
    resultTextEl.textContent = text;
    resultTextEl.className = `result-text ${result.result === 'attacker' ? 'win' : 'lose'}`;
}

function closeRPSModal() {
    document.getElementById('rps-modal').classList.remove('active');
    if (rpsTimer) clearInterval(rpsTimer);
    document.getElementById('rps-timer').style.display = 'block';
    
    attackMode = false;
    document.getElementById('map-container').classList.remove('attack-mode');
}

function showCombatResult(result) {
    // این برای نمایش نتیجه نبرد در مودال جداگانه استفاده می‌شود
}

// ==================== BUILD ====================
function openBuildModal() {
    if (!selectedCity) return;
    
    const modal = document.getElementById('build-modal');
    const city = currentGame.cities.find(c => c.id === selectedCity);
    
    document.getElementById('build-city-name').textContent = `در شهر: ${city.name}`;
    
    // غیرفعال کردن گزینه‌های موجود
    document.querySelectorAll('.build-option').forEach(opt => {
        const type = opt.dataset.type;
        opt.style.opacity = city.buildings[type] ? '0.3' : '1';
        opt.style.pointerEvents = city.buildings[type] ? 'none' : 'auto';
    });
    
    modal.classList.add('active');
    modal.dataset.cityId = selectedCity;
}

function selectBuild(type) {
    const modal = document.getElementById('build-modal');
    const cityId = modal.dataset.cityId;
    
    socket.emit('build', { cityId: cityId, buildingType: type }, (response) => {
        if (response.success) {
            showNotification(response.message, 'success');
            closeBuildModal();
        } else {
            showNotification(response.error, 'danger');
        }
    });
}

function closeBuildModal() {
    document.getElementById('build-modal').classList.remove('active');
}

// ==================== CHAT ====================
function toggleChat() {
    const modal = document.getElementById('chat-modal');
    
    if (modal.classList.contains('active')) {
        closeChatModal();
    } else {
        openChatModal();
    }
}

function openChatModal() {
    const modal = document.getElementById('chat-modal');
    modal.classList.add('active');
    
    // به‌روزرسانی لیست گیرندگان
    updateRecipientSelect();
    
    // پاک کردن انتخاب تب
    document.querySelectorAll('.chat-tab').forEach(t => t.classList.remove('active'));
    document.querySelector('.chat-tab[data-tab="public"]').classList.add('active');
    currentChatTab = 'public';
    
    // پاک کردن پیام‌های قبلی و نمایش پیام‌های جدید
    document.getElementById('chat-messages').innerHTML = '';
    
    // نمایش اعلان‌های بازی به عنوان پیام
    if (currentGame && currentGame.notifications) {
        currentGame.notifications.forEach(n => {
            const msg = {
                senderName: '🔔 سیستم',
                content: n.message,
                type: 'system'
            };
            addChatMessage(msg, false);
        });
    }
}

function switchChatTab(tab) {
    currentChatTab = tab;
    
    document.querySelectorAll('.chat-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`.chat-tab[data-tab="${tab}"]`).classList.add('active');
    
    const privateRecipient = document.getElementById('private-recipient');
    privateRecipient.style.display = tab === 'private' ? 'flex' : 'none';
}

function updateRecipientSelect() {
    const select = document.getElementById('recipient-select');
    select.innerHTML = '<option value="">انتخاب بازیکن...</option>';
    
    if (currentGame) {
        currentGame.players.forEach(p => {
            if (p.id !== currentPlayerId && !p.defeated) {
                const option = document.createElement('option');
                option.value = p.id;
                option.textContent = p.countryName;
                select.appendChild(option);
            }
        });
    }
}

function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const content = input.value.trim();
    
    if (!content) return;
    
    let type = 'public';
    let targetId = null;
    
    if (currentChatTab === 'private') {
        type = 'private';
        targetId = document.getElementById('recipient-select').value;
        
        if (!targetId) {
            showNotification('لطفاً بازیکن مورد نظر را انتخاب کنید', 'warning');
            return;
        }
    }
    
    socket.emit('send-message', { content, type, targetPlayerId: targetId }, (response) => {
        if (response.success) {
            input.value = '';
        }
    });
}

function addChatMessage(message, isPrivate = false) {
    const container = document.getElementById('chat-messages');
    
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${isPrivate || message.type === 'private' ? 'private' : ''} ${message.type === 'system' ? 'system' : ''}`;
    
    msgDiv.innerHTML = `
        <div class="chat-sender" style="color: ${message.senderColor || '#3498DB'}">${message.senderName}</div>
        <div class="chat-content-text">${message.content}</div>
    `;
    
    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

function closeChatModal() {
    document.getElementById('chat-modal').classList.remove('active');
}

// ==================== ALLIANCE ====================
function showAllyModal() {
    // نمایش لیست بازیکنان برای درخواست اتحاد
    const allies = currentGame.players.filter(p => p.id !== currentPlayerId && !p.defeated);
    
    if (allies.length === 0) {
        showNotification('بازیکن دیگری برای اتحاد وجود ندارد', 'warning');
        return;
    }
    
    // ساخت مودال ساده
    const message = allies.map(a => `${a.countryName} (${a.name})`).join('\n');
    
    if (confirm(`کدام بازیکن را می‌خواهید متحد کنید؟\n\n${message}\n\nبرای انتخاب یک بازیکن، روی آن کلیک کنید:`)) {
        // نمایش لیست ساده
        const list = allies.map((a, i) => `${i + 1}. ${a.countryName}`).join('\n');
        const choice = prompt(`کدام بازیکن؟\n${list}`);
        
        if (choice) {
            const index = parseInt(choice) - 1;
            if (index >= 0 && index < allies.length) {
                requestAlly(allies[index].id);
            }
        }
    }
}

function requestAlly(targetId) {
    socket.emit('request-ally', { targetPlayerId: targetId }, (response) => {
        if (response.success) {
            showNotification('درخواست اتحاد ارسال شد', 'success');
        }
    });
}

function showAllyRequest(data) {
    const accept = confirm(`${data.fromName} می‌خواهد با شما اتحاد کند. قبول می‌کنید؟`);
    
    if (accept) {
        socket.emit('accept-ally', { fromPlayerId: data.from }, (response) => {
            if (response.success) {
                showNotification('اتحاد تشکیل شد!', 'success');
            }
        });
    }
}

// ==================== SURRENDER ====================
function surrender() {
    if (confirm('آیا مطمئن هستید که می‌خواهید تسلیم شوید؟')) {
        socket.emit('surrender', {}, (response) => {
            if (response.success) {
                showNotification('شما تسلیم شدید!', 'warning');
            }
        });
    }
}

// ==================== GAME OVER ====================
function showGameOver(game) {
    const winner = game.players.find(p => !p.defeated);
    
    if (winner) {
        const modal = document.getElementById('game-over-modal');
        document.getElementById('winner-name').textContent = winner.countryName;
        document.getElementById('winner-message').textContent = 
            winner.id === currentPlayerId ? 'شما برنده شدید! 🎉' : `${winner.name} پیروز شد!`;
        
        modal.classList.add('active');
    }
}

function backToLanding() {
    document.getElementById('game-over-modal').classList.remove('active');
    showLanding();
    currentGame = null;
    selectedCity = null;
}

// ==================== HELP ====================
function toggleInfo() {
    const panel = document.getElementById('help-panel');
    panel.classList.toggle('active');
}

// ==================== NOTIFICATIONS ====================
function showNotification(message, type = 'info') {
    const container = document.getElementById('notifications-container');
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icons = {
        info: 'ℹ️',
        success: '✅',
        warning: '⚠️',
        danger: '❌'
    };
    
    notification.innerHTML = `
        <span class="notification-icon">${icons[type] || icons.info}</span>
        <span class="notification-message">${message}</span>
    `;
    
    container.appendChild(notification);
    
    // حذف بعد از 3 ثانیه
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ==================== UTILITY ====================
function copyGameCode() {
    const code = document.getElementById('lobby-game-code').textContent;
    navigator.clipboard.writeText(code).then(() => {
        showNotification('کد بازی کپی شد!', 'success');
    });
}

function getGameState() {
    return currentGame;
}

// ==================== START ====================
document.addEventListener('DOMContentLoaded', init);