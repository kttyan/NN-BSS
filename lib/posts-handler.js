'use strict';
const pug = require('pug');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const Cookies = require('cookies');
const util = require('./handler-util');

// 個別の板（スレッド）ページを表示
async function handleThread(req, res) {
  // URLからIDを取得
  const threadId = parseInt(req.url.split('/threads/')[1]);

  // その板の情報と、紐づくレスを全て取得
  const currentThread = await prisma.thread.findUnique({ where: { id: threadId } });
  
  if (!currentThread) {
    return util.handleNotFound(req, res); 
  }

  const posts = await prisma.post.findMany({
    where: { threadId: threadId },
    orderBy: { createdAt: 'asc' } // 古い順（レスの1から順に）
  });

  const formattedPosts = posts.map(p => ({
  ...p,
  createdAt: util.formatDateTime(p.createdAt)
  }));

  const cookies = new Cookies(req, res);
  const csrfToken = util.generateToken();
  cookies.set('csrfToken', csrfToken, { maxAge: 1000 * 60 * 15 });

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pug.renderFile('./views/thread.pug', { 
    currentThread, 
    posts:formattedPosts,
    currentUser: req.user,
    isDarkMode: req.isDarkMode,
    csrfToken: csrfToken
  }));
}

// レスを書き込む処理
function handleCreatePost(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);

    const providedToken = params.get('csrfToken');
    const cookies = new Cookies(req, res);
    const cookieToken = cookies.get('csrfToken');
    if (!util.checkToken(req, res, providedToken, cookieToken)) return;

    const message = params.get('message');
    const threadId = parseInt(params.get('threadId'));

    // データベースにレスを保存
    await prisma.post.create({
      data: {
        message: message,
        postedBy: req.user,
        threadId: threadId
      }
    });

    // 書き込みがあったら、板の「更新日時(updatedAt)」も最新にする
    await prisma.thread.update({
      where: { id: threadId },
      data: { updatedAt: new Date() }
    });

    // 書き込んだ板のページへリダイレクト
    res.writeHead(303, { 'Location': `/threads/${threadId}` });
    res.end();
  });
}

// レスを削除する処理
function handleDeletePost(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);

    const providedToken = params.get('csrfToken');
    const cookies = new Cookies(req, res);
    const cookieToken = cookies.get('csrfToken');
    if (!util.checkToken(req, res, providedToken, cookieToken)) return;

    const postId = parseInt(params.get('postId'));
    const threadId = parseInt(params.get('threadId')); 

    const post = await prisma.post.findUnique({ where: { id: postId } });
    // 作成者本人か、adminの場合のみ削除可能
    if (req.user === post.postedBy || req.user === 'admin') {
      await prisma.post.delete({ where: { id: postId } });
    }
    // 削除後、元の板ページへリダイレクト
    res.writeHead(303, { 'Location': `/threads/${threadId}` });
    res.end();
  });
}

module.exports = {
  handleThread,
  handleCreatePost,
  handleDeletePost
};