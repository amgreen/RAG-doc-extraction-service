# Knowledge Bank
"A Schema-Driven Document Extraction Service"

### Overview
This is a microservice architecture that ingests documents and turns them into structured, queryable knowledge.
The system supports multiple kinds of documents and allows types and structured outputs to be defined ahead of time rather than hard-coded into the application.

![Knowledge Bank Screenshot](./ScreenshotOfUI2.png)

## Set-up
This repo was developed and tested using Windows 11, and Git Bash (Git for Windows). In case more detailed version info is required, check the Version section.

1. Install and run Docker Desktop
    + In order to run docker commands and use Redis/Postgres - make sure you have Docker installed (the Docker engine, such as Docker Desktop) and it is and open / running so containers can be run. On windows this may require wsl to be installed as well.

2. Install Git for Windows and open **Git Bash** 
    + This is needed for some of the npm scripts since Git Bash automatically adds its Unix utilities to the terminal's `PATH`.
    + ![Git Bash Screenshot](./ScreenshotOfGitBash.png)

3. At the repo root, run `npm ci` to install all dependencies.

4. Get OpenAI + Pinecone API Keys 
    + Get a [Pinecone](https://www.pinecone.io/) account and API key. Get an [OpenAI](https://openai.com/) API key as well. Add them to the .env file like so:

```
OPENAI_API_KEY = "...add API key here..."   
PINECONE_API_KEY = "...add API key here..."
```

## How to run
Run from repo root: 
`npm start`

After everything is running, the UI client should open. Use the client to upload documents, schemas, and query your knowledge bank. !IMPORTANT!: Grant this project access for file uploads by selecting the 'sandbox' folder when in the Upload tab. (running from the repo root is required for proper paths in simulated blob storage)

in the console logs it should say `_ service running at http://localhost:30XX...`. It can take a few seconds before all the services are running.

* Make sure the following ports are open: 6379 (Redis), 5432 (PostgreSQL), 3000 (API Gateway), 3030 (Mock Blob Storage), 3000-3005 (microservices)



## Notes
The startup script initializes Redis, PostgreSQL, Pinecone, and local blob storage, launches the backend microservices and workers, and opens the frontend in the default browser.

Startup resets local database and storage state.


## Key Decisions & Tradeoffs
Overall I focused on creating an application that prioritized the user experience and depth in query answers, over areas like storage efficiency.

![Architecture Diagram](./ArchitectureDiagramRefined.png)
(Diagram represents the ideal production system, the prototype does not 100% mirror it)

more storage of chunks for better user ex, more citable etc


## Learning / Tech
I logged my hours spent building out this project and it totalled [60+] hours. For fun, here's the breakdown:
- System Design / Planning: 6hr
- Implementation / Dev: 38 hr
- Polish: ?20hr

Familiarity with each technology:
+ TypeScript (proficient)
+ Node.js (proficient)
+ Express(familiar) 
+ Postgres (learned for this take-home)
+ Pinecone (learned for this take-home)
+ Redis (learned for this take-home)

## AI Usage statement
+ Backend: I wrote nearly all the code personally, using AI primarily to ask questions akin to Googling / Stackoverflow / and as a debugging facilitator.
+ Frontend: I used AI to generate the frontend UI (with much personal direction, modification, and iteration), sample documents, and the dev debug ui tool (which I then modified).


## File Sizes
+ Max File Upload Size: 64GB (for reference the full text of Moby Dick is ~1.4 MB)
+ Schema properties: Postgres TEXT limit is ~1GB

## Future Improvements
To make production ready:
for prod, i would containerize via docker each microservice seperately.
+ FastCDC: but if chunks are a bit off then their hashes wont match? fastCDC somewhat mitigates this apparently. chunk by paragraph for duplication checking, but then group multiple together for llm pass.
+ Document Validation + Normalization: currently we just process the uploaded document, in production we would have to validate the document before processing it. Normalization (removing whitespace, messy inputs, etc) would then occur while streaming it into chunks.
+ Schema Versions & Updating: to gain the ability to update the knowledge bank based on user's schema changes.
+ Load Balancing: with ngrok, nginx, or AWS
+ Durable Operations Queue: before doing any important multi-step action, first add all the steps to a durable queue that can survive crashes / shutdowns. Remove steps from the queue as they are completed. Then if an action stops mid-way, for whatever reason, we can resume the remaining actions. (such as deleting all chunks / embeddings of a document from the various DBs)
+ Job Tracker Service: to keep tabs on your uploads.

Minor improvements:
+ trigger vector db embedding creation off of insertion to knowledge bank.
+ generate each structured output field in parallel for performance improvement.
+ images extraction
+ docType determined by first N chunks
+ client UI reads from current backend state instead of relying on localStorage.

## Versions
+ Node.js	(v24.21.0)
+ npm	(11.19.0)
+ git (2.47.1.windows.1)
+ Docker	(version 29.9.2, build a82e528)
    + Postgres (17.11-1.pgdg13+2)
    + Redis (7.4.12)
