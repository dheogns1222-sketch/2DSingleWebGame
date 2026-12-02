// 솥의 견습생 실행기: index.html을 Edge(없으면 Chrome) 앱 창으로 연다. 주소창 없는 단독 창 + 전용 저장 공간.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using System.Reflection;

// 버전은 tools/build-launcher.ps1이 package.json 버전으로 채운다
[assembly: AssemblyTitle("솥의 견습생")]
[assembly: AssemblyProduct("Cauldron Apprentice")]
[assembly: AssemblyVersion("__VER__.0")]
[assembly: AssemblyFileVersion("__VER__.0")]
[assembly: AssemblyInformationalVersion("__VER__")]

static class Launcher
{
    const string GameDir = @"D:\개인 프로젝트\2D Web game";

    [STAThread]
    static void Main()
    {
        string exeDir = AppDomain.CurrentDomain.BaseDirectory;
        string html = Path.Combine(GameDir, "index.html");
        if (!File.Exists(html)) html = Path.Combine(exeDir, "index.html");
        if (!File.Exists(html)) html = Path.Combine(exeDir, @"..\index.html");
        if (!File.Exists(html))
        {
            MessageBox.Show("index.html을 찾을 수 없습니다.\n" + GameDir, "솥의 견습생", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        string[] browsers = {
            @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Google\Chrome\Application\chrome.exe",
            Environment.ExpandEnvironmentVariables(@"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        };
        string profile = Environment.ExpandEnvironmentVariables(@"%LOCALAPPDATA%\CauldronApprentice");
        string url = new Uri(Path.GetFullPath(html)).AbsoluteUri;
        foreach (string b in browsers)
        {
            if (!File.Exists(b)) continue;
            Process.Start(b, "--app=\"" + url + "\" --user-data-dir=\"" + profile + "\" --window-size=1280,760 --no-first-run --no-default-browser-check");
            return;
        }
        Process.Start(url); // 기본 브라우저로 대체
    }
}
