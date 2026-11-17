// src/index.ts
import express, { Request, Response } from 'express';
import { rateLimit } from "express-rate-limit";
import cors from "cors";
import { discoverService } from './serviceRegistry';
import { DOC_DELETION_SERVICE_NAME, DOC_SERVICE_NAME, JOB_TRACKER_SERVICE_NAME, QUERY_SERVICE_NAME, SCHEMA_SERVICE_NAME } from './utils/Constants';
const app = express();
const port = 3000;
const DEV_MODE = true;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 1 minute
  limit: 100,           // 100 requests per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests from this IP, please try again later" }
});

// Apply before routing to microservices
app.use(limiter);

if (DEV_MODE) {
  app.use(cors());
}

// Middleware to parse JSON
app.use(express.json());

// define rate limiting and load balancing here.

// Define a route
app.get('/', (req: Request, res: Response) => {
  res.send('API Gateway: Welcome to [Your Company\'s] Knowledge Bank!');
});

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
        signal: AbortSignal.timeout(5000)
      });

    const data = await response.text();
    res.status(response.status).send(data);

  } catch (err) {
    res.status(502).json({ error: "Service unavailable" + err });
  }
}

// delegates incoming requests to other microservice flows here

// Schema Service
app.post("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // New Schema
app.put("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Update Schema
app.get("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Get Schema
app.get("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Get Schema Id
app.delete("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Delete Schema

app.post("/schemas/:id", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // New Schema Prop
app.put("/schemas/:id", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Update Schema Prop
app.delete("/schemas/:id", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // Delete Schema Prop


// Doc Service / Doc Deletion Service
app.post("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // Upload New Doc
app.get("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // Get Doc
app.delete("/doc", (req, res) => forward(DOC_DELETION_SERVICE_NAME, req, res)); // Delete Doc


// Query Service
app.get("/query", (req, res) => forward(QUERY_SERVICE_NAME, req, res)); // Get Query

// Job Tracker Service
app.get("/jobs", (req, res) => forward(JOB_TRACKER_SERVICE_NAME, req, res)); // Get Job


// Start the server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});