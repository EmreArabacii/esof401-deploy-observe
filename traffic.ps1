# Generates normal traffic, slow requests and errors against the running app.
$base = "http://localhost:3000"
1..30 | ForEach-Object {
  Invoke-RestMethod -Method Post -Uri "$base/todos" -ContentType "application/json" -Body (@{ title = "task $_" } | ConvertTo-Json) | Out-Null
  Invoke-RestMethod "$base/todos" | Out-Null
}
1..5 | ForEach-Object { try { Invoke-RestMethod "$base/error" } catch {} }          # 500 errors
1..5 | ForEach-Object { try { Invoke-RestMethod -Method Delete "$base/todos/9999" } catch {} }  # 404 warnings
1..5 | ForEach-Object { try { Invoke-RestMethod -Method Post -Uri "$base/todos" -ContentType "application/json" -Body "{}" } catch {} }  # 400 warnings
1..4 | ForEach-Object { Invoke-RestMethod "$base/slow" | Out-Null }                 # slow requests
Write-Host "Traffic done."
