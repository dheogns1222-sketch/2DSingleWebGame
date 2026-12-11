// 바탕화면 앱 만들기 실행기: exe 이름에 '[배포]'가 있으면 배포_정식앱.ps1, 아니면 개발_테스트앱.ps1 을 같은 창에서 실행한다.
// 빌드: 앱만들기\실행기_다시만들기.ps1 (Windows .NET Framework csc)
using System;
using System.Diagnostics;
using System.IO;
using System.Text;

class Runner {
    static int Main() {
        Console.OutputEncoding = Encoding.UTF8;
        string exe = Process.GetCurrentProcess().MainModule.FileName;
        string dir = Path.GetDirectoryName(exe);
        string name = Path.GetFileNameWithoutExtension(exe);
        string script = Path.Combine(dir, "앱만들기", name.Contains("[배포]") ? "배포_정식앱.ps1" : "개발_테스트앱.ps1");
        if (!File.Exists(script)) {
            Console.WriteLine("스크립트를 찾을 수 없습니다: " + script);
            Console.WriteLine("이 exe는 저장소 맨 위 폴더에 있어야 합니다. 엔터를 누르면 닫힙니다.");
            Console.ReadLine();
            return 1;
        }
        var psi = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\"");
        psi.UseShellExecute = false;
        psi.WorkingDirectory = dir;
        var p = Process.Start(psi);
        p.WaitForExit();
        return p.ExitCode;
    }
}
