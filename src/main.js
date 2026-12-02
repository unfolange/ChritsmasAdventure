import MenuScene from './menuScene.js';
import gameScene from './gameScene.js';
import gameOver from './gameOver.js';

const config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#0b1a2e',
    scale: {
        // Tamaño interno del juego: todas las posiciones de las escenas usan 800×600
        width: 800,
        height: 600,
        // Amplía el canvas hasta llenar el espacio disponible sin deformarlo...
        mode: Phaser.Scale.FIT,
        // ...y lo centra en ambos ejes; el espacio sobrante queda azul noche
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    input: {
        // Permite presionar varios botones táctiles a la vez (moverse y saltar)
        activePointers: 3
    },
    dom: {
        // Necesario para el campo de texto del nombre en la tabla de récords
        createContainer: true
    },
    scene: [MenuScene, gameOver, gameScene],
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 300 },
            debug: false
        }
    },
};

new Phaser.Game(config);
