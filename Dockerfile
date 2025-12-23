FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

# Copying all files is optional if using volume mounts, but good for build context
COPY . .

# Expose Vite's default port
EXPOSE 5173

# Start Vite in dev mode
CMD ["npm", "run", "dev", "--", "--host"]