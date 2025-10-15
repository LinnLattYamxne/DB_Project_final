// db.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: 'localhost',       // change if needed
    user: 'root',            // change to your MySQL user
    password: 'LinnLatt_Apple2025',// change to your MySQL password
    database: 'db_for_project',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool;
