// ============================================
// ARKANOID PRO - JUEGO COMPLETO
// ============================================

// Configuración del juego
const CONFIG = {
    canvas: {
        width: 800,
        height: 600,
        mobileWidth: 360,
        mobileHeight: 640
    },
    paddle: {
        width: 100,
        height: 15,
        speed: 8
    },
    ball: {
        radius: 8,
        initialSpeed: 5,
        maxSpeed: 15,
        speedIncrease: 0.1
    },
    brick: {
        rows: 5,
        cols: 8,
        width: 90,
        height: 25,
        padding: 5,
        offsetTop: 60,
        offsetLeft: 35
    },
    powerup: {
        size: 30,
        speed: 2,
        spawnChance: 0.3
    }
};

// Estado del juego
const gameState = {
    mode: 'levels',
    ballStyle: 'neon',
    paddleStyle: 'classic',
    level: 1,
    score: 0,
    lives: 3,
    timer: 60,
    isPaused: false,
    isPlaying: false,
    bestLevel: parseInt(localStorage.getItem('bestLevel')) || 1,
    bestScore: parseInt(localStorage.getItem('bestScore')) || 0
};

// Variables del juego
let canvas, ctx;
let paddle, balls = [], bricks = [], powerups = [], particles = [];
let keys = {};
let animationId;
let timerInterval;
let isMobile = false;

// Colores de bolas
const ballColors = {
    neon: { primary: '#00f3ff', secondary: '#0088ff', glow: '#00f3ff' },
    fire: { primary: '#ffff00', secondary: '#ff4400', glow: '#ff4400' },
    ice: { primary: '#ffffff', secondary: '#00ffff', glow: '#00ffff' },
    plasma: { primary: '#ff00ff', secondary: '#8800ff', glow: '#ff00ff' },
    galaxy: { primary: '#ffffff', secondary: '#4400ff', glow: '#4400ff' }
};

// Tipos de power-ups
const powerupTypes = [
    { type: 'multiBall', icon: '⚡', color: '#ffff00', name: 'Multi-Bola' },
    { type: 'expandPaddle', icon: '↔️', color: '#00ff88', name: 'Paddle Grande' },
    { type: 'slowBall', icon: '🐌', color: '#00ffff', name: 'Bola Lenta' },
    { type: 'extraLife', icon: '❤️', color: '#ff0055', name: 'Vida Extra' },
    { type: 'fireBall', icon: '🔥', color: '#ff4400', name: 'Bola de Fuego' }
];

// ============================================
// CLASES
// ============================================

class Paddle {
    constructor() {
        this.width = CONFIG.paddle.width;
        this.height = CONFIG.paddle.height;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - 40;
        this.speed = CONFIG.paddle.speed;
        this.dx = 0;
        this.originalWidth = this.width;
        this.powerupTimer = 0;
    }

    draw() {
        ctx.save();
        
        // Sombra
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff00ff';
        
        // Gradiente
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        gradient.addColorStop(0, '#ff00ff');
        gradient.addColorStop(1, '#aa00aa');
        
        ctx.fillStyle = gradient;
        
        // Dibujar según estilo
        switch(gameState.paddleStyle) {
            case 'classic':
                ctx.fillRect(this.x, this.y, this.width, this.height);
                break;
            case 'curved':
                this.drawRounded(this.x, this.y, this.width, this.height, 25);
                break;
            case 'angular':
                this.drawAngular();
                break;
            case 'diamond':
                this.drawDiamond();
                break;
        }
        
        ctx.restore();
    }

    drawRounded(x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
        ctx.fill();
    }

    drawAngular() {
        ctx.beginPath();
        ctx.moveTo(this.x + this.width * 0.1, this.y);
        ctx.lineTo(this.x + this.width * 0.9, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.lineTo(this.x, this.y + this.height);
        ctx.closePath();
        ctx.fill();
    }

    drawDiamond() {
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height / 2);
        ctx.lineTo(this.x + this.width / 2, this.y + this.height);
        ctx.lineTo(this.x, this.y + this.height / 2);
        ctx.closePath();
        ctx.fill();
    }

    update() {
        this.x += this.dx;
        
        // Límites
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;
        
        // Actualizar power-ups
        if (this.powerupTimer > 0) {
            this.powerupTimer--;
            if (this.powerupTimer === 0) {
                this.width = this.originalWidth;
            }
        }
    }

    moveLeft() {
        this.dx = -this.speed;
    }

    moveRight() {
        this.dx = this.speed;
    }

    stop() {
        this.dx = 0;
    }

    expandPaddle() {
        this.width = this.originalWidth * 1.5;
        this.powerupTimer = 600; // 10 segundos a 60fps
    }
}

class Ball {
    constructor(x, y, dx = null, dy = null) {
        this.x = x || canvas.width / 2;
        this.y = y || canvas.height - 60;
        this.radius = CONFIG.ball.radius;
        this.speed = CONFIG.ball.initialSpeed;
        this.dx = dx || (Math.random() > 0.5 ? 1 : -1) * this.speed * 0.7;
        this.dy = dy || -this.speed;
        this.isFireBall = false;
        this.fireBallTimer = 0;
    }

    draw() {
        const colors = ballColors[gameState.ballStyle];
        
        ctx.save();
        
        // Sombra y brillo
        ctx.shadowBlur = 25;
        ctx.shadowColor = colors.glow;
        
        // Gradiente radial
        const gradient = ctx.createRadialGradient(
            this.x - this.radius * 0.3,
            this.y - this.radius * 0.3,
            0,
            this.x,
            this.y,
            this.radius
        );
        gradient.addColorStop(0, colors.primary);
        gradient.addColorStop(1, colors.secondary);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Efecto de brillo
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.3, this.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
        
        // Indicador de FireBall
        if (this.isFireBall) {
            ctx.strokeStyle = '#ff4400';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;
        
        // Colisión con paredes
        if (this.x + this.radius > canvas.width || this.x - this.radius < 0) {
            this.dx = -this.dx;
            createParticles(this.x, this.y, ballColors[gameState.ballStyle].primary);
        }
        
        if (this.y - this.radius < 0) {
            this.dy = -this.dy;
            createParticles(this.x, this.y, ballColors[gameState.ballStyle].primary);
        }
        
        // Colisión con paddle
        if (this.y + this.radius > paddle.y &&
            this.y - this.radius < paddle.y + paddle.height &&
            this.x > paddle.x &&
            this.x < paddle.x + paddle.width) {
            
            // Calcular ángulo de rebote basado en dónde golpea
            const hitPos = (this.x - paddle.x) / paddle.width;
            const angle = (hitPos - 0.5) * Math.PI * 0.6;
            const speed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
            
            this.dx = speed * Math.sin(angle);
            this.dy = -speed * Math.cos(angle);
            
            createParticles(this.x, this.y, '#ff00ff');
        }
        
        // Actualizar FireBall
        if (this.fireBallTimer > 0) {
            this.fireBallTimer--;
            if (this.fireBallTimer === 0) {
                this.isFireBall = false;
            }
        }
        
        // Incrementar velocidad gradualmente
        const currentSpeed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
        if (currentSpeed < CONFIG.ball.maxSpeed) {
            const factor = 1 + CONFIG.ball.speedIncrease / 100;
            this.dx *= factor;
            this.dy *= factor;
        }
    }

    isOutOfBounds() {
        return this.y - this.radius > canvas.height;
    }

    slowDown() {
        this.dx *= 0.6;
        this.dy *= 0.6;
    }

    setFireBall() {
        this.isFireBall = true;
        this.fireBallTimer = 600; // 10 segundos
    }
}

class Brick {
    constructor(x, y, row) {
        this.x = x;
        this.y = y;
        this.width = CONFIG.brick.width;
        this.height = CONFIG.brick.height;
        this.row = row;
        this.hits = row < 2 ? 1 : row < 4 ? 2 : 3;
        this.maxHits = this.hits;
        this.isDestroyed = false;
        this.hasPowerup = Math.random() < CONFIG.powerup.spawnChance;
    }

    draw() {
        if (this.isDestroyed) return;
        
        ctx.save();
        
        // Color basado en hits restantes
        const hue = (this.row * 40 + (this.maxHits - this.hits) * 30) % 360;
        const color = `hsl(${hue}, 100%, 50%)`;
        
        // Sombra
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        
        // Gradiente
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, `hsl(${hue}, 100%, 30%)`);
        
        ctx.fillStyle = gradient;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Borde
        ctx.strokeStyle = `hsl(${hue}, 100%, 70%)`;
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.width, this.height);
        
        // Indicador de hits
        if (this.maxHits > 1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.font = 'bold 14px Orbitron';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.hits, this.x + this.width / 2, this.y + this.height / 2);
        }
        
        // Indicador de power-up
        if (this.hasPowerup) {
            ctx.fillStyle = '#ffff00';
            ctx.beginPath();
            ctx.arc(this.x + this.width - 10, this.y + 10, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }

    hit() {
        this.hits--;
        if (this.hits <= 0) {
            this.isDestroyed = true;
            gameState.score += 10 * this.maxHits;
            
            // Crear partículas
            const hue = (this.row * 40) % 360;
            createParticles(this.x + this.width / 2, this.y + this.height / 2, `hsl(${hue}, 100%, 50%)`, 20);
            
            // Soltar power-up
            if (this.hasPowerup) {
                const powerup = powerupTypes[Math.floor(Math.random() * powerupTypes.length)];
                powerups.push(new Powerup(this.x + this.width / 2, this.y + this.height / 2, powerup));
            }
            
            return true;
        }
        return false;
    }
}

class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.size = CONFIG.powerup.size;
        this.speed = CONFIG.powerup.speed;
        this.type = type;
        this.rotation = 0;
    }

    draw() {
        ctx.save();
        
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        // Sombra
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.type.color;
        
        // Fondo
        ctx.fillStyle = this.type.color;
        ctx.globalAlpha = 0.3;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        
        // Borde
        ctx.globalAlpha = 1;
        ctx.strokeStyle = this.type.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.size / 2, -this.size / 2, this.size, this.size);
        
        // Icono
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.type.icon, 0, 0);
        
        ctx.restore();
    }

    update() {
        this.y += this.speed;
        this.rotation += 0.05;
        
        // Colisión con paddle
        if (this.y + this.size / 2 > paddle.y &&
            this.y - this.size / 2 < paddle.y + paddle.height &&
            this.x + this.size / 2 > paddle.x &&
            this.x - this.size / 2 < paddle.x + paddle.width) {
            this.activate();
            return true;
        }
        
        return this.y > canvas.height;
    }

    activate() {
        showNotification(this.type.name);
        
        switch(this.type.type) {
            case 'multiBall':
                const mainBall = balls[0];
                for (let i = 0; i < 2; i++) {
                    const angle = (Math.random() - 0.5) * Math.PI * 0.5;
                    const speed = Math.sqrt(mainBall.dx * mainBall.dx + mainBall.dy * mainBall.dy);
                    balls.push(new Ball(
                        mainBall.x,
                        mainBall.y,
                        speed * Math.sin(angle),
                        -speed * Math.cos(angle)
                    ));
                }
                break;
            case 'expandPaddle':
                paddle.expandPaddle();
                break;
            case 'slowBall':
                balls.forEach(ball => ball.slowDown());
                break;
            case 'extraLife':
                gameState.lives++;
                updateHUD();
                break;
            case 'fireBall':
                balls.forEach(ball => ball.setFireBall());
                break;
        }
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6;
        this.life = 1;
        this.decay = 0.02;
        this.size = Math.random() * 4 + 2;
        this.color = color;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
        this.size *= 0.98;
    }

    isDead() {
        return this.life <= 0;
    }
}

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function showNotification(text) {
    const notification = document.createElement('div');
    notification.textContent = text;
    notification.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 243, 255, 0.9);
        color: #000;
        padding: 20px 40px;
        border-radius: 10px;
        font-family: Orbitron, sans-serif;
        font-size: 1.5rem;
        font-weight: 700;
        z-index: 10000;
        animation: notificationPop 1s ease;
        pointer-events: none;
    `;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 1000);
}

// ============================================
// INICIALIZACIÓN
// ============================================

function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    
    // Detectar móvil
    isMobile = window.innerWidth <= 768;
    
    // Configurar tamaño del canvas
    if (isMobile) {
        canvas.width = Math.min(CONFIG.canvas.mobileWidth, window.innerWidth - 40);
        canvas.height = CONFIG.canvas.mobileHeight;
    } else {
        canvas.width = CONFIG.canvas.width;
        canvas.height = CONFIG.canvas.height;
    }
    
    // Ajustar configuración para móvil
    if (isMobile) {
        CONFIG.brick.cols = 6;
        CONFIG.brick.width = (canvas.width - CONFIG.brick.offsetLeft * 2 - CONFIG.brick.padding * (CONFIG.brick.cols - 1)) / CONFIG.brick.cols;
    }
    
    setupMenu();
    loadRecords();
}

function setupMenu() {
    // Selector de modo
    document.querySelectorAll('.mode-card').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            gameState.mode = card.dataset.mode;
        });
    });
    
    // Selector de bola
    document.querySelectorAll('.ball-option').forEach(option => {
        option.addEventListener('click', () => {
            document.querySelectorAll('.ball-option').forEach(o => o.classList.remove('active'));
            option.classList.add('active');
            gameState.ballStyle = option.dataset.ball;
        });
    });
    
    // Selector de paddle
    document.querySelectorAll('.paddle-option').forEach(option => {
        option.addEventListener('click', () => {
            document.querySelectorAll('.paddle-option').forEach(o => o.classList.remove('active'));
            option.classList.add('active');
            gameState.paddleStyle = option.dataset.paddle;
        });
    });
    
    // Botón iniciar
    document.getElementById('startButton').addEventListener('click', startGame);
    
    // Controles de teclado
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    
    // Controles móviles
    const leftBtn = document.getElementById('leftBtn');
    const rightBtn = document.getElementById('rightBtn');
    
    leftBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        keys.left = true;
    });
    leftBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        keys.left = false;
    });
    
    rightBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        keys.right = true;
    });
    rightBtn.addEventListener('touchend', (e) => {
        e.preventDefault();
        keys.right = false;
    });
    
    // Botón pausa
    document.getElementById('pauseButton').addEventListener('click', togglePause);
    
    // Botones de modales
    document.getElementById('nextLevelBtn').addEventListener('click', nextLevel);
    document.getElementById('retryBtn').addEventListener('click', restartGame);
    document.getElementById('menuBtn').addEventListener('click', backToMenu);
    document.getElementById('resumeBtn').addEventListener('click', togglePause);
    document.getElementById('quitBtn').addEventListener('click', backToMenu);
}

function handleKeyDown(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = true;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = true;
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        togglePause();
    }
}

function handleKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keys.left = false;
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keys.right = false;
    }
}

// ============================================
// LÓGICA DEL JUEGO
// ============================================

function startGame() {
    document.getElementById('menuContainer').style.display = 'none';
    document.getElementById('gameContainer').style.display = 'flex';
    
    // Mostrar/ocultar timer según modo
    if (gameState.mode === 'levels') {
        document.getElementById('timerContainer').style.display = 'flex';
        gameState.timer = 60;
        startTimer();
    } else {
        document.getElementById('timerContainer').style.display = 'none';
    }
    
    resetGame();
    gameState.isPlaying = true;
    gameLoop();
}

function resetGame() {
    paddle = new Paddle();
    balls = [new Ball()];
    bricks = [];
    powerups = [];
    particles = [];
    
    createBricks();
    updateHUD();
}

function createBricks() {
    bricks = [];
    const rows = CONFIG.brick.rows + Math.floor(gameState.level / 3);
    
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < CONFIG.brick.cols; col++) {
            const x = CONFIG.brick.offsetLeft + col * (CONFIG.brick.width + CONFIG.brick.padding);
            const y = CONFIG.brick.offsetTop + row * (CONFIG.brick.height + CONFIG.brick.padding);
            bricks.push(new Brick(x, y, row));
        }
    }
}

function drawBricks() {
    bricks.forEach(brick => brick.draw());
}

function gameLoop() {
    if (!gameState.isPlaying || gameState.isPaused) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Actualizar
    updatePaddle();
    updateBalls();
    updatePowerups();
    updateParticles();
    checkCollisions();
    
    // Dibujar
    drawBricks();
    paddle.draw();
    balls.forEach(ball => ball.draw());
    powerups.forEach(powerup => powerup.draw());
    particles.forEach(particle => particle.draw());
    
    // Verificar condiciones de victoria/derrota
    checkWinCondition();
    checkLoseCondition();
    
    animationId = requestAnimationFrame(gameLoop);
}

function updatePaddle() {
    if (keys.left) {
        paddle.moveLeft();
    } else if (keys.right) {
        paddle.moveRight();
    } else {
        paddle.stop();
    }
    paddle.update();
}

function updateBalls() {
    balls.forEach((ball, index) => {
        ball.update();
        
        if (ball.isOutOfBounds()) {
            balls.splice(index, 1);
            
            if (balls.length === 0) {
                loseLife();
            }
        }
    });
}

function updatePowerups() {
    powerups = powerups.filter(powerup => {
        const shouldRemove = powerup.update();
        return !shouldRemove;
    });
}

function updateParticles() {
    particles = particles.filter(particle => {
        particle.update();
        return !particle.isDead();
    });
}

function checkCollisions() {
    balls.forEach(ball => {
        bricks.forEach(brick => {
            if (brick.isDestroyed) return;
            
            if (ball.x + ball.radius > brick.x &&
                ball.x - ball.radius < brick.x + brick.width &&
                ball.y + ball.radius > brick.y &&
                ball.y - ball.radius < brick.y + brick.height) {
                
                if (ball.isFireBall) {
                    brick.isDestroyed = true;
                    gameState.score += 10 * brick.maxHits;
                    const hue = (brick.row * 40) % 360;
                    createParticles(brick.x + brick.width / 2, brick.y + brick.height / 2, `hsl(${hue}, 100%, 50%)`, 20);
                } else {
                    brick.hit();
                    
                    // Calcular rebote
                    const ballCenterX = ball.x;
                    const ballCenterY = ball.y;
                    const brickCenterX = brick.x + brick.width / 2;
                    const brickCenterY = brick.y + brick.height / 2;
                    
                    const dx = ballCenterX - brickCenterX;
                    const dy = ballCenterY - brickCenterY;
                    
                    if (Math.abs(dx / brick.width) > Math.abs(dy / brick.height)) {
                        ball.dx = -ball.dx;
                    } else {
                        ball.dy = -ball.dy;
                    }
                }
                
                updateHUD();
            }
        });
    });
}

function checkWinCondition() {
    if (bricks.every(brick => brick.isDestroyed)) {
        gameState.isPlaying = false;
        cancelAnimationFrame(animationId);
        stopTimer();
        showVictory();
    }
}

function checkLoseCondition() {
    if (gameState.lives <= 0) {
        gameState.isPlaying = false;
        cancelAnimationFrame(animationId);
        stopTimer();
        showDefeat();
    }
}

function loseLife() {
    gameState.lives--;
    updateHUD();
    
    if (gameState.lives > 0) {
        balls = [new Ball()];
        showNotification('¡Vida Perdida!');
    }
}

function nextLevel() {
    document.getElementById('victoryModal').classList.remove('show');
    gameState.level++;
    
    if (gameState.mode === 'levels') {
        gameState.timer = 60;
        startTimer();
    }
    
    resetGame();
    gameState.isPlaying = true;
    gameLoop();
}

function restartGame() {
    document.getElementById('defeatModal').classList.remove('show');
    gameState.level = 1;
    gameState.score = 0;
    gameState.lives = 3;
    
    if (gameState.mode === 'levels') {
        gameState.timer = 60;
        startTimer();
    }
    
    resetGame();
    gameState.isPlaying = true;
    gameLoop();
}

function backToMenu() {
    document.getElementById('victoryModal').classList.remove('show');
    document.getElementById('defeatModal').classList.remove('show');
    document.getElementById('pauseModal').classList.remove('show');
    document.getElementById('gameContainer').style.display = 'none';
    document.getElementById('menuContainer').style.display = 'flex';
    
    gameState.isPlaying = false;
    gameState.isPaused = false;
    gameState.level = 1;
    gameState.score = 0;
    gameState.lives = 3;
    
    cancelAnimationFrame(animationId);
    stopTimer();
}

function togglePause() {
    if (!gameState.isPlaying) return;
    
    gameState.isPaused = !gameState.isPaused;
    
    if (gameState.isPaused) {
        document.getElementById('pauseModal').classList.add('show');
        cancelAnimationFrame(animationId);
        stopTimer();
    } else {
        document.getElementById('pauseModal').classList.remove('show');
        gameLoop();
        if (gameState.mode === 'levels') {
            startTimer();
        }
    }
}

// ============================================
// TIMER
// ============================================

function startTimer() {
    stopTimer();
    timerInterval = setInterval(() => {
        gameState.timer--;
        document.getElementById('timer').textContent = gameState.timer;
        
        if (gameState.timer <= 0) {
            stopTimer();
            gameState.lives = 0;
            checkLoseCondition();
        }
    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

// ============================================
// HUD Y MODALES
// ============================================

function updateHUD() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('level').textContent = gameState.level;
    
    const hearts = '❤️'.repeat(gameState.lives);
    document.getElementById('lives').textContent = hearts || '💀';
}

function showVictory() {
    const timeBonus = gameState.mode === 'levels' ? gameState.timer * 10 : 0;
    const totalScore = gameState.score + timeBonus;
    
    document.getElementById('victoryScore').textContent = gameState.score;
    document.getElementById('timeBonus').textContent = timeBonus;
    document.getElementById('victoryModal').classList.add('show');
    
    // Actualizar récords
    if (gameState.level > gameState.bestLevel) {
        gameState.bestLevel = gameState.level;
        localStorage.setItem('bestLevel', gameState.bestLevel);
    }
    if (totalScore > gameState.bestScore) {
        gameState.bestScore = totalScore;
        localStorage.setItem('bestScore', gameState.bestScore);
    }
}

function showDefeat() {
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('finalLevel').textContent = gameState.level;
    document.getElementById('defeatModal').classList.add('show');
    
    // Actualizar récords
    if (gameState.score > gameState.bestScore) {
        gameState.bestScore = gameState.score;
        localStorage.setItem('bestScore', gameState.bestScore);
    }
}

function loadRecords() {
    document.getElementById('bestLevel').textContent = gameState.bestLevel;
    document.getElementById('bestScore').textContent = gameState.bestScore;
}

// ============================================
// INICIAR
// ============================================

window.addEventListener('load', init);
