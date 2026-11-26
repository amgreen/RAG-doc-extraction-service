# Schema-Driven Document Extraction Service
Build a service that ingests documents and turns them into structured, queryable knowledge.
The system should support multiple kinds of documents and allow types and structured outputs to be defined ahead of time rather than hard-coded into the application.

# Set-up

ensure you have Docker installed (the engine, such as Docker Desktop, in order to run docker commands / use redis. on windows may require wsl to be installed as well. + PostgreSql)
and open/running (so containers can be run)

get a pinecone account / apikey
open-ai api key
(TODO: eventually use docker compose)

run from repo root (for proper paths in blob storage etc)


# key decisions and tradeoffs
more storage of chunks for better user ex, more citable etc

# How to run


I logged my hours spent building out this project and it totalled (50+ hours), broken down like so: (system design: 6hr, impl: 38, polish: ?)
# AI Usage statement
+ I wrote all of the code personally, using AI primarily to ask questions akin to Googling/stackoverflow/debugging facilitator.
+ I used AI for generating sample documents, and the dev debug ui tool was initially ai generated, with some modification to it.

# Learning / Tech used
TypeScript (proficient), 
Node.js (proficient), 
Express(familiar), 
Postgres (learned for this take-home), 
Pinecone (learned for this take-home)
Redis (learned for this take-home)

# File Size assumptions based on
Virus Scanning Limit: Files larger than 100 MB cannot be scanned for viruses by Google.
General File Size Limit: You can upload individual files up to 5 TB in size, provided you have sufficient storage space in your account.
postgres TEXT limit is ~1GB

# Future Improvements
To make production ready:
for prod, i would containerize via docker each microservice seperately.
+ FastCDC: but if chunks are a bit off then their hashes wont match? fastCDC somewhat mitigates this apparently. chunk by paragraph for duplication checking, but then group multiple together for llm pass.
+ Document Validation + Normalization: currently we just process the uploaded document, in production we would have to validate the document before processing it. Normalization (removing whitespace, messy inputs, etc) would then occur while streaming it into chunks.
+ Schema Versions & Updating: to gain the ability to update the knowledge bank based on user's schema changes.
+ load balancing with ngrok, nginx, or AWS

Minor improvements:
+ trigger vector db embedding creation off of insertion to knowledge bank.
+ generate each structured output field in parallel for performance improvement.
+ images extraction
+ docType determined by first N chunks
