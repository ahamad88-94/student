// server.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const app = express();
app.use(express.json());

const USERS_FILE = path.join(__dirname, 'users.json');

// Read users.json (create file with [] if missing)
async function readUsers() {
  try {
    const data = await fs.readFile(USERS_FILE, 'utf8');
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) throw new Error('users.json must contain an array');
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      await fs.writeFile(USERS_FILE, '[]', 'utf8');
      return [];
    }
    // Propagate JSON parse errors or others
    throw err;
  }
}

// Write users.json
async function writeUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

// Validation helpers
function validateName(name) {
  return typeof name === 'string' && name.trim().length > 0;
}
function validateAge(age) {
  if (typeof age === 'number') return Number.isInteger(age) && age >= 0;
  if (typeof age === 'string' && /^\d+$/.test(age)) return true;
  return false;
}

// GET /users
app.get('/users', async (req, res) => {
  try {
    const users = await readUsers();
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read users' });
  }
});

// GET /users/search?name=keyword (bonus)
app.get('/users/search', async (req, res) => {
  const keyword = (req.query.name || '').trim();
  if (!keyword) return res.status(400).json({ error: 'Query param "name" is required' });
  try {
    const users = await readUsers();
    const lower = keyword.toLowerCase();
    const matched = users.filter(u => typeof u.name === 'string' && u.name.toLowerCase().includes(lower));
    res.json(matched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

// POST /users
app.post('/users', async (req, res) => {
  const { name, age } = req.body;
  if (!validateName(name)) return res.status(400).json({ error: 'Invalid or missing "name"' });
  if (!validateAge(age)) return res.status(400).json({ error: 'Invalid or missing "age"' });

  try {
    const users = await readUsers();
    const maxId = users.reduce((m, u) => Math.max(m, u.id || 0), 0);
    const newId = maxId + 1;
    const newUser = { id: newId, name: name.trim(), age: Number(age) };
    users.push(newUser);
    await writeUsers(users);
    res.status(201).json(newUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// PUT /users/:id
app.put('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid user id' });

  const { name, age } = req.body;
  if (name === undefined && age === undefined) {
    return res.status(400).json({ error: 'Provide "name" and/or "age" to update' });
  }
  if (name !== undefined && !validateName(name)) return res.status(400).json({ error: 'Invalid "name"' });
  if (age !== undefined && !validateAge(age)) return res.status(400).json({ error: 'Invalid "age"' });

  try {
    const users = await readUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });

    if (name !== undefined) users[idx].name = name.trim();
    if (age !== undefined) users[idx].age = Number(age);

    await writeUsers(users);
    res.json(users[idx]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// DELETE /users/:id
app.delete('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid user id' });

  try {
    const users = await readUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });

    users.splice(idx, 1);
    await writeUsers(users);
    res.json({ message: `User with id ${id} deleted successfully` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
