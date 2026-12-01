import 'dotenv/config';
import { initFirebase } from './config/firebase.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;

initFirebase();
const app = createApp();

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
