"use strict";

/* =========================================================
   CONVERTER.JS
   In-Browser AI Background Removal + ASCII Portrait Engine
   Runs 100% client-side on static hosting (Vercel / GitHub)
========================================================= */

window.BrowserPortraitConverter = (() => {

    const CHAR_RAMP = "  .,:;-=+*ox%#@";
    const TARGET_COLUMNS = 160;
    const CHAR_ASPECT = 0.54;
    const MAX_INPUT_SIDE = 1024;
    const IMGLY_CDN = "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm";

    let removeBackgroundFn = null;

    async function loadSegmentationEngine(onStatus) {
        if (removeBackgroundFn) return removeBackgroundFn;

        if (onStatus) {
            onStatus("Loading in-browser AI engine...");
        }

        const module = await import(IMGLY_CDN);
        removeBackgroundFn = module.removeBackground;
        return removeBackgroundFn;
    }

    function fileToImage(fileOrBlob) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(fileOrBlob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("Could not decode the selected image."));
            };
            img.src = url;
        });
    }

    async function downscaleIfNeeded(file) {
        const img = await fileToImage(file);
        const longest = Math.max(img.width, img.height);

        if (longest <= MAX_INPUT_SIDE) {
            return file;
        }

        const scale = MAX_INPUT_SIDE / longest;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const context = c.getContext("2d");
        context.drawImage(img, 0, 0, w, h);

        return new Promise(resolve => {
            c.toBlob(blob => resolve(blob || file), "image/png");
        });
    }

    function findForegroundBounds(imageData, width, height) {
        const data = imageData.data;
        let minX = width;
        let minY = height;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const alpha = data[(y * width + x) * 4 + 3];
                if (alpha > 24) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        if (maxX < minX || maxY < minY) {
            return { x: 0, y: 0, width, height };
        }

        const padX = Math.round((maxX - minX) * 0.04);
        const padY = Math.round((maxY - minY) * 0.04);

        const x0 = Math.max(0, minX - padX);
        const y0 = Math.max(0, minY - padY);
        const x1 = Math.min(width - 1, maxX + padX);
        const y1 = Math.min(height - 1, maxY + padY);

        return {
            x: x0,
            y: y0,
            width: Math.max(1, x1 - x0 + 1),
            height: Math.max(1, y1 - y0 + 1)
        };
    }

    function buildGridFromRegion(sourceCanvas, region, columns) {
        const aspectHeight = Math.max(
            24,
            Math.round((columns / region.width) * region.height * CHAR_ASPECT)
        );

        const gridCanvas = document.createElement("canvas");
        gridCanvas.width = columns;
        gridCanvas.height = aspectHeight;

        const gctx = gridCanvas.getContext("2d", { willReadFrequently: true });
        gctx.clearRect(0, 0, columns, aspectHeight);
        gctx.drawImage(
            sourceCanvas,
            region.x,
            region.y,
            region.width,
            region.height,
            0,
            0,
            columns,
            aspectHeight
        );

        const pixels = gctx.getImageData(0, 0, columns, aspectHeight).data;
        const total = columns * aspectHeight;
        const lumValues = new Float32Array(total);
        const alphaValues = new Float32Array(total);

        let minLum = 1;
        let maxLum = 0;

        for (let i = 0; i < total; i++) {
            const idx = i * 4;
            const alpha = pixels[idx + 3] / 255;
            alphaValues[i] = alpha;

            if (alpha > 0.08) {
                const lum =
                    (0.2126 * pixels[idx] +
                        0.7152 * pixels[idx + 1] +
                        0.0722 * pixels[idx + 2]) /
                    255;
                lumValues[i] = lum;
                if (lum < minLum) minLum = lum;
                if (lum > maxLum) maxLum = lum;
            }
        }

        const range = Math.max(0.15, maxLum - minLum);
        const rampMax = CHAR_RAMP.length - 1;
        const grid = [];

        for (let y = 0; y < aspectHeight; y++) {
            let row = "";
            for (let x = 0; x < columns; x++) {
                const i = y * columns + x;
                const alpha = alphaValues[i];

                if (alpha <= 0.1) {
                    row += " ";
                    continue;
                }

                const normalized = Math.max(
                    0,
                    Math.min(1, (lumValues[i] - minLum) / range)
                );
                const boosted = Math.pow(normalized, 0.85) * alpha;
                const charIndex = Math.max(
                    1,
                    Math.min(rampMax, Math.round(boosted * rampMax))
                );
                row += CHAR_RAMP[charIndex];
            }
            grid.push(row);
        }

        return grid;
    }

    async function convertFile(file, onStatus) {
        const preparedBlob = await downscaleIfNeeded(file);
        const removeBackground = await loadSegmentationEngine(onStatus);

        const cutoutBlob = await removeBackground(preparedBlob, {
            model: "isnet_fp16",
            output: { format: "image/png", quality: 0.95 },
            progress: (key, current, total) => {
                if (!onStatus || !total) return;
                const pct = Math.min(100, Math.round((current / total) * 100));
                if (key.includes("fetch")) {
                    onStatus(`Downloading AI model (${pct}%) — cached after first run`);
                } else {
                    onStatus(`Removing background (${pct}%)...`);
                }
            }
        });

        if (onStatus) {
            onStatus("Generating 160-column ASCII grid...");
        }

        const cutoutImg = await fileToImage(cutoutBlob);
        const workCanvas = document.createElement("canvas");
        workCanvas.width = cutoutImg.width;
        workCanvas.height = cutoutImg.height;

        const wctx = workCanvas.getContext("2d", { willReadFrequently: true });
        wctx.drawImage(cutoutImg, 0, 0);

        const fullImageData = wctx.getImageData(
            0,
            0,
            workCanvas.width,
            workCanvas.height
        );
        const subjectBox = findForegroundBounds(
            fullImageData,
            workCanvas.width,
            workCanvas.height
        );

        const grid = buildGridFromRegion(
            workCanvas,
            subjectBox,
            TARGET_COLUMNS
        );

        const closeupHeight = Math.max(
            20,
            Math.round(subjectBox.height * 0.46)
        );
        const closeupBox = {
            x: subjectBox.x,
            y: subjectBox.y,
            width: subjectBox.width,
            height: closeupHeight
        };

        const closeupGrid = buildGridFromRegion(
            workCanvas,
            closeupBox,
            TARGET_COLUMNS
        );

        return {
            width: grid[0].length,
            height: grid.length,
            grid,
            closeupWidth: closeupGrid[0].length,
            closeupHeight: closeupGrid.length,
            closeupGrid
        };
    }

    return { convertFile };

})();