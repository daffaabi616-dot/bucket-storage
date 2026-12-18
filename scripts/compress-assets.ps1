Add-Type -AssemblyName System.Drawing

# Perkecil gambar contoh JPG agar ringan (dipakai juga sebagai aset inline untuk Vercel Blob)
$dir = Join-Path $PSScriptRoot "..\seed-assets"
$files = @("scan-surat.jpg", "scan-berita-acara.jpg")
$targetWidth = 560

foreach ($name in $files) {
  $path = Join-Path $dir $name
  $img = [System.Drawing.Image]::FromFile($path)
  $w = $targetWidth
  $h = [int]($img.Height * $w / $img.Width)
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($img, 0, 0, $w, $h)
  $g.Dispose()
  $img.Dispose()

  $encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
  $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]74)
  $tmp = "$path.tmp"
  $bmp.Save($tmp, $encoder, $params)
  $bmp.Dispose()
  Move-Item -Force $tmp $path
  Write-Output "$name -> ${w}x${h}"
}
