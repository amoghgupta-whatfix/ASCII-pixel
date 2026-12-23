"use strict";


// ========================================
// CONFIGURATION
// ========================================

const CONFIG = {
    chars: " .:-=+*#%@",
    maxFPS: 30,
    minColumns: 60,
    maxColumns: 200,
    thumbnailColumns: 90,
    cellAspectRatio: 1.65,
    maxPixelRatio: 2
};


// ========================================
// DOM ELEMENTS
// ========================================

const gallery = document.getElementById("gallery");
const player = document.getElementById("player");

const video = document.getElementById("sourceVideo");
const canvas = document.getElementById("asciiCanvas");

const backBtn = document.getElementById("backBtn");
const colorToggle = document.getElementById("colorToggle");

const playerStatus = document.getElementById("playerStatus");

const cards = Array.from(
    document.querySelectorAll(".video-card")
);


// ========================================
// APPLICATION STATE
// ========================================

let activeCard = null;

let isColorMode = true;
let isPlayerOpen = false;

let playbackSession = 0;

let frameHandle = null;

let lastRenderTimestamp = -Infinity;
let lastVideoTime = -1;

let audioBlocked = false;

const supportsVideoFrameCallback =
    typeof video.requestVideoFrameCallback === "function";


// ========================================
// ASCII RENDERING ENGINE
// ========================================

function createRenderer(targetCanvas) {

    const ctx = targetCanvas.getContext("2d", {
        alpha: false
    });

    const buffer = document.createElement("canvas");

    const bufferCtx = buffer.getContext("2d", {
        willReadFrequently: true,
        alpha: false
    });


    function render(
        source,
        useColor = true,
        columns = 140
    ) {

        if (
            source.readyState < 2 ||
            !source.videoWidth ||
            !source.videoHeight
        ) {
            return false;
        }

        const width = targetCanvas.width;
        const height = targetCanvas.height;

        if (!width || !height) {
            return false;
        }


        // Calculate the ASCII grid.

        const cols = Math.max(
            1,
            Math.round(columns)
        );

        const cellWidth = width / cols;

        const idealCellHeight =
            cellWidth * CONFIG.cellAspectRatio;

        const rows = Math.max(
            1,
            Math.ceil(height / idealCellHeight)
        );

        const cellHeight = height / rows;


        // Resize the processing buffer only when necessary.

        if (buffer.width !== cols) {
            buffer.width = cols;
        }

        if (buffer.height !== rows) {
            buffer.height = rows;
        }


        // Calculate cover-style source dimensions.
        // This fills the screen without stretching.

        const sourceWidth = source.videoWidth;
        const sourceHeight = source.videoHeight;

        const sourceRatio =
            sourceWidth / sourceHeight;

        const targetRatio =
            width / height;

        let sx = 0;
        let sy = 0;

        let sw = sourceWidth;
        let sh = sourceHeight;

        if (sourceRatio > targetRatio) {

            sw = sourceHeight * targetRatio;

            sx = (sourceWidth - sw) / 2;

        } else {

            sh = sourceWidth / targetRatio;

            sy = (sourceHeight - sh) / 2;

        }


        // Capture the current source video frame.

        bufferCtx.drawImage(
            source,
            sx,
            sy,
            sw,
            sh,
            0,
            0,
            cols,
            rows
        );


        // Extract RGB pixel values.

        const pixels = bufferCtx.getImageData(
            0,
            0,
            cols,
            rows
        ).data;


        // Clear previous rendered frame.

        ctx.fillStyle = "#000000";

        ctx.fillRect(
            0,
            0,
            width,
            height
        );


        // Configure monospaced ASCII font.

        ctx.font =
            `bold ${cellHeight * 0.95}px monospace`;

        ctx.textBaseline = "top";

        const chars = CONFIG.chars;

        const maxIndex = chars.length - 1;

        if (!useColor) {

            ctx.fillStyle = "#ffffff";

        }


        // Convert pixels into ASCII characters.

        for (let y = 0; y < rows; y++) {

            const drawY = y * cellHeight;

            for (let x = 0; x < cols; x++) {

                const index = (y * cols + x) * 4;

                const r = pixels[index];
                const g = pixels[index + 1];
                const b = pixels[index + 2];


                // Convert RGB to perceived brightness.

                const brightness =
                    0.299 * r +
                    0.587 * g +
                    0.114 * b;


                // Map brightness to ASCII character.

                const charIndex = Math.min(
                    maxIndex,
                    Math.floor(
                        brightness * maxIndex / 255
                    )
                );

                if (charIndex === 0) {
                    continue;
                }

                const char = chars[charIndex];


                // Preserve original RGB colors.

                if (useColor) {

                    ctx.fillStyle =
                        `rgb(${r},${g},${b})`;

                }


                // Render the character.

                ctx.fillText(
                    char,
                    x * cellWidth,
                    drawY
                );
            }
        }

        return true;
    }


    function clear() {

        ctx.fillStyle = "#000000";

        ctx.fillRect(
            0,
            0,
            targetCanvas.width,
            targetCanvas.height
        );
    }


    return {
        render,
        clear
    };
}


const playerRenderer = createRenderer(canvas);


// ========================================
// GENERATE ASCII THUMBNAILS
// ========================================

function generateThumbnail(card) {

    return new Promise(resolve => {

        const thumbnailCanvas =
            card.querySelector(".thumbnail");

        const errorMessage =
            card.querySelector(".thumbnail-error");

        const renderer =
            createRenderer(thumbnailCanvas);

        const previewVideo =
            document.createElement("video");

        let finished = false;
        let timeoutId;


        // Thumbnails must not play audio.

        previewVideo.muted = true;
        previewVideo.defaultMuted = true;

        previewVideo.playsInline = true;

        previewVideo.preload = "auto";


        function finish(success) {

            if (finished) {
                return;
            }

            finished = true;

            clearTimeout(timeoutId);

            previewVideo.pause();

            previewVideo.removeAttribute("src");

            previewVideo.load();

            errorMessage.hidden = success;

            resolve(success);
        }


        function capture() {

            if (finished) {
                return;
            }

            try {

                const success = renderer.render(
                    previewVideo,
                    true,
                    CONFIG.thumbnailColumns
                );

                finish(success);

            } catch (error) {

                console.warn(
                    "Thumbnail generation failed:",
                    error
                );

                finish(false);
            }
        }


        previewVideo.addEventListener(
            "loadeddata",
            () => {

                if (finished) {
                    return;
                }

                const duration =
                    previewVideo.duration;

                // Avoid capturing an opening black frame.

                if (
                    Number.isFinite(duration) &&
                    duration > 0.5
                ) {

                    const thumbnailTime =
                        Math.min(duration * 0.2, 2);

                    previewVideo.addEventListener(
                        "seeked",
                        capture,
                        { once: true }
                    );

                    previewVideo.currentTime =
                        thumbnailTime;

                } else {

                    capture();

                }
            },
            { once: true }
        );


        previewVideo.addEventListener(
            "error",
            () => finish(false),
            { once: true }
        );


        timeoutId = setTimeout(() => {

            if (previewVideo.readyState >= 2) {

                capture();

            } else {

                finish(false);

            }

        }, 20000);


        previewVideo.src = card.dataset.src;

        previewVideo.load();

    });
}


// ========================================
// OPTIMIZED THUMBNAIL LOADING
// ========================================

async function loadThumbnails() {

    // Load two thumbnails at a time to avoid
    // decoding four videos simultaneously.

    const concurrency = 2;

    for (
        let i = 0;
        i < cards.length;
        i += concurrency
    ) {

        const batch = cards.slice(
            i,
            i + concurrency
        );

        await Promise.all(
            batch.map(generateThumbnail)
        );
    }
}


// ========================================
// RESPONSIVE ASCII RESOLUTION
// ========================================

function getResolution() {

    const screenWidth = player.clientWidth;

    return Math.min(
        CONFIG.maxColumns,

        Math.max(
            CONFIG.minColumns,

            Math.round(screenWidth / 7)
        )
    );
}


function renderCurrentFrame() {

    if (
        !isPlayerOpen ||
        video.readyState < 2
    ) {
        return;
    }

    const rendered = playerRenderer.render(
        video,
        isColorMode,
        getResolution()
    );

    if (rendered) {

        lastVideoTime = video.currentTime;

    }
}


// ========================================
// RESPONSIVE CANVAS SIZE
// ========================================

function resizeCanvas() {

    if (!isPlayerOpen) {
        return;
    }

    const width = player.clientWidth;
    const height = player.clientHeight;

    if (!width || !height) {
        return;
    }

    const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        CONFIG.maxPixelRatio
    );

    const newWidth =
        Math.round(width * pixelRatio);

    const newHeight =
        Math.round(height * pixelRatio);


    // Do not reset the canvas unnecessarily.

    if (
        canvas.width === newWidth &&
        canvas.height === newHeight
    ) {
        return;
    }

    canvas.width = newWidth;

    canvas.height = newHeight;

    playerRenderer.clear();

    renderCurrentFrame();
}


// Watch for viewport and orientation changes.

const resizeObserver = new ResizeObserver(
    resizeCanvas
);

resizeObserver.observe(player);

window.addEventListener(
    "resize",
    resizeCanvas
);

window.visualViewport?.addEventListener(
    "resize",
    resizeCanvas
);


// ========================================
// OPTIMIZED VIDEO FRAME SCHEDULER
// ========================================

function stopRendering() {

    if (frameHandle === null) {
        return;
    }

    if (supportsVideoFrameCallback) {

        video.cancelVideoFrameCallback(
            frameHandle
        );

    } else {

        cancelAnimationFrame(
            frameHandle
        );

    }

    frameHandle = null;
}


function startRendering(session) {

    stopRendering();

    lastRenderTimestamp = -Infinity;

    const frameInterval =
        1000 / CONFIG.maxFPS;


    function nextFrame(timestamp, metadata) {

        frameHandle = null;

        if (
            !isPlayerOpen ||
            session !== playbackSession ||
            video.paused ||
            video.ended
        ) {
            return;
        }

        const mediaTime =
            metadata?.mediaTime ??
            video.currentTime;

        const elapsed =
            timestamp - lastRenderTimestamp;


        // Render only new frames and limit FPS.

        if (
            mediaTime !== lastVideoTime &&
            elapsed >= frameInterval - 2
        ) {

            renderCurrentFrame();

            lastVideoTime = mediaTime;

            lastRenderTimestamp = timestamp;
        }

        scheduleFrame();
    }


    function scheduleFrame() {

        if (supportsVideoFrameCallback) {

            frameHandle =
                video.requestVideoFrameCallback(
                    nextFrame
                );

        } else {

            frameHandle =
                requestAnimationFrame(
                    nextFrame
                );

        }
    }

    scheduleFrame();
}


// ========================================
// STATUS HANDLING
// ========================================

function showStatus(message) {

    playerStatus.textContent = message;

    playerStatus.hidden = false;
}


function hideStatus() {

    playerStatus.textContent = "";

    playerStatus.hidden = true;
}


// ========================================
// OPEN VIDEO PLAYER
// ========================================

async function openPlayer(card) {

    const session = ++playbackSession;

    stopRendering();

    video.pause();

    activeCard = card;

    isPlayerOpen = true;

    audioBlocked = false;

    lastVideoTime = -1;

    lastRenderTimestamp = -Infinity;


    // Switch from gallery to player.

    gallery.hidden = true;

    player.hidden = false;

    hideStatus();


    // Enable the original video audio.

    video.defaultMuted = false;

    video.muted = false;

    video.volume = 1;

    video.loop = true;

    video.src = card.dataset.src;

    video.load();


    // Set the full-screen canvas size.

    resizeCanvas();

    playerRenderer.clear();


    function isCurrentSession() {

        return (
            isPlayerOpen &&
            session === playbackSession
        );
    }


    try {

        // Start playback with original audio.

        await video.play();

        if (!isCurrentSession()) {
            return;
        }

    } catch (error) {

        if (!isCurrentSession()) {
            return;
        }

        // Browser may block audio on page refresh
        // or direct URL navigation.

        if (error.name === "NotAllowedError") {

            audioBlocked = true;

            video.muted = true;

            try {

                await video.play();

                if (!isCurrentSession()) {
                    return;
                }

                showStatus(
                    "Tap the video to enable audio"
                );

            } catch (fallbackError) {

                if (isCurrentSession()) {

                    showStatus(
                        "Tap the video to start playback"
                    );

                }

                return;
            }

        } else {

            console.error(
                "Video playback failed:",
                error
            );

            showStatus(
                "Unable to play this video"
            );

            return;
        }
    }


    // Render the first available frame.

    renderCurrentFrame();


    // Synchronize rendering with actual video frames.

    startRendering(session);

    backBtn.focus({
        preventScroll: true
    });
}


// ========================================
// ENABLE AUDIO IF AUTOPLAY WAS BLOCKED
// ========================================

canvas.addEventListener("click", async () => {

    if (!isPlayerOpen || !audioBlocked) {
        return;
    }

    const session = playbackSession;

    try {

        video.muted = false;

        video.volume = 1;

        await video.play();

        if (
            session !== playbackSession ||
            !isPlayerOpen
        ) {
            return;
        }

        audioBlocked = false;

        hideStatus();

        startRendering(session);

    } catch (error) {

        if (
            session === playbackSession &&
            isPlayerOpen
        ) {

            showStatus(
                "Tap the video to enable playback"
            );

        }
    }
});


// ========================================
// CLOSE VIDEO PLAYER
// ========================================

function closePlayer() {

    if (!isPlayerOpen) {
        return;
    }

    const previousCard = activeCard;

    playbackSession++;

    isPlayerOpen = false;

    audioBlocked = false;

    activeCard = null;


    // Stop rendering and audio.

    stopRendering();

    video.pause();

    video.removeAttribute("src");

    video.load();

    playerRenderer.clear();

    hideStatus();


    // Return to homepage.

    player.hidden = true;

    gallery.hidden = false;


    // Restore keyboard focus.

    previousCard?.focus({
        preventScroll: true
    });
}


// ========================================
// BACK NAVIGATION
// ========================================

function goBack() {

    if (!isPlayerOpen) {
        return;
    }

    if (history.state?.asciiPlayer) {

        history.back();

    } else {

        history.replaceState(
            null,
            "",
            location.pathname +
            location.search
        );

        closePlayer();
    }
}


backBtn.addEventListener(
    "click",
    goBack
);


// ========================================
// RGB / BLACK-AND-WHITE TOGGLE
// ========================================

colorToggle.addEventListener(
    "click",
    () => {

        isColorMode = !isColorMode;

        colorToggle.setAttribute(
            "aria-checked",
            String(isColorMode)
        );


        // Re-render without restarting the video.
        // Audio continues uninterrupted.

        renderCurrentFrame();

    }
);


// ========================================
// GALLERY CLICK EVENTS
// ========================================

cards.forEach(card => {

    card.addEventListener("click", () => {

        const videoId =
            card.dataset.videoId;

        history.pushState(
            { asciiPlayer: true },
            "",
            `#video=${videoId}`
        );

        openPlayer(card);
    });
});


// ========================================
// BROWSER NAVIGATION
// ========================================

function syncNavigation() {

    const match = location.hash.match(
        /^#video=(\d+)$/
    );


    // No video selected: show homepage.

    if (!match) {

        closePlayer();

        return;
    }

    const selectedCard = cards.find(
        card =>
            card.dataset.videoId === match[1]
    );


    // Invalid video URL: return to homepage.

    if (!selectedCard) {

        history.replaceState(
            null,
            "",
            location.pathname +
            location.search
        );

        closePlayer();

        return;
    }


    // Avoid reopening an already active video.

    if (
        isPlayerOpen &&
        activeCard === selectedCard
    ) {
        return;
    }

    openPlayer(selectedCard);
}


window.addEventListener(
    "popstate",
    syncNavigation
);

window.addEventListener(
    "hashchange",
    syncNavigation
);


// ========================================
// KEYBOARD NAVIGATION
// ========================================

document.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Escape" &&
            isPlayerOpen
        ) {

            event.preventDefault();

            goBack();
        }

    }
);


// ========================================
// VIDEO LIFECYCLE EVENTS
// ========================================

video.addEventListener(
    "loadeddata",
    renderCurrentFrame
);


video.addEventListener(
    "seeked",
    renderCurrentFrame
);


video.addEventListener("pause", () => {

    stopRendering();

});


video.addEventListener("error", () => {

    if (isPlayerOpen && video.error) {

        stopRendering();

        showStatus(
            "Video unavailable or unsupported format"
        );

    }

});


// ========================================
// INITIALIZE APPLICATION
// ========================================

loadThumbnails();

syncNavigation();