FROM node:22-alpine

WORKDIR /app/agent

# Copy package descriptors
COPY package*.json ./

# Install dependencies cleanly
RUN npm ci || npm install

# Copy application source code
COPY . .

# Start the agent polling mechanism
CMD ["npm", "start"]
