from flask import Flask, request, jsonify, send_from_directory
from ariadne import load_schema_from_path, make_executable_schema, graphql_sync, snake_case_fallback_resolvers, ObjectType
from ariadne.explorer import ExplorerGraphiQL
import sqlite3
import os

app = Flask(__name__)
DB_NAME = "tasks.db"

# Database setup
def init_db():
    if not os.path.exists(DB_NAME):
        conn = sqlite3.connect(DB_NAME)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                completed BOOLEAN NOT NULL CHECK (completed IN (0, 1)) DEFAULT 0
            )
        ''')
        conn.commit()
        conn.close()

init_db()

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

# GraphQL Resolvers
query = ObjectType("Query")
mutation = ObjectType("Mutation")

@query.field("tasks")
def resolve_tasks(*_):
    conn = get_db_connection()
    tasks = conn.execute('SELECT * FROM tasks').fetchall()
    conn.close()
    return [dict(ix) for ix in tasks]

@query.field("task")
def resolve_task(*_, id):
    conn = get_db_connection()
    task = conn.execute('SELECT * FROM tasks WHERE id = ?', (id,)).fetchone()
    conn.close()
    return dict(task) if task else None

@mutation.field("createTask")
def resolve_create_task(*_, title):
    conn = get_db_connection()
    cursor = conn.execute('INSERT INTO tasks (title, completed) VALUES (?, ?)', (title, False))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"id": new_id, "title": title, "completed": False}

@mutation.field("updateTask")
def resolve_update_task(*_, id, completed):
    conn = get_db_connection()
    conn.execute('UPDATE tasks SET completed = ? WHERE id = ?', (completed, id))
    conn.commit()
    
    # Fetch updated task to return
    task = conn.execute('SELECT * FROM tasks WHERE id = ?', (id,)).fetchone()
    conn.close()
    return dict(task) if task else None

@mutation.field("deleteTask")
def resolve_delete_task(*_, id):
    conn = get_db_connection()
    conn.execute('DELETE FROM tasks WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return True

# Schema setup
type_defs = load_schema_from_path("schema.graphql")
schema = make_executable_schema(type_defs, query, mutation, snake_case_fallback_resolvers)

explorer_html = ExplorerGraphiQL().html(None)

# Routes
@app.route('/')
def index():
    return send_from_directory('public', 'index.html')

@app.route('/<path:path>')
def send_public(path):
    return send_from_directory('public', path)

@app.route("/graphql", methods=["GET"])
def graphql_playground():
    return explorer_html, 200

@app.route("/graphql", methods=["POST"])
def graphql_server():
    data = request.get_json()
    success, result = graphql_sync(
        schema,
        data,
        context_value=request,
        debug=app.debug
    )
    status_code = 200 if success else 400
    return jsonify(result), status_code

if __name__ == '__main__':
    try:
        app.run(debug=True, host='127.0.0.1', port=5000)
    except OSError as e:
        if e.errno == 10048: # Address already in use (Windows)
             print("Error: Port 5000 is already in use. Another server might be running.")
        else:
            raise
