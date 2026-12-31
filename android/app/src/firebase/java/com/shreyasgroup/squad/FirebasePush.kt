package com.shreyasgroup.squad

import android.Manifest
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.WebView
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject

object FirebasePush {
    private fun allowed(web: WebView): Boolean {
        val uri = android.net.Uri.parse(web.url ?: "")
        return uri.scheme == "https" && uri.host == "hrms.shreyasops.com" && (uri.port == -1 || uri.port == 443)
    }
    fun channel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("squad_updates","Squad updates",NotificationManager.IMPORTANCE_DEFAULT).apply {
            lockscreenVisibility = Notification.VISIBILITY_PRIVATE
        })
    }
    @JvmStatic fun initialize(activity: Activity, web: WebView) {
        if (!allowed(web)) return
        if (FirebaseApp.getApps(activity).isEmpty() && FirebaseApp.initializeApp(activity) == null) return
        channel(activity)
        val prefs=activity.getSharedPreferences("squad_push",Context.MODE_PRIVATE)
        if (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            if (!prefs.getBoolean("permission_asked",false)) {
                prefs.edit().putBoolean("permission_asked",true).apply()
                activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS),93)
            }
            return
        }
        FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
            activity.runOnUiThread {
                if (!activity.isFinishing && allowed(web)) {
                    web.evaluateJavascript("window.__squadPushToken="+JSONObject.quote(token)+";window.dispatchEvent(new Event('squad-push-token'));",null)
                }
            }
        }
    }
}
class SquadMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        getSharedPreferences("squad_push", Context.MODE_PRIVATE).edit().putString("token",token).apply()
    }
    override fun onMessageReceived(message: RemoteMessage) {
        FirebasePush.channel(this)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) return
        val intent = PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this,"squad_updates").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Shreyas Squad").setContentText("You have a new company update.").setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(intent).build()
        getSystemService(NotificationManager::class.java).notify((message.messageId ?: System.nanoTime().toString()).hashCode(),n)
    }
}
