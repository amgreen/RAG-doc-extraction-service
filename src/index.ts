// API Gateway

import express, { Request, Response } from 'express';
import { rateLimit } from "express-rate-limit";
import cors from "cors";
import { discoverService } from './serviceRegistry';
import { DOC_DELETION_SERVICE_NAME, DOC_SERVICE_NAME, JOB_TRACKER_SERVICE_NAME, QUERY_SERVICE_NAME, SCHEMA_SERVICE_NAME } from './utils/Constants';
const app = express();
const port = 3000;
const DEV_MODE = true; // If DEV_MODE is true here, use CORS. Allows the UI to work for local development.

const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 300, // 250 requests per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests from this IP, please try again later" }
});

if (DEV_MODE) {
  app.use(cors());
}
// Apply rate limiter before routing to microservices.
app.use(limiter);
// Middleware to parse JSON.
app.use(express.json());
// Basic route for testing.
app.get('/', (req: Request, res: Response) => {
  res.send('API Gateway: Welcome to [Your Company\'s] Knowledge Bank!');
});


// Delegates incoming requests to other microservices here:
// Schema Service
app.use("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // All Schema Requests (CRUD)
// Doc Service / Doc Deletion Service
app.post("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // Upload New Doc
app.get("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // Get Uploaded Doc
app.delete("/doc/:id", (req, res) => forward(DOC_DELETION_SERVICE_NAME, req, res)); // Delete Doc in Knowledge Bank
// Query Service
app.use("/query", (req, res) => forward(QUERY_SERVICE_NAME, req, res)); // Query Knowledge Bank
// Job Tracker Service
app.use("/jobs", (req, res) => forward(JOB_TRACKER_SERVICE_NAME, req, res)); // Check Job Item


// Start the server:
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------

/**
 * Forwards a request to this gateway to the indicated microservice.
 */
async function forward(serviceName: string, req: Request, res: Response) {
  const serviceEndpoint = await discoverService(serviceName); // check health of service before each request.
  console.log(serviceEndpoint);
  if (serviceEndpoint == undefined) {
    res.status(502).json({ error: "Service not in registry" });
    return;
  }
  try {
    const response = await fetch(
      `${serviceEndpoint}${req.originalUrl}`,
      {
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": req.get("Idempotency-Key") || ""
        },
        body: ["GET", "HEAD"].includes(req.method)
          ? undefined
          : JSON.stringify(req.body),
        signal: AbortSignal.timeout(15000)
      });

    const data = await response.text();
    res.status(response.status).send(data);

  } catch (err) {
    res.status(502).json({ error: "Service unavailable" + err });
  }
}