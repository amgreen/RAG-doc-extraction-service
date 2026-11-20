// getObject putObject API from S3, uses Authorization header to certify.
// abstracts away the signed URL

// -- In Progress --

// various pieces repurposed from (in lieu of npm package): https://github.com/brngdsn/ss3
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import express, { Request, Response } from 'express';
import { newDocumentUploaded } from '../utils/postgresCommon';
const app = express();
const port = 3030;

app.use(express.json());

/**
 * Returns the base directory for storage.
 * Defaults to a ".s3_mock_data" folder in the current working directory,
 * but can be overridden with the S3_MOCK_STORAGE_DIR environment variable.
 */
const getStorageDir = () =>
  process.env.S3_MOCK_STORAGE_DIR || path.join(process.cwd(), '.s3_mock_data');

/**
 * Resolves a given S3 object key into a safe file system path.
 * Throws an error if the resolved path is outside of the storage directory.
 */
function resolvePath(key: string) {
  const storageDir = getStorageDir();
  const resolvedPath = path.resolve(storageDir, key);
  const relative = path.relative(storageDir, resolvedPath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Invalid key: path traversal detected.');
  }
  return resolvedPath;
}

/**
 * Writes the provided buffer to a file corresponding to the S3 object key.
 * Creates any necessary directories.
 *
 * @param {string} key - The S3 object key.
 * @param {Buffer} buffer - The data to store.
 */
async function uploadFile(key: string, buffer: string | NodeJS.ArrayBufferView<ArrayBufferLike> | Iterable<string | NodeJS.ArrayBufferView<ArrayBufferLike>> | AsyncIterable<string | NodeJS.ArrayBufferView<ArrayBufferLike>>) {
  const filePath = resolvePath(key);
  const dir = path.dirname(filePath);
  await fsp.mkdir(dir, { recursive: true });
  await fsp.writeFile(filePath, buffer);
}

/**
 * Returns a readable stream for the file corresponding to the S3 object key.
 * Throws an error if the file does not exist.
 *
 * @param {string} key - The S3 object key.
 * @returns {fs.ReadStream} - A readable stream for the file.
 */
function downloadFileStream(key: string) {
  const filePath = resolvePath(key);
  if (!fs.existsSync(filePath)) {
    throw new Error('File not found');
  }
  return fs.createReadStream(filePath);
}

/**
 * Generate a new presigned url for users to upload their files through.
 * @param durationValid in seconds
 */
export function generatePresignedUrl(durationValid: number = 10) {
  return "./mockBlobStorage/files/";
}

export async function fakeUpload(filepath: string, blobStoragePath: string) {
  // TODO
  await newDocumentUploaded(path.basename(filepath), filepath);
}

app.get('/', (req: Request, res: Response) => {
  res.send('cdn get file request recieved');
});
app.put('/', (req: Request, res: Response) => {
  res.send('cdn upload file request recieved');
});

app.listen(port, () => {
  console.log(`Mock CDN (S3 Style) running at http://localhost:${port}`);
});
