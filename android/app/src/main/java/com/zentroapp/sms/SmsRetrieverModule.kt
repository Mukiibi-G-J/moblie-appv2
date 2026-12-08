package com.zentroapp.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

/**
 * Google SMS Retriever API: reads ONE incoming SMS that ends with this app's
 * 11-character hash, for up to 5 minutes after start(). Needs no SMS permission
 * and never sees any other message.
 */
class SmsRetrieverModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var receiver: BroadcastReceiver? = null

  override fun getName(): String = "SmsRetriever"

  @ReactMethod
  fun start(promise: Promise) {
    registerReceiver()
    SmsRetriever.getClient(reactContext)
      .startSmsRetriever()
      .addOnSuccessListener { promise.resolve(true) }
      .addOnFailureListener { error ->
        unregisterReceiver()
        promise.reject("SMS_RETRIEVER_UNAVAILABLE", error.message, error)
      }
  }

  @ReactMethod
  fun stop() {
    unregisterReceiver()
  }

  /** The hash the server must put at the end of the SMS for this build's signing key. */
  @ReactMethod
  fun getAppHash(promise: Promise) {
    try {
      promise.resolve(appHashes().firstOrNull())
    } catch (error: Exception) {
      promise.reject("SMS_RETRIEVER_HASH", error.message, error)
    }
  }

  // Required by NativeEventEmitter on the JS side.
  @ReactMethod fun addListener(eventName: String) {}
  @ReactMethod fun removeListeners(count: Int) {}

  override fun invalidate() {
    unregisterReceiver()
    super.invalidate()
  }

  private fun registerReceiver() {
    if (receiver != null) return
    val newReceiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        val extras = intent.extras ?: return
        @Suppress("DEPRECATION")
        val status = extras.get(SmsRetriever.EXTRA_STATUS) as? Status ?: return
        when (status.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            val message = extras.getString(SmsRetriever.EXTRA_SMS_MESSAGE) ?: ""
            emit("SmsRetrieverMessage", message)
          }
          CommonStatusCodes.TIMEOUT -> emit("SmsRetrieverTimeout", "")
        }
        unregisterReceiver()
      }
    }
    // Sent by Google Play services, so it must be exported, guarded by its permission.
    ContextCompat.registerReceiver(
      reactContext,
      newReceiver,
      IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
      SmsRetriever.SEND_PERMISSION,
      null,
      ContextCompat.RECEIVER_EXPORTED,
    )
    receiver = newReceiver
  }

  private fun unregisterReceiver() {
    val current = receiver ?: return
    receiver = null
    try {
      reactContext.unregisterReceiver(current)
    } catch (_: IllegalArgumentException) {
    }
  }

  private fun emit(event: String, message: String) {
    if (!reactContext.hasActiveReactInstance()) return
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(event, message)
  }

  private fun appHashes(): List<String> {
    val packageName = reactContext.packageName
    val pm = reactContext.packageManager
    @Suppress("DEPRECATION")
    val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
      info.signingInfo?.apkContentsSigners?.toList() ?: emptyList()
    } else {
      pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures?.toList()
        ?: emptyList()
    }
    return signatures.map { signature ->
      val appInfo = "$packageName ${signature.toCharsString()}"
      val digest = MessageDigest.getInstance("SHA-256")
        .digest(appInfo.toByteArray(StandardCharsets.UTF_8))
        .copyOfRange(0, 9)
      Base64.encodeToString(digest, Base64.NO_PADDING or Base64.NO_WRAP).substring(0, 11)
    }
  }
}
