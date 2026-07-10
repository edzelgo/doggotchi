Add-Type -AssemblyName System.Drawing

# Draws a cute dog face icon at the given size and saves as PNG.
function New-DogIcon {
    param([int]$Size, [string]$Path, [bool]$Maskable = $false)

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    # Background (teal, Tamagotchi vibe)
    $bg = [System.Drawing.Color]::FromArgb(43, 192, 182)
    $g.Clear($bg)

    # Rounded-rect background unless maskable (maskable fills full square)
    if (-not $Maskable) {
        $g.Clear([System.Drawing.Color]::FromArgb(0,0,0,0))
        $radius = [int]($Size * 0.22)
        $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
        $d = $radius * 2
        $gp.AddArc(0, 0, $d, $d, 180, 90)
        $gp.AddArc($Size - $d, 0, $d, $d, 270, 90)
        $gp.AddArc($Size - $d, $Size - $d, $d, $d, 0, 90)
        $gp.AddArc(0, $Size - $d, $d, $d, 90, 90)
        $gp.CloseFigure()
        $brushBg = New-Object System.Drawing.SolidBrush($bg)
        $g.FillPath($brushBg, $gp)
        $brushBg.Dispose()
        $gp.Dispose()
    }

    # Helper to make a filled ellipse using normalized coords (0..1)
    function Fill-Ellipse($gr, $cx, $cy, $rx, $ry, $color) {
        $brush = New-Object System.Drawing.SolidBrush($color)
        $x = ($cx - $rx) * $Size
        $y = ($cy - $ry) * $Size
        $w = $rx * 2 * $Size
        $h = $ry * 2 * $Size
        $gr.FillEllipse($brush, $x, $y, $w, $h)
        $brush.Dispose()
    }

    # Blue merle Australian Shepherd palette
    $earColor  = [System.Drawing.Color]::FromArgb(46, 49, 54)     # near-black ears
    $faceColor = [System.Drawing.Color]::FromArgb(154, 162, 171)  # blue merle gray
    $patchDark = [System.Drawing.Color]::FromArgb(74, 78, 85)     # dark merle patch
    $patchBlk  = [System.Drawing.Color]::FromArgb(46, 49, 54)
    $muzColor  = [System.Drawing.Color]::White                    # white muzzle
    $copper    = [System.Drawing.Color]::FromArgb(201, 138, 75)   # copper points
    $iceBlue   = [System.Drawing.Color]::FromArgb(159, 212, 232)  # ice blue eyes
    $black     = [System.Drawing.Color]::FromArgb(35, 40, 46)
    $white     = [System.Drawing.Color]::White
    $pink      = [System.Drawing.Color]::FromArgb(240, 128, 140)

    # Ears (behind face)
    Fill-Ellipse $g 0.30 0.34 0.11 0.17 $earColor
    Fill-Ellipse $g 0.70 0.34 0.11 0.17 $earColor
    # Face
    Fill-Ellipse $g 0.50 0.50 0.27 0.25 $faceColor
    # Merle patches
    Fill-Ellipse $g 0.63 0.36 0.09 0.06 $patchDark
    Fill-Ellipse $g 0.34 0.38 0.06 0.045 $patchBlk
    Fill-Ellipse $g 0.68 0.50 0.035 0.03 $patchBlk
    # Copper cheeks
    Fill-Ellipse $g 0.31 0.55 0.055 0.04 $copper
    Fill-Ellipse $g 0.69 0.55 0.055 0.04 $copper
    # Muzzle (white)
    Fill-Ellipse $g 0.50 0.62 0.17 0.14 $muzColor
    # Copper brow points
    Fill-Ellipse $g 0.41 0.415 0.038 0.024 $copper
    Fill-Ellipse $g 0.59 0.415 0.038 0.024 $copper
    # Eyes: white > ice-blue iris > pupil > highlight
    Fill-Ellipse $g 0.41 0.48 0.052 0.056 $white
    Fill-Ellipse $g 0.59 0.48 0.052 0.056 $white
    Fill-Ellipse $g 0.41 0.485 0.038 0.041 $iceBlue
    Fill-Ellipse $g 0.59 0.485 0.038 0.041 $iceBlue
    Fill-Ellipse $g 0.41 0.49 0.02 0.022 $black
    Fill-Ellipse $g 0.59 0.49 0.02 0.022 $black
    Fill-Ellipse $g 0.425 0.465 0.012 0.014 $white
    Fill-Ellipse $g 0.605 0.465 0.012 0.014 $white
    # Nose
    Fill-Ellipse $g 0.50 0.585 0.055 0.042 $black
    # Tongue
    Fill-Ellipse $g 0.50 0.70 0.035 0.045 $pink

    $g.Dispose()
    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $Path"
}

$dir = Join-Path $PSScriptRoot "..\icons"
New-DogIcon -Size 192 -Path (Join-Path $dir "icon-192.png")
New-DogIcon -Size 512 -Path (Join-Path $dir "icon-512.png")
New-DogIcon -Size 512 -Path (Join-Path $dir "icon-maskable-512.png") -Maskable $true
New-DogIcon -Size 180 -Path (Join-Path $dir "apple-touch-icon.png")
New-DogIcon -Size 32  -Path (Join-Path $dir "favicon-32.png")
Write-Host "done"
