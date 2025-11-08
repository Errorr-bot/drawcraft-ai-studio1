import json
import re

class CodeGenerator:
    def parse_frontend_response(self, response_str):
        """
        Handle both structured JSON and raw HTML output.
        Never overwrite main.html (the studio interface).
        """
        try:
            obj = json.loads(response_str)
            files = obj.get('files', {})
            normalized = {k.lower(): v for k, v in files.items()}

            index_html = (
                normalized.get('index.html')
                or normalized.get('page.html')
                or normalized.get('frontend.html')
                or ""
            )
            css = (
                normalized.get('style.css')
                or normalized.get('main.css')
                or ""
            )
            js = (
                normalized.get('script.js')
                or normalized.get('app.js')
                or ""
            )

            preview = obj.get('preview_html') or index_html

            return {
                "code": {
                    "index.html": index_html,
                    "style.css": css,
                    "script.js": js
                },
                "preview_html": preview
            }
        except Exception:
            # fallback: raw HTML (AI didn’t send JSON)
            return {
                "code": {
                    "index.html": response_str,
                    "style.css": "",
                    "script.js": ""
                },
                "preview_html": response_str
            }

    def parse_backend_response(self, response_str):
        try:
            obj = json.loads(response_str)
            return {"code": obj.get('files', {})}
        except Exception:
            return {"code": {"app.py": response_str}}
