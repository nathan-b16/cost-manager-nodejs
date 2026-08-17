/**
 * Service 2 - Users Microservice
 * Handles:
 *   POST /api/add         - Add a new user
 *   GET  /api/users       - List all users
 *   GET  /api/users/:id   - Get details of a specific user (includes total costs)
 * Connects to MongoDB and exposes user-related endpoints via REST.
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

/* Mount the users router */
const usersRouter = require('./routes/users');
app.use('/api', usersRouter);

/* Connect to MongoDB then start the server */
const PORT = process.env.PORT || 3002;

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        logger.info('Connected to MongoDB');
        app.listen(PORT, () => {
            logger.info(`Service 2 (users) running on port ${PORT}`);
        });
    })
    .catch((err) => {
        logger.error({ err }, 'Failed to connect to MongoDB');
        process.exit(1);
    });

module.exports = app;
