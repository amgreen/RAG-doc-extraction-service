import express, { Request, Response } from 'express';
import { QUERY_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import { errorHandler } from './utils/common';
import { ask } from './utils/aiUtils';
const app = express();
const port = 3001;

app.use(express.json());
app.get('/query', (req: Request, res: Response) => {
    res.send('query recieved');
    ask("query here...");
});

// Query( prompt ) -> jobId / answer


app.use(errorHandler);
app.listen(port, () => {
    console.log(`Query Service running at http://localhost:${port}`);
});
registerService(QUERY_SERVICE_NAME, port);