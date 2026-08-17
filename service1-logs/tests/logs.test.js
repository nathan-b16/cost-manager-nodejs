/**
 * Unit tests for Service 1 - Logs Microservice
 * Tests the GET /api/logs endpoint.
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

// Mock the Log model
jest.mock('../models/log.model', () => ({
    find: jest.fn(),
}));

// Mock the logger utility so no DB writes happen during tests
jest.mock('../utils/logger', () => ({
    logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
    saveLog: jest.fn(),
}));

const request = require('supertest');
const express = require('express');
const logsRouter = require('../routes/logs');
const Log = require('../models/log.model');

/* Build a minimal Express app for testing (no DB connection) */
const app = express();
app.use(express.json());
app.use('/api', logsRouter);

/* ---------------------------------------------------------------
 * GET /api/logs
 * --------------------------------------------------------------- */
describe('GET /api/logs', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 200 and an array of log documents', async () => {
        // Arrange: mock the DB to return sample log data
        const mockLogs = [
            { method: 'GET', url: '/api/logs', status: 200, timestamp: new Date(), message: 'test' },
            { method: 'POST', url: '/api/add', status: 201, timestamp: new Date(), message: 'test' },
        ];
        Log.find.mockResolvedValue(mockLogs);

        // Act
        const response = await request(app).get('/api/logs');

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body).toHaveLength(2);
        expect(Log.find).toHaveBeenCalledWith({});
    });

    test('should return 200 and an empty array when no logs exist', async () => {
        // Arrange
        Log.find.mockResolvedValue([]);

        // Act
        const response = await request(app).get('/api/logs');

        // Assert
        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('should return 500 with error JSON when DB throws an error', async () => {
        // Arrange: simulate a database failure
        Log.find.mockRejectedValue(new Error('DB connection failed'));

        // Act
        const response = await request(app).get('/api/logs');

        // Assert
        expect(response.status).toBe(500);
        expect(response.body).toHaveProperty('id', 'GET_LOGS_ERROR');
        expect(response.body).toHaveProperty('message', 'DB connection failed');
    });
});
