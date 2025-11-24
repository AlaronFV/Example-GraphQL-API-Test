const express = require('express');
const { graphqlHTTP } = require('express-graphql');
const { buildSchema } = require('graphql');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 5000;
const DB_NAME = 'tasks.db';

// Database connection
const db = new sqlite3.Database(DB_NAME, (err) => {
    if (err) {
        console.error('Error opening database ' + DB_NAME, err.message);
    } else {
        console.log('Connected to the SQLite database.');
        db.run(`CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            completed BOOLEAN NOT NULL CHECK (completed IN (0, 1)) DEFAULT 0
        )`);
    }
});

// Load schema
const schemaContent = fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8');
const schema = buildSchema(schemaContent);

// Resolvers
const root = {
    tasks: () => {
        return new Promise((resolve, reject) => {
            db.all('SELECT * FROM tasks', [], (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    const tasks = rows.map(row => ({
                        ...row,
                        completed: !!row.completed
                    }));
                    resolve(tasks);
                }
            });
        });
    },
    task: ({ id }) => {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    if (row) {
                        resolve({
                            ...row,
                            completed: !!row.completed
                        });
                    } else {
                        resolve(null);
                    }
                }
            });
        });
    },
    createTask: ({ title }) => {
        return new Promise((resolve, reject) => {
            const sql = 'INSERT INTO tasks (title, completed) VALUES (?, ?)';
            const params = [title, 0];
            db.run(sql, params, function (err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({
                        id: this.lastID,
                        title: title,
                        completed: false
                    });
                }
            });
        });
    },
    updateTask: ({ id, completed }) => {
        return new Promise((resolve, reject) => {
            const sql = 'UPDATE tasks SET completed = ? WHERE id = ?';
            const params = [completed ? 1 : 0, id];
            db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    // Fetch updated task
                    db.get('SELECT * FROM tasks WHERE id = ?', [id], (err, row) => {
                        if (err) {
                            reject(err);
                        } else {
                            if (row) {
                                resolve({
                                    ...row,
                                    completed: !!row.completed
                                });
                            } else {
                                resolve(null);
                            }
                        }
                    });
                }
            });
        });
    },
    deleteTask: ({ id }) => {
        return new Promise((resolve, reject) => {
            const sql = 'DELETE FROM tasks WHERE id = ?';
            db.run(sql, id, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve(true);
                }
            });
        });
    }
};

// Middleware
app.use(cors());
app.use('/static', express.static(path.join(__dirname, 'static')));

// GraphQL endpoint
app.use('/graphql', graphqlHTTP({
    schema: schema,
    rootValue: root,
    graphiql: true,
}));

// Serve index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server running on http://127.0.0.1:${PORT}`);
    console.log(`GraphQL Playground available at http://127.0.0.1:${PORT}/graphql`);
});

server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.log(`Error: Port ${PORT} is already in use. Another server might be running.`);
        process.exit(1);
    } else {
        console.error(e);
    }
});
