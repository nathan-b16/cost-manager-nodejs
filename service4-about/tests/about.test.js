/**
 * Unit tests for Service 4 - About/Admin Microservice
 * Tests the GET /api/about endpoint.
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
        Schema: actualMongoose.Schema,
        model: jest.fn().mockReturnValue({}),
    };
});

// Mock the logger utility
jest.mock('../utils/logger', () => ({
    logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
    saveLog: jest.fn(),
}));

const request = require('supertest');
const express = require('express');

/* ---------------------------------------------------------------
 * GET /api/about
 * --------------------------------------------------------------- */
describe('GET /api/about', () => {
    let app;

    beforeEach(() => {
        jest.resetModules();
        jest.clearAllMocks();

        // Re-mock dotenv and logger after reset
        jest.mock('dotenv', () => ({ config: jest.fn() }));
        jest.mock('../utils/logger', () => ({
            logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
            saveLog: jest.fn(),
        }));

        app = express();
        app.use(express.json());
    });

    test('should return 200 with team members from env variables', () => {
        // Arrange: set env variables
        process.env.TEAM_MEMBER_1_FIRST_NAME = 'Moshe';
        process.env.TEAM_MEMBER_1_LAST_NAME = 'Israeli';
        process.env.TEAM_MEMBER_2_FIRST_NAME = 'Yossi';
        process.env.TEAM_MEMBER_2_LAST_NAME = 'Cohen';

        const aboutRouter = require('../routes/about');
        app.use('/api', aboutRouter);

        return request(app)
            .get('/api/about')
            .then((response) => {
                expect(response.status).toBe(200);
                expect(Array.isArray(response.body)).toBe(true);
                expect(response.body.length).toBeGreaterThanOrEqual(1);
                // Each member should only have first_name and last_name
                response.body.forEach((member) => {
                    expect(member).toHaveProperty('first_name');
                    expect(member).toHaveProperty('last_name');
                    // No extra properties like birthday, id, etc.
                    expect(Object.keys(member)).toHaveLength(2);
                });
            });
    });

    test('should return team member with correct names from env', () => {
        process.env.TEAM_MEMBER_1_FIRST_NAME = 'Moshe';
        process.env.TEAM_MEMBER_1_LAST_NAME = 'Israeli';
        delete process.env.TEAM_MEMBER_2_FIRST_NAME;
        delete process.env.TEAM_MEMBER_2_LAST_NAME;

        const aboutRouter = require('../routes/about');
        app.use('/api', aboutRouter);

        return request(app)
            .get('/api/about')
            .then((response) => {
                expect(response.status).toBe(200);
                const member = response.body[0];
                expect(member.first_name).toBe('Moshe');
                expect(member.last_name).toBe('Israeli');
            });
    });

    test('should return fallback hardcoded team when no env vars are set', () => {
        // Remove all team env vars
        delete process.env.TEAM_MEMBER_1_FIRST_NAME;
        delete process.env.TEAM_MEMBER_1_LAST_NAME;
        delete process.env.TEAM_MEMBER_2_FIRST_NAME;
        delete process.env.TEAM_MEMBER_2_LAST_NAME;

        const aboutRouter = require('../routes/about');
        app.use('/api', aboutRouter);

        return request(app)
            .get('/api/about')
            .then((response) => {
                expect(response.status).toBe(200);
                expect(Array.isArray(response.body)).toBe(true);
                expect(response.body.length).toBeGreaterThan(0);
            });
    });

    test('should return JSON content-type', () => {
        process.env.TEAM_MEMBER_1_FIRST_NAME = 'Moshe';
        process.env.TEAM_MEMBER_1_LAST_NAME = 'Israeli';

        const aboutRouter = require('../routes/about');
        app.use('/api', aboutRouter);

        return request(app)
            .get('/api/about')
            .then((response) => {
                expect(response.headers['content-type']).toMatch(/json/);
            });
    });

    test('should not include extra user fields (no id, birthday, total)', () => {
        process.env.TEAM_MEMBER_1_FIRST_NAME = 'Moshe';
        process.env.TEAM_MEMBER_1_LAST_NAME = 'Israeli';

        const aboutRouter = require('../routes/about');
        app.use('/api', aboutRouter);

        return request(app)
            .get('/api/about')
            .then((response) => {
                expect(response.status).toBe(200);
                response.body.forEach((member) => {
                    expect(member).not.toHaveProperty('id');
                    expect(member).not.toHaveProperty('birthday');
                    expect(member).not.toHaveProperty('total');
                });
            });
    });
});
