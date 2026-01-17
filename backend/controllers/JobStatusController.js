import { paymentQueue } from '../queue.js';

export const getJobStatus = async (req, res) => {
    try {
        // 1. Query the job queue (Redis) to get current statistics
        const counts = await paymentQueue.getJobCounts(
            'waiting', 
            'active', 
            'completed', 
            'failed'
        );

        // 2. Return the required JSON structure
        res.status(200).json({
            pending: counts.waiting,     // Count of jobs waiting to be processed
            processing: counts.active,   // Count of jobs currently being processed
            completed: counts.completed, // Count of successfully completed jobs
            failed: counts.failed,       // Count of failed jobs
            worker_status: "running"      // String indicating if worker is running
        });

    } catch (error) {
        console.error("Job Status Error:", error);
        res.status(500).json({ 
            error: "Failed to fetch job queue statistics" 
        });
    }
};