/**
 * ComputedReport model - Mongoose schema for caching monthly reports.
 * Implements the Computed Design Pattern:
 * When a report for a past month is generated, it is saved here so
 * future requests for the same month/year/user return the cached result
 * without re-querying the costs collection.
 *
 * /* Computed Design Pattern explanation:
 *    Instead of recalculating a monthly report on every request, we compute
 *    it once (when the month has passed) and store the result. Subsequent
 *    requests for that same month/user/year read from this cache collection,
 *    improving performance and consistency.
 * */
 */

'use strict';

const mongoose = require('mongoose');

/* Schema for a cached (computed) monthly report */
const computedReportSchema = new mongoose.Schema({
    // The numeric user ID for whom this report belongs
    userid: {
        type: Number,
        required: true,
    },
    // The year of the report
    year: {
        type: Number,
        required: true,
    },
    // The month of the report (1-12)
    month: {
        type: Number,
        required: true,
    },
    // The full computed report data stored as a JSON object
    reportData: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
    },
});

/* Compound index to ensure uniqueness per user/year/month */
computedReportSchema.index({ userid: 1, year: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('ComputedReport', computedReportSchema);
