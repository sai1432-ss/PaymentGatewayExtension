# Stage 1: Build
FROM node:18-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Ensure build generates the 'dist' folder
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:stable-alpine

# Copy the build output to Nginx's serving directory
COPY --from=build /app/dist /usr/share/nginx/html

# Copy our custom Nginx config that handles Port 3000 and 3001
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose both ports required by your App.tsx logic
EXPOSE 3000
EXPOSE 3001

CMD ["nginx", "-g", "daemon off;"]