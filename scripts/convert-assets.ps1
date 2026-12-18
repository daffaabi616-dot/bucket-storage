Add-Type -AssemblyName System.Drawing

$dir = Join-Path $PSScriptRoot "..\seed-assets"
$files = @("scan-surat.jpg", "scan-berita-acara.jpg")

foreach ($name in $files) {
  $path = Join-Path $dir $name
  $img = [System.Drawing.Image]::FromFile($path)
  $encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
  $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]82)
  $tmp = "$path.tmp"
  $img.Save($tmp, $encoder, $params)
  $img.Dispose()
  Move-Item -Force $tmp $path
  Write-Output "$name converted"
}
