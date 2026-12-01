import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`API da Revista ICET em http://localhost:${config.port}`);
});
