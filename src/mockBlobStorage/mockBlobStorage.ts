/**
 * This file simulates a blob storage provider such as S3 or Azure.
 * It also includes document validation stubs for simplicity.
 */
import path from 'path';
import cors from "cors";
import express, { Request, Response } from 'express';
import { deleteDoc, docDuplicateExists, getDocFilepath, newDocumentUploaded, updateDocHash } from '../utils/postgresCommon';
import { copyFile, rm } from 'fs/promises';
import { ensureOneItem, hashStream } from '../utils/common';
import { createReadStream } from 'fs';
import { registerService } from '../serviceRegistry';
import { BLOB_STORAGE } from '../utils/Constants';
const app = express();
const port = 3030;
const DEV_MODE = true; // If DEV_MODE is true here, use CORS. Allows the UI to work for local development.

if (DEV_MODE) {
  app.use(cors());
}

const STORAGE_LOCATION = "./src/mockBlobStorage/files/";

app.use(express.json());

app.post("/upload", (req, res) => upload(req.body.sourceFile, req.body.presignedUrl, res)); // Upload Doc to Blob Storage
// app.get("/doc", (req, res) => createStream(req.body.sourceFile, req.body.presignedUrl, res)); // Get Doc From Blob Storage
app.delete("/remove/:id", (req, res) => removeDocumentFromStorage(ensureOneItem(req.params.id), res)); // Remove a Doc from Blob Storage


/**
 * Generate a new presigned url for users to upload their files through.
 * @param durationValid in seconds
 */
export function generatePresignedUrl(durationValid: number = 10) {
  console.log("presigned url generated: ", STORAGE_LOCATION);
  return STORAGE_LOCATION;
}

/**
 * Here we simulate uploading a file to blob storage. (while actually storing it locally)
 * @returns docId of the new uploaded document.
 */
async function upload(sourceFilePath: string, presignedUrl: string, res: Response): Promise<string | undefined> {
  if (!verify(sourceFilePath, presignedUrl)) {
    res.status(400).json(`upload file or url could not be verified.`);
    return undefined;
  }

  const cleanFilePath = sanitize(sourceFilePath);
  const newDestPath = path.join(presignedUrl, path.basename(cleanFilePath));

  // Check for duplicate
  const docHash = await hashStream(createReadStream(cleanFilePath));
  if (await docDuplicateExists(docHash)) {
    res.status(400).json(`duplicate document (${cleanFilePath}) already submitted.`);
    console.log(`duplicate document (${cleanFilePath}) already submitted.`);
    return undefined;
  }

  // "upload" to blob storage.
  await copyFile(cleanFilePath, newDestPath);

  // TODO: Future Improvements - Document Validation 
  // After upload a message would be added to a queue. Then workers would validate various aspects of the doc to ensure it's well-formed and not malicious etc.
  // However, for now we shortcut that validation and tell docService we have a doc ready for processing.
  const docId = await newDocumentUploaded(newDestPath);
  await updateDocHash(docId, docHash);
  res.status(200).json({ message: `[${cleanFilePath}] copied to: ${newDestPath} ---> docId: ${docId}`, docId: docId });

  return docId;
}

/**
 * This function is responsible for deleting the file from storage (local "blob" and postgres doc_metadata)
 */
async function removeDocumentFromStorage(docId: string, res: Response) {
  const filepath = await getDocFilepath(docId);
  // Delete from "blob storage"
  const result = await deleteDoc(docId);
  await rm(filepath, { force: true });
  res.status(200).json(`document {${docId}[${filepath}] removed from storage.`);
}

/**
 * Verify the source file and upload location are correct and not malicious.
 */
async function verify(sourceFilePath: string, presignedUrl: string): Promise<Boolean> {
  if (!checkPresignedUrlIsValid(presignedUrl)) {
    return false;
  }

  // Other vulnerability verification before upload.
  return checkMagicBytes(sourceFilePath) && checkDecompressSize(sourceFilePath) && checkMaliciousFilepath(sourceFilePath);
}

/**
 * Checks if thpresigned url is valid.
 * @returns true if valid, false if not.
 */
function checkPresignedUrlIsValid(url: string): Boolean {
  // TODO: In production we'd check the url is valid, has auth, and isn't expired.
  return url === STORAGE_LOCATION;
}

/**
 * Checks if this file's magic bytes match it's declared file format.
 * @returns true if matches, false if not.
 */
function checkMagicBytes(sourceFilePath: string): Boolean {
  // TODO: Future Improvements - implement
  return true;
}

/**
 * Checks if this file uncompressed size is much larger than expected.
 * Known as decompression attack or ZIP attack.
 * @returns true if ok, false if not. 
 */
function checkDecompressSize(sourceFilePath: string): Boolean {
  // TODO: Future Improvements - implement
  return true;
}

/**
 * Checks if this file path attempts to navigate the host system etc.
 * @returns true if ok, false if not.
 */
function checkMaliciousFilepath(sourceFilePath: string): Boolean {
  // TODO: Future Improvements - implement
  return true;
}


/**
 * Removes any parts of the path that could cause issues parsing. 
 */
function sanitize(sourceFilePath: string) {
  // TODO: Future Improvements - proper sanitization
  return sourceFilePath;
}

app.listen(port, () => {
  console.log(`Mock Blob Storage running at http://localhost:${port}`);
});
registerService(BLOB_STORAGE, port);


