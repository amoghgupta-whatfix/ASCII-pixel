from flask import Flask, render_template, send_from_directory
from pathlib import Path

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/video")
def video():
    return send_from_directory(
        str(BASE_DIR),
        "eye.mp4",
        mimetype="video/mp4",
        conditional=True
    )


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False
    )