package io.github.astonrendar.arbolog

import android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK
import android.content.Intent
import android.os.SystemClock
import androidx.lifecycle.Lifecycle
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val PATIENCE_MS = 10_000L

@RunWith(AndroidJUnit4::class)
class LeavingWithBackTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()

  @Test
  fun keepsTheActivityOfAnAppOpenedFromOutsideTheHomeScreen() {
    // Arrange
    val activity = givenArbologIsOpenedFromOutsideTheHomeScreen()

    // Act
    instrumentation.uiAutomation.performGlobalAction(GLOBAL_ACTION_BACK)

    // Assert
    assertTrue("back did not leave the app", isEventuallyOutOfSight(activity))
    assertFalse("back finished the activity", activity.isFinishing)
  }

  private fun givenArbologIsOpenedFromOutsideTheHomeScreen(): MainActivity {
    val open = Intent(instrumentation.targetContext, MainActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return instrumentation.startActivitySync(open) as MainActivity
  }

  private fun isEventuallyOutOfSight(activity: MainActivity): Boolean {
    val deadline = SystemClock.uptimeMillis() + PATIENCE_MS
    while (activity.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) {
      if (SystemClock.uptimeMillis() > deadline) return false
      SystemClock.sleep(50)
    }
    return true
  }
}
