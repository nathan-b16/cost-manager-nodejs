/**
 * About router - Service 4
 *
 * GET /api/about - Returns the first and last names of the development
 *                  team members. Names are read from environment variables,
 *                  not stored in the database, per project requirements.
 */

'use strict';

const express = require('express');
const router = express.Router();
const { logger } = require('../utils/logger');

/* ---------------------------------------------------------------
 * GET /api/about
 * Returns a JSON array describing the development team members.
 * Each member object contains first_name and last_name only.
 * Names are sourced from the .env file or hardcoded as fallback.
 * --------------------------------------------------------------- */
router.get('/about', (req, res) => {
    logger.info('GET /api/about endpoint accessed');

    try {
        /*
         * Build the team members array from environment variables.
         * This approach allows names to be configured without changing code.
         * Names are NOT stored in the database (per project requirements).
         */
        const team = [];

        // Collect team members dynamically from numbered env variables
        let i = 1;
        while (
            process.env[`TEAM_MEMBER_${i}_FIRST_NAME`] &&
            process.env[`TEAM_MEMBER_${i}_LAST_NAME`]
        ) {
            team.push({
                first_name: process.env[`TEAM_MEMBER_${i}_FIRST_NAME`],
                last_name: process.env[`TEAM_MEMBER_${i}_LAST_NAME`],
            });
            i++;
        }

        // Fallback: if no env vars are defined, use hardcoded defaults
        if (team.length === 0) {
            team.push(
                { first_name: 'Moshe', last_name: 'Israeli' },
                { first_name: 'Yossi', last_name: 'Cohen' }
            );
        }

        return res.status(200).json(team);
    } catch (err) {
        logger.error({ err }, 'Error fetching about information');
        return res.status(500).json({ id: 'GET_ABOUT_ERROR', message: err.message });
    }
});

module.exports = router;
