/**
 * User model - Mongoose schema for the users collection.
 * Stores user documents with id, first_name, last_name, and birthday.
 */

'use strict';

const mongoose = require('mongoose');

/* Schema definition for a user document */
const userSchema = new mongoose.Schema({
    // Custom numeric user ID (different from MongoDB _id)
    id: {
        type: Number,
        required: true,
        unique: true,
    },
    // First name of the user
    first_name: {
        type: String,
        required: true,
    },
    // Last name of the user
    last_name: {
        type: String,
        required: true,
    },
    // Date of birth of the user
    birthday: {
        type: Date,
        required: true,
    },
});

module.exports = mongoose.model('User', userSchema);
