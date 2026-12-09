package xyz.tiresia.binah.app.platform

import android.view.MotionEvent
import android.webkit.WebView

/**
 * The stylus's side button, for the Write page. Android tells the app when it's pressed
 * (BUTTON_STYLUS_PRIMARY on the pen's events), but a WebView passes the page nothing it can tell
 * from writing, so the page never hears it. So here, while the Write tab is in front:
 *
 *  - pressed and let go (a click) with the pen just over the glass, it opens the page's round pen
 *    menu, or closes it again (window.binahStylusButton, at the pen's place);
 *  - held while the pen writes, the stroke goes to the page as the eraser end's (pointerType "pen",
 *    buttons 32), which the page erases with.
 *
 * While the button is down over the glass, the pen's events are kept from the page, so it doesn't
 * take them for writing. (From Moshe and Kulmus.)
 */
class StylusButton(private val web: WebView) {
    private var held = false        // the button down, over the glass
    private var touched = false     // and the pen came down while it was: a stroke to erase, not a menu
    private var erasing = false     // this stroke, from the pen's touch to its lift, is the eraser's
    private var atX = 0f
    private var atY = 0f
    private var atTime = 0L         // when it was pressed: held longer than a click, it's no menu

    /** The pen over the glass (a hover, or the button's own press and release). True when it's been dealt with here. */
    fun hover(ev: MotionEvent): Boolean {
        if (!pen(ev)) return false
        val down = ev.buttonState and BUTTONS != 0
        if (down && !held) {
            held = true; touched = false
            atX = ev.x; atY = ev.y; atTime = ev.eventTime
        } else if (!down && held) {
            held = false
            if (!touched && ev.eventTime - atTime < 1500) menu(atX, atY)
            return true
        }
        val a = ev.actionMasked
        return down || a == MotionEvent.ACTION_BUTTON_PRESS || a == MotionEvent.ACTION_BUTTON_RELEASE
    }

    /** The pen on the glass. The event for the page: with the button held as it came down, the eraser end's. */
    fun touch(ev: MotionEvent): MotionEvent {
        if (!pen(ev) && !erasing) return ev
        val a = ev.actionMasked
        if (a == MotionEvent.ACTION_DOWN) {
            erasing = ev.buttonState and BUTTONS != 0
            if (erasing) touched = true
        }
        if (!erasing) return ev
        val out = asEraser(ev)
        if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) erasing = false
        return out
    }

    /** The round pen menu, where the pen is, in the page's own pixels. */
    private fun menu(x: Float, y: Float) {
        val at = IntArray(2)
        web.getLocationInWindow(at)
        val d = web.resources.displayMetrics.density
        web.evaluateJavascript("window.binahStylusButton && window.binahStylusButton(${Math.round((x - at[0]) / d)}, ${Math.round((y - at[1]) / d)})", null)
    }

    companion object {
        private const val BUTTONS = MotionEvent.BUTTON_STYLUS_PRIMARY or MotionEvent.BUTTON_STYLUS_SECONDARY

        private fun pen(ev: MotionEvent) = ev.pointerCount > 0 && ev.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS

        /** The same event, every sample of it, as from the pen's eraser end, and without the button. */
        private fun asEraser(ev: MotionEvent): MotionEvent {
            val n = ev.pointerCount
            val h = ev.historySize
            val props = Array(n) { i ->
                MotionEvent.PointerProperties().also { p ->
                    ev.getPointerProperties(i, p)
                    if (p.toolType == MotionEvent.TOOL_TYPE_STYLUS) p.toolType = MotionEvent.TOOL_TYPE_ERASER
                }
            }
            val coords = Array(n) { MotionEvent.PointerCoords() }
            // the oldest sample first, then the rest added on, as the pen took them
            for (i in 0 until n) if (h > 0) ev.getHistoricalPointerCoords(i, 0, coords[i]) else ev.getPointerCoords(i, coords[i])
            val out = MotionEvent.obtain(ev.downTime, if (h > 0) ev.getHistoricalEventTime(0) else ev.eventTime, ev.action,
                n, props, coords, ev.metaState, ev.buttonState and BUTTONS.inv(), ev.xPrecision, ev.yPrecision,
                ev.deviceId, ev.edgeFlags, ev.source, ev.flags)
            for (s in 1..h) {
                for (i in 0 until n) if (s < h) ev.getHistoricalPointerCoords(i, s, coords[i]) else ev.getPointerCoords(i, coords[i])
                out.addBatch(if (s < h) ev.getHistoricalEventTime(s) else ev.eventTime, coords, ev.metaState)
            }
            return out
        }
    }
}
