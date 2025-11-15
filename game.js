class ArkanoidGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvas();

        this.paddle = { x: 0, y: 0, width: 100, height: 10, speed: 8, shape: 'rectangle' };
        this.ball = { x: 0, y: 0, dx: 0, dy: 0, radius: 8, speed: 5, type: 'normal' };
        this.bricks = [];
        this.powerUps = [];
        this.particles = [];
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.timeLeft = 0;
        this.gameMode = 'level';
        this.gameRunning = false;
        this.gamePaused = false;

        this.keys = {};
        this.touchStartX = 0;
        this.touchMoveX = 0;

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.createMenuInteractions();
        this.gameLoop();
    }

    resizeCanvas() {
        const isMobile = window.innerWidth <= 768;
        this.canvas.width = isMobile ? Math.min(window.innerWidth - 40, 400) : 800;
        this.canvas.height = isMobile ? window.innerHeight * 0.6 : 600;
    }

    setupEventListeners() {
        window.addEventListener('resize', () => this.resizeCanvas());

        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            if (e.key === ' ') {
                e.preventDefault();
                this.togglePause();
            }
        });
        document.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        // Touch controls
        const leftBtn = document.getElementById('left-btn');
        const rightBtn = document.getElementById('right-btn');

        leftBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.keys['ArrowLeft'] = true;
        });
        leftBtn.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.keys['ArrowLeft'] = false;
        });

        rightBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.keys['ArrowRight'] = true;
        });
        rightBtn.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.keys['ArrowRight'] = false;
        });

        // Prevent scrolling on mobile
        document.addEventListener('touchmove', (e) => {
            if (e.target.closest('#game-container')) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    createMenuInteractions() {
        const options = document.querySelectorAll('.option');
        const startBtn = document.getElementById('start-game');
        const restartBtns = document.querySelectorAll('.restart-btn');

        let selectedPaddle = null;
        let selectedBall = null;
        let selectedMode = null;

        options.forEach(option => {
            option.addEventListener('click', () => {
                const type = option.dataset.paddle || option.dataset.ball || option.dataset.mode;
                const group = option.parentElement;

                group.querySelectorAll('.option').forEach(btn => btn.classList.remove('selected'));
                option.classList.add('selected');

                if (option.dataset.paddle) selectedPaddle = option.dataset.paddle;
                if (option.dataset.ball) selectedBall = option.dataset.ball;
                if (option.dataset.mode) selectedMode = option.dataset.mode;

                if (selectedPaddle && selectedBall && selectedMode) {
                    startBtn.disabled = false;
                }
            });
        });

        startBtn.addEventListener('click', () => {
            this.paddle.shape = selectedPaddle;
            this.ball.type = selectedBall;
            this.gameMode = selectedMode;
            this.startGame();
        });

        restartBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('win-screen').classList.add('hidden');
                document.getElementById('lose-screen').classList.add('hidden');
                document.getElementById('menu').classList.remove('hidden');
                this.resetGame();
            });
        });
    }

    startGame() {
        document.getElementById('menu').classList.add('hidden');
        document.getElementById('game-container').classList.remove('hidden');
        if (window.innerWidth <= 768) {
            document.querySelector('.controls').style.display = 'flex';
        }

        this.resetGame();
        this.gameRunning = true;
        this.gamePaused = false;
        this.startTime = Date.now();
        this.timeLeft = this.gameMode === 'level' ? 60 : 0; // 60 seconds for level mode
    }

    resetGame() {
        this.paddle.x = this.canvas.width / 2 - this.paddle.width / 2;
        this.paddle.y = this.canvas.height - 30;
        this.ball.x = this.canvas.width / 2;
        this.ball.y = this.canvas.height - 50;
        this.ball.dx = (Math.random() - 0.5) * 4;
        this.ball.dy = -this.ball.speed;
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.bricks = this.createBricks();
        this.powerUps = [];
        this.particles = [];
        this.updateHUD();
    }

    createBricks() {
        const bricks = [];
        const rows = 5 + this.level;
        const cols = Math.floor(this.canvas.width / 60);
        const brickWidth = this.canvas.width / cols - 2;
        const brickHeight = 20;

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = col * (brickWidth + 2);
                const y = row * (brickHeight + 2) + 50;
                const colors = ['#ff6b6b', '#4ecdc4', '#ffd93d', '#a8e6cf', '#dcedc8', '#ffd3a5'];
                bricks.push({
                    x, y, width: brickWidth, height: brickHeight,
                    color: colors[row % colors.length],
                    hits: 1,
                    powerUp: Math.random() < 0.2 ? this.getRandomPowerUp() : null
                });
            }
        }
        return bricks;
    }

    getRandomPowerUp() {
        const powerUps = ['multi-ball', 'paddle-size', 'slow-ball', 'extra-life'];
        return powerUps[Math.floor(Math.random() * powerUps.length)];
    }

    update() {
        if (!this.gameRunning || this.gamePaused) return;

        this.updatePaddle();
        this.updateBall();
        this.updatePowerUps();
        this.updateParticles();
        this.updateTime();
        this.checkCollisions();
        this.checkWinLose();
    }

    updatePaddle() {
        if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) {
            this.paddle.x = Math.max(0, this.paddle.x - this.paddle.speed);
        }
        if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) {
            this.paddle.x = Math.min(this.canvas.width - this.paddle.width, this.paddle.x + this.paddle.speed);
        }
    }

    updateBall() {
        this.ball.x += this.ball.dx;
        this.ball.y += this.ball.dy;

        // Wall collisions
        if (this.ball.x - this.ball.radius <= 0 || this.ball.x + this.ball.radius >= this.canvas.width) {
            this.ball.dx = -this.ball.dx;
        }
        if (this.ball.y - this.ball.radius <= 0) {
            this.ball.dy = -this.ball.dy;
        }

        // Bottom collision (lose life)
        if (this.ball.y + this.ball.radius >= this.canvas.height) {
            this.loseLife();
        }

        // Increase speed over time
        const speedIncrease = 0.001;
        const currentSpeed = Math.sqrt(this.ball.dx ** 2 + this.ball.dy ** 2);
        if (currentSpeed < this.ball.speed * 2) {
            const factor = 1 + speedIncrease;
            this.ball.dx *= factor;
            this.ball.dy *= factor;
        }
    }

    updatePowerUps() {
        this.powerUps.forEach((powerUp, index) => {
            powerUp.y += 2;
            if (powerUp.y > this.canvas.height) {
                this.powerUps.splice(index, 1);
            } else if (this.collision(powerUp, this.paddle)) {
                this.applyPowerUp(powerUp.type);
                this.powerUps.splice(index, 1);
            }
        });
    }

    updateParticles() {
        this.particles.forEach((particle, index) => {
            particle.x += particle.dx;
            particle.y += particle.dy;
            particle.life--;
            if (particle.life <= 0) {
                this.particles.splice(index, 1);
            }
        });
    }

    updateTime() {
        if (this.gameMode === 'level') {
            const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
            this.timeLeft = Math.max(0, 60 - elapsed);
            if (this.timeLeft === 0) {
                this.gameOver();
            }
        }
        this.updateHUD();
    }

    checkCollisions() {
        // Ball vs Paddle
        if (this.collision(this.ball, this.paddle)) {
            this.ball.dy = -Math.abs(this.ball.dy);
            const hitPos = (this.ball.x - this.paddle.x) / this.paddle.width;
            this.ball.dx = (hitPos - 0.5) * 8;
        }

        // Ball vs Bricks
        this.bricks.forEach((brick, index) => {
            if (this.collision(this.ball, brick)) {
                this.ball.dy = -this.ball.dy;
                brick.hits--;
                this.score += 10;
                this.createParticles(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color);

                if (brick.hits <= 0) {
                    if (brick.powerUp) {
                        this.powerUps.push({
                            x: brick.x + brick.width / 2 - 10,
                            y: brick.y,
                            width: 20,
                            height: 20,
                            type: brick.powerUp
                        });
                    }
                    this.bricks.splice(index, 1);
                }
            }
        });
    }

    collision(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
               obj1.x + obj1.width > obj2.x &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }

    createParticles(x, y, color) {
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x, y,
                dx: (Math.random() - 0.5) * 4,
                dy: (Math.random() - 0.5) * 4,
                life: 30,
                color
            });
        }
    }

    applyPowerUp(type) {
        switch (type) {
            case 'multi-ball':
                // Add extra ball (simplified)
                break;
            case 'paddle-size':
                this.paddle.width = Math.min(this.canvas.width * 0.3, this.paddle.width * 1.5);
                setTimeout(() => this.paddle.width /= 1.5, 10000);
                break;
            case 'slow-ball':
                this.ball.dx *= 0.7;
                this.ball.dy *= 0.7;
                setTimeout(() => {
                    this.ball.dx /= 0.7;
                    this.ball.dy /= 0.7;
                }, 10000);
                break;
            case 'extra-life':
                this.lives++;
                break;
        }
    }

    loseLife() {
        this.lives--;
        if (this.lives <= 0) {
            this.gameOver();
        } else {
            this.resetBall();
        }
    }

    resetBall() {
        this.ball.x = this.canvas.width / 2;
        this.ball.y = this.canvas.height - 50;
        this.ball.dx = (Math.random() - 0.5) * 4;
        this.ball.dy = -this.ball.speed;
    }

    checkWinLose() {
        if (this.bricks.length === 0) {
            this.levelUp();
        }
    }

    levelUp() {
        this.level++;
        this.bricks = this.createBricks();
        this.resetBall();
        if (this.gameMode === 'level') {
            this.timeLeft = 60;
            this.startTime = Date.now();
        }
    }

    gameOver() {
        this.gameRunning = false;
        document.getElementById('lose-screen').classList.remove('hidden');
    }

    winGame() {
        this.gameRunning = false;
        document.getElementById('win-screen').classList.remove('hidden');
    }

    togglePause() {
        this.gamePaused = !this.gamePaused;
    }

    updateHUD() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('lives').textContent = this.lives;
        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        document.getElementById('time').textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw paddle
        this.ctx.fillStyle = '#00d4ff';
        if (this.paddle.shape === 'rectangle') {
            this.ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height);
        } else if (this.paddle.shape === 'rounded') {
            this.ctx.beginPath();
            this.ctx.roundRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height, 5);
            this.ctx.fill();
        } else if (this.paddle.shape === 'triangle') {
            this.ctx.beginPath();
            this.ctx.moveTo(this.paddle.x + this.paddle.width / 2, this.paddle.y);
            this.ctx.lineTo(this.paddle.x, this.paddle.y + this.paddle.height);
            this.ctx.lineTo(this.paddle.x + this.paddle.width, this.paddle.y + this.paddle.height);
            this.ctx.closePath();
            this.ctx.fill();
        }

        // Draw ball
        this.ctx.beginPath();
        this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        if (this.ball.type === 'fire') {
            this.ctx.fillStyle = '#ff6b6b';
        } else if (this.ball.type === 'ice') {
            this.ctx.fillStyle = '#4ecdc4';
        } else {
            this.ctx.fillStyle = '#ffffff';
        }
        this.ctx.fill();

        // Draw bricks
        this.bricks.forEach(brick => {
            this.ctx.fillStyle = brick.color;
            this.ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 1;
            this.ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);
        });

        // Draw power-ups
        this.powerUps.forEach(powerUp => {
            this.ctx.fillStyle = '#ffd93d';
            this.ctx.fillRect(powerUp.x, powerUp.y, powerUp.width, powerUp.height);
        });

        // Draw particles
        this.particles.forEach(particle => {
            this.ctx.fillStyle = particle.color;
            this.ctx.globalAlpha = particle.life / 30;
            this.ctx.fillRect(particle.x, particle.y, 2, 2);
        });
        this.ctx.globalAlpha = 1;

        if (this.gamePaused) {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = '48px Orbitron';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('PAUSED', this.canvas.width / 2, this.canvas.height / 2);
        }
    }

    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// Initialize the game
new ArkanoidGame();