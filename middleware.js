const session = require('express-session');
const { db } = require('./database');

// Oturumları SQLite veritabanında saklayan sade Store sınıfı
class SQLiteSessionStore extends session.Store {
  get(sid, callback) {
    try {
      const now = Date.now();
      const row = db.prepare('SELECT sess, expires FROM sessions WHERE sid = ?').get(sid);
      if (!row) return callback(null, null);
      if (row.expires < now) {
        db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
        return callback(null, null);
      }
      return callback(null, JSON.parse(row.sess));
    } catch (err) {
      return callback(err);
    }
  }

  set(sid, sess, callback) {
    try {
      const maxAge = sess.cookie && sess.cookie.maxAge ? sess.cookie.maxAge : 7 * 24 * 60 * 60 * 1000;
      const expires = Date.now() + maxAge;
      db.prepare(`
        INSERT INTO sessions (sid, sess, expires)
        VALUES (?, ?, ?)
        ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires
      `).run(sid, JSON.stringify(sess), expires);
      if (callback) callback(null);
    } catch (err) {
      if (callback) callback(err);
    }
  }

  destroy(sid, callback) {
    try {
      db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
      if (callback) callback(null);
    } catch (err) {
      if (callback) callback(err);
    }
  }
}

// Giriş yapmış kullanıcı kontrolü
function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'auth_required' });
  }
  const user = db.prepare('SELECT id, username, email, full_name, phone, role FROM users WHERE id = ?').get(req.session.userId);
  if (!user) {
    return res.status(401).json({ error: 'auth_required' });
  }
  req.user = user;
  next();
}

// Yönetici yetki kontrolü
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'admin_auth_required' });
  }
  const user = db.prepare('SELECT id, username, email, full_name, role FROM users WHERE id = ?').get(req.session.userId);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'admin_forbidden' });
  }
  req.user = user;
  next();
}

module.exports = { SQLiteSessionStore, requireAuth, requireAdmin };
