from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import io
import json
import os
import sys
import traceback

from PIL import Image

TOOLS_DIR = Path(__file__).resolve().parent
ROOT_DIR = TOOLS_DIR.parent
sys.path.insert(0, str(TOOLS_DIR))

from convert import get_session, process_image

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))

print("Loading U2Net background-removal model (one-time startup)...")
MODEL_SESSION = get_session()
print("Model ready!")


class PortraitRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_cors_headers()
        self.end_headers()

    def send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/convert":
            self.send_json(404, {"error": "Endpoint not found."})
            return

        try:
            content_length = int(self.headers.get("Content-Length", 0))
            if content_length <= 0:
                self.send_json(400, {"error": "Empty image payload."})
                return

            raw_bytes = self.rfile.read(content_length)
            original = Image.open(io.BytesIO(raw_bytes))

            _, grid, closeup_grid = process_image(
                original,
                session=MODEL_SESSION
            )

            payload = {
                "width": len(grid[0]),
                "height": len(grid),
                "grid": grid
            }

            if closeup_grid:
                payload["closeupWidth"] = len(closeup_grid[0])
                payload["closeupHeight"] = len(closeup_grid)
                payload["closeupGrid"] = closeup_grid

            self.send_json(200, payload)

        except ValueError as err:
            self.send_json(422, {"error": str(err)})
        except Exception as err:
            traceback.print_exc()
            self.send_json(500, {"error": f"Conversion failed: {err}"})


def main():
    server = ThreadingHTTPServer((HOST, PORT), PortraitRequestHandler)
    print(f"\nLiving ASCII Portrait server running at: http://{HOST}:{PORT}")
    print("Open that link in your browser. Press Ctrl+C in terminal to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()


if __name__ == "__main__":
    main()