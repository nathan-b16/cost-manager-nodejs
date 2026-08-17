/**
 * Service 4 - About/Admin Microservice
 * Handles: GET /api/about
 * Returns the details of the development team members.
 * Team member names are read from the .env file (not stored in the database).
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

/* Mount the about router */
const aboutRouter = require('./routes/about');
app.use('/api', aboutRouter);

/* Connect to MongoDB then start the server */
const PORT = process.env.PORT || 3004;

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        logger.info('Connected to MongoDB');
        app.listen(PORT, () => {
            logger.info(`Service 4 (about) running on port ${PORT}`);
        });
    })
    .catch((err) => {
        logger.error({ err }, 'Failed to connect to MongoDB');
        process.exit(1);
    });

module.exports = app;
