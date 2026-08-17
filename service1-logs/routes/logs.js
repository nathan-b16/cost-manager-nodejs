/**
 * Logs router - Service 1
 * GET /api/logs - Returns all log documents from the logs collection.
 */

'use strict';

const express = require('express');
const router = express.Router();
const Log = require('../models/log.model');
const { logger } = require('../utils/logger');

/**
 * GET /api/logs
 * Returns all log entries stored in the database.
 * Response: JSON array of log documents.
 */
router.get('/logs', async (req, res) => {
    logger.info('GET /api/logs endpoint accessed');
    try {
        // Retrieve all log documents from the collection
        const logs = await Log.find({});
        return res.status(200).json(logs);
    } catch (err) {
        logger.error({ err }, 'Error fetching logs');
        return res.status(500).json({ id: 'GET_LOGS_ERROR', message: err.message });
    }
});

module.exports = router;
