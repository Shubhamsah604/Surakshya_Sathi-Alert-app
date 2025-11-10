const { Pool } = require('pg');
require('dotenv').config();

async function createDatabase() {
  const adminPool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'Shubham@44',
  });

  const dbName = process.env.DB_NAME || 'Surakshya_Sathi';

  try {
    console.log('Checking if database exists...');
    
    const result = await adminPool.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName]
    );

    if (result.rows.length > 0) {
      console.log(`Database "${dbName}" already exists`);
    } else {
      console.log(`Creating database "${dbName}"...`);
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Database "${dbName}" created successfully!`);
    }

    await adminPool.end();
    
    console.log('Testing connection to the new database...');
    const testPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: dbName,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'Shubham@44',
    });

    await testPool.query('SELECT NOW()');
    console.log('Connection to database successful!');
    await testPool.end();

    console.log('\nDatabase setup complete!');
    console.log(' Next step: Run "npm run migrate" to create tables\n');
  } catch (error) {
    console.error('Error:', error.message);
    if (error.message.includes('password authentication')) {
      console.error('Check your DB_PASSWORD in .env file');
    }
    process.exit(1);
  }
}

createDatabase();

