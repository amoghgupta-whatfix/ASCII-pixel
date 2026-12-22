* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

:root {
    --background: #09090b;
    --surface: #141418;
    --border: #292930;
    --accent: #00e5ff;
    --text: #f4f4f5;
    --muted: #8b8b98;
}

body {
    background: var(--background);
    color: var(--text);
    font-family: Arial, sans-serif;
    min-height: 100vh;
    padding: 24px;
}

.container {
    max-width: 1100px;
    margin: auto;
}

header {
    text-align: center;
    margin: 30px 0;
}

header h1 {
    font-size: clamp(32px, 6vw, 48px);
    letter-spacing: 5px;
}

header h1 span {
    color: var(--accent);
}

header p {
    color: var(--muted);
    margin-top: 10px;
}

.player {
    background: #000;
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 15px;
    overflow: hidden;
}

#sourceVideo {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
}

#asciiCanvas {
    display: block;
    width: 100%;
    height: auto;
    margin: auto;
    background: black;
}

#status {
    color: var(--muted);
    font-size: 13px;
    text-align: center;
    padding-top: 12px;
}

.controls {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    margin-top: 18px;
    padding: 22px;
}

.progress-container {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: var(--muted);
}

.progress-container input {
    flex: 1;
    min-width: 0;
}

.button-group {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
    margin: 22px 0;
}

button,
.upload-btn {
    border: 1px solid var(--border);
    background: #202027;
    color: white;
    border-radius: 8px;
    padding: 12px 20px;
    cursor: pointer;
    font-size: 14px;
    transition: 0.2s;
}

button:hover,
.upload-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
}

#playBtn {
    background: var(--accent);
    color: #000;
    border-color: var(--accent);
    font-weight: bold;
}

#playBtn:hover {
    background: #73efff;
}

.settings {
    border-top: 1px solid var(--border);
    padding-top: 20px;
}

.setting {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 15px;
}

.setting input {
    grid-column: 1 / -1;
    width: 100%;
}

#resolutionValue {
    color: var(--accent);
}

input[type="range"],
input[type="checkbox"] {
    accent-color: var(--accent);
    cursor: pointer;
}

.options {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
    margin-top: 20px;
}

.options label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    cursor: pointer;
}

footer {
    text-align: center;
    color: var(--muted);
    font-size: 12px;
    padding: 26px;
}

@media (max-width: 600px) {

    body {
        padding: 12px;
    }

    .controls {
        padding: 15px;
    }

    .button-group button,
    .upload-btn {
        flex: 1;
        text-align: center;
    }
}