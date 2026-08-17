/**
 * Service 3 - Costs Microservice
 * Handles:
 *   POST /api/add      - Add a new cost item
 *   GET  /api/report   - Get a monthly report grouped by category
 * Connects to MongoDB and exposes cost-related endpoints via REST.
 */

'use strict';

require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const { logger, saveLog } = require('./utils/logger');

const app = express();

/* Parse incoming JSON request bodies */
app.use(express.json());

/* Log every incoming HTTP request to MongoDB */
app.use((req, res, next) => {
    res.on('finish', () => {
        // Save log after response is sent so we have the status code
        saveLog(req.method, req.originalUrl, res.statusCode, 'incoming request');
    });
    logger.info({ method: req.method, url: req.originalUrl }, 'Incoming request');
    next();
});

/* Mount the costs router */
const costsRouter = require('./routes/costs');
app.use('/api', costsRouter);

/* Connect to MongoDB then start the server */
const PORT = process.env.PORT || 3003;

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        logger.info('Connected to MongoDB');
        app.listen(PORT, () => {
            logger.info(`Service 3 (costs) running on port ${PORT}`);
        });
    })
    .catch((err) => {
        logger.error({ err }, 'Failed to connect to MongoDB');
        process.exit(1);
    });

module.exports = app;
