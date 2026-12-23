from flask import Flask, render_template, send_from_directory, abort
from pathlib import Path

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent

VIDEOS = [
    {"id": 1, "name": "Eye", "file": "eye.mp4"},
    {"id": 2, "name": "Eclipse", "file": "eclipse.mp4"},
    {"id": 3, "name": "Wave", "file": "wave.mp4"},
    {"id": 4, "name": "Jellyfish", "file": "jellyfish.mp4"}
]


@app.route("/")
def home():
    return render_template("index.html", videos=VIDEOS)


@app.route("/video/<int:video_id>")
def video(video_id):

    selected = next(
        (v for v in VIDEOS if v["id"] == video_id),
        None
    )

    if selected is None:
        abort(404)

    return send_from_directory(
        str(BASE_DIR),
        selected["file"],
        mimetype="video/mp4",
        conditional=True
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)