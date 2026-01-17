FROM node:18-alpine
WORKDIR /app

# The context is already ./backend, so package.json is in the current dir
COPY package*.json ./
RUN npm install --omit=dev

# Change this from 'COPY ./backend .' to 'COPY . .'
# This copies everything from your local backend folder into /app
COPY . . 

EXPOSE 8000
CMD ["node", "server.js"]