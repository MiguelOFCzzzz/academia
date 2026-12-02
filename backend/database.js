const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: 'localhost',
    port: 3307,
    user: 'root',         
    password: 'root',       
    database: 'fitmanager',
    waitForConnections: true,
    connectionLimit: 10
});

pool.getConnection()
    .then(conn => {
        console.log('Conectado ao MySQL (fitmanager) com sucesso!');
        conn.release();
    })
    .catch(err => {
        console.error('Erro ao conectar no MySQL:', err.message);
    });

module.exports = pool;