package io.github.astonrendar.arbolog

import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  private val responsiveWifi by lazy {
    val wifi = applicationContext.getSystemService(WIFI_SERVICE) as WifiManager
    wifi.createWifiLock(responsiveWifiMode(), "arbolog:sync").apply { setReferenceCounted(false) }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    keepContentClearOfSystemBars()
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    val backButton = BackButton(webView)
    onBackPressedDispatcher.addCallback(this, backButton.callback)
    webView.addJavascriptInterface(backButton, "ArbologBackButton")
  }

  override fun onResume() {
    super.onResume()
    responsiveWifi.acquire()
  }

  override fun onPause() {
    responsiveWifi.release()
    super.onPause()
  }

  /**
   * Android calls it when back leaves an app that was not opened from the home screen. Finishing
   * would lose the open vault and note.
   */
  override fun finishAfterTransition() {
    if (!moveTaskToBack(false)) super.finishAfterTransition()
  }

  @Suppress("DEPRECATION")
  private fun responsiveWifiMode(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) WifiManager.WIFI_MODE_FULL_LOW_LATENCY
    else WifiManager.WIFI_MODE_FULL_HIGH_PERF

  private fun keepContentClearOfSystemBars() {
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val reserved = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(reserved.left, reserved.top, reserved.right, reserved.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  /**
   * Asks the page to close what is open while it listens. Tauri's own back button event only
   * reaches the first activity of the process, and Android may create others.
   */
  private inner class BackButton(private val webView: WebView) {
    val callback = object : OnBackPressedCallback(false) {
      override fun handleOnBackPressed() {
        webView.evaluateJavascript(
          "window.dispatchEvent(new Event('arbolog:back', { cancelable: true }))"
        ) { unanswered -> if (unanswered == "true") leave() }
      }
    }

    @JavascriptInterface
    fun listen(listening: Boolean) = runOnUiThread { callback.isEnabled = listening }

    private fun leave() {
      callback.isEnabled = false
      onBackPressedDispatcher.onBackPressed()
    }
  }
}
