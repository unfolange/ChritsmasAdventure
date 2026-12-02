import { createSnow, createTextures } from './textures.js';
import { getLeaderboard, qualifiesForLeaderboard, addToLeaderboard } from './storage.js';

// Una sola familia tipográfica para toda la pantalla
const FONT = 'Georgia, "Times New Roman", serif';

const COLORS = {
    wood: 0x3b2416,         // madera oscura
    woodDark: 0x24150c,
    woodLine: 0x2a190f,
    woodLight: 0x5a3a24,
    snow: 0xf4f8ff,
    snowShadow: 0xb9c8dc,
    gold: 0xd9ae4f,
    goldText: '#f2c14e',
    cream: '#f6e7c8',
    creamHex: 0xf6e7c8,
    creamMuted: '#d8c3a0',
    red: 0xb8322a,
    redHover: 0xcf4136
};

// Medidas del cartel en píxeles del juego. La altura se calcula sumando
// solo los bloques visibles, así el cartel se ajusta con o sin formulario.
const LAYOUT = {
    width: 500,
    padTop: 40,             // incluye el borde de nieve
    padBottom: 24,
    title: 34,
    score: 78,
    level: 26,
    gapAfterLevel: 18,
    button: 46,
    gapAfterButtons: 16,
    divider: 14,
    formLabel: 24,
    gapForm: 6,
    formRow: 40,
    gapAfterForm: 12,
    listHeader: 24,
    row: 26,
    margin: 14
};

const MAX_ROWS = 5;

export class gameOver extends Phaser.Scene {
    constructor() {
        super({ key: 'gameOver' });
    }

    init(data) {
        this.currentScore = data.score || 0;
        this.reachedLevel = data.level || 1;
        this.saved = false;
        this.nameInput = null;
        this.ui = null;
        this.highlightIndex = -1;
    }

    preload() {
        // Paisaje limpio del pueblo nevado. BG_03.png trae "Game Over" pintado
        // dentro de la imagen, por eso ya no se usa aquí.
        this.load.image('menuBg', 'assets/BG_02.png');
    }

    create() {
        createTextures(this);
        this.sound.stopAll();

        const { width, height } = this.scale;

        // Paisaje cubriendo toda la pantalla, con un velo leve para que el cartel resalte
        const bg = this.add.image(width / 2, height / 2, 'menuBg');
        bg.setScale(Math.max(width / bg.width, height / bg.height));
        this.add.rectangle(width / 2, height / 2, width, height, 0x0b1a2e, 0.22);

        createSnow(this, {
            frequency: 200,
            alpha: { min: 0.4, max: 0.8 },
            scale: { min: 0.3, max: 0.8 }
        });

        this.qualifies = qualifiesForLeaderboard(this.currentScore);

        // El juego captura W, A, D y espacio; se liberan para poder escribirlas en el nombre
        this.input.keyboard.clearCaptures();

        this.render();
    }

    // Dibuja (o vuelve a dibujar) el cartel según el estado actual
    render() {
        if (this.ui) this.ui.destroy();
        if (this.nameInput) {
            this.nameInput.destroy();
            this.nameInput = null;
        }

        const { width, height } = this.scale;
        const cx = width / 2;
        const showForm = this.qualifies && !this.saved;
        const board = getLeaderboard().slice(0, MAX_ROWS);
        const rows = Math.max(1, board.length);

        const fixedHeight =
            LAYOUT.padTop + LAYOUT.title + LAYOUT.score + LAYOUT.level + LAYOUT.gapAfterLevel +
            LAYOUT.button + LAYOUT.gapAfterButtons + LAYOUT.divider +
            (showForm ? LAYOUT.formLabel + LAYOUT.gapForm + LAYOUT.formRow + LAYOUT.gapAfterForm : 0) +
            LAYOUT.listHeader + LAYOUT.padBottom;

        // Si no cabe, se compacta la lista (los botones van arriba y siempre se ven)
        let rowHeight = LAYOUT.row;
        const available = height - LAYOUT.margin * 2;
        if (fixedHeight + rows * rowHeight > available) {
            rowHeight = Math.max(20, Math.floor((available - fixedHeight) / rows));
        }

        const signW = Math.min(LAYOUT.width, width - LAYOUT.margin * 2);
        const signH = fixedHeight + rows * rowHeight;
        const left = cx - signW / 2;
        const right = cx + signW / 2;
        const top = Math.max(LAYOUT.margin, Math.round((height - signH) / 2));

        this.ui = this.add.container(0, 0);
        const add = (...objects) => {
            this.ui.add(objects);
            return objects[0];
        };

        add(this.drawSign(left, top, signW, signH, height));

        let y = top + LAYOUT.padTop;

        // Título
        add(this.add.text(cx, y + LAYOUT.title / 2, 'Fin de la partida', {
            fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: COLORS.cream
        }).setOrigin(0.5));
        y += LAYOUT.title;

        // Puntaje como protagonista
        const scoreText = add(this.add.text(cx, y + LAYOUT.score / 2, String(this.currentScore), {
            fontFamily: FONT, fontSize: '68px', fontStyle: 'bold', color: COLORS.goldText,
            stroke: '#1a0f08', strokeThickness: 4
        }).setOrigin(0.5));
        add(this.add.text(scoreText.x + scoreText.width / 2 + 8, y + LAYOUT.score / 2 + 18, 'puntos', {
            fontFamily: FONT, fontSize: '18px', color: COLORS.creamMuted
        }).setOrigin(0, 0.5));
        y += LAYOUT.score;

        // Nivel debajo del puntaje
        add(this.add.text(cx, y + LAYOUT.level / 2, `Nivel ${this.reachedLevel}`, {
            fontFamily: FONT, fontSize: '20px', color: COLORS.cream
        }).setOrigin(0.5));
        y += LAYOUT.level + LAYOUT.gapAfterLevel;

        // Botones: Jugar de nuevo (principal) y Menú (secundario), misma altura
        const primaryW = 210;
        const secondaryW = 130;
        const gap = 14;
        const buttonsLeft = cx - (primaryW + gap + secondaryW) / 2;
        const buttonY = y + LAYOUT.button / 2;
        add(...this.createButton(buttonsLeft + primaryW / 2, buttonY, primaryW, 'Jugar de nuevo', true,
            () => this.leave('gameScene')));
        add(...this.createButton(buttonsLeft + primaryW + gap + secondaryW / 2, buttonY, secondaryW, 'Menú', false,
            () => this.leave('MenuScene')));
        y += LAYOUT.button + LAYOUT.gapAfterButtons;

        // Separador dorado
        const divider = this.add.graphics();
        const dy = y + LAYOUT.divider / 2;
        divider.lineStyle(1, COLORS.gold, 0.7);
        divider.lineBetween(left + 60, dy, cx - 10, dy);
        divider.lineBetween(cx + 10, dy, right - 60, dy);
        divider.fillStyle(COLORS.gold, 0.9);
        divider.fillTriangle(cx, dy - 5, cx + 5, dy, cx - 5, dy);
        divider.fillTriangle(cx, dy + 5, cx + 5, dy, cx - 5, dy);
        add(divider);
        y += LAYOUT.divider;

        // Formulario justo encima de la lista (solo si entra al top 5)
        if (showForm) {
            add(this.add.text(cx, y + LAYOUT.formLabel / 2, '¡Entraste al top 5!', {
                fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: COLORS.goldText
            }).setOrigin(0.5));
            y += LAYOUT.formLabel + LAYOUT.gapForm;
            this.createNameForm(cx, y + LAYOUT.formRow / 2);
            y += LAYOUT.formRow + LAYOUT.gapAfterForm;
        }

        // Mejores puntajes al pie, en lista compacta
        add(this.add.text(cx, y + LAYOUT.listHeader / 2, 'Mejores puntajes', {
            fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: COLORS.creamMuted
        }).setOrigin(0.5));
        y += LAYOUT.listHeader;

        const listLeft = left + 110;
        const listRight = right - 110;
        const rankX = listLeft + 24;
        const nameX = listLeft + 36;
        const scoreX = listRight - 8;

        if (board.length === 0) {
            add(this.add.text(cx, y + rowHeight / 2, 'Todavía no hay récords', {
                fontFamily: FONT, fontSize: '17px', color: COLORS.creamMuted
            }).setOrigin(0.5));
        }

        board.forEach((entry, i) => {
            const rowY = y + i * rowHeight + rowHeight / 2;
            const highlighted = i === this.highlightIndex;

            if (highlighted) {
                const glow = this.add.graphics();
                glow.fillStyle(COLORS.gold, 0.2);
                glow.fillRoundedRect(listLeft - 8, rowY - rowHeight / 2 + 1, listRight - listLeft + 16, rowHeight - 2, 6);
                glow.lineStyle(1, COLORS.gold, 0.7);
                glow.strokeRoundedRect(listLeft - 8, rowY - rowHeight / 2 + 1, listRight - listLeft + 16, rowHeight - 2, 6);
                add(glow);
                this.tweens.add({ targets: glow, alpha: { from: 0.35, to: 1 }, duration: 450, yoyo: true, repeat: 2 });
            }

            const color = highlighted ? COLORS.goldText : COLORS.cream;
            const style = { fontFamily: FONT, fontSize: '17px', color };
            add(
                this.add.text(rankX, rowY, `${i + 1}.`, { ...style, color: highlighted ? COLORS.goldText : COLORS.creamMuted })
                    .setOrigin(1, 0.5),
                this.add.text(nameX, rowY, entry.name, { ...style, fontStyle: highlighted ? 'bold' : 'normal' })
                    .setOrigin(0, 0.5),
                this.add.text(scoreX, rowY, String(entry.score), { ...style, fontStyle: 'bold' })
                    .setOrigin(1, 0.5)
            );
        });
    }

    // Cartel de madera con postes, borde de nieve y filete dorado
    drawSign(left, top, w, h, screenHeight) {
        const g = this.add.graphics();

        // Postes que bajan hasta el suelo (se ven si queda espacio debajo)
        g.fillStyle(COLORS.woodDark, 1);
        g.fillRect(left + 70, top + h - 20, 18, screenHeight - (top + h) + 40);
        g.fillRect(left + w - 88, top + h - 20, 18, screenHeight - (top + h) + 40);

        // Sombra suave
        for (let i = 3; i >= 1; i--) {
            g.fillStyle(0x000000, 0.1);
            g.fillRoundedRect(left - i * 3, top + 8 - i * 2, w + i * 6, h + i * 5, 14 + i * 3);
        }

        // Tabla de madera con marco
        g.fillStyle(COLORS.woodDark, 1);
        g.fillRoundedRect(left, top, w, h, 14);
        g.fillStyle(COLORS.wood, 1);
        g.fillRoundedRect(left + 5, top + 5, w - 10, h - 10, 11);

        // Juntas entre tablones
        for (let py = top + 52; py < top + h - 20; py += 52) {
            g.lineStyle(2, COLORS.woodLine, 0.8);
            g.lineBetween(left + 6, py, left + w - 6, py);
            g.lineStyle(1, COLORS.woodLight, 0.35);
            g.lineBetween(left + 6, py + 2, left + w - 6, py + 2);
        }

        // Filete dorado interior
        g.lineStyle(1.5, COLORS.gold, 0.75);
        g.strokeRoundedRect(left + 12, top + 12, w - 24, h - 24, 8);

        // Clavos en las esquinas
        g.fillStyle(COLORS.gold, 0.9);
        [[left + 22, top + h - 22], [left + w - 22, top + h - 22]].forEach(([nx, ny]) => g.fillCircle(nx, ny, 3));

        // Borde de nieve arriba: base, montículos y algunas gotas colgando
        const snowTop = top - 8;
        g.fillStyle(COLORS.snowShadow, 1);
        g.fillRoundedRect(left - 6, snowTop + 4, w + 12, 22, 11);
        g.fillStyle(COLORS.snow, 1);
        g.fillRoundedRect(left - 6, snowTop, w + 12, 22, 11);
        for (let i = 0, sx = left + 6; sx < left + w; i++, sx += 30) {
            g.fillCircle(sx, snowTop + 4, 9 + (i % 3) * 3);
        }
        [0.18, 0.47, 0.81].forEach((p, i) => {
            const dx = left + w * p;
            g.fillRoundedRect(dx - 5, snowTop + 14, 10, 12 + i * 4, 5);
        });

        return g;
    }

    createButton(x, y, w, label, primary, onClick) {
        const h = LAYOUT.button;
        const g = this.add.graphics();
        const draw = hover => {
            g.clear();
            if (primary) {
                g.fillStyle(hover ? COLORS.redHover : COLORS.red, 1);
                g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 10);
                g.lineStyle(1.5, COLORS.gold, 0.9);
                g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 10);
            } else {
                g.fillStyle(COLORS.creamHex, hover ? 0.14 : 0.04);
                g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 10);
                g.lineStyle(1.5, COLORS.creamHex, hover ? 1 : 0.7);
                g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 10);
            }
        };
        draw(false);

        const text = this.add.text(x, y, label, {
            fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: primary ? '#ffffff' : COLORS.cream
        }).setOrigin(0.5);

        const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => draw(true));
        zone.on('pointerout', () => draw(false));
        zone.on('pointerdown', onClick);

        return [g, text, zone];
    }

    createNameForm(x, y) {
        const font = FONT.replace(/"/g, "'");
        // Campo de texto HTML: funciona también con el teclado del celular
        this.nameInput = this.add.dom(x, y).createFromHTML(`
            <div style="display:flex;gap:8px;align-items:center">
                <input type="text" name="playerName" maxlength="10" placeholder="Tu nombre" autocomplete="off"
                    style="box-sizing:border-box;height:40px;width:200px;padding:0 12px;font-family:${font};
                    font-size:17px;color:#f6e7c8;background:#24150c;border:1px solid rgba(217,174,79,0.7);
                    border-radius:8px;outline:none">
                <button name="save"
                    style="box-sizing:border-box;height:40px;padding:0 18px;font-family:${font};font-size:17px;
                    font-weight:bold;color:#24150c;background:#d9ae4f;border:none;border-radius:8px;cursor:pointer">
                    Guardar
                </button>
            </div>
        `);

        const input = this.nameInput.getChildByName('playerName');
        input.focus();
        // Que las teclas escritas no disparen atajos del juego
        input.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.key === 'Enter') this.saveName();
        });
        this.nameInput.addListener('click');
        this.nameInput.on('click', event => {
            if (event.target.name === 'save') this.saveName();
        });
    }

    saveName() {
        if (this.saved || !this.nameInput) return;

        const name = this.nameInput.getChildByName('playerName').value;
        const { index } = addToLeaderboard(name, this.currentScore);
        this.saved = true;
        this.highlightIndex = index;
        // Se redibuja sin el formulario y con la fila nueva resaltada
        this.render();
    }

    leave(sceneKey) {
        // Si escribió un nombre pero no lo guardó, se guarda igual
        if (this.nameInput && !this.saved) {
            const name = this.nameInput.getChildByName('playerName').value;
            if (name.trim()) addToLeaderboard(name, this.currentScore);
        }
        this.scene.start(sceneKey);
    }
}

export default gameOver;
