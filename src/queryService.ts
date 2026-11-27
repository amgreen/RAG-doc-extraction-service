import express, { Request, Response } from 'express';
import { QUERY_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import { errorHandler } from './utils/common';
import { ask } from './utils/aiUtils';
import { searchVectorDB } from './utils/vectorDatabaseUtils';

const app = express();
const port = 3001;
app.use(express.json());
app.use(errorHandler);


// Requests:
// Query( prompt ) -> jobId / answer
app.post("/query", (req, res) => handleQuery(req.body.query, res));


// Start the server:
app.listen(port, () => {
    console.log(`Query Service running at http://localhost:${port}`);
});
registerService(QUERY_SERVICE_NAME, port);


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


async function handleQuery(query: any, res: Response): Promise<string> {
    const relevantInfo = await searchVectorDB(query);
    const answer = await ask(query, relevantInfo);
    res.status(200).json({ answer });
    return answer;
}