import AppKit
import SwiftUI
import WebKit

/// Write: Binah's Write page (web/write/ on the server) in a web view. The page is the same one a
/// browser gets, with the pens and the paper; what it can't do on its own, the app does here:
///  - it signs the web view in with this Mac's device token (the first request carries it, and the
///    server answers with the browser cookie the page then uses);
///  - the display kept awake while a page is open, and the page's focus mode as full screen;
///  - links to Binah's other sections open their rooms.
/// One web view for the life of the app, so the room keeps its place.
@MainActor
final class WriteWeb: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    static let shared = WriteWeb()
    weak var model: AppModel?
    private var awake: NSObjectProtocol?
    private var firstHash: String?
    private var loaded = false

    lazy var view: WKWebView = {
        let config = WKWebViewConfiguration()
        config.applicationNameForUserAgent = "BinahWrite (Mac)"
        config.userContentController.add(self, name: "binah")
        let v = WKWebView(frame: .zero, configuration: config)
        v.navigationDelegate = self
        v.isInspectable = true
        load(v)
        return v
    }()

    private func load(_ v: WKWebView) {
        var r = URLRequest(url: Server.url("/write/" + (firstHash.map { "#\($0)" } ?? "")))
        firstHash = nil
        if let t = Token.value { r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization") }
        v.load(r)
    }

    /// Open a place or an exercise on the page (#desk, #pages, #ex/<id>).
    func open(_ hash: String) {
        if loaded {
            let quoted = String(data: try! JSONEncoder().encode(hash), encoding: .utf8) ?? "\"\""
            view.evaluateJavaScript("location.hash = \(quoted)")
        } else {
            firstHash = hash
        }
    }

    func keepAwake(_ on: Bool) {
        if on, awake == nil {
            awake = ProcessInfo.processInfo.beginActivity(options: [.idleDisplaySleepDisabled, .userInitiated], reason: "Writing a page")
        } else if !on, let a = awake {
            ProcessInfo.processInfo.endActivity(a)
            awake = nil
        }
    }

    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) { loaded = true }

    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url, action.targetFrame?.isMainFrame != false else { return decisionHandler(.allow) }
        if u.host != Server.base.host {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated { NSWorkspace.shared.open(u) }
            return
        }
        if u.path.hasPrefix("/write") { return decisionHandler(.allow) }
        // Binah's other sections, or its sign-in (the cookie ran out): this app's own
        decisionHandler(.cancel)
        let place = (u.fragment ?? "").split(separator: "/").first.map(String.init) ?? ""
        if let r = Room(rawValue: place), r != .write { model?.go(r) } else { load(w) }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any] else { return }
        if let on = d["keepAwake"] as? Bool { keepAwake(on && model?.room == .write) }
        if let on = d["fullscreen"] as? Bool, let win = view.window, win.styleMask.contains(.fullScreen) != on {
            win.toggleFullScreen(nil)
        }
    }
}

struct WriteView: NSViewRepresentable {
    @Environment(AppModel.self) private var model

    func makeNSView(context: Context) -> WKWebView {
        WriteWeb.shared.model = model
        let v = WriteWeb.shared.view
        v.removeFromSuperview()
        return v
    }

    func updateNSView(_ v: WKWebView, context: Context) {}

    static func dismantleNSView(_ v: WKWebView, coordinator: ()) {
        WriteWeb.shared.keepAwake(false)
    }
}

/// Today's page in Write, on Today: it opens on the Write room.
struct WriteRow: View {
    @Environment(AppModel.self) private var model
    let write: WriteToday

    var body: some View {
        Button {
            WriteWeb.shared.open(write.done ? "pages" : "ex/\(write.ex)")
            model.go(.write)
        } label: {
            HStack(spacing: 12) {
                PillarIcon(pillar: "e", size: 30)
                VStack(alignment: .leading, spacing: 1) {
                    Text(write.title.isEmpty ? "Today's page" : write.title).fontWeight(.semibold)
                    Text(write.book + (write.chapter.isEmpty ? "" : " · \(write.chapter)"))
                        .font(.callout).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer(minLength: 8)
                if write.done {
                    Label("Written", systemImage: "checkmark.circle.fill").font(.callout.weight(.semibold)).foregroundStyle(Color.good)
                } else {
                    Text("\(write.minutes) min").font(.callout).foregroundStyle(.secondary)
                    Image(systemName: "chevron.right").font(.callout.weight(.semibold)).foregroundStyle(.tertiary)
                }
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .background(.background.secondary, in: .rect(cornerRadius: 12))
    }
}
