from flask import Flask, request, jsonify
from sentence_transformers import SentenceTransformer
import requests
import json

app = Flask(__name__)

# --- Load the embedding model once ---
embed_model = SentenceTransformer("mixedbread-ai/mxbai-embed-large-v1")

# --- Endpoint 1: Generate embeddings ---
@app.route("/embed", methods=["POST"])
def embed():
    data = request.get_json()
    text = data.get("text", "")
    vector = embed_model.encode(text).tolist()
    return jsonify({"embedding": vector, "length": len(vector)})

# --- Endpoint 2: Generate chat completions via Ollama ---
@app.route("/chat", methods=["POST"])
def chat():
    data = request.get_json()
    prompt = data.get("prompt", "")
    payload = {
        "model": "llama3.2",
        "prompt": prompt
    }
    res = requests.post("http://localhost:11434/api/generate",
                        headers={"Content-Type": "application/json"},
                        data=json.dumps(payload),
                        stream=True)
    text_output = ""
    for line in res.iter_lines():
        if line:
            chunk = json.loads(line)
            if "response" in chunk:
                text_output += chunk["response"]
    return jsonify({"response": text_output.strip()})

if __name__ == "__main__":
    app.run(port=5001)
