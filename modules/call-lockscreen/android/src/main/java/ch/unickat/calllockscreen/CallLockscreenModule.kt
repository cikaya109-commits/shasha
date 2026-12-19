package ch.unickat.calllockscreen

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Anrufe auf Android: Die App darf nur WÄHREND eines Anrufs über dem Sperrbildschirm erscheinen.
 * (Der Stream-Baustein erlaubt es beim Start dauerhaft; das schalten wir hier wieder ab.)
 */
class CallLockscreenModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CallLockscreen")

    Function("setAllowed") { allowed: Boolean ->
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread { apply(activity, allowed) }
      true
    }

    Function("isLocked") {
      val km = appContext.reactContext?.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
      km?.isKeyguardLocked ?: false
    }

    Function("moveToBack") {
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread { activity.moveTaskToBack(true) }
      true
    }
  }

  private fun apply(activity: Activity, allowed: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(allowed)
      activity.setTurnScreenOn(allowed)
    } else {
      @Suppress("DEPRECATION")
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (allowed) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}
