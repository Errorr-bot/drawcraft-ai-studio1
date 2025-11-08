# backend/app.py
import os
import json
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from sentence_transformers import SentenceTransformer

from ai_agent import AIAgent
from code_generator import CodeGenerator
from database.schema_generator import SchemaGenerator

# ---------------------------------------------
# ⚙️ Flask App Setup
# ---------------------------------------------
app = Flask(__name__, static_folder='../frontend/assets', static_url_path='/')
CORS(app)

print("🚀 Starting DrawCraft AI Backend...")

# ---------------------------------------------
# 🧠 Load SentenceTransformer for embeddings
# ---------------------------------------------
EMBED_MODEL_NAME = os.environ.get("EMBED_MODEL", "mixedbread-ai/mxbai-embed-large-v1")
try:
    print(f"Loading embedding model: {EMBED_MODEL_NAME}")
    embed_model = SentenceTransformer(EMBED_MODEL_NAME)
    print(f"✅ Embedding model loaded (dim={embed_model.get_sentence_embedding_dimension()})")
except Exception as e:
    print(f"⚠️ Warning: Failed to load embedding model ({e})")
    embed_model = None

# ---------------------------------------------
# 🤖 Initialize AI Agent and Helpers
# ---------------------------------------------
agent = AIAgent(primary_model="llama3.2", fallback_model="mistral")
codegen = CodeGenerator()
schema_gen = SchemaGenerator()

# ---------------------------------------------
# 🌐 Frontend Routing
# ---------------------------------------------
@app.route('/')
def serve_index():
    """Serve the main landing page (indexf.html)"""
    return send_from_directory(app.static_folder, 'indexf.html')

@app.route('/<path:path>')
def serve_static(path):
    """
    Serve all other frontend files (HTML, CSS, JS, Images, etc.)
    This lets you open main.html, styles, and scripts directly.
    """
    file_path = os.path.join(app.static_folder, path)
    if os.path.exists(file_path):
        return send_from_directory(app.static_folder, path)
    else:
        # If file not found, fallback to indexf.html (for routing)
        return send_from_directory(app.static_folder, 'indexf.html')

# ---------------------------------------------
# ⚡ FRONTEND GENERATION
# ---------------------------------------------
@app.route('/generate/frontend', methods=['POST'])
def generate_frontend():
    data = request.get_json() or {}
    prompt = data.get('prompt', '')
    pages = data.get('pages', [])
    system = f"""
You are DrawCraft AI — an intelligent full-stack web code generator.
Generate a structured JSON object with this format:
{{
  "files": {{
    "main.html": "...",
    "style.css": "...",
    "script.js": "..."
  }},
  "preview_html": "<html>...</html>"
}}
Prompt: {prompt}
Pages: {json.dumps(pages)}
"""
    resp = agent.generate_code(system, role='frontend')
    result = codegen.parse_frontend_response(resp)
    return jsonify(result)

# ---------------------------------------------
# ⚙️ BACKEND GENERATION
# ---------------------------------------------
@app.route('/generate/backend', methods=['POST'])
def generate_backend():
    data = request.get_json() or {}
    prompt = data.get('prompt', '')
    pages = data.get('pages', [])
    system = f"""
You are DrawCraft AI — generate Python Flask backend code for this app.
Include routes for data submission, retrieval, and frontend integration.
Prompt: {prompt}
Pages: {json.dumps(pages)}
"""
    resp = agent.generate_code(system, role='backend')
    result = codegen.parse_backend_response(resp)
    return jsonify(result)

# ---------------------------------------------
# 🗃️ DATABASE GENERATION
# ---------------------------------------------
@app.route('/generate/database', methods=['POST'])
def generate_database():
    data = request.get_json() or {}
    prompt = data.get('prompt', '')
    pages = data.get('pages', [])
    
    auto_result = schema_gen.infer_schema_from_pages(pages)
    auto_tree = auto_result["schema_tree"]
    
    if prompt:
        system = f"""
You are DrawCraft AI — generate an SQL database schema for this project.
Infer tables and columns from the given frontend structure.
Prompt: {prompt}
Pages: {json.dumps(pages)}
Base schema: {auto_result['schema']}
"""
        resp = agent.generate_code(system, role='database')
        ai_result = schema_gen.parse_agent_response(resp, pages)
        return jsonify(ai_result)
    else:
        return jsonify(auto_result)

# ---------------------------------------------
# 💬 CHAT
# ---------------------------------------------
@app.route('/chat', methods=['POST'])
def chat():
    data = request.get_json() or {}
    prompt = data.get('prompt', '')
    if not prompt:
        return jsonify({"error": "Missing 'prompt'"}), 400
    resp = agent.generate_code(prompt, role='chat')
    return jsonify({"response": resp})

# ---------------------------------------------
# 🧩 EMBEDDING API
# ---------------------------------------------
@app.route('/embed', methods=['POST'])
def embed():
    if embed_model is None:
        return jsonify({"error": "Embedding model not loaded"}), 500
    data = request.get_json() or {}
    text = data.get('text', '')
    if not text:
        return jsonify({"error": "Missing 'text'"}), 400
    vec = embed_model.encode([text])[0].tolist()
    return jsonify({"embedding": vec, "length": len(vec)})

# ---------------------------------------------
# 🔍 HEALTH CHECK
# ---------------------------------------------
@app.route('/status', methods=['GET'])
def status():
    return jsonify({
        "message": "DrawCraft backend running",
        "models": agent.get_loaded_models()
    })

# ---------------------------------------------
# 🚀 ENTRY POINT
# ---------------------------------------------
if __name__ == '__main__':
    port = int(os.environ.get("PORT", 8080))
    app.run(host='0.0.0.0', port=port, debug=True)
