/**
 * Costs router - Service 3
 *
 * POST /api/add      - Add a new cost item to the costs collection.
 * GET  /api/report   - Get a monthly cost report grouped by category,
 *                      implementing the Computed Design Pattern.
 */

'use strict';

const express = require('express');
const router = express.Router();
const Cost = require('../models/cost.model');
const User = require('../models/user.model');
const ComputedReport = require('../models/computedreport.model');
const { logger } = require('../utils/logger');

/* The five supported cost categories in display order */
const CATEGORIES = ['food', 'health', 'housing', 'sport', 'education'];

/* ---------------------------------------------------------------
 * POST /api/add
 * Adds a new cost item to the costs collection.
 * Body params (required): userid (Number), description (String),
 *                         category (String), sum (Number)
 * Body params (optional): date (Date) - defaults to current date/time
 * Returns: the newly created cost document, or an error JSON.
 * --------------------------------------------------------------- */
router.post('/add', async (req, res) => {
    logger.info('POST /api/add (cost) endpoint accessed');

    const { userid, description, category, sum, date } = req.body;

    // Validate all required fields are present
    if (userid === undefined || userid === null) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'userid is required' });
    }
    if (!description) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'description is required' });
    }
    if (!category) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'category is required' });
    }
    if (sum === undefined || sum === null) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'sum is required' });
    }

    // Validate category is one of the allowed values
    if (!CATEGORIES.includes(category)) {
        return res.status(400).json({
            id: 'INVALID_CATEGORY',
            message: `category must be one of: ${CATEGORIES.join(', ')}`,
        });
    }

    // Validate userid is a number
    if (typeof userid !== 'number') {
        return res.status(400).json({ id: 'INVALID_FIELD', message: 'userid must be a number' });
    }

    // Validate sum is a number
    if (typeof sum !== 'number') {
        return res.status(400).json({ id: 'INVALID_FIELD', message: 'sum must be a number' });
    }

    try {
        // Verify the user exists before adding the cost item
        const user = await User.findOne({ id: userid });
        if (!user) {
            return res.status(404).json({
                id: 'USER_NOT_FOUND',
                message: `User with id ${userid} does not exist`,
            });
        }

        // Use provided date or default to now
        const costDate = date ? new Date(date) : new Date();

        // Create and save the new cost document
        const newCost = new Cost({ userid, description, category, sum, date: costDate });
        const savedCost = await newCost.save();

        logger.info({ userid, category, sum }, 'New cost item added successfully');

        // Return the saved document with sum converted from Decimal128 to number
        return res.status(201).json(formatCost(savedCost));
    } catch (err) {
        logger.error({ err }, 'Error adding cost item');
        return res.status(500).json({ id: 'ADD_COST_ERROR', message: err.message });
    }
});

/* ---------------------------------------------------------------
 * GET /api/report
 * Returns a monthly report for a specific user grouped by category.
 * Query params: id (Number), year (Number), month (Number)
 *
 * Implements the Computed Design Pattern:
 * - If the requested month has already passed, the computed report
 *   is looked up in the computedreports collection first.
 * - If not found there, the report is generated from the costs
 *   collection and then saved to computedreports for future requests.
 * - Current and future months are always computed fresh (not cached).
 * --------------------------------------------------------------- */
router.get('/report', async (req, res) => {
    logger.info('GET /api/report endpoint accessed');

    const { id, year, month } = req.query;

    // Validate all required query parameters are present
    if (!id) {
        return res.status(400).json({ id: 'MISSING_PARAM', message: 'id query parameter is required' });
    }
    if (!year) {
        return res.status(400).json({ id: 'MISSING_PARAM', message: 'year query parameter is required' });
    }
    if (!month) {
        return res.status(400).json({ id: 'MISSING_PARAM', message: 'month query parameter is required' });
    }

    // Parse and validate the parameters
    const userid = Number(id);
    const yearNum = Number(year);
    const monthNum = Number(month);

    if (isNaN(userid)) {
        return res.status(400).json({ id: 'INVALID_PARAM', message: 'id must be a number' });
    }
    if (isNaN(yearNum) || yearNum < 1) {
        return res.status(400).json({ id: 'INVALID_PARAM', message: 'year must be a valid number' });
    }
    if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
        return res.status(400).json({ id: 'INVALID_PARAM', message: 'month must be between 1 and 12' });
    }

    try {
        // Verify the user exists
        const user = await User.findOne({ id: userid });
        if (!user) {
            return res.status(404).json({
                id: 'USER_NOT_FOUND',
                message: `User with id ${userid} does not exist`,
            });
        }

        /*
         * Computed Design Pattern:
         * Determine if the requested month has already fully passed.
         * A month is "past" if its last day is before today's date.
         */
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth() + 1; // getMonth() is 0-indexed

        const isPastMonth =
            yearNum < currentYear ||
            (yearNum === currentYear && monthNum < currentMonth);

        // If the month is in the past, check the computed report cache first
        if (isPastMonth) {
            const cached = await ComputedReport.findOne({
                userid,
                year: yearNum,
                month: monthNum,
            });

            if (cached) {
                logger.info({ userid, year: yearNum, month: monthNum }, 'Returning cached computed report');
                return res.status(200).json(cached.reportData);
            }
        }

        // Build the report from the costs collection
        const reportData = await buildReport(userid, yearNum, monthNum);

        /*
         * If the month has passed, save the computed report to the cache
         * so future requests for this same month are served from cache.
         */
        if (isPastMonth) {
            try {
                await ComputedReport.create({
                    userid,
                    year: yearNum,
                    month: monthNum,
                    reportData,
                });
                logger.info({ userid, year: yearNum, month: monthNum }, 'Computed report saved to cache');
            } catch (saveErr) {
                // Duplicate key means another request already saved it — safe to ignore
                if (saveErr.code !== 11000) {
                    logger.warn({ saveErr }, 'Could not save computed report to cache');
                }
            }
        }

        return res.status(200).json(reportData);
    } catch (err) {
        logger.error({ err }, 'Error generating report');
        return res.status(500).json({ id: 'REPORT_ERROR', message: err.message });
    }
});

/* ---------------------------------------------------------------
 * buildReport - Helper function
 * Queries the costs collection for the given user/year/month
 * and returns a report object grouped by category.
 * Each cost item includes: sum, description, day.
 *
 * @param {number} userid
 * @param {number} year
 * @param {number} month
 * @returns {object} report JSON matching the required format
 * --------------------------------------------------------------- */
async function buildReport(userid, year, month) {
    // Calculate the start and end dates for the requested month
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 1); // first day of next month (exclusive)

    // Fetch all costs for this user in the given month
    const costs = await Cost.find({
        userid,
        date: { $gte: startDate, $lt: endDate },
    });

    // Group costs by category
    const grouped = {};
    for (const cat of CATEGORIES) {
        grouped[cat] = [];
    }

    for (const cost of costs) {
        const cat = cost.category;
        if (grouped[cat] !== undefined) {
            grouped[cat].push({
                sum: parseFloat(cost.sum.toString()),
                description: cost.description,
                day: cost.date.getDate(),
            });
        }
    }

    // Build the report object in the required format
    const costsArray = CATEGORIES.map((cat) => ({ [cat]: grouped[cat] }));

    return {
        userid,
        year,
        month,
        costs: costsArray,
    };
}

/* ---------------------------------------------------------------
 * formatCost - Helper to convert a saved cost Mongoose document
 * to a plain object with sum as a regular number (not Decimal128).
 * @param {object} costDoc - Mongoose Cost document
 * @returns {object} plain cost object
 * --------------------------------------------------------------- */
function formatCost(costDoc) {
    const obj = costDoc.toObject();
    // Convert Decimal128 sum to a regular float for JSON serialization
    obj.sum = parseFloat(obj.sum.toString());
    return obj;
}

module.exports = router;
