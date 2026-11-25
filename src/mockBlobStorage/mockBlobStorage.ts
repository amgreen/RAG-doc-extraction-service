
import path from 'path';
import cors from "cors";
import express, { Request, Response } from 'express';
import { newDocumentUploaded, updateDocHash } from '../utils/postgresCommon';
import { copyFile } from 'fs/promises';
import { hashStream } from '../utils/common';
import { createReadStream } from 'fs';
const app = express();
const port = 3030;
const DEV_MODE = true;

if (DEV_MODE) {
  app.use(cors());
}

const STORAGE_LOCATION = "./src/mockBlobStorage/files/";
app.use(express.json());
app.post("/upload", (req, res) => upload(req.body.sourceFile, req.body.presignedUrl, res)); // Upload Doc
// app.get("/doc", (req, res) => createStream(req.body.sourceFile, req.body.presignedUrl, res)); // Get Doc From Blob Storage

/**
 * Generate a new presigned url for users to upload their files through.
 * @param durationValid in seconds
 */
export function generatePresignedUrl(durationValid: number = 10) {
  return STORAGE_LOCATION;
}

async function upload(sourceFilePath: string, presignedUrl: string, res: Response) {
  if (!verify(sourceFilePath, presignedUrl)) {
    res.status(400).json(`upload file or url could not be verified.`);
    return;
  }

  const cleanFilePath = sanitize(sourceFilePath);
  const newDestPath = path.join(presignedUrl, path.basename(cleanFilePath));
  await copyFile(cleanFilePath, newDestPath);
  res.status(200).json(`[${cleanFilePath}] copied to: ${newDestPath}`);

  // TODO - future work, after upload - a message would be added to a queue. Then
  // workers would validate various aspects of the doc to ensure it's well-formed and not malicious etc.
  // However, for now we shortcut that validation and tell docService we have a doc ready for processing.
  const docId = await newDocumentUploaded(cleanFilePath);
  await updateDocHash(docId, await hashStream(createReadStream(newDestPath)));
}

async function verify(sourceFilePath: string, presignedUrl: string) {
  // In production, we would check the url is valid, has auth, and isn't expired.
  if (presignedUrl != STORAGE_LOCATION) {
    return false;
  }
  // TODO: other vuln verification before upload like: decompress attack, magic bytes, malicious filepath (sanitize)
}

function sanitize(sourceFilePath: string) {
  // TODO - proper sanitization
  return sourceFilePath;
}

app.listen(port, () => {
  console.log(`Mock Blob Storage running at http://localhost:${port}`);
});


