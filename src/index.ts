// src/index.ts
import express, { Request, Response } from 'express';
import ServiceRegistry from './serviceRegistry';
import { DOC_DELETION_SERVICE_NAME, DOC_SERVICE_NAME, JOB_TRACKER_SERVICE_NAME, QUERY_SERVICE_NAME, SCHEMA_SERVICE_NAME } from './Constants';
const app = express();
const port = 3000;

// Middleware to parse JSON
app.use(express.json());

// define rate limiting and load balancing here.

// Define a route
app.get('/', (req: Request, res: Response) => {
 res.send('API Gateway: Welcome to [Your Company\'s] Knowledge Bank!');
});

async function forward(serviceName: string, req: Request, res: Response){
    const serviceEndpoint = ServiceRegistry.getInstance().discoverService(serviceName); // check health of service before each request.
    if(serviceEndpoint == undefined){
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
    res.status(502).json({ error: "Service unavailable" });
  }
}

// delegates incoming requests to other microservice flows here

// Schema Service
app.put("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // UpdateSchema / (NewSchema)
app.get("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // GetSchema
app.delete("/schemas", (req, res) => forward(SCHEMA_SERVICE_NAME, req, res)); // DeleteSchema

// Doc Service / Doc Deletion Service
app.post("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // UploadDoc / (NewDoc)
app.get("/doc", (req, res) => forward(DOC_SERVICE_NAME, req, res)); // GetDoc
app.delete("/doc", (req, res) => forward(DOC_DELETION_SERVICE_NAME, req, res)); // DeleteDoc

// Query Service
app.get("/query", (req, res) => forward(QUERY_SERVICE_NAME, req, res)); // GetQuery

// Job Tracker Service
app.get("/jobs", (req, res) => forward(JOB_TRACKER_SERVICE_NAME, req, res)); // GetJob



// UploadOutputSchema ( schema: file url / string ) -> jobId
// GetOutputSchema( docType: string ) -> string or file url
// DeleteOutputSchema( docType: string ) -> jobId

// UploadDoc( file url ) -> jobId / docId
// RemoveDoc( docId ) -> jobId 
// Query( prompt ) -> jobId / answer

// Start the server
app.listen(port, () => {
 console.log(`Server running at http://localhost:${port}`);
});