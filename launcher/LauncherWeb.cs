// 솥의 견습생 배포판 실행기: Render에 배포된 게임을 Edge(없으면 Chrome) 앱 창으로 연다.
// 로컬 파일이 필요 없어 외장하드·저장소 위치와 무관하게 실행된다. 인터넷 연결 필요.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

// 버전은 tools/build-launcher-web.ps1이 package.json 버전으로 채운다
[assembly: AssemblyTitle("솥의 견습생 (배포판)")]
[assembly: AssemblyProduct("Cauldron Apprentice")]
[assembly: AssemblyVersion("__VER__.0")]
[assembly: AssemblyFileVersion("__VER__.0")]
[assembly: AssemblyInformationalVersion("__VER__ web")]

static class LauncherWeb
{
    const string Url = "https://cauldron-apprentice.onrender.com/";

    [STAThread]
    static void Main()
    {
        string[] browsers = {
            @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Google\Chrome\Application\chrome.exe",
            Environment.ExpandEnvironmentVariables(@"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        };
        // 로컬판과 저장 데이터를 섞지 않도록 별도 프로필
        string profile = Environment.ExpandEnvironmentVariables(@"%LOCALAPPDATA%\CauldronApprenticeWeb");
        foreach (string b in browsers)
        {
            if (!File.Exists(b)) continue;
            Process.Start(b, "--app=\"" + Url + "\" --user-data-dir=\"" + profile + "\" --window-size=1280,760 --no-first-run --no-default-browser-check");
            return;
        }
        Process.Start(Url); // 기본 브라우저로 대체
    }
}
