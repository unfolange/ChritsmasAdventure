import { createTextures, createSnow } from './textures.js';
import { getHighScore, isMuted, setMuted } from './storage.js';

const MAX_LIVES = 3;
const PLAYER_SPEED = 160;
const SNOWMAN_SPEED = 60;
const FREEZE_TIME = 5000;

// Distribución de plataformas por nivel. El suelo siempre está.
// type: 'static' (normal), 'ice' (resbala) o 'moving' (se mueve de lado a lado)
const LEVEL_LAYOUTS = [
    [
        { x: 600, y: 400, type: 'static' },
        { x: 50, y: 250, type: 'static' },
        { x: 750, y: 220, type: 'static' }
    ],
    [
        { x: 180, y: 420, type: 'static' },
        { x: 620, y: 340, type: 'ice' },
        { x: 120, y: 230, type: 'static' },
        { x: 700, y: 170, type: 'static' }
    ],
    [
        { x: 400, y: 430, type: 'moving', range: 200 },
        { x: 80, y: 300, type: 'static' },
        { x: 720, y: 300, type: 'ice' },
        { x: 400, y: 180, type: 'static' }
    ],
    [
        { x: 650, y: 440, type: 'ice' },
        { x: 150, y: 360, type: 'ice' },
        { x: 400, y: 260, type: 'moving', range: 250 },
        { x: 700, y: 160, type: 'static' },
        { x: 100, y: 160, type: 'static' }
    ]
];

export class gameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'gameScene' });
    }

    preload() {
        this.load.image('gameBg', 'assets/BG_01.png');
        this.load.image('ground', 'assets/platform3.png');
        this.load.image('star', 'assets/gift.png');
        this.load.image('bomb', 'assets/bomb.png');
        this.load.spritesheet('dude', 'assets/image.png', { frameWidth: 48, frameHeight: 48 });
        this.load.audio('christmas', 'sounds/christmas.mp3');
        this.load.audio('inter', 'sounds/interface.mp3');
        this.load.audio('hurt', 'sounds/hurt.mp3');
        this.load.audio('positive', 'sounds/positive.mp3');
    }

    create() {
        createTextures(this);
        this.sound.mute = isMuted();
        // Por si se salió al menú estando en pausa
        this.time.paused = false;
        this.freezeTimer = null;

        this.christmas = this.sound.add('christmas', { loop: true, volume: 0.05 });
        this.inter = this.sound.add('inter', { volume: 0.05 });
        this.hurt = this.sound.add('hurt', { volume: 0.2 });
        this.positive = this.sound.add('positive', { volume: 0.1 });
        this.christmas.play();

        // Estado de la partida
        this.gameOver = false;
        this.paused = false;
        this.frozen = false;
        this.invulnerable = false;
        this.onIce = false;
        this.score = 0;
        this.level = 1;
        this.lives = MAX_LIVES;
        this.width = 800;

        this.add.image(400, 300, 'gameBg');
        this.snow = createSnow(this);

        // Plataformas: las fijas (normales y de hielo) y las que se mueven
        this.platforms = this.physics.add.staticGroup();
        this.movers = this.physics.add.group({ allowGravity: false, immovable: true });
        this.buildLevel();

        // Jugador
        this.player = this.physics.add.sprite(100, 450, 'dude');
        this.player.setBounce(0.2);
        this.player.setCollideWorldBounds(true);
        this.createAnimations();

        // Controles: flechas, WASD y espacio
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys('A,D,W');
        this.input.keyboard.on('keydown-P', () => this.togglePause());
        this.input.keyboard.on('keydown-ESC', () => this.togglePause());
        this.input.keyboard.on('keydown-M', () => this.toggleMute());
        this.touch = { left: false, right: false, jump: false };

        // Bombas y muñecos de nieve (antes que los regalos: el tipo de regalo depende de ellos)
        this.bombs = this.physics.add.group();
        this.snowmen = this.physics.add.group();

        // Regalos
        this.stars = this.physics.add.group();
        for (let i = 0; i < 12; i++) {
            this.stars.create(12 + i * 70, 0, 'star');
        }
        this.stars.getChildren().forEach(child => this.setupGift(child));

        // Efecto de chispas al recoger regalos
        this.sparks = this.add.particles(0, 0, 'spark', {
            speed: { min: 60, max: 220 },
            lifespan: 600,
            scale: { start: 1, end: 0 },
            blendMode: 'ADD',
            emitting: false
        });

        // Colisiones
        const solids = [this.platforms, this.movers];
        this.physics.add.collider(this.player, this.platforms, this.checkIce, null, this);
        this.physics.add.collider(this.player, this.movers);
        this.physics.add.collider(this.stars, solids);
        this.physics.add.collider(this.bombs, solids);
        this.physics.add.collider(this.snowmen, this.platforms);

        this.physics.add.overlap(this.player, this.stars, this.collectStar, null, this);
        this.physics.add.overlap(this.player, this.bombs, this.hitBomb, null, this);
        this.physics.add.overlap(this.player, this.snowmen, this.hitSnowman, null, this);

        this.createHUD();
        this.createPauseMenu();
        this.createTouchControls();
        this.showLevelBanner();
    }

    update() {
        if (this.gameOver || this.paused) {
            return;
        }

        const left = this.cursors.left.isDown || this.keys.A.isDown || this.touch.left;
        const right = this.cursors.right.isDown || this.keys.D.isDown || this.touch.right;
        const jump = this.cursors.up.isDown || this.cursors.space.isDown || this.keys.W.isDown || this.touch.jump;

        const direction = left ? -1 : (right ? 1 : 0);
        const target = direction * PLAYER_SPEED;

        if (this.onIce) {
            // Sobre hielo la velocidad cambia poco a poco: el personaje resbala
            const vx = this.player.body.velocity.x;
            this.player.setVelocityX(vx + (target - vx) * 0.04);
        } else {
            this.player.setVelocityX(target);
        }
        this.onIce = false;

        if (left) {
            this.player.anims.play('left', true);
        } else if (right) {
            this.player.anims.play('right', true);
        } else {
            this.player.anims.play('turn');
        }

        if (jump && this.player.body.touching.down) {
            this.player.setVelocityY(-330);
        }

        // Si sale por un borde aparece por el otro
        const half = this.player.body.halfWidth;
        if (right && this.player.x >= this.width - half - 1) {
            this.player.x = half + 1;
        } else if (left && this.player.x <= half + 1) {
            this.player.x = this.width - half - 1;
        }

        // Plataformas móviles: cambian de dirección al llegar a su límite
        this.movers.children.iterate(platform => {
            if (platform.x <= platform.getData('minX')) {
                platform.setVelocityX(platform.getData('speed'));
            } else if (platform.x >= platform.getData('maxX')) {
                platform.setVelocityX(-platform.getData('speed'));
            }
        });

        // Muñecos de nieve: caminan de un extremo a otro de su plataforma
        if (!this.frozen) {
            this.snowmen.children.iterate(snowman => {
                if (snowman.x <= snowman.getData('minX')) {
                    snowman.setVelocityX(SNOWMAN_SPEED);
                } else if (snowman.x >= snowman.getData('maxX')) {
                    snowman.setVelocityX(-SNOWMAN_SPEED);
                }
                snowman.setFlipX(snowman.body.velocity.x < 0);
            });
        }
    }

    // ---------- Construcción del nivel ----------

    buildLevel() {
        this.platforms.clear(true, true);
        this.movers.clear(true, true);

        this.platforms.create(350, 568, 'ground').setScale(3).refreshBody();

        const layout = LEVEL_LAYOUTS[(this.level - 1) % LEVEL_LAYOUTS.length];
        layout.forEach(p => {
            if (p.type === 'moving') {
                const platform = this.movers.create(p.x, p.y, 'ground');
                platform.setScale(0.6);
                platform.setTint(0xffcc88);
                platform.setData({ minX: p.x - p.range / 2, maxX: p.x + p.range / 2, speed: 80 });
                platform.setVelocityX(80);
            } else {
                const platform = this.platforms.create(p.x, p.y, 'ground');
                if (p.type === 'ice') {
                    platform.setTint(0x9fe6ff);
                    platform.setData('ice', true);
                }
            }
        });
    }

    checkIce(player, platform) {
        if (platform.getData('ice') && player.body.touching.down) {
            this.onIce = true;
        }
    }

    createAnimations() {
        if (!this.anims.exists('left')) {
            this.anims.create({
                key: 'left',
                frames: this.anims.generateFrameNumbers('dude', { start: 0, end: 7 }),
                frameRate: 10,
                repeat: -1
            });
        }
        if (!this.anims.exists('turn')) {
            this.anims.create({
                key: 'turn',
                frames: [{ key: 'dude', frame: 8 }],
                frameRate: 20
            });
        }
        if (!this.anims.exists('right')) {
            this.anims.create({
                key: 'right',
                frames: this.anims.generateFrameNumbers('dude', { start: 9, end: 16 }),
                frameRate: 10,
                repeat: -1
            });
        }
    }

    // ---------- Regalos ----------

    setupGift(gift) {
        gift.setBounceY(Phaser.Math.FloatBetween(0.4, 0.8));

        // Tipo de regalo al azar
        const roll = Math.random();
        const hasEnemies = this.bombs.countActive() > 0 || this.snowmen.countActive() > 0;
        let type = 'normal';
        if (roll < 0.10) {
            type = 'gold';
        } else if (roll < 0.17 && this.lives < MAX_LIVES) {
            type = 'life';
        } else if (roll < 0.24 && hasEnemies) {
            type = 'freeze';
        }
        gift.setData('type', type);

        gift.setTexture(type === 'life' ? 'heart' : 'star');
        gift.body.setSize();
        gift.clearTint();
        if (type === 'gold') gift.setTint(0xffd700);
        if (type === 'freeze') gift.setTint(0x66ccff);

        // Los regalos especiales laten para que se noten
        this.tweens.killTweensOf(gift);
        gift.setScale(1);
        if (type !== 'normal') {
            this.tweens.add({ targets: gift, scale: 1.25, duration: 400, yoyo: true, repeat: -1 });
        }
    }

    collectStar(player, star) {
        star.disableBody(true, true);
        this.tweens.killTweensOf(star);

        const type = star.getData('type');
        let points = 10;
        let color = 0xfff2a8;

        if (type === 'gold') {
            points = 50;
            color = 0xffd700;
            this.positive.play();
        } else if (type === 'life') {
            color = 0xff3355;
            this.lives = Math.min(this.lives + 1, MAX_LIVES);
            this.updateHearts();
            this.positive.play();
            this.floatingText(star.x, star.y - 20, '+1 vida', '#ff6680');
        } else if (type === 'freeze') {
            color = 0x66ccff;
            this.freezeEnemies();
        } else {
            this.inter.play();
        }

        this.addScore(points, star.x, star.y);
        this.sparks.setParticleTint(color);
        this.sparks.explode(14, star.x, star.y);

        if (this.stars.countActive(true) === 0) {
            // Se cambia de nivel fuera del cálculo de colisiones
            this.time.delayedCall(300, () => {
                if (!this.gameOver) this.nextLevel(player);
            });
        }
    }

    addScore(points, x, y) {
        this.score += points;
        this.scoreText.setText('Puntos: ' + this.score);
        if (points > 10) {
            this.floatingText(x, y, '+' + points, '#ffd700');
        }
    }

    floatingText(x, y, text, color) {
        const t = this.add.text(x, y, text, {
            fontSize: '20px', fontFamily: 'Arial', fill: color, stroke: '#000', strokeThickness: 4
        }).setOrigin(0.5).setDepth(20);
        this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 900, onComplete: () => t.destroy() });
    }

    // ---------- Niveles ----------

    nextLevel(player) {
        this.level++;
        this.levelText.setText('Nivel ' + this.level);

        // Cambia la distribución de plataformas y reinicia los muñecos de nieve
        this.buildLevel();
        this.snowmen.clear(true, true);

        // Nueva tanda de regalos
        this.stars.getChildren().forEach((child, i) => {
            child.enableBody(true, 12 + i * 70, 0, true, true);
            this.setupGift(child);
        });

        // Una bomba más por nivel, del lado contrario al jugador
        const x = (player.x < 400) ? Phaser.Math.Between(400, 800) : Phaser.Math.Between(0, 400);
        const bomb = this.bombs.create(x, 16, 'bomb');
        bomb.setBounce(1);
        bomb.setCollideWorldBounds(true);
        bomb.setVelocity(Phaser.Math.Between(-200, 200), 20);
        if (this.frozen) this.freezeObject(bomb);

        this.ensureSnowmen();
        this.positive.play();
        this.showLevelBanner();
    }

    showLevelBanner() {
        const banner = this.add.text(400, 260, 'Nivel ' + this.level, {
            fontSize: '64px', fontFamily: 'Arial', fill: '#fff', stroke: '#c0392b', strokeThickness: 8
        }).setOrigin(0.5).setDepth(20).setScale(0.5);
        this.tweens.add({
            targets: banner, scale: 1.2, alpha: 0, duration: 1600, ease: 'Cubic.easeOut',
            onComplete: () => banner.destroy()
        });
    }

    // ---------- Muñecos de nieve ----------

    ensureSnowmen() {
        // A partir del nivel 2 aparecen muñecos de nieve (máximo 3)
        const wanted = Math.min(this.level - 1, 3);
        while (this.snowmen.countActive() < wanted) {
            this.spawnSnowman();
        }
    }

    spawnSnowman() {
        const candidates = this.platforms.getChildren();
        let platform;
        let x;
        // Busca un lugar que no esté encima del jugador
        for (let tries = 0; tries < 10; tries++) {
            platform = Phaser.Utils.Array.GetRandom(candidates);
            const b = platform.getBounds();
            const minX = Math.max(b.left + 15, 20);
            const maxX = Math.min(b.right - 15, 780);
            x = Phaser.Math.Between(minX, maxX);
            if (Math.abs(x - this.player.x) > 200 || Math.abs(b.top - this.player.y) > 100) break;
        }

        const b = platform.getBounds();
        const snowman = this.snowmen.create(x, b.top - 22, 'snowman');
        snowman.setData({ minX: Math.max(b.left + 15, 20), maxX: Math.min(b.right - 15, 780) });
        snowman.setCollideWorldBounds(true);
        snowman.setVelocityX(Phaser.Math.RND.pick([-SNOWMAN_SPEED, SNOWMAN_SPEED]));
        if (this.frozen) this.freezeObject(snowman);

        // Aparece con un pequeño efecto
        snowman.setAlpha(0);
        this.tweens.add({ targets: snowman, alpha: 1, duration: 500 });
    }

    hitSnowman(player, snowman) {
        // Si cae encima del muñeco, lo aplasta
        const falling = player.body.velocity.y > 0;
        const above = player.body.bottom <= snowman.body.top + 14;
        if (falling && above) {
            this.sparks.setParticleTint(0xffffff);
            this.sparks.explode(20, snowman.x, snowman.y);
            snowman.disableBody(true, true);
            this.time.delayedCall(0, () => snowman.destroy());
            player.setVelocityY(-260);
            this.addScore(50, snowman.x, snowman.y - 20);
            this.positive.play();
            const level = this.level;
            this.time.delayedCall(8000, () => {
                if (!this.gameOver && this.level === level) this.ensureSnowmen();
            });
            return;
        }
        if (!this.frozen) {
            this.takeDamage();
        }
    }

    // ---------- Congelar enemigos ----------

    freezeEnemies() {
        this.frozen = true;
        this.bombs.children.iterate(b => this.freezeObject(b));
        this.snowmen.children.iterate(s => this.freezeObject(s));
        this.floatingText(400, 200, '¡Enemigos congelados!', '#66ccff');

        if (this.freezeTimer) this.freezeTimer.remove();
        this.freezeTimer = this.time.delayedCall(FREEZE_TIME, () => {
            this.frozen = false;
            this.bombs.children.iterate(b => { b.body.moves = true; b.clearTint(); });
            this.snowmen.children.iterate(s => { s.body.moves = true; s.clearTint(); });
        });
    }

    freezeObject(obj) {
        obj.body.moves = false;
        obj.setTint(0x88ccff);
    }

    // ---------- Daño y vidas ----------

    hitBomb() {
        if (!this.frozen) {
            this.takeDamage();
        }
    }

    takeDamage() {
        if (this.invulnerable || this.gameOver) return;

        this.lives--;
        this.updateHearts();
        this.hurt.play();
        this.cameras.main.shake(250, 0.015);

        if (this.lives <= 0) {
            this.die();
            return;
        }

        // Unos segundos de invulnerabilidad parpadeando
        this.invulnerable = true;
        this.player.setVelocityY(-200);
        this.player.setTint(0xff8888);
        this.tweens.add({
            targets: this.player, alpha: 0.3, duration: 100, yoyo: true, repeat: 9,
            onComplete: () => {
                this.player.setAlpha(1);
                this.player.clearTint();
                this.invulnerable = false;
            }
        });
    }

    die() {
        this.gameOver = true;
        this.physics.pause();
        this.player.setTint(0xff0000);
        this.player.anims.play('turn');
        this.cameras.main.shake(400, 0.02);
        this.time.delayedCall(2500, () => {
            this.scene.start('gameOver', { score: this.score, level: this.level });
        });
    }

    // ---------- Interfaz ----------

    createHUD() {
        const style = { fontSize: '26px', fontFamily: 'Arial', fill: '#fff', stroke: '#000', strokeThickness: 5 };

        this.scoreText = this.add.text(16, 12, 'Puntos: 0', style).setDepth(10);
        this.levelText = this.add.text(400, 12, 'Nivel 1', style).setOrigin(0.5, 0).setDepth(10);
        this.add.text(660, 12, 'Récord: ' + getHighScore(), { ...style, fontSize: '20px' })
            .setOrigin(1, 0).setDepth(10);

        this.hearts = [];
        for (let i = 0; i < MAX_LIVES; i++) {
            this.hearts.push(this.add.image(30 + i * 30, 60, 'heart').setDepth(10));
        }
        this.updateHearts();

        this.pauseButton = this.add.text(715, 8, '⏸', { fontSize: '30px' })
            .setOrigin(1, 0).setDepth(10).setInteractive({ useHandCursor: true });
        this.pauseButton.on('pointerdown', () => this.togglePause());

        this.muteButton = this.add.text(784, 8, this.sound.mute ? '🔇' : '🔊', { fontSize: '30px' })
            .setOrigin(1, 0).setDepth(10).setInteractive({ useHandCursor: true });
        this.muteButton.on('pointerdown', () => this.toggleMute());
    }

    updateHearts() {
        this.hearts.forEach((heart, i) => {
            heart.setAlpha(i < this.lives ? 1 : 0.2);
        });
    }

    toggleMute() {
        this.sound.mute = !this.sound.mute;
        setMuted(this.sound.mute);
        this.muteButton.setText(this.sound.mute ? '🔇' : '🔊');
    }

    createPauseMenu() {
        const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.6);
        const title = this.add.text(400, 230, 'PAUSA', {
            fontSize: '64px', fontFamily: 'Arial', fill: '#fff', stroke: '#c0392b', strokeThickness: 8
        }).setOrigin(0.5);

        const buttonStyle = {
            fontSize: '26px', fontFamily: 'Arial', fill: '#fff',
            backgroundColor: '#c0392b', padding: { x: 18, y: 8 }
        };
        const resume = this.add.text(400, 320, 'Continuar', buttonStyle)
            .setOrigin(0.5).setInteractive({ useHandCursor: true });
        resume.on('pointerdown', () => this.togglePause());

        const menu = this.add.text(400, 385, 'Menú principal', { ...buttonStyle, backgroundColor: '#27632a' })
            .setOrigin(0.5).setInteractive({ useHandCursor: true });
        menu.on('pointerdown', () => {
            this.time.paused = false;
            this.sound.stopAll();
            this.scene.start('MenuScene');
        });

        this.pauseMenu = this.add.container(0, 0, [bg, title, resume, menu]).setDepth(30).setVisible(false);
    }

    togglePause() {
        if (this.gameOver) return;

        this.paused = !this.paused;
        this.pauseMenu.setVisible(this.paused);

        if (this.paused) {
            this.physics.pause();
            this.tweens.pauseAll();
            this.time.paused = true;
            this.snow.pause();
            this.christmas.pause();
        } else {
            this.physics.resume();
            this.tweens.resumeAll();
            this.time.paused = false;
            this.snow.resume();
            this.christmas.resume();
        }
    }

    createTouchControls() {
        // Solo en dispositivos táctiles
        if (!this.sys.game.device.input.touch) return;

        const makeButton = (x, y, label, flag) => {
            const button = this.add.image(x, y, 'touchButton').setDepth(10).setInteractive();
            this.add.text(x, y, label, { fontSize: '34px', fill: '#fff', fontFamily: 'Arial' })
                .setOrigin(0.5).setDepth(11);
            const press = () => { this.touch[flag] = true; button.setAlpha(0.6); };
            const release = () => { this.touch[flag] = false; button.setAlpha(1); };
            button.on('pointerdown', press);
            button.on('pointerover', pointer => { if (pointer.isDown) press(); });
            button.on('pointerup', release);
            button.on('pointerout', release);
        };

        makeButton(70, 520, '◀', 'left');
        makeButton(170, 520, '▶', 'right');
        makeButton(730, 520, '▲', 'jump');
    }
}

export default gameScene;
