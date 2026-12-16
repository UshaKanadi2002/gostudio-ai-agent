
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import process from "node:process";
import { createFalClient } from "@fal-ai/client";
import { MongoClient } from "mongodb";
import multer from "multer";

// Load environment variables
dotenv.config();

const app = express();
// const PORT = 5000;
const PORT = process.env.PORT || 5000;

// Validate environment variables
if (!process.env.FAL_KEY) {
  throw new Error("FAL_KEY is missing from server/.env");
}

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from server/.env");
}

// Initialize fal client and Agent SDK
const falClient = createFalClient();
const agent = falClient.agent;

// MongoDB
const mongoClient = new MongoClient(process.env.MONGODB_URI);

let db;
let creationsCollection;

// Middleware
// app.use(cors({
//   origin: "http://localhost:5173"
// }));

app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://ushakanadi2002.github.io"
  ]
}));

app.use(express.json({ limit: "2mb" }));

// Upload images in memory (no local files required)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/bmp"
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, WEBP and BMP images are allowed."));
    }
  }
});

// Check database readiness
function checkDatabase(res) {
  if (!creationsCollection) {
    res.status(503).json({
      success: false,
      message: "Database is not ready yet."
    });
    return false;
  }

  return true;
}

// Save a creation to MongoDB
async function saveCreation(data) {
  if (!creationsCollection) {
    throw new Error("MongoDB is not ready.");
  }

  const document = {
    ...data,
    createdAt: new Date()
  };

  const result = await creationsCollection.insertOne(document);

  return {
    ...document,
    _id: result.insertedId
  };
}

// Upload an image buffer to fal storage
async function uploadImageToFal(file) {
  if (!file) {
    throw new Error("No image file was provided.");
  }

  const imageFile = new File(
    [file.buffer],
    file.originalname,
    { type: file.mimetype }
  );

  return await falClient.storage.upload(imageFile);
}

// Health check
app.get("/", (req, res) => {
  res.json({
    message: "GoStudio AI Creative Agent Backend is running!"
  });
});

// Backend status
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "Creative Agent backend connected",
    agent: "fal Agent SDK",
    status: "ready"
  });
});

// Dynamic creation history
app.get("/api/history", async (req, res) => {
  try {
    if (!checkDatabase(res)) return;

    const history = await creationsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    res.json({
      success: true,
      history
    });

  } catch (error) {
    console.error("History retrieval failed:", error);

    res.status(500).json({
      success: false,
      message: "Could not retrieve creation history."
    });
  }
});

// IMAGE GENERATION + TEXT-TO-VIDEO + IMAGE-TO-VIDEO
app.post("/api/generate", upload.single("image"), async (req, res) => {
  try {
    if (!checkDatabase(res)) return;

    const { prompt, mode, imageUrl, duration, resolution, aspectRatio } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid prompt."
      });
    }

    // IMAGE GENERATION THROUGH FAL AGENT SDK
    if (mode === "Image") {
      console.log("Received image prompt:", prompt);

      const response = await agent.run({
        input: `Create an image for this user request: ${prompt}

For image generation, use only these approved model IDs:
- fal-ai/flux/schnell
- fal-ai/flux/dev
- google/nano-banana-2.1
- openai/gpt-image-2

Do not use any other model.
If none is available, explain the access issue.`
      });

      console.log("fal Agent status:", response.status);

      if (response.error) {
        return res.status(502).json({
          success: false,
          message: "fal Agent reported an error.",
          error: response.error
        });
      }

      const artifacts = Array.isArray(response.artifacts)
        ? response.artifacts
        : [];

      const imageUrls = artifacts.flatMap((artifact) => {
        if (artifact.media_type !== "image") return [];

        return (artifact.files || [])
          .filter((file) => file.mime_type?.startsWith("image/"))
          .map((file) => file.url)
          .filter(Boolean);
      });

      let historySaved = false;

      if (imageUrls.length > 0) {
        await saveCreation({
          prompt: prompt.trim(),
          mode: "Image",
          mediaType: "image",
          output: response.output_text || "",
          images: imageUrls,
          videos: [],
          model: artifacts.find((item) => item.metadata?.model)
            ?.metadata?.model || "fal Agent SDK",
          status: response.status
        });

        historySaved = true;
      }

      return res.json({
        success: true,
        status: response.status,
        output: response.output_text || "",
        artifacts,
        images: imageUrls,
        videos: [],
        historySaved
      });
    }

    // VIDEO GENERATION
    if (mode === "Video") {
      let selectedImageUrl = imageUrl || "";

      // Upload computer image if supplied
      if (req.file) {
        selectedImageUrl = await uploadImageToFal(req.file);
      }

      const isImageToVideo = Boolean(selectedImageUrl);

      const model = isImageToVideo
        ? "fal-ai/wan/v2.7/image-to-video"
        : "fal-ai/wan/v2.7/text-to-video";

      const input = {
        prompt: prompt.trim(),
        duration: Number(duration) || 5,
        resolution: resolution || "720p",
        enable_prompt_expansion: true,
        enable_safety_checker: true
      };

      if (!isImageToVideo && aspectRatio) {
        input.aspect_ratio = aspectRatio;
      }

      if (isImageToVideo) {
        input.image_url = selectedImageUrl;
      }
      
      console.log("Starting video generation:", model);

      const result = await falClient.subscribe(model, {
        input,
        logs: true,
        onQueueUpdate: (update) => {
          console.log("Video status:", update.status);
        }
      });

      const videoUrl = result.data?.video?.url;

      if (!videoUrl) {
        throw new Error("No video URL was returned by fal.");
      }

      const saved = await saveCreation({
        prompt: prompt.trim(),
        mode: "Video",
        mediaType: "video",
        output: result.data?.actual_prompt || "",
        images: isImageToVideo ? [selectedImageUrl] : [],
        videos: [videoUrl],
        sourceImage: selectedImageUrl || null,
        model,
        requestId: result.requestId,
        status: "completed"
      });

      return res.json({
        success: true,
        status: "completed",
        output: result.data?.actual_prompt || "",
        images: isImageToVideo ? [selectedImageUrl] : [],
        videos: [videoUrl],
        model,
        historySaved: true,
        creationId: saved._id
      });
    }

    return res.status(400).json({
      success: false,
      message: "Unsupported generation mode."
    });

  } catch (error) {
    console.error("Generation failed:", error);

    res.status(500).json({
      success: false,
      message: "Generation request failed.",
      error: error.message
    });
  }
});

// IMAGE EDITING
app.post("/api/edit", upload.single("image"), async (req, res) => {
  try {
    if (!checkDatabase(res)) return;

    const { prompt, imageUrl } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide editing instructions."
      });
    }

    let sourceImageUrl = imageUrl || "";

    // Computer upload
    if (req.file) {
      sourceImageUrl = await uploadImageToFal(req.file);
    }

    // Generated image selected from chat
    if (!sourceImageUrl) {
      return res.status(400).json({
        success: false,
        message: "Please upload or select an image to edit."
      });
    }

    const model = "google/nano-banana-2.1/edit";

    console.log("Starting image editing:", model);

    const result = await falClient.subscribe(model, {
      input: {
        prompt: prompt.trim(),
        image_urls: [sourceImageUrl],
        resolution: "1K",
        num_images: 1
      },
      logs: true
    });

    const editedImages = (result.data?.images || [])
      .map((image) => image.url)
      .filter(Boolean);

    if (editedImages.length === 0) {
      throw new Error("No edited image was returned by fal.");
    }

    const saved = await saveCreation({
      prompt: prompt.trim(),
      mode: "Edit",
      mediaType: "image",
      output: result.data?.description || "",
      images: editedImages,
      videos: [],
      sourceImage: sourceImageUrl,
      model,
      requestId: result.requestId,
      status: "completed"
    });

    return res.json({
      success: true,
      status: "completed",
      output: result.data?.description || "",
      images: editedImages,
      videos: [],
      model,
      historySaved: true,
      creationId: saved._id
    });

  } catch (error) {
    console.error("Image editing failed:", error);

    res.status(500).json({
      success: false,
      message: "Image editing request failed.",
      error: error.message
    });
  }
});

// Multer and other request errors
app.use((error, req, res, next) => {
  console.error("Request error:", error.message);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  res.status(400).json({
    success: false,
    message: error.message || "Invalid request."
  });
});

// Connect MongoDB and start server
async function startServer() {
  try {
    await mongoClient.connect();

    db = mongoClient.db("gostudio");
    creationsCollection = db.collection("creations");

    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}

startServer();
