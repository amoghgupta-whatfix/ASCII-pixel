const ASCII_CHARS = " .:-=+*#%@";

const video = document.getElementById("sourceVideo");
const canvas = document.getElementById("asciiCanvas");

const ctx = canvas.getContext("2d", {
    alpha: false
});

const bufferCanvas = document.createElement("canvas");

const bufferCtx = bufferCanvas.getContext("2d", {
    willReadFrequently: true
});

const resolution = document.getElementById("resolution");
const resolutionValue = document.getElementById("resolutionValue");

const colorMode = document.getElementById("colorMode");
const loopMode = document.getElementById("loopMode");

const progress = document.getElementById("progress");
const currentTimeLabel = document.getElementById("currentTime");
const durationLabel = document.getElementById("duration");
const status = document.getElementById("status");

const videoUpload = document.getElementById("videoUpload");

const CELL_WIDTH = 8;
const CELL_HEIGHT = 14;

let cols = Number(resolution.value);
let rows = 0;

let uploadedVideoURL = null;
let lastRenderedTime = -1;


// Configure ASCII canvas dimensions

function configureCanvas() {

    if (!video.videoWidth || !video.videoHeight) {
        return;
    }

    cols = Number(resolution.value);

    rows = Math.max(
        1,
        Math.floor(
            cols *
            (video.videoHeight / video.videoWidth) *
            (CELL_WIDTH / CELL_HEIGHT)
        )
    );

    bufferCanvas.width = cols;
    bufferCanvas.height = rows;

    canvas.width = cols * CELL_WIDTH;
    canvas.height = rows * CELL_HEIGHT;

    ctx.font = "bold 13px monospace";
    ctx.textBaseline = "top";

    resolutionValue.textContent = `${cols} columns`;

    lastRenderedTime = -1;

    renderFrame();
}


// Main ASCII rendering function

function renderFrame() {

    if (video.readyState < 2 || rows === 0) {
        return;
    }

    // Resize the current video frame to the ASCII grid.

    bufferCtx.drawImage(
        video,
        0,
        0,
        cols,
        rows
    );

    const frame = bufferCtx.getImageData(
        0,
        0,
        cols,
        rows
    );

    const pixels = frame.data;

    // Clear the previous frame.

    ctx.fillStyle = "#000000";

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    const useColor = colorMode.checked;
    const maxIndex = ASCII_CHARS.length - 1;

    if (!useColor) {
        ctx.fillStyle = "#ffffff";
    }

    for (let y = 0; y < rows; y++) {

        for (let x = 0; x < cols; x++) {

            const pixelIndex = (y * cols + x) * 4;

            const r = pixels[pixelIndex];
            const g = pixels[pixelIndex + 1];
            const b = pixels[pixelIndex + 2];

            // Same grayscale weighting used by OpenCV.

            const brightness =
                0.299 * r +
                0.587 * g +
                0.114 * b;

            const charIndex = Math.floor(
                (brightness / 255) * maxIndex
            );

            const char = ASCII_CHARS[charIndex];

            if (char === " ") {
                continue;
            }

            if (useColor) {

                ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;

            }

            ctx.fillText(
                char,
                x * CELL_WIDTH,
                y * CELL_HEIGHT
            );
        }
    }

    lastRenderedTime = video.currentTime;

    updateProgress();
}


// Render new frames during playback.

function animationLoop() {

    if (
        !video.paused &&
        !video.ended &&
        video.currentTime !== lastRenderedTime
    ) {
        renderFrame();
    }

    requestAnimationFrame(animationLoop);
}


// Convert seconds into MM:SS format.

function formatTime(seconds) {

    if (!Number.isFinite(seconds)) {
        return "00:00";
    }

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}


// Update playback progress.

function updateProgress() {

    const duration = video.duration;

    currentTimeLabel.textContent = formatTime(
        video.currentTime
    );

    durationLabel.textContent = formatTime(duration);

    if (Number.isFinite(duration) && duration > 0) {

        progress.value = Math.round(
            (video.currentTime / duration) * 1000
        );
    }
}


// Start playback.

async function playVideo() {

    try {

        await video.play();

        status.textContent = "Playing";

    } catch (error) {

        status.textContent =
            "Unable to play video: " + error.message;
    }
}


// Playback buttons

document.getElementById("playBtn")
    .addEventListener("click", playVideo);


document.getElementById("pauseBtn")
    .addEventListener("click", () => {

        video.pause();

        renderFrame();

        status.textContent = "Paused";
    });


document.getElementById("restartBtn")
    .addEventListener("click", () => {

        if (video.readyState === 0) {
            return;
        }

        video.currentTime = 0;

        playVideo();
    });


// Change ASCII resolution.

resolution.addEventListener("input", () => {

    resolutionValue.textContent =
        `${resolution.value} columns`;

    configureCanvas();
});


// Toggle RGB colors.

colorMode.addEventListener("change", renderFrame);


// Toggle video looping.

loopMode.addEventListener("change", () => {

    video.loop = loopMode.checked;
});


// Seek through the video.

progress.addEventListener("input", () => {

    if (Number.isFinite(video.duration)) {

        video.currentTime =
            (Number(progress.value) / 1000) *
            video.duration;
    }
});


// Upload a custom local video.

videoUpload.addEventListener("change", () => {

    const file = videoUpload.files[0];

    if (!file) {
        return;
    }

    video.pause();

    if (uploadedVideoURL) {
        URL.revokeObjectURL(uploadedVideoURL);
    }

    uploadedVideoURL = URL.createObjectURL(file);

    video.src = uploadedVideoURL;
    video.load();

    status.textContent = "Loading uploaded video...";
});


// Video lifecycle events.

video.addEventListener("loadedmetadata", () => {

    configureCanvas();

    updateProgress();
});


video.addEventListener("loadeddata", () => {

    configureCanvas();

    renderFrame();

    status.textContent = "Ready to play";
});


video.addEventListener("seeked", renderFrame);


video.addEventListener("timeupdate", updateProgress);


video.addEventListener("ended", () => {

    renderFrame();

    status.textContent = "Playback completed";
});


video.addEventListener("error", () => {

    status.textContent =
        "Unable to load video. Try a supported MP4 file.";
});


window.addEventListener("pagehide", () => {

    if (uploadedVideoURL) {
        URL.revokeObjectURL(uploadedVideoURL);
    }
});


// Initialize the rendering engine.

if (video.readyState >= 2) {

    configureCanvas();

    status.textContent = "Ready to play";
}

requestAnimationFrame(animationLoop);