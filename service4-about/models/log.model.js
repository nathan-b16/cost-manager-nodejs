/**
 * Log model - Mongoose schema for the logs collection.
 * Shared across services to allow each service to write log entries.
 */

'use strict';

const mongoose = require('mongoose');

/* Schema definition for a log document */
const logSchema = new mongoose.Schema({
    // The HTTP method of the request (GET, POST, etc.)
    method: {
        type: String,
        required: true,
    },
    // The URL path that was accessed
    url: {
        type: String,
        required: true,
    },
    // HTTP status code returned
    status: {
        type: Number,
    },
    // Timestamp of when the request was received
    timestamp: {
        type: Date,
        default: Date.now,
    },
    // Optional message or description
    message: {
        type: String,
    },
});

module.exports = mongoose.model('Log', logSchema);
