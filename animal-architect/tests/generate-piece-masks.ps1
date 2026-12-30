# Run from the game root after adding or changing animal artwork.
Add-Type -AssemblyName System.Drawing
$size = 32
$lines = @(
    '// Generated from sprite alpha by tests/generate-piece-masks.ps1.'
    'const pieceMaskSize = 32;'
    'const pieceMasks = {'
)
foreach ($file in Get-ChildItem assets/animals/*.png | Sort-Object Name) {
    $sprite = [Drawing.Bitmap]::new($file.FullName)
    $sample = [Drawing.Bitmap]::new($size, $size)
    $graphics = [Drawing.Graphics]::FromImage($sample)
    try {
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawImage($sprite, 0, 0, $size, $size)
        $mask = [byte[]]::new($size * $size / 8)
        for ($y = 0; $y -lt $size; $y++) {
            for ($x = 0; $x -lt $size; $x++) {
                if ($sample.GetPixel($x, $y).A -ge 40) {
                    $index = $y * $size + $x
                    $byte = $index -shr 3
                    $mask[$byte] = $mask[$byte] -bor (1 -shl ($index % 8))
                }
            }
        }
        $lines += '  "' + $file.BaseName + '": "' + [Convert]::ToBase64String($mask) + '",'
    } finally {
        $graphics.Dispose()
        $sample.Dispose()
        $sprite.Dispose()
    }
}
$lines += '};'
Set-Content js/shared/piece-masks.js -Value $lines -Encoding ASCII
