# backend/database/schema_generator.py
import json
import re
from collections import OrderedDict, defaultdict

class SchemaGenerator:
    """
    Robust schema inference from frontend 'pages' metadata.
    Each page contains elements: [{ id, type, props: { text, ... } }, ...]
    This generator:
      - extracts fields from 'form' label text (e.g. "Name, Email")
      - finds standalone input/textarea/select elements
      - infers types (INTEGER, REAL, DATE, TEXT, BOOLEAN)
      - adds id PK and created_at by default
      - detects foreign keys (fields ending with _id)
      - returns SQL + schema_tree
    """

    FIELD_PATTERNS = {
        'name': r'\bname\b',
        'email': r'\bemail\b',
        'password': r'\bpassword\b',
        'phone': r'\b(phone|mobile|tel)\b',
        'message': r'\b(message|comment|description)\b',
        'title': r'\btitle\b',
        'address': r'\baddress\b',
        'date': r'\b(date|dob)\b',
        'age': r'\b(age)\b',
        'quantity': r'\b(quantity|qty|amount)\b',
        'price': r'\b(price|cost)\b',
        'is_active': r'\b(active|enabled|visible)\b',
        'rating': r'\b(rating|stars)\b'
    }

    def infer_schema_from_pages(self, pages):
        """
        pages: list of page dicts with 'title', 'elements' etc.
        Return: { "schema": sql_string, "schema_tree": {...} }
        """
        # entity_name -> OrderedDict(field -> sql_type)
        entities = OrderedDict()

        for page in pages or []:
            page_title = (page.get('title') or 'page').strip().lower()
            page_key = re.sub(r'[^a-z0-9_]', '_', page_title.replace(' ', '_')) or 'page'

            elements = page.get('elements', []) or []

            # collect forms and inputs
            forms = [e for e in elements if e.get('type') == 'form']
            inputs = [e for e in elements if e.get('type') in ('input', 'textarea', 'select')]

            # If there are explicit form elements, create one table per form
            if forms:
                for idx, form in enumerate(forms, start=1):
                    # try to name entity from form text: "Contact Form", "Register"
                    form_text = (form.get('props', {}) or {}).get('text', '') or ''
                    entity_name = self._entity_name_from_form_text(form_text, page_key, idx)
                    # for fields: prefer inputs that belong to same form (we don't have hierarchy here),
                    # so heuristically use nearby inputs or all inputs on page (fallback)
                    # For simplicity: use inputs on page; if form has explicit 'fields' prop, use that.
                    if 'fields' in (form.get('props') or {}):
                        raw = form['props']['fields']
                        fields = self._parse_field_list(raw)
                    else:
                        # use the page inputs (imperfect but best-effort)
                        fields = self._collect_fields_from_elements([form] + inputs)
                    entities.setdefault(entity_name, OrderedDict())
                    self._merge_fields(entities[entity_name], fields)
            elif inputs:
                # No explicit forms: treat the page as an entity if it has inputs
                entity_name = page_key
                fields = self._collect_fields_from_elements(inputs)
                entities.setdefault(entity_name, OrderedDict())
                self._merge_fields(entities[entity_name], fields)

        # Ensure there is at least one default users table if nothing inferred
        if not entities:
            entities['users'] = OrderedDict([
                ('id', 'INTEGER PRIMARY KEY AUTOINCREMENT'),
                ('name', 'TEXT'),
                ('email', 'TEXT UNIQUE'),
                ('created_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP')
            ])

        # Build SQL and schema tree
        sql = self._generate_sql(entities)
        tree = self._generate_tree(entities)

        return {'schema': sql, 'schema_tree': tree}

    # ----------------------
    # Field extraction utils
    # ----------------------
    def _collect_fields_from_elements(self, elements):
        """
        elements: list of element dicts. Return OrderedDict(field -> sql_type).
        Recognizes:
          - element.props.text (e.g. "Name", "Email")
          - element.props.placeholder
          - element.props.name
          - element.type
          - for form text like 'Name, Email' we parse comma/colon separated lists
        """
        fields = OrderedDict()
        for el in elements:
            props = el.get('props') or {}
            etype = el.get('type', '').lower()

            # If form provided a textual descriptor in props.text that looks like a list
            text = (props.get('text') or '').strip()
            if text and (',' in text or ':' in text):
                parsed = self._parse_field_list(text)
                self._merge_fields(fields, parsed)
                continue

            # Check explicit props that hint at field names
            candidates = []
            if 'name' in props and props['name']:
                candidates.append(props['name'])
            if 'placeholder' in props and props['placeholder']:
                candidates.append(props['placeholder'])
            if props.get('label'):
                candidates.append(props.get('label'))
            if text and text.lower() not in ('form',):
                candidates.append(text)

            # fallback to type name
            if not candidates:
                candidates.append(etype or 'field')

            # From candidates pick best field name
            for cand in candidates:
                fname = self._sanitize_field_name(cand)
                if fname in ('input', 'textarea', 'select', ''):
                    # try to produce a more unique name using element id
                    fname = self._sanitize_field_name(el.get('id') or cand or 'field')
                ftype = self._infer_sql_type(cand)
                # If already present, possibly upgrade type (e.g., integer -> real)
                if fname in fields:
                    fields[fname] = self._merge_types(fields[fname], ftype)
                else:
                    fields[fname] = ftype
                break  # only take first candidate per element

        # Ensure id and created_at
        fields.setdefault('id', 'INTEGER PRIMARY KEY AUTOINCREMENT')
        fields.setdefault('created_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP')
        return fields

    def _parse_field_list(self, text):
        """
        Parse "Name, Email, Message" or "Name: John, Email: x" into OrderedDict fields.
        """
        text = re.sub(r'\s*\b(form|fields?)\b\s*[:\-]?', '', text, flags=re.IGNORECASE).strip()
        parts = re.split(r'[,\n;]+', text)
        fields = OrderedDict()
        for p in parts:
            p = p.strip()
            if not p:
                continue
            # If looks like "Name: John" take left side
            if ':' in p:
                left = p.split(':', 1)[0].strip()
            else:
                left = p
            fname = self._sanitize_field_name(left)
            ftype = self._infer_sql_type(left)
            if fname in fields:
                fields[fname] = self._merge_types(fields[fname], ftype)
            else:
                fields[fname] = ftype
        # default id & timestamps
        fields.setdefault('id', 'INTEGER PRIMARY KEY AUTOINCREMENT')
        fields.setdefault('created_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP')
        return fields

    def _entity_name_from_form_text(self, text, page_key, idx):
        """
        Try to make a friendly table name from a form text like 'Contact form' -> contacts
        """
        name = (text or '').strip().lower()
        if not name:
            return page_key
        # common nouns
        for noun in ['contact', 'register', 'signup', 'login', 'order', 'product', 'feedback', 'comment', 'profile', 'user']:
            if noun in name:
                return noun + 's'
        # fallback: slugify and append idx
        slug = re.sub(r'[^a-z0-9_]', '_', name.replace(' ', '_'))
        slug = slug or f"{page_key}_form_{idx}"
        return slug

    # ----------------------
    # Type inference / helpers
    # ----------------------
    def _infer_sql_type(self, text):
        if not text:
            return 'TEXT'
        t = text.lower()
        # booleans
        if re.search(r'\b(active|enabled|yes/no|true|false)\b', t):
            return 'BOOLEAN'
        # dates
        if re.search(r'\b(date|dob|day|year|month|time)\b', t):
            return 'DATE'
        # integers
        if re.search(r'\b(age|count|quantity|qty|number|no\.)\b', t):
            return 'INTEGER'
        # real numbers / currencies
        if re.search(r'\b(price|cost|amount|total|salary|rate)\b', t):
            return 'REAL'
        # email
        if re.search(r'\b(email|e-mail)\b', t):
            return 'TEXT UNIQUE'
        # phone
        if re.search(r'\b(phone|mobile|tel)\b', t):
            return 'TEXT'
        # password-like
        if re.search(r'\b(password|pass|pin)\b', t):
            return 'TEXT'
        # rating
        if re.search(r'\b(rating|stars)\b', t):
            return 'REAL'
        # fallback
        return 'TEXT'

    def _sanitize_field_name(self, name):
        name = (name or '').strip().lower()
        # remove common words like "enter", "your"
        name = re.sub(r'\b(enter|your|type|please|the)\b', '', name)
        name = re.sub(r'[^a-z0-9_]+', '_', name).strip('_')
        return name or 'field'

    def _merge_fields(self, dest, src):
        """
        Merge OrderedDict src into dest, preserving existing dest definitions.
        If a field exists in dest, try to reconcile types.
        """
        for k, v in src.items():
            if k in dest:
                dest[k] = self._merge_types(dest[k], v)
            else:
                dest[k] = v

    def _merge_types(self, old, new):
        """
        Merge two SQL type strings conservatively.
        e.g. INTEGER + REAL -> REAL ; TEXT + INTEGER -> TEXT
        """
        old_up = (old or '').upper()
        new_up = (new or '').upper()
        priority = ['TEXT', 'REAL', 'INTEGER', 'DATE', 'BOOLEAN']
        if 'TEXT UNIQUE' in old_up or 'TEXT UNIQUE' in new_up:
            return 'TEXT UNIQUE'
        if 'TEXT' in old_up or 'TEXT' in new_up:
            return 'TEXT UNIQUE' if 'UNIQUE' in (old_up + new_up) else 'TEXT'
        # prefer REAL if any is REAL
        if 'REAL' in old_up or 'REAL' in new_up:
            return 'REAL'
        if 'INTEGER' in old_up or 'INTEGER' in new_up:
            return 'INTEGER'
        if 'DATE' in old_up or 'DATE' in new_up:
            return 'DATE'
        if 'BOOLEAN' in old_up or 'BOOLEAN' in new_up:
            return 'BOOLEAN'
        return 'TEXT'

    # ----------------------
    # SQL & tree generation
    # ----------------------
    def _generate_sql(self, entities):
        """
        Create CREATE TABLE statements, add simple FK INDEX hints for *_id fields.
        """
        statements = []
        for entity, fields in entities.items():
            cols = []
            fk_indices = []
            for fname, ftype in fields.items():
                # keep explicit text types as-is
                cols.append(f"  {fname} {ftype}")
                # detect foreign key by naming convention
                if fname.endswith('_id') and fname != 'id':
                    # e.g. user_id -> add index/hint
                    fk_indices.append((fname, fname[:-3] + 's'))  # naive target table
            # combine
            stmt = f"CREATE TABLE IF NOT EXISTS {entity} (\n" + ",\n".join(cols) + "\n);"
            statements.append(stmt)
            # create indexes for fk fields
            for fk_field, target in fk_indices:
                idx_stmt = f"CREATE INDEX IF NOT EXISTS idx_{entity}_{fk_field} ON {entity}({fk_field});"
                statements.append(idx_stmt)
        return "\n\n".join(statements)

    def _generate_tree(self, entities):
        tables = []
        for entity, fields in entities.items():
            cols = []
            for fname, ftype in fields.items():
                is_pk = 'PRIMARY KEY' in ftype.upper() or fname == 'id'
                cols.append({'name': fname, 'type': ftype, 'isPrimaryKey': is_pk})
            tables.append({'name': entity, 'columns': cols})
        return {'tables': tables}

    # ----------------------
    # Agent merging entrypoint
    # ----------------------
    def parse_agent_response(self, response_str, pages):
        """
        Accept either:
          - AI returned JSON with 'schema' or 'files':{'schema.sql':...}
          - Otherwise auto-infer from pages and return full dict
        Final return always: { 'schema': sql_text, 'schema_tree': tree }
        """
        ai_schema = None
        try:
            obj = json.loads(response_str)
            if isinstance(obj, dict):
                if 'schema' in obj:
                    ai_schema = obj['schema']
                elif 'files' in obj and isinstance(obj['files'], dict) and 'schema.sql' in obj['files']:
                    ai_schema = obj['files']['schema.sql']
        except Exception:
            ai_schema = None

        auto = self.infer_schema_from_pages(pages)
        if ai_schema:
            # Prefer AI schema but append auto-inferred as comments (safe)
            combined = ai_schema + "\n\n-- Auto-inferred schema (from frontend):\n" + auto['schema']
            return {'schema': combined, 'schema_tree': auto['schema_tree']}
        else:
            return auto
