// Texturas dibujadas por código, para no depender de imágenes nuevas

export function createTextures(scene) {
    const make = (key, w, h, draw) => {
        if (scene.textures.exists(key)) return;
        const g = scene.make.graphics({ x: 0, y: 0 }, false);
        draw(g);
        g.generateTexture(key, w, h);
        g.destroy();
    };

    // Copo de nieve
    make('snowflake', 6, 6, g => {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(3, 3, 3);
    });

    // Chispa para los efectos al recoger regalos
    make('spark', 8, 8, g => {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(4, 4, 4);
    });

    // Corazón (vidas y regalo de vida)
    make('heart', 24, 22, g => {
        g.fillStyle(0xff3355, 1);
        g.fillCircle(7, 7, 6);
        g.fillCircle(17, 7, 6);
        g.fillTriangle(1, 9, 23, 9, 12, 21);
        g.fillStyle(0xffffff, 0.6);
        g.fillCircle(6, 5, 2);
    });

    // Muñeco de nieve enemigo
    make('snowman', 30, 42, g => {
        g.fillStyle(0xffffff, 1);
        g.lineStyle(2, 0x99aabb, 1);
        g.fillCircle(15, 30, 11);
        g.strokeCircle(15, 30, 11);
        g.fillCircle(15, 12, 8);
        g.strokeCircle(15, 12, 8);
        // Sombrero
        g.fillStyle(0x222222, 1);
        g.fillRect(8, 3, 14, 3);
        g.fillRect(11, 0, 8, 4);
        // Ojos con cara enojada
        g.fillRect(11, 10, 2, 2);
        g.fillRect(17, 10, 2, 2);
        g.lineStyle(2, 0x222222, 1);
        g.lineBetween(10, 8, 13, 9);
        g.lineBetween(20, 8, 17, 9);
        // Nariz de zanahoria
        g.fillStyle(0xff8800, 1);
        g.fillTriangle(15, 13, 15, 15, 21, 14);
        // Botones
        g.fillStyle(0x222222, 1);
        g.fillCircle(15, 26, 1.5);
        g.fillCircle(15, 32, 1.5);
    });

    // Botón táctil redondo
    make('touchButton', 80, 80, g => {
        g.fillStyle(0x000000, 0.35);
        g.fillCircle(40, 40, 38);
        g.lineStyle(3, 0xffffff, 0.7);
        g.strokeCircle(40, 40, 38);
    });
}

// overrides permite cambiar la intensidad (por ejemplo, menos nieve detrás de un panel)
export function createSnow(scene, overrides = {}) {
    return scene.add.particles(0, -10, 'snowflake', {
        x: { min: 0, max: 800 },
        lifespan: 9000,
        speedY: { min: 30, max: 80 },
        speedX: { min: -20, max: 20 },
        scale: { min: 0.4, max: 1.1 },
        alpha: { min: 0.5, max: 0.95 },
        frequency: 90,
        quantity: 1,
        ...overrides
    });
}
