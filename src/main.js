import MenuScene from './menuScene.js';
import gameSceneame from './gameScene.js';
import gameOver from './gameOver.js';

var config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    scene: [MenuScene, gameOver, gameSceneame ],
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 300 },
            debug: false
        }
    },
}

var game = new Phaser.Game(config);