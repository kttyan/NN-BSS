'use strict';
const fs = require('node:fs');
const postsHandler = require('./posts-handler');
const threadsHandler = require('./threads-handler');
const util = require('./handler-util');

function route(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // URLとメソッドを組み合わせて振り分ける
  // switch文のために「メソッド:URL」という文字列を作る
  const key = req.method + ':' + req.url;

  switch (key) {
    case 'GET:/':
    case 'GET:/index.html': // index.htmlへのアクセスもトップとして扱う
      threadsHandler.handleIndex(req, res);
      break;
    case 'POST:/threads':
      threadsHandler.handleCreateThread(req, res);
      break;
    case 'GET:/bord-all':
      threadsHandler.handleBordAll(req, res);
      break;
    case 'POST:/threads/delete':
      threadsHandler.handleDeleteThread(req, res);
      break;
    case 'POST:/posts':
      postsHandler.handleCreatePost(req, res);
      break;
    case 'POST:/posts/delete':
      postsHandler.handleDeletePost(req, res);
      break;
    case 'GET:/nn-bss.js':
      const js = fs.readFileSync('./public/nn-bss.js', 'utf-8');
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(js);
      break;
    case 'GET:/logout':
      util.handleLogout(req, res);
      break;
    default:
      // ID付きURLなど、動的なパスの処理
      if (req.method === 'GET' && req.url.startsWith('/threads/')) {
        postsHandler.handleThread(req, res);
      } else {
        util.handleNotFound(req, res);
      }
      break;
  }
}

module.exports = {
  route,
};