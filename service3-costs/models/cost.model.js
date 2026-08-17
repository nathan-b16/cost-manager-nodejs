/**
 * Cost model - Mongoose schema for the costs collection.
 * Stores cost items with description, category, userid, sum, and date.
 */

'use strict';

const mongoose = require('mongoose');

/* Supported cost categories */
const CATEGORIES = ['food', 'health', 'housing', 'sport', 'education'];

/* Schema definition for a cost document */
const costSchema = new mongoose.Schema({
    // A textual description of the cost item
    description: {
        type: String,
        required: true,
    },
    // Category of the cost - must be one of the allowed values
    category: {
        type: String,
        required: true,
        enum: CATEGORIES,
    },
    // The numeric ID of the user who owns this cost item
    userid: {
        type: Number,
        required: true,
    },
    // The monetary amount of the cost
    sum: {
        type: mongoose.Schema.Types.Decimal128,
        required: true,
    },
    // The date/time the cost item was created
    date: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Cost', costSchema);
