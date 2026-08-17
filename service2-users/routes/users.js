/**
 * Users router - Service 2
 *
 * POST /api/add           - Add a new user to the users collection.
 * GET  /api/users         - Return all users.
 * GET  /api/users/:id     - Return a specific user with their total costs sum.
 */

'use strict';

const express = require('express');
const router = express.Router();
const User = require('../models/user.model');
const { logger } = require('../utils/logger');

/* ---------------------------------------------------------------
 * POST /api/add
 * Adds a new user to the users collection.
 * Body params: id (Number), first_name (String), last_name (String), birthday (Date)
 * Returns: the newly created user document, or an error JSON.
 * --------------------------------------------------------------- */
router.post('/add', async (req, res) => {
    logger.info('POST /api/add (user) endpoint accessed');

    const { id, first_name, last_name, birthday } = req.body;

    // Validate that all required fields are present
    if (id === undefined || id === null) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'id is required' });
    }
    if (!first_name) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'first_name is required' });
    }
    if (!last_name) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'last_name is required' });
    }
    if (!birthday) {
        return res.status(400).json({ id: 'MISSING_FIELD', message: 'birthday is required' });
    }

    // Validate that id is a number
    if (typeof id !== 'number') {
        return res.status(400).json({ id: 'INVALID_FIELD', message: 'id must be a number' });
    }

    try {
        // Check if a user with this id already exists
        const existing = await User.findOne({ id });
        if (existing) {
            return res.status(409).json({
                id: 'USER_ALREADY_EXISTS',
                message: `A user with id ${id} already exists`,
            });
        }

        // Create and save the new user document
        const newUser = new User({ id, first_name, last_name, birthday });
        const savedUser = await newUser.save();

        logger.info({ userId: id }, 'New user added successfully');
        return res.status(201).json(savedUser);
    } catch (err) {
        logger.error({ err }, 'Error adding user');
        // Handle MongoDB duplicate key error (race condition safety)
        if (err.code === 11000) {
            return res.status(409).json({
                id: 'USER_ALREADY_EXISTS',
                message: `A user with id ${id} already exists`,
            });
        }
        return res.status(500).json({ id: 'ADD_USER_ERROR', message: err.message });
    }
});

/* ---------------------------------------------------------------
 * GET /api/users
 * Returns all user documents from the users collection.
 * --------------------------------------------------------------- */
router.get('/users', async (req, res) => {
    logger.info('GET /api/users endpoint accessed');
    try {
        // Retrieve all users
        const users = await User.find({});
        return res.status(200).json(users);
    } catch (err) {
        logger.error({ err }, 'Error fetching users');
        return res.status(500).json({ id: 'GET_USERS_ERROR', message: err.message });
    }
});

/* ---------------------------------------------------------------
 * GET /api/users/:id
 * Returns a specific user by their numeric id, along with their
 * total costs sum (sum of all cost items for this user).
 * The user ID is passed as a URL parameter.
 * --------------------------------------------------------------- */
router.get('/users/:id', async (req, res) => {
    logger.info({ userId: req.params.id }, 'GET /api/users/:id endpoint accessed');

    // Parse the id from the URL parameter
    const userId = Number(req.params.id);

    // Validate that the id is a valid number
    if (isNaN(userId)) {
        return res.status(400).json({ id: 'INVALID_ID', message: 'User id must be a number' });
    }

    try {
        // Find the user by their numeric id field (not MongoDB _id)
        const user = await User.findOne({ id: userId });
        if (!user) {
            return res.status(404).json({
                id: 'USER_NOT_FOUND',
                message: `User with id ${userId} not found`,
            });
        }

        /*
         * Calculate the total costs for this user.
         * We use the mongoose connection to query the costs collection directly,
         * so this service remains self-contained without calling the costs service.
         */
        const mongoose = require('mongoose');
        let total = 0;

        // Only query costs if the costs collection is accessible via this connection
        try {
            const costCollection = mongoose.connection.db.collection('costs');
            const result = await costCollection
                .aggregate([
                    { $match: { userid: userId } },
                    {
                        $group: {
                            _id: null,
                            totalSum: { $sum: { $toDouble: '$sum' } },
                        },
                    },
                ])
                .toArray();

            if (result.length > 0) {
                total = result[0].totalSum;
            }
        } catch (aggErr) {
            // If costs collection doesn't exist yet, total stays 0
            logger.warn({ aggErr }, 'Could not aggregate costs for user (may be empty)');
        }

        // Return the user details with their total costs
        return res.status(200).json({
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            total,
        });
    } catch (err) {
        logger.error({ err }, 'Error fetching user details');
        return res.status(500).json({ id: 'GET_USER_ERROR', message: err.message });
    }
});

module.exports = router;
