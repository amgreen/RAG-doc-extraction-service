import express, { Request, Response } from 'express';
import { JOB_TRACKER_SERVICE_NAME } from './utils/Constants';
import { registerService } from './serviceRegistry';
import Job from './types/Job';
import { ensureOneItem, errorHandler } from './utils/common';

const app = express();
const port = 3005;
app.use(express.json());
app.use(errorHandler);


// Requests:
app.get('/jobs/:id', (req: Request, res: Response) => getJob(ensureOneItem(req.params.id), res));


// Start the server:
app.listen(port, () => {
     console.log(`Job Tracker Service running at http://localhost:${port}`);
});
registerService(JOB_TRACKER_SERVICE_NAME, port);


//---------------------------------------------------------------------------------------------------------
//-------------------------------- METHODS ----------------------------------------------------------------
//---------------------------------------------------------------------------------------------------------


function getJob(jobId: string, res: Response): Job {
     res.send('job tracker operation recieved');
     // get job from db based on id.
     return new Job();
}
