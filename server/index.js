require("dotenv").config();
const express = require("express");
const multer = require("multer");
const cors = require("cors");
const cloudinary = require("cloudinary").v2;
const axios = require("axios");
const { google } = require("googleapis");

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

// Cloudinary config
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ASSEMBLY_KEY = process.env.ASSEMBLYAI_API_KEY;
if (!ASSEMBLY_KEY)
  console.warn("Warning: ASSEMBLYAI_API_KEY is not set in env");
const INVALID_ASSEMBLY_KEY =
  !ASSEMBLY_KEY || ASSEMBLY_KEY.toLowerCase().includes("your");
if (INVALID_ASSEMBLY_KEY)
  console.error(
    "AssemblyAI API key is not set or is a placeholder. Please set ASSEMBLYAI_API_KEY in your environment (.env)"
  );

async function uploadToCloudinary(buffer, filename) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "video", folder: "ultimez" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

async function createAssemblyTranscription(audio_url) {
  if (INVALID_ASSEMBLY_KEY)
    throw new Error(
      "AssemblyAI API key missing or placeholder. Set ASSEMBLYAI_API_KEY in your .env"
    );
  const res = await axios.post(
    "https://api.assemblyai.com/v2/transcript",
    { audio_url },
    {
      headers: {
        authorization: ASSEMBLY_KEY,
        "content-type": "application/json",
      },
    }
  );
  return res.data;
}

async function pollTranscription(id, timeout = 120000, interval = 3000) {
  const start = Date.now();
  while (true) {
    const res = await axios.get(
      `https://api.assemblyai.com/v2/transcript/${id}`,
      {
        headers: { authorization: ASSEMBLY_KEY },
      }
    );
    const status = res.data.status;
    if (status === "completed") return res.data;
    if (status === "error")
      throw new Error("Transcription error: " + JSON.stringify(res.data));
    if (Date.now() - start > timeout)
      throw new Error("Transcription timed out");
    await new Promise((r) => setTimeout(r, interval));
  }
}

app.post("/api/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ error: "No audio file uploaded" });

    // Upload to Cloudinary
    const result = await uploadToCloudinary(
      req.file.buffer,
      req.file.originalname
    );
    const audio_url = result.secure_url;

    // Send to AssemblyAI
    const job = await createAssemblyTranscription(audio_url);
    const id = job.id;

    // Poll until complete
    const transcriptRes = await pollTranscription(id);

    res.json({
      status: "completed",
      transcript: transcriptRes.text,
      raw: transcriptRes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

// Create a Google Doc from transcript using a service account
app.post("/api/google-docs", async (req, res) => {
  try {
    const { title = "Meeting Notes", content } = req.body;
    if (!content) return res.status(400).json({ error: "No content provided" });
    if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
      return res
        .status(500)
        .json({ error: "Google service account credentials not set" });

    const creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const scopes = [
      "https://www.googleapis.com/auth/documents",
      "https://www.googleapis.com/auth/drive.file",
    ];
    const auth = new google.auth.GoogleAuth({ credentials: creds, scopes });
    const authClient = await auth.getClient();
    const docs = google.docs({ version: "v1", auth: authClient });
    const drive = google.drive({ version: "v3", auth: authClient });

    // Create the document
    const docRes = await docs.documents.create({ requestBody: { title } });
    const docId = docRes.data.documentId;

    // Insert the transcript text at index 1
    await docs.documents.batchUpdate({
      documentId: docId,
      requestBody: {
        requests: [{ insertText: { location: { index: 1 }, text: content } }],
      },
    });

    // Get a link to view the document
    const file = await drive.files.get({
      fileId: docId,
      fields: "webViewLink",
    });

    res.json({
      success: true,
      documentId: docId,
      webViewLink: file.data.webViewLink,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Ultimez server listening on ${PORT}`));
