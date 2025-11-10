Write-Host "......................"
Write-Host "Fixing .env File"
Write-Host ".................."
Write-Host ""

$envPath = Join-Path $PSScriptRoot ".env"

if (-not (Test-Path $envPath)) {
    Write-Host ".env file not found. Creating new one..."
    New-Item -Path $envPath -ItemType File | Out-Null
}

$existingContent = @()
if (Test-Path $envPath) {
    $existingContent = Get-Content $envPath
}

$requiredVars = @{
    "DB_HOST" = "localhost"
    "DB_PORT" = "5432"
    "DB_NAME" = "Surakshya_Sathi"
    "DB_USER" = "postgres"
    "DB_PASSWORD" = "Shubham@44"
    "PORT" = "4000"
    "NODE_ENV" = "development"
    "FRONTEND_URL" = "http://localhost:4000"
    "JWT_SECRET" = "your-super-secret-jwt-key-change-this-in-production"
    "JWT_EXPIRES_IN" = "7d"
    "EMAIL_USER" = "your-email@outlook.com"
    "EMAIL_PASS" = "your-outlook-password"
    "AUTHORITY_API_KEY" = "your-authority-api-key-change-this"
}

$existingVars = @{}
foreach ($line in $existingContent) {
    $line = $line.Trim()
    if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $parts = $line.Split("=", 2)
        if ($parts.Length -eq 2) {
            $key = $parts[0].Trim()
            $value = $parts[1].Trim()
            $existingVars[$key] = $value
        }
    }
}

$newContent = @()
$newContent += "# ============================================"
$newContent += "# SurakshyaSathi Environment Configuration"
$newContent += "# ============================================"
$newContent += ""

$newContent += "# Database Configuration"
foreach ($key in @("DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD")) {
    if ($existingVars.ContainsKey($key) -or $existingVars.ContainsKey($key.Replace("PASSWORD", "PASS"))) {
        $value = $existingVars[$key]
        if (-not $value -and $existingVars.ContainsKey($key.Replace("PASSWORD", "PASS"))) {
            $value = $existingVars[$key.Replace("PASSWORD", "PASS")]
        }
        if ($value) {
            $newContent += "$key=$value"
        } else {
            $newContent += "$key=$($requiredVars[$key])"
        }
    } else {
        $newContent += "$key=$($requiredVars[$key])"
    }
}
$newContent += ""

$newContent += "# Server Configuration"
foreach ($key in @("PORT", "NODE_ENV", "FRONTEND_URL")) {
    if ($existingVars.ContainsKey($key)) {
        $newContent += "$key=$($existingVars[$key])"
    } else {
        $newContent += "$key=$($requiredVars[$key])"
    }
}
$newContent += ""

$newContent += "# JWT Configuration"
foreach ($key in @("JWT_SECRET", "JWT_EXPIRES_IN")) {
    if ($existingVars.ContainsKey($key)) {
        $newContent += "$key=$($existingVars[$key])"
    } else {
        $newContent += "$key=$($requiredVars[$key])"
    }
}
$newContent += ""

$newContent += "# Email Configuration - Outlook"
$newContent += "# Update EMAIL_USER and EMAIL_PASS with your Outlook credentials"
foreach ($key in @("EMAIL_USER", "EMAIL_PASS")) {
    if ($existingVars.ContainsKey($key)) {
        $newContent += "$key=$($existingVars[$key])"
    } else {
        $newContent += "$key=$($requiredVars[$key])"
    }
}
$newContent += ""

$newContent += "# Authority API Key"
if ($existingVars.ContainsKey("AUTHORITY_API_KEY")) {
    $newContent += "AUTHORITY_API_KEY=$($existingVars['AUTHORITY_API_KEY'])"
} else {
    $newContent += "AUTHORITY_API_KEY=$($requiredVars['AUTHORITY_API_KEY'])"
}

$newContent | Out-File -FilePath $envPath -Encoding utf8 -NoNewline

Write-Host ".env file updated successfully!"
Write-Host ""
Write-Host "IMPORTANT: Update these values with your actual credentials:"
Write-Host " 1. EMAIL_USER - Your Outlook email address"
Write-Host " 2. EMAIL_PASS - Your Outlook password"
Write-Host " 3. JWT_SECRET - Generate with: openssl rand -base64 32"
Write-Host " 4. AUTHORITY_API_KEY - Use a secure random string"
Write-Host ""
Write-Host "File location: $envPath"

