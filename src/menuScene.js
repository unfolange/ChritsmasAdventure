import { createTextures, createSnow } from './textures.js';
import { isMuted, setMuted, getHighScore } from './storage.js';

export class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });
    }

    preload() {
        // Claves distintas para cada fondo: antes ambos se llamaban 'sky'
        // y el juego terminaba mostrando el fondo del menú
        this.load.image('menuBg', 'assets/BG_02.png');
        this.load.image('button', 'assets/button.png');
        this.load.audio('intro', 'sounds/logo.mp3');
    }

    create() {
        createTextures(this);
        this.sound.mute = isMuted();

        this.intro = this.sound.add('intro', { volume: 0.05 });
        this.intro.play();

        this.add.image(400, 500, 'menuBg');
        createSnow(this);

        const playButton = this.add.image(370, 300, 'button').setInteractive({ useHandCursor: true });
        playButton.on('pointerdown', () => this.startGame());

        this.add.text(400, 470, '← → para moverte   ↑ para saltar   P pausa   M silencio', {
            fontSize: '16px', fill: '#fff', fontFamily: 'Arial',
            backgroundColor: 'rgba(0,0,0,0.45)', padding: { x: 10, y: 6 }
        }).setOrigin(0.5);

        this.add.text(400, 510, 'Récord: ' + getHighScore(), {
            fontSize: '20px', fill: '#ffd700', fontFamily: 'Arial',
            stroke: '#000', strokeThickness: 4
        }).setOrigin(0.5);

        // Botón de silencio
        const muteText = this.add.text(770, 16, this.sound.mute ? '🔇' : '🔊', { fontSize: '28px' })
            .setOrigin(1, 0)
            .setInteractive({ useHandCursor: true });
        const toggleMute = () => {
            this.sound.mute = !this.sound.mute;
            setMuted(this.sound.mute);
            muteText.setText(this.sound.mute ? '🔇' : '🔊');
        };
        muteText.on('pointerdown', toggleMute);
        this.input.keyboard.on('keydown-M', toggleMute);
        this.input.keyboard.on('keydown-ENTER', () => this.startGame());
        this.input.keyboard.on('keydown-SPACE', () => this.startGame());
    }

    startGame() {
        this.intro.stop();
        this.scene.start('gameScene');
    }
}

export default MenuScene;
