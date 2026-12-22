import SwiftUI
import WebKit
import UIKit
import AVFoundation

struct GameWebView: UIViewRepresentable {
    let indexURL: URL
    let readAccessURL: URL
    var onScore: (Int) -> Void
    var onExit: () -> Void
    var onOpenDetail: () -> Void
    var reloadToken: Int

    func makeCoordinator() -> Coordinator {
        Coordinator(onScore: onScore, onExit: onExit, onOpenDetail: onOpenDetail)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "NativeBridge")
        controller.addUserScript(WKUserScript(source: Coordinator.bridgeJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: Coordinator.scoreHookJS, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController = controller

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.allowsBackForwardNavigationGestures = false
        context.coordinator.webView = webView
        context.coordinator.loadedURL = indexURL
        context.coordinator.reloadToken = reloadToken
        load(webView)
        activateAudio()
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onScore = onScore
        context.coordinator.onExit = onExit
        context.coordinator.onOpenDetail = onOpenDetail
        if context.coordinator.reloadToken != reloadToken || context.coordinator.loadedURL != indexURL {
            context.coordinator.reloadToken = reloadToken
            context.coordinator.loadedURL = indexURL
            load(webView)
        }
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "NativeBridge")
        webView.stopLoading()
        webView.navigationDelegate = nil
    }

    private func load(_ webView: WKWebView) {
        webView.loadFileURL(indexURL, allowingReadAccessTo: readAccessURL)
    }

    private func activateAudio() {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        var onScore: (Int) -> Void
        var onExit: () -> Void
        var onOpenDetail: () -> Void
        weak var webView: WKWebView?
        var loadedURL: URL?
        var reloadToken = 0

        init(onScore: @escaping (Int) -> Void, onExit: @escaping () -> Void, onOpenDetail: @escaping () -> Void) {
            self.onScore = onScore
            self.onExit = onExit
            self.onOpenDetail = onOpenDetail
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "NativeBridge" else { return }
            let body = message.body as? [String: Any] ?? [:]
            let fn = body["fn"] as? String ?? ""
            DispatchQueue.main.async {
                switch fn {
                case "vibrate":
                    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                case "haptic":
                    Self.playHaptic(body["kind"] as? String ?? "")
                case "reportScore":
                    let score = body["score"] as? Int ?? Int(body["score"] as? Double ?? 0)
                    self.onScore(score)
                case "openDetail":
                    self.onOpenDetail()
                case "exit":
                    self.onExit()
                default:
                    break
                }
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            loadedURL = webView.url
        }

        static func playHaptic(_ kind: String) {
            switch kind.lowercased() {
            case "tick", "light", "ui":
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            case "impact", "medium", "hit":
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            case "heavy", "boom":
                UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
            case "success", "win", "record":
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            default:
                UIImpactFeedbackGenerator(style: .rigid).impactOccurred()
            }
        }

        static let bridgeJS = """
        (function(){
          if (window.NativeBridge && window.NativeBridge.__ios) return;
          function send(payload){
            try { window.webkit.messageHandlers.NativeBridge.postMessage(payload); } catch (e) {}
          }
          window.NativeBridge = {
            __ios: true,
            vibrate: function(ms){ send({fn:'vibrate', ms: Number(ms)||20}); },
            haptic: function(kind){ send({fn:'haptic', kind: String(kind||'')}); },
            reportScore: function(score){ send({fn:'reportScore', score: Number(score)||0}); },
            openDetail: function(){ send({fn:'openDetail'}); },
            exit: function(){ send({fn:'exit'}); }
          };
        })();
        """

        static let scoreHookJS = """
        (function(){
          if (window.__g100ScoreHook) return;
          window.__g100ScoreHook = true;
          var last = 0;
          function maybe(score){
            score = parseInt(score, 10);
            if (!isFinite(score) || score <= 0 || score <= last) return;
            if (score > 1000000000) return;
            last = score;
            try { if (window.NativeBridge && NativeBridge.reportScore) NativeBridge.reportScore(score); } catch (e) {}
          }
          function keyLooksScore(k){
            if (!k) return false;
            k = String(k);
            if (/mute|sound|theme|mode|prog|progress|level|unlock|setting|lang|name|nick/i.test(k)) return false;
            return /(^|[_-])(hs|best|high|hiscore|highscore|record|score)([_-]|$)/i.test(k);
          }
          try {
            var origSet = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value){
              var ret = origSet.call(this, key, value);
              try {
                if (keyLooksScore(key)) {
                  var n = parseInt(value, 10);
                  if (String(n) === String(value).trim()) maybe(n);
                }
              } catch (e) {}
              return ret;
            };
          } catch (e) {}
        })();
        """
    }
}
