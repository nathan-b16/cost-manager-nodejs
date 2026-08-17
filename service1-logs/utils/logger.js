/**
 * Logger utility using Pino.
 * Creates a Pino logger instance and provides a function to
 * persist log entries to the MongoDB logs collection.
 */

'use strict';

const pino = require('pino');
const Log = require('../models/log.model');

/* Create Pino logger instance with pretty output in development */
const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
});

/**
 * Saves a log entry to the MongoDB logs collection.
 * @param {string} method - HTTP method (GET, POST, etc.)
 * @param {string} url - Request URL
 * @param {number} status - HTTP response status code
 * @param {string} message - Optional descriptive message
 * @returns {Promise<void>}
 */
async function saveLog(method, url, status, message) {
    try {
        // Create and persist log document
        const logEntry = new Log({ method, url, status, message });
        await logEntry.save();
    } catch (err) {
        // Log persistence errors should not crash the server
        logger.error({ err }, 'Failed to save log entry to database');
    }
}

module.exports = { logger, saveLog };
