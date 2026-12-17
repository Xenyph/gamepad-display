; Gamepad Display installer (Inno Setup 6).
; Built by the release workflow:  ISCC /DAppVersion=1.2 installer\GamepadDisplay.iss
; It packs dist\GamepadDisplay\ (exe, SDL3.dll, skins, README, LICENSE, notices).
;
; - The user picks the folder and "Just me" (default, no admin) or "Everyone on this PC" (admin).
; - install.ini next to the exe tells the app it's installed: it then keeps the user's own
;   files (settings, own skins) in %LOCALAPPDATA%\GamepadDisplay, so they survive updates
;   and uninstalling.
; - The app's "Update now" runs this installer with /SILENT: same folder, then it restarts the app.

#ifndef AppVersion
  #define AppVersion "0.0"
#endif

[Setup]
AppId={{493EB1EB-A868-4D71-9FFC-4B2B93A340EC}
AppName=Gamepad Display
AppVersion={#AppVersion}
AppVerName=Gamepad Display {#AppVersion}
AppPublisher=Keystar
AppPublisherURL=https://github.com/Xenyph/gamepad-display
AppSupportURL=https://github.com/Xenyph/gamepad-display/issues
AppUpdatesURL=https://github.com/Xenyph/gamepad-display/releases
VersionInfoVersion={#AppVersion}
VersionInfoProductName=Gamepad Display
VersionInfoCompany=Keystar
VersionInfoDescription=Gamepad Display installer
DefaultDirName={autopf}\Gamepad Display
DisableDirPage=no
DefaultGroupName=Gamepad Display
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=GamepadDisplay-Setup
SetupIconFile=..\source\web\icon.ico
UninstallDisplayIcon={app}\GamepadDisplay.exe
UninstallDisplayName=Gamepad Display
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"

[InstallDelete]
; Bundled skins are replaced on every update (the user's own skins live in %LOCALAPPDATA%)
Type: filesandordirs; Name: "{app}\skins"

[Files]
Source: "..\dist\GamepadDisplay\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[INI]
Filename: "{app}\install.ini"; Section: "install"; Key: "mode"; String: "{code:InstallMode}"; Flags: uninsdeletesection

[Icons]
Name: "{autoprograms}\Gamepad Display"; Filename: "{app}\GamepadDisplay.exe"
Name: "{autodesktop}\Gamepad Display"; Filename: "{app}\GamepadDisplay.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\GamepadDisplay.exe"; Description: "Start Gamepad Display now"; Flags: nowait postinstall skipifsilent
; After an update from the app (silent), start it again
Filename: "{app}\GamepadDisplay.exe"; Flags: nowait; Check: WizardSilent

[Code]
function InstallMode(Param: String): String;
begin
  if IsAdminInstallMode then
    Result := 'all'
  else
    Result := 'user';
end;
