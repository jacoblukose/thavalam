package club.pocketgarage.quicklook

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.net.URLConnection

private class PreviewUnavailableException(message: String, cause: Throwable? = null) :
  CodedException(message, cause)

private class PreviewInProgressException :
  CodedException("A document preview is already open.")

private const val REQUEST_CODE = 42817
private const val PREVIEW_PREFIX = "preview-"

class PGQuickLookModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var pendingPromise: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("PGQuickLook")

    OnCreate {
      cleanupOldPreviews(keep = null)
    }

    AsyncFunction("previewFileAsync") { uriString: String, title: String?, mimeType: String?, promise: Promise ->
      if (pendingPromise != null) {
        throw PreviewInProgressException()
      }

      val file = resolveSafeCacheFile(uriString)
      cleanupOldPreviews(keep = file)

      val authority = "${context.applicationInfo.packageName}.PGQuickLookFileProvider"
      val contentUri = FileProvider.getUriForFile(context, authority, file)
      val resolvedMime = mimeType?.takeIf { it.isNotBlank() }
        ?: URLConnection.guessContentTypeFromName(file.name)
        ?: "*/*"

      val viewIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(contentUri, resolvedMime)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (!title.isNullOrBlank()) {
          putExtra(Intent.EXTRA_TITLE, title)
        }
      }

      val handlers = context.packageManager.queryIntentActivities(
        viewIntent,
        PackageManager.MATCH_DEFAULT_ONLY
      )
      if (handlers.isEmpty()) {
        throw PreviewUnavailableException("No app available to view this document type.")
      }
      handlers.forEach { info ->
        context.grantUriPermission(
          info.activityInfo.packageName,
          contentUri,
          Intent.FLAG_GRANT_READ_URI_PERMISSION
        )
      }

      try {
        pendingPromise = promise
        appContext.throwingActivity.startActivityForResult(viewIntent, REQUEST_CODE)
      } catch (e: ActivityNotFoundException) {
        pendingPromise = null
        throw PreviewUnavailableException("No app available to view this document type.", e)
      } catch (e: Exception) {
        pendingPromise = null
        throw PreviewUnavailableException("Failed to open document: ${e.message}", e)
      }
    }

    OnActivityResult { _, (requestCode) ->
      if (requestCode == REQUEST_CODE && pendingPromise != null) {
        pendingPromise?.resolve(null)
        pendingPromise = null
      }
    }
  }

  private fun resolveSafeCacheFile(uriString: String): File {
    val parsed = Uri.parse(uriString)
    val rawPath = if (parsed.scheme == "file") parsed.path else uriString
    if (rawPath.isNullOrBlank()) {
      throw PreviewUnavailableException("Invalid preview file path.")
    }

    val target = File(rawPath).canonicalFile
    val cacheRoot = context.cacheDir.canonicalFile
    val cachePrefix = if (cacheRoot.path.endsWith(File.separator)) {
      cacheRoot.path
    } else {
      cacheRoot.path + File.separator
    }
    if (!target.path.startsWith(cachePrefix) || !target.isFile || !target.canRead()) {
      throw PreviewUnavailableException("Preview file must reside in readable app cache.")
    }
    return target
  }

  private fun cleanupOldPreviews(keep: File?) {
    val keepPath = keep?.canonicalPath
    context.cacheDir.listFiles()?.forEach { child ->
      if (child.isFile && child.name.startsWith(PREVIEW_PREFIX) && child.canonicalPath != keepPath) {
        runCatching { child.delete() }
      }
    }
  }
}
