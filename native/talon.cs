// talon: Shaheen's eyes and hands. JSON lines in on stdin, JSON lines out on stdout.
// Reads the screen through UI Automation and acts with SendInput. C# 5 only (in-box compiler).
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

class CancelledException : Exception { public CancelledException(string m) : base(m) { } }

static class Talon
{
    // ---------- Win32 ----------
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] static extern int DwmFrame(IntPtr h, int attr, out RECT r, int size);
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public POINT p; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public U u; }
    [StructLayout(LayoutKind.Sequential)] struct MSLL { public POINT pt; public uint data, flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KBLL { public uint vk, scan, flags, time; public IntPtr extra; }
    delegate IntPtr Hook(int code, IntPtr w, IntPtr l);
    delegate bool EnumProc(IntPtr h, IntPtr l);

    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int size);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Hook p, IntPtr mod, uint tid);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int c, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);

    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };
    static readonly object OutLock = new object();
    static StreamWriter Out;
    static readonly HashSet<uint> Ignored = new HashSet<uint>();
    static IntPtr target = IntPtr.Zero;      // last foreground window that is not ours
    static volatile bool armed, cancelled;
    static volatile string cancelReason = "";
    static Hook mouseHook, keyHook;          // keep delegates alive

    static void Emit(object o)
    {
        string s = Json.Serialize(o);
        lock (OutLock) { Out.Write(s); Out.Write('\n'); Out.Flush(); }
    }
    static Dictionary<string, object> D(params object[] kv)
    {
        var d = new Dictionary<string, object>();
        for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1];
        return d;
    }
    static string S(Dictionary<string, object> r, string k, string def) { object v; return r.TryGetValue(k, out v) && v != null ? v.ToString() : def; }
    static int I(Dictionary<string, object> r, string k, int def) { object v; return r.TryGetValue(k, out v) && v != null ? (int)Math.Round(Convert.ToDouble(v)) : def; }
    static long L(Dictionary<string, object> r, string k) { object v; return r.TryGetValue(k, out v) && v != null ? Convert.ToInt64(v) : 0; }
    static bool B(Dictionary<string, object> r, string k) { object v; return r.TryGetValue(k, out v) && v is bool && (bool)v; }

    static void Check() { if (cancelled) throw new CancelledException(cancelReason); }
    static void Nap(int ms)
    {
        var sw = Stopwatch.StartNew();
        while (sw.ElapsedMilliseconds < ms) { Check(); Thread.Sleep(Math.Min(15, Math.Max(1, ms - (int)sw.ElapsedMilliseconds))); }
    }

    [STAThread]
    static void Main()
    {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        var utf8 = new UTF8Encoding(false);
        Out = new StreamWriter(Console.OpenStandardOutput(), utf8);
        var input = new StreamReader(Console.OpenStandardInput(), utf8);

        var hooks = new Thread(HookLoop); hooks.IsBackground = true; hooks.Start();
        var watch = new Thread(WatchLoop); watch.IsBackground = true; watch.Start();

        // Input is strictly ordered; looking never waits behind acting.
        var acts = new BlockingCollection<Dictionary<string, object>>();
        var looks = new BlockingCollection<Dictionary<string, object>>();
        StartWorker(acts); StartWorker(looks);
        Emit(D("event", "ready"));

        string line;
        while ((line = input.ReadLine()) != null)
        {
            if (line.Length == 0) continue;
            Dictionary<string, object> r;
            try { r = Json.Deserialize<Dictionary<string, object>>(line); } catch { continue; }
            string op = S(r, "op", "");
            if (op == "arm") { cancelled = false; cancelReason = ""; drift = 0; armed = true; Reply(r, true); }
            else if (op == "disarm") { armed = false; Reply(r, true); }
            else if (op == "cancel") { cancelReason = "stopped"; cancelled = true; Reply(r, true); }
            else if (op == "ignore") { lock (Ignored) foreach (object p in (System.Collections.IEnumerable)r["pids"]) Ignored.Add(Convert.ToUInt32(p)); Reply(r, true); }
            else if (op == "snapshot" || op == "capture" || op == "windows" || op == "apps" || op == "target" || op == "focused" || op == "cursor") looks.Add(r);
            else acts.Add(r);
        }
        Environment.Exit(0);
    }

    static void Reply(Dictionary<string, object> r, object result) { Emit(D("id", r.ContainsKey("id") ? r["id"] : 0, "ok", true, "result", result)); }

    static void StartWorker(BlockingCollection<Dictionary<string, object>> q)
    {
        var t = new Thread(delegate()
        {
            foreach (var r in q.GetConsumingEnumerable())
            {
                try { Reply(r, Run(r)); }
                catch (Exception e) { Emit(D("id", r["id"], "ok", false, "error", e.Message, "cancelled", e is CancelledException, "typed", typed)); }
            }
        });
        t.IsBackground = true; t.SetApartmentState(ApartmentState.STA); t.Start();
    }

    static object Run(Dictionary<string, object> r)
    {
        switch (S(r, "op", ""))
        {
            case "target": return Describe(target);
            case "windows": return Windows();
            case "folder": return Folder(r);
            case "snapshot": return Snapshot(r);
            case "focused": return Focused();
            case "capture": return Capture(r);
            case "apps": return Apps();
            case "cursor": { POINT p; GetCursorPos(out p); return D("x", p.X, "y", p.Y); }
            case "focus": return Focus(new IntPtr(L(r, "hwnd")));
            case "window": return WindowOp(new IntPtr(L(r, "hwnd")), S(r, "action", ""));
            case "launch": Process.Start("explorer.exe", "shell:AppsFolder\\" + S(r, "appId", "").Replace("\"", "")); return true;
            case "move": Move(I(r, "x", 0), I(r, "y", 0), I(r, "ms", 160)); return true;
            case "click": Click(r); return true;
            case "drag": Drag(r); return true;
            case "scroll": Scroll(r); return true;
            case "type": TypeText(S(r, "text", "")); return true;
            case "keys": Keys(S(r, "combo", ""), Math.Max(1, I(r, "times", 1))); return true;
        }
        throw new Exception("Unknown op");
    }

    // ---------- Watching the person ----------
    static uint lastEsc; static int drift; static uint lastMove;
    static void HookLoop()
    {
        keyHook = delegate(int c, IntPtr w, IntPtr l)
        {
            if (c >= 0 && ((int)w == 0x100 || (int)w == 0x104))
            {
                var k = (KBLL)Marshal.PtrToStructure(l, typeof(KBLL));
                if ((k.flags & 0x10) == 0 && k.vk == 0x1B)
                {
                    if (k.time - lastEsc < 450) { cancelReason = "stopped"; cancelled = true; lastEsc = 0; ThreadPool.QueueUserWorkItem(delegate { Emit(D("event", "panic")); }); }
                    else lastEsc = k.time;
                }
            }
            return CallNextHookEx(IntPtr.Zero, c, w, l);
        };
        mouseHook = delegate(int c, IntPtr w, IntPtr l)
        {
            if (c >= 0 && armed && !cancelled)
            {
                var m = (MSLL)Marshal.PtrToStructure(l, typeof(MSLL));
                if ((m.flags & 1) == 0)
                {
                    bool take = false;
                    if ((int)w == 0x200)
                    {
                        POINT cur; GetCursorPos(out cur);
                        if (m.time - lastMove > 350) drift = 0;
                        lastMove = m.time;
                        drift += Math.Abs(m.pt.X - cur.X) + Math.Abs(m.pt.Y - cur.Y);
                        take = drift > 45;           // a nudge of the desk is not a takeover
                    }
                    else if ((int)w == 0x201 || (int)w == 0x204) take = true;
                    if (take) { drift = 0; cancelReason = "user"; cancelled = true; ThreadPool.QueueUserWorkItem(delegate { Emit(D("event", "takeover")); }); }
                }
            }
            return CallNextHookEx(IntPtr.Zero, c, w, l);
        };
        IntPtr mod = GetModuleHandle(null);
        SetWindowsHookEx(13, keyHook, mod, 0);
        SetWindowsHookEx(14, mouseHook, mod, 0);
        MSG msg; while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) { }
    }

    static void WatchLoop()
    {
        string last = "";
        while (true)
        {
            IntPtr f = GetForegroundWindow();
            if (f != IntPtr.Zero && Usable(f))
            {
                target = f;
                string sig = f + "|" + Title(f);
                if (sig != last) { last = sig; Emit(D("event", "target", "window", Describe(f))); }
            }
            Thread.Sleep(80);
        }
    }
    static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
    static bool Usable(IntPtr h)
    {
        lock (Ignored) if (Ignored.Contains(Pid(h))) return false;
        string c = Class(h);
        return c != "Shell_TrayWnd" && c != "ForegroundStaging" && c != "XamlExplorerHostIslandWindow";
    }
    static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
    static string Class(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
    static string Proc(IntPtr h) { try { using (var p = Process.GetProcessById((int)Pid(h))) return p.ProcessName; } catch { return ""; } }
    static object R(int l, int t, int r, int b) { return D("x", l, "y", t, "w", r - l, "h", b - t); }

    static object Describe(IntPtr h)
    {
        if (h == IntPtr.Zero || !IsWindow(h)) return null;
        RECT r; GetWindowRect(h, out r);
        RECT f; if (DwmFrame(h, 9, out f, 16) != 0) f = r;   // what is really drawn, without the invisible resize border
        return D("hwnd", h.ToInt64(), "title", Title(h), "process", Proc(h), "minimized", IsIconic(h), "rect", R(r.L, r.T, r.R, r.B), "frame", R(f.L, f.T, f.R, f.B));
    }
    /// Names of the files in an Explorer window, with the extensions Explorer hides. Null when unsure which tab is in front.
    static object Folder(Dictionary<string, object> r)
    {
        long h = Convert.ToInt64(r["hwnd"]); string title = S(r, "title", ""); string found = null;
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
        foreach (dynamic w in shell.Windows())
        {
            try
            {
                if (w == null || Convert.ToInt64(w.HWND) != h || !title.StartsWith((string)w.LocationName, StringComparison.CurrentCultureIgnoreCase)) continue;
                string p = w.Document.Folder.Self.Path; if (!Directory.Exists(p) || p == found) continue;
                if (found != null) return null;
                found = p;
            }
            catch { }
        }
        if (found == null) return null;
        var names = new List<string>(); int n = 0;
        foreach (string f in Directory.EnumerateFiles(found)) { if ((File.GetAttributes(f) & FileAttributes.Hidden) != 0) continue; if (++n <= 150) names.Add(Path.GetFileName(f)); }
        return D("names", names, "more", Math.Max(0, n - 150));
    }

    static object Windows()
    {
        var list = new List<object>();
        EnumWindows(delegate(IntPtr h, IntPtr l)
        {
            if (!IsWindowVisible(h) || Title(h).Length == 0 || !Usable(h)) return true;
            int cloaked = 0; DwmGetWindowAttribute(h, 14, out cloaked, 4);
            if (cloaked != 0 || (GetWindowLong(h, -20) & 0x80) != 0 || GetWindow(h, 4) != IntPtr.Zero || Class(h) == "Progman") return true;
            list.Add(Describe(h)); return true;
        }, IntPtr.Zero);
        return list;
    }

    // ---------- Seeing ----------
    static readonly ControlType[] Kinds = { ControlType.Button, ControlType.CheckBox, ControlType.ComboBox, ControlType.Edit, ControlType.Hyperlink,
        ControlType.ListItem, ControlType.MenuItem, ControlType.RadioButton, ControlType.TabItem, ControlType.TreeItem, ControlType.SplitButton,
        ControlType.Document, ControlType.DataItem, ControlType.Slider, ControlType.HeaderItem, ControlType.Spinner };

    static object Snapshot(Dictionary<string, object> req)
    {
        IntPtr h = new IntPtr(L(req, "hwnd")); if (h == IntPtr.Zero) h = target;
        if (h == IntPtr.Zero || !IsWindow(h)) return D("window", null, "elements", new object[0], "ms", 0);
        bool text = B(req, "text");
        var sw = Stopwatch.StartNew();
        var roots = new List<IntPtr>();
        uint pid = Pid(h);
        // Menus and drop-downs live in their own windows, in front of the main one.
        EnumWindows(delegate(IntPtr w, IntPtr l)
        {
            if (w == h || !IsWindowVisible(w) || Pid(w) != pid) return true;
            string c = Class(w);
            if (GetWindow(w, 4) == h || c == "#32768" || c.Contains("Popup")) roots.Add(w);
            return true;
        }, IntPtr.Zero);
        roots.Add(h);

        var found = new List<object>();
        Exception err = null;
        var t = new Thread(delegate()
        {
            foreach (var w in roots) { try { Collect(w, text, found); } catch (Exception e) { err = e; } }
        });
        t.IsBackground = true; t.Start();
        bool done = t.Join(I(req, "timeout", 4000));
        object[] items; lock (found) items = found.ToArray();
        if (items.Length == 0 && err != null) throw err;
        return D("window", Describe(h), "elements", items, "ms", sw.ElapsedMilliseconds, "partial", !done);
    }

    static void Collect(IntPtr h, bool text, List<object> found)
    {
        RECT wr; GetWindowRect(h, out wr);
        var kinds = new List<Condition>();
        foreach (var k in Kinds) kinds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, k));
        if (text) kinds.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Text));
        var cond = new AndCondition(new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(kinds.ToArray()));
        var cache = new CacheRequest { AutomationElementMode = AutomationElementMode.None, TreeFilter = Automation.RawViewCondition };
        cache.Add(AutomationElement.NameProperty); cache.Add(AutomationElement.ControlTypeProperty);
        cache.Add(AutomationElement.BoundingRectangleProperty); cache.Add(AutomationElement.IsEnabledProperty);
        cache.Add(AutomationElement.IsPasswordProperty); cache.Add(AutomationElement.HelpTextProperty);
        cache.Add(AutomationElement.AutomationIdProperty); cache.Add(AutomationElement.HasKeyboardFocusProperty);
        cache.Add(ValuePattern.ValueProperty);
        AutomationElementCollection all;
        var root = AutomationElement.FromHandle(h);
        using (cache.Activate()) all = root.FindAll(TreeScope.Descendants, cond);
        foreach (AutomationElement e in all)
        {
            var c = e.Cached; var b = c.BoundingRectangle;
            if (b.IsEmpty || b.Width < 3 || b.Height < 3) continue;
            int l = Math.Max(wr.L, (int)b.Left), tp = Math.Max(wr.T, (int)b.Top), r = Math.Min(wr.R, (int)b.Right), bt = Math.Min(wr.B, (int)b.Bottom);
            if (r - l < 3 || bt - tp < 3) continue;
            string role = c.ControlType.ProgrammaticName.Replace("ControlType.", "").ToLowerInvariant();
            string name = (c.Name ?? "").Trim(); if (name.Length == 0) name = (c.HelpText ?? "").Trim();
            if (name.Length > 160) name = name.Substring(0, 160);
            string value = "";
            if (!c.IsPassword) { object v = e.GetCachedPropertyValue(ValuePattern.ValueProperty, true); if (v is string) value = (string)v; }
            if (value.Length > 200) value = value.Substring(0, 200);
            lock (found)
            {
                if (found.Count >= 600) return;
                found.Add(D("id", found.Count + 1, "role", role, "name", name, "aid", c.AutomationId, "value", value, "enabled", c.IsEnabled,
                    "password", c.IsPassword, "focused", c.HasKeyboardFocus, "rect", R(l, tp, r, bt)));
            }
        }
    }

    static object Focused()
    {
        try
        {
            var c = AutomationElement.FocusedElement.Current; var b = c.BoundingRectangle;
            return D("name", c.Name, "role", c.ControlType.ProgrammaticName.Replace("ControlType.", "").ToLowerInvariant(), "password", c.IsPassword,
                "pid", c.ProcessId, "rect", b.IsEmpty ? null : R((int)b.Left, (int)b.Top, (int)b.Right, (int)b.Bottom));
        }
        catch { return null; }
    }

    static object Capture(Dictionary<string, object> r)
    {
        int x, y, w, h; IntPtr hwnd = new IntPtr(L(r, "hwnd"));
        if (hwnd != IntPtr.Zero)
        {
            RECT q; GetWindowRect(hwnd, out q);
            int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vr = vx + GetSystemMetrics(78), vb = vy + GetSystemMetrics(79);
            x = Math.Max(q.L, vx); y = Math.Max(q.T, vy); w = Math.Min(q.R, vr) - x; h = Math.Min(q.B, vb) - y;
        }
        else { x = 0; y = 0; w = GetSystemMetrics(0); h = GetSystemMetrics(1); }
        if (w < 2 || h < 2) throw new Exception("Nothing to capture");
        double k = Math.Min(1.0, I(r, "max", 1280) / (double)Math.Max(w, h));
        using (var full = new Bitmap(w, h, PixelFormat.Format24bppRgb))
        {
            using (var g = Graphics.FromImage(full)) g.CopyFromScreen(x, y, 0, 0, new Size(w, h));
            using (var small = new Bitmap(full, Math.Max(1, (int)(w * k)), Math.Max(1, (int)(h * k))))
            using (var ms = new MemoryStream())
            {
                string file = S(r, "file", "");
                if (file.Length > 0) { full.Save(file, ImageFormat.Png); return D("file", file); }
                var p = new EncoderParameters(1); p.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 70L);
                foreach (var c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") small.Save(ms, c, p);
                return D("jpeg", Convert.ToBase64String(ms.ToArray()), "scale", k, "x", x, "y", y, "w", small.Width, "h", small.Height);
            }
        }
    }

    static object Apps()
    {
        var list = new List<object>();
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
        foreach (dynamic i in shell.NameSpace("shell:AppsFolder").Items()) list.Add(D("name", (string)i.Name, "appId", (string)i.Path));
        return list;
    }

    // ---------- Acting ----------
    static object Focus(IntPtr h)
    {
        if (h == IntPtr.Zero) h = target;
        if (h == IntPtr.Zero || !IsWindow(h)) throw new Exception("That window is gone");
        if (IsIconic(h)) ShowWindow(h, 9);
        for (int i = 0; i < 4 && GetForegroundWindow() != h; i++)
        {
            uint me = GetCurrentThreadId(), p, fg = GetWindowThreadProcessId(GetForegroundWindow(), out p);
            if (i > 0) Send(Key(0xFC, false), Key(0xFC, true));   // unassigned key: marks us as the last input source
            if (fg != 0 && fg != me) AttachThreadInput(me, fg, true);
            BringWindowToTop(h); SetForegroundWindow(h);
            if (fg != 0 && fg != me) AttachThreadInput(me, fg, false);
            Thread.Sleep(35);
        }
        if (GetForegroundWindow() == h) target = h;
        return GetForegroundWindow() == h;
    }
    static object WindowOp(IntPtr h, string a)
    {
        if (h == IntPtr.Zero) h = target;
        if (h == IntPtr.Zero || !IsWindow(h)) throw new Exception("That window is gone");
        if (a == "minimize") ShowWindow(h, 6);
        else if (a == "close") PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero);
        else
        {
            Focus(h);
            if (a == "maximize") ShowWindow(h, 3);
            else if (a == "restore") ShowWindow(h, 9);
            else if (a == "left") Keys("win+left", 1);
            else if (a == "right") Keys("win+right", 1);
        }
        return true;
    }

    static void Send(params INPUT[] i) { if (SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(INPUT))) == 0) throw new Exception("Windows blocked the input. The app may be running as administrator."); }
    static INPUT Mouse(uint f, int data) { var i = new INPUT(); i.type = 0; i.u.mi.flags = f; i.u.mi.data = data; return i; }
    static INPUT Key(ushort vk, bool up)
    {
        var i = new INPUT(); i.type = 1; i.u.ki.vk = vk; i.u.ki.scan = (ushort)MapVirtualKey(vk, 0);
        bool ext = (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || vk == 0x5C || (vk >= 0xAD && vk <= 0xB3);
        i.u.ki.flags = (up ? 2u : 0u) | (ext ? 1u : 0u); return i;
    }
    static void Jump(double x, double y)
    {
        int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vw = GetSystemMetrics(78), vh = GetSystemMetrics(79);
        var i = Mouse(0x0001 | 0x8000 | 0x4000, 0);
        i.u.mi.dx = (int)Math.Ceiling((x - vx) * 65536.0 / vw); i.u.mi.dy = (int)Math.Ceiling((y - vy) * 65536.0 / vh);
        Send(i);
    }
    // A stoop: folds in slowly, falls fast, and lands on a shallow curve.
    static void Move(int x, int y, int ms)
    {
        POINT p; GetCursorPos(out p);
        double dx = x - p.X, dy = y - p.Y, dist = Math.Sqrt(dx * dx + dy * dy);
        if (dist < 2) { Check(); Jump(x, y); return; }
        ms = (int)Math.Min(ms, 50 + dist * 0.25);
        double cx = p.X + dx * 0.5 - dy * 0.12, cy = p.Y + dy * 0.5 + dx * 0.12 * (dx > 0 ? -1 : 1);
        var sw = Stopwatch.StartNew();
        while (true)
        {
            Check();
            double t = ms <= 0 ? 1 : Math.Min(1, sw.ElapsedMilliseconds / (double)ms);
            double e = t < 0.5 ? 4 * t * t * t : 1 - Math.Pow(-2 * t + 2, 3) / 2, q = 1 - e;
            Jump(q * q * p.X + 2 * q * e * cx + e * e * x, q * q * p.Y + 2 * q * e * cy + e * e * y);
            if (t >= 1) break;
            Thread.Sleep(6);
        }
    }
    static void Click(Dictionary<string, object> r)
    {
        if (r.ContainsKey("x")) { Move(I(r, "x", 0), I(r, "y", 0), I(r, "ms", 160)); Nap(12); }
        bool right = S(r, "button", "left") == "right"; int n = Math.Max(1, I(r, "count", 1));
        for (int k = 0; k < n; k++) { Check(); Send(Mouse(right ? 8u : 2u, 0), Mouse(right ? 16u : 4u, 0)); if (k + 1 < n) Nap(50); }
    }
    static void Drag(Dictionary<string, object> r)
    {
        Move(I(r, "x", 0), I(r, "y", 0), 160); Send(Mouse(2, 0));
        try { Nap(60); Move(I(r, "x2", 0), I(r, "y2", 0), 350); Nap(40); } finally { Send(Mouse(4, 0)); }
    }
    static void Scroll(Dictionary<string, object> r)
    {
        if (r.ContainsKey("x")) Move(I(r, "x", 0), I(r, "y", 0), 100);
        string d = S(r, "dir", "down"); int n = Math.Max(1, Math.Min(60, I(r, "amount", 5)));
        bool side = d == "left" || d == "right"; int step = d == "up" || d == "right" ? 120 : -120;
        for (int i = 0; i < n; i++) { Check(); Send(Mouse(side ? 0x1000u : 0x800u, step)); Nap(12); }
    }
    static void TypeText(string s)
    {
        s = s.Replace("\r\n", "\n"); typed = 0;
        foreach (char ch in s)
        {
            Check();
            if (ch == '\n') Send(Key(0x0D, false), Key(0x0D, true));
            else if (ch == '\t') Send(Key(9, false), Key(9, true));
            else
            {
                var a = new INPUT(); a.type = 1; a.u.ki.scan = ch; a.u.ki.flags = 4; var b = a; b.u.ki.flags = 6;
                Send(a, b);
            }
            typed++; Thread.Sleep(10);   // faster than this, newer Windows apps such as Notepad mix letters up
        }
    }
    static volatile int typed;               // lets an interrupted sentence pick up where it stopped
    static readonly Dictionary<string, ushort> VK = new Dictionary<string, ushort> {
        {"ctrl",0x11},{"shift",0x10},{"alt",0x12},{"win",0x5B},{"enter",0x0D},{"tab",9},{"esc",0x1B},{"space",0x20},{"backspace",8},{"delete",0x2E},{"insert",0x2D},
        {"home",0x24},{"end",0x23},{"pageup",0x21},{"pagedown",0x22},{"left",0x25},{"up",0x26},{"right",0x27},{"down",0x28},{"printscreen",0x2C},
        {"volumeup",0xAF},{"volumedown",0xAE},{"mute",0xAD},{"playpause",0xB3},{"next",0xB0},{"previous",0xB1},
        {"plus",0xBB},{"minus",0xBD},{"comma",0xBC},{"period",0xBE},{"slash",0xBF} };
    static void Keys(string combo, int times)
    {
        var codes = new List<ushort>();
        foreach (string raw in combo.ToLowerInvariant().Split('+'))
        {
            string k = raw.Trim(); ushort v; int f;
            if (VK.TryGetValue(k, out v)) codes.Add(v);
            else if (k.Length == 1 && ((k[0] >= 'a' && k[0] <= 'z') || (k[0] >= '0' && k[0] <= '9'))) codes.Add((ushort)char.ToUpperInvariant(k[0]));
            else if (k.Length > 1 && k[0] == 'f' && int.TryParse(k.Substring(1), out f) && f >= 1 && f <= 24) codes.Add((ushort)(0x6F + f));
            else throw new Exception("Unknown key: " + k);
        }
        for (int n = 0; n < Math.Min(times, 100); n++)
        {
            Check();
            int down = 0;
            try { foreach (var c in codes) { Send(Key(c, false)); down++; } }
            finally { for (int i = down - 1; i >= 0; i--) Send(Key(codes[i], true)); }
            Nap(20);
        }
    }
}
