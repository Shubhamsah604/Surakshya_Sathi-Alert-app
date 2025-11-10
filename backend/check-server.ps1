Write-Host "Checking server status on port 4000..."
$port = Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue
if ($port) {
    Write-Host "Port 4000 is in use by process: $($port.OwningProcess)"
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:4000/api/health" -UseBasicParsing -TimeoutSec 2
        Write-Host "Server is responding! Status: $($response.StatusCode)"
        Write-Host "Response: $($response.Content)"
    } catch {
        Write-Host "Server is not responding: $($_.Exception.Message)"
    }
} else {
    Write-Host "No process found on port 4000"
}

