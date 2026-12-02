$repo = 'C:\Source\EXAMPLESYSTEM'
$pkg = 'D:\Packages\EXAMPLESYSTEM'
dotnet publish "$repo\PORTAL\PORTAL.csproj" -c Release -p:PublishWithoutSecrets=true -o "$pkg\PORTAL"
dotnet publish "$repo\ADMIN\ADMIN.csproj" -c Release -p:PublishWithoutSecrets=true -o "$pkg\ADMIN"
dotnet publish "$repo\NIGHTLYSYNC\NIGHTLYSYNC.csproj" -c Release -p:PublishWithoutSecrets=true -p:SelfContained=false -o "$pkg\NIGHTLYSYNC"
New-Item -ItemType Directory -Force -Path "$pkg\SCRIPTS" | Out-Null
Copy-Item "$repo\Database Scripts\Production\*" "$pkg\SCRIPTS\"
