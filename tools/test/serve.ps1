# Tiny static file server for local headless tests (localhost only).
param([string]$Root, [int]$Port = 8765)
$types = @{ '.html'='text/html'; '.js'='text/javascript'; '.json'='application/json'; '.gltf'='model/gltf+json';
  '.glb'='model/gltf-binary'; '.bin'='application/octet-stream'; '.png'='image/png'; '.jpg'='image/jpeg'; '.txt'='text/plain' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
while ($l.IsListening) {
  $c = $l.GetContext()
  $rel = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/'))
  if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
  $path = if ($rel -like "*__test*") { Join-Path $PSScriptRoot ($rel -replace ".*__test", "fs-test/__test") } else { Join-Path $Root $rel }
  if (Test-Path $path -PathType Leaf) {
    $bytes = [IO.File]::ReadAllBytes($path)
    $ext = [IO.Path]::GetExtension($path).ToLower()
    $c.Response.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
    $c.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } else { $c.Response.StatusCode = 404 }
  $c.Response.Close()
}
