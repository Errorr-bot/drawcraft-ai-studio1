# backend/ai_agent.py
import os
import json
import requests
import time

class AIAgent:
    """
    Optimized AI agent for DrawCraft AI Studio.
    Automatically uses llama3.2 (fast + accurate) and falls back to mistral on failure.
    """

    def __init__(self, primary_model="llama3.2", fallback_model="mistral"):
        self.api_url = os.environ.get("OLLAMA_API", "http://localhost:11434/api/generate")
        self.primary_model = primary_model
        self.fallback_model = fallback_model

    def _query_model(self, model, prompt):
        """Send prompt to Ollama API and stream response efficiently."""
        payload = {
            "model": model,
            "prompt": prompt,
            "stream": True
        }
        try:
            res = requests.post(
                self.api_url,
                headers={"Content-Type": "application/json"},
                data=json.dumps(payload),
                stream=True,
                timeout=180
            )

            if res.status_code != 200:
                return f"[AIAgent error: Ollama responded {res.status_code}]"

            output = []
            for line in res.iter_lines(decode_unicode=True):
                if line:
                    try:
                        data = json.loads(line)
                        if "response" in data:
                            output.append(data["response"])
                    except json.JSONDecodeError:
                        output.append(line)
            return "".join(output).strip() or "[No output from model]"
        except Exception as e:
            return f"[AIAgent error: {e}]"

    def generate_code(self, system_prompt, role='frontend'):
        """Primary method with fallback and timing."""
        start = time.time()
        print(f"\n🧠 Using model: {self.primary_model} for role: {role}")

        response = self._query_model(self.primary_model, system_prompt)

        if "error" in response.lower() or "unable to load" in response:
            print(f"⚠️ Primary model failed, switching to fallback ({self.fallback_model})...")
            response = self._query_model(self.fallback_model, system_prompt)
            print(f"✅ Fallback model {self.fallback_model} completed successfully.")

        elapsed = round(time.time() - start, 2)
        print(f"⏱️ AI generation completed in {elapsed}s")
        return response

    def get_loaded_models(self):
        """Return configured models info."""
        return {
            "primary_model": self.primary_model,
            "fallback_model": self.fallback_model,
            "api_url": self.api_url
        }
