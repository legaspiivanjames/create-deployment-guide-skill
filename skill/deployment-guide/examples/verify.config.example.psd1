# verify.config.example.psd1 - EXAMPLE configuration of kit\Verify-Docs.ps1 for the fictional Example System
# (new-system release). Copy it next to the project's build scripts as verify.config.psd1 and replace the entries.
# Source paths are relative to Root, which is relative to this file (for a project: usually the repository root).
@{
    Root = '..'

    # Each text must be in the document (In = 'guide', 'prep' or 'both') AND in one of the source files.
    # Quote every end message, check line and name the documents show from code. For a message the code builds at
    # run time, quote the part that is written out in the source.
    Quotes = @(
        @{ In = 'guide'; Text = 'Dry run succeeded. Nothing was changed.'; Sources = @('templates\db-post-restore.template.sql') }
        @{ In = 'guide'; Text = 'Test data removed.'; Sources = @('templates\db-post-restore.template.sql') }
        @{ In = 'guide'; Text = 'Production values set.'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'guide'; Text = '@EmailTestAddress'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'guide'; Text = '@SupportPhone'; Sources = @('templates\db-settings.template.sql') }
        @{ In = 'prep'; Text = 'secret value(s) left out'; Sources = @('templates\Clear-SettingsSecrets.ps1') }
        @{ In = 'prep'; Text = 'Package check: all OK'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'has its secrets blank'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'has no placeholders left'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'names no DEV or STAGING server'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'is valid JSON'; Sources = @('templates\Check-Package.template.ps1') }
        @{ In = 'prep'; Text = 'appsettings.Development.json'; Sources = @('templates\Check-Package.template.ps1') }
    )

    # A code box that must equal its tested file, line for line.
    CodeBoxes = @(
        @{ In = 'prep'; File = 'examples\publish-block.example.ps1' }
    )

    # The version on the cover and in the header ("<header name>  .  Version <n>"), and the date on both covers.
    Versions = @{ Guide = '1.0'; Prep = '1.0'; Date = '1 December 2026'; GuideHeader = 'Production Deployment Guide'; PrepHeader = 'Production Package Preparation' }

    # Patterns (regular expressions) that must not appear.
    Forbidden = @(
        @{ In = 'both'; Pattern = '(?i)staging-|dev-|localhost'; Why = 'DEV or STAGING host names' }
        @{ In = 'both'; Pattern = '\{\{|\}\}'; Why = 'kit markup left unconverted' }
    )

    # Settings files with the real (DEV or STAGING) secrets, usually the repository's appsettings.json files: none of
    # their values may appear in the documents. Keys are Section:Key, with * allowed in the key part. Connection
    # strings contribute their Password and User ID. The values are compared, never printed.
    # (The example's file holds fake values.)
    SecretFiles = @(
        @{ File = 'examples\dev-settings.example.json'; Keys = @('ConnectionStrings:*', 'PartnerApi:Username', 'PartnerApi:Password', 'AzureAd:ClientSecret') }
    )
}
