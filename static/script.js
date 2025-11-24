document.addEventListener('DOMContentLoaded', () => {
    const taskInput = document.getElementById('taskInput');
    const addTaskBtn = document.getElementById('addTaskBtn');
    const taskList = document.getElementById('taskList');

    // Fetch and display tasks on load
    fetchTasks();

    addTaskBtn.addEventListener('click', () => {
        const title = taskInput.value.trim();
        if (title) {
            createTask(title);
            taskInput.value = '';
        }
    });

    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const title = taskInput.value.trim();
            if (title) {
                createTask(title);
                taskInput.value = '';
            }
        }
    });

    async function graphqlRequest(query, variables = {}) {
        try {
            const response = await fetch('/graphql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    query,
                    variables
                })
            });
            const result = await response.json();
            if (result.errors) {
                console.error('GraphQL Errors:', result.errors);
                throw new Error('GraphQL Error');
            }
            return result.data;
        } catch (error) {
            console.error('Network or Server Error:', error);
            throw error;
        }
    }

    async function fetchTasks() {
        const query = `
            query {
                tasks {
                    id
                    title
                    completed
                }
            }
        `;
        try {
            const data = await graphqlRequest(query);
            taskList.innerHTML = '';
            data.tasks.forEach(task => renderTask(task));
        } catch (error) {
            // Error already logged in graphqlRequest
        }
    }

    async function createTask(title) {
        const mutation = `
            mutation CreateTask($title: String!) {
                createTask(title: $title) {
                    id
                    title
                    completed
                }
            }
        `;
        try {
            const data = await graphqlRequest(mutation, { title });
            renderTask(data.createTask);
        } catch (error) {
            // Error already logged
        }
    }

    async function updateTask(id, completed) {
        const mutation = `
            mutation UpdateTask($id: ID!, $completed: Boolean!) {
                updateTask(id: $id, completed: $completed) {
                    id
                    completed
                }
            }
        `;
        try {
            await graphqlRequest(mutation, { id, completed });
        } catch (error) {
            // Error already logged
        }
    }

    async function deleteTask(id, element) {
        const mutation = `
            mutation DeleteTask($id: ID!) {
                deleteTask(id: $id)
            }
        `;
        try {
            const data = await graphqlRequest(mutation, { id });
            if (data.deleteTask) {
                element.remove();
            }
        } catch (error) {
            // Error already logged
        }
    }

    function renderTask(task) {
        const li = document.createElement('li');
        if (task.completed) {
            li.classList.add('completed');
        }

        const span = document.createElement('span');
        span.textContent = task.title;

        const actionsDiv = document.createElement('div');
        actionsDiv.classList.add('task-actions');

        const checkBtn = document.createElement('button');
        checkBtn.classList.add('check-btn');
        checkBtn.innerHTML = '&#10003;'; // Checkmark symbol
        checkBtn.onclick = () => {
            const isCompleted = !li.classList.contains('completed');
            li.classList.toggle('completed');
            updateTask(task.id, isCompleted);
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.classList.add('delete-btn');
        deleteBtn.innerHTML = '&#10005;'; // Cross symbol
        deleteBtn.onclick = () => {
            deleteTask(task.id, li);
        };

        actionsDiv.appendChild(checkBtn);
        actionsDiv.appendChild(deleteBtn);

        li.appendChild(span);
        li.appendChild(actionsDiv);

        taskList.appendChild(li);
    }
});
