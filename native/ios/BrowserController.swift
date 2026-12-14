import UIKit
import WebKit
import AVKit

// Playback stays in the authenticated web session until a same-origin
// Jellyfin stream is ready. AVKit gets only the cookie for that stream.
final class BrowserController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler, AVPlayerViewControllerDelegate {
    private var web: WKWebView!
    private var server: Server?
    private var playerScreen: AVPlayerViewController?
    private var endToken: NSObjectProtocol?
    private var status: NSKeyValueObservation?
    private var progressToken: Any?
    private var inPip = false
    private var playbackID: String?
    private var nativeDefault: Bool { !UserDefaults.standard.bool(forKey: "webPlayer") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        let bridge = config.userContentController
        bridge.add(self, contentWorld: .defaultClient, name: "vrm")
        guard let script = Bundle.main.url(forResource: "Playback", withExtension: "js"),
              let source = try? String(contentsOf: script, encoding: .utf8) else {
            fatalError("Playback.js missing from application bundle")
        }
        bridge.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart,
                                          forMainFrameOnly: true, in: .defaultClient))
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        let gesture = UILongPressGestureRecognizer(target: self, action: #selector(settingsGesture(_:)))
        gesture.numberOfTouchesRequired = 2
        web.addGestureRecognizer(gesture)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if server == nil {
            if let saved = UserDefaults.standard.string(forKey: "server"), let target = Server(saved) {
                load(target)
            } else { settings() }
        } else if !inPip, let screen = playerScreen, screen.presentingViewController == nil {
            finish(ended: false)
        }
    }

    @objc private func settingsGesture(_ gesture: UILongPressGestureRecognizer) {
        if gesture.state == .began && playerScreen == nil { settings() }
    }

    private func settings(_ message: String = "Use HTTPS away from home. Hold two fingers on the page to return to settings.") {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(title: "VeryRare Media", message: message, preferredStyle: .alert)
        alert.addTextField {
            $0.keyboardType = .URL
            $0.autocapitalizationType = .none
            $0.autocorrectionType = .no
            $0.text = self.server?.origin.absoluteString ?? ""
            $0.placeholder = "https://media.example.com"
        }
        for native in [true, false] {
            alert.addAction(UIAlertAction(title: native ? "Connect · Apple player" : "Connect · VRM controls", style: .default) { [weak self, weak alert] _ in
                guard let self else { return }
                guard let address = alert?.textFields?.first?.text, let target = Server(address) else {
                    DispatchQueue.main.async { self.settings("Enter an HTTPS site address or a private LAN address.") }
                    return
                }
                UserDefaults.standard.set(!native, forKey: "webPlayer")
                UserDefaults.standard.set(target.origin.absoluteString, forKey: "server")
                self.load(target)
            })
        }
        if server != nil { alert.addAction(UIAlertAction(title: "Cancel", style: .cancel)) }
        present(alert, animated: true)
    }

    private func load(_ target: Server) {
        server = target
        web.load(URLRequest(url: target.origin))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
        guard let url = action.request.url, server?.accepts(url) == true else {
            decisionHandler(.cancel); return
        }
        if action.targetFrame == nil { webView.load(action.request); decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { settings("Couldn’t connect. Check your network and server address.") }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard nativeDefault, message.frameInfo.isMainFrame, message.webView === web,
              let page = web.url, let server, server.accepts(page), page.path.hasPrefix("/watch/"),
              let frame = message.frameInfo.request.url, server.accepts(frame),
              let data = message.body as? [String: Any], let id = data["id"] as? String,
              let address = data["url"] as? String, let stream = server.stream(address),
              let seconds = data["seconds"] as? Double, seconds.isFinite,
              playerScreen == nil, playbackID == nil, presentedViewController == nil else { return }
        playbackID = id
        web.configuration.websiteDataStore.httpCookieStore.getAllCookies { [weak self] cookies in
            guard let self, self.playbackID == id else { return }
            guard self.web.url == page, self.presentedViewController == nil,
                  let cookie = cookies.first(where: {
                      $0.name == "vrm_session" && $0.domain.lowercased() == stream.host?.lowercased()
                      && (!$0.isSecure || stream.scheme == "https") && stream.path.hasPrefix($0.path)
                  }) else { self.playbackID = nil; return }
            self.web.callAsyncJavaScript("return window.vrmVideo.take(id)", arguments: ["id": id],
                                         in: nil, in: .defaultClient) { [weak self] result in
                guard let self, self.playbackID == id else { return }
                guard case .success(let value) = result, value as? Bool == true else {
                    self.playbackID = nil; return
                }
                let asset = AVURLAsset(url: stream, options: [AVURLAssetHTTPCookiesKey: [cookie]])
                self.start(AVPlayerItem(asset: asset), at: seconds)
            }
        }
    }

    private func start(_ item: AVPlayerItem, at seconds: Double) {
        let screen = AVPlayerViewController()
        let player = AVPlayer(playerItem: item)
        screen.player = player
        screen.delegate = self
        screen.modalPresentationStyle = .fullScreen
        screen.allowsPictureInPicturePlayback = true
        screen.canStartPictureInPictureAutomaticallyFromInline = true
        playerScreen = screen
        try? AVAudioSession.sharedInstance().setActive(true)
        endToken = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main) { [weak self] _ in
            self?.finish(ended: true)
        }
        status = item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
            if item.status == .failed {
                DispatchQueue.main.async {
                    guard self?.playerScreen?.player?.currentItem === item else { return }
                    self?.finish(ended: false, failed: true)
                }
            }
        }
        progressToken = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 15, preferredTimescale: 600), queue: .main) { [weak self] time in
            self?.notify("progress", seconds: time.seconds)
        }
        present(screen, animated: true) {
            if seconds > 1 { player.seek(to: CMTime(seconds: seconds, preferredTimescale: 600)) }
            player.play()
        }
    }

    private func notify(_ action: String, seconds: Double) {
        guard let id = playbackID else { return }
        web.callAsyncJavaScript("window.vrmVideo.update(id, action, seconds)",
            arguments: ["id": id, "action": action, "seconds": seconds.isFinite ? seconds : 0],
            in: nil, in: .defaultClient, completionHandler: nil)
    }

    private func finish(ended: Bool, failed: Bool = false) {
        guard let screen = playerScreen, let player = screen.player else { return }
        playerScreen = nil
        player.pause()
        if let token = progressToken { player.removeTimeObserver(token) }
        if let token = endToken { NotificationCenter.default.removeObserver(token) }
        status = nil
        endToken = nil
        progressToken = nil
        inPip = false
        notify(ended ? "ended" : failed ? "fallback" : "close", seconds: player.currentTime().seconds)
        playbackID = nil
        screen.player = nil
        if screen.presentingViewController != nil { screen.dismiss(animated: true) }
    }

    func playerViewControllerWillStartPictureInPicture(_ controller: AVPlayerViewController) { inPip = true }
    func playerViewController(_ controller: AVPlayerViewController, failedToStartPictureInPictureWithError error: Error) { inPip = false }
    func playerViewControllerDidStopPictureInPicture(_ controller: AVPlayerViewController) {
        inPip = false
        if controller === playerScreen && controller.presentingViewController == nil { finish(ended: false) }
    }
    func playerViewController(_ controller: AVPlayerViewController,
        restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completion: @escaping (Bool) -> Void) {
        guard controller === playerScreen else { completion(false); return }
        if controller.presentingViewController != nil { completion(true); return }
        present(controller, animated: true) { completion(true) }
    }
}
