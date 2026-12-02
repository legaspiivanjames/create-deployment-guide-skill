# Secrets: keeping passwords out of the documents and the package

The rule: no password, key or connection-string login appears in the documents, the package, the chat or your tool
output. The repository's own settings files may hold DEV or STAGING values (that is the team's choice); never copy
them anywhere, and never print them, not even masked. To compare, use a hash or a true/false check.

## 1. Publishing leaves the passwords out

- Copy `templates/PublishSettingsWithoutSecrets.targets` and `templates/Clear-SettingsSecrets.ps1` into the
  repository's `Scripts\` folder.
- In every deployed project file:

  ```xml
  <PropertyGroup>
    <PublishSecretKeys>ConnectionStrings:ExampleDb;PartnerApi:Password</PublishSecretKeys>
  </PropertyGroup>
  <Import Project="..\Scripts\PublishSettingsWithoutSecrets.targets" />
  <ItemGroup>
    <Content Update="appsettings.Development.json" CopyToPublishDirectory="Never" />
  </ItemGroup>
  ```

  (Adjust the relative path. Keep the project file's line endings.)
- **Opt-in, per publish.** Only a publish with `-p:PublishWithoutSecrets=true` (the production publish block) writes
  a copy of `appsettings.json` with those values blank; it stops if any other password is left, or if a listed key
  isn't in the file. Every other publish is unchanged, so DEV and STAGING sites that still read their passwords from
  the published file keep working. Tell the user this. Once every environment gets its secrets from the server, the
  team can set `<PublishWithoutSecrets>true</PublishWithoutSecrets>` in the project file. Local runs always use the
  repository's file.
- **Limits:** only `appsettings.json` is cleaned, so keep secrets out of any `appsettings.<Environment>.json` that gets
  published (or exclude that file too, like the Development one); the file must be plain JSON, without comments or
  trailing commas; secrets must sit in flat sections (`"Section": { "Key": "..." }`). The script stops with a clear
  message otherwise.
- A connection string that no code reads still holds a login: ask the user before removing it.
- Test: `dotnet publish <project> -c Release -p:PublishWithoutSecrets=true -o <temp folder>`; the copy's listed keys
  are `""`, the source file is unchanged, and the output has a line
  `Published appsettings.json from ...: N secret value(s) left out`.

## 2. The preparer writes the addresses

The published files keep every key. The preparer types the non-secret production values (API addresses, host names)
into the package's settings files (a prep-doc step with a File | Setting | Value table). The package check lists those
addresses for comparison, and refuses DEV and STAGING ones, placeholders and filled-in secrets. The deployers never
edit a settings file.

## 3. The secrets go in on the server: choose with the user

**A. The project's own mechanism**, if it has one (an admin tool, a vault, a script): use it. The guide's passwords
step names it, and Attachment B.1 lists what it asks for.

**B. Default: app-pool environment variables for sites, a locked file for jobs.**

- *Sites.* Each IIS application pool gets environment variables named `Section__Key` (two underscores), for example
  `ConnectionStrings__ExampleDb` or `PartnerApi__Password`. ASP.NET Core reads them as `Section:Key` with the default
  host (`WebApplication.CreateBuilder`): no code change. Check Program.cs first: if the app clears or replaces the
  configuration sources, it may not read them. Needs IIS 10 (Windows Server 2016 or later).
  - The guide step: "In IIS Manager, select the server, open **Configuration Editor** and add the environment
    variables in **Attachment B.1** to the pools." Its note gives the clicks: **Section**
    `system.applicationHost/applicationPools` > **(Collection)** > **...** > select the pool >
    **environmentVariables** > **...** > **Add** one row per variable > close both windows > **Apply**.
  - The values live in IIS's own configuration, readable by administrators only, and survive updates: copying new
    files doesn't touch them.
  - Until the variables are set, a site that needs them fails to start (often HTTP Error 500.30); say so in the
    notes.
- *Jobs* (Task Scheduler, running as SYSTEM): a JSON file with the secret settings in
  `C:\ProgramData\<Project>\Secrets\`, created in Notepad opened as administrator, then locked to Administrators and
  SYSTEM:
  `icacls C:\ProgramData\<Project>\Secrets /inheritance:r /grant:r "*S-1-5-32-544:(OI)(CI)F" "*S-1-5-18:(OI)(CI)F"`
  (the SIDs mean Administrators and SYSTEM in every Windows language). The task starts the job with
  `--config "<file>"`. If the job can't read such a file yet, the change is small; show it to the user and change
  the code only with their approval:

  ```csharp
  var builder = Host.CreateApplicationBuilder(args);        // reads --config <file> from the command line
  var secretsFile = builder.Configuration["config"];
  if (!string.IsNullOrEmpty(secretsFile))
      builder.Configuration.AddJsonFile(secretsFile, optional: false, reloadOnChange: false);
  ```

**C. Fallback: placeholders filled in on the server.** The package's settings files hold `<placeholders>` for the
secrets, and the deployer types the values into the server's copy. Use it only when A and B aren't possible:
passwords then sit in the application folder, and every update must keep the server's settings file (copy the new
files except `appsettings.json`, and say so in the step). The package check must then allow placeholders in the
secret keys and refuse them everywhere else.

## 4. Sites on .NET Framework (web.config)

`ConfigurationManager` reads `web.config`, not environment variables, and the publish target above is for SDK-style
(ASP.NET Core) projects. The usual way for these sites:

- Move the secret sections into a server-only file: `<connectionStrings configSource="connectionStrings.config" />`,
  and for app settings `<appSettings file="secrets.config">` (the file's values override the ones in web.config).
  The repository keeps a DEV copy of that file, which the publish leaves out (Build Action None, or excluded in the
  publish profile); the deployer creates the production one on the server once, from Attachment B.1, and gives
  read access only to the site's pool (`icacls <file> /inheritance:r /grant:r "IIS AppPool\<pool>:R" "*S-1-5-32-544:F"`).
- An update then copies the new files without touching it, so "keep the server's file" needs no extra step; say in
  the step that `connectionStrings.config` stays as it is.
- The package check gets a project-specific test that the file is not in the package and that web.config points to
  it (see the comment in the check template's `Test-ProjectSpecific`).
- The pool is .NET CLR Version v4.0, Integrated. Test the whole pattern on DEV or STAGING before the guide relies on it.

## In the documents

- The guide has one group "Passwords — <server> (Deployer)" with the steps of the chosen way.
- Attachment B.1 lists where each secret goes (pool and variable name, or file and key) and who provides it. Names
  only, never values.
- The cover note says that no passwords appear in the guide, and where they are entered (IV steps ...).
- The prep doc says the package holds no passwords.
