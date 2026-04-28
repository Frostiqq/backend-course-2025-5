const http = require('http');
const fs = require('fs').promises;
const path = require('path');
const { program } = require('commander');
const superagent = require('superagent');

// 1. Налаштування параметрів командного рядка
program
  .requiredOption('-h, --host <address>', 'адреса сервера')
  .requiredOption('-p, --port <number>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

// 2. Основна логіка сервера
async function startServer() {
  // Створення папки кешу, якщо її не існує
  await fs.mkdir(options.cache, { recursive: true });

  const server = http.createServer(async (req, res) => {
    const statusCode = req.url.slice(1); 
    const cachePath = path.join(options.cache, `${statusCode}.jpg`);

    try {
      // Метод GET: отримання картинки
      if (req.method === 'GET') {
        try {
          // Спроба прочитати з кешу
          const data = await fs.readFile(cachePath);
          res.writeHead(200, { 'Content-Type': 'image/jpeg' });
          res.end(data);
        } catch {
          // Якщо в кеші немає — запит на http.cat
          try {
            const response = await superagent.get(`https://http.cat/${statusCode}`);
            const image = response.body;
            await fs.writeFile(cachePath, image); 
            res.writeHead(200, { 'Content-Type': 'image/jpeg' });
            res.end(image);
          } catch {
            res.writeHead(404);
            res.end("Not Found");
          }
        }
      } 
      // Метод PUT: запис у кеш
      else if (req.method === 'PUT') {
        const chunks = [];
        req.on('data', chunk => chunks.push(chunk));
        req.on('end', async () => {
          try {
            await fs.writeFile(cachePath, Buffer.concat(chunks));
            res.writeHead(201); 
            res.end("Created");
          } catch (err) {
            res.writeHead(500);
            res.end("Error saving file");
          }
        });
      } 
      // Метод DELETE: видалення з кешу
      else if (req.method === 'DELETE') {
        try {
          await fs.unlink(cachePath);
          res.writeHead(200);
          res.end("Deleted");
        } catch {
          res.writeHead(404);
          res.end("Not Found in Cache");
        }
      } 
      else {
        res.writeHead(405);
        res.end("Method Not Allowed");
      }
    } catch (err) {
      res.writeHead(500);
      res.end("Internal Server Error");
    }
  });

  server.listen(options.port, options.host, () => {
    console.log(`Proxy server is running at http://${options.host}:${options.port}/`);
  });
}

startServer();