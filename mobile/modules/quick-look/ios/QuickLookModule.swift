import ExpoModulesCore
import QuickLook

private final class PreviewItem: NSObject, QLPreviewItem {
  let previewItemURL: URL?
  let previewItemTitle: String?

  init(url: URL, title: String?) {
    self.previewItemURL = url
    self.previewItemTitle = title
    super.init()
  }
}

private final class QuickLookSession: NSObject, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
  private let item: PreviewItem
  private let promise: Promise
  private let onFinish: () -> Void
  private var resolved = false

  init(item: PreviewItem, promise: Promise, onFinish: @escaping () -> Void) {
    self.item = item
    self.promise = promise
    self.onFinish = onFinish
    super.init()
  }

  func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
    1
  }

  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
    item
  }

  func previewControllerDidDismiss(_ controller: QLPreviewController) {
    finish()
  }

  func finish() {
    guard !resolved else { return }
    resolved = true
    promise.resolve(nil)
    onFinish()
  }
}

private final class MissingPresenterException: Exception {
  override var reason: String {
    "Could not find a view controller to present document preview."
  }
}

private final class UnreadableFileException: Exception {
  override var reason: String {
    "Preview file is not readable."
  }
}

public final class QuickLookModule: Module {
  private var activeSession: QuickLookSession?

  public func definition() -> ModuleDefinition {
    Name("PGQuickLook")

    AsyncFunction("previewFileAsync") { (url: URL, title: String?, promise: Promise) in
      guard FileSystemUtilities.isReadableFile(self.appContext, url) else {
        throw UnreadableFileException()
      }

      guard let presenter = self.topViewController() else {
        throw MissingPresenterException()
      }

      // Clean up any stale session so its JS promise never leaks.
      self.activeSession?.finish()

      let controller = QLPreviewController()
      let item = PreviewItem(url: url, title: title)
      let session = QuickLookSession(item: item, promise: promise) { [weak self] in
        self?.activeSession = nil
      }
      self.activeSession = session
      controller.dataSource = session
      controller.delegate = session

      presenter.present(controller, animated: true)
    }
    .runOnQueue(.main)
  }

  private func topViewController() -> UIViewController? {
    var top = appContext?.utilities?.currentViewController()
    while let presented = top?.presentedViewController, !presented.isBeingDismissed {
      top = presented
    }
    return top
  }
}
