/**
 * Unit tests for Service 3 - Costs Microservice
 * Tests all endpoints:
 *   POST /api/add    - Add a new cost item
 *   GET  /api/report - Get monthly cost report (Computed Design Pattern)
 * Mongoose is mocked so no real database connection is needed.
 */

'use strict';

// Mock dotenv before anything else loads
jest.mock('dotenv', () => ({ config: jest.fn() }));

// Mock mongoose to prevent actual DB connections
jest.mock('mongoose', () => {
    const actualMongoose = jest.requireActual('mongoose');
    return {
        ...actualMongoose,
        connect: jest.fn().mockResolvedValue(true),
        connection: { db: { collection: jest.fn() } },
        Schema: actualMongoose.Schema,
        model: jest.fn().mockReturnValue({}),
    };
});

// Mock the Cost model
jest.mock('../models/cost.model', () => {
    const MockCost = jest.fn().mockImplementation((data) => ({
        ...data,
        save: jest.fn(),
        toObject: jest.fn().mockReturnValue({ ...data, sum: { toString: () => String(data.sum) } }),
    }));
    MockCost.find = jest.fn();
    return MockCost;
});

// Mock the User model
jest.mock('../models/user.model', () => ({
    findOne: jest.fn(),
}));

// Mock the ComputedReport model
jest.mock('../models/computedreport.model', () => ({
    findOne: jest.fn(),
    create: jest.fn(),
}));

// Mock the logger utility
jest.mock('../utils/logger', () => ({
    logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
    saveLog: jest.fn(),
}));

const request = require('supertest');
const express = require('express');
const costsRouter = require('../routes/costs');
const Cost = require('../models/cost.model');
const User = require('../models/user.model');
const ComputedReport = require('../models/computedreport.model');

/* Build a minimal Express app for testing */
const app = express();
app.use(express.json());
app.use('/api', costsRouter);

/* ---------------------------------------------------------------
 * POST /api/add - Add a new cost item
 * --------------------------------------------------------------- */
describe('POST /api/add (cost)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 201 and the created cost when valid data is provided', async () => {
        // Arrange
        User.findOne.mockResolvedValue({ id: 123123, first_name: 'mosh' });
        const mockSavedCost = {
            userid: 123123,
            description: 'milk',
            category: 'food',
            sum: { toString: () => '8' },
            date: new Date('2026-08-01'),
            toObject: jest.fn().mockReturnValue({
                userid: 123123,
                description: 'milk',
                category: 'food',
                sum: { toString: () => '8' },
                date: new Date('2026-08-01'),
            }),
        };
        Cost.mockImplementation(() => ({ save: jest.fn().mockResolvedValue(mockSavedCost) }));

        // Act
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 123123, description: 'milk', category: 'food', sum: 8 });

        // Assert
        expect(response.status).toBe(201);
    });

    test('should return 400 when userid is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ description: 'milk', category: 'food', sum: 8 });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('userid');
    });

    test('should return 400 when description is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, category: 'food', sum: 8 });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('description');
    });

    test('should return 400 when category is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, description: 'milk', sum: 8 });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('category');
    });

    test('should return 400 when sum is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, description: 'milk', category: 'food' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('sum');
    });

    test('should return 400 when category is invalid', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, description: 'milk', category: 'invalid_cat', sum: 8 });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_CATEGORY');
    });

    test('should return 400 when userid is not a number', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 'abc', description: 'milk', category: 'food', sum: 8 });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_FIELD');
    });

    test('should return 400 when sum is not a number', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, description: 'milk', category: 'food', sum: 'abc' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_FIELD');
    });

    test('should return 404 when user does not exist', async () => {
        User.findOne.mockResolvedValue(null);

        const response = await request(app)
            .post('/api/add')
            .send({ userid: 999, description: 'milk', category: 'food', sum: 8 });

        expect(response.status).toBe(404);
        expect(response.body).toHaveProperty('id', 'USER_NOT_FOUND');
    });

    test('should return 500 when DB throws an error', async () => {
        User.findOne.mockRejectedValue(new Error('DB failure'));

        const response = await request(app)
            .post('/api/add')
            .send({ userid: 1, description: 'milk', category: 'food', sum: 8 });

        expect(response.status).toBe(500);
        expect(response.body).toHaveProperty('id', 'ADD_COST_ERROR');
    });
});

/* ---------------------------------------------------------------
 * GET /api/report - Monthly cost report
 * --------------------------------------------------------------- */
describe('GET /api/report', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 400 when id is missing', async () => {
        const response = await request(app).get('/api/report?year=2026&month=1');

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_PARAM');
        expect(response.body.message).toContain('id');
    });

    test('should return 400 when year is missing', async () => {
        const response = await request(app).get('/api/report?id=123123&month=1');

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_PARAM');
        expect(response.body.message).toContain('year');
    });

    test('should return 400 when month is missing', async () => {
        const response = await request(app).get('/api/report?id=123123&year=2026');

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_PARAM');
        expect(response.body.message).toContain('month');
    });

    test('should return 400 when month is out of range', async () => {
        const response = await request(app).get('/api/report?id=123123&year=2026&month=13');

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_PARAM');
    });

    test('should return 404 when user does not exist', async () => {
        User.findOne.mockResolvedValue(null);

        const response = await request(app).get('/api/report?id=999&year=2026&month=1');

        expect(response.status).toBe(404);
        expect(response.body).toHaveProperty('id', 'USER_NOT_FOUND');
    });

    test('should return 200 with report grouped by category for current month', async () => {
        // Arrange: user exists, no costs
        User.findOne.mockResolvedValue({ id: 123123 });
        ComputedReport.findOne.mockResolvedValue(null);
        Cost.find.mockResolvedValue([]);

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;

        // Act
        const response = await request(app)
            .get(`/api/report?id=123123&year=${year}&month=${month}`);

        // Assert
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('userid', 123123);
        expect(response.body).toHaveProperty('year', year);
        expect(response.body).toHaveProperty('month', month);
        expect(Array.isArray(response.body.costs)).toBe(true);
        expect(response.body.costs).toHaveLength(5); // all 5 categories present
    });

    test('should return cached report for a past month if it exists', async () => {
        // Arrange: past month report is cached
        const cachedReport = {
            userid: 123123, year: 2025, month: 1,
            costs: [
                { food: [] }, { health: [] }, { housing: [] }, { sport: [] }, { education: [] },
            ],
        };
        User.findOne.mockResolvedValue({ id: 123123 });
        ComputedReport.findOne.mockResolvedValue({ reportData: cachedReport });

        // Act
        const response = await request(app)
            .get('/api/report?id=123123&year=2025&month=1');

        // Assert
        expect(response.status).toBe(200);
        expect(response.body).toEqual(cachedReport);
        // Cost.find should NOT have been called because we used the cache
        expect(Cost.find).not.toHaveBeenCalled();
    });

    test('should compute and cache report for a past month with no cached version', async () => {
        // Arrange
        User.findOne.mockResolvedValue({ id: 123123 });
        ComputedReport.findOne.mockResolvedValue(null); // no cache
        ComputedReport.create.mockResolvedValue({});
        Cost.find.mockResolvedValue([
            {
                userid: 123123,
                description: 'choco',
                category: 'food',
                sum: { toString: () => '12' },
                date: new Date('2025-01-17'),
            },
        ]);

        // Act
        const response = await request(app)
            .get('/api/report?id=123123&year=2025&month=1');

        // Assert
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('userid', 123123);
        expect(response.body).toHaveProperty('year', 2025);
        expect(response.body).toHaveProperty('month', 1);
        // Report should have been cached
        expect(ComputedReport.create).toHaveBeenCalled();
        // Food category should contain the choco entry
        const foodCategory = response.body.costs.find((c) => c.food !== undefined);
        expect(foodCategory.food).toHaveLength(1);
        expect(foodCategory.food[0]).toMatchObject({ description: 'choco', day: 17 });
    });

    test('should return all 5 categories even when some have no costs', async () => {
        // Arrange
        User.findOne.mockResolvedValue({ id: 123123 });
        ComputedReport.findOne.mockResolvedValue(null);
        ComputedReport.create.mockResolvedValue({});
        Cost.find.mockResolvedValue([]);

        // Act
        const response = await request(app)
            .get('/api/report?id=123123&year=2025&month=6');

        // Assert
        expect(response.status).toBe(200);
        const categories = response.body.costs.map((c) => Object.keys(c)[0]);
        expect(categories).toContain('food');
        expect(categories).toContain('health');
        expect(categories).toContain('housing');
        expect(categories).toContain('sport');
        expect(categories).toContain('education');
    });
});
