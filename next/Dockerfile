FROM node:26.14.0

WORKDIR /next

COPY package*.json /next/
RUN npm ci

COPY . .

EXPOSE 3000