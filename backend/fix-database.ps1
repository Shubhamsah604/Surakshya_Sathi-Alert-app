Write-Host "========================================"
Write-Host "SurakshyaSathi Database Setup"
Write-Host "========================================"
Write-Host ""

Write-Host "Step 1: Checking PostgreSQL installation..."
try {
    $psqlVersion = & psql --version 2>&1
    Write-Host "PostgreSQL found: $psqlVersion"
} catch {
    Write-Host "PostgreSQL not found in PATH"
    Write-Host "Please install PostgreSQL or add it to your PATH"
    exit 1
}

Write-Host ""
Write-Host "Step 2: Please provide your PostgreSQL credentials"
Write-Host ""

$dbUser = Read-Host "PostgreSQL username (default: postgres)"
if ([string]::IsNullOrWhiteSpace($dbUser)) { $dbUser = "postgres" }

$dbPassword = Read-Host "PostgreSQL password" -AsSecureString
$dbPasswordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($dbPassword))

$dbHost = Read-Host "PostgreSQL host (default: localhost)"
if ([string]::IsNullOrWhiteSpace($dbHost)) { $dbHost = "localhost" }

$dbPort = Read-Host "PostgreSQL port (default: 5432)"
if ([string]::IsNullOrWhiteSpace($dbPort)) { $dbPort = "5432" }

Write-Host ""
Write-Host "Step 3: Updating .env file..."
$envContent = @"
DATABASE_URL=postgresql://$dbUser`:$dbPasswordPlain@$dbHost`:$dbPort/surakshyasathi
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:4000
JWT_SECRET=$(New-Guid).ToString().Replace('-','')+$(New-Guid).ToString().Replace('-','')
JWT_EXPIRES_IN=7d
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
AUTHORITY_API_KEY=$(New-Guid).ToString()
"@

$envContent | Out-File -FilePath ".env" -Encoding utf8 -NoNewline
Write-Host ".env file updated"

Write-Host ""
Write-Host "Step 4: Testing database connection..."
$env:DATABASE_URL = "postgresql://$dbUser`:$dbPasswordPlain@$dbHost`:$dbPort/surakshyasathi"

$testScript = @"
const {Pool} = require('pg');
const pool = new Pool({connectionString: process.env.DATABASE_URL});
pool.query('SELECT NOW()').then(() => {
    console.log('Database connection successful');
    process.exit(0);
}).catch((err) => {
    console.log('Database connection failed:', err.message);
    process.exit(1);
});
"@

$testScript | Out-File -FilePath "test-db.js" -Encoding utf8
node test-db.js
$testResult = $LASTEXITCODE
Remove-Item "test-db.js" -ErrorAction SilentlyContinue

if ($testResult -eq 0) {
    Write-Host ""
    Write-Host "Step 5: Running database migrations..."
    npm run migrate
    Write-Host ""
    Write-Host "......................"
    Write-Host " Setup complete!"
    Write-Host "...................."
} else {
    Write-Host ""
    Write-Host " Database connection failed. Please:"
    Write-Host "  1. Make sure PostgreSQL is running"
    Write-Host "  2. Create the database: CREATE DATABASE surakshyasathi;"
    Write-Host "  3. Verify your credentials are correct"
    Write-Host ""
}

