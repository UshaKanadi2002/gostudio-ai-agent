# GoStudio AI Creative Agent

An AI-powered creative web application that allows users to generate and edit images using natural language prompts. Built with React, Node.js, MongoDB, and the fal Agent SDK.

## Project Overview

GoStudio AI Creative Agent provides a simple chat-based interface where users can describe their creative ideas and generate or edit images using AI.

The application also stores generated creations so users can revisit their previous work through the History section.

## Features

- **AI Image Generation:** Generate images from text prompts.
- **AI Image Editing:** Edit existing images using natural language instructions.
- **Image Upload:** Upload images as references for editing.
- **Creation History:** Save and retrieve generated and edited images.
- **New Creation:** Start a fresh creative session.
- **Responsive UI:** Interface adapts to different screen sizes.
- **Video Generation:** Video generation workflow implemented; model access is currently restricted by the fal.ai API key permissions.

## Tech Stack

### Frontend

- React.js
- Vite
- JavaScript
- HTML5
- CSS3

### Backend

- Node.js
- Express.js
- fal Agent SDK
- Multer
- REST APIs

### Database

- MongoDB Atlas

### AI Models

- Google Nano Banana 2.1
- Google Nano Banana 2.1 Edit
- WAN 2.7 video models (access restricted)

## Project Structure

```text
gostudio-ai-agent/
│
├── server/
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── src/
│   ├── App.jsx
│   ├── App.css
│   └── assets/
│
├── public/
├── package.json
├── index.html
├── README.md
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- fal.ai account and API key

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd gostudio-ai-agent
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd server
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the `server` directory:

```env
PORT=5000
FAL_KEY=your_fal_api_key
MONGODB_URI=your_mongodb_connection_string
```

Never commit your `.env` file or expose your API key.

### 5. Start the backend

From the `server` directory:

```bash
node server.js
```

Backend URL:

`http://localhost:5000`

### 6. Start the frontend

Open another terminal in the project root:

```bash
npm run dev
```

Frontend URL:

`http://localhost:5173`

## API Endpoints

| Method | Endpoint        | Description                    |
| ------ | --------------- | ------------------------------ |
| GET    | `/`             | Backend health check           |
| GET    | `/api/status`   | Check backend and agent status |
| POST   | `/api/generate` | Generate images or videos      |
| POST   | `/api/edit`     | Edit an existing image         |
| GET    | `/api/history`  | Retrieve saved creations       |

## Database

MongoDB Atlas is used to store creation history, including:

- User prompt
- Media type and mode
- Generated image or video URLs
- Source image URL for edits
- Model information
- Request status
- Creation timestamp

## Current Project Status

Image generation, image editing, MongoDB persistence, history retrieval, and responsive UI have been tested successfully.

Video generation is implemented in the application, but the currently configured fal.ai API key does not have access to the selected WAN video model.

## Security Notes

- API keys and database credentials are stored in environment variables.
- The `.env` file is excluded from version control.
- Do not share API credentials publicly.

##
