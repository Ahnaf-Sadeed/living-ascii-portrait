
"use strict";

/* =========================================================
   LIVING ASCII PORTRAIT
   Mathematical Reconstruction Engine
   5-second Golden-Angle / Spirograph Reveal
========================================================= */

// ---------------------------------------------------------
// 1. DOM ELEMENTS
// ---------------------------------------------------------

const canvas = document.getElementById("wallpaper");
const ctx = canvas.getContext("2d", { alpha: false });

const homeScreen = document.getElementById("home-screen");
const dropZone = document.getElementById("drop-zone");
const uploadIcon = document.getElementById("upload-icon");
const uploadLabel = document.getElementById("upload-label");
const uploadHint = document.getElementById("upload-hint");
const homeMessage = document.getElementById("home-message");

const imageInput = document.getElementById("image-input");
const demoBtn = document.getElementById("demo-btn");

const topControls = document.getElementById("top-controls");
const backHomeBtn = document.getElementById("back-home-btn");
const changeImageBtn = document.getElementById("change-image-btn");
const closeupBtn = document.getElementById("closeup-btn");

const statusBar = document.getElementById("status");
const debugInfo = document.getElementById("debug-info");

// Create replay button without changing index.html.
const replayBtn = document.createElement("button");

replayBtn.className = "pill-btn";
replayBtn.textContent = "REPLAY ↻";
replayBtn.title = "Replay the five-second mathematical reconstruction";

topControls.appendChild(replayBtn);


// ---------------------------------------------------------
// 2. SETTINGS
// ---------------------------------------------------------

const CHAR_RAMP = "  .,:;-=+*ox%#@";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const REVEAL_DURATION = 5000;

const SETTINGS = {
    background: "#000000",
    foreground: "#ffffff",
    font: "monospace",

    characterWidth: 0.62,

    lerpSpeed: 0.075,

    shimmerAmount: 0.045,
    breathingAmount: 0.0022,
    parallaxAmount: 2.2,

    widthRatio: 0.94,
    heightRatio: 0.84,

    maxFontSize: 14,
    maxDPR: 2
};


// ---------------------------------------------------------
// 3. STATE
// ---------------------------------------------------------

let activePayload = null;

let isCloseupMode = false;

let GRID = [];
let WIDTH = 0;
let HEIGHT = 0;

let isViewerActive = false;
let isProcessing = false;
let debugMode = false;

let current = { x: 0, y: 0 };
let target = { x: 0, y: 0 };

let layout = {};

let particles = [];

let reveal = {
    active: false,
    startedAt: 0,
    progress: 1
};

const startTime = performance.now();


// ---------------------------------------------------------
// 4. GENERAL UTILITIES
// ---------------------------------------------------------

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function smoothstep(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function hash2(x, y) {
    const value = Math.sin(
        x * 127.1 + y * 311.7
    ) * 43758.5453123;

    return value - Math.floor(value);
}


// ---------------------------------------------------------
// 5. UPLOAD PROCESSING
// ---------------------------------------------------------

function setProcessingState(processing) {
    isProcessing = processing;

    if (processing) {
        homeMessage.textContent = "";

        dropZone.classList.add("processing");

        uploadIcon.textContent = "";

        uploadLabel.textContent = "REMOVING BACKGROUND...";

        uploadHint.textContent =
            "Isolating subject & enhancing facial contrast";

    } else {
        dropZone.classList.remove("processing");

        uploadIcon.textContent = "+";

        uploadLabel.textContent = "ENTER AN IMAGE";

        uploadHint.textContent =
            "Click to browse or drag & drop (PNG, JPG, WEBP)";
    }
}


async function processUploadedImage(file) {

    if (isProcessing) return;

    if (!file || !file.type.startsWith("image/")) {
        homeMessage.textContent =
            "Please select a valid PNG, JPG, or WEBP image.";

        return;
    }

    showHome();

    setProcessingState(true);

    try {

        const response = await fetch("/api/convert", {
            method: "POST",

            headers: {
                "Content-Type": file.type
            },

            body: file
        });

        const contentType =
            response.headers.get("content-type") || "";

        if (!contentType.includes("application/json")) {
            throw new Error(
                "Python server not detected. Run python tools/server.py."
            );
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || "Background removal failed."
            );
        }

        if (!Array.isArray(result.grid) || !result.grid.length) {
            throw new Error("The server returned an empty portrait.");
        }

        window.PORTRAIT_DATA = result;

        demoBtn.classList.remove("hidden");

        applyPortraitPayload(result, false);

        showViewer();

    } catch (error) {

        homeMessage.textContent = error.message;

    } finally {

        setProcessingState(false);
    }
}


// ---------------------------------------------------------
// 6. PORTRAIT LOADING AND MODE SWITCHING
// ---------------------------------------------------------

function applyPortraitPayload(payload, useCloseup) {

    if (!payload || !Array.isArray(payload.grid)) {
        throw new Error("Invalid portrait data.");
    }

    activePayload = payload;

    const hasCloseup =
        Array.isArray(payload.closeupGrid) &&
        payload.closeupGrid.length > 0;

    isCloseupMode = Boolean(useCloseup && hasCloseup);

    if (hasCloseup) {

        closeupBtn.classList.remove("hidden");

        closeupBtn.classList.toggle(
            "active",
            isCloseupMode
        );

        closeupBtn.textContent = isCloseupMode
            ? "FACE CLOSE-UP: ON"
            : "FACE CLOSE-UP: OFF";

    } else {

        closeupBtn.classList.add("hidden");
    }

    if (isCloseupMode) {

        GRID = payload.closeupGrid;

        WIDTH = payload.closeupWidth || GRID[0].length;

        HEIGHT = payload.closeupHeight || GRID.length;

    } else {

        GRID = payload.grid;

        WIDTH = payload.width || GRID[0].length;

        HEIGHT = payload.height || GRID.length;
    }

    calculateLayout();

    buildParticles();

    // Every portrait change begins a fresh reconstruction.
    startReveal();
}


function loadSavedPortrait() {

    const data = window.PORTRAIT_DATA;

    if (!data || !data.grid) {

        homeMessage.textContent =
            "No saved portrait found. Please enter an image.";

        return;
    }

    homeMessage.textContent = "";

    applyPortraitPayload(data, false);

    showViewer();
}


function showViewer() {

    isViewerActive = true;

    homeScreen.classList.remove("active");

    topControls.classList.remove("hidden");

    statusBar.classList.remove("hidden");

    calculateLayout();
}


function showHome() {

    isViewerActive = false;

    reveal.active = false;

    homeScreen.classList.add("active");

    topControls.classList.add("hidden");

    statusBar.classList.add("hidden");

    if (debugMode) {

        debugMode = false;

        document.body.classList.remove("debug-mode");

        debugInfo.textContent = "";
    }
}


// ---------------------------------------------------------
// 7. HOME SCREEN EVENTS
// ---------------------------------------------------------

dropZone.addEventListener("click", () => {

    if (isProcessing) return;

    imageInput.value = "";

    imageInput.click();
});


dropZone.addEventListener("keydown", event => {

    if (event.key === "Enter" || event.key === " ") {

        event.preventDefault();

        if (isProcessing) return;

        imageInput.value = "";

        imageInput.click();
    }
});


dropZone.addEventListener("dragover", event => {

    event.preventDefault();

    if (!isProcessing) {
        dropZone.classList.add("drag-over");
    }
});


dropZone.addEventListener("dragleave", () => {

    dropZone.classList.remove("drag-over");
});


dropZone.addEventListener("drop", event => {

    event.preventDefault();

    dropZone.classList.remove("drag-over");

    const file = event.dataTransfer.files[0];

    if (file) processUploadedImage(file);
});


imageInput.addEventListener("change", event => {

    const file = event.target.files[0];

    if (file) processUploadedImage(file);
});


demoBtn.addEventListener("click", loadSavedPortrait);

backHomeBtn.addEventListener("click", showHome);


changeImageBtn.addEventListener("click", () => {

    if (isProcessing) return;

    imageInput.value = "";

    imageInput.click();
});


closeupBtn.addEventListener("click", () => {

    if (!activePayload) return;

    applyPortraitPayload(
        activePayload,
        !isCloseupMode
    );
});


replayBtn.addEventListener("click", () => {

    if (!isViewerActive || !GRID.length) return;

    startReveal();
});


if (!window.PORTRAIT_DATA || !window.PORTRAIT_DATA.grid) {
    demoBtn.classList.add("hidden");
}


// ---------------------------------------------------------
// 8. CANVAS AND RESPONSIVE LAYOUT
// ---------------------------------------------------------

function resizeCanvas() {

    const dpr = Math.min(
        window.devicePixelRatio || 1,
        SETTINGS.maxDPR
    );

    canvas.width = Math.round(window.innerWidth * dpr);

    canvas.height = Math.round(window.innerHeight * dpr);

    canvas.style.width = "100%";

    canvas.style.height = "100%";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (WIDTH && HEIGHT) {

        calculateLayout();

        if (reveal.active) {

            buildParticles();

            startReveal();
        }
    }
}


function calculateLayout() {

    if (!WIDTH || !HEIGHT) return;

    const screenWidth = window.innerWidth;

    const screenHeight = window.innerHeight;

    const availableWidth =
        screenWidth * SETTINGS.widthRatio;

    const availableHeight =
        screenHeight * SETTINGS.heightRatio;

    const maxByWidth =
        availableWidth / (WIDTH * SETTINGS.characterWidth);

    const maxByHeight =
        availableHeight / HEIGHT;

    const fontSize = Math.max(
        1,
        Math.min(
            maxByWidth,
            maxByHeight,
            SETTINGS.maxFontSize
        )
    );

    const cellWidth =
        fontSize * SETTINGS.characterWidth;

    const cellHeight = fontSize;

    const portraitWidth = WIDTH * cellWidth;

    const portraitHeight = HEIGHT * cellHeight;

    layout = {

        fontSize,

        cellWidth,

        cellHeight,

        width: portraitWidth,

        height: portraitHeight,

        startX: (screenWidth - portraitWidth) / 2,

        startY: (screenHeight - portraitHeight) / 2
    };
}


// ---------------------------------------------------------
// 9. BUILD THE MATHEMATICAL CHARACTER PARTICLES
// ---------------------------------------------------------

function buildParticles() {

    particles = [];

    if (!GRID.length) return;

    const centerX = (WIDTH - 1) / 2;

    const centerY = (HEIGHT - 1) / 2;

    const maxRadius = Math.max(
        1,
        Math.hypot(centerX, centerY)
    );

    for (let y = 0; y < HEIGHT; y++) {

        const row = GRID[y] || "";

        for (let x = 0; x < WIDTH; x++) {

            const character = row[x] || " ";

            if (character === " ") continue;

            const rampIndex = Math.max(
                0,
                CHAR_RAMP.indexOf(character)
            );

            const tone =
                rampIndex / (CHAR_RAMP.length - 1);

            // Examine neighboring characters.
            // Strong local contrast is assembled earlier.

            const left = x > 0
                ? CHAR_RAMP.indexOf(row[x - 1] || " ")
                : rampIndex;

            const right = x < WIDTH - 1
                ? CHAR_RAMP.indexOf(row[x + 1] || " ")
                : rampIndex;

            const up = y > 0
                ? CHAR_RAMP.indexOf((GRID[y - 1] || "")[x] || " ")
                : rampIndex;

            const down = y < HEIGHT - 1
                ? CHAR_RAMP.indexOf((GRID[y + 1] || "")[x] || " ")
                : rampIndex;

            const contrast = clamp(
                (
                    Math.abs(rampIndex - left) +
                    Math.abs(rampIndex - right) +
                    Math.abs(rampIndex - up) +
                    Math.abs(rampIndex - down)
                ) / (4 * (CHAR_RAMP.length - 1)),
                0,
                1
            );

            const nx = x - centerX;

            const ny = y - centerY;

            const radial = clamp(
                Math.hypot(nx, ny) / maxRadius,
                0,
                1
            );

            const index = particles.length;

            // Golden-angle spiral distribution.
            const angle = index * GOLDEN_ANGLE;

            // Tightly coiled starting position.
            const spiralRadius =
                2.5 + Math.sqrt(index) * 0.24;

            const seed = hash2(x, y);

            // Strong contours first.
            // Softer tonal shading follows.
            // Outer regions arrive later.

            const arrival = clamp(
                0.10 +
                radial * 3.78 +
                (1 - contrast) * 0.42 +
                (1 - tone) * 0.20 +
                seed * 0.12,
                0.08,
                4.62
            );

            particles.push({

                character,

                x,
                y,

                tone,
                contrast,

                angle,

                spiralRadius,

                arrival,

                travel: 0.34 + seed * 0.18,

                curve: (seed - 0.5) * (22 + radial * 24),

                phase: seed * Math.PI * 2
            });
        }
    }
}


// ---------------------------------------------------------
// 10. START / REPLAY THE FIVE-SECOND REVEAL
// ---------------------------------------------------------

function startReveal() {

    if (!GRID.length) return;

    reveal.active = true;

    reveal.startedAt = performance.now();

    reveal.progress = 0;
}


// ---------------------------------------------------------
// 11. SHARED PORTRAIT MOTION
// ---------------------------------------------------------

function portraitMotion(time, blend = 1) {

    const seconds = (time - startTime) / 1000;

    const breathing =
        Math.sin(seconds * 1.1) *
        SETTINGS.breathingAmount *
        layout.height;

    const sway =
        Math.sin(seconds * 0.45) * 0.55;

    return {

        x: layout.startX +
            sway * blend +
            current.x * SETTINGS.parallaxAmount * blend * 0.12,

        y: layout.startY +
            breathing * blend +
            current.y * SETTINGS.parallaxAmount * 0.055 * blend
    };
}


// ---------------------------------------------------------
// 12. CHARACTER DRAWING
// ---------------------------------------------------------

function drawCharacter(character, x, y, tone, shimmer, flash = 0) {

    const baseOpacity =
        0.16 + Math.pow(tone, 1.15) * 0.84;

    ctx.globalAlpha = clamp(
        baseOpacity + shimmer + flash,
        0.12,
        1
    );

    ctx.fillText(character, x, y);
}


// ---------------------------------------------------------
// 13. FINAL LIVING PORTRAIT RENDERER
// ---------------------------------------------------------

function drawPortrait(time) {

    if (!particles.length) return;

    const seconds = (time - startTime) / 1000;

    const motion = portraitMotion(time, 1);

    ctx.font = `${layout.fontSize}px ${SETTINGS.font}`;

    ctx.textBaseline = "top";

    ctx.textAlign = "left";

    ctx.fillStyle = SETTINGS.foreground;

    for (const p of particles) {

        const px =
            motion.x + p.x * layout.cellWidth;

        const py =
            motion.y + p.y * layout.cellHeight;

        const shimmer =
            Math.sin(
                seconds * 2.1 +
                p.x * 0.19 +
                p.y * 0.13
            ) * SETTINGS.shimmerAmount;

        drawCharacter(
            p.character,
            px,
            py,
            p.tone,
            shimmer
        );
    }

    ctx.globalAlpha = 1;
}


// ---------------------------------------------------------
// 14. MATHEMATICAL CHARACTER ASSEMBLY
// ---------------------------------------------------------

function drawAssembly(time) {

    if (!particles.length) return;

    const elapsed = time - reveal.startedAt;

    const progress = clamp(
        elapsed / REVEAL_DURATION,
        0,
        1
    );

    reveal.progress = progress;

    const seconds = (time - startTime) / 1000;

    const motion = portraitMotion(time, progress);

    const centerX = window.innerWidth / 2;

    const centerY = window.innerHeight / 2;

    ctx.font = `${layout.fontSize}px ${SETTINGS.font}`;

    ctx.textBaseline = "top";

    ctx.textAlign = "left";

    ctx.fillStyle = SETTINGS.foreground;

    for (const p of particles) {

        // Initial position: golden-angle spiral.
        const startX =
            centerX + Math.cos(p.angle) * p.spiralRadius;

        const startY =
            centerY + Math.sin(p.angle) * p.spiralRadius * 0.72;

        // Exact final ASCII position.
        const destX =
            motion.x + p.x * layout.cellWidth;

        const destY =
            motion.y + p.y * layout.cellHeight;

        // Each character has its own arrival time.
        const local = clamp(
            (elapsed / 1000 - p.arrival) / p.travel,
            0,
            1
        );

        const eased = easeOutCubic(local);

        // Curved orbital movement.
        const dx = destX - startX;

        const dy = destY - startY;

        const distance = Math.max(
            1,
            Math.hypot(dx, dy)
        );

        const normalX = -dy / distance;

        const normalY = dx / distance;

        const bend =
            p.curve * Math.sin(Math.PI * eased);

        const x =
            lerp(startX, destX, eased) +
            normalX * bend;

        const y =
            lerp(startY, destY, eased) +
            normalY * bend;

        // Subtle character shimmer.
        const shimmer =
            Math.sin(seconds * 2.4 + p.phase) * 0.025;

        // Small brightness flash on landing.
        const landedAge =
            elapsed / 1000 - (p.arrival + p.travel);

        const flash =
            landedAge >= 0 && landedAge < 0.16
                ? (1 - landedAge / 0.16) * 0.24
                : 0;

        // Characters waiting for their turn remain
        // faintly visible in the central spiral.

        const waitingAlpha = local === 0 ? 0.22 : 1;

        ctx.globalAlpha = waitingAlpha;

        drawCharacter(
            p.character,
            x,
            y,
            p.tone,
            shimmer,
            flash
        );
    }

    ctx.globalAlpha = 1;

    // Mathematical drawing layer.
    drawMathTrace(progress, centerX, centerY);

    // Calculation telemetry.
    drawTelemetry(progress);

    // At exactly five seconds, hand over to
    // the ordinary living portrait renderer.

    if (progress >= 1) {

        reveal.active = false;

        reveal.progress = 1;
    }
}


// ---------------------------------------------------------
// 15. PARAMETRIC SPIROGRAPH
// ---------------------------------------------------------

function drawMathTrace(progress, cx, cy) {

    // Fade the trace completely during the final 18%.
    const fade = 1 - smoothstep(
        clamp((progress - 0.82) / 0.18, 0, 1)
    );

    if (fade <= 0) return;

    const radius =
        8 + Math.hypot(
            window.innerWidth,
            window.innerHeight
        ) * 0.53 * easeOutCubic(progress);

    const traceEnd =
        progress * Math.PI * 22;

    ctx.save();

    ctx.lineWidth = 0.8;

    ctx.strokeStyle =
        `rgba(210,225,255,${0.30 * fade})`;

    ctx.shadowColor = "rgba(170,205,255,0.8)";

    ctx.shadowBlur = 8;

    const curves = [
        { k: 0.38, d: 0.72, phase: 0 },
        { k: 0.23, d: 0.48, phase: 1.2 },
        { k: 0.15, d: 0.34, phase: 2.1 }
    ];

    for (const curve of curves) {

        const R = radius * curve.k;

        const r = R * 0.31;

        const d = R * curve.d;

        const steps = Math.max(
            24,
            Math.floor(220 * progress)
        );

        ctx.beginPath();

        for (let i = 0; i <= steps; i++) {

            const t =
                (i / steps) * traceEnd + curve.phase;

            // Hypotrochoid parametric equation.
            const x =
                cx +
                (R - r) * Math.cos(t) +
                d * Math.cos(((R - r) / r) * t);

            const y =
                cy +
                (R - r) * Math.sin(t) -
                d * Math.sin(((R - r) / r) * t);

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }

        ctx.stroke();
    }

    // Expanding construction ring.
    ctx.shadowBlur = 0;

    ctx.strokeStyle =
        `rgba(180,205,235,${0.16 * fade})`;

    ctx.beginPath();

    ctx.arc(
        cx,
        cy,
        radius * 0.42,
        0,
        Math.PI * 2
    );

    ctx.stroke();

    // Glowing mathematical plotter head.
    const headT = traceEnd;

    const headX =
        cx + Math.cos(headT * 0.8) * radius * 0.28;

    const headY =
        cy + Math.sin(headT * 0.8) * radius * 0.28;

    ctx.fillStyle =
        `rgba(235,245,255,${0.8 * fade})`;

    ctx.shadowColor = "#dcecff";

    ctx.shadowBlur = 14;

    ctx.beginPath();

    ctx.arc(headX, headY, 2.1, 0, Math.PI * 2);

    ctx.fill();

    ctx.restore();
}


// ---------------------------------------------------------
// 16. MATHEMATICAL TELEMETRY
// ---------------------------------------------------------

function drawTelemetry(progress) {

    const fade = 1 - smoothstep(
        clamp((progress - 0.82) / 0.18, 0, 1)
    );

    if (fade <= 0) return;

    ctx.save();

    ctx.globalAlpha = fade * 0.62;

    ctx.fillStyle = "rgba(220,230,245,0.78)";

    ctx.font = "9px monospace";

    ctx.textAlign = "left";

    ctx.textBaseline = "top";

    const x = 24;

    const y = window.innerHeight - 58;

    ctx.fillText("FIELD / PHYLLOTAXIS", x, y);

    ctx.fillText(
        "θ = n · 137.508°   r = c√n",
        x,
        y + 14
    );

    ctx.fillText(
        `ASSEMBLY ${(progress * 100).toFixed(1)}%`,
        x,
        y + 28
    );

    // Progress indicator.
    ctx.strokeStyle = "rgba(220,230,245,0.34)";

    ctx.strokeRect(x, y + 42, 116, 2);

    ctx.fillStyle = "rgba(230,240,255,0.82)";

    ctx.fillRect(x, y + 42, 116 * progress, 2);

    ctx.restore();
}


// ---------------------------------------------------------
// 17. CURSOR MOVEMENT
// ---------------------------------------------------------

function smoothCursor() {

    current.x = lerp(
        current.x,
        target.x,
        SETTINGS.lerpSpeed
    );

    current.y = lerp(
        current.y,
        target.y,
        SETTINGS.lerpSpeed
    );
}


function updatePointer(x, y) {

    if (!layout.width || !layout.height) return;

    const centerX =
        layout.startX + layout.width / 2;

    const centerY =
        layout.startY + layout.height / 2;

    target.x = clamp(
        (x - centerX) / (layout.width / 2),
        -1,
        1
    );

    target.y = clamp(
        (y - centerY) / (layout.height / 2),
        -1,
        1
    );
}


window.addEventListener("mousemove", event => {

    updatePointer(event.clientX, event.clientY);
});


window.addEventListener(
    "touchmove",
    event => {

        if (!event.touches.length) return;

        const touch = event.touches[0];

        updatePointer(touch.clientX, touch.clientY);
    },
    { passive: true }
);


window.addEventListener("mouseout", event => {

    if (!event.relatedTarget) {

        target.x = 0;

        target.y = 0;
    }
});


window.addEventListener("touchend", () => {

    target.x = 0;

    target.y = 0;
});


// ---------------------------------------------------------
// 18. DEBUG MODE AND KEYBOARD SHORTCUTS
// ---------------------------------------------------------

function updateDebugInfo() {

    debugInfo.textContent =

        "LIVING ASCII PORTRAIT | INFO\n\n" +

        "MODE: " +
        (isCloseupMode ? "FACE CLOSE-UP" : "FULL SUBJECT") +
        "\n" +

        "GRID: " + WIDTH + " x " + HEIGHT + "\n" +

        "CHARACTERS: " + particles.length + "\n" +

        "FONT SIZE: " +
        (layout.fontSize || 0).toFixed(1) + "px\n" +

        "REVEAL: " +
        (reveal.active
            ? (reveal.progress * 100).toFixed(1) + "%"
            : "COMPLETE") +
        "\n" +

        "CURSOR X: " + current.x.toFixed(3) + "\n" +

        "CURSOR Y: " + current.y.toFixed(3) + "\n\n" +

        "R = REPLAY   D = DEBUG";
}


window.addEventListener("keydown", event => {

    if (!isViewerActive || event.repeat) return;

    const key = event.key.toLowerCase();

    if (key === "d") {

        debugMode = !debugMode;

        document.body.classList.toggle(
            "debug-mode",
            debugMode
        );

        if (!debugMode) {
            debugInfo.textContent = "";
        }

    } else if (key === "r") {

        startReveal();
    }
});


// ---------------------------------------------------------
// 19. MAIN REQUESTANIMATIONFRAME LOOP
// ---------------------------------------------------------

function animate(time) {

    smoothCursor();

    ctx.fillStyle = SETTINGS.background;

    ctx.fillRect(
        0,
        0,
        window.innerWidth,
        window.innerHeight
    );

    if (isViewerActive && GRID.length) {

        if (reveal.active) {

            drawAssembly(time);

        } else {

            drawPortrait(time);
        }

        if (debugMode) {
            updateDebugInfo();
        }
    }

    requestAnimationFrame(animate);
}


// ---------------------------------------------------------
// 20. INITIALIZE
// ---------------------------------------------------------

window.addEventListener("resize", resizeCanvas);

resizeCanvas();

requestAnimationFrame(animate);

console.log(
    "Living ASCII Portrait: Mathematical Reveal Engine Ready."
);
