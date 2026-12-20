const clients = new Map();

export const addClient = (userId, res) => {
  const key = String(userId);
  if (!clients.has(key)) clients.set(key, new Set());
  clients.get(key).add(res);
};

export const removeClient = (userId, res) => {
  const key = String(userId);
  const set = clients.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) clients.delete(key);
};

export const pushToUser = (userId, event, data) => {
  const set = clients.get(String(userId));
  if (!set || set.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) {
    try {
      res.write(payload);
    } catch (error) {
      // ignore broken streams; cleanup happens on close
    }
  }
};

export default { addClient, removeClient, pushToUser };
