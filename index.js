'use strict';
const http = require('node:http');
const auth = require('http-auth');
const router = require('./lib/router');
const Cookies = require('cookies');

const basic = auth.basic({
  realm: 'Enter username and password.',
  file: './users.htpasswd'
});

const server = http.createServer(basic.check((req, res) => {
  const cookies = new Cookies(req, res);
  req.isDarkMode = cookies.get('darkMode') === 'enabled';  
  router.route(req, res);
}))
  .on('error', e => {
    console.error('Server Error', e);
  })
  .on('clientError', e => {
    console.error('Client Error', e);
  });

const port = process.env.PORT || 8000;
server.listen(port, () => {
  console.info(`${port}番ポートで起動しています`);
});