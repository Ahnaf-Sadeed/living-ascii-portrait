
"use strict";

/* =========================================================
   BIRTHDAY.JS
   ASCII TYPOGRAPHY + CONTINUOUS PARTY ENGINE

   Features:
   - Procedural ASCII block lettering
   - Dynamic birthday name
   - Continuous confetti
   - Moving ASCII party poppers
   - Floating stars and celebration particles
========================================================= */

window.BirthdayEngine = (() => {

    // -----------------------------------------------------
    // 1. ASCII LETTER DESIGNS
    // -----------------------------------------------------

    const FONT = {

        A: [
            "  ###  ",
            " ## ## ",
            "##   ##",
            "#######",
            "##   ##",
            "##   ##",
            "##   ##"
        ],

        B: [
            "###### ",
            "##   ##",
            "##   ##",
            "###### ",
            "##   ##",
            "##   ##",
            "###### "
        ],

        C: [
            " ##### ",
            "##   ##",
            "##     ",
            "##     ",
            "##     ",
            "##   ##",
            " ##### "
        ],

        D: [
            "#####  ",
            "##  ## ",
            "##   ##",
            "##   ##",
            "##   ##",
            "##  ## ",
            "#####  "
        ],

        E: [
            "#######",
            "##     ",
            "##     ",
            "#####  ",
            "##     ",
            "##     ",
            "#######"
        ],

        F: [
            "#######",
            "##     ",
            "##     ",
            "#####  ",
            "##     ",
            "##     ",
            "##     "
        ],

        G: [
            " ##### ",
            "##   ##",
            "##     ",
            "##  ###",
            "##   ##",
            "##   ##",
            " ##### "
        ],

        H: [
            "##   ##",
            "##   ##",
            "##   ##",
            "#######",
            "##   ##",
            "##   ##",
            "##   ##"
        ],

        I: [
            "#######",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "#######"
        ],

        J: [
            "#######",
            "    ## ",
            "    ## ",
            "    ## ",
            "##  ## ",
            "##  ## ",
            " ####  "
        ],

        K: [
            "##   ##",
            "##  ## ",
            "## ##  ",
            "####   ",
            "## ##  ",
            "##  ## ",
            "##   ##"
        ],

        L: [
            "##     ",
            "##     ",
            "##     ",
            "##     ",
            "##     ",
            "##     ",
            "#######"
        ],

        M: [
            "##   ##",
            "### ###",
            "#######",
            "## # ##",
            "##   ##",
            "##   ##",
            "##   ##"
        ],

        N: [
            "##   ##",
            "###  ##",
            "#### ##",
            "## ####",
            "##  ###",
            "##   ##",
            "##   ##"
        ],

        O: [
            " ##### ",
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            " ##### "
        ],

        P: [
            "###### ",
            "##   ##",
            "##   ##",
            "###### ",
            "##     ",
            "##     ",
            "##     "
        ],

        Q: [
            " ##### ",
            "##   ##",
            "##   ##",
            "##   ##",
            "## # ##",
            "##  ## ",
            " #### #"
        ],

        R: [
            "###### ",
            "##   ##",
            "##   ##",
            "###### ",
            "## ##  ",
            "##  ## ",
            "##   ##"
        ],

        S: [
            " ##### ",
            "##   ##",
            "##     ",
            " ##### ",
            "     ##",
            "##   ##",
            " ##### "
        ],

        T: [
            "#######",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  "
        ],

        U: [
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            " ##### "
        ],

        V: [
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            "##   ##",
            " ## ## ",
            "  ###  "
        ],

        W: [
            "##   ##",
            "##   ##",
            "##   ##",
            "## # ##",
            "#######",
            "### ###",
            "##   ##"
        ],

        X: [
            "##   ##",
            " ## ## ",
            "  ###  ",
            "   #   ",
            "  ###  ",
            " ## ## ",
            "##   ##"
        ],

        Y: [
            "##   ##",
            " ## ## ",
            "  ###  ",
            "   #   ",
            "   #   ",
            "   #   ",
            "   #   "
        ],

        Z: [
            "#######",
            "     ##",
            "    ## ",
            "   ##  ",
            "  ##   ",
            " ##    ",
            "#######"
        ],

        "0": [
            " ##### ",
            "##   ##",
            "##  ###",
            "## # ##",
            "###  ##",
            "##   ##",
            " ##### "
        ],

        "1": [
            "   ##  ",
            "  ###  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            "   ##  ",
            " ######"
        ],

        "2": [
            " ##### ",
            "##   ##",
            "     ##",
            "   ### ",
            "  ##   ",
            " ##    ",
            "#######"
        ],

        "3": [
            "###### ",
            "     ##",
            "     ##",
            " ##### ",
            "     ##",
            "     ##",
            "###### "
        ],

        " ": [
            "   ",
            "   ",
            "   ",
            "   ",
            "   ",
            "   ",
            "   "
        ]
    };


    // -----------------------------------------------------
    // 2. SETTINGS
    // -----------------------------------------------------

    const SETTINGS = {

        character: "#",

        confettiCharacters: [
            "*", "+", ".", ":", "'", "`",
            "^", "o", "@", "%", "x"
        ],

        confettiCount: 95,

        fontHeight: 7,

        spacing: 1,

        speed: 1
    };


    // -----------------------------------------------------
    // 3. STATE
    // -----------------------------------------------------

    let name = "FRIEND";

    let particles = [];

    let width = window.innerWidth;

    let height = window.innerHeight;

    let initialized = false;


    // -----------------------------------------------------
    // 4. UTILITIES
    // -----------------------------------------------------

    function random(min, max) {
        return Math.random() * (max - min) + min;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }


    // -----------------------------------------------------
    // 5. SET PERSONALIZED NAME
    // -----------------------------------------------------

    function setName(value) {

        name = String(value || "FRIEND")
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9 ]/g, "")
            .slice(0, 24) || "FRIEND";
    }


    // -----------------------------------------------------
    // 6. CREATE ASCII TEXT ROWS
    // -----------------------------------------------------

    function createTextRows(text) {

        const rows = Array(7).fill("");

        for (const character of text) {

            const pattern = FONT[character] || FONT[" "];

            for (let y = 0; y < 7; y++) {

                rows[y] += pattern[y] + " ";
            }
        }

        return rows;
    }


    // -----------------------------------------------------
    // 7. CONFETTI PARTICLES
    // -----------------------------------------------------

    function createParticle(randomY = true) {

        return {

            x: random(0, width),

            y: randomY ? random(0, height) : random(-100, -10),

            vx: random(-0.35, 0.35),

            vy: random(0.35, 1.35),

            rotation: random(0, Math.PI * 2),

            rotationSpeed: random(-0.025, 0.025),

            character: SETTINGS.confettiCharacters[
                Math.floor(
                    random(0, SETTINGS.confettiCharacters.length)
                )
            ],

            size: random(8, 14),

            phase: random(0, Math.PI * 2),

            sway: random(0.3, 1.5),

            alpha: random(0.22, 0.78)
        };
    }


    function initialize() {

        particles = [];

        for (let i = 0; i < SETTINGS.confettiCount; i++) {

            particles.push(createParticle(true));
        }

        initialized = true;
    }


    function resize(newWidth, newHeight) {

        width = newWidth;

        height = newHeight;

        initialize();
    }


    // -----------------------------------------------------
    // 8. DRAW ONE ASCII TEXT LINE
    // -----------------------------------------------------

    function drawASCIIText(ctx, text, centerX, y, cellSize, alpha = 1) {

        const rows = createTextRows(text);

        const charWidth = cellSize;

        const charHeight = cellSize * 1.15;

        const totalWidth =
            rows[0].length * charWidth;

        const startX = centerX - totalWidth / 2;

        ctx.save();

        ctx.font = `bold ${charHeight}px monospace`;

        ctx.textAlign = "left";

        ctx.textBaseline = "top";

        ctx.fillStyle = "#ffffff";

        ctx.shadowColor = "rgba(255,255,255,0.65)";

        ctx.shadowBlur = 3;

        ctx.globalAlpha = alpha;

        for (let row = 0; row < rows.length; row++) {

            for (let col = 0; col < rows[row].length; col++) {

                if (rows[row][col] !== "#") continue;

                ctx.fillText(
                    "#",
                    startX + col * charWidth,
                    y + row * charHeight
                );
            }
        }

        ctx.restore();

        return rows.length * charHeight;
    }


    // -----------------------------------------------------
    // 9. DRAW BIRTHDAY TYPOGRAPHY
    // -----------------------------------------------------

    function drawTitle(ctx, screenWidth, screenHeight, time) {

        const centerX = screenWidth / 2;

        const mobile = screenWidth < 650;

        // Keep the heading above the portrait.
        const top = mobile ? 65 : 45;

        const maxWidth = screenWidth * 0.94;

        const title = "HAPPY BIRTHDAY";

        const subtitle = "TO " + name;

        // Calculate size based on the longest line.
        const titleLength =
            createTextRows(title)[0].length;

        const subtitleLength =
            createTextRows(subtitle)[0].length;

        const longest = Math.max(
            titleLength,
            subtitleLength
        );

        const cellSize = clamp(
            maxWidth / longest,
            2.0,
            mobile ? 4.0 : 5.0
        );

        const titleHeight =
            drawASCIIText(
                ctx,
                title,
                centerX,
                top,
                cellSize,
                0.98
            );

        const subtitleY =
            top + titleHeight + 5;

        drawASCIIText(
            ctx,
            subtitle,
            centerX,
            subtitleY,
            cellSize * 0.83,
            0.85
        );

        // Fine decorative divider.
        const dividerY = subtitleY + cellSize * 9.5;

        const dividerWidth = Math.min(
            screenWidth * 0.35,
            260
        );

        ctx.save();

        ctx.globalAlpha = 0.35;

        ctx.strokeStyle = "#ffffff";

        ctx.lineWidth = 0.6;

        ctx.beginPath();

        ctx.moveTo(centerX - dividerWidth / 2, dividerY);

        ctx.lineTo(centerX + dividerWidth / 2, dividerY);

        ctx.stroke();

        ctx.restore();

        // Tiny floating ASCII decorations.
        const pulse = 0.45 + Math.sin(time * 0.002) * 0.2;

        ctx.save();

        ctx.font = `${cellSize * 2}px monospace`;

        ctx.textAlign = "center";

        ctx.globalAlpha = pulse;

        ctx.fillStyle = "#ffffff";

        ctx.fillText(
            "*       +       *",
            centerX,
            dividerY + 10
        );

        ctx.restore();
    }


    // -----------------------------------------------------
    // 10. PARTY POPPER DECORATIONS
    // -----------------------------------------------------

    function drawPopper(ctx, x, y, direction, time, scale) {

        ctx.save();

        ctx.translate(x, y);

        ctx.scale(scale, scale);

        const rotation =
            Math.sin(time * 0.0015 + direction) * 0.08;

        ctx.rotate(rotation);

        ctx.font = "bold 16px monospace";

        ctx.fillStyle = "#ffffff";

        ctx.globalAlpha = 0.8;

        // ASCII party cannon.
        ctx.fillText(
            direction > 0 ? "\\\\|" : "|//",
            0,
            0
        );

        ctx.font = "11px monospace";

        const sparks = ["*", "+", ".", "^", "x"];

        for (let i = 0; i < sparks.length; i++) {

            const angle =
                direction * (0.3 + i * 0.42);

            const distance =
                12 + Math.sin(time * 0.003 + i) * 5;

            const sx = Math.cos(angle) * distance;

            const sy = -Math.abs(
                Math.sin(angle) * distance
            );

            ctx.globalAlpha =
                0.25 +
                Math.abs(Math.sin(time * 0.003 + i)) * 0.55;

            ctx.fillText(
                sparks[i],
                sx,
                sy
            );
        }

        ctx.restore();
    }


    // -----------------------------------------------------
    // 11. DRAW CONTINUOUS CONFETTI
    // -----------------------------------------------------

    function drawConfetti(ctx, time) {

        if (!initialized) initialize();

        ctx.save();

        ctx.textAlign = "center";

        ctx.textBaseline = "middle";

        for (const particle of particles) {

            particle.x +=
                particle.vx +
                Math.sin(
                    time * 0.0015 + particle.phase
                ) * particle.sway * 0.12;

            particle.y += particle.vy;

            particle.rotation += particle.rotationSpeed;

            if (
                particle.y > height + 20 ||
                particle.x < -30 ||
                particle.x > width + 30
            ) {

                Object.assign(
                    particle,
                    createParticle(false)
                );
            }

            ctx.save();

            ctx.translate(
                particle.x,
                particle.y
            );

            ctx.rotate(particle.rotation);

            ctx.font =
                `${particle.size}px monospace`;

            ctx.fillStyle = "#ffffff";

            ctx.globalAlpha =
                particle.alpha *
                (
                    0.75 +
                    Math.sin(
                        time * 0.002 + particle.phase
                    ) * 0.25
                );

            ctx.fillText(
                particle.character,
                0,
                0
            );

            ctx.restore();
        }

        ctx.restore();
    }


    // -----------------------------------------------------
    // 12. DRAW DECORATIVE BORDER
    // -----------------------------------------------------

    function drawDecorations(ctx, screenWidth, screenHeight, time) {

        ctx.save();

        const pulse =
            0.2 + Math.abs(Math.sin(time * 0.0012)) * 0.18;

        ctx.globalAlpha = pulse;

        ctx.font = "13px monospace";

        ctx.fillStyle = "#ffffff";

        // Top-left decoration.
        ctx.fillText(
            "*  +  *",
            24,
            screenHeight * 0.45
        );

        // Top-right decoration.
        ctx.fillText(
            "*  +  *",
            screenWidth - 82,
            screenHeight * 0.45
        );

        // Bottom decorations.
        ctx.fillText(
            "@  %  @",
            24,
            screenHeight - 95
        );

        ctx.fillText(
            "@  %  @",
            screenWidth - 88,
            screenHeight - 95
        );

        ctx.restore();

        // Party poppers.
        drawPopper(
            ctx,
            30,
            screenHeight * 0.72,
            -1,
            time,
            1
        );

        drawPopper(
            ctx,
            screenWidth - 48,
            screenHeight * 0.72,
            1,
            time,
            1
        );
    }


    // -----------------------------------------------------
    // 13. MAIN BIRTHDAY RENDER FUNCTION
    // -----------------------------------------------------

    function render(ctx, screenWidth, screenHeight, time) {

        drawConfetti(ctx, time);

        drawTitle(
            ctx,
            screenWidth,
            screenHeight,
            time
        );

        drawDecorations(
            ctx,
            screenWidth,
            screenHeight,
            time
        );
    }


    // -----------------------------------------------------
    // 14. PUBLIC API
    // -----------------------------------------------------

    return {

        setName,

        resize,

        initialize,

        render,

        getName() {
            return name;
        }

    };

})();
