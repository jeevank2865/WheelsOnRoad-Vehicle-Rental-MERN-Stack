require('dotenv').config();
if(!process.env.JWT_SECRET)throw Error('JWT_SECRET is required');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const connectDB = require('./src/config/db');

const {syncFleet, registerCatalog} = require('./catalog');
const databaseReady = connectDB().then(syncFleet);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:3001', 'http://localhost:3000'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

app.use(cors({
  origin: ['http://localhost:3001', 'http://localhost:3000'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'auth-token'],
  credentials: true
}));
app.post('/api/payments/webhook', express.raw({type:'application/json',limit:'256kb'}), require('./src/controllers/paymentController').webhook);
app.use(express.json());

// Inject Socket.io into request handlers
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Socket.io Real-Time Reservation Event Stream
io.on('connection', (socket) => {
  console.log(`⚡ ApexLease Socket Connected: ${socket.id}`);

  socket.on('selectDateRange', (data) => {
    socket.broadcast.emit('temporaryLock', data);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 ApexLease Socket Disconnected: ${socket.id}`);
  });
});

const path = require('path');
const multer = require('multer');

// Image Storage Engine for Uploaded Files
const storage = multer.diskStorage({
  destination: './uploads',
  filename: (req, file, cb) => {
    return cb(null, `${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({storage,limits:{fileSize:5242880},fileFilter:(req,f,cb)=>cb(null,/^\.(png|jpe?g|webp)$/i.test(path.extname(f.originalname)))});

// Serve static uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Image Upload API endpoint
const {protect,authorize}=require('./src/middlewares/authMiddleware');
app.post('/upload', protect,authorize('admin'),upload.single("vehicleImage"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: 0, message: 'No file uploaded' });
  }
  res.json({
    success: 1,
    image_url: `http://localhost:5000/uploads/${req.file.filename}`
  });
});

// API Routes
require('./operations').registerOperations(app);
registerCatalog(app);

app.use('/api/vehicles', require('./src/routes/vehicleRoutes'));

app.use('/api/payment-settings', require('./src/routes/paymentSettingsRoutes'));
app.use('/api/payments',require('./src/routes/paymentRoutes'));

app.get('/', (req, res) => {
  res.send('ApexLease Superbike & Car Rental API Backend Server Active');
});

const PORT = process.env.PORT || 5000;
databaseReady.then(() => {
  server.listen({port: PORT}, () => console.log('WheelsOnRoad listening on', PORT));
}).catch(error => {
  console.error('Fleet initialization failed', error.name, error.code);
  process.exit(1);
});
// Only serve requests after database initialization.
