const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/transporteure', require('./routes/transporteure'));
app.use('/api/zuege', require('./routes/zuege'));
app.use('/api/vertraege', require('./routes/vertraege'));
app.use('/api/services', require('./routes/services'));
app.use('/api/routen', require('./routes/routen'));
app.use('/api/shuttles', require('./routes/shuttles'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/live-zuege', require('./routes/liveZuege'));

app.get('/api/health', (req, res) => res.json({ status: 'OK', message: 'TMS Backend läuft' }));

app.listen(PORT, () => {
  console.log(`\n🚀 TMS Backend läuft auf http://localhost:${PORT}`);
  console.log(`📦 Datenbank initialisiert`);
  console.log(`👤 Standard-Login: admin / admin123\n`);
});
