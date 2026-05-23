'use strict';
const pug = require('pug');
const { PrismaClient } = require('@prisma/client');
const Cookies = require('cookies');
const prisma = new PrismaClient();
const util = require('./handler-util');

// トップページ（最新の板を10件表示）
async function handleIndex(req, res) {
  const threads = await prisma.thread.findMany({
    orderBy: { updatedAt: 'desc' }, // 更新日時の新しい順
    take: 10 // 最大10件
  });
  const formattedThreads = threads.map(t => ({
    ...t,
    updatedAt: util.formatDateTime(t.updatedAt)
  }));
  //  セキュリティ用のトークンを発行してCookieとPugに渡す
  const cookies = new Cookies(req, res);
  const csrfToken = util.generateToken();
  cookies.set('csrfToken', csrfToken, { maxAge: 1000 * 60 * 15 }); 

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pug.renderFile('./views/index.pug', { 
    threads: formattedThreads, 
    currentUser: req.user,
    isDarkMode: req.isDarkMode,
    csrfToken: csrfToken // 
  }));
}


// すべての板一覧ページ（検索機能付き）
async function handleBordAll(req, res) {
  // URLから検索タグを取得
  const url = new URL(req.url, `http://${req.headers.host}`);
  const searchTag = url.searchParams.get('searchTag');

  let threads;
  if (searchTag) {
    // タグで絞り込み検索
    threads = await prisma.thread.findMany({
      where: { tag: { contains: searchTag } },
      orderBy: { updatedAt: 'desc' }
    });
  } else {
    // 全件取得
    threads = await prisma.thread.findMany({
      orderBy: { updatedAt: 'desc' }
    });
  }
  const formattedThreads = threads.map(t => ({
    ...t,
    updatedAt: util.formatDateTime(t.updatedAt) 
  }));

  const cookies = new Cookies(req, res);
  const csrfToken = util.generateToken();
  cookies.set('csrfToken', csrfToken, { maxAge: 1000 * 60 * 15 });

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pug.renderFile('./views/bord-all.pug', { 
    threads: formattedThreads, 
    currentUser: req.user ,
    isDarkMode: req.isDarkMode,
    csrfToken: csrfToken
  }));
}

// 新しい板を作成する処理
function handleCreateThread(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);
    const title = params.get('title');
    let tag = params.get('tag');
    if (!tag || tag.trim() === '') {
      tag = 'タグなし';
    }
    await prisma.thread.create({
      data: {
        title: title,
        tag: tag,
        createdBy: req.user 
      }
    });
    res.writeHead(303, { 'Location': '/' });
    res.end();
  });
}



// 板を削除する処理
function handleDeleteThread(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; }).on('end', async () => {
    const params = new URLSearchParams(body);

    const providedToken = params.get('csrfToken');
    const cookies = new Cookies(req, res);
    const cookieToken = cookies.get('csrfToken');
    if (!util.checkToken(req, res, providedToken, cookieToken)) return;

    const threadId = parseInt(params.get('threadId'));
    const thread = await prisma.thread.findUnique({ where: { id: threadId } });
    // 作成者本人か、adminの場合のみ削除可能
    if (req.user === thread.createdBy || req.user === 'admin') {
      await prisma.thread.delete({ where: { id: threadId } });
    }
    res.writeHead(303, { 'Location': '/bord-all' });
    res.end();
  });
}

module.exports = {
  handleIndex,
  handleBordAll,
  handleCreateThread,
  handleDeleteThread
};