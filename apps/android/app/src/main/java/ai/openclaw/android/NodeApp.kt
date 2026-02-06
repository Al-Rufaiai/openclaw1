package ai.openclaw.android

import android.app.Application
import android.os.StrictMode
import java.security.KeyPairGenerator
import java.security.Security
import org.bouncycastle.jce.provider.BouncyCastleProvider

class NodeApp : Application() {
  val runtime: NodeRuntime by lazy { NodeRuntime(this) }

  override fun onCreate() {
    super.onCreate()

    // Register BouncyCastle only if Ed25519 isn't natively available
    // (some Samsung ROMs don't register the provider by default)
    if (!isEd25519Available()) {
      Security.insertProviderAt(BouncyCastleProvider(), 1)
    }

    if (BuildConfig.DEBUG) {
      StrictMode.setThreadPolicy(
        StrictMode.ThreadPolicy.Builder()
          .detectAll()
          .penaltyLog()
          .build(),
      )
      StrictMode.setVmPolicy(
        StrictMode.VmPolicy.Builder()
          .detectAll()
          .penaltyLog()
          .build(),
      )
    }
  }

  private fun isEd25519Available(): Boolean {
    return try {
      KeyPairGenerator.getInstance("Ed25519")
      true
    } catch (_: Throwable) {
      false
    }
  }
}
