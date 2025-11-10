const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'Surakshya_Sathi',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Shubham@44',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

async function runMigrations() {
  const client = await pool.connect();
  try {
    console.log('Running database migrations...\n');
    console.log('Database:', process.env.DB_NAME || 'Surakshya_Sathi');
    console.log('Host:', process.env.DB_HOST || 'localhost');

    await client.query('SELECT NOW()');
    console.log('Database connection successful\n');

    console.log('Creating database schema...');
    const initSQL = fs.readFileSync(path.join(__dirname, 'init.sql'), 'utf8');
    
    await client.query(initSQL);
    console.log('Database schema created successfully\n');

    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    console.log('Created tables:');
    tablesResult.rows.forEach(row => {
      console.log(`   ✓ ${row.table_name}`);
    });
    console.log('');

    if (process.env.NODE_ENV !== 'production') {
      console.log('Inserting seed data...');
      try {
        const seedSQL = fs.readFileSync(path.join(__dirname, 'seed_authorities.sql'), 'utf8');
        
        const insertStatements = seedSQL
          .split(';')
          .map(s => s.trim())
          .filter(s => s.length > 0 && !s.startsWith('--'));

        let insertedCount = 0;
        for (const statement of insertStatements) {
          if (statement.trim() && statement.toUpperCase().includes('INSERT')) {
            try {
              await client.query(statement + ';');
              insertedCount++;
            } catch (insertError) {
              if (insertError.code === '23505' || insertError.message.includes('duplicate key')) {
              } else {
                console.warn('Insert warning:', insertError.message);
              }
            }
          }
        }
        
        const policeCount = await client.query("SELECT COUNT(*) FROM authorities WHERE type = 'POLICE'");
        const hospitalCount = await client.query("SELECT COUNT(*) FROM authorities WHERE type = 'HOSPITAL'");
        
        console.log(`Seed data inserted:`);
        console.log(`✓ Police stations: ${policeCount.rows[0].count}`);
        console.log(`✓ Hospitals: ${hospitalCount.rows[0].count}`);
        console.log('');
      } catch (seedError) {
        console.warn(' Seed data warning:', seedError.message);
      }
    }

    console.log('Migrations completed successfully!\n');
    console.log('Database is ready to use!\n');
    
  } catch (error) {
    console.error('\n Migration error occurred!');
    console.error('Error message:', error.message);
    console.error('Error code:', error.code);
    
    if (error.message.includes('does not exist')) {
      console.error('\n Tip: Make sure the database exists. Run: createdb surakshyasathi');
    } else if (error.message.includes('password authentication')) {
      console.error('\n Tip: Check your DATABASE_URL in .env file');
    } else if (error.message.includes('column') && error.message.includes('referenced')) {
      console.error('\n Tip: This might be a foreign key constraint issue. The migration file has been fixed.');
    }
    
    console.error('\nFull error:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations();
