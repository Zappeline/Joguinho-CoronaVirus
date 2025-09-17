// DOM Elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const elements = {
    startScreen: document.getElementById('start-screen'),
    startButton: document.getElementById('startButton'),
    gameOverScreen: document.getElementById('game-over-screen'),
    restartButton: document.getElementById('restartButton'),
    finalScore: document.getElementById('finalScore'),
    scoreDisplay: document.getElementById('scoreDisplay'),
    levelDisplay: document.getElementById('levelDisplay'),
    messageBox: document.getElementById('messageBox'),
    messageText: document.getElementById('messageText'),
    messageBoxOk: document.getElementById('messageBoxOk'),
    viewRankingButton: document.getElementById('viewRankingButton'),
    showRankingButton: document.getElementById('showRankingButton'),
    rankingModal: document.getElementById('rankingModal'),
    closeRankingModal: document.getElementById('closeRankingModal'),
    gameOverRanking: document.getElementById('gameOverRanking'),
    fullRankingDisplay: document.getElementById('fullRankingDisplay')
};

// Game Constants
const GAME_WIDTH = 810;
const GAME_HEIGHT = 600;
const MAP_MARGIN_Y = 75;
const ATTACK_COOLDOWN = 500;
const BULLET_COOLDOWN = 200;
const ENEMY_SPAWN_INTERVAL = 550;

// Game State
let gameState = {
    isStarted: false,
    isOver: false,
    score: 0,
    level: 1,
    experienceToNextLevel: 300
};

canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

// Carrega imagens
const playerImage = new Image();
playerImage.src = './assets/jogador.png';

const enemyImage = new Image();
enemyImage.src = './assets/inimigo.png';

const strongEnemyImage = new Image();
strongEnemyImage.src = './assets/inimigo2.png';

const backgroundImage = new Image();
backgroundImage.src = './assets/fundo.png';

// Game Objects
let player = {
    x: GAME_WIDTH / 2,
    y: GAME_HEIGHT / 2,
    size: 27.5,
    speed: 3,
    health: 100,
    maxHealth: 100,
    direction: 0
};

let gameObjects = {
    enemies: [],
    bullets: [],
    experiencePoints: [],
    healthPacks: []
};

let controls = {
    keys: {},
    mouseX: 0,
    mouseY: 0,
    lastAttackTime: 0,
    lastBulletTime: 0
};

let animations = {
    sword: { active: false, startTime: 0, duration: 200 }
};

let playerData = {
    name: '',
    nameAsked: false,
    rankings: JSON.parse(localStorage.getItem('bulletHeavenRankings')) || []
};

// --- Funções Auxiliares ---
function distance(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

// Utility Functions
function showMessageBox(message) {
    elements.messageText.innerText = message;
    elements.messageBox.style.display = 'block';
}

function hideMessageBox() {
    elements.messageBox.style.display = 'none';
}

function updateRankingDisplay() {
    updateRanking();
    updateUI();
}

elements.messageBoxOk.addEventListener('click', hideMessageBox);

// --- Movimento do Jogador ---
// Input Handlers
window.addEventListener('keydown', (e) => {
    controls.keys[e.key] = true;
    controls.keys[e.key.toLowerCase()] = true;
});

window.addEventListener('keyup', (e) => {
    controls.keys[e.key] = false;
    controls.keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    controls.mouseX = e.clientX - rect.left;
    controls.mouseY = e.clientY - rect.top;
});

canvas.addEventListener('click', shootBullet);

function handlePlayerMovement() {
    const { keys } = controls;
    
    if (keys['w'] || keys['ArrowUp']) { 
        player.y -= player.speed;
        player.direction = -Math.PI / 2;
    }
    if (keys['s'] || keys['ArrowDown']) { 
        player.y += player.speed;
        player.direction = Math.PI / 2;
    }
    if (keys['a'] || keys['ArrowLeft']) { 
        player.x -= player.speed;
        player.direction = Math.PI;
    }
    if (keys['d'] || keys['ArrowRight']) { 
        player.x += player.speed;
        player.direction = 0;
    }

    player.x = Math.max(player.size, Math.min(GAME_WIDTH - player.size, player.x));
    player.y = Math.max(MAP_MARGIN_Y + player.size, Math.min(GAME_HEIGHT - MAP_MARGIN_Y - player.size, player.y));
}

// --- Lógica do Jogo ---
function spawnEnemy() {
    const isStrong = Math.random() < 0.3;
    const size = isStrong ? 25 : 18.975;
    const speed = isStrong ? 0.8 + gameState.level * 0.1 : 1 + gameState.level * 0.12;
    const health = isStrong ? 30 : 10;
    
    const side = Math.random();
    let x, y;
    
    if (side < 0.25) [x, y] = [-size, MAP_MARGIN_Y + Math.random() * (GAME_HEIGHT - 2 * MAP_MARGIN_Y)];
    else if (side < 0.5) [x, y] = [GAME_WIDTH + size, MAP_MARGIN_Y + Math.random() * (GAME_HEIGHT - 2 * MAP_MARGIN_Y)];
    else if (side < 0.75) [x, y] = [Math.random() * GAME_WIDTH, MAP_MARGIN_Y - size];
    else [x, y] = [Math.random() * GAME_WIDTH, GAME_HEIGHT - MAP_MARGIN_Y + size];

    gameObjects.enemies.push({ x, y, size, speed, health, isStrong, direction: 0 });
}

function shootBullet() {
    const currentTime = performance.now();
    if (currentTime - controls.lastBulletTime < BULLET_COOLDOWN) return;
    
    const nearestEnemy = gameObjects.enemies.reduce((nearest, enemy) => {
        const dist = distance(player.x, player.y, enemy.x, enemy.y);
        return !nearest || dist < nearest.dist ? { enemy, dist } : nearest;
    }, null);
    
    if (nearestEnemy) {
        const { enemy } = nearestEnemy;
        const angle = Math.atan2(enemy.y - player.y, enemy.x - player.x);
        
        gameObjects.bullets.push({
            x: player.x,
            y: player.y,
            size: 6,
            speed: 8,
            angle
        });
    }
    
    controls.lastBulletTime = currentTime;
}

function areaAttack(currentTime) {
    if (!controls.keys[' '] || currentTime - controls.lastAttackTime < ATTACK_COOLDOWN) return;
    
    const attackRange = 96;
    const attackX = player.x + Math.cos(player.direction) * 40;
    const attackY = player.y + Math.sin(player.direction) * 40;
    
    gameObjects.enemies.forEach(enemy => {
        if (distance(attackX, attackY, enemy.x, enemy.y) < attackRange) {
            enemy.health -= 25;
            if (enemy.health <= 0) {
                gameState.score += enemy.isStrong ? 100 : 50;
                enemy.size = 0;
                gameObjects.experiencePoints.push({ x: enemy.x, y: enemy.y, size: 8, spawnTime: currentTime });
                updateRankingDisplay();
            }
        }
    });
    
    animations.sword = { active: true, startTime: currentTime, duration: 200 };
    controls.lastAttackTime = currentTime;
}

function update() {
    if (gameState.isOver || !gameState.isStarted) return;

    handlePlayerMovement();
    areaAttack(performance.now());
    updateEnemies();
    updateBullets();
    updateExperience();
    updateHealthPacks();
    checkCollisions();
    cleanupObjects();
}

function updateEnemies() {
    gameObjects.enemies.forEach(enemy => {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
            enemy.direction = Math.atan2(dy, dx);
            enemy.x += (dx / dist) * enemy.speed;
            enemy.y += (dy / dist) * enemy.speed;
        }
    });
}

function updateBullets() {
    gameObjects.bullets.forEach(bullet => {
        bullet.x += Math.cos(bullet.angle) * bullet.speed;
        bullet.y += Math.sin(bullet.angle) * bullet.speed;
    });
}

function updateExperience() {
    const currentTime = performance.now();
    gameObjects.experiencePoints.forEach(exp => {
        if (currentTime - exp.spawnTime > 3000) {
            exp.size = 0;
            return;
        }
        if (distance(player.x, player.y, exp.x, exp.y) < 50) {
            gameState.score += 100;
            if (gameState.score >= gameState.experienceToNextLevel) {
                levelUp();
            }
            exp.size = 0;
            updateRankingDisplay();
        }
    });
}

function updateHealthPacks() {
    gameObjects.healthPacks.forEach(pack => {
        if (distance(player.x, player.y, pack.x, pack.y) < 30) {
            player.health = Math.min(player.maxHealth, player.health + player.maxHealth * 0.6);
            pack.size = 0;
        }
    });
}

function checkCollisions() {
    const currentTime = performance.now();
    
    // Bullet-Enemy collisions
    gameObjects.bullets.forEach(bullet => {
        gameObjects.enemies.forEach(enemy => {
            if (bullet.size > 0 && distance(bullet.x, bullet.y, enemy.x, enemy.y) < bullet.size + enemy.size) {
                enemy.health -= 8;
                bullet.size = 0;
                if (enemy.health <= 0) {
                    gameState.score += enemy.isStrong ? 100 : 50;
                    enemy.size = 0;
                    gameObjects.experiencePoints.push({ x: enemy.x, y: enemy.y, size: 8, spawnTime: currentTime });
                    updateRankingDisplay();
                } else {
                    gameObjects.experiencePoints.push({ 
                        x: enemy.x + (Math.random() - 0.5) * 20, 
                        y: enemy.y + (Math.random() - 0.5) * 20, 
                        size: 6, 
                        spawnTime: currentTime 
                    });
                }
            }
        });
    });

    // Player-Enemy collisions
    gameObjects.enemies.forEach(enemy => {
        if (enemy.size > 0 && distance(player.x, player.y, enemy.x, enemy.y) < player.size + enemy.size) {
            player.health -= 0.3;
            if (player.health <= 0) {
                endGame();
            }
        }
    });
}

function cleanupObjects() {
    gameObjects.enemies = gameObjects.enemies.filter(enemy => enemy.size > 0);
    gameObjects.bullets = gameObjects.bullets.filter(bullet => 
        bullet.size > 0 && bullet.x > -50 && bullet.x < GAME_WIDTH + 50 && 
        bullet.y > -50 && bullet.y < GAME_HEIGHT + 50
    );
    gameObjects.experiencePoints = gameObjects.experiencePoints.filter(exp => exp.size > 0);
    gameObjects.healthPacks = gameObjects.healthPacks.filter(pack => pack.size > 0);
}

function levelUp() {
    gameState.level++;
    gameState.experienceToNextLevel += gameState.level * 100;
    player.speed += 0.2;
    
    if (gameState.level % 2 === 0) {
        gameObjects.healthPacks.push({
            x: Math.random() * (GAME_WIDTH - 60) + 30,
            y: MAP_MARGIN_Y + Math.random() * (GAME_HEIGHT - 2 * MAP_MARGIN_Y - 60) + 30,
            size: 15
        });
    }
    updateRankingDisplay();
}

function endGame() {
    gameState.isOver = true;
    showCoronavirusMessage();
    
    elements.finalScore.innerText = `Sua Pontuação Final: ${gameState.score}`;
    
    if (!playerData.nameAsked) {
        playerData.name = prompt('Digite seu nome para o ranking:') || 'Anônimo';
        playerData.nameAsked = true;
    }
    
    const newEntry = { name: playerData.name, score: gameState.score, level: gameState.level };
    playerData.rankings.push(newEntry);
    playerData.rankings.sort((a, b) => b.score - a.score);
    playerData.rankings = playerData.rankings.slice(0, 10);
    localStorage.setItem('bulletHeavenRankings', JSON.stringify(playerData.rankings));
    
    updateRanking();
    updateGameOverRanking(newEntry);
    
    setTimeout(() => {
        elements.gameOverScreen.classList.remove('hidden');
    }, 4000);
}

function showCoronavirusMessage() {
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 57.6px;
        font-weight: bold;
        color: #ff0000;
        text-shadow: 3px 3px 6px rgba(0,0,0,0.8);
        z-index: 100;
        text-align: center;
        font-family: Arial, sans-serif;
        animation: blink 0.5s infinite;
    `;
    messageDiv.innerHTML = 'VOCÊ PEGOU<br>CORONAVIRUS!!!';
    
    // Adiciona CSS de animação piscante
    const style = document.createElement('style');
    style.textContent = `
        @keyframes blink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0; }
        }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        document.body.removeChild(messageDiv);
        document.head.removeChild(style);
    }, 4000);
}

function updateRanking() {
    const rankingDiv = document.getElementById('ranking') || createRankingDiv();
    rankingDiv.innerHTML = '<h3>🏆 TOP 5</h3>';
    playerData.rankings.slice(0, 5).forEach((entry, index) => {
        const div = document.createElement('div');
        div.className = 'ranking-entry';
        div.innerHTML = `${index + 1}. ${entry.name} - ${entry.score} pts (Nv.${entry.level})`;
        rankingDiv.appendChild(div);
    });
}

function updateGameOverRanking(currentEntry) {
    elements.gameOverRanking.innerHTML = '<h3>🏆 Seu Desempenho</h3>';
    
    playerData.rankings.slice(0, 5).forEach((entry, index) => {
        const div = document.createElement('div');
        div.className = 'ranking-item';
        if (entry === currentEntry) div.classList.add('current-player');
        
        div.innerHTML = `
            <span class="ranking-position">${index + 1}º</span>
            <span class="ranking-name">${entry.name}</span>
            <span class="ranking-score">${entry.score} pts</span>
        `;
        
        elements.gameOverRanking.appendChild(div);
    });
}

function updateFullRanking() {
    if (playerData.rankings.length === 0) {
        elements.fullRankingDisplay.innerHTML = '<p style="text-align: center; color: #94a3b8;">Nenhum registro ainda. Seja o primeiro!</p>';
        return;
    }
    
    elements.fullRankingDisplay.innerHTML = '';
    playerData.rankings.forEach((entry, index) => {
        const div = document.createElement('div');
        div.className = 'ranking-item';
        div.innerHTML = `
            <span class="ranking-position">${index + 1}º</span>
            <span class="ranking-name">${entry.name}</span>
            <span class="ranking-score">${entry.score} pts (Nv.${entry.level})</span>
        `;
        elements.fullRankingDisplay.appendChild(div);
    });
}

function createRankingDiv() {
    const rankingDiv = document.createElement('div');
    rankingDiv.id = 'ranking';
    const canvasRect = canvas.getBoundingClientRect();
    rankingDiv.style.cssText = `
        position: fixed;
        left: ${canvasRect.left - 211}px;
        top: ${canvasRect.top + (canvasRect.height / 2) - 150}px;
        width: 191.25px;
        background: rgba(30, 41, 59, 0.9);
        color: white;
        padding: 11.475px;
        border-radius: 8px;
        font-family: Inter, sans-serif;
        font-size: 10.71px;
        z-index: 5;
    `;
    document.body.appendChild(rankingDiv);
    return rankingDiv;
}

function draw() {
    if (player.health <= 15) {
        ctx.save();
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }
    
    if (backgroundImage.complete) {
        ctx.drawImage(backgroundImage, 0, 0, GAME_WIDTH, GAME_HEIGHT);
    } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    drawPlayer();
    drawEnemies();
    drawBullets();
    drawSprayAnimation();
    drawExperience();
    drawHealthPacks();
    
    if (player.health <= 15) ctx.restore();
}

function drawPlayer() {
    if (playerImage.complete) {
        ctx.save();
        ctx.translate(player.x, player.y);
        
        // Espelha horizontalmente para esquerda, mantém rotação apenas para cima/baixo
        if (player.direction === Math.PI) { // Esquerda
            ctx.scale(-1, 1);
        } else if (player.direction === -Math.PI / 2) { // Cima
            ctx.rotate(-Math.PI / 2);
        } else if (player.direction === Math.PI / 2) { // Baixo
            ctx.rotate(Math.PI / 2);
        }
        
        ctx.drawImage(playerImage, -player.size, -player.size, player.size * 2, player.size * 2);
        ctx.restore();
    } else {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.size, 0, Math.PI * 2);
        ctx.fill();
    }

    // Health bar
    ctx.fillStyle = 'red';
    ctx.fillRect(player.x - player.size, player.y - player.size - 10, player.size * 2, 5);
    ctx.fillStyle = 'lime';
    ctx.fillRect(player.x - player.size, player.y - player.size - 10, (player.health / player.maxHealth) * player.size * 2, 5);
}

function drawEnemies() {
    gameObjects.enemies.forEach(enemy => {
        const img = enemy.isStrong ? strongEnemyImage : enemyImage;
        if (img.complete) {
            ctx.save();
            ctx.translate(enemy.x, enemy.y);
            ctx.rotate(enemy.direction);
            ctx.drawImage(img, -enemy.size, -enemy.size, enemy.size * 2, enemy.size * 2);
            ctx.restore();
        } else {
            ctx.fillStyle = enemy.isStrong ? '#8b0000' : '#ef4444';
            ctx.beginPath();
            ctx.arc(enemy.x, enemy.y, enemy.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function drawBullets() {
    ctx.fillStyle = '#fde047';
    gameObjects.bullets.forEach(bullet => {
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawSprayAnimation() {
    const currentTime = performance.now();
    const { sword } = animations;
    
    if (sword.active && currentTime - sword.startTime < sword.duration) {
        const progress = (currentTime - sword.startTime) / sword.duration;
        
        for (let i = 0; i < 20; i++) {
            const spreadAngle = player.direction + (Math.random() - 0.5) * Math.PI / 2;
            const distance = 30 + Math.random() * 50;
            const particleX = player.x + Math.cos(spreadAngle) * distance * (1 - progress);
            const particleY = player.y + Math.sin(spreadAngle) * distance * (1 - progress);
            
            ctx.fillStyle = `rgba(0, 150, 255, ${0.8 - progress})`;
            ctx.beginPath();
            ctx.arc(particleX, particleY, 2 + Math.random() * 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        const sprayEndX = player.x + Math.cos(player.direction) * 60 * (1 - progress);
        const sprayEndY = player.y + Math.sin(player.direction) * 60 * (1 - progress);
        ctx.strokeStyle = `rgba(0, 200, 255, ${0.6 - progress * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(sprayEndX, sprayEndY);
        ctx.stroke();
    } else if (sword.active) {
        animations.sword.active = false;
    }
}

function drawExperience() {
    ctx.fillStyle = '#818cf8';
    gameObjects.experiencePoints.forEach(exp => {
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, exp.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawHealthPacks() {
    ctx.fillStyle = '#ff69b4';
    gameObjects.healthPacks.forEach(pack => {
        ctx.beginPath();
        ctx.arc(pack.x - 5, pack.y - 3, 8, 0, Math.PI * 2);
        ctx.arc(pack.x + 5, pack.y - 3, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(pack.x - 12, pack.y + 2);
        ctx.lineTo(pack.x, pack.y + 12);
        ctx.lineTo(pack.x + 12, pack.y + 2);
        ctx.closePath();
        ctx.fill();
    });
}

function updateUI() {
    elements.scoreDisplay.innerText = gameState.score;
    elements.levelDisplay.innerText = gameState.level;
}

let enemySpawnTimer = 0;

function gameLoop(currentTime) {
    if (!gameState.isStarted) {
        requestAnimationFrame(gameLoop);
        return;
    }

    if (currentTime - enemySpawnTimer > ENEMY_SPAWN_INTERVAL) {
        spawnEnemy();
        enemySpawnTimer = currentTime;
    }

    update();
    draw();
    updateUI();
    requestAnimationFrame(gameLoop);
}

// Event Listeners
elements.startButton.addEventListener('click', () => {
    elements.startScreen.classList.add('hidden');
    gameState.isStarted = true;
    gameLoop(performance.now());
});

elements.restartButton.addEventListener('click', () => {
    resetGame();
    elements.gameOverScreen.classList.add('hidden');
});

elements.viewRankingButton.addEventListener('click', () => {
    updateFullRanking();
    elements.rankingModal.classList.remove('hidden');
});

elements.showRankingButton.addEventListener('click', () => {
    updateFullRanking();
    elements.rankingModal.classList.remove('hidden');
});

elements.closeRankingModal.addEventListener('click', () => {
    elements.rankingModal.classList.add('hidden');
});

elements.rankingModal.addEventListener('click', (e) => {
    if (e.target === elements.rankingModal) {
        elements.rankingModal.classList.add('hidden');
    }
});

function resetGame() {
    player = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, size: 27.5, speed: 3, health: 100, maxHealth: 100, direction: 0 };
    gameObjects = { enemies: [], bullets: [], experiencePoints: [], healthPacks: [] };
    gameState = { isStarted: true, isOver: false, score: 0, level: 1, experienceToNextLevel: 300 };
    controls = { keys: {}, mouseX: 0, mouseY: 0, lastAttackTime: 0, lastBulletTime: 0 };
    animations = { sword: { active: false, startTime: 0, duration: 200 } };
    updateRankingDisplay();
    gameLoop(performance.now());
}

// Initialize
window.onload = () => {
    updateRanking();
    requestAnimationFrame(gameLoop);
};