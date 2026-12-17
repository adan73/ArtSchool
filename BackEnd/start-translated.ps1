Set-Location $PSScriptRoot
if (!$env:GOOGLE_APPLICATION_CREDENTIALS) {
    $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\GoogleKeys\artschool-translation.json"
}
if (!(Test-Path -LiteralPath $env:GOOGLE_APPLICATION_CREDENTIALS -PathType Leaf)) {
    throw "Set GOOGLE_APPLICATION_CREDENTIALS to your Google service account file."
}
.\mvnw.cmd spring-boot:run