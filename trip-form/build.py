"""Builds index.html (standalone site) and artifact.html (Claude preview) from src.html."""
import base64, pathlib
here = pathlib.Path(__file__).parent
src = (here / "src.html").read_text(encoding="utf-8")
head, body = src.split("<!--BODY-->", 1)
logo = (here / "logo.webp").read_bytes()
uri = "data:image/webp;base64," + base64.b64encode(logo).decode()
body = body.replace("__LOGO__", uri)
(here / "artifact.html").write_text(head + body, encoding="utf-8")
(here / "public" / "index.html").write_text(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + head + '</head>\n<body>' + body + '</body>\n</html>\n', encoding="utf-8")
print("built")
