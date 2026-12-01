# Knowledge Bank
*A Schema-Driven Document Extraction Service*

### Overview
This is a microservice architecture that ingests documents and turns them into structured, queryable knowledge.
The system supports multiple kinds of documents and allows types and structured outputs to be defined ahead of time rather than hard-coded into the application.

![Knowledge Bank Screenshot](./ScreenshotOfUI2.png)


<br>


## Setup
This repo was developed and tested using Windows 11, and Git Bash (Git for Windows). If seeing issues, check the [Versions](#versions) section.

1. **Install and run [Docker Desktop](https://www.docker.com/products/docker-desktop/)**
    + To run docker commands and use Redis/Postgres, install Docker (the Docker engine, such as Docker Desktop) open it so containers can be run. On windows this may require you to install wsl (Windows Subsystem for Linux) too.

2. **Install [Git for Windows](https://gitforwindows.org/) and open *Git Bash*** 
    + Use Git Bash to run future commands. Git Bash is needed for some of the npm scripts since it automatically adds its Unix utilities to the terminal's `PATH`.
    + <img src="./ScreenshotOfGitBash.png" alt="Git Bash Screenshot" width="200px"/>

3. **Install [Node.js](https://nodejs.org/en)**

4. **Install Dependencies**
    + At the repo root, run `npm ci` to install all dependencies.

5. **Get OpenAI + Pinecone API Keys**
    + Get a [Pinecone](https://www.pinecone.io/) account and API key. Get an [OpenAI](https://openai.com/) API key as well. Add them to the .env file like so:

```
OPENAI_API_KEY = "...add API key here..."   
PINECONE_API_KEY = "...add API key here..."
```

<br>

## How to Run
Run from repo root: 
`npm start`


<br>

The startup script initializes Redis, PostgreSQL, Pinecone, and local blob storage, launches the backend microservices and workers, and opens the frontend in the default browser. After everything is running, the UI client should open - Use the client to upload documents, schemas, and query your knowledge bank. 


<br>

>[!IMPORTANT]
 Grant this project access for file uploads by **selecting the 'sandbox' folder** when in the Upload tab.<br> 
 *(running from the repo root is required for proper paths in simulated blob storage)*

>[!NOTE] 
Startup resets local database and storage state.

>[!NOTE] 
Make sure the following ports are open: 6379 (Redis), 5432 (PostgreSQL), 3000 (API Gateway), 3030 (Mock Blob Storage), 3000-3005 (microservices)
<br>


---



## Key Decisions & Tradeoffs
![Architecture Diagram](./ArchitectureDiagramRefined.png)
*Diagram represents the ideal production system, the prototype does not 100% mirror it.*

This system was designed to prioritize user experience, query answer richness, and production scalability over storage efficiency. On a high-level, the system ingests documents, streams them and creates chunks, which are then processed based on the user's schema for that document type and turned into embeddings that can be queried.

As a user, I feel more confident in answers that cite real passages from source texts. So, in order to reference concrete details from the ingested documents, I chose to keep the original text excerpts alongside the structured outputs. The structured outputs essentially act as knowledge one layer above (such as summaries or distillments of aspects of the documents). 

During the course of this project, my idea for the user-defined output schema changed from free-form prompts to rigid key-value property pairs. I chose this direction to better constrain LLM outputs, improve extraction consistency, and reduce hallucinations.

The microservice architecture, message queues, and independently scalable workers establish a foundation for production-scale workloads. Streaming, chunking, and asynchronous ingestion enable large document processing without blocking user-facing operations. However, these choices also raise the complexity around synchronizing multiple data stores, managing intermediate states, coordinating system components, and more complicated failure modes. That being said, I think these tradeoffs are worth it because of the goal of building a potentially enterprise-grade knowledge bank system. To do so, and have it create extreme value for customers, it needs to lead with a best-in-class user experience that can handle a any amount of documents at any size - regardless of the increased storage and resources it takes. 


<br>


## Learning / Tech
I logged my hours spent building out this project and it totalled ***[60+] hours***. For fun, here's the breakdown:
- **System Design / Planning:** *6hr*
- **Implementation / Dev:** *38 hr*
- **Polish:** *?20hr*

Familiarity with each technology:
+ TypeScript ( proficient )
+ Node.js ( proficient )
+ Express( familiar ) 
+ Postgres ( learned for this take-home )
+ Pinecone ( learned for this take-home )
+ Redis ( learned for this take-home )

<br>

## AI Usage Statement
+ **Backend:** I wrote nearly all the code personally, using AI primarily to ask questions akin to Googling / Stackoverflow / and as a debugging facilitator.
+ **Frontend:** I used AI to generate the frontend UI (with much personal direction, modification, and iteration), sample documents, and the dev debug ui tool (which I then modified).


<br>


## Future Improvements
For Production-Ready:
- [ ] **Better Isolation:** Containerize each microservice seperately via docker.
- [ ] **Use FastCDC During Chunking:** FastCDC is special way of hashing allows document chunks to often settle on the same boundaries which makes chunk duplication checks possible. Otherwise you can't determine repeatable chunk boundaries, and one letter change can alter all subsequent chunk hashes in a doc.
- [ ] **Document Validation + Normalization:** Currently we just process the uploaded document, in production we'd validate the document before processing it (check for viruses / malformed / malicious files). Normalization (removing whitespace, messy inputs, etc) would then occur while streaming it into chunks.
- [ ] **Schema Versions & Updating:** We'd add version numbers to gain the ability to update the knowledge bank based on any user's schema changes.
- [ ] **Load Balancing:** With ngrok, nginx, or AWS
- [ ] **Durable Operations Queue:** Before doing any important multi-step action, first we'd add all the steps to a durable queue that can survive crashes / shutdowns. We'd remove 'steps' from the queue as they are completed. Then if an action stops mid-way, for whatever reason, we'd be able to resume the remaining actions. (such as if we crashed in the middle of deleting all chunks / embeddings of a document from the various DBs)
- [ ] **Job Tracker Service:** To keep tabs on your uploads.
- [ ] **Caching Layer:** Cache & replicate the vector db for quicker reads, since our system would be read-heavy.

Minor Improvements:
- [ ] **More DB Event Triggers:** Such as triggering the vector db embedding creation off of insertion to knowledge bank.
- [ ] **Parallelize Generation:** Generate each structured output field in parallel for performance improvement.
- [ ] **More Media Types:** Such as extracting images too.
- [ ] **Better DocType Determination:** The docType might be determined by the first N chunks, after which they get added to the queue.
- [ ] **Synced Client:** Client UI would read from current backend state instead of relying on localStorage.
- [ ] **Schema Size Limits:** Define max schema / property sizes based on total model context size limits.


<br>


## Testing
Testing strategy in `testing.ts`.


<br>

## File Sizes
+ Max File Upload Size: 64GB (for reference the full text of Moby Dick is ~1.4 MB)
+ Schema properties: Postgres TEXT limit is ~1GB


<br>


## Versions
| Dependency | Version |
|------------|---------|
| Node.js | *v24.21.0* |
| npm | *11.19.0* |
| Git | *2.47.1.windows.1* |
| Git Bash | *5.3.9(1)-release (x86_64-pc-linux-gnu)* |
| Docker | *29.9.2 (build a82e528)* |
| Postgres | *17.11-1.pgdg13+2* |
| Redis | *7.4.12* |
