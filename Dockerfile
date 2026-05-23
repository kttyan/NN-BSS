FROM node:18-slim

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --production

COPY . .

RUN yarn prisma generate

CMD ["node", "index.js"]