FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/app/data/todos.db

RUN mkdir -p /app/data
VOLUME ["/app/data"]

EXPOSE 3001

CMD ["npm", "start"]
