package xyz.tiresia.binah.app.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import org.json.JSONObject
import xyz.tiresia.binah.app.core.Server
import xyz.tiresia.binah.app.core.Token
import xyz.tiresia.binah.app.platform.StylusButton

/**
 * Write: Binah's Write page (web/write/ on the server) in a web view. The page is the same one a
 * browser gets, with the pens and the paper; what it can't do on its own, the app does here:
 *  - it signs the web view in with this phone's device token (the first request carries it, and
 *    the server answers with the browser cookie the page then uses);
 *  - the stylus's side button (StylusButton), focus mode over the whole screen, the screen kept on
 *    while a page is open, and Back stepping back inside the page first;
 *  - links to Binah's other sections open their tabs.
 * One web view for the life of the activity, so the tab keeps its place.
 */
class WriteHost(private val activity: Activity) {
    /** The page's focus mode: the bars go. */
    val focus = mutableStateOf(false)
    /** Writing (a page, after it, a drill): the bottom bar steps aside. */
    val writing = mutableStateOf(false)
    /** The Write tab is in front: the stylus button and Back are its. */
    var inFront = false
    /** A tab to open, for a link to another of Binah's sections. */
    var openTab: ((String) -> Unit)? = null

    private var web: WebView? = null
    /** Where to open the page the first time, for Today's card (#ex/<id>). */
    private var firstHash: String? = null
    var stylus: StylusButton? = null
        private set

    @SuppressLint("SetJavaScriptEnabled")
    fun view(): WebView {
        web?.let { return it }
        val w = WebView(activity)
        if (activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
        with(w.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false        // a page read aloud plays paragraph after paragraph
            userAgentString = "$userAgentString BinahWrite (Android)"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        w.addJavascriptInterface(Shell(), "BinahShell")
        w.webChromeClient = WebChromeClient()
        w.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                val base = Uri.parse(Server.base(activity))
                if (u.host != base.host) return true                         // nowhere else from here
                if (u.path?.startsWith("/write") == true) return false
                // Binah's other sections, or its sign-in (the cookie ran out): this app's own
                val tab = u.fragment?.substringBefore('/') ?: ""
                if (tab in listOf("today", "practice", "skills", "golden")) openTab?.invoke(tab) else load(v)
                return true
            }
        }
        stylus = StylusButton(w)
        web = w
        load(w)
        return w
    }

    private fun load(w: WebView) {
        val headers = Token.get(activity)?.let { mapOf("Authorization" to "Bearer $it") } ?: emptyMap()
        w.loadUrl(Server.base(activity).trimEnd('/') + "/write/" + (firstHash?.let { "#$it" } ?: ""), headers)
        firstHash = null
    }

    /** Open a place or an exercise on the page (#desk, #pages, #ex/<id>). */
    fun open(hash: String) {
        val w = web
        if (w == null) firstHash = hash else w.evaluateJavascript("location.hash = ${JSONObject.quote(hash)}", null)
    }

    /** Back: a step back inside the page; otherwise [elsewhere]. */
    fun back(elsewhere: () -> Unit) {
        val w = web ?: return elsewhere()
        w.evaluateJavascript("(() => { try { return !!(window.binahBack && window.binahBack()); } catch (e) { return false; } })()") { went ->
            if (went != "true") elsewhere()
        }
    }

    fun left() {
        inFront = false
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        whole(false)
    }

    /** Focus mode: the status and navigation bars go, and come back with a swipe from the edge. */
    private fun whole(on: Boolean) {
        focus.value = on
        val c = activity.window.insetsController ?: return
        if (on) {
            c.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            c.hide(WindowInsets.Type.systemBars())
        } else c.show(WindowInsets.Type.systemBars())
    }

    private inner class Shell {
        @JavascriptInterface
        fun post(json: String) {
            val m = runCatching { JSONObject(json) }.getOrNull() ?: return
            activity.runOnUiThread {
                if (m.has("keepAwake")) {
                    if (m.optBoolean("keepAwake") && inFront) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
                if (m.has("fullscreen")) whole(m.optBoolean("fullscreen") && inFront)
                if (m.has("view")) writing.value = m.optString("view") != "home"
            }
        }
    }
}

@Composable
fun WriteScreen(host: WriteHost, nav: Nav) {
    DisposableEffect(host) {
        host.inFront = true
        host.openTab = { nav.tab(it) }
        onDispose { host.left() }
    }
    BackHandler { host.back { nav.tab("today") } }
    AndroidView(
        factory = { host.view().also { (it.parent as? ViewGroup)?.removeView(it) } },
        modifier = if (host.focus.value) Modifier.fillMaxSize() else Modifier.fillMaxSize().statusBarsPadding(),
    )
}
