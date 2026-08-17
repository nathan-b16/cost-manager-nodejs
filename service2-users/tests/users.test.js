/**
 * Unit tests for Service 2 - Users Microservice
 * Tests all three endpoints:
 *   POST /api/add       - Add a new user
 *   GET  /api/users     - List all users
 *   GET  /api/users/:id - Get specific user with total costs
 * Mongoose is mocked so no real database connection is needed.
 */

'use strict';

// Mock dotenv before anything else loads
jest.mock('dotenv', () => ({ config: jest.fn() }));

// Mock mongoose to prevent actual DB connections
jest.mock('mongoose', () => {
    const actualMongoose = jest.requireActual('mongoose');
    const mockAggregateCursor = {
        toArray: jest.fn().mockResolvedValue([]),
    };
    const mockCollection = {
        aggregate: jest.fn().mockReturnValue(mockAggregateCursor),
    };
    return {
        ...actualMongoose,
        connect: jest.fn().mockResolvedValue(true),
        connection: {
            db: {
                collection: jest.fn().mockReturnValue(mockCollection),
            },
        },
        Schema: actualMongoose.Schema,
        model: jest.fn().mockReturnValue({}),
    };
});

// Mock the User model
jest.mock('../models/user.model', () => ({
    findOne: jest.fn(),
    find: jest.fn(),
}));

// Mock the logger utility
jest.mock('../utils/logger', () => ({
    logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
    saveLog: jest.fn(),
}));

const request = require('supertest');
const express = require('express');
const usersRouter = require('../routes/users');
const User = require('../models/user.model');

/* Build a minimal Express app for testing */
const app = express();
app.use(express.json());
app.use('/api', usersRouter);

/* ---------------------------------------------------------------
 * POST /api/add - Add a new user
 * --------------------------------------------------------------- */
describe('POST /api/add (user)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 201 and the created user when valid data is provided', async () => {
        // Arrange
        User.findOne.mockResolvedValue(null); // No existing user
        const savedUser = {
            id: 123123,
            first_name: 'mosh',
            last_name: 'israeli',
            birthday: '1990-01-01T00:00:00.000Z',
            save: jest.fn().mockResolvedValue({
                id: 123123,
                first_name: 'mosh',
                last_name: 'israeli',
                birthday: '1990-01-01T00:00:00.000Z',
            }),
        };

        // Mock the User constructor
        const User = require('../models/user.model');
        User.mockImplementation = jest.fn();

        // Re-mock to act as constructor
        const mockSave = jest.fn().mockResolvedValue(savedUser);
        jest.doMock('../models/user.model', () => {
            const MockUser = jest.fn().mockImplementation(() => ({ save: mockSave }));
            MockUser.findOne = jest.fn().mockResolvedValue(null);
            MockUser.find = jest.fn();
            return MockUser;
        });

        // Act
        const response = await request(app)
            .post('/api/add')
            .send({ id: 123123, first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' });

        // Assert: user creation was attempted
        expect(response.status).toBe(201);
    });

    test('should return 400 when id is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('id');
    });

    test('should return 400 when first_name is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ id: 1, last_name: 'israeli', birthday: '1990-01-01' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('first_name');
    });

    test('should return 400 when last_name is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ id: 1, first_name: 'mosh', birthday: '1990-01-01' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('last_name');
    });

    test('should return 400 when birthday is missing', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ id: 1, first_name: 'mosh', last_name: 'israeli' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'MISSING_FIELD');
        expect(response.body.message).toContain('birthday');
    });

    test('should return 400 when id is not a number', async () => {
        const response = await request(app)
            .post('/api/add')
            .send({ id: 'abc', first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' });

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_FIELD');
    });

    test('should return 409 when a user with the same id already exists', async () => {
        // Arrange: simulate an existing user
        User.findOne.mockResolvedValue({ id: 1, first_name: 'existing' });

        const response = await request(app)
            .post('/api/add')
            .send({ id: 1, first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' });

        expect(response.status).toBe(409);
        expect(response.body).toHaveProperty('id', 'USER_ALREADY_EXISTS');
    });

    test('should return 500 when DB throws an error', async () => {
        // Arrange
        User.findOne.mockRejectedValue(new Error('DB error'));

        const response = await request(app)
            .post('/api/add')
            .send({ id: 1, first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' });

        expect(response.status).toBe(500);
        expect(response.body).toHaveProperty('id', 'ADD_USER_ERROR');
    });
});

/* ---------------------------------------------------------------
 * GET /api/users - List all users
 * --------------------------------------------------------------- */
describe('GET /api/users', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 200 and array of users', async () => {
        const mockUsers = [
            { id: 1, first_name: 'mosh', last_name: 'israeli', birthday: '1990-01-01' },
        ];
        User.find.mockResolvedValue(mockUsers);

        const response = await request(app).get('/api/users');

        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body).toHaveLength(1);
    });

    test('should return 200 and empty array when no users exist', async () => {
        User.find.mockResolvedValue([]);

        const response = await request(app).get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('should return 500 when DB throws an error', async () => {
        User.find.mockRejectedValue(new Error('DB failure'));

        const response = await request(app).get('/api/users');

        expect(response.status).toBe(500);
        expect(response.body).toHaveProperty('id', 'GET_USERS_ERROR');
    });
});

/* ---------------------------------------------------------------
 * GET /api/users/:id - Get specific user with total costs
 * --------------------------------------------------------------- */
describe('GET /api/users/:id', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should return 200 with user details and total when user exists', async () => {
        const mockUser = { id: 123123, first_name: 'mosh', last_name: 'israeli' };
        User.findOne.mockResolvedValue(mockUser);

        const response = await request(app).get('/api/users/123123');

        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('id', 123123);
        expect(response.body).toHaveProperty('first_name', 'mosh');
        expect(response.body).toHaveProperty('last_name', 'israeli');
        expect(response.body).toHaveProperty('total');
    });

    test('should return 404 when user does not exist', async () => {
        User.findOne.mockResolvedValue(null);

        const response = await request(app).get('/api/users/999');

        expect(response.status).toBe(404);
        expect(response.body).toHaveProperty('id', 'USER_NOT_FOUND');
    });

    test('should return 400 when id is not a number', async () => {
        const response = await request(app).get('/api/users/notanumber');

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('id', 'INVALID_ID');
    });

    test('should return 500 when DB throws an error', async () => {
        User.findOne.mockRejectedValue(new Error('DB error'));

        const response = await request(app).get('/api/users/1');

        expect(response.status).toBe(500);
        expect(response.body).toHaveProperty('id', 'GET_USER_ERROR');
    });
});
