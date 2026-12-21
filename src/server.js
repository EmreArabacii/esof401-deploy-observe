const { createApp, log } = require('./app');

const port = process.env.PORT || 3000;
createApp().listen(port, () => log('info', 'server started', { port }));
